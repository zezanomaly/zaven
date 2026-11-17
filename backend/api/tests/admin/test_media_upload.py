"""Pruebas unitarias y de integración para la carga y gestión de imágenes con Cloudinary (US1, US3)."""
from __future__ import annotations

import hashlib
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest

from app.config import Settings
from app.main import create_app
from app.schemas_admin import MediaUploadOut
from app.security import Actor, require_admin
from app.services.cloudinary_service import MediaAssetDeleteResult, MediaAssetRead


@pytest.fixture
def test_settings() -> Settings:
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
        cloudinary_cloud_name="test_cloud",
        cloudinary_api_key="test_key",
        cloudinary_api_secret="test_secret",
    )


@pytest.fixture
def mock_admin_actor() -> Actor:
    return Actor(name="admin@zaven.co", source="google")


@pytest.fixture
def mock_cloudinary():
    with patch("app.routers.admin.catalog.CloudinaryService") as mock_cls:
        service_instance = MagicMock()
        service_instance.upload.return_value = MediaAssetRead(
            public_url="https://res.cloudinary.com/test_cloud/image/upload/v1/zaven/test_asset.webp",
            storage_key="zaven/test_asset",
            width=1200,
            height=1500,
            bytes=2048,
            format="webp",
        )
        service_instance.delete.return_value = MediaAssetDeleteResult(result="ok")
        mock_cls.return_value = service_instance
        yield service_instance


@pytest.mark.asyncio
async def test_upload_valid_image_success(test_settings: Settings, mock_admin_actor: Actor, mock_cloudinary: MagicMock):
    """T007 [US1]: Carga exitosa de imagen válida retornando HTTP 201 y esquema MediaUploadOut."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    fake_file_content = b"fake-webp-image-binary-data"
    expected_hash = hashlib.sha256(fake_file_content).hexdigest()

    mock_db = MagicMock()
    mock_conn = AsyncMock()

    # Primera consulta: deduplicación no encuentra existente
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        None,  # No existe por hash en deduplicación
        {      # Fila insertada retornada por RETURNING *
            "id": 101,
            "storage_key": "zaven/test_asset",
            "mime_type": "image/webp",
            "width_px": 1200,
            "height_px": 1500,
            "byte_size": len(fake_file_content),
            "checksum_sha256": expected_hash,
            "alt_text": "Camiseta oversize negra frente",
            "is_decorative": False,
            "created_at": "2026-10-28T22:30:00Z",
        }
    ])
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("tee.webp", fake_file_content, "image/webp")},
            data={"alt_text": "Camiseta oversize negra frente", "is_decorative": "false"},
        )

    assert resp.status_code == 201
    data = resp.json()
    assert data["id"] == 101
    assert data["storage_key"] == "zaven/test_asset"
    assert data["public_url"].startswith("https://res.cloudinary.com/")
    assert data["mime_type"] == "image/webp"
    assert data["checksum_sha256"] == expected_hash
    mock_cloudinary.upload.assert_called_once()


@pytest.mark.asyncio
async def test_upload_invalid_mime_returns_422(test_settings: Settings, mock_admin_actor: Actor):
    """T007 [US1]: Rechazo con HTTP 422 invalid_mime ante archivos no autorizados."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("doc.pdf", b"%PDF-1.4...", "application/pdf")},
            data={"alt_text": "Documento", "is_decorative": "false"},
        )

    assert resp.status_code == 422
    err = resp.json()["error"]
    assert err["code"] == "invalid_mime"


@pytest.mark.asyncio
async def test_upload_file_too_large_returns_413(test_settings: Settings, mock_admin_actor: Actor):
    """T007 [US1]: Rechazo con HTTP 413 file_too_large ante archivos mayores a 10,485,760 bytes."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    app.state.db = mock_db

    # Archivo mayor al límite exacto de 10 MB (10,485,760 bytes)
    oversized_data = b"x" * (10485760 + 1)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("giant.png", oversized_data, "image/png")},
            data={"alt_text": "Imagen gigante", "is_decorative": "false"},
        )

    assert resp.status_code == 413
    err = resp.json()["error"]
    assert err["code"] == "file_too_large"


@pytest.mark.asyncio
async def test_upload_deduplication_reuses_existing(test_settings: Settings, mock_admin_actor: Actor, mock_cloudinary: MagicMock):
    """T007 [US1]: Deduplicación transparente: si el SHA-256 ya existe en zaven.media_assets, retorna el registro existente sin llamar a Cloudinary."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    duplicate_content = b"identical-image-content"
    content_hash = hashlib.sha256(duplicate_content).hexdigest()

    mock_db = MagicMock()
    mock_conn = AsyncMock()

    # Deduplicación encuentra registro existente
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 42,
        "storage_key": "zaven/existing_asset",
        "mime_type": "image/jpeg",
        "width_px": 800,
        "height_px": 1000,
        "byte_size": len(duplicate_content),
        "checksum_sha256": content_hash,
        "alt_text": "Imagen previamente subida",
        "is_decorative": False,
        "created_at": "2026-10-20T10:00:00Z",
    })
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("photo.jpg", duplicate_content, "image/jpeg")},
            data={"alt_text": "Imagen duplicada", "is_decorative": "false"},
        )

    assert resp.status_code == 201
    data = resp.json()
    assert data["id"] == 42
    assert data["storage_key"] == "zaven/existing_asset"
    assert data["checksum_sha256"] == content_hash
    # Cloudinary no debió ser llamado porque se reutilizó el registro existente
    mock_cloudinary.upload.assert_not_called()


@pytest.mark.asyncio
async def test_upload_missing_alt_text_returns_422(test_settings: Settings, mock_admin_actor: Actor):
    """T017 [US3]: Rechazo con HTTP 422 missing_alt_text si no es decorativa y alt_text está vacío."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("pic.webp", b"valid-webp-bytes", "image/webp")},
            data={"alt_text": "   ", "is_decorative": "false"},
        )

    assert resp.status_code == 422
    err = resp.json()["error"]
    assert err["code"] == "missing_alt_text"


@pytest.mark.asyncio
async def test_upload_decorative_image_without_alt_text_success(test_settings: Settings, mock_admin_actor: Actor, mock_cloudinary: MagicMock):
    """T017 [US3]: Aceptación exitosa sin alt_text cuando is_decorative=True."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    mock_conn = AsyncMock()

    content = b"decorative-background-bytes"
    content_hash = hashlib.sha256(content).hexdigest()

    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        None,
        {
            "id": 102,
            "storage_key": "zaven/decorative_bg",
            "mime_type": "image/webp",
            "width_px": 1920,
            "height_px": 1080,
            "byte_size": len(content),
            "checksum_sha256": content_hash,
            "alt_text": None,
            "is_decorative": True,
            "created_at": "2026-10-28T22:35:00Z",
        }
    ])
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/admin/v1/media/upload",
            files={"file": ("bg.webp", content, "image/webp")},
            data={"alt_text": "", "is_decorative": "true"},
        )

    assert resp.status_code == 201
    data = resp.json()
    assert data["id"] == 102
    assert data["is_decorative"] is True
    assert data["alt_text"] is None


@pytest.mark.asyncio
async def test_delete_media_asset_in_use_by_published_product_fails(test_settings: Settings, mock_admin_actor: Actor):
    """T010 [US1]: Impedir eliminación si el activo pertenece a una prenda publicada (409 Conflict)."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    # Simula que está en uso por prenda publicada
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"ok": 1})
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.delete("/admin/v1/media-assets/101")

    assert resp.status_code == 409
    err = resp.json()["error"]
    assert err["code"] == "asset_in_use"


@pytest.mark.asyncio
async def test_delete_media_asset_success(test_settings: Settings, mock_admin_actor: Actor, mock_cloudinary: MagicMock):
    """T010 [US1]: Purga exitosa en Cloudinary y base de datos cuando no está en prenda publicada (204 No Content)."""
    app = create_app(test_settings)
    app.dependency_overrides[require_admin] = lambda: mock_admin_actor

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    # 1. No en uso por publicada
    # 2. Retorna asset existente
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        None,
        {"id": 101, "storage_key": "zaven/test_asset"}
    ])
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.delete("/admin/v1/media-assets/101")

    assert resp.status_code == 204
    mock_cloudinary.delete.assert_called_once_with("zaven/test_asset")


def test_cloudinary_secrets_resolution_and_prod_fail_fast(tmp_path, monkeypatch):
    """Valida que _resolve_secrets cargue CLOUDINARY_* / secreto y falle rápido en prod si faltan."""
    secret_file = tmp_path / "cloudinary_api_secret"
    secret_file.write_text("secret_from_docker_file", encoding="utf-8")

    monkeypatch.setenv("ZAVEN_SECRETS_DIR", str(tmp_path))
    monkeypatch.setenv("CLOUDINARY_CLOUD_NAME", "env_cloud_name")
    monkeypatch.setenv("CLOUDINARY_API_KEY", "env_api_key")
    monkeypatch.delenv("CLOUDINARY_API_SECRET", raising=False)
    monkeypatch.delenv("ZAVEN_CLOUDINARY_API_SECRET", raising=False)

    s = Settings(
        env="prod",
        allow_legacy_api_key=False,
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        consent_policy_version="v1.0",
        google_client_id="gid",
        google_client_secret="gsecret",
        session_secret="a" * 32,
        admin_allowed_emails="admin@zaven.co",
        mail_backend="smtp",
        smtp_host="smtp.zaven.co",
    )
    assert s.cloudinary_cloud_name == "env_cloud_name"
    assert s.cloudinary_api_key == "env_api_key"
    assert s.cloudinary_api_secret == "secret_from_docker_file"

    # Si falta alguna credencial en prod, debe fallar rápido (fail-fast)
    monkeypatch.delenv("CLOUDINARY_CLOUD_NAME", raising=False)
    monkeypatch.delenv("ZAVEN_CLOUDINARY_CLOUD_NAME", raising=False)
    with pytest.raises(ValueError, match="CLOUDINARY_CLOUD_NAME"):
        Settings(
            _env_file=None,
            env="prod",
            allow_legacy_api_key=False,
            database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
            database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
            consent_policy_version="v1.0",
            google_client_id="gid",
            google_client_secret="gsecret",
            session_secret="a" * 32,
            admin_allowed_emails="admin@zaven.co",
            mail_backend="smtp",
            smtp_host="smtp.zaven.co",
        )


def test_is_cloudinary_configured_flag():
    s_default = Settings(
        _env_file=None,
        env="dev",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        consent_policy_version="v1.0",
        cloudinary_cloud_name="zaven_cloudinary",
    )
    assert s_default.is_cloudinary_configured is False

    s_real = Settings(
        _env_file=None,
        env="prod",
        allow_legacy_api_key=False,
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven",
        consent_policy_version="v1.0",
        google_client_id="gid",
        google_client_secret="gsecret",
        session_secret="a" * 32,
        admin_allowed_emails="admin@zaven.co",
        mail_backend="smtp",
        smtp_host="smtp.zaven.co",
        cloudinary_cloud_name="mi_cloud_real",
        cloudinary_api_key="12345",
        cloudinary_api_secret="secret123",
    )
    assert s_real.is_cloudinary_configured is True
    assert s_real.api_media_base_url == "http://localhost:8000"

