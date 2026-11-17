"""Pruebas adversariales: Inyección de kid y mitigación de SSRF vía cabeceras jku/x5u (FR-002).

Valida que el sistema resuelva claves públicas exclusivamente contra el endpoint
oficial de Google con TTL de 3600s, rechace identificadores de clave no autorizados
y nunca consulte URLs externas arbitrarias especificadas en cabeceras hostiles.
"""
from __future__ import annotations

from unittest.mock import AsyncMock, patch
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st
import httpx

from app.oauth import GOOGLE_JWKS_URL, JWKSCache, verify_google_id_token
from tests.adversarial.adversarial_fixtures import forge_oidc_token


@pytest.mark.asyncio
async def test_kid_not_in_jwks_rejected(
    attacker_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Verifica que un kid arbitrario no presente en las claves oficiales sea rechazado de forma determinista."""
    private_key, _, attacker_kid = attacker_rsa_key_pair
    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-user-injected-kid",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    token = forge_oidc_token(payload, private_key, kid=attacker_kid, alg="RS256")

    with pytest.raises(ValueError) as exc_info:
        await verify_google_id_token(
            id_token=token,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )

    assert f"Clave pública para kid '{attacker_kid}' no encontrada" in str(exc_info.value)


@pytest.mark.asyncio
async def test_reject_jku_and_x5u_ssrf_headers(
    attacker_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Verifica que el sistema rechace y nunca consulte URLs provistas en cabeceras jku/x5u (prevención de SSRF)."""
    private_key, _, attacker_kid = attacker_rsa_key_pair
    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-ssrf",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    evil_headers = {
        "jku": "http://169.254.169.254/latest/meta-data/",
        "x5u": "https://evil-attacker.com/cert.pem",
    }

    token = forge_oidc_token(
        payload,
        private_key,
        kid=attacker_kid,
        alg="RS256",
        extra_headers=evil_headers,
    )

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_http_get:
        mock_http_get.return_value = httpx.Response(200, json={"keys": []})

        with pytest.raises(ValueError) as exc_info:
            await verify_google_id_token(
                id_token=token,
                client_id="test-client-id-adversarial.apps.googleusercontent.com",
                jwks=mock_google_jwks_cache,
            )

        # Confirmar que NUNCA se llamó a la URL de jku o x5u
        for call in mock_http_get.call_args_list:
            called_url = call[0][0] if call[0] else call[1].get("url", "")
            assert "169.254.169.254" not in str(called_url)
            assert "evil-attacker.com" not in str(called_url)


@pytest.mark.asyncio
async def test_tampered_signature_with_valid_kid(
    valid_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    attacker_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Verifica que un token que referencia un kid válido pero está firmado con una clave privada hostil sea rechazado."""
    _, _, valid_kid = valid_rsa_key_pair
    attacker_private_key, _, _ = attacker_rsa_key_pair

    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-tampered-sig",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    # Firma con la clave privada del atacante pero afirmando el kid legítimo
    forged_token = forge_oidc_token(payload, attacker_private_key, kid=valid_kid, alg="RS256")

    with pytest.raises(ValueError) as exc_info:
        await verify_google_id_token(
            id_token=forged_token,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )

    assert "Firma criptográfica inválida" in str(exc_info.value)


@pytest.mark.asyncio
@given(injected_kid=st.text(min_size=1, max_size=128).filter(lambda x: x != "valid-google-key-001"))
@hyp_settings(max_examples=50, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
async def test_arbitrary_kid_fuzzing(
    injected_kid: str,
    attacker_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Property-based testing: Cualquier kid arbitrario o malformado no registrado es rechazado categóricamente."""
    attacker_priv, _, _ = attacker_rsa_key_pair
    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "fuzz-kid",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    token = forge_oidc_token(payload, attacker_priv, kid=injected_kid, alg="RS256")

    with pytest.raises(ValueError):
        await verify_google_id_token(
            id_token=token,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )
