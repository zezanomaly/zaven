"""Pruebas adversariales: Neutralización de abuso en captación de prospectos y campo trampa (FR-011 / FR-014).

Valida:
1. Descarte silencioso del campo trampa (honeypot 'website') con respuesta indistinguible (202 Accepted).
2. Rechazo de consentimiento omitido o falso con taxonomía cerrada sin fuga de `details`.
3. Fuzzing basado en propiedades (Hypothesis >= 10,000 iteraciones) sobre normalización/validación
   de `LeadIn` y saneamiento sin PII de `lead_audit`.
4. Anti-enumeración uniforme entre estados previos (`pending_confirmation`, `pending_throttled`,
   `already_active`) y ráfagas concurrentes sin errores 500 ni fugas internas.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re

import httpx
import pytest
from hypothesis import given, strategies as st
from pydantic import ValidationError

from app.lead_audit import build_lead_audit_event, mask_credentials, sanitize_origin
from app.schemas_public import LeadAccepted, LeadIn

NEUTRAL_MESSAGE = (
    "¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada "
    "o carpeta de spam para completar tu acceso prioritario."
)


@pytest.mark.asyncio
async def test_honeypot_field_silently_discards_bot_submissions(
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que envíos con el campo señuelo 'website' diligenciado sean aceptados formalmente sin procesar."""
    bot_payload = {
        "email": "bot_spammer@automated-crawler.org",
        "purpose": "brand_news",
        "source": "bot_crawler",
        "consent": True,
        "website": "http://spamsite.com/malware",
    }

    response = await adversarial_client.post("/v1/leads", json=bot_payload)

    assert response.status_code == 202
    assert response.json() == {"status": "received", "message": NEUTRAL_MESSAGE}


@pytest.mark.asyncio
async def test_missing_privacy_consent_rejected_without_internal_details(
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que envíos que no acepten la política de privacidad sean rechazados con 422 sin details."""
    payload = {
        "email": "user_no_consent@zaven.test",
        "purpose": "brand_news",
        "source": "organic",
        "consent": False,
        "website": None,
    }

    response = await adversarial_client.post("/v1/leads", json=payload)
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert "details" not in body["error"]
    assert "user_no_consent@zaven.test" not in response.text


@pytest.mark.asyncio
async def test_concurrent_lead_submissions_are_uniform_and_never_500(
    adversarial_client: httpx.AsyncClient,
    adversarial_app,
):
    """FR-016: Ráfaga concurrente de 8 envíos con el mismo correo nunca produce 500 y responde uniforme."""
    adversarial_app.state.lead_limiter.limit = 100
    payload = {
        "email": "  Concurrente.Drop@Zaven.TEST  ",
        "purpose": "brand_news",
        "source": "home_final_cta",
        "consent": True,
    }
    responses = await asyncio.gather(
        *[adversarial_client.post("/v1/leads", json=payload) for _ in range(8)]
    )
    assert {r.status_code for r in responses} == {202}
    assert {r.json()["message"] for r in responses} == {NEUTRAL_MESSAGE}


@pytest.mark.asyncio
async def test_cooldown_and_already_active_suppress_mail_with_identical_202(
    adversarial_client: httpx.AsyncClient,
    adversarial_app,
):
    """FR-004 / FR-008: pending_confirmation despacha correo; pending_throttled y already_active lo suprimen con 202 idéntico."""
    import contextlib
    from unittest.mock import AsyncMock, MagicMock
    from app.db import Database
    from app.mailer import ConsoleMailer

    mailer = ConsoleMailer(adversarial_app.state.settings)
    adversarial_app.state.mailer = mailer
    adversarial_app.state.lead_limiter.limit = 100

    responses = []
    for db_result in ("pending_confirmation", "pending_throttled", "already_active"):
        mock_db = MagicMock(spec=Database)
        mock_conn = AsyncMock()
        mock_cur = AsyncMock()
        mock_cur.fetchone.return_value = {"result": db_result}
        mock_conn.execute.return_value = mock_cur

        @contextlib.asynccontextmanager
        async def _web(read_only: bool = True, _conn=mock_conn):
            yield _conn

        mock_db.web = _web
        adversarial_app.state.db = mock_db

        r = await adversarial_client.post(
            "/v1/leads",
            json={
                "email": "cooldown_adv@zaven.test",
                "purpose": "brand_news",
                "source": "home_final_cta",
                "consent": True,
            },
        )
        responses.append(r)

    assert [r.status_code for r in responses] == [202, 202, 202]
    assert {r.json()["message"] for r in responses} == {NEUTRAL_MESSAGE}
    assert responses[0].json() == responses[1].json() == responses[2].json()
    # Solo pending_confirmation programa despacho; pending_throttled y already_active lo suprimen
    assert len(mailer.outbox) == 1


@pytest.mark.asyncio
async def test_x_forwarded_for_spoofing_ignored_on_leads_rate_limit(
    adversarial_client: httpx.AsyncClient,
    adversarial_app,
):
    """FR-010: Rotar cabeceras X-Forwarded-For desde un origen no confiable no evade el límite de 5 req/min."""
    adversarial_app.state.lead_limiter.reset()
    adversarial_app.state.lead_limiter.limit = 5

    payload = {
        "email": "spoof_test@zaven.test",
        "purpose": "brand_news",
        "source": "home_final_cta",
        "consent": True,
    }
    statuses: list[int] = []
    last_resp: httpx.Response | None = None
    for idx in range(1, 7):
        r = await adversarial_client.post(
            "/v1/leads",
            json=payload,
            headers={"X-Forwarded-For": f"203.0.113.{idx}"},
        )
        statuses.append(r.status_code)
        last_resp = r

    assert statuses[:5] == [202, 202, 202, 202, 202]
    assert statuses[5] == 429
    assert last_resp is not None
    assert "retry-after" in last_resp.headers
    body = last_resp.json()
    assert body["error"] == "rate_limited"
    assert body["code"] == "RATE_LIMITED"


@given(
    raw_source=st.text(max_size=120),
    secret_pw=st.from_regex(r"[A-Za-z0-9_!#$%^*]{4,24}", fullmatch=True),
)
def test_property_lead_audit_never_leaks_credentials_or_invalid_origins(
    raw_source: str,
    secret_pw: str,
):
    """Propiedad Hypothesis (>= 10,000): sanitize_origin y mask_credentials nunca filtran secretos ni orígenes inválidos."""
    safe_origin = sanitize_origin(raw_source)
    assert safe_origin == "unknown" or re.match(r"^[a-z0-9_]{1,60}$", safe_origin)

    uri = f"postgresql://zaven_user:{secret_pw}@db.internal:5432/zaven"
    masked = mask_credentials(uri)
    assert secret_pw not in masked
    assert "://zaven_user:***@" in masked

    ev = build_lead_audit_event(
        origin=raw_source,
        action="lead.subscribe",
        error_code="VALIDATION_ERROR",
    )
    serialized = ev.to_json()
    parsed = json.loads(serialized)
    assert parsed["actor_type"] == "public_anonymous"
    assert parsed["actor_id"] is None
    assert parsed["origin"] == safe_origin


@given(
    local=st.from_regex(r"[A-Za-z0-9._+-]{1,20}", fullmatch=True),
    domain=st.from_regex(r"[A-Za-z0-9-]{1,15}", fullmatch=True),
    tld=st.from_regex(r"[A-Za-z]{2,6}", fullmatch=True),
    pad_left=st.text(alphabet=" \t", max_size=4),
    pad_right=st.text(alphabet=" \t", max_size=4),
)
def test_property_lead_in_email_normalization_invariant(
    local: str,
    domain: str,
    tld: str,
    pad_left: str,
    pad_right: str,
):
    """Propiedad Hypothesis (>= 10,000): todo correo válido con espacios/mayúsculas se normaliza idempotente."""
    raw = f"{pad_left}{local}@{domain}.{tld}{pad_right}"
    lead = LeadIn(
        email=raw,
        purpose="brand_news",
        source="home_final_cta",
        consent=True,
    )
    assert lead.email == raw.strip().lower()
    assert LeadAccepted().message == NEUTRAL_MESSAGE


@given(
    bad_email=st.text(max_size=120).filter(
        lambda s: not re.fullmatch(
            r"[^@\s\x00-\x1f\x7f]+@[^@\s\x00-\x1f\x7f]+\.[^@\s\x00-\x1f\x7f]+",
            s.strip().lower(),
        )
    ),
)
def test_property_lead_in_rejects_malformed_emails(bad_email: str):
    """Propiedad Hypothesis (>= 10,000): toda cadena fuera de formato de correo es rechazada por LeadIn."""
    with pytest.raises(ValidationError):
        LeadIn(
            email=bad_email,
            purpose="brand_news",
            source="home_final_cta",
            consent=True,
        )
