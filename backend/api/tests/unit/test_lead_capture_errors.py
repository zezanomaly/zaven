"""Pruebas unitarias TDD para captación de leads (037-fix-lead-capture-errors):
- US1: Normalización de correo, mensaje neutro invariante, reversión atómica ante fallo
  síncrono de programación, supresión en pending_throttled/already_active, señuelo y
  reintento exponencial asíncrono en SmtpMailer (FR-002, FR-004, FR-006, FR-008, FR-010).
"""
from __future__ import annotations

import contextlib
import json
import logging
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from fastapi import BackgroundTasks
from pydantic import ValidationError

from app.config import Settings
from app.db import Database
from app.mailer import ConsoleMailer, SmtpMailer
from app.main import create_app
from app.schemas_public import LeadAccepted, LeadIn

NEUTRAL_SUCCESS_MESSAGE = (
    "¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada "
    "o carpeta de spam para completar tu acceso prioritario."
)


def _make_settings() -> Settings:
    return Settings(
        env="test",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven_test",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven_test",
        consent_policy_version="politica-test-v1",
        frontend_base_url="https://zaven.test",
        mail_backend="console",
        lead_rate_limit=5,
        token_rate_limit=100,
    )


def _build_mock_app(
    *,
    register_result: str | Exception = "pending_confirmation",
    lead_limit: int = 100,
):
    settings = _make_settings()
    mailer = ConsoleMailer(settings)
    app = create_app(settings, mailer=mailer)
    app.state.lead_limiter.limit = lead_limit

    tx_state = {"committed": False, "rolled_back": False, "executed": 0}
    mock_db = MagicMock(spec=Database)

    mock_conn = AsyncMock()

    async def _fake_execute(sql: str, params: Any = None):
        tx_state["executed"] += 1
        if isinstance(register_result, Exception):
            raise register_result
        cur = AsyncMock()
        cur.fetchone.return_value = {"result": register_result}
        return cur

    mock_conn.execute.side_effect = _fake_execute

    @contextlib.asynccontextmanager
    async def _mock_web(read_only: bool = True):
        try:
            yield mock_conn
        except BaseException:
            tx_state["rolled_back"] = True
            raise
        else:
            tx_state["committed"] = True

    mock_db.web = _mock_web
    app.state.db = mock_db
    return app, mailer, tx_state


# =============================================================================
# US1: Esquema LeadIn / LeadAccepted y flujo de suscripción
# =============================================================================


def test_lead_in_normalizes_email_and_rejects_extra_fields():
    lead = LeadIn(
        email="  Ana.Prueba@Example.COM  ",
        full_name="  Ana  ",
        purpose="brand_news",
        source="home_final_cta",
        consent=True,
    )
    assert lead.email == "ana.prueba@example.com"
    assert lead.full_name == "Ana"
    assert lead.purpose == "brand_news"

    with pytest.raises(ValidationError):
        LeadIn.model_validate(
            {
                "email": "ok@example.com",
                "purpose": "brand_news",
                "source": "home_final_cta",
                "consent_privacy_policy": True,
            }
        )

    with pytest.raises(ValidationError):
        LeadIn.model_validate(
            {
                "email": "ok@example.com",
                "purpose": "launch_notification",
                "source": "home_final_cta",
                "consent": True,
            }
        )

    with pytest.raises(ValidationError):
        LeadIn.model_validate(
            {
                "email": "ok@example.com",
                "purpose": "brand_news",
                "collection_slug": "drop-01",
                "source": "home_final_cta",
                "consent": True,
            }
        )

    with pytest.raises(ValidationError):
        LeadIn.model_validate(
            {
                "email": "ok@example.com",
                "purpose": "brand_news",
                "source": "home_final_cta",
                "consent": "true",
            }
        )


def test_lead_accepted_uses_exact_invariant_neutral_message():
    out = LeadAccepted()
    assert out.status == "received"
    assert out.message == NEUTRAL_SUCCESS_MESSAGE


@pytest.mark.asyncio
async def test_pending_throttled_and_already_active_suppress_email_with_identical_202():
    for db_result in ("pending_throttled", "already_active"):
        app, mailer, tx_state = _build_mock_app(register_result=db_result)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.post(
                "/v1/leads",
                json={
                    "email": "  Repeat@Example.COM ",
                    "purpose": "brand_news",
                    "source": "home_final_cta",
                    "consent": True,
                },
            )
        assert resp.status_code == 202
        assert resp.json() == {"status": "received", "message": NEUTRAL_SUCCESS_MESSAGE}
        assert mailer.outbox == []
        assert tx_state["committed"] is True


@pytest.mark.asyncio
async def test_synchronous_scheduling_failure_rolls_back_transaction_atomically(monkeypatch):
    """FR-006: Si falla síncronamente la programación de la tarea de correo, la transacción hace ROLLBACK."""
    app, mailer, tx_state = _build_mock_app(register_result="pending_confirmation")

    def _boom(self, *args, **kwargs):
        raise RuntimeError("background queue unavailable")

    monkeypatch.setattr(BackgroundTasks, "add_task", _boom)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/v1/leads",
            json={
                "email": "atomic@example.com",
                "purpose": "brand_news",
                "source": "home_final_cta",
                "consent": True,
            },
        )

    assert tx_state["rolled_back"] is True
    assert tx_state["committed"] is False
    assert mailer.outbox == []
    assert resp.status_code == 503
    body = resp.json()
    assert body["error"]["code"] == "TEMPORARY_UNAVAILABLE"
    assert "background queue unavailable" not in resp.text


@pytest.mark.asyncio
async def test_smtp_mailer_retries_with_exponential_backoff_and_recovers(monkeypatch):
    """FR-008: Reintentos exponenciales (por defecto 60, 300, 900 s) inyectables para recuperación asíncrona."""
    settings = _make_settings()
    recorded_delays: list[float] = []

    async def _fake_sleep(delay: float) -> None:
        recorded_delays.append(delay)

    mailer = SmtpMailer(settings, retry_delays=(60.0, 300.0, 900.0), sleep_fn=_fake_sleep)
    attempts = 0

    def _flaky_send(msg):
        nonlocal attempts
        attempts += 1
        if attempts < 3:
            raise ConnectionError("smtp://user:supersecret@smtp.zaven.test:587 refused")

    monkeypatch.setattr(mailer, "_send", _flaky_send)

    await mailer.send_confirmation(
        "cliente@example.com",
        "Cliente",
        "https://zaven.test/confirmar?token=SECRET_TOKEN_XYZ",
        origin="home_final_cta",
    )

    assert attempts == 3
    assert recorded_delays == [60.0, 300.0]


@pytest.mark.asyncio
async def test_smtp_mailer_exhausts_three_retries_without_raising_or_leaking_pii(monkeypatch, caplog):
    """FR-008 / FR-009: Tras 1 intento inicial + 3 reintentos (1m/5m/15m) no lanza excepción ni filtra PII."""
    settings = _make_settings()
    recorded_delays: list[float] = []

    async def _fake_sleep(delay: float) -> None:
        recorded_delays.append(delay)

    mailer = SmtpMailer(settings, retry_delays=(60.0, 300.0, 900.0), sleep_fn=_fake_sleep)
    attempts = 0

    def _always_fail(msg):
        nonlocal attempts
        attempts += 1
        raise OSError("smtp://mailer:topsecretpassword@smtp.zaven.test:587 timeout")

    monkeypatch.setattr(mailer, "_send", _always_fail)

    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        await mailer.send_confirmation(
            "privado@example.com",
            "Privado",
            "https://zaven.test/confirmar?token=SUPER_SECRET_TOKEN_999",
            origin="home_final_cta",
        )

    assert attempts == 4  # 1 inicial + 3 reintentos (1m, 5m, 15m)
    assert recorded_delays == [60.0, 300.0, 900.0]
    joined = "\n".join(rec.getMessage() for rec in caplog.records)
    assert "privado@example.com" not in joined
    assert "SUPER_SECRET_TOKEN_999" not in joined
    assert "topsecretpassword" not in joined


# =============================================================================
# US2: Taxonomía cerrada de errores sin fuga interna (FR-005, FR-006, FR-007)
# =============================================================================


@pytest.mark.asyncio
async def test_validation_error_on_leads_uses_closed_taxonomy_without_details_or_field_leak():
    """FR-007: /v1/leads suprime error.details en 422 y nunca expone nombres de campos ni regex."""
    app, _, _ = _build_mock_app()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/v1/leads",
            json={
                "email": "secreto@invalid",
                "consent_privacy_policy": True,
                "purpose": "launch_notification",
                "source": "BAD SOURCE!",
            },
        )

    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert "details" not in body["error"]
    assert "consent_privacy_policy" not in resp.text
    assert "collection_slug" not in resp.text
    assert "secreto@invalid" not in resp.text
    assert "pattern" not in resp.text


@pytest.mark.asyncio
async def test_rate_limited_on_leads_returns_closed_code_and_headers():
    """FR-005 / FR-010: HTTP 429 con Retry-After, X-RateLimit-* y code RATE_LIMITED."""
    app, _, _ = _build_mock_app(lead_limit=2)
    payload = {
        "email": "quota@example.com",
        "purpose": "brand_news",
        "source": "home_final_cta",
        "consent": True,
    }
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.post("/v1/leads", json=payload)).status_code == 202
        assert (await client.post("/v1/leads", json=payload)).status_code == 202
        blocked = await client.post("/v1/leads", json=payload)

    assert blocked.status_code == 429
    assert "retry-after" in blocked.headers
    assert blocked.headers.get("x-ratelimit-limit") == "2"
    assert blocked.headers.get("x-ratelimit-remaining") == "0"
    body = blocked.json()
    assert body["error"] == "rate_limited"
    assert body["code"] == "RATE_LIMITED"
    assert isinstance(body["retry_after"], int) and body["retry_after"] >= 1


@pytest.mark.asyncio
async def test_db_and_pool_failures_on_leads_map_to_temporary_unavailable_503():
    """FR-006 / FR-007: Fallo de pool/DB en /v1/leads retorna 503 TEMPORARY_UNAVAILABLE sin SQLSTATE ni trazas."""
    import psycopg
    from psycopg_pool import PoolClosed, PoolTimeout

    for exc in (
        psycopg.OperationalError("FATAL: password authentication failed for postgresql://zaven:secret@db/zaven"),
        PoolTimeout("pool timeout acquiring connection"),
        PoolClosed("pool is closed"),
    ):
        app, _, _ = _build_mock_app(register_result=exc)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.post(
                "/v1/leads",
                json={
                    "email": "dbdown@example.com",
                    "purpose": "brand_news",
                    "source": "home_final_cta",
                    "consent": True,
                },
            )
        assert resp.status_code == 503
        body = resp.json()
        assert body["error"]["code"] == "TEMPORARY_UNAVAILABLE"
        assert (
            body["error"]["message"]
            == "No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."
        )
        assert "details" not in body["error"]
        assert "postgresql://" not in resp.text
        assert "secret" not in resp.text
        assert "pool" not in resp.text.lower()


# =============================================================================
# US3: Auditoría estructurada sin PII para las 5 clases auditables (FR-009)
# =============================================================================


def test_lead_audit_event_schema_immutability_and_masking():
    """FR-009 / SC-003 / SC-004: Contrato exacto de 6 campos, frozen=True y enmascaramiento."""
    import re
    from dataclasses import FrozenInstanceError
    from app.lead_audit import build_lead_audit_event, mask_credentials, sanitize_origin

    assert sanitize_origin("home_final_cta") == "home_final_cta"
    assert sanitize_origin("BAD ORIGIN! <script>") == "unknown"
    assert sanitize_origin(None) == "unknown"

    masked = mask_credentials(
        "postgresql://zaven_api:SuperSecret99@db.zaven.internal:5432/zaven para ana@example.com"
    )
    assert "SuperSecret99" not in masked
    assert "://zaven_api:***@db.zaven.internal" in masked
    assert "ana@example.com" not in masked

    ev = build_lead_audit_event(
        origin="home_final_cta",
        action="lead.subscribe",
        error_code="HONEYPOT_TRIGGERED",
    )
    with pytest.raises(FrozenInstanceError):
        ev.origin = "otro"  # type: ignore[misc]

    data = ev.to_dict()
    assert set(data.keys()) == {
        "actor_type",
        "actor_id",
        "origin",
        "action",
        "error_code",
        "timestamp",
    }
    assert data["actor_type"] == "public_anonymous"
    assert data["actor_id"] is None
    assert data["origin"] == "home_final_cta"
    assert data["action"] == "lead.subscribe"
    assert data["error_code"] == "HONEYPOT_TRIGGERED"
    assert re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$", data["timestamp"])


@pytest.mark.asyncio
async def test_all_five_server_auditable_classes_emit_structured_json_without_pii(monkeypatch, caplog):
    """FR-009 / SC-004: Verifica emisión estructurada en las 5 clases auditables en servidor."""
    import psycopg

    def _parse_audit_records(records):
        return [json.loads(r.getMessage()) for r in records if r.name == "zaven.leads.audit"]

    # 1. HONEYPOT_TRIGGERED
    app, _, _ = _build_mock_app()
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            r = await client.post(
                "/v1/leads",
                json={
                    "email": "bot_secret_pii@example.com",
                    "purpose": "brand_news",
                    "source": "home_final_cta",
                    "consent": True,
                    "website": "https://evil.bot",
                },
            )
    assert r.status_code == 202
    events = _parse_audit_records(caplog.records)
    assert len(events) == 1
    assert events[0]["error_code"] == "HONEYPOT_TRIGGERED"
    assert events[0]["actor_type"] == "public_anonymous"
    assert events[0]["actor_id"] is None
    assert events[0]["origin"] == "home_final_cta"
    assert events[0]["action"] == "lead.subscribe"
    assert "bot_secret_pii@example.com" not in caplog.text
    assert "evil.bot" not in caplog.text

    # 2. RATE_LIMITED
    app, _, _ = _build_mock_app(lead_limit=1)
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            payload = {
                "email": "burst_pii@example.com",
                "purpose": "brand_news",
                "source": "home_final_cta",
                "consent": True,
            }
            assert (await client.post("/v1/leads", json=payload)).status_code == 202
            assert (await client.post("/v1/leads", json=payload)).status_code == 429
    events = _parse_audit_records(caplog.records)
    assert len(events) == 1
    assert events[0]["error_code"] == "RATE_LIMITED"
    assert events[0]["origin"] == "home_final_cta"
    assert "burst_pii@example.com" not in caplog.text

    # 3. VALIDATION_ERROR en servidor
    app, _, _ = _build_mock_app()
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            r = await client.post(
                "/v1/leads",
                json={
                    "email": "invalid_pii@example.com",
                    "purpose": "brand_news",
                    "source": "INVALID SOURCE!",
                    "consent": False,
                },
            )
    assert r.status_code == 422
    events = _parse_audit_records(caplog.records)
    assert len(events) == 1
    assert events[0]["error_code"] == "VALIDATION_ERROR"
    assert events[0]["origin"] == "unknown"
    assert "invalid_pii@example.com" not in caplog.text
    assert "INVALID SOURCE!" not in caplog.text

    # 4. TEMPORARY_UNAVAILABLE en servidor
    app, _, _ = _build_mock_app(
        register_result=psycopg.OperationalError("postgresql://u:MyPass@db:5432/zaven down")
    )
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            r = await client.post(
                "/v1/leads",
                json={
                    "email": "dbdown_pii@example.com",
                    "purpose": "brand_news",
                    "source": "home_final_cta",
                    "consent": True,
                },
            )
    assert r.status_code == 503
    events = _parse_audit_records(caplog.records)
    assert len(events) == 1
    assert events[0]["error_code"] == "TEMPORARY_UNAVAILABLE"
    assert events[0]["origin"] == "home_final_cta"
    assert "dbdown_pii@example.com" not in caplog.text
    assert "MyPass" not in caplog.text

    # 5. MAIL_DISPATCH_FAILED en despacho asíncrono
    settings = _make_settings()

    async def _no_sleep(_d: float) -> None:
        return None

    smtp = SmtpMailer(settings, retry_delays=(0.0, 0.0, 0.0), sleep_fn=_no_sleep)
    monkeypatch.setattr(smtp, "_send", lambda _msg: (_ for _ in ()).throw(OSError("smtp://u:SmtpPass@host")))
    caplog.clear()
    with caplog.at_level(logging.WARNING, logger="zaven.leads.audit"):
        await smtp.send_confirmation(
            "mailfail_pii@example.com",
            "User",
            "https://zaven.test/confirmar?token=SECRET_TOK_123",
            origin="home_final_cta",
        )
    events = _parse_audit_records(caplog.records)
    assert len(events) == 4  # 1 intento inicial + 3 reintentos
    assert all(e["error_code"] == "MAIL_DISPATCH_FAILED" for e in events)
    assert all(e["action"] == "lead.confirmation_dispatch" for e in events)
    assert all(e["origin"] == "home_final_cta" for e in events)
    assert "mailfail_pii@example.com" not in caplog.text
    assert "SECRET_TOK_123" not in caplog.text
    assert "SmtpPass" not in caplog.text


@pytest.mark.asyncio
async def test_console_mailer_logs_dev_confirm_link_only_in_dev_env(caplog):
    dev_settings = _make_settings().model_copy(update={"env": "dev"})
    test_settings = _make_settings().model_copy(update={"env": "test"})

    caplog.clear()
    with caplog.at_level(logging.INFO, logger="zaven.mail"):
        await ConsoleMailer(test_settings).send_confirmation(
            "secret_test@example.com", None, "https://zaven.test/confirmar?token=TOK_TEST_ONLY"
        )
    assert "TOK_TEST_ONLY" not in caplog.text
    assert "secret_test@example.com" not in caplog.text

    caplog.clear()
    with caplog.at_level(logging.INFO, logger="zaven.mail"):
        await ConsoleMailer(dev_settings).send_confirmation(
            "secret_dev@example.com", None, "http://localhost:4321/confirmar?token=TOK_DEV_LINK"
        )
    assert "http://localhost:4321/confirmar?token=TOK_DEV_LINK" in caplog.text
    assert "secret_dev@example.com" not in caplog.text


@pytest.mark.asyncio
async def test_configure_zaven_logging_emits_dev_confirm_link_without_root_handlers():
    """Regresión: bajo uvicorn el root logger tiene nivel WARNING y sin handlers; zaven.* debe emitir INFO en dev."""
    import io
    from app.main import configure_zaven_logging

    zaven_logger = logging.getLogger("zaven")
    mail_logger = logging.getLogger("zaven.mail")
    orig_level = zaven_logger.level
    orig_handlers = list(zaven_logger.handlers)
    orig_mail_level = mail_logger.level
    stream = io.StringIO()

    try:
        zaven_logger.handlers.clear()
        zaven_logger.setLevel(logging.NOTSET)
        mail_logger.setLevel(logging.NOTSET)

        configure_zaven_logging(env="dev", stream=stream, force_handler=True)
        # Idempotencia: una segunda llamada no debe duplicar handlers
        configure_zaven_logging(env="dev", stream=stream, force_handler=True)

        assert len(zaven_logger.handlers) == 1
        assert mail_logger.getEffectiveLevel() == logging.INFO

        dev_settings = _make_settings().model_copy(update={"env": "dev"})
        await ConsoleMailer(dev_settings).send_confirmation(
            "privado@example.com",
            "Cliente",
            "http://localhost:4321/confirmar?token=DEV_STREAM_TOK_123",
        )

        output = stream.getvalue()
        assert "dev_confirm_link=http://localhost:4321/confirmar?token=DEV_STREAM_TOK_123" in output
        assert "privado@example.com" not in output
    finally:
        zaven_logger.handlers[:] = orig_handlers
        zaven_logger.setLevel(orig_level)
        mail_logger.setLevel(orig_mail_level)




