"""Pruebas de integración de flujo de carga administrativa a catálogo público (T021 - US4)."""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
import httpx
import pytest

from app.config import Settings
from app.main import create_app


@pytest.fixture
def admin_settings() -> Settings:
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
        cloudinary_cloud_name="zaven_cloudinary",
        cloudinary_api_key="1234567890",
        cloudinary_api_secret="super_secret_cloudinary_key",
    )


@pytest.mark.asyncio
async def test_unauthenticated_admin_upload_rejected(admin_settings: Settings):
    """T021 [US4]: Rechaza peticiones sin autenticación a endpoints administrativos con HTTP 401/403 (FR-008, US4)."""
    app = create_app(admin_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("test.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        )

    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_secret_isolation_no_leak_in_public_catalog(admin_settings: Settings):
    """T022 [US4]: Garantiza que CLOUDINARY_API_SECRET y API_KEY jamás se filtran en respuestas públicas (FR-008)."""
    app = create_app(admin_settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.web.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_db.web.return_value.__aexit__ = AsyncMock(return_value=None)

    mock_product = {
        "slug": "distorsion",
        "code": "DRP01-TEE01",
        "name": "Camiseta Distorsión",
        "concept_summary": "Ilustración mística.",
        "price_cop": 120000,
        "collection_slug": "origenes",
        "collection_name": "Orígenes",
        "fit_type_code": "oversize",
        "cover_storage_key": "zaven/products/distorsion_front",
        "cover_alt_text": "Frente camiseta",
        "availability_status": "available",
        "available_sizes": ["M"],
        "colors": [],
        "description": "Detalles",
        "print_technique_code": "serigrafia",
        "print_technique_name": "Serigrafía",
        "fit_type_name": "Oversize",
        "print_placement": "Pecho",
        "fabric_composition": "100% Algodón",
        "fabric_weight_gsm": 240,
        "care_instructions": "Lavar en frío",
    }

    with patch("app.routers.public.catalog.fetch_one", new_callable=AsyncMock) as mock_fetch_one, \
         patch("app.routers.public.catalog.fetch_all", new_callable=AsyncMock) as mock_fetch_all:
        mock_fetch_one.return_value = mock_product
        mock_fetch_all.return_value = []
        app.state.db = mock_db

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get("/v1/products/distorsion")

        assert resp.status_code == 200
        raw_text = resp.text

        # Ningún secreto o API key debe estar en la respuesta
        assert "super_secret_cloudinary_key" not in raw_text
        assert "1234567890" not in raw_text
        assert "api_secret" not in raw_text.lower()
        assert "api_key" not in raw_text.lower()
