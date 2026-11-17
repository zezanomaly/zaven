"""Pruebas de contrato y serialización para la ficha técnica /v1/products/{slug} (T012 - US2)."""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
import httpx
import pytest

from app.config import Settings
from app.main import create_app


@pytest.fixture
def pdp_settings() -> Settings:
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
    )


@pytest.mark.asyncio
async def test_product_detail_endpoint_resolves_canonical_media_urls(pdp_settings: Settings):
    """T012 [US2]: /v1/products/{slug} resuelve public_url canónica en cada activo multimedia (FR-001, FR-002)."""
    app = create_app(pdp_settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.web.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_db.web.return_value.__aexit__ = AsyncMock(return_value=None)

    mock_product = {
        "slug": "distorsion",
        "code": "DRP01-TEE01",
        "name": "Camiseta Distorsión",
        "concept_summary": "Ilustración mística de autor.",
        "price_cop": 120000,
        "collection_slug": "origenes",
        "collection_name": "Orígenes",
        "fit_type_code": "oversize",
        "cover_storage_key": "zaven/products/distorsion_front",
        "cover_alt_text": "Frente de prenda",
        "availability_status": "available",
        "available_sizes": ["S", "M", "L"],
        "colors": [{"code": "BLK", "name": "Negro Asfalto", "hex_code": "#171717"}],
        "description": "Camiseta de colección con estampado en serigrafía.",
        "print_technique_code": "serigrafia",
        "print_technique_name": "Serigrafía al agua",
        "fit_type_name": "Corte Oversize",
        "print_placement": "Pecho y espalda",
        "fabric_composition": "100% Algodón Peinado 240g",
        "fabric_weight_gsm": 240,
        "care_instructions": "Lavar al revés con agua fría.",
    }

    mock_variants = [
        {
            "sku": "DRP01-TEE01-BLK-M",
            "size_code": "M",
            "size_label": "M",
            "color_code": "BLK",
            "color_name": "Negro Asfalto",
            "hex_code": "#171717",
            "availability_status": "available",
        }
    ]

    mock_media = [
        {
            "role": "cover",
            "position": 0,
            "color_code": "BLK",
            "storage_key": "zaven/products/distorsion_front",
            "mime_type": "image/webp",
            "width_px": 1200,
            "height_px": 1500,
            "alt_text": "Portada frontal",
            "is_decorative": False,
        },
        {
            "role": "print_detail",
            "position": 1,
            "color_code": "BLK",
            "storage_key": "zaven/products/distorsion_detail_zoom",
            "mime_type": "image/webp",
            "width_px": 2000,
            "height_px": 2000,
            "alt_text": "Detalle de estampado serigrafía alta resolución",
            "is_decorative": False,
        },
    ]

    mock_chart_rows = []

    async def fake_fetch_one(conn, query, params=None):
        return mock_product

    async def fake_fetch_all(conn, query, params=None):
        if "v_public_variants" in query:
            return mock_variants
        if "v_public_product_media" in query:
            return mock_media
        if "v_public_size_chart" in query:
            return mock_chart_rows
        return []

    with patch("app.routers.public.catalog.fetch_one", side_effect=fake_fetch_one), \
         patch("app.routers.public.catalog.fetch_all", side_effect=fake_fetch_all):
        app.state.db = mock_db

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get("/v1/products/distorsion")

        assert resp.status_code == 200
        p = resp.json()
        assert p["slug"] == "distorsion"
        assert p["cover_public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front"
        assert len(p["media"]) == 2

        cover_item = p["media"][0]
        assert cover_item["storage_key"] == "zaven/products/distorsion_front"
        assert cover_item["public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front"

        detail_item = p["media"][1]
        assert detail_item["role"] == "print_detail"
        assert detail_item["storage_key"] == "zaven/products/distorsion_detail_zoom"
        assert detail_item["public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_detail_zoom"


@pytest.mark.asyncio
async def test_product_detail_not_found(pdp_settings: Settings):
    """T012 [US2]: Retorna HTTP 404 tipado cuando la prenda no existe (FR-002, US2 Escenario 2)."""
    app = create_app(pdp_settings)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.web.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_db.web.return_value.__aexit__ = AsyncMock(return_value=None)

    with patch("app.routers.public.catalog.fetch_one", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = None
        app.state.db = mock_db

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get("/v1/products/inexistente")

        assert resp.status_code == 404
        err = resp.json()
        assert err["error"]["code"] == "product_not_found"
        assert err["error"]["message"] == "Pieza no encontrada."
