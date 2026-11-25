"""Pruebas de contrato e integración PostgreSQL 16 real para el carrito público y checkout por WhatsApp
(035-shopping-cart-orders · US2 / T019).

Cubre:
- POST /v1/cart/validate (200 OK, Cache-Control: no-store, private, cero exposición de on_hand o IDs numéricos).
- POST /v1/checkout/whatsapp:
  - 201 Created con ZVN-XXXXXXXX, precios autoritativos de servidor y enlace RFC 3986 <= 2000 car.
  - on_hand intacto tras crear pedido pending.
  - Rastro en audit.change_log con actor 'public:checkout'.
  - Inmutabilidad histórica de zaven.order_items frente a ediciones ulteriores del catálogo.
  - 409 price_changed cuando confirm_price_change=False y éxito 201 cuando confirm_price_change=True.
  - 409 items_unavailable cuando una prenda pasa a borrador o su on_hand < quantity (sin filtrar on_hand).
  - 200 OK idempotente dentro de ventana de 60s con la misma checkout_idempotency_key.
  - Rechazo de señuelo anti-bots (website no vacío) sin persistir orden.
  - 429 rate_limited (> 5 req/min) respetando trusted_proxies.
"""
from __future__ import annotations

import asyncio
import os
import re
import sys
import uuid
from typing import Any, AsyncGenerator
from urllib.parse import unquote

import httpx
import psycopg
import pytest
import pytest_asyncio

from app.config import Settings
from app.mailer import ConsoleMailer
from app.main import create_app
from app.security import hash_key
from app.sqlutil import fetch_all, fetch_one

pytestmark = pytest.mark.asyncio(loop_scope="session")

ADMIN_KEY = "zvn_orders_public_test_admin_key"
ADMIN_HEADERS = {"Authorization": f"Bearer {ADMIN_KEY}"}
ORDER_CODE_RE = re.compile(r"^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$")

TEST_WEB_URL = os.environ.get(
    "ZAVEN_ORDERS_TEST_WEB_URL",
    "postgresql://zaven_test_web:zaven_test_pw@localhost:5432/zaven_orders_test",
)
TEST_ADMIN_URL = os.environ.get(
    "ZAVEN_ORDERS_TEST_ADMIN_URL",
    "postgresql://zaven_test_admin:zaven_test_pw@localhost:5432/zaven_orders_test",
)
TEST_OWNER_URL = os.environ.get(
    "ZAVEN_ORDERS_TEST_OWNER_URL",
    "postgresql://zaven_test_owner:zaven_test_pw@localhost:5432/zaven_orders_test",
)


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def pg_orders_env() -> AsyncGenerator[dict[str, Any], None]:
    try:
        async with await psycopg.AsyncConnection.connect(TEST_OWNER_URL, autocommit=True) as conn:
            await conn.execute("SELECT 1")
    except Exception as exc:
        pytest.skip(f"Base PostgreSQL de pruebas 'zaven_orders_test' no disponible: {exc}")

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
        consent_policy_version="politica-test-v1",
        confirmation_ttl_hours=48,
        max_media_size_mb=10,
        frontend_base_url="https://zaven.test",
        allow_legacy_api_key=True,
        admin_api_keys=f"orders-test-admin:{hash_key(ADMIN_KEY)}",
        google_client_id="test-cid",
        google_client_secret="test-csec",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co",
        admin_allowed_domain="zaven.co",
        session_secret="test-session-secret-at-least-32-chars-long-orders",
        mail_backend="console",
        trusted_proxies="127.0.0.1/32",
    )

    application = create_app(st, mailer=ConsoleMailer(st))
    async with application.router.lifespan_context(application):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=application, client=("127.0.0.1", 50000)),
            base_url="http://test",
        ) as http_client:
            # Sembrar catálogo aislado para checkout público si aún no existe
            colors = (await http_client.get("/admin/v1/colors", headers=ADMIN_HEADERS)).json()
            if not any(c["code"] == "NG" for c in colors):
                await http_client.post(
                    "/admin/v1/colors",
                    headers=ADMIN_HEADERS,
                    json={"code": "NG", "name": "Negro Asfalto", "hex_code": "#111111"},
                )
            if not any(c["code"] == "MF" for c in colors):
                await http_client.post(
                    "/admin/v1/colors",
                    headers=ADMIN_HEADERS,
                    json={"code": "MF", "name": "Marfil", "hex_code": "#F3EEE5"},
                )

            chart_res = await http_client.post(
                "/admin/v1/size-charts",
                headers=ADMIN_HEADERS,
                json={
                    "name": f"guia-checkout-{uuid.uuid4().hex[:6]}",
                    "tolerance_cm": 1.0,
                    "measurements": [
                        {"size_code": "M", "width_cm": 56, "length_cm": 73},
                        {"size_code": "L", "width_cm": 59, "length_cm": 75},
                    ],
                },
            )
            assert chart_res.status_code == 201
            chart_id = chart_res.json()["id"]

            cover_res = await http_client.post(
                "/admin/v1/media-assets",
                headers=ADMIN_HEADERS,
                json={
                    "storage_key": f"orders/chk-cover-{uuid.uuid4().hex[:6]}.webp",
                    "mime_type": "image/webp",
                    "width_px": 1200,
                    "height_px": 1500,
                    "byte_size": 85000,
                    "checksum_sha256": uuid.uuid4().hex + uuid.uuid4().hex,
                    "alt_text": "Portada prenda checkout",
                },
            )
            assert cover_res.status_code == 201
            cover_id = cover_res.json()["id"]

            suffix = uuid.uuid4().hex[:4].upper()
            col_slug = f"drop-chk-{suffix.lower()}"
            r_col = await http_client.post(
                "/admin/v1/collections",
                headers=ADMIN_HEADERS,
                json={
                    "slug": col_slug,
                    "name": f"Drop Checkout {suffix}",
                    "status": "draft",
                    "launch_at": "2026-01-01T00:00:00Z",
                },
            )
            assert r_col.status_code == 201, r_col.text

            prod_code = f"CK{suffix}"
            prod_slug = f"camiseta-checkout-{suffix.lower()}"

            r_prod = await http_client.post(
                "/admin/v1/products",
                headers=ADMIN_HEADERS,
                json={
                    "collection_slug": col_slug,
                    "code": prod_code,
                    "slug": prod_slug,
                    "name": "Camiseta Distorsión & Caos #1",
                    "price_cop": 125000,
                    "category_code": "camisetas",
                    "fit_type_code": "oversize",
                    "print_technique_code": "screen_print",
                    "fabric_composition": "100% Algodón 240g",
                    "care_instructions": "Lavar en frío",
                    "size_chart_id": chart_id,
                    "concept_summary": "Edición limitada",
                },
            )
            assert r_prod.status_code == 201, r_prod.text

            for size_code in ("M", "L"):
                rv = await http_client.post(
                    f"/admin/v1/products/{prod_code}/variants",
                    headers=ADMIN_HEADERS,
                    json={"color_code": "NG", "size_code": size_code},
                )
                assert rv.status_code == 201

            rm = await http_client.post(
                f"/admin/v1/products/{prod_code}/media",
                headers=ADMIN_HEADERS,
                json={"media_asset_id": cover_id, "role": "cover", "color_code": "NG"},
            )
            assert rm.status_code == 201

            # Stock: M = 5 unidades, L = 1 unidad
            await http_client.post(
                "/admin/v1/inventory/movements",
                headers=ADMIN_HEADERS,
                json={"sku": f"ZVN-{prod_code}-NG-M", "quantity_delta": 5, "reason": "initial_stock"},
            )
            await http_client.post(
                "/admin/v1/inventory/movements",
                headers=ADMIN_HEADERS,
                json={"sku": f"ZVN-{prod_code}-NG-L", "quantity_delta": 1, "reason": "initial_stock"},
            )

            rp = await http_client.patch(
                f"/admin/v1/products/{prod_code}",
                headers=ADMIN_HEADERS,
                json={"specs_verified": True, "status": "published"},
            )
            assert rp.status_code == 200, rp.text

            rcp = await http_client.patch(
                f"/admin/v1/collections/{col_slug}",
                headers=ADMIN_HEADERS,
                json={"status": "published"},
            )
            assert rcp.status_code == 200, rcp.text

            yield {
                "app": application,
                "client": http_client,
                "prod_code": prod_code,
                "prod_slug": prod_slug,
                "sku_m": f"ZVN-{prod_code}-NG-M",
                "sku_l": f"ZVN-{prod_code}-NG-L",
            }


def _assert_no_internal_leaks(payload: Any) -> None:
    serialized = str(payload)
    assert "on_hand" not in serialized
    assert "variant_id" not in serialized


@pytest.fixture(autouse=True)
def _reset_checkout_limiter(pg_orders_env: dict[str, Any]) -> None:
    pg_orders_env["app"].state.checkout_limiter.reset()


async def test_validate_public_cart_authoritative_prices_and_zero_stock_leak(pg_orders_env: dict[str, Any]) -> None:
    client: httpx.AsyncClient = pg_orders_env["client"]
    sku_m = pg_orders_env["sku_m"]
    sku_l = pg_orders_env["sku_l"]

    r_ok = await client.post(
        "/v1/cart/validate",
        json={
            "items": [
                {"sku": sku_m, "quantity": 2, "expected_unit_price_cop": 125000},
            ]
        },
    )
    assert r_ok.status_code == 200
    assert r_ok.headers.get("cache-control") == "no-store, private"
    data = r_ok.json()
    _assert_no_internal_leaks(data)
    assert data["valid_for_checkout"] is True
    assert data["has_price_changes"] is False
    assert data["has_unavailable_items"] is False
    assert data["authoritative_total_cop"] == 250000

    # Solicitar 3 unidades cuando L solo tiene on_hand=1 -> can_fulfill=False sin filtrar el número 1
    r_insuff = await client.post(
        "/v1/cart/validate",
        json={
            "items": [
                {"sku": sku_l, "quantity": 3, "expected_unit_price_cop": 1000},
            ]
        },
    )
    assert r_insuff.status_code == 200
    d_insuff = r_insuff.json()
    _assert_no_internal_leaks(d_insuff)
    assert d_insuff["valid_for_checkout"] is False
    assert d_insuff["has_unavailable_items"] is True
    assert d_insuff["has_price_changes"] is True
    assert d_insuff["items"][0]["can_fulfill_requested_quantity"] is False
    assert d_insuff["items"][0]["current_unit_price_cop"] == 125000


async def test_whatsapp_checkout_creates_pending_order_leaves_stock_intact_and_replays_idempotently(
    pg_orders_env: dict[str, Any],
) -> None:
    client: httpx.AsyncClient = pg_orders_env["client"]
    app = pg_orders_env["app"]
    sku_m = pg_orders_env["sku_m"]
    prod_code = pg_orders_env["prod_code"]

    idem_key = f"chk_key_{uuid.uuid4().hex}"
    payload = {
        "checkout_idempotency_key": idem_key,
        "confirm_price_change": False,
        "items": [
            {"sku": sku_m, "quantity": 2, "expected_unit_price_cop": 125000},
        ],
    }

    r_created = await client.post("/v1/checkout/whatsapp", json=payload)
    assert r_created.status_code == 201, r_created.text
    assert r_created.headers.get("cache-control") == "no-store, private"
    created = r_created.json()
    _assert_no_internal_leaks(created)
    assert ORDER_CODE_RE.fullmatch(created["order_code"])
    assert created["status"] == "pending"
    assert created["total_cop"] == 250000
    assert created["whatsapp_url"].startswith("https://wa.me/573009876543?text=")
    assert len(created["whatsapp_url"]) <= 2000
    decoded_msg = unquote(created["whatsapp_url"].split("?text=", 1)[1])
    assert f"Referencia: {created['order_code']}" in decoded_msg
    assert "Camiseta Distorsión & Caos #1" in decoded_msg
    assert "$250.000 COP" in decoded_msg

    # Reintento idempotente dentro de 60s -> 200 OK con exactamente el mismo pedido
    r_replay = await client.post("/v1/checkout/whatsapp", json=payload)
    assert r_replay.status_code == 200
    assert r_replay.headers.get("cache-control") == "no-store, private"
    replayed = r_replay.json()
    assert replayed["order_code"] == created["order_code"]
    assert replayed["public_id"] == created["public_id"]

    # Verificar en BD: stock intacto (5 unidades), 1 sola orden y auditoría 'public:checkout'
    inv = (await client.get(f"/admin/v1/inventory/{sku_m}", headers=ADMIN_HEADERS)).json()
    assert inv["on_hand"] == 5

    async with app.state.db.admin("test:verify") as conn:
        order_row = await fetch_one(
            conn,
            "SELECT id, total_cop, status FROM zaven.orders WHERE order_code = %s",
            [created["order_code"]],
        )
        assert order_row is not None
        audit_row = await fetch_one(
            conn,
            "SELECT actor, action FROM audit.change_log WHERE table_name = 'orders' AND record_id = %s",
            [str(order_row["id"])],
        )
        assert audit_row is not None
        assert audit_row["actor"] == "public:checkout"
        assert audit_row["action"] == "INSERT"

    # Inmutabilidad histórica de order_items frente a cambio ulterior de precio/nombre en catálogo
    r_patch = await client.patch(
        f"/admin/v1/products/{prod_code}",
        headers=ADMIN_HEADERS,
        json={"price_cop": 149000, "name": "Camiseta Renombrada"},
    )
    assert r_patch.status_code == 200

    async with app.state.db.admin("test:verify") as conn:
        snap = await fetch_one(
            conn,
            """SELECT oi.product_name, oi.unit_price_cop, oi.subtotal_cop, o.total_cop
                 FROM zaven.order_items oi
                 JOIN zaven.orders o ON o.id = oi.order_id
                WHERE o.order_code = %s""",
            [created["order_code"]],
        )
        assert snap is not None
        assert snap["product_name"] == "Camiseta Distorsión & Caos #1"
        assert snap["unit_price_cop"] == 125000
        assert snap["subtotal_cop"] == 250000
        assert snap["total_cop"] == 250000

    # Restaurar precio/nombre para siguientes pruebas
    await client.patch(
        f"/admin/v1/products/{prod_code}",
        headers=ADMIN_HEADERS,
        json={"price_cop": 125000, "name": "Camiseta Distorsión & Caos #1"},
    )


async def test_whatsapp_checkout_conflicts_honeypot_and_ratelimit(
    pg_orders_env: dict[str, Any],
) -> None:
    client: httpx.AsyncClient = pg_orders_env["client"]
    app = pg_orders_env["app"]
    sku_m = pg_orders_env["sku_m"]
    sku_l = pg_orders_env["sku_l"]

    # 1. Precio manipulado/desactualizado sin confirm_price_change -> 409 price_changed
    key_price = f"chk_price_{uuid.uuid4().hex}"
    r_price_409 = await client.post(
        "/v1/checkout/whatsapp",
        json={
            "checkout_idempotency_key": key_price,
            "confirm_price_change": False,
            "items": [{"sku": sku_m, "quantity": 2, "expected_unit_price_cop": 50000}],
        },
    )
    assert r_price_409.status_code == 409
    assert r_price_409.headers.get("cache-control") == "no-store, private"
    err_price = r_price_409.json()["error"]
    assert err_price["code"] == "price_changed"
    assert err_price["cart_state"]["authoritative_total_cop"] == 250000
    _assert_no_internal_leaks(r_price_409.json())

    # Al confirmar explícitamente el cambio -> 201 Created con precio oficial de servidor (250.000)
    r_price_ok = await client.post(
        "/v1/checkout/whatsapp",
        json={
            "checkout_idempotency_key": key_price,
            "confirm_price_change": True,
            "items": [{"sku": sku_m, "quantity": 2, "expected_unit_price_cop": 50000}],
        },
    )
    assert r_price_ok.status_code == 201
    assert r_price_ok.json()["total_cop"] == 250000

    # 2. Stock insuficiente (L tiene on_hand=1, se piden 2) -> 409 items_unavailable sin filtrar on_hand
    r_unavail = await client.post(
        "/v1/checkout/whatsapp",
        json={
            "checkout_idempotency_key": f"chk_unavail_{uuid.uuid4().hex}",
            "confirm_price_change": True,
            "items": [{"sku": sku_l, "quantity": 2, "expected_unit_price_cop": 125000}],
        },
    )
    assert r_unavail.status_code == 409
    err_unavail = r_unavail.json()["error"]
    assert err_unavail["code"] == "items_unavailable"
    assert err_unavail["cart_state"]["items"][0]["can_fulfill_requested_quantity"] is False
    _assert_no_internal_leaks(r_unavail.json())

    # 3. Honeypot 'website' relleno -> rechazado sin persistir orden
    hp_key = f"chk_honeypot_{uuid.uuid4().hex}"
    r_bot = await client.post(
        "/v1/checkout/whatsapp",
        json={
            "checkout_idempotency_key": hp_key,
            "website": "https://bot-spam.example",
            "items": [{"sku": sku_m, "quantity": 1, "expected_unit_price_cop": 125000}],
        },
    )
    assert r_bot.status_code == 422
    async with app.state.db.admin("test:verify") as conn:
        hp_row = await fetch_one(
            conn,
            "SELECT id FROM zaven.orders WHERE checkout_idempotency_key = %s",
            [hp_key],
        )
        assert hp_row is None

    # 4. Rate limit anti-abuso (> 5 req/min por IP real vía trusted_proxies)
    app.state.checkout_limiter.reset()
    rl_headers = {"X-Forwarded-For": "198.51.100.77", "x-test-ratelimit": "1"}
    statuses: list[int] = []
    for _ in range(6):
        res = await client.post(
            "/v1/checkout/whatsapp",
            headers=rl_headers,
            json={
                "checkout_idempotency_key": f"chk_rl_{uuid.uuid4().hex}",
                "items": [{"sku": sku_m, "quantity": 1, "expected_unit_price_cop": 125000}],
            },
        )
        statuses.append(res.status_code)
    assert statuses[:5] == [201, 201, 201, 201, 201]
    assert statuses[5] == 429
    app.state.checkout_limiter.reset()
