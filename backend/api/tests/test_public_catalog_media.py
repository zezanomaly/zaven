"""Pruebas de contrato y serialización para medios del catálogo público (T007 - US1)."""
from __future__ import annotations

from unittest.mock import AsyncMock, patch
import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.routers.public.catalog import build_cloudinary_url
from app.schemas_public import ProductCardOut


@pytest.fixture
def catalog_settings() -> Settings:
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


def test_build_cloudinary_url_resolution():
    """Valida la resolución canónica de URLs según precedencia técnica (FR-001, FR-005)."""
    # Clave relativa
    url = build_cloudinary_url("zaven/products/distorsion_front", "zaven_cloudinary")
    assert url == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front"
    assert "demo" not in url

    # Con limitación de ancho
    url_w = build_cloudinary_url("zaven/products/distorsion_front", "zaven_cloudinary", width=800)
    assert url_w == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto,w_800,c_limit/zaven/products/distorsion_front"

    # Nulo o vacío
    assert build_cloudinary_url(None) is None
    assert build_cloudinary_url("") is None
    assert build_cloudinary_url("   ") is None

    # Recurso local o absoluto
    assert build_cloudinary_url("/assets/prototipo.jpg") == "/assets/prototipo.jpg"
    assert build_cloudinary_url("https://external.com/photo.jpg") == "https://external.com/photo.jpg"


def test_build_cloudinary_url_resolves_local_upload(catalog_settings: Settings, monkeypatch, tmp_path):
    """IMG-02: build_cloudinary_url resuelve a {api_media_base_url}/media/... si el archivo existe en uploads_dir."""
    test_key = "zaven/test_upload_img.webp"
    file_path = tmp_path / test_key
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_bytes(b"dummy image bytes")

    monkeypatch.setattr(Settings, "uploads_dir", property(lambda self: tmp_path))

    url = build_cloudinary_url(test_key, settings=catalog_settings)
    assert url == f"http://localhost:8000/media/{test_key}"


@pytest.mark.asyncio
async def test_public_collections_endpoint_includes_cover_public_urls(catalog_settings: Settings):
    """IMG-03: /v1/collections incluye cover_public_url y cover_mobile_public_url."""
    from app.main import create_app
    app = create_app(catalog_settings)

    from unittest.mock import MagicMock
    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.web.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_db.web.return_value.__aexit__ = AsyncMock(return_value=None)
    mock_rows = [
        {
            "slug": "origenes",
            "name": "Orígenes",
            "description": "Colección debut de ZAVEN.",
            "launch_at": None,
            "launch_phase": "live",
            "cover_storage_key": "zaven/collections/origenes_desktop.webp",
            "cover_alt_text": "Portada Orígenes",
            "cover_mobile_storage_key": "zaven/collections/origenes_mobile.webp",
            "cover_mobile_alt_text": "Portada Móvil Orígenes",
        }
    ]

    with patch("app.routers.public.catalog.fetch_all", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = mock_rows
        app.state.db = mock_db

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get("/v1/collections")

        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 1
        col = data[0]
        assert "cover_public_url" in col
        assert "cover_mobile_public_url" in col
        assert col["cover_public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/collections/origenes_desktop.webp"
        assert col["cover_mobile_public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/collections/origenes_mobile.webp"


@pytest.mark.asyncio
async def test_public_products_endpoint_contract_includes_cover_public_url(catalog_settings: Settings):
    """T007 [US1]: /v1/products incluye cover_public_url resuelto hacia Cloudinary (FR-002)."""
    app = create_app(catalog_settings)

    from unittest.mock import MagicMock
    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.web.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_db.web.return_value.__aexit__ = AsyncMock(return_value=None)
    mock_rows = [
        {
            "slug": "distorsion",
            "code": "DRP01-TEE01",
            "name": "Camiseta Distorsión",
            "concept_summary": "Camiseta oversize ilustrada.",
            "price_cop": 120000,
            "collection_slug": "origenes",
            "collection_name": "Orígenes",
            "fit_type_code": "oversize",
            "cover_storage_key": "zaven/products/distorsion_front",
            "cover_alt_text": "Frente camiseta Distorsión",
            "availability_status": "available",
            "available_sizes": ["S", "M", "L"],
            "colors": [{"code": "BLK", "name": "Negro Asfalto", "hex_code": "#171717"}],
        },
        {
            "slug": "sin-portada",
            "code": "DRP01-TEE02",
            "name": "Camiseta Sin Portada",
            "concept_summary": None,
            "price_cop": 110000,
            "collection_slug": "origenes",
            "collection_name": "Orígenes",
            "fit_type_code": "regular",
            "cover_storage_key": None,
            "cover_alt_text": None,
            "availability_status": "low_stock",
            "available_sizes": ["M"],
            "colors": [],
        }
    ]

    mock_db.web.return_value.__aenter__.return_value = mock_conn

    with patch("app.routers.public.catalog.fetch_all", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = mock_rows
        app.state.db = mock_db

        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.get("/v1/products")

        assert resp.status_code == 200
        assert resp.headers.get("cache-control") == "public, max-age=30"
        data = resp.json()
        assert len(data) == 2

        # Primer producto con imagen
        p1 = data[0]
        assert p1["cover_storage_key"] == "zaven/products/distorsion_front"
        assert p1["cover_public_url"] == "https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front"
        assert "demo" not in p1["cover_public_url"]

        # Segundo producto sin imagen
        p2 = data[1]
        assert p2["cover_storage_key"] is None
        assert p2["cover_public_url"] is None
