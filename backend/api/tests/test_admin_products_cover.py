"""Pruebas unitarias para la proyección y resolución de cover_image_url en productos admin."""
from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

try:
    from app.schemas_admin import ProductOut
    from app.services import catalog_service
except ImportError:
    from backend.api.app.schemas_admin import ProductOut
    from backend.api.app.services import catalog_service


def _base_product_row(cover_storage_key: str | None = None) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "code": "ANGR01",
        "slug": "anubis-guardian",
        "name": "ANUBIS GUARDIAN",
        "collection_id": 1,
        "collection_slug": "drop-01",
        "status": "draft",
        "concept_summary": None,
        "description": "Camiseta ilustrada",
        "price_cop": 120000,
        "sort_order": 1,
        "category_id": 1,
        "category_code": "tees",
        "category": "Camisetas",
        "fit_type_id": None,
        "fit_type_code": None,
        "print_technique_id": None,
        "print_technique_code": None,
        "print_placement": None,
        "fabric_composition_id": None,
        "fabric_composition": None,
        "fabric_weight_gsm": None,
        "care_instructions": None,
        "size_chart_id": None,
        "specs_verified_at": None,
        "is_publishable": False,
        "issues": ["cover_image_missing"],
        "created_at": now,
        "updated_at": now,
        "cover_storage_key": cover_storage_key,
    }


def test_product_select_includes_cover_lateral_join():
    """PRODUCT_SELECT debe proyectar cover_storage_key priorizando pm.role = 'cover'."""
    sql_text = catalog_service.PRODUCT_SELECT
    assert "LEFT JOIN LATERAL" in sql_text
    assert "zaven.product_media" in sql_text
    assert "zaven.media_assets" in sql_text
    assert "cover_storage_key" in sql_text
    assert "pm.role = 'cover'" in sql_text


def test_resolve_media_public_url_handles_variants(tmp_path):
    """resolve_media_public_url resuelve vacíos, absolutas, disco local, Cloudinary y dev."""
    assert catalog_service.resolve_media_public_url(None) is None
    assert catalog_service.resolve_media_public_url("   ") is None
    assert (
        catalog_service.resolve_media_public_url("https://cdn.example.com/img.webp")
        == "https://cdn.example.com/img.webp"
    )
    assert (
        catalog_service.resolve_media_public_url("/assets/prototipo_zaven.jpeg")
        == "/assets/prototipo_zaven.jpeg"
    )
    assert (
        catalog_service.resolve_media_public_url("data:image/png;base64,AAA")
        == "data:image/png;base64,AAA"
    )

    local_file = tmp_path / "zaven" / "local.webp"
    local_file.parent.mkdir(parents=True)
    local_file.write_bytes(b"webp")

    local_settings = SimpleNamespace(
        uploads_dir=tmp_path,
        bundled_uploads_dir=None,
        api_media_base_url="https://api.example.com/",
        is_cloudinary_configured=True,
        cloudinary_cloud_name="demo_cloud",
    )
    with patch("app.config.get_settings", return_value=local_settings):
        assert (
            catalog_service.resolve_media_public_url("zaven/local.webp")
            == "https://api.example.com/media/zaven/local.webp"
        )
        assert (
            catalog_service.resolve_media_public_url("zaven/remote.webp")
            == "https://res.cloudinary.com/demo_cloud/image/upload/f_auto,q_auto/zaven/remote.webp"
        )

    dev_settings = SimpleNamespace(
        uploads_dir=tmp_path,
        bundled_uploads_dir=None,
        api_media_base_url="http://localhost:8000/",
        is_cloudinary_configured=False,
        cloudinary_cloud_name="",
    )
    with patch("app.config.get_settings", return_value=dev_settings):
        assert (
            catalog_service.resolve_media_public_url("zaven/dev-only.webp")
            == "http://localhost:8000/media/zaven/dev-only.webp"
        )


@pytest.mark.asyncio
async def test_list_and_get_products_resolve_cover_image_url_and_strip_raw_key():
    """list_products y get_product exponen cover_image_url válida para ProductOut sin cover_storage_key."""
    conn = AsyncMock()
    rows = [
        _base_product_row("https://res.cloudinary.com/zaven/image/upload/angr01.webp"),
        _base_product_row(None),
    ]

    with patch("app.services.catalog_service.fetch_all", new_callable=AsyncMock) as mock_all:
        mock_all.return_value = rows
        listed = await catalog_service.list_products(conn)

    assert len(listed) == 2
    assert "cover_storage_key" not in listed[0]
    assert "cover_storage_key" not in listed[1]
    assert listed[0]["cover_image_url"] == "https://res.cloudinary.com/zaven/image/upload/angr01.webp"
    assert listed[1]["cover_image_url"] is None

    out_with_cover = ProductOut(**listed[0])
    out_without_cover = ProductOut(**listed[1])
    assert out_with_cover.cover_image_url == "https://res.cloudinary.com/zaven/image/upload/angr01.webp"
    assert out_without_cover.cover_image_url is None

    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_one:
        mock_one.return_value = _base_product_row("/assets/angr01.webp")
        detail = await catalog_service.get_product(conn, "ANGR01")

    assert detail is not None
    assert "cover_storage_key" not in detail
    assert detail["cover_image_url"] == "/assets/angr01.webp"
    assert ProductOut(**detail).cover_image_url == "/assets/angr01.webp"
