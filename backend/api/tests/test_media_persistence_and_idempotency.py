"""Pruebas TDD de idempotencia en attach_product_media, restauración en /media/upload y URLs seguras en catálogo público."""
from __future__ import annotations

import hashlib
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.routers.public.catalog import build_cloudinary_url
from app.security import Actor, require_admin
from app.services import catalog_service


def _dev_mock_cloudinary_settings(uploads_dir: Path) -> Settings:
    return Settings(
        _env_file=None,
        env="dev",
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
        cloudinary_api_key="dummy_key",
        cloudinary_api_secret="dummy_secret",
        api_media_base_url="https://api.zez-anomaly.com",
    )


@pytest.mark.asyncio
async def test_attach_product_media_is_idempotent_when_relation_already_exists():
    """Si la relación (product_id, media_asset_id, color_id) ya existe, no debe intentar insertarla de nuevo."""
    conn = AsyncMock()
    existing_pm = {
        "id": 77,
        "product_id": 10,
        "media_asset_id": 55,
        "color_id": 3,
        "role": "cover",
        "position": 0,
    }

    with (
        patch("app.services.catalog_service.lookup_id", new_callable=AsyncMock, side_effect=[10, 3]),
        patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock, return_value=existing_pm) as mock_fetch,
        patch("app.services.catalog_service.insert_row", new_callable=AsyncMock) as mock_insert,
    ):
        row = await catalog_service.attach_product_media(
            conn,
            product_code="ANGR01",
            media_asset_id=55,
            role=None,
            position=0,
            color_code="BEIG",
        )

    assert row == existing_pm
    mock_insert.assert_not_awaited()
    assert mock_fetch.await_count == 1
    query_sql = mock_fetch.await_args.args[1]
    assert "%s" in query_sql
    assert "?" not in query_sql


@pytest.mark.asyncio
async def test_attach_product_media_inserts_when_role_is_different_and_explicit():
    """Si se especifica un role distinto que no existe aún para esa combinación, sí debe insertar normalmente."""
    conn = AsyncMock()
    inserted_pm = {
        "id": 88,
        "product_id": 10,
        "media_asset_id": 55,
        "color_id": 3,
        "role": "gallery",
        "position": 1,
    }

    with (
        patch("app.services.catalog_service.lookup_id", new_callable=AsyncMock, side_effect=[10, 3]),
        patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock, return_value=None),
        patch("app.services.catalog_service.insert_row", new_callable=AsyncMock, return_value=inserted_pm) as mock_insert,
    ):
        row = await catalog_service.attach_product_media(
            conn,
            product_code="ANGR01",
            media_asset_id=55,
            role="gallery",
            position=1,
            color_code="BEIG",
        )

    assert row == inserted_pm
    mock_insert.assert_awaited_once()


def test_build_cloudinary_url_avoids_broken_mock_url_in_non_test_env(tmp_path: Path, monkeypatch):
    """En env != test y sin Cloudinary real: sirve /media/ si existe en disco, o None si falta (nunca res.cloudinary.com/zaven_cloudinary)."""
    uploads = tmp_path / "uploads"
    bundled = tmp_path / "bundled"
    uploads.mkdir(parents=True)
    (bundled / "zaven").mkdir(parents=True)

    settings = _dev_mock_cloudinary_settings(uploads)
    monkeypatch.setattr(Settings, "uploads_dir", property(lambda self: uploads))
    monkeypatch.setattr(Settings, "bundled_uploads_dir", property(lambda self: bundled), raising=False)

    # 1. Archivo faltante en disco en env=dev con zaven_cloudinary -> None (no URL rota)
    assert build_cloudinary_url("zaven/missing_cover", settings=settings) is None

    # 2. Archivo presente en uploads_dir -> /media/
    (uploads / "zaven").mkdir(parents=True, exist_ok=True)
    (uploads / "zaven" / "present_cover").write_bytes(b"\x89PNG\r\n\x1a\n")
    assert (
        build_cloudinary_url("zaven/present_cover", settings=settings)
        == "https://api.zez-anomaly.com/media/zaven/present_cover"
    )

    # 3. Archivo presente en bundled_uploads_dir -> /media/
    (bundled / "zaven" / "bundled_logo").write_bytes(b"\x89PNG\r\n\x1a\n")
    assert (
        build_cloudinary_url("zaven/bundled_logo", settings=settings)
        == "https://api.zez-anomaly.com/media/zaven/bundled_logo"
    )


@pytest.mark.asyncio
async def test_upload_media_skips_cloudinary_when_mock_and_restores_missing_local_file(tmp_path: Path, monkeypatch):
    """Sin credenciales reales de Cloudinary:
    1) Nuevas subidas no llaman a CloudinaryService.upload y escriben directamente en uploads_dir.
    2) Re-subir un archivo cuyo SHA-256 ya está en BD pero falta en disco restaura el binario en uploads_dir.
    """
    uploads = tmp_path / "uploads"
    uploads.mkdir(parents=True)
    monkeypatch.setattr(Settings, "uploads_dir", property(lambda self: uploads))
    monkeypatch.setattr(Settings, "bundled_uploads_dir", property(lambda self: uploads), raising=False)

    settings = _dev_mock_cloudinary_settings(uploads)
    app = create_app(settings)
    app.dependency_overrides[require_admin] = lambda: Actor(name="admin@zaven.co", source="google")

    png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 32
    checksum = hashlib.sha256(png_bytes).hexdigest()

    # Caso A: archivo nuevo con zaven_cloudinary -> no llama a CloudinaryService
    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_conn.execute.return_value.fetchone = AsyncMock(
        side_effect=[
            None,
            {
                "id": 201,
                "storage_key": "zaven/mock_skipped",
                "mime_type": "image/png",
                "width_px": 1000,
                "height_px": 1000,
                "byte_size": len(png_bytes),
                "checksum_sha256": checksum,
                "alt_text": "Nueva prenda",
                "is_decorative": False,
                "created_at": "2026-12-09T05:00:00Z",
            },
        ]
    )
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    with patch("app.routers.admin.catalog.CloudinaryService") as mock_cld_cls:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp_new = await client.post(
                "/admin/v1/media/upload",
                files={"file": ("angr01.png", png_bytes, "image/png")},
                data={"alt_text": "Nueva prenda", "is_decorative": "false"},
            )
        assert resp_new.status_code == 201
        mock_cld_cls.assert_not_called()
        new_data = resp_new.json()
        assert new_data["public_url"].startswith("https://api.zez-anomaly.com/media/zaven/")

    # Caso B: archivo ya existente en BD por SHA-256 cuyo binario falta en uploads_dir -> restaurar en disco
    existing_key = "zaven/a6d6a18652fd41589087feb2f28fd32b"
    assert not (uploads / existing_key).exists()

    mock_conn_dup = AsyncMock()
    mock_conn_dup.execute.return_value.fetchone = AsyncMock(
        return_value={
            "id": 99,
            "storage_key": existing_key,
            "mime_type": "image/png",
            "width_px": 1000,
            "height_px": 1000,
            "byte_size": len(png_bytes),
            "checksum_sha256": checksum,
            "alt_text": "Anubis Guardian",
            "is_decorative": False,
            "created_at": "2026-12-09T00:48:00Z",
        }
    )
    mock_db.admin.return_value.__aenter__.return_value = mock_conn_dup

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp_restore = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("anubis.png", png_bytes, "image/png")},
            data={"alt_text": "Anubis Guardian", "is_decorative": "false"},
        )

    assert resp_restore.status_code == 201
    restored = resp_restore.json()
    assert restored["storage_key"] == existing_key
    assert restored["public_url"] == f"https://api.zez-anomaly.com/media/{existing_key}"
    assert (uploads / existing_key).is_file()
    assert (uploads / existing_key).read_bytes() == png_bytes
