"""Pruebas exhaustivas de confinamiento de rutas multimedia y prevención de Path Traversal (US1 - ZAV-SEC-01 / ZAV-SEC-05)."""
from __future__ import annotations

import os
from pathlib import Path
from unittest.mock import MagicMock
import httpx
import pytest

from app.config import Settings
from app.errors import InvalidPathError, StorageKeyConflictError
from app.main import create_app
from app.media_security import (
    detect_mime_type,
    resolve_canonical_media_path,
    store_media_file_atomic,
    validate_storage_key,
)


@pytest.fixture
def media_settings(tmp_path: Path) -> Settings:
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
    )


# =========================================================================
# 1. Pruebas Unitarias de Validación de storage_key (FR-002)
# =========================================================================

def test_validate_storage_key_valid():
    assert validate_storage_key("portada.webp") == "portada.webp"
    assert validate_storage_key("coleccion_2026/drop-01/look_01.png") == "coleccion_2026/drop-01/look_01.png"
    assert validate_storage_key("a/b/c/d/e.jpg") == "a/b/c/d/e.jpg"


@pytest.mark.parametrize(
    "attack_key",
    [
        "../etc/passwd",
        "..\\..\\windows\\win.ini",
        "nested/../../secret.txt",
        "%2e%2e%2fsecret.txt",
        "%252e%252e%252f.env",  # Doble codificación
        "%25252e%25252e%25252fboot.ini",  # Triple codificación
        "/etc/shadow",
        "\\Windows\\system32",
        "C:/Windows/win.ini",
        "C:\\boot.ini",
        "D:secret.txt",
        "file:///etc/passwd",
        ".env",
        ".git/config",
        "folder/.hidden",
        "invalid|char.png",
        "space in file.webp",
        "image<script>.svg",
        "key_ending_slash/",
        "/key_starting_slash",
        "double//slash.webp",
        "a" * 256,  # Excede 255 chars
    ],
)
def test_validate_storage_key_rejects_traversal_and_malformed(attack_key: str):
    with pytest.raises(InvalidPathError):
        validate_storage_key(attack_key)


# =========================================================================
# 2. Pruebas de Confinamiento Canónico (realpath prefix-match)
# =========================================================================

def test_resolve_canonical_media_path_confined(tmp_path: Path):
    base_dir = tmp_path / "uploads"
    base_dir.mkdir(parents=True, exist_ok=True)

    resolved = resolve_canonical_media_path(base_dir, "catalog/lookbook/photo.webp")
    expected = (base_dir / "catalog" / "lookbook" / "photo.webp").resolve()
    assert resolved == expected


def test_resolve_canonical_media_path_escapes_rejected(tmp_path: Path):
    base_dir = tmp_path / "uploads"
    base_dir.mkdir(parents=True, exist_ok=True)

    with pytest.raises(InvalidPathError):
        resolve_canonical_media_path(base_dir, "../outside.txt")


# =========================================================================
# 3. Pruebas de Escritura Atómica y Detección de Colisiones (FR-001)
# =========================================================================

def test_atomic_write_and_collision_check(tmp_path: Path):
    base_dir = tmp_path / "uploads"
    base_dir.mkdir(parents=True, exist_ok=True)

    content_a = b"dummy visual content A"
    content_b = b"different visual content B"

    # 1. Escritura inicial exitosa
    path_a, hash_a, size_a = store_media_file_atomic(base_dir, "test/asset.webp", content_a)
    assert path_a.is_file()
    assert path_a.read_bytes() == content_a
    assert size_a == len(content_a)

    # 2. Idéntico contenido -> Deduplicación transparente sin excepción
    path_dup, hash_dup, size_dup = store_media_file_atomic(base_dir, "test/asset.webp", content_a)
    assert path_dup == path_a
    assert hash_dup == hash_a

    # 3. Mismo storage_key con contenido distinto -> HTTP 409 storage_key_conflict
    with pytest.raises(StorageKeyConflictError):
        store_media_file_atomic(base_dir, "test/asset.webp", content_b)


# =========================================================================
# 4. Pruebas de Integración de Endpoint HTTP GET /media/{storage_key:path}
# =========================================================================

@pytest.mark.asyncio
async def test_get_media_endpoint_blocks_path_traversal(media_settings: Settings, monkeypatch):
    upload_dir = media_settings.uploads_dir
    monkeypatch.setattr(Settings, "uploads_dir", upload_dir)

    app = create_app(media_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        # Vector 1: Letra de unidad Windows
        r1 = await client.get("/media/C:/Windows/win.ini")
        assert r1.status_code == 400
        assert r1.json()["error"] == "invalid_path"

        # Vector 2: Doble codificación de escape
        r2 = await client.get("/media/%252e%252e%252f.env")
        assert r2.status_code == 400
        assert r2.json()["error"] == "invalid_path"

        # Vector 3: Secuencia codificada ..
        r3 = await client.get("/media/%2e%2e%2fetc/passwd")
        assert r3.status_code == 400
        assert r3.json()["error"] == "invalid_path"


@pytest.mark.asyncio
async def test_get_media_endpoint_serves_legitimate_asset(media_settings: Settings, monkeypatch):
    upload_dir = media_settings.uploads_dir
    monkeypatch.setattr(Settings, "uploads_dir", upload_dir)

    # Escribir activo legítimo en disco
    valid_key = "collection_2026/legitimate.webp"
    file_path = upload_dir / "collection_2026" / "legitimate.webp"
    file_path.parent.mkdir(parents=True, exist_ok=True)
    # Magic bytes válidos de WEBP
    dummy_webp = b"RIFF\x20\x00\x00\x00WEBPVP8 \x14\x00\x00\x00" + b"\x00" * 20
    file_path.write_bytes(dummy_webp)

    app = create_app(media_settings)
    app.state.db = MagicMock()

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get(f"/media/{valid_key}")
        assert r.status_code == 200
        assert r.headers["X-Content-Type-Options"] == "nosniff"
        assert r.headers["Cross-Origin-Resource-Policy"] == "cross-origin"
        assert r.content == dummy_webp
