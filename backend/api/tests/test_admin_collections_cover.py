"""Pruebas unitarias para la proyección y fallback de portada en colecciones admin y vista pública 0018."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest

try:
    from app.schemas_admin import AdminCollectionOut
    from app.services import catalog_service
except ImportError:
    from backend.api.app.schemas_admin import AdminCollectionOut
    from backend.api.app.services import catalog_service


def _base_collection_row(
    cover_storage_key: str | None = None,
    cover_media_id: int | None = None,
) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "id": 7,
        "slug": "ilustracion-ornamental",
        "name": "ANOMALY GRAPHICS",
        "description": "Colección de ilustración ornamental.",
        "status": "published",
        "launch_at": now,
        "cover_media_id": cover_media_id,
        "cover_mobile_media_id": None,
        "cover_storage_key": cover_storage_key,
        "created_at": now,
        "updated_at": now,
    }


def test_collection_select_includes_cover_and_published_product_fallback():
    """COLLECTION_SELECT debe priorizar cover_media_id y hacer fallback a piezas publicadas."""
    sql_text = catalog_service.COLLECTION_SELECT
    assert "LEFT JOIN zaven.media_assets cm ON cm.id = c.cover_media_id" in sql_text
    assert "LEFT JOIN LATERAL" in sql_text
    assert "COALESCE(cm.storage_key, pm_fallback.storage_key) AS cover_storage_key" in sql_text
    assert "p.status = 'published'" in sql_text
    assert "pm.role = 'cover'" in sql_text
    assert "ON c.cover_media_id IS NULL" in sql_text


@pytest.mark.asyncio
async def test_list_get_create_and_patch_collections_expose_cover_image_url():
    """list_collections, get_collection, create_collection y patch_collection exponen cover_image_url y validan AdminCollectionOut."""
    conn = AsyncMock()
    rows = [
        _base_collection_row("https://res.cloudinary.com/zaven/image/upload/anomaly.webp", cover_media_id=12),
        _base_collection_row(None, cover_media_id=None),
    ]

    with patch("app.services.catalog_service.fetch_all", new_callable=AsyncMock) as mock_all:
        mock_all.return_value = rows
        listed = await catalog_service.list_collections(conn)

    assert len(listed) == 2
    assert "cover_storage_key" not in listed[0]
    assert "cover_storage_key" not in listed[1]
    assert listed[0]["cover_image_url"] == "https://res.cloudinary.com/zaven/image/upload/anomaly.webp"
    assert listed[1]["cover_image_url"] is None
    assert AdminCollectionOut(**listed[0]).cover_image_url == "https://res.cloudinary.com/zaven/image/upload/anomaly.webp"
    assert AdminCollectionOut(**listed[1]).cover_image_url is None

    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_one:
        mock_one.return_value = _base_collection_row("/assets/fallback-piece.webp", cover_media_id=None)
        fetched = await catalog_service.get_collection(conn, "ilustracion-ornamental")

    assert fetched is not None
    assert "cover_storage_key" not in fetched
    assert fetched["cover_image_url"] == "/assets/fallback-piece.webp"
    assert AdminCollectionOut(**fetched).cover_image_url == "/assets/fallback-piece.webp"

    with (
        patch("app.services.catalog_service.insert_row", new_callable=AsyncMock) as mock_insert,
        patch("app.services.catalog_service.get_collection", new_callable=AsyncMock) as mock_get,
    ):
        mock_insert.return_value = _base_collection_row(None, cover_media_id=12)
        mock_get.return_value = {
            **{k: v for k, v in _base_collection_row(None, cover_media_id=12).items() if k != "cover_storage_key"},
            "cover_image_url": "https://res.cloudinary.com/zaven/image/upload/anomaly.webp",
        }
        created = await catalog_service.create_collection(
            conn,
            {"slug": "ilustracion-ornamental", "title": "ANOMALY GRAPHICS", "cover_media_id": 12},
        )
        assert created["cover_image_url"] == "https://res.cloudinary.com/zaven/image/upload/anomaly.webp"

    with (
        patch("app.services.catalog_service.update_row", new_callable=AsyncMock) as mock_update,
        patch("app.services.catalog_service.get_collection", new_callable=AsyncMock) as mock_get,
    ):
        mock_update.return_value = _base_collection_row(None, cover_media_id=15)
        mock_get.return_value = {
            **{k: v for k, v in _base_collection_row(None, cover_media_id=15).items() if k != "cover_storage_key"},
            "cover_image_url": "https://res.cloudinary.com/zaven/image/upload/anomaly-v2.webp",
        }
        updated = await catalog_service.patch_collection(
            conn,
            "ilustracion-ornamental",
            {"cover_media_id": 15},
        )
        assert updated["cover_image_url"] == "https://res.cloudinary.com/zaven/image/upload/anomaly-v2.webp"


def test_migration_0018_public_collections_cover_fallback_integrity():
    """La migración 0018 debe conservar security_barrier, filtrar piezas publicadas y reafirmar GRANTS."""
    migrations_dir = Path(__file__).resolve().parents[2] / "db" / "migrations"
    up_sql = (migrations_dir / "0018_public_collections_cover_fallback.up.sql").read_text(encoding="utf-8")
    down_sql = (migrations_dir / "0018_public_collections_cover_fallback.down.sql").read_text(encoding="utf-8")

    assert "CREATE OR REPLACE VIEW zaven.v_public_collections WITH (security_barrier = true) AS" in up_sql
    assert "COALESCE(cm.storage_key, pm_fallback.storage_key) AS cover_storage_key" in up_sql
    assert "COALESCE(cm.alt_text, pm_fallback.alt_text)       AS cover_alt_text" in up_sql
    assert "p.status = 'published'" in up_sql
    assert "c.status = 'published'" in up_sql
    assert "GRANT SELECT ON zaven.v_public_collections TO zaven_web, zaven_admin, zaven_analyst;" in up_sql

    assert "CREATE OR REPLACE VIEW zaven.v_public_collections WITH (security_barrier = true) AS" in down_sql
    assert "GRANT SELECT ON zaven.v_public_collections TO zaven_web, zaven_admin, zaven_analyst;" in down_sql
