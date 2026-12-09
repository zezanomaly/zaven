"""Pruebas de integración PostgreSQL 16 real + httpx.MockTransport para Marketing / Brevo
(036-brevo-email-campaigns · US1 T013, US2 T020, US3 T027, US4 T031, US5 T036).
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import uuid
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
from app.oauth import COOKIE_NAME, create_session_token
from app.services.brevo_client import BrevoClient

pytestmark = pytest.mark.asyncio(loop_scope="session")

SESSION_SECRET = "test-marketing-session-secret-at-least-32-chars-long"
BREVO_API_KEY = "xkeysib-test-secret-do-not-leak-036"
BREVO_WEBHOOK_SECRET = "whsec-zaven-test-secret-036-minimum"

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


class FakeBrevoHarness:
    """MockTransport determinista para Brevo API v3 configurable por cada test."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.calls: list[tuple[str, str, dict[str, Any] | None]] = []
        self.degraded_status: int | None = None
        self.empty_catalogs: bool = False
        self.fail_send_now: bool = False
        self.send_now_delay_s: float = 0.0
        self.fail_import_on_call: int | None = None
        self.import_call_count: int = 0
        self.fail_propagation: bool = False
        self.imported_batches: list[dict[str, Any]] = []
        self.next_campaign_id: int = 9001
        self.templates: list[dict[str, Any]] = [
            {"id": 101, "name": "Drop ZAVEN 01", "subject": "Lanzamiento oficial", "isActive": True},
            {"id": 102, "name": "Plantilla Inactiva", "subject": "Inactiva", "isActive": False},
        ]
        self.lists: list[dict[str, Any]] = [
            {"id": 5, "name": "Suscriptores ZAVEN", "uniqueSubscribers": 120, "totalSubscribers": 125},
            {"id": 6, "name": "Lista Vacía", "uniqueSubscribers": 0, "totalSubscribers": 0},
        ]
        self.senders: list[dict[str, Any]] = [
            {"id": 7, "name": "ZAVEN Studio", "email": "hola@zaven.co", "active": True},
            {"id": 8, "name": "No Verificado", "email": "pendiente@zaven.co", "active": False},
        ]
        self.campaigns: dict[int, dict[str, Any]] = {}

    async def handle(self, request: httpx.Request) -> httpx.Response:
        body: dict[str, Any] | None = None
        if request.content:
            try:
                body = json.loads(request.content.decode("utf-8"))
            except Exception:
                body = None
        self.calls.append((request.method, request.url.path, body))

        if self.degraded_status is not None:
            return httpx.Response(
                self.degraded_status,
                json={"code": "unauthorized", "message": f"Invalid key {BREVO_API_KEY}"},
            )

        path = request.url.path
        if request.method == "GET" and path == "/v3/smtp/templates":
            items = [] if self.empty_catalogs else self.templates
            return httpx.Response(200, json={"templates": items})

        if request.method == "GET" and path == "/v3/contacts/lists":
            items = [] if self.empty_catalogs else self.lists
            return httpx.Response(200, json={"lists": items})

        if request.method == "GET" and path == "/v3/senders":
            items = [] if self.empty_catalogs else self.senders
            return httpx.Response(200, json={"senders": items})

        if request.method == "POST" and path == "/v3/emailCampaigns":
            cid = self.next_campaign_id
            self.next_campaign_id += 1
            scheduled_at = body.get("scheduledAt") if body else None
            self.campaigns[cid] = {
                "id": cid,
                "name": (body or {}).get("name", "Campaña"),
                "status": "queued" if scheduled_at else "draft",
                "scheduledAt": scheduled_at,
                "statistics": {"globalStats": {"sent": 0, "delivered": 0, "uniqueViews": 0, "uniqueClicks": 0, "unsubscriptions": 0, "hardBounces": 0, "softBounces": 0}},
            }
            return httpx.Response(201, json={"id": cid})

        if request.method == "POST" and path.startswith("/v3/emailCampaigns/") and path.endswith("/sendNow"):
            if self.send_now_delay_s > 0:
                await asyncio.sleep(self.send_now_delay_s)
            if self.fail_send_now:
                return httpx.Response(500, json={"code": "provider_error", "message": "Temporary dispatch outage"})
            cid = int(path.split("/")[3])
            if cid in self.campaigns:
                self.campaigns[cid]["status"] = "inProcess"
            return httpx.Response(204)

        if request.method == "GET" and path.startswith("/v3/emailCampaigns/"):
            cid = int(path.split("/")[3])
            data = self.campaigns.get(
                cid,
                {
                    "id": cid,
                    "status": "draft",
                    "statistics": {"globalStats": {"sent": 0, "delivered": 0, "uniqueViews": 0, "uniqueClicks": 0, "unsubscriptions": 0, "hardBounces": 0, "softBounces": 0}},
                },
            )
            return httpx.Response(200, json=data)

        if request.method == "POST" and path == "/v3/contacts/import":
            self.import_call_count += 1
            if self.fail_import_on_call == -1 or (
                self.fail_import_on_call is not None and self.import_call_count == self.fail_import_on_call
            ):
                return httpx.Response(503, json={"code": "provider_unavailable", "message": "Import batch failed"})
            if body:
                self.imported_batches.append(body)
            return httpx.Response(202, json={"processId": 5000 + self.import_call_count})

        if request.method in ("PUT", "DELETE") and path.startswith("/v3/contacts/"):
            if self.fail_propagation:
                return httpx.Response(503, json={"code": "provider_unavailable", "message": "Propagation outage"})
            return httpx.Response(204)

        return httpx.Response(404, json={"code": "not_found", "message": f"Unhandled {request.method} {path}"})


def _cookie_for(email: str, role: str) -> dict[str, str]:
    token, _ = create_session_token(email=email, session_secret=SESSION_SECRET, role=role)  # type: ignore[arg-type]
    return {"Cookie": f"{COOKIE_NAME}={token}"}


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def pg_marketing_env() -> AsyncGenerator[dict[str, Any], None]:
    try:
        async with await psycopg.AsyncConnection.connect(TEST_OWNER_URL, autocommit=True) as conn:
            await conn.execute("SELECT 1")
    except Exception as exc:
        pytest.skip(f"Base PostgreSQL de pruebas 'zaven_marketing_test' no disponible: {exc}")

    harness = FakeBrevoHarness()

    async def _noop_sleep(_: float) -> None:
        return None

    brevo_client = BrevoClient(
        api_key=BREVO_API_KEY,
        transport=httpx.MockTransport(harness.handle),
        sleep_fn=_noop_sleep,
    )

    st = Settings(
        env="test",
        database_url_web=TEST_WEB_URL,
        database_url_admin=TEST_ADMIN_URL,
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=8,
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
        brevo_api_key=BREVO_API_KEY,
        brevo_webhook_secret=BREVO_WEBHOOK_SECRET,
        brevo_default_list_id=5,
        brevo_outbox_poll_seconds=0,
        mail_backend="console",
        trusted_proxies="127.0.0.1/32",
    )

    application = create_app(st, mailer=ConsoleMailer(st), brevo_client=brevo_client)
    async with application.router.lifespan_context(application):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=application, client=("127.0.0.1", 50200)),
            base_url="http://test",
        ) as http_client:
            yield {
                "app": application,
                "client": http_client,
                "harness": harness,
                "settings": st,
                "owner_url": TEST_OWNER_URL,
            }


@pytest_asyncio.fixture(autouse=True)
async def _reset_marketing_state(pg_marketing_env: dict[str, Any]) -> None:
    pg_marketing_env["harness"].reset()
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        await conn.execute(
            """
            TRUNCATE TABLE
                zaven.email_campaigns,
                zaven.brevo_sync_runs,
                zaven.brevo_propagation_outbox
            RESTART IDENTITY CASCADE
            """
        )


# ---------------------------------------------------------------------------
# US1 (T013): Catálogos, creación borrador/inmediato, 422, idempotencia, 409
# ---------------------------------------------------------------------------


async def test_get_catalogs_ready_empty_and_degraded_fr021(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # 1. Estado ready: solo activos
    resp = await client.get("/admin/v1/marketing/catalogs", headers=headers)
    assert resp.status_code == 200
    assert resp.headers.get("cache-control") == "no-store"
    data = resp.json()
    assert data["integration_status"] == "ready"
    assert data["default_list_id"] == 5
    assert [t["id"] for t in data["templates"]] == [101]
    assert [l["id"] for l in data["lists"]] == [5, 6]
    assert [s["id"] for s in data["senders"]] == [7]

    # 2. Catálogos vacíos
    harness.empty_catalogs = True
    resp_empty = await client.get("/admin/v1/marketing/catalogs", headers=headers)
    assert resp_empty.status_code == 200
    assert resp_empty.json()["integration_status"] == "ready"
    assert resp_empty.json()["templates"] == []
    assert resp_empty.json()["lists"] == []

    # 3. Degradación controlada ante 401 (FR-021) sin exponer API key
    harness.empty_catalogs = False
    harness.degraded_status = 401
    resp_deg = await client.get("/admin/v1/marketing/catalogs", headers=headers)
    assert resp_deg.status_code == 200
    deg_data = resp_deg.json()
    assert deg_data["integration_status"] == "degraded"
    assert deg_data["degraded_reason"]
    assert BREVO_API_KEY not in json.dumps(deg_data)


async def test_create_campaign_draft_and_validation_rejections_422(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # Creación borrador válida
    idem_key = f"idem-draft-{uuid.uuid4().hex[:16]}"
    resp = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Campaña Drop 01",
            "subject": "Descubre el Drop 01 de ZAVEN",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
            "idempotency_key": idem_key,
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["partial_created"] is False
    assert body["campaign"]["status"] == "draft"
    assert body["campaign"]["brevo_campaign_id"] >= 9001
    assert body["campaign"]["sender_email"] == "hola@zaven.co"
    assert not any(p.endswith("/sendNow") for _, p, _ in harness.calls)

    # 422 por nombre < 3 caracteres
    bad_name = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Ab",
            "subject": "Asunto válido",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert bad_name.status_code == 422

    # 422 por asunto con salto de línea
    bad_subject = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Nombre válido",
            "subject": "Asunto\r\ninyectado",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert bad_subject.status_code == 422

    # 422 por plantilla inactiva
    bad_tpl = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Plantilla inactiva",
            "subject": "Asunto válido",
            "template_id": 102,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert bad_tpl.status_code == 422
    assert bad_tpl.json()["error"]["code"] == "invalid_brevo_resource"

    # 422 por remitente no verificado
    bad_sender = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Remitente inactivo",
            "subject": "Asunto válido",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 8,
            "dispatch_mode": "draft",
        },
    )
    assert bad_sender.status_code == 422
    assert bad_sender.json()["error"]["code"] == "invalid_brevo_resource"

    # 422 por lista con 0 suscriptores confirmados
    empty_list = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Lista sin suscriptores",
            "subject": "Asunto válido",
            "template_id": 101,
            "list_id": 6,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert empty_list.status_code == 422
    assert empty_list.json()["error"]["code"] == "empty_recipient_list"


async def test_create_campaign_idempotency_and_partial_failure_recovery(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("admin@zaven.co", "admin")

    # Idempotencia
    idem_key = f"idem-dedup-{uuid.uuid4().hex[:16]}"
    payload = {
        "name": "Campaña Idempotente",
        "subject": "Asunto Idempotente",
        "template_id": 101,
        "list_id": 5,
        "sender_id": 7,
        "dispatch_mode": "draft",
        "idempotency_key": idem_key,
    }
    first = await client.post("/admin/v1/marketing/campaigns", headers=headers, json=payload)
    second = await client.post("/admin/v1/marketing/campaigns", headers=headers, json=payload)
    assert first.status_code == 201
    assert second.status_code in (200, 201)
    assert first.json()["campaign"]["public_id"] == second.json()["campaign"]["public_id"]
    create_calls = [c for c in harness.calls if c[0] == "POST" and c[1] == "/v3/emailCampaigns"]
    assert len(create_calls) == 1

    # Fallo parcial en send_now preserva borrador recuperable (partial_created=True)
    harness.fail_send_now = True
    partial_resp = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Campaña Fallo Parcial",
            "subject": "Prueba recuperación sendNow",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "send_now",
        },
    )
    assert partial_resp.status_code == 201
    p_data = partial_resp.json()
    assert p_data["partial_created"] is True
    assert p_data["dispatch_error"]
    assert p_data["campaign"]["status"] == "draft"
    public_id = p_data["campaign"]["public_id"]

    # Recuperación posterior con POST /send
    harness.fail_send_now = False
    recover_resp = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert recover_resp.status_code == 200
    assert recover_resp.json()["status"] == "sending"


async def test_send_campaign_now_concurrency_for_update_409_and_non_draft(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    created = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Campaña Concurrente",
            "subject": "Lock FOR UPDATE",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert created.status_code == 201
    public_id = created.json()["campaign"]["public_id"]

    harness.calls.clear()
    harness.send_now_delay_s = 0.08
    r1, r2 = await asyncio.gather(
        client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers),
        client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers),
    )
    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [200, 409]
    conflict_resp = r1 if r1.status_code == 409 else r2
    assert conflict_resp.json()["error"]["code"] == "campaign_not_in_draft"
    send_calls = [c for c in harness.calls if c[0] == "POST" and c[1].endswith("/sendNow")]
    assert len(send_calls) == 1

    # Reintentar enviar una campaña ya en sending devuelve 409
    again = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert again.status_code == 409


async def test_marketing_write_rate_limit_10_per_min(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    app = pg_marketing_env["app"]
    app.state.marketing_write_limiter._hits.clear()
    headers = {**_cookie_for("mkt@zaven.co", "marketing"), "x-test-ratelimit": "1"}

    codes: list[int] = []
    for i in range(11):
        resp = await client.post(
            "/admin/v1/marketing/campaigns",
            headers=headers,
            json={
                "name": f"Rate Limit {i}",
                "subject": f"Asunto RL {i}",
                "template_id": 101,
                "list_id": 5,
                "sender_id": 7,
                "dispatch_mode": "draft",
            },
        )
        codes.append(resp.status_code)

    assert codes[:10] == [201] * 10
    assert codes[10] == 429

    # T049: verificar persistencia real en zaven.marketing_audit_events del rechazo 429
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        rl_cnt = (
            await (
                await conn.execute(
                    """
                    SELECT COUNT(*) FROM zaven.marketing_audit_events
                    WHERE action = 'campaign_create'
                      AND outcome = 'rejected_rate_limit'
                      AND http_status = 429
                    """
                )
            ).fetchone()
        )[0]
        assert rl_cnt >= 1


# ---------------------------------------------------------------------------
# US2 (T020): Sincronización por finalidad, reanudación, cuotas y FR-019 outbox
# ---------------------------------------------------------------------------


async def _seed_leads_for_sync(owner_url: str) -> dict[str, Any]:
    """Crea una colección publicada + base mixta de suscriptores para validar Ley 1581."""
    slug = f"drop-{uuid.uuid4().hex[:6]}"
    async with await psycopg.AsyncConnection.connect(owner_url, autocommit=True) as conn:
        await conn.execute(
            "TRUNCATE TABLE zaven.subscriptions, zaven.leads RESTART IDENTITY CASCADE"
        )
        col_row = await (
            await conn.execute(
                """
                INSERT INTO zaven.collections (slug, name, status, launch_at)
                VALUES (%s, %s, 'published', now() + interval '10 days')
                RETURNING id, slug
                """,
                (slug, f"Colección {slug}"),
            )
        ).fetchone()
        assert col_row is not None
        col_id = col_row[0]

        # 1. Activo brand_news con nombre completo (elegible brand_news)
        await conn.execute(
            "SELECT zaven.register_lead('ana@zaven.co', 'Ana Rojas', 'brand_news', NULL, 'footer_form', '1.0', NULL)"
        )
        # 2. Activo brand_news sin full_name (elegible brand_news, NOMBRE debe ir "")
        await conn.execute(
            "SELECT zaven.register_lead('sin-nombre@zaven.co', NULL, 'brand_news', NULL, 'footer_form', '1.0', NULL)"
        )
        # 3. Activo launch_notification en la colección (NO elegible en brand_news, SÍ en launch_notification)
        await conn.execute(
            "SELECT zaven.register_lead('launch@zaven.co', 'Carlos Launch', 'launch_notification', %s, 'hero_form', '1.0', NULL)",
            (slug,),
        )
        # 4. Pendiente (sin confirmar) -> excluido
        await conn.execute(
            "SELECT zaven.register_lead('pendiente@zaven.co', 'Pendiente', 'brand_news', NULL, 'footer_form', '1.0', decode('00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff', 'hex'))"
        )
        # 5. Dado de baja -> excluido
        await conn.execute(
            "SELECT zaven.register_lead('baja@zaven.co', 'Baja', 'brand_news', NULL, 'footer_form', '1.0', NULL)"
        )
        baja_pub = (
            await (await conn.execute("SELECT public_id FROM zaven.leads WHERE email = 'baja@zaven.co'")).fetchone()
        )[0]
        await conn.execute("SELECT zaven.unsubscribe_lead(%s)", (baja_pub,))
        # 6. Bounced -> excluido
        await conn.execute(
            "SELECT zaven.register_lead('rebote@zaven.co', 'Rebote', 'brand_news', NULL, 'footer_form', '1.0', NULL)"
        )
        rebote_pub = (
            await (await conn.execute("SELECT public_id FROM zaven.leads WHERE email = 'rebote@zaven.co'")).fetchone()
        )[0]
        await conn.execute("SELECT zaven.mark_lead_bounced(%s)", (rebote_pub,))
        # 7. Anonimizado -> excluido
        await conn.execute(
            "SELECT zaven.register_lead('borrado@zaven.co', 'Borrado', 'brand_news', NULL, 'footer_form', '1.0', NULL)"
        )
        borrado_id = (
            await (await conn.execute("SELECT id FROM zaven.leads WHERE email = 'borrado@zaven.co'")).fetchone()
        )[0]
        await conn.execute("SELECT zaven.anonymize_lead(%s)", (borrado_id,))
        # 8. Versión política anterior ('0.9' < '1.0') -> excluido
        await conn.execute(
            "SELECT zaven.register_lead('vieja-politica@zaven.co', 'Vieja', 'brand_news', NULL, 'footer_form', '0.9', NULL)"
        )

        ana_pub = (
            await (await conn.execute("SELECT public_id FROM zaven.leads WHERE email = 'ana@zaven.co'")).fetchone()
        )[0]
        return {"slug": slug, "collection_id": col_id, "ana_public_id": ana_pub}


async def test_contacts_sync_filters_by_purpose_and_minimizes_attributes(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    seeded = await _seed_leads_for_sync(pg_marketing_env["owner_url"])
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # 1. Sincronización brand_news
    resp = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news"},
    )
    assert resp.status_code == 202
    sync_run_id = resp.json()["sync_run_id"]

    status_resp = await client.get(f"/admin/v1/marketing/contacts/sync/{sync_run_id}", headers=headers)
    assert status_resp.status_code == 200
    run = status_resp.json()
    assert run["status"] == "completed"
    assert run["total_eligible"] == 2
    assert run["contacts_synced"] == 2
    assert run["contacts_failed"] == 0
    assert run["contacts_excluded"] >= 5

    # Validar minimización estricta (solo email + NOMBRE, sin IDs internos)
    assert len(harness.imported_batches) == 1
    batch = harness.imported_batches[0]
    assert batch["emailBlacklist"] is False
    exported = {c["email"]: c for c in batch["jsonBody"]}
    assert set(exported.keys()) == {"ana@zaven.co", "sin-nombre@zaven.co"}
    assert exported["ana@zaven.co"] == {"email": "ana@zaven.co", "attributes": {"NOMBRE": "Ana Rojas"}}
    assert exported["sin-nombre@zaven.co"] == {"email": "sin-nombre@zaven.co", "attributes": {"NOMBRE": ""}}

    # 2. Sincronización launch_notification por collection_slug
    harness.imported_batches.clear()
    resp_l = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "launch_notification", "collection_slug": seeded["slug"]},
    )
    assert resp_l.status_code == 202
    run_l = (await client.get(f"/admin/v1/marketing/contacts/sync/{resp_l.json()['sync_run_id']}", headers=headers)).json()
    assert run_l["status"] == "completed"
    assert run_l["total_eligible"] == 1
    assert run_l["contacts_synced"] == 1
    assert [c["email"] for c in harness.imported_batches[0]["jsonBody"]] == ["launch@zaven.co"]


async def test_contacts_sync_partial_failure_resume_concurrency_and_quota(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    await _seed_leads_for_sync(pg_marketing_env["owner_url"])
    headers = _cookie_for("admin@zaven.co", "admin")

    # Simular lote con fallo persistente agotando reintentos -> failed/partial_failure
    harness.fail_import_on_call = -1
    r1 = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news"},
    )
    assert r1.status_code == 202
    run1_id = r1.json()["sync_run_id"]
    st1 = (await client.get(f"/admin/v1/marketing/contacts/sync/{run1_id}", headers=headers)).json()
    assert st1["status"] in ("partial_failure", "failed")
    assert st1["contacts_failed"] == 2

    # Reanudar desde run1_id con Brevo saludable -> completa sin duplicados
    harness.fail_import_on_call = None
    harness.imported_batches.clear()
    r2 = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news", "resume_from_run_id": run1_id},
    )
    assert r2.status_code == 202
    st2 = (await client.get(f"/admin/v1/marketing/contacts/sync/{r2.json()['sync_run_id']}", headers=headers)).json()
    assert st2["status"] == "completed"
    assert st2["contacts_synced"] == 2

    # 3a corrida dentro de 60 minutos permitida; 4a corrida -> 429 rate_limited
    r3 = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news"},
    )
    assert r3.status_code == 202

    r4 = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news"},
    )
    assert r4.status_code == 429

    # Corrida concurrente bloqueada por índice parcial ux_brevo_sync_runs_single_running -> 409
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        await conn.execute("TRUNCATE TABLE zaven.brevo_sync_runs RESTART IDENTITY CASCADE")
        await conn.execute(
            """
            INSERT INTO zaven.brevo_sync_runs (list_id, purpose, status, initiated_by)
            VALUES (5, 'brand_news', 'running', 'google:admin@zaven.co')
            """
        )
    conflict = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 5, "purpose": "brand_news"},
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "sync_already_running"


async def test_fr019_propagation_outbox_preflight_503_and_physical_delete(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    seeded = await _seed_leads_for_sync(pg_marketing_env["owner_url"])
    admin_headers = _cookie_for("admin@zaven.co", "admin")
    ana_pub = str(seeded["ana_public_id"])

    # 1. Brevo caído durante baja directa -> encola cifrado en outbox sin fallar baja local
    harness.fail_propagation = True
    unsub_resp = await client.post(f"/admin/v1/leads/{ana_pub}/unsubscribe", headers=admin_headers)
    assert unsub_resp.status_code == 200
    assert unsub_resp.json()["unsubscribed"] >= 1

    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        outbox_rows = await (
            await conn.execute("SELECT id, operation, encrypted_email FROM zaven.brevo_propagation_outbox")
        ).fetchall()
        assert len(outbox_rows) == 1
        assert outbox_rows[0][1] == "unsubscribe"
        assert b"ana@zaven.co" not in bytes(outbox_rows[0][2])

        # Verificar que audit.change_log redactó encrypted_email
        audit_rows = await (
            await conn.execute(
                """
                SELECT new_data->>'encrypted_email'
                FROM audit.change_log
                WHERE table_name = 'brevo_propagation_outbox'
                ORDER BY id DESC LIMIT 1
                """
            )
        ).fetchall()
        assert audit_rows and audit_rows[0][0] == "[redacted]"

    # 2. Mientras Brevo sigue caído y hay filas en outbox, preflight bloquea send_now con 503 brevo_outbox_pending
    blocked = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=admin_headers,
        json={
            "name": "Bloqueada por Outbox",
            "subject": "No debe enviarse",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "send_now",
        },
    )
    assert blocked.status_code == 503
    assert blocked.json()["error"]["code"] == "brevo_outbox_pending"

    # 3. Al recuperarse Brevo, el preflight drena y borra físicamente la fila del outbox y permite continuar
    harness.fail_propagation = False
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        await conn.execute("UPDATE zaven.brevo_propagation_outbox SET next_retry_at = now() - interval '1 second'")

    ok_resp = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=admin_headers,
        json={
            "name": "Desbloqueada tras Outbox",
            "subject": "Envío válido tras drenaje",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "send_now",
        },
    )
    assert ok_resp.status_code == 201
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        rem = (await (await conn.execute("SELECT COUNT(*) FROM zaven.brevo_propagation_outbox")).fetchone())[0]
        assert rem == 0

    # 4. Anonimización directa también propaga DELETE /v3/contacts/{email} a Brevo
    harness.calls.clear()
    anon_resp = await client.post(f"/admin/v1/leads/{ana_pub}/anonymize", headers=admin_headers)
    assert anon_resp.status_code == 200
    assert anon_resp.json()["anonymized"] is True
    assert any(m == "DELETE" and ("ana%40zaven.co" in p or "ana@zaven.co" in p) for m, p, _ in harness.calls)


# ---------------------------------------------------------------------------
# US3 (T027): Programación diferida en America/Bogota (UTC-5, >= 300s)
# ---------------------------------------------------------------------------


async def test_schedule_campaign_bogota_utc5_margin_and_409_on_send(pg_marketing_env: dict[str, Any]):
    from datetime import datetime, timedelta, timezone

    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # 1. Rechazo 422 si faltan menos de 300 segundos (ej. +240s) o está en pasado
    too_soon = (datetime.now(timezone.utc) + timedelta(seconds=240)).isoformat()
    r_soon = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Programada muy pronto",
            "subject": "No debe pasar",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "schedule",
            "scheduled_at": too_soon,
        },
    )
    assert r_soon.status_code == 422
    assert r_soon.json()["error"]["code"] == "schedule_margin_too_short"

    # 2. Acepta >= 300s (ej. +600s) -> 201 status='scheduled' y scheduledAt con offset -05:00 hacia Brevo
    harness.calls.clear()
    valid_future = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
    r_ok = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Campaña Programada Colombia",
            "subject": "Lanzamiento 9am Colombia",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "schedule",
            "scheduled_at": valid_future,
        },
    )
    assert r_ok.status_code == 201
    camp = r_ok.json()["campaign"]
    assert camp["status"] == "scheduled"
    assert camp["scheduled_at"] is not None

    create_calls = [body for m, p, body in harness.calls if m == "POST" and p == "/v3/emailCampaigns"]
    assert len(create_calls) == 1
    assert str(create_calls[0]["scheduledAt"]).endswith("-05:00")

    # 3. Llamar /send sobre una campaña ya programada -> 409 campaign_not_in_draft
    r_send = await client.post(f"/admin/v1/marketing/campaigns/{camp['public_id']}/send", headers=headers)
    assert r_send.status_code == 409
    assert r_send.json()["error"]["code"] == "campaign_not_in_draft"


# ---------------------------------------------------------------------------
# US4 (T031): Listado paginado + TTL 5 min en sent + detalle en tiempo real
# ---------------------------------------------------------------------------


async def test_list_campaigns_paginated_ttl_and_realtime_detail_metrics(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # Crear 2 campañas y ajustar estados/last_reconciled_at en PG16 para probar TTL de 5 min
    c1 = (
        await client.post(
            "/admin/v1/marketing/campaigns",
            headers=headers,
            json={
                "name": "Campaña Enviada Fresca",
                "subject": "Métricas frescas < 5 min",
                "template_id": 101,
                "list_id": 5,
                "sender_id": 7,
                "dispatch_mode": "draft",
            },
        )
    ).json()["campaign"]
    c2 = (
        await client.post(
            "/admin/v1/marketing/campaigns",
            headers=headers,
            json={
                "name": "Campaña Enviada Expirada",
                "subject": "Métricas > 5 min TTL",
                "template_id": 101,
                "list_id": 5,
                "sender_id": 7,
                "dispatch_mode": "draft",
            },
        )
    ).json()["campaign"]
    c3 = (
        await client.post(
            "/admin/v1/marketing/campaigns",
            headers=headers,
            json={
                "name": "Campaña Cero Entregas",
                "subject": "División segura 0.00%",
                "template_id": 101,
                "list_id": 5,
                "sender_id": 7,
                "dispatch_mode": "draft",
            },
        )
    ).json()["campaign"]

    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        await conn.execute(
            "UPDATE zaven.email_campaigns SET status = 'sent', last_reconciled_at = now() - interval '1 minute' WHERE public_id = %s",
            (c1["public_id"],),
        )
        await conn.execute(
            "UPDATE zaven.email_campaigns SET status = 'sent', last_reconciled_at = now() - interval '6 minutes' WHERE public_id = %s",
            (c2["public_id"],),
        )
        await conn.execute(
            "UPDATE zaven.email_campaigns SET status = 'sending', last_reconciled_at = now() - interval '1 minute' WHERE public_id = %s",
            (c3["public_id"],),
        )

    # Configurar métricas en Brevo para c1, c2, c3
    harness.campaigns[c1["brevo_campaign_id"]] = {
        "id": c1["brevo_campaign_id"],
        "status": "sent",
        "statistics": {"globalStats": {"sent": 100, "delivered": 99, "uniqueViews": 30, "uniqueClicks": 5, "unsubscriptions": 0, "hardBounces": 1, "softBounces": 0}},
    }
    harness.campaigns[c2["brevo_campaign_id"]] = {
        "id": c2["brevo_campaign_id"],
        "status": "sent",
        "statistics": {"globalStats": {"sent": 200, "delivered": 198, "uniqueViews": 60, "uniqueClicks": 10, "unsubscriptions": 0, "hardBounces": 1, "softBounces": 1}},
    }
    harness.campaigns[c3["brevo_campaign_id"]] = {
        "id": c3["brevo_campaign_id"],
        "status": "sent",
        "statistics": {"globalStats": {"sent": 0, "delivered": 0, "uniqueViews": 0, "uniqueClicks": 0, "unsubscriptions": 0, "hardBounces": 0, "softBounces": 0}},
    }

    harness.calls.clear()
    list_resp = await client.get("/admin/v1/marketing/campaigns?page=1&page_size=20", headers=headers)
    assert list_resp.status_code == 200
    page_data = list_resp.json()
    assert page_data["total"] == 3
    assert page_data["page"] == 1
    assert page_data["page_size"] == 20
    # Orden created_at DESC (c3 primero)
    assert [item["public_id"] for item in page_data["items"]] == [c3["public_id"], c2["public_id"], c1["public_id"]]

    # Brevo GET /v3/emailCampaigns/{id} se llamó para c3 (sending) y c2 (sent > 5 min), NO para c1 (sent < 5 min)!
    fetched_ids = {int(p.split("/")[3]) for m, p, _ in harness.calls if m == "GET" and p.startswith("/v3/emailCampaigns/")}
    assert c3["brevo_campaign_id"] in fetched_ids
    assert c2["brevo_campaign_id"] in fetched_ids
    assert c1["brevo_campaign_id"] not in fetched_ids

    # page_size > 50 -> 422
    bad_page = await client.get("/admin/v1/marketing/campaigns?page=1&page_size=51", headers=headers)
    assert bad_page.status_code == 422

    # Detalle en tiempo real SIEMPRE consulta Brevo aunque c1 tenga < 5 min
    harness.calls.clear()
    detail_c1 = await client.get(f"/admin/v1/marketing/campaigns/{c1['public_id']}", headers=headers)
    assert detail_c1.status_code == 200
    d1 = detail_c1.json()
    assert d1["metrics"]["delivered"] == 99
    assert d1["metrics"]["delivery_rate_pct"] == 99.0
    assert d1["metrics"]["open_rate_pct"] == 30.3
    assert d1["metrics"]["click_rate_pct"] == 5.05
    assert d1["metrics"]["unsubscribe_rate_pct"] == 0.0
    assert d1["metrics"]["total_bounces"] == 1
    assert d1["metrics"]["benchmarks"]["delivery_meets_target"] is True
    assert d1["metrics"]["benchmarks"]["open_meets_target"] is True
    assert d1["metrics"]["benchmarks"]["click_meets_target"] is True
    assert d1["metrics"]["benchmarks"]["unsubscribe_within_target"] is True

    # Campaña con 0 entregas -> 0.00 sin ZeroDivisionError
    detail_c3 = await client.get(f"/admin/v1/marketing/campaigns/{c3['public_id']}", headers=headers)
    assert detail_c3.status_code == 200
    m3 = detail_c3.json()["metrics"]
    assert m3["delivery_rate_pct"] == 0.0
    assert m3["open_rate_pct"] == 0.0
    assert m3["click_rate_pct"] == 0.0
    assert m3["unsubscribe_rate_pct"] == 0.0


# ---------------------------------------------------------------------------
# US5 (T036): Aislamiento RBAC fail-closed, auditoría sin PII y GET /metrics
# ---------------------------------------------------------------------------


async def test_rbac_isolation_audit_pii_free_and_operational_metrics(pg_marketing_env: dict[str, Any], caplog):
    from app.oauth import resolve_operator_role

    client: httpx.AsyncClient = pg_marketing_env["client"]
    mkt_headers = _cookie_for("mkt@zaven.co", "marketing")
    admin_headers = _cookie_for("admin@zaven.co", "admin")
    intruder_headers = _cookie_for("intruso@externo.co", "marketing")

    # 1. Sin sesión -> 401 + rastro auditado sin PII (T048)
    assert (await client.get("/admin/v1/marketing/catalogs")).status_code == 401
    assert (await client.get("/admin/v1/marketing/metrics")).status_code == 401

    # 2. Correo autenticado fuera de listas/dominio -> 403 forbidden_role fail-closed + rastro sin PII (T048)
    r_intruder = await client.get("/admin/v1/marketing/catalogs", headers=intruder_headers)
    assert r_intruder.status_code == 403
    assert r_intruder.json()["error"]["code"] == "forbidden_role"

    # 3. GET /auth/me refleja el rol real
    me_mkt = await client.get("/auth/me", headers=mkt_headers)
    assert me_mkt.status_code == 200 and me_mkt.json()["role"] == "marketing"
    me_adm = await client.get("/auth/me", headers=admin_headers)
    assert me_adm.status_code == 200 and me_adm.json()["role"] == "admin"

    # 4. Precedencia admin cuando un correo figura en ambas listas y enforcement estricto de allowed_domain (T050)
    assert resolve_operator_role("dual@zaven.co", {"dual@zaven.co"}, {"dual@zaven.co"}, "") == "admin"
    assert resolve_operator_role("dual@zaven.co", {"dual@zaven.co"}, {"dual@zaven.co"}, "zaven.co") == "admin"
    # T050: Con ZAVEN_ADMIN_ALLOWED_DOMAIN configurado, marketing NO escala a admin y dominios externos se rechazan
    assert resolve_operator_role("mkt@zaven.co", {"admin@zaven.co"}, {"mkt@zaven.co"}, "zaven.co") == "marketing"
    assert resolve_operator_role("externo@gmail.com", {"admin@zaven.co"}, {"externo@gmail.com"}, "zaven.co") is None
    assert resolve_operator_role("desconocido@zaven.co", {"admin@zaven.co"}, {"mkt@zaven.co"}, "zaven.co") is None
    assert resolve_operator_role("solo-dominio@zaven.co", set(), set(), "zaven.co") == "admin"

    # 5. Rol marketing bloqueado con 403 en superficies exclusivamente admin
    r_ord = await client.get("/admin/v1/orders", headers=mkt_headers)
    assert r_ord.status_code == 403
    assert r_ord.json()["error"]["code"] == "forbidden_role"

    r_prod = await client.get("/admin/v1/products", headers=mkt_headers)
    assert r_prod.status_code == 403
    assert r_prod.json()["error"]["code"] == "forbidden_role"

    # 6. Verificar rastro rbac_denied en zaven.marketing_audit_events sin PII ni API keys
    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        denied_cnt = (
            await (
                await conn.execute(
                    "SELECT COUNT(*) FROM zaven.marketing_audit_events WHERE action = 'rbac_denied' AND outcome = 'rejected_forbidden' AND http_status = 403"
                )
            ).fetchone()
        )[0]
        assert denied_cnt >= 3

        auth_401_cnt = (
            await (
                await conn.execute(
                    "SELECT COUNT(*) FROM zaven.marketing_audit_events WHERE outcome = 'rejected_auth' AND http_status = 401 AND role = 'anonymous'"
                )
            ).fetchone()
        )[0]
        assert auth_401_cnt >= 2

        all_audit = await (
            await conn.execute("SELECT actor, details::text FROM zaven.marketing_audit_events")
        ).fetchall()
        joined = " ".join(f"{r[0]} {r[1]}" for r in all_audit)
        assert BREVO_API_KEY not in joined
        assert BREVO_WEBHOOK_SECRET not in joined
        assert "intruso@externo.co" not in joined

    # 7. GET /admin/v1/marketing/metrics (FR-015) + emisión en logger zaven.metrics
    with caplog.at_level("INFO", logger="zaven.metrics"):
        m_resp = await client.get("/admin/v1/marketing/metrics", headers=mkt_headers)
    assert m_resp.status_code == 200
    assert m_resp.headers.get("cache-control") == "no-store"
    metrics_data = m_resp.json()
    assert "campaign_operations" in metrics_data
    assert "webhook_events" in metrics_data
    assert "recent_sync_runs" in metrics_data
    assert BREVO_API_KEY not in json.dumps(metrics_data)
    assert any("marketing_operational_metrics" in rec.getMessage() for rec in caplog.records)


# ---------------------------------------------------------------------------
# Phase 9 Convergence (T047, T049): Revalidación en /send, list_id en /sync y auditoría committed
# ---------------------------------------------------------------------------


async def test_convergence_send_revalidation_sync_list_check_and_rejection_audits(pg_marketing_env: dict[str, Any]):
    client: httpx.AsyncClient = pg_marketing_env["client"]
    harness: FakeBrevoHarness = pg_marketing_env["harness"]
    headers = _cookie_for("mkt@zaven.co", "marketing")

    # T047: Crear borrador válido y luego degradar sus recursos en Brevo antes de POST /send
    created = await client.post(
        "/admin/v1/marketing/campaigns",
        headers=headers,
        json={
            "name": "Borrador Revalidación T047",
            "subject": "Revalidar recursos en send",
            "template_id": 101,
            "list_id": 5,
            "sender_id": 7,
            "dispatch_mode": "draft",
        },
    )
    assert created.status_code == 201
    public_id = created.json()["campaign"]["public_id"]

    # 1. Plantilla desactivada -> 422 invalid_brevo_resource, 0 /sendNow, status sigue 'draft', auditado
    harness.calls.clear()
    harness.templates[0]["isActive"] = False
    r_tpl = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert r_tpl.status_code == 422
    assert r_tpl.json()["error"]["code"] == "invalid_brevo_resource"
    assert not any(p.endswith("/sendNow") for _, p, _ in harness.calls)
    harness.templates[0]["isActive"] = True

    # 2. Remitente desactivado -> 422 invalid_brevo_resource, 0 /sendNow
    harness.calls.clear()
    harness.senders[0]["active"] = False
    r_snd = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert r_snd.status_code == 422
    assert r_snd.json()["error"]["code"] == "invalid_brevo_resource"
    assert not any(p.endswith("/sendNow") for _, p, _ in harness.calls)
    harness.senders[0]["active"] = True

    # 3. Lista vaciada -> 422 empty_recipient_list, 0 /sendNow
    harness.calls.clear()
    harness.lists[0]["uniqueSubscribers"] = 0
    harness.lists[0]["totalSubscribers"] = 0
    r_lst = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert r_lst.status_code == 422
    assert r_lst.json()["error"]["code"] == "empty_recipient_list"
    assert not any(p.endswith("/sendNow") for _, p, _ in harness.calls)
    harness.lists[0]["uniqueSubscribers"] = 120
    harness.lists[0]["totalSubscribers"] = 125

    # Verificar que sigue en draft, luego enviar OK y re-enviar para verificar commit de auditoría 409
    r_ok = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert r_ok.status_code == 200
    assert r_ok.json()["status"] == "sending"
    r_409 = await client.post(f"/admin/v1/marketing/campaigns/{public_id}/send", headers=headers)
    assert r_409.status_code == 409

    # T049: list_id inexistente en POST /contacts/sync -> 422 invalid_brevo_resource + auditoría committed
    r_bad_list = await client.post(
        "/admin/v1/marketing/contacts/sync",
        headers=headers,
        json={"list_id": 999, "purpose": "brand_news"},
    )
    assert r_bad_list.status_code == 422
    assert r_bad_list.json()["error"]["code"] == "invalid_brevo_resource"

    async with await psycopg.AsyncConnection.connect(pg_marketing_env["owner_url"], autocommit=True) as conn:
        send_422_cnt = (
            await (
                await conn.execute(
                    """
                    SELECT COUNT(*) FROM zaven.marketing_audit_events
                    WHERE action = 'campaign_send'
                      AND outcome = 'rejected_validation'
                      AND http_status = 422
                      AND campaign_public_id = %s
                    """,
                    (public_id,),
                )
            ).fetchone()
        )[0]
        assert send_422_cnt == 3

        send_409_cnt = (
            await (
                await conn.execute(
                    """
                    SELECT COUNT(*) FROM zaven.marketing_audit_events
                    WHERE action = 'campaign_send'
                      AND outcome = 'rejected_conflict'
                      AND http_status = 409
                      AND campaign_public_id = %s
                    """,
                    (public_id,),
                )
            ).fetchone()
        )[0]
        assert send_409_cnt >= 1

        sync_422_cnt = (
            await (
                await conn.execute(
                    """
                    SELECT COUNT(*) FROM zaven.marketing_audit_events
                    WHERE action = 'contacts_sync'
                      AND outcome = 'rejected_validation'
                      AND http_status = 422
                      AND list_id = 999
                    """
                )
            ).fetchone()
        )[0]
        assert sync_422_cnt >= 1


