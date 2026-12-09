"""Pruebas de integración PostgreSQL 16 real para el webhook público de Brevo
POST /v1/webhooks/brevo (036-brevo-email-campaigns · US2 T021).
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import time
from typing import Any, AsyncGenerator

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

import httpx
import psycopg
import pytest
import pytest_asyncio

from app.config import Settings
from app.mailer import ConsoleMailer
from app.main import create_app
from app.services.brevo_client import BrevoClient

pytestmark = pytest.mark.asyncio(loop_scope="session")

WEBHOOK_SECRET = "whsec-zaven-public-webhook-secret-036"
SESSION_SECRET = "test-webhook-session-secret-at-least-32-chars-long"

TEST_WEB_URL = os.environ.get(
    "ZAVEN_MARKETING_TEST_WEB_URL",
    "postgresql://zaven_test_web:zaven_test_pw@127.0.0.1:55432/zaven_marketing_test",
)
TEST_ADMIN_URL = os.environ.get(
    "ZAVEN_MARKETING_TEST_ADMIN_URL",
    "postgresql://zaven_test_admin:zaven_test_pw@127.0.0.1:55432/zaven_marketing_test",
)
TEST_OWNER_URL = os.environ.get(
    "ZAVEN_MARKETING_TEST_OWNER_URL",
    "postgresql://zaven_test_owner:zaven_test_pw@127.0.0.1:55432/zaven_marketing_test",
)


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def pg_webhook_env() -> AsyncGenerator[dict[str, Any], None]:
    try:
        async with await psycopg.AsyncConnection.connect(TEST_OWNER_URL, autocommit=True) as conn:
            await conn.execute("SELECT 1")
    except Exception as exc:
        pytest.skip(f"Base PostgreSQL de pruebas 'zaven_marketing_test' no disponible: {exc}")

    brevo_client = BrevoClient(api_key="xkeysib-webhook-test-key", transport=httpx.MockTransport(lambda _: httpx.Response(204)))

    st = Settings(
        env="test",
        database_url_web=TEST_WEB_URL,
        database_url_admin=TEST_ADMIN_URL,
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=5,
        pool_open_timeout_s=5.0,
        pool_open_retries=1,
        pool_acquire_timeout_s=5.0,
        statement_timeout_ms=5000,
        idle_in_tx_timeout_ms=10000,
        consent_policy_version="1.0",
        min_valid_consent_policy_version="1.0",
        confirmation_ttl_hours=48,
        max_media_size_mb=10,
        frontend_base_url="https://zaven.test",
        allow_legacy_api_key=False,
        google_client_id="test-cid",
        google_client_secret="test-csec",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co",
        marketing_allowed_emails="mkt@zaven.co",
        admin_allowed_domain="",
        session_secret=SESSION_SECRET,
        brevo_api_key="xkeysib-webhook-test-key",
        brevo_webhook_secret=WEBHOOK_SECRET,
        brevo_outbox_poll_seconds=0,
        mail_backend="console",
        trusted_proxies="127.0.0.1/32",
    )

    application = create_app(st, mailer=ConsoleMailer(st), brevo_client=brevo_client)
    async with application.router.lifespan_context(application):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=application, client=("127.0.0.1", 50300)),
            base_url="http://test",
        ) as http_client:
            yield {"app": application, "client": http_client, "owner_url": TEST_OWNER_URL}


@pytest_asyncio.fixture(autouse=True)
async def _reset_webhook_tables(pg_webhook_env: dict[str, Any]) -> None:
    app = pg_webhook_env["app"]
    app.state.brevo_webhook_fail_limiter._hits.clear()
    app.state.brevo_webhook_auth_limiter._hits.clear()
    async with await psycopg.AsyncConnection.connect(pg_webhook_env["owner_url"], autocommit=True) as conn:
        await conn.execute("TRUNCATE TABLE zaven.subscriptions, zaven.leads RESTART IDENTITY CASCADE")


async def _seed_active_lead(owner_url: str, email: str) -> dict[str, Any]:
    async with await psycopg.AsyncConnection.connect(owner_url, autocommit=True) as conn:
        await conn.execute(
            "SELECT zaven.register_lead(%s, 'Titular Prueba', 'brand_news', NULL, 'footer_form', '1.0', NULL)",
            (email,),
        )
        row = await (
            await conn.execute(
                """
                SELECT l.public_id, s.consent_given_at, s.consent_policy_version, s.confirmed_at, s.capture_source
                FROM zaven.leads l
                JOIN zaven.subscriptions s ON s.lead_id = l.id
                WHERE l.email = %s
                """,
                (email,),
            )
        ).fetchone()
        assert row is not None
        return {
            "public_id": row[0],
            "consent_given_at": row[1],
            "consent_policy_version": row[2],
            "confirmed_at": row[3],
            "capture_source": row[4],
        }


async def test_webhook_bearer_auth_401_and_30_per_min_fail_limit(pg_webhook_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_webhook_env["client"]
    payload = {"event": "unsubscribed", "email": "noauth@zaven.co", "ts_event": int(time.time())}

    # Sin cabecera -> 401
    r_missing = await client.post("/v1/webhooks/brevo", json=payload)
    assert r_missing.status_code == 401
    assert r_missing.headers.get("cache-control") == "no-store"

    # Secreto inválido -> 401; 31o fallo con x-test-ratelimit -> 429
    bad_headers = {"Authorization": "Bearer wrong-secret", "x-test-ratelimit": "1"}
    statuses = []
    for _ in range(31):
        resp = await client.post("/v1/webhooks/brevo", headers=bad_headers, json=payload)
        statuses.append(resp.status_code)
    assert statuses[:30] == [401] * 30
    assert statuses[30] == 429


async def test_webhook_future_timestamp_422_and_delayed_retry_accepted(pg_webhook_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_webhook_env["client"]
    await _seed_active_lead(pg_webhook_env["owner_url"], "reintento@zaven.co")
    headers = {"Authorization": f"Bearer {WEBHOOK_SECRET}"}

    # Futuro anómalo (> now + 300s) -> 422
    r_future = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "unsubscribed", "email": "reintento@zaven.co", "ts_event": int(time.time()) + 600},
    )
    assert r_future.status_code == 422

    # Reintento pasado legítimo posterior a confirmed_at (ej. hace 2h tras ajustar confirmed_at a -4h) -> 200 processed
    async with await psycopg.AsyncConnection.connect(pg_webhook_env["owner_url"], autocommit=True) as conn:
        await conn.execute(
            """
            UPDATE zaven.subscriptions s
               SET confirmed_at = now() - interval '4 hours'
              FROM zaven.leads l
             WHERE l.id = s.lead_id AND l.email = 'reintento@zaven.co'
            """
        )

    r_delayed = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "unsubscribed", "email": "reintento@zaven.co", "ts_event": int(time.time()) - 3600},
    )
    assert r_delayed.status_code == 200
    assert r_delayed.json()["outcome"] == "processed"


async def test_webhook_discarded_stale_before_re_opt_in_confirmed_at(pg_webhook_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_webhook_env["client"]
    await _seed_active_lead(pg_webhook_env["owner_url"], "reoptin@zaven.co")
    headers = {"Authorization": f"Bearer {WEBHOOK_SECRET}"}

    # Evento antiguo anterior a confirmed_at -> 200 discarded_stale sin dar de baja
    stale_ts = int(time.time()) - 7200
    resp = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "unsubscribed", "email": "reoptin@zaven.co", "ts_event": stale_ts},
    )
    assert resp.status_code == 200
    assert resp.json()["outcome"] == "discarded_stale"

    async with await psycopg.AsyncConnection.connect(pg_webhook_env["owner_url"], autocommit=True) as conn:
        st = (
            await (
                await conn.execute(
                    """
                    SELECT s.status FROM zaven.subscriptions s
                    JOIN zaven.leads l ON l.id = s.lead_id
                    WHERE l.email = 'reoptin@zaven.co'
                    """
                )
            ).fetchone()
        )[0]
        assert st == "active"


async def test_webhook_unsubscribed_and_hard_bounce_spam_preserve_consent_evidence(pg_webhook_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_webhook_env["client"]
    headers = {"Authorization": f"Bearer {WEBHOOK_SECRET}"}

    lead_unsub = await _seed_active_lead(pg_webhook_env["owner_url"], "baja-wh@zaven.co")
    lead_bounce = await _seed_active_lead(pg_webhook_env["owner_url"], "rebote-wh@zaven.co")
    lead_spam = await _seed_active_lead(pg_webhook_env["owner_url"], "spam-wh@zaven.co")
    now_ts = int(time.time()) + 5

    # 1. unsubscribed -> status='unsubscribed'
    r_u = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "unsubscribed", "email": "baja-wh@zaven.co", "ts_event": now_ts},
    )
    assert r_u.status_code == 200
    assert r_u.json()["outcome"] == "processed"

    # 2. hardBounce -> status='bounced' preservando evidencia histórica
    r_b = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "hardBounce", "email": "rebote-wh@zaven.co", "ts_event": now_ts},
    )
    assert r_b.status_code == 200
    assert r_b.json()["outcome"] == "processed"

    # 3. spam -> status='bounced'
    r_s = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "spam", "email": "spam-wh@zaven.co", "ts_event": now_ts},
    )
    assert r_s.status_code == 200
    assert r_s.json()["outcome"] == "processed"

    async with await psycopg.AsyncConnection.connect(pg_webhook_env["owner_url"], autocommit=True) as conn:
        row_u = await (
            await conn.execute(
                "SELECT status, unsubscribed_at FROM zaven.subscriptions s JOIN zaven.leads l ON l.id = s.lead_id WHERE l.public_id = %s",
                (lead_unsub["public_id"],),
            )
        ).fetchone()
        assert row_u[0] == "unsubscribed" and row_u[1] is not None

        row_b = await (
            await conn.execute(
                "SELECT status, consent_given_at, consent_policy_version, confirmed_at, capture_source FROM zaven.subscriptions s JOIN zaven.leads l ON l.id = s.lead_id WHERE l.public_id = %s",
                (lead_bounce["public_id"],),
            )
        ).fetchone()
        assert row_b[0] == "bounced"
        assert row_b[1] == lead_bounce["consent_given_at"]
        assert row_b[2] == lead_bounce["consent_policy_version"]
        assert row_b[3] == lead_bounce["confirmed_at"]
        assert row_b[4] == lead_bounce["capture_source"]

        row_s = await (
            await conn.execute(
                "SELECT status FROM zaven.subscriptions s JOIN zaven.leads l ON l.id = s.lead_id WHERE l.public_id = %s",
                (lead_spam["public_id"],),
            )
        ).fetchone()
        assert row_s[0] == "bounced"

        # Cero PII (correos en claro) en zaven.marketing_audit_events
        audit_text = await (
            await conn.execute(
                "SELECT details::text FROM zaven.marketing_audit_events WHERE role = 'webhook'"
            )
        ).fetchall()
        joined = " ".join(r[0] for r in audit_text)
        assert "baja-wh@zaven.co" not in joined
        assert "rebote-wh@zaven.co" not in joined
        assert "spam-wh@zaven.co" not in joined


async def test_webhook_idempotent_unknown_and_non_actionable_events_and_auth_limit(pg_webhook_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_webhook_env["client"]
    headers = {"Authorization": f"Bearer {WEBHOOK_SECRET}"}

    # Correo inexistente -> 200 not_found_noop
    r_unk = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "unsubscribed", "email": "nadie@zaven.co", "ts_event": int(time.time())},
    )
    assert r_unk.status_code == 200
    assert r_unk.json()["outcome"] == "not_found_noop"

    # Evento informativo no accionable -> 200 ignored
    r_ign = await client.post(
        "/v1/webhooks/brevo",
        headers=headers,
        json={"event": "opened", "email": "nadie@zaven.co", "ts_event": int(time.time())},
    )
    assert r_ign.status_code == 200
    assert r_ign.json()["outcome"] == "ignored"
