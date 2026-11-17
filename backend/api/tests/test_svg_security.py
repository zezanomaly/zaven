"""Pruebas de seguridad para aislamiento y sanitización de archivos SVG y tipos visuales (US2 - ZAV-SEC-02)."""
from __future__ import annotations

from pathlib import Path
from unittest.mock import MagicMock
import httpx
import pytest

from app.config import Settings
from app.errors import UnsupportedMediaTypeError
from app.main import create_app
from app.media_security import (
    detect_mime_type,
    get_media_response_headers,
    sanitize_svg,
)


@pytest.fixture
def svg_settings(tmp_path: Path) -> Settings:
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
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
        legacy_media_endpoint=False,
    )


# =========================================================================
# 1. Pruebas de Detección de Magic Bytes
# =========================================================================

def test_detect_mime_type_svg_variants():
    svg_with_xml = b'<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg"><circle/></svg>'
    assert detect_mime_type(svg_with_xml) == "image/svg+xml"

    svg_plain = b'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect/></svg>'
    assert detect_mime_type(svg_plain) == "image/svg+xml"

    svg_leading_spaces = b'   \r\n\t <svg viewBox="0 0 10 10"><path/></svg>'
    assert detect_mime_type(svg_leading_spaces) == "image/svg+xml"


def test_detect_mime_type_non_svg():
    html_doc = b"<!DOCTYPE html><html><body><svg></svg></body></html>"
    assert detect_mime_type(html_doc) != "image/svg+xml"

    fake_text = b"This is just a text file with <svg> inside text."
    # Si no inicia con <?xml o <svg, detect_mime_type debe rechazarlo o no identificarlo como SVG
    assert detect_mime_type(fake_text) != "image/svg+xml"


# =========================================================================
# 2. Pruebas de Sanitización SVG (FR-003b)
# =========================================================================

def test_sanitize_svg_removes_scripts_and_events():
    malicious_svg = (
        b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(\'xss\')">'
        b'<script>alert(1)</script>'
        b'<circle cx="50" cy="50" r="40" stroke="green"/>'
        b'<a href="javascript:void(0)"><text>Click</text></a>'
        b'</svg>'
    )
    sanitized = sanitize_svg(malicious_svg)
    content_str = sanitized.decode("utf-8")

    assert "<script" not in content_str
    assert "onload" not in content_str
    assert "javascript:" not in content_str
    assert "<circle" in content_str or "circle" in content_str


def test_sanitize_svg_removes_external_references_and_stylesheets():
    svg_with_refs = (
        b'<?xml-stylesheet href="http://evil.com/xss.css" type="text/css"?>'
        b'<svg xmlns="http://www.w3.org/2000/svg">'
        b'<use href="http://evil.com/icon.svg#test"/>'
        b'<rect width="50" height="50"/>'
        b'</svg>'
    )
    sanitized = sanitize_svg(svg_with_refs)
    content_str = sanitized.decode("utf-8")

    assert "xml-stylesheet" not in content_str
    assert "evil.com" not in content_str
    assert "rect" in content_str


def test_sanitize_svg_rejects_invalid_xml():
    malformed = b"<svg><circle></svg>"  # Etiqueta sin cerrar
    with pytest.raises(UnsupportedMediaTypeError):
        sanitize_svg(malformed)


# =========================================================================
# 3. Pruebas de Cabeceras Obligatorias en Servidor (FR-003)
# =========================================================================

@pytest.mark.asyncio
async def test_get_svg_media_endpoint_enforces_headers(svg_settings: Settings, monkeypatch):
    upload_dir = svg_settings.uploads_dir
    monkeypatch.setattr(Settings, "uploads_dir", upload_dir)

    svg_file = upload_dir / "icons" / "logo.svg"
    svg_file.parent.mkdir(parents=True, exist_ok=True)
    svg_content = b'<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'
    svg_file.write_bytes(svg_content)

    app = create_app(svg_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/media/icons/logo.svg")
        assert r.status_code == 200
        # Cabeceras obligatorias según FR-003
        assert "default-src 'none'" in r.headers["Content-Security-Policy"]
        assert "sandbox" in r.headers["Content-Security-Policy"]
        assert r.headers["X-Content-Type-Options"] == "nosniff"
        assert r.headers["Content-Disposition"].startswith("attachment;")
        assert 'filename="logo.svg"' in r.headers["Content-Disposition"]
        assert r.headers["Cross-Origin-Resource-Policy"] == "same-origin"
        assert r.headers["Cross-Origin-Embedder-Policy"] == "require-corp"


# =========================================================================
# 4. Pruebas de Endpoint Legacy /media/v1/ (T015)
# =========================================================================

@pytest.mark.asyncio
async def test_legacy_media_endpoint_disabled_by_default(svg_settings: Settings, monkeypatch):
    upload_dir = svg_settings.uploads_dir
    monkeypatch.setattr(Settings, "uploads_dir", upload_dir)

    app = create_app(svg_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/media/v1/test.png")
        assert r.status_code == 404


@pytest.mark.asyncio
async def test_legacy_media_endpoint_enabled_with_deprecation_headers(svg_settings: Settings, monkeypatch):
    legacy_settings = Settings(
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
        legacy_media_endpoint=True,
    )
    upload_dir = legacy_settings.uploads_dir
    monkeypatch.setattr(Settings, "uploads_dir", upload_dir)

    test_file = upload_dir / "legacy_pic.png"
    test_file.write_bytes(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 20)

    app = create_app(legacy_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/media/v1/legacy_pic.png")
        assert r.status_code == 200
        assert r.headers.get("Deprecation") == "true"
        assert "Sunset" in r.headers
