"""Pruebas de integración PostgreSQL 16 real para la gestión administrativa de pedidos,
sincronización atómica con inventario, cancelación condicional, Habeas Data (Ley 1581)
y atributos de pago desacoplados (035-shopping-cart-orders · US3 T024, US4 T030, US5 T035).
"""
from __future__ import annotations

import asyncio
import os
import uuid
from typing import Any, AsyncGenerator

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

ADMIN_KEY = "zvn_orders_admin_test_key"
ADMIN_HEADERS = {"Authorization": f"Bearer {ADMIN_KEY}"}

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
async def pg_admin_orders_env() -> AsyncGenerator[dict[str, Any], None]:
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
        admin_api_keys=f"admin-orders-op:{hash_key(ADMIN_KEY)}",
        google_client_id="test-cid",
        google_client_secret="test-csec",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co",
        admin_allowed_domain="zaven.co",
        session_secret="test-session-secret-at-least-32-chars-long-admin-orders",
        mail_backend="console",
        trusted_proxies="127.0.0.1/32",
    )

    application = create_app(st, mailer=ConsoleMailer(st))
    async with application.router.lifespan_context(application):
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=application, client=("127.0.0.1", 50100)),
            base_url="http://test",
        ) as http_client:
            colors = (await http_client.get("/admin/v1/colors", headers=ADMIN_HEADERS)).json()
            if not any(c["code"] == "NG" for c in colors):
                await http_client.post(
                    "/admin/v1/colors",
                    headers=ADMIN_HEADERS,
                    json={"code": "NG", "name": "Negro Asfalto", "hex_code": "#111111"},
                )

            suffix = uuid.uuid4().hex[:4].upper()
            chart_res = await http_client.post(
                "/admin/v1/size-charts",
                headers=ADMIN_HEADERS,
                json={
                    "name": f"guia-admin-ord-{suffix.lower()}",
                    "tolerance_cm": 1.0,
                    "measurements": [
                        {"size_code": "S", "width_cm": 53, "length_cm": 70},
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
                    "storage_key": f"orders/adm-cover-{suffix.lower()}.webp",
                    "mime_type": "image/webp",
                    "width_px": 1200,
                    "height_px": 1500,
                    "byte_size": 85000,
                    "checksum_sha256": uuid.uuid4().hex + uuid.uuid4().hex,
                    "alt_text": "Portada prenda admin orders",
                },
            )
            assert cover_res.status_code == 201
            cover_id = cover_res.json()["id"]

            col_slug = f"drop-adm-{suffix.lower()}"
            r_col = await http_client.post(
                "/admin/v1/collections",
                headers=ADMIN_HEADERS,
                json={
                    "slug": col_slug,
                    "name": f"Drop Admin Orders {suffix}",
                    "status": "draft",
                    "launch_at": "2026-01-01T00:00:00Z",
                },
            )
            assert r_col.status_code == 201, r_col.text

            prod_code = f"AD{suffix}"
            r_prod = await http_client.post(
                "/admin/v1/products",
                headers=ADMIN_HEADERS,
                json={
                    "collection_slug": col_slug,
                    "code": prod_code,
                    "slug": f"camiseta-adm-{suffix.lower()}",
                    "name": f"Camiseta Admin {suffix}",
                    "price_cop": 120000,
                    "category_code": "camisetas",
                    "fit_type_code": "oversize",
                    "print_technique_code": "screen_print",
                    "fabric_composition": "100% Algodón 240g",
                    "care_instructions": "Lavar del revés en frío",
                    "size_chart_id": chart_id,
                    "concept_summary": "Prenda pruebas pedidos admin",
                },
            )
            assert r_prod.status_code == 201, r_prod.text

            for sz in ("S", "M", "L"):
                rv = await http_client.post(
                    f"/admin/v1/products/{prod_code}/variants",
                    headers=ADMIN_HEADERS,
                    json={"color_code": "NG", "size_code": sz},
                )
                assert rv.status_code == 201

            rm = await http_client.post(
                f"/admin/v1/products/{prod_code}/media",
                headers=ADMIN_HEADERS,
                json={"media_asset_id": cover_id, "role": "cover", "color_code": "NG"},
            )
            assert rm.status_code == 201

            sku_s = f"ZVN-{prod_code}-NG-S"
            sku_m = f"ZVN-{prod_code}-NG-M"
            sku_l = f"ZVN-{prod_code}-NG-L"

            # S=10, M=10, L=1 (para probar carrera de última unidad)
            for sku, qty in ((sku_s, 10), (sku_m, 10), (sku_l, 1)):
                r_mv = await http_client.post(
                    "/admin/v1/inventory/movements",
                    headers=ADMIN_HEADERS,
                    json={"sku": sku, "quantity_delta": qty, "reason": "initial_stock"},
                )
                assert r_mv.status_code == 201

            assert (
                await http_client.patch(
                    f"/admin/v1/products/{prod_code}",
                    headers=ADMIN_HEADERS,
                    json={"specs_verified": True, "status": "published"},
                )
            ).status_code == 200
            assert (
                await http_client.patch(
                    f"/admin/v1/collections/{col_slug}",
                    headers=ADMIN_HEADERS,
                    json={"status": "published"},
                )
            ).status_code == 200

            yield {
                "app": application,
                "client": http_client,
                "sku_s": sku_s,
                "sku_m": sku_m,
                "sku_l": sku_l,
            }


@pytest.fixture(autouse=True)
def _reset_limiters(pg_admin_orders_env: dict[str, Any]) -> None:
    pg_admin_orders_env["app"].state.checkout_limiter.reset()


async def _create_pending_order(client: httpx.AsyncClient, items: list[dict[str, Any]]) -> dict[str, Any]:
    r = await client.post(
        "/v1/checkout/whatsapp",
        json={
            "checkout_idempotency_key": f"adm_chk_{uuid.uuid4().hex}",
            "confirm_price_change": True,
            "items": items,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


# ============================================================================
# US3 (T024): RBAC, listado, búsqueda, confirmación atómica, déficits, idempotencia y carrera
# ============================================================================


async def test_admin_orders_rbac_list_search_and_confirm_atomicity(
    pg_admin_orders_env: dict[str, Any],
) -> None:
    client: httpx.AsyncClient = pg_admin_orders_env["client"]
    sku_s = pg_admin_orders_env["sku_s"]
    sku_m = pg_admin_orders_env["sku_m"]

    # 1. RBAC sin credenciales -> 401
    assert (await client.get("/admin/v1/orders")).status_code == 401

    created = await _create_pending_order(
        client,
        [
            {"sku": sku_s, "quantity": 2, "expected_unit_price_cop": 120000},
            {"sku": sku_m, "quantity": 3, "expected_unit_price_cop": 120000},
        ],
    )
    order_code = created["order_code"]

    # 2. Listado paginado + búsqueda insensible a mayúsculas por order_code
    r_list = await client.get(
        f"/admin/v1/orders?status=pending&q={order_code.lower()}",
        headers=ADMIN_HEADERS,
    )
    assert r_list.status_code == 200, r_list.text
    assert "no-store" in r_list.headers.get("cache-control", "")
    page = r_list.json()
    assert page["limit"] == 20
    assert page["total"] >= 1
    assert any(row["order_code"] == order_code for row in page["items"])

    # 3. Detalle completo + defaults OrderPaymentInfo (US5 / T035)
    r_detail = await client.get(f"/admin/v1/orders/{order_code}", headers=ADMIN_HEADERS)
    assert r_detail.status_code == 200
    detail = r_detail.json()
    assert detail["status"] == "pending"
    assert detail["version"] == 1
    assert detail["payment_method"] == "whatsapp"
    assert detail["payment_status"] == "pending"
    assert detail["payment_intent_id"] is None
    assert detail["paid_at"] is None
    assert len(detail["items"]) == 2
    assert detail["movements"] == []

    # 4. Confirmación atómica pending -> confirmed con descuento cart_confirm (-qty)
    inv_s_before = (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"]
    inv_m_before = (await client.get(f"/admin/v1/inventory/{sku_m}", headers=ADMIN_HEADERS)).json()["on_hand"]

    r_conf = await client.patch(
        f"/admin/v1/orders/{order_code}/confirm",
        headers=ADMIN_HEADERS,
        json={"expected_version": 1, "notes": "Confirmado con cliente por WhatsApp"},
    )
    assert r_conf.status_code == 200, r_conf.text
    confirmed = r_conf.json()
    assert confirmed["status"] == "confirmed"
    assert confirmed["version"] == 2
    assert len(confirmed["movements"]) == 2
    assert {m["reason"] for m in confirmed["movements"]} == {"cart_confirm"}
    assert sum(m["quantity_delta"] for m in confirmed["movements"]) == -5

    inv_s_after = (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"]
    inv_m_after = (await client.get(f"/admin/v1/inventory/{sku_m}", headers=ADMIN_HEADERS)).json()["on_hand"]
    assert inv_s_after == inv_s_before - 2
    assert inv_m_after == inv_m_before - 3

    # 5. Reintento idempotente con misma intención -> 200 OK y cero movimientos extra
    r_idem = await client.patch(
        f"/admin/v1/orders/{order_code}/confirm",
        headers=ADMIN_HEADERS,
        json={"expected_version": 1},
    )
    assert r_idem.status_code == 200
    assert len(r_idem.json()["movements"]) == 2
    assert (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"] == inv_s_after


async def test_admin_orders_multiline_deficit_rollback_and_last_unit_race(
    pg_admin_orders_env: dict[str, Any],
) -> None:
    client: httpx.AsyncClient = pg_admin_orders_env["client"]
    app = pg_admin_orders_env["app"]
    sku_s = pg_admin_orders_env["sku_s"]
    sku_m = pg_admin_orders_env["sku_m"]
    sku_l = pg_admin_orders_env["sku_l"]

    # 1. Déficit multilínea: crear pedido cuando hay stock, luego reducir stock vía write_off y confirmar -> 409 con TODOS los déficits
    inv_s_now = (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"]
    inv_m_now = (await client.get(f"/admin/v1/inventory/{sku_m}", headers=ADMIN_HEADERS)).json()["on_hand"]

    ord_multi = await _create_pending_order(
        client,
        [
            {"sku": sku_s, "quantity": min(4, inv_s_now), "expected_unit_price_cop": 120000},
            {"sku": sku_m, "quantity": min(4, inv_m_now), "expected_unit_price_cop": 120000},
        ],
    )
    code_multi = ord_multi["order_code"]

    # Reducir temporalmente ambos SKUs a 1 unidad para provocar déficit simultáneo en las 2 líneas
    drop_s = inv_s_now - 1
    drop_m = inv_m_now - 1
    if drop_s > 0:
        await client.post(
            "/admin/v1/inventory/movements",
            headers=ADMIN_HEADERS,
            json={"sku": sku_s, "quantity_delta": -drop_s, "reason": "write_off", "note": "Reserva showroom"},
        )
    if drop_m > 0:
        await client.post(
            "/admin/v1/inventory/movements",
            headers=ADMIN_HEADERS,
            json={"sku": sku_m, "quantity_delta": -drop_m, "reason": "write_off", "note": "Reserva showroom"},
        )

    r_fail = await client.patch(
        f"/admin/v1/orders/{code_multi}/confirm",
        headers=ADMIN_HEADERS,
        json={"expected_version": 1},
    )
    assert r_fail.status_code == 409
    err = r_fail.json()["error"]
    assert err["code"] == "insufficient_stock"
    deficits = err["details"]["deficits"]
    assert len(deficits) == 2
    assert {d["sku"] for d in deficits} == {sku_s, sku_m}
    for d in deficits:
        assert d["available_qty"] == 1
        assert d["requested_qty"] >= 2

    # Rollback total: pedido sigue en pending y version=1
    still_pending = (await client.get(f"/admin/v1/orders/{code_multi}", headers=ADMIN_HEADERS)).json()
    assert still_pending["status"] == "pending"
    assert still_pending["version"] == 1
    assert still_pending["movements"] == []

    # Reponer stock S y M para siguientes pruebas
    if drop_s > 0:
        await client.post(
            "/admin/v1/inventory/movements",
            headers=ADMIN_HEADERS,
            json={"sku": sku_s, "quantity_delta": drop_s, "reason": "restock"},
        )
    if drop_m > 0:
        await client.post(
            "/admin/v1/inventory/movements",
            headers=ADMIN_HEADERS,
            json={"sku": sku_m, "quantity_delta": drop_m, "reason": "restock"},
        )

    # 2. Carrera simultánea por última unidad (sku_l tiene on_hand=1): 2 pedidos compiten en paralelo
    ord_a = await _create_pending_order(
        client, [{"sku": sku_l, "quantity": 1, "expected_unit_price_cop": 120000}]
    )
    ord_b = await _create_pending_order(
        client, [{"sku": sku_l, "quantity": 1, "expected_unit_price_cop": 120000}]
    )

    res_a, res_b = await asyncio.gather(
        client.patch(
            f"/admin/v1/orders/{ord_a['order_code']}/confirm",
            headers=ADMIN_HEADERS,
            json={"expected_version": 1},
        ),
        client.patch(
            f"/admin/v1/orders/{ord_b['order_code']}/confirm",
            headers=ADMIN_HEADERS,
            json={"expected_version": 1},
        ),
    )
    assert sorted([res_a.status_code, res_b.status_code]) == [200, 409]
    inv_l_final = (await client.get(f"/admin/v1/inventory/{sku_l}", headers=ADMIN_HEADERS)).json()["on_hand"]
    assert inv_l_final == 0

    async with app.state.db.admin("test:integrity") as conn:
        issues = await fetch_all(conn, "SELECT * FROM zaven.v_admin_integrity_issues")
        assert issues == []


# ============================================================================
# US4 (T030) & US5 (T035): Cancelación condicional, Pagado, Notas y Habeas Data
# ============================================================================


async def test_admin_orders_transitions_conditional_restoration_payments_and_habeas_data(
    pg_admin_orders_env: dict[str, Any],
) -> None:
    client: httpx.AsyncClient = pg_admin_orders_env["client"]
    app = pg_admin_orders_env["app"]
    sku_s = pg_admin_orders_env["sku_s"]

    stock_start = (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"]

    # A) Cancelar pending -> 0 movimientos de inventario
    o_pend = await _create_pending_order(
        client, [{"sku": sku_s, "quantity": 1, "expected_unit_price_cop": 120000}]
    )
    r_c_pend = await client.patch(
        f"/admin/v1/orders/{o_pend['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "cancelled", "expected_version": 1, "notes": "Desistimiento temprano"},
    )
    assert r_c_pend.status_code == 200
    assert r_c_pend.json()["status"] == "cancelled"
    assert r_c_pend.json()["movements"] == []
    assert (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"] == stock_start

    # B) Confirmar y cancelar desde confirmed -> cart_confirm (-2) + cart_cancel (+2) == 0
    o_conf = await _create_pending_order(
        client, [{"sku": sku_s, "quantity": 2, "expected_unit_price_cop": 120000}]
    )
    assert (
        await client.patch(
            f"/admin/v1/orders/{o_conf['order_code']}/confirm",
            headers=ADMIN_HEADERS,
            json={"expected_version": 1},
        )
    ).status_code == 200
    assert (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"] == stock_start - 2

    r_c_conf = await client.patch(
        f"/admin/v1/orders/{o_conf['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "cancelled", "expected_version": 2},
    )
    assert r_c_conf.status_code == 200
    assert sum(m["quantity_delta"] for m in r_c_conf.json()["movements"]) == 0
    assert {m["reason"] for m in r_c_conf.json()["movements"]} == {"cart_confirm", "cart_cancel"}
    assert (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"] == stock_start

    # C) Confirmar -> intentar pago inconsistente (409 payment_status_mismatch) -> Pagado -> cancelar desde Pagado (reintegra)
    o_paid = await _create_pending_order(
        client, [{"sku": sku_s, "quantity": 1, "expected_unit_price_cop": 120000}]
    )
    await client.patch(
        f"/admin/v1/orders/{o_paid['order_code']}/confirm",
        headers=ADMIN_HEADERS,
        json={"expected_version": 1},
    )

    r_mismatch = await client.patch(
        f"/admin/v1/orders/{o_paid['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "paid", "expected_version": 2, "payment_status": "failed"},
    )
    assert r_mismatch.status_code == 409
    assert r_mismatch.json()["error"]["code"] == "payment_status_mismatch"

    r_paid = await client.patch(
        f"/admin/v1/orders/{o_paid['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={
            "target_status": "paid",
            "expected_version": 2,
            "payment_intent_id": "NEQ-2026-998877",
        },
    )
    assert r_paid.status_code == 200
    paid_data = r_paid.json()
    assert paid_data["status"] == "paid"
    assert paid_data["payment_status"] == "paid"
    assert paid_data["payment_intent_id"] == "NEQ-2026-998877"
    assert paid_data["paid_at"] is not None

    # Cancelar desde paid reintegra stock
    r_c_paid = await client.patch(
        f"/admin/v1/orders/{o_paid['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "cancelled", "expected_version": 3},
    )
    assert r_c_paid.status_code == 200
    assert sum(m["quantity_delta"] for m in r_c_paid.json()["movements"]) == 0
    assert (await client.get(f"/admin/v1/inventory/{sku_s}", headers=ADMIN_HEADERS)).json()["on_hand"] == stock_start

    # Transición prohibida desde terminal cancelled -> 409 invalid_order_transition
    r_bad = await client.patch(
        f"/admin/v1/orders/{o_paid['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "fulfilled", "expected_version": 4},
    )
    assert r_bad.status_code == 409
    assert r_bad.json()["error"]["code"] == "invalid_order_transition"

    # D) Flujo completo hacia fulfilled, edición de notas en pedido cerrado y anonimización Ley 1581
    o_full = await _create_pending_order(
        client, [{"sku": sku_s, "quantity": 1, "expected_unit_price_cop": 120000}]
    )
    await client.patch(
        f"/admin/v1/orders/{o_full['order_code']}/confirm",
        headers=ADMIN_HEADERS,
        json={"expected_version": 1},
    )
    await client.patch(
        f"/admin/v1/orders/{o_full['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "paid", "expected_version": 2},
    )
    r_full = await client.patch(
        f"/admin/v1/orders/{o_full['order_code']}/status",
        headers=ADMIN_HEADERS,
        json={"target_status": "fulfilled", "expected_version": 3},
    )
    assert r_full.status_code == 200
    assert r_full.json()["status"] == "fulfilled"

    pii_text = "Entregar a Juan Pérez, Calle 10 #20-30, tel 3001112233"
    r_note = await client.patch(
        f"/admin/v1/orders/{o_full['order_code']}/notes",
        headers=ADMIN_HEADERS,
        json={"expected_version": 4, "notes": pii_text},
    )
    assert r_note.status_code == 200
    assert r_note.json()["notes"] == pii_text

    # En audit.change_log las notas NUNCA se guardan en texto plano (solo "[redacted]")
    async with app.state.db.admin("test:audit") as conn:
        row_ord = await fetch_one(conn, "SELECT id FROM zaven.orders WHERE order_code = %s", [o_full["order_code"]])
        assert row_ord is not None
        logs = await fetch_all(
            conn,
            "SELECT old_data, new_data FROM audit.change_log WHERE table_name = 'orders' AND record_id = %s",
            [str(row_ord["id"])],
        )
        assert logs
        serialized_logs = str(logs)
        assert "Juan Pérez" not in serialized_logs
        assert "3001112233" not in serialized_logs
        assert "[redacted]" in serialized_logs

    # Anonimizar notas (Ley 1581 Habeas Data)
    r_redact = await client.post(
        f"/admin/v1/orders/{o_full['order_code']}/redact-notes",
        headers=ADMIN_HEADERS,
    )
    assert r_redact.status_code == 200
    redact_data = r_redact.json()
    assert redact_data["order_code"] == o_full["order_code"]
    assert redact_data["redacted"] is True
    assert redact_data["notes_redacted_at"] is not None

    after_redact = (await client.get(f"/admin/v1/orders/{o_full['order_code']}", headers=ADMIN_HEADERS)).json()
    assert after_redact["notes"] is None
    assert after_redact["notes_redacted_at"] is not None
    assert after_redact["total_cop"] == 120000
    assert len(after_redact["movements"]) == 1

    # Cero inconsistencias en vista de integridad global
    async with app.state.db.admin("test:integrity") as conn:
        issues = await fetch_all(conn, "SELECT * FROM zaven.v_admin_integrity_issues")
        assert issues == []
