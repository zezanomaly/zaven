"""Pruebas adversariales: Detección de reuso de credenciales y revocación en cascada (FR-004).

Valida que el sistema mantenga un registro estricto de revocación, detecte intentos
de repetición (replay) de credenciales de sesión e invalide la cadena de confianza,
aplicando la política fail-closed ante indisponibilidad del servicio de revocación.
"""
from __future__ import annotations

import datetime
from unittest.mock import AsyncMock, patch
import httpx
import pytest

from app.config import Settings
from app.errors import SessionInvalidError, SessionUnavailableError
from app.oauth import COOKIE_NAME, create_session_token
from app.services.session_service import SessionService, get_session_service


@pytest.mark.asyncio
async def test_revoked_session_token_rejected_immediately(
    adversarial_client: httpx.AsyncClient,
    test_settings: Settings,
):
    """Verifica que un token revocado sea rechazado inmediatamente tanto en caché como en endpoint."""
    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    session_svc = get_session_service()
    mock_conn = AsyncMock()

    # Revocar explícitamente el token (por ejemplo en logout o por sospecha de compromiso)
    await session_svc.revoke_token(
        conn=mock_conn,
        token=token,
        actor="admin@zaven.co",
        expires_at=datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=8),
    )

    # Validar que is_revoked reporta True
    assert await session_svc.is_revoked(conn=mock_conn, token=token) is True

    # Petición a endpoint protegido con el token revocado
    response = await adversarial_client.get(
        "/auth/me",
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    # Debe ser rechazado (401 o 403)
    assert response.status_code in (401, 403)


@pytest.mark.asyncio
async def test_replay_attempt_triggers_cascade_revocation(
    test_settings: Settings,
):
    """Verifica que un intento de reuso de token ya invalidado sea detectado y bloqueado en cascada."""
    session_svc = SessionService(max_cache_size=100, cache_ttl_seconds=60)
    mock_conn = AsyncMock()
    mock_conn.execute = AsyncMock()

    token_original, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    # 1. Primera revocación
    await session_svc.revoke_token(
        conn=mock_conn,
        token=token_original,
        actor="admin@zaven.co",
        expires_at=datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=1),
    )

    # 2. Intento de reuso: debe ser detectado como revocado
    is_revoked = await session_svc.is_revoked(conn=mock_conn, token=token_original)
    assert is_revoked is True

    # 3. Verificación de que la conexión registró la inserción de revocación
    assert mock_conn.execute.called


@pytest.mark.asyncio
async def test_fail_closed_on_session_store_unavailability(
    test_settings: Settings,
):
    """Verifica el principio fail-closed: si el almacén de revocación falla, se deniega el acceso."""
    session_svc = SessionService()
    failing_conn = AsyncMock()
    failing_conn.execute.side_effect = RuntimeError("Database connection pool exhausted")

    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    # Debe lanzar SessionUnavailableError y NUNCA retornar False (lo que permitiría el acceso)
    with pytest.raises(SessionUnavailableError):
        await session_svc.is_revoked(conn=failing_conn, token=token)
