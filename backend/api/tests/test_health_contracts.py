"""Pruebas de contrato para /healthz y /readyz según contratos de OpenAPI (T011, T012)."""
from __future__ import annotations

from unittest.mock import AsyncMock, patch

import httpx
import pytest
from psycopg_pool import PoolClosed, PoolTimeout

from app.config import Settings
from app.db import Database
from app.main import create_app


@pytest.fixture
def test_app_settings() -> Settings:
    return Settings(
        env="test",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=2,
        pool_open_timeout_s=1.0,
        pool_open_retries=0,
        pool_acquire_timeout_s=1.0,
        consent_policy_version="v1.0",
        confirmation_ttl_hours=48,
    )


@pytest.mark.asyncio
async def test_healthz_contract_guarantees_200_without_db(test_app_settings: Settings):
    """T012 [US2]: /healthz responde 200 OK inmediatamente sin tocar la base de datos (FR-008)."""
    app = create_app(test_app_settings)
    app.state.degraded = True  # Incluso en estado degradado

    # Si db intentara ser consultado, lanzaría un error
    mock_db = AsyncMock()
    mock_db.ping = AsyncMock(side_effect=RuntimeError("Healthz no debe invocar db.ping"))
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/healthz")

    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}
    mock_db.ping.assert_not_called()


@pytest.mark.asyncio
async def test_readyz_contract_healthy_db(test_app_settings: Settings):
    """T011 [US2]: /readyz responde 200 OK cuando ambos pools están sanos."""
    app = create_app(test_app_settings)
    app.state.degraded = False

    mock_db = AsyncMock()
    mock_db.ping = AsyncMock(return_value=True)
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/readyz")

    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}
    mock_db.ping.assert_awaited_once()


@pytest.mark.asyncio
async def test_readyz_contract_degraded_mode_503(test_app_settings: Settings):
    """T011 [US2]: /readyz responde 503 con Retry-After: 2 y cuerpo tipado cuando la API está degradada."""
    app = create_app(test_app_settings)
    app.state.degraded = True
    app.state.db = AsyncMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/readyz")

    assert resp.status_code == 503
    assert resp.headers.get("retry-after") == "2"
    body = resp.json()
    assert body["error"]["code"] == "busy"
    assert body["error"]["message"] == "El servicio está ocupado; reintente."
    assert "request_id" in body and body["request_id"]


@pytest.mark.asyncio
async def test_readyz_contract_db_outage_at_runtime_503(test_app_settings: Settings):
    """T011 [US2]: /readyz responde 503 cuando db.ping() falla por timeout o caída en runtime."""
    app = create_app(test_app_settings)
    app.state.degraded = False

    mock_db = AsyncMock()
    mock_db.ping = AsyncMock(side_effect=PoolTimeout("Pool agotado en ping"))
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/readyz")

    assert resp.status_code == 503
    assert resp.headers.get("retry-after") == "2"
    body = resp.json()
    assert body["error"]["code"] == "busy"
    assert body["error"]["message"] == "El servicio está ocupado; reintente."
