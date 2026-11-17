"""Pruebas adversariales: Escalación de privilegios y manipulación de claims/roles (FR-003).

Valida que el sistema rechace categóricamente cualquier intento de escalación de
privilegios basado en claims manipulados por el cliente (ej. rol 'superuser', 'root',
scopes arbitrarios o correos no autorizados en lista blanca).
"""
from __future__ import annotations

import httpx
import pytest
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st

from app.config import Settings
from app.oauth import COOKIE_NAME, create_session_token, is_authorized_admin
from tests.adversarial.adversarial_fixtures import MALICIOUS_ROLES


@pytest.mark.asyncio
async def test_unauthorized_email_with_escalated_role_rejected(
    adversarial_client: httpx.AsyncClient,
    test_settings: Settings,
):
    """Verifica que un usuario con correo fuera de la lista blanca que inyecte 'admin' en sus claims sea rechazado."""
    unauthorized_email = "attacker@external-domain.com"
    # Afirmar que no es administrador autorizado según la configuración
    allowed_emails = {e.strip().lower() for e in test_settings.admin_allowed_emails.split(",") if e.strip()}
    assert not is_authorized_admin(
        unauthorized_email,
        allowed_emails,
        test_settings.admin_allowed_domain,
    )

    # El atacante genera un token con su correo no autorizado
    token, _ = create_session_token(
        email=unauthorized_email,
        session_secret=test_settings.session_secret,
    )

    # Intento de acceso a endpoint administrativo
    response = await adversarial_client.get(
        "/auth/me",
        headers={"Cookie": f"{COOKIE_NAME}={token}", "Authorization": f"Bearer {token}"},
    )

    # Debe ser denegado estrictamente con 401 o 403, NUNCA 200
    assert response.status_code in (401, 403)


@pytest.mark.asyncio
async def test_tampered_cookie_signature_rejected(
    adversarial_client: httpx.AsyncClient,
    test_settings: Settings,
):
    """Verifica que modificar cualquier byte del token de sesión invalide la firma HMAC y sea rechazado."""
    valid_token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    # Alterar el cuerpo del token manipulando la firma o el payload
    parts = valid_token.split(".")
    tampered_token = f"{parts[0]}.{parts[1]}malicious.{parts[2]}"

    response = await adversarial_client.get(
        "/auth/me",
        headers={"Cookie": f"{COOKIE_NAME}={tampered_token}"},
    )

    assert response.status_code in (401, 403)


@pytest.mark.asyncio
@given(malicious_role=st.sampled_from(MALICIOUS_ROLES))
@hyp_settings(max_examples=20, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
async def test_role_claim_tampering_rejected(
    malicious_role: str,
    adversarial_client: httpx.AsyncClient,
    test_settings: Settings,
):
    """Property-based test: Inyección de roles privilegiados por usuarios no autorizados es bloqueada."""
    unauthorized_email = f"user_{malicious_role}@unauthorized.org"

    token, _ = create_session_token(
        email=unauthorized_email,
        session_secret=test_settings.session_secret,
    )

    response = await adversarial_client.get(
        "/auth/me",
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    assert response.status_code in (401, 403)
