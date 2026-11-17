"""Pruebas de integración para invalidación y revocación de sesiones administrativas (US4 - ZAV-SEC-04)."""
from __future__ import annotations

import datetime
import hashlib
from unittest.mock import AsyncMock, MagicMock, patch
import httpx
import pytest

from app.config import Settings
from app.errors import ApiError, SessionInvalidError
from app.main import create_app
from app.oauth import COOKIE_NAME, create_session_token
from app.security import Actor, authenticate, require_admin
from app.services.session_service import SessionService, get_session_service


@pytest.fixture
def auth_settings() -> Settings:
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
        session_secret="super_secret_test_session_signing_key_32bytes",
        admin_allowed_emails="admin@zaven.co",
    )


# =========================================================================
# 1. Pruebas Unitarias de SessionService (PostgreSQL + LRU Cache)
# =========================================================================

@pytest.mark.asyncio
async def test_session_service_revoke_and_check():
    svc = SessionService(max_cache_size=100)
    mock_conn = AsyncMock()

    token = "test.jwt.token.value"
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    expires_at = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=8)

    # 1. Registrar revocación
    await svc.revoke_token(mock_conn, token, "google:admin@zaven.co", expires_at)
    mock_conn.execute.assert_called_once()

    # 2. Verificar que la caché LRU lo detecta de inmediato O(1) sin consultar DB
    is_rev = await svc.is_revoked(None, token)
    assert is_rev is True

    # 3. Token no revocado retorna False
    mock_conn_query = AsyncMock()
    mock_conn_query.execute.return_value.fetchone = AsyncMock(return_value=None)
    is_rev_other = await svc.is_revoked(mock_conn_query, "other.jwt.token")
    assert is_rev_other is False


@pytest.mark.asyncio
async def test_session_service_fail_closed_on_db_error():
    svc = SessionService(max_cache_size=100)
    mock_conn = AsyncMock()
    # Simular fallo de base de datos / timeout
    mock_conn.execute.side_effect = Exception("DB Connection Timeout")

    with pytest.raises(ApiError) as exc_info:
        await svc.is_revoked(mock_conn, "unseen.jwt.token")

    err = exc_info.value
    assert err.status == 401
    assert err.code == "session_unavailable"


# =========================================================================
# 2. Pruebas de Integración POST /auth/logout y Replay Attempt
# =========================================================================

@pytest.mark.asyncio
async def test_logout_revokes_token_and_blocks_reuse(auth_settings: Settings, caplog):
    app = create_app(auth_settings)
    secret = auth_settings.session_secret
    token, exp = create_session_token("admin@zaven.co", secret)

    mock_db = MagicMock()
    mock_conn = AsyncMock()
    mock_db.admin.return_value.__aenter__.return_value = mock_conn
    mock_db.admin.return_value.__aexit__.return_value = None
    app.state.db = mock_db

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        client.cookies.set(COOKIE_NAME, token)

        # 1. Cierre de sesión exitoso
        r_logout = await client.post("/auth/logout")
        assert r_logout.status_code == 200
        assert r_logout.json() == {"status": "logged_out"}

        # Verificar que la cookie fue eliminada
        set_cookie = r_logout.headers.get("set-cookie", "")
        assert "Max-Age=0" in set_cookie or f"{COOKIE_NAME}=" in set_cookie

        # 2. Intento de reutilización con el token revocado (Replay Attack)
        r_me = await client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert r_me.status_code == 401
        data = r_me.json()
        assert data["error"] == "unauthorized"
        assert data["code"] == "SESSION_INVALID"
        assert r_me.headers.get("WWW-Authenticate") == 'Bearer error="invalid_token", error_description="Session invalid"'

        # 3. Certificar emisión de evento estructurado de auditoría (FR-010)
        assert any("session_replay_attempt" in record.message for record in caplog.records)
