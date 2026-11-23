"""Pruebas TDD para entrega determinista de activos /media/ sin envenenamiento de caché ni pérdida del logo Light."""
from __future__ import annotations

import hashlib
from pathlib import Path
from unittest.mock import MagicMock

import httpx
import pytest

from app.config import Settings
from app.main import create_app


def _make_settings() -> Settings:
    return Settings(
        _env_file=None,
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
async def test_missing_media_returns_404_no_store_never_fallback_prototype(tmp_path: Path, monkeypatch):
    """Un activo faltante en /media/{storage_key} jamás debe responder 200 con fallback_prototype.jpeg cacheable."""
    uploads = tmp_path / "uploads"
    uploads.mkdir(parents=True, exist_ok=True)
    # Simular presencia de fallback_prototype.jpeg en uploads_dir (escenario real en producción)
    (uploads / "fallback_prototype.jpeg").write_bytes(b"\xff\xd8\xff\xe0" + b"\x00" * 32)

    settings = _make_settings()
    monkeypatch.setattr(Settings, "uploads_dir", property(lambda self: uploads))
    monkeypatch.setattr(Settings, "bundled_uploads_dir", property(lambda self: uploads), raising=False)

    app = create_app(settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/media/zaven/nonexistent_light_logo_hash")

    assert resp.status_code == 404
    assert resp.headers.get("content-type", "").startswith("application/json")
    assert "no-store" in resp.headers.get("cache-control", "")


@pytest.mark.asyncio
async def test_explicit_fallback_prototype_file_still_served(tmp_path: Path, monkeypatch):
    """Solicitar explícitamente /media/fallback_prototype.jpeg sigue respondiendo 200 OK."""
    uploads = tmp_path / "uploads"
    uploads.mkdir(parents=True, exist_ok=True)
    fake_jpg = b"\xff\xd8\xff\xe0" + b"\x00" * 32
    (uploads / "fallback_prototype.jpeg").write_bytes(fake_jpg)

    settings = _make_settings()
    monkeypatch.setattr(Settings, "uploads_dir", property(lambda self: uploads))
    monkeypatch.setattr(Settings, "bundled_uploads_dir", property(lambda self: uploads), raising=False)

    app = create_app(settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/media/fallback_prototype.jpeg")

    assert resp.status_code == 200
    assert resp.headers["content-type"] == "image/jpeg"
    assert resp.content == fake_jpg


@pytest.mark.asyncio
async def test_uploads_dir_env_override_preserves_bundled_assets_fallback(tmp_path: Path, monkeypatch):
    """ZAVEN_UPLOADS_DIR apunta a volumen persistente sin ocultar los activos empaquetados de la imagen."""
    volume_dir = tmp_path / "railway_volume"
    bundled_dir = tmp_path / "bundled_uploads"
    (bundled_dir / "zaven").mkdir(parents=True, exist_ok=True)
    bundled_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 20
    (bundled_dir / "zaven" / "bundled_logo").write_bytes(bundled_png)

    monkeypatch.setenv("ZAVEN_UPLOADS_DIR", str(volume_dir))
    settings = _make_settings()
    assert settings.uploads_dir.resolve() == volume_dir.resolve()
    monkeypatch.setattr(Settings, "bundled_uploads_dir", property(lambda self: bundled_dir), raising=False)

    app = create_app(settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/media/zaven/bundled_logo?v=36")

    assert resp.status_code == 200
    assert resp.headers["content-type"] == "image/png"
    assert resp.content == bundled_png


@pytest.mark.asyncio
async def test_configured_light_logo_asset_is_bundled_and_served_as_png():
    """El activo configurado del logo Light (zaven/5fa358028ecf42aeb18013936281d676) existe en disco y coincide con ZEZ_LOGO_LIGHT.png."""
    repo_root = Path(__file__).resolve().parents[3]
    canonical_light = repo_root / "frontend" / "public" / "assets" / "ZEZ_LOGO_LIGHT.png"
    bundled_light = repo_root / "backend" / "api" / "app" / "uploads" / "zaven" / "5fa358028ecf42aeb18013936281d676"

    assert canonical_light.is_file()
    assert bundled_light.is_file(), "El logo Light configurado en producción debe estar versionado en uploads/zaven/"
    assert hashlib.sha256(bundled_light.read_bytes()).hexdigest() == hashlib.sha256(canonical_light.read_bytes()).hexdigest()

    settings = _make_settings()
    app = create_app(settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get("/media/zaven/5fa358028ecf42aeb18013936281d676?v=36")

    assert resp.status_code == 200
    assert resp.headers["content-type"] == "image/png"
    assert resp.content.startswith(b"\x89PNG\r\n\x1a\n")
    assert len(resp.content) == canonical_light.stat().st_size
