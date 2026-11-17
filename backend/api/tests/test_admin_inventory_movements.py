"""Pruebas HTTP y de contrato para endpoints de inventario y movimientos (/admin/v1/inventory)."""
from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.routers.admin.common import db_dep
from app.security import Actor, require_admin


class _MockCtx:
    def __init__(self, val):
        self.val = val

    async def __aenter__(self):
        return self.val

    async def __aexit__(self, exc_type, exc, tb):
        pass


def _build_test_app():
    settings = Settings(
        env="test",
        database_url_web="postgresql://user@localhost/db",
        database_url_admin="postgresql://user@localhost/db",
    )
    application = create_app(settings)
    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.admin.return_value = _MockCtx(mock_conn)
    application.dependency_overrides[db_dep] = lambda: mock_db
    application.dependency_overrides[require_admin] = lambda: Actor(name="admin_test", source="key")
    return application, mock_conn


@pytest.mark.asyncio
async def test_list_inventory_returns_variant_id_and_product_title():
    """GET /admin/v1/inventory expone variant_id, product_title e is_low_stock para el selector y filas de Astro."""
    application, _ = _build_test_app()
    now = datetime.now(timezone.utc)

    with patch("app.routers.admin.inventory.fetch_all", new_callable=AsyncMock) as mock_fetch_all:
        mock_fetch_all.return_value = [
            {
                "variant_id": 26,
                "sku": "ZVN-DIST-MAR-M",
                "product_code": "DIST",
                "product_name": "DISTORSIÓN OVERSIZE TEST",
                "collection_slug": "distorsion",
                "size_code": "M",
                "color_code": "MAR",
                "is_active": True,
                "on_hand": 25,
                "low_stock_threshold": 5,
                "availability_status": "available",
                "last_movement_at": now,
            }
        ]
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.get("/admin/v1/inventory")

        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 1
        row = data[0]
        assert row["variant_id"] == 26
        assert row["sku"] == "ZVN-DIST-MAR-M"
        assert row["product_name"] == "DISTORSIÓN OVERSIZE TEST"
        assert row["product_title"] == "DISTORSIÓN OVERSIZE TEST"
        assert row["is_low_stock"] is False


@pytest.mark.asyncio
async def test_create_movement_by_variant_id_success():
    """POST /admin/v1/inventory/movements registra movimiento por variant_id y retorna on_hand_after."""
    application, _ = _build_test_app()
    now = datetime.now(timezone.utc)

    with patch("app.routers.admin.inventory.fetch_one", new_callable=AsyncMock) as mock_fetch_one:
        mock_fetch_one.side_effect = [
            {"sku": "ZVN-DIST-MAR-M"},
            {
                "id": 501,
                "variant_id": 26,
                "quantity_delta": 10,
                "reason": "initial_stock",
                "reference": None,
                "note": "prueba",
                "created_at": now,
                "created_by": "api:admin_test",
            },
            {"on_hand": 35},
        ]

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.post(
                "/admin/v1/inventory/movements",
                json={
                    "variant_id": 26,
                    "quantity_delta": 10,
                    "reason": "initial_stock",
                    "notes": "prueba",
                },
            )

        assert resp.status_code == 201
        body = resp.json()
        assert body["id"] == 501
        assert body["variant_id"] == 26
        assert body["sku"] == "ZVN-DIST-MAR-M"
        assert body["quantity_delta"] == 10
        assert body["on_hand_after"] == 35


@pytest.mark.asyncio
async def test_create_movement_rejects_nonexistent_variant_id():
    """POST /admin/v1/inventory/movements rechaza variant_id inexistente con HTTP 422 unknown_reference."""
    application, _ = _build_test_app()

    with patch("app.routers.admin.inventory.fetch_one", new_callable=AsyncMock) as mock_fetch_one:
        mock_fetch_one.return_value = None

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
            resp = await c.post(
                "/admin/v1/inventory/movements",
                json={
                    "variant_id": 999999,
                    "quantity_delta": 5,
                    "reason": "restock",
                },
            )

        assert resp.status_code == 422
        err = resp.json()
        assert err["error"]["code"] == "unknown_reference"


@pytest.mark.asyncio
async def test_create_movement_rejects_invalid_or_missing_identifiers():
    """POST /admin/v1/inventory/movements rechaza variant_id <= 0 o ausencia total de identificador."""
    application, _ = _build_test_app()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as c:
        resp_zero = await c.post(
            "/admin/v1/inventory/movements",
            json={"variant_id": 0, "quantity_delta": 5, "reason": "restock"},
        )
        assert resp_zero.status_code == 422

        resp_missing = await c.post(
            "/admin/v1/inventory/movements",
            json={"quantity_delta": 5, "reason": "restock"},
        )
        assert resp_missing.status_code == 422
        assert resp_missing.json()["error"]["code"] == "missing_value"

