"""Pruebas adversariales: Confusión de algoritmos JWT (FR-001).

Valida el rechazo categórico de tokens con algoritmos no permitidos:
none, HS256, HS384, HS512, RS384, RS512, ES256, ES384, ES512, PS256, PS384, PS512.
Solo se permite RS256 para tokens OIDC de Google.
"""
from __future__ import annotations

import json
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st

from app.oauth import verify_google_id_token, JWKSCache
from tests.adversarial.adversarial_fixtures import (
    PROHIBITED_JWT_ALGORITHMS,
    forge_algorithm_confusion_token,
    forge_oidc_token,
)


@pytest.mark.asyncio
async def test_rejects_algorithm_none_directly(
    valid_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Verifica que un token con alg='none' sin firma sea rechazado inmediatamente."""
    private_key, _, kid = valid_rsa_key_pair
    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-user-001",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    # Forjar token con alg="none"
    token_none = forge_oidc_token(payload, private_key, kid, alg="none")

    with pytest.raises(ValueError) as exc_info:
        await verify_google_id_token(
            id_token=token_none,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )

    assert "RS256" in str(exc_info.value) or "Algoritmo no soportado" in str(exc_info.value)


@pytest.mark.asyncio
async def test_rejects_hs256_public_key_confusion(
    valid_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Verifica el ataque clásico de confusión de clave pública:

    El atacante firma con HS256 utilizando los bytes de la clave pública RSA como clave secreta HMAC.
    El validador DEBE rechazar el token antes de intentar verificarlo con la clave RSA.
    """
    _, public_key, _ = valid_rsa_key_pair
    pub_pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-impersonating-admin",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    malicious_token = forge_algorithm_confusion_token(payload, pub_pem, algo="HS256")

    with pytest.raises(ValueError) as exc_info:
        await verify_google_id_token(
            id_token=malicious_token,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )

    assert "RS256" in str(exc_info.value) or "Algoritmo no soportado" in str(exc_info.value)


@pytest.mark.asyncio
@given(algo=st.sampled_from(PROHIBITED_JWT_ALGORITHMS))
@hyp_settings(max_examples=50, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
async def test_rejects_all_prohibited_algorithms_stochastically(
    algo: str,
    valid_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str],
    mock_google_jwks_cache: JWKSCache,
):
    """Property-based test: Itera sobre todos los algoritmos prohibidos por FR-001

    asegurando que NINGUNO de ellos sea aceptado.
    """
    private_key, _, kid = valid_rsa_key_pair
    payload = {
        "iss": "https://accounts.google.com",
        "aud": "test-client-id-adversarial.apps.googleusercontent.com",
        "sub": "attacker-user-prohibited-algo",
        "email": "admin@zaven.co",
        "email_verified": True,
        "exp": 9999999999,
    }

    token = forge_oidc_token(payload, private_key, kid, alg=algo)

    with pytest.raises(ValueError) as exc_info:
        await verify_google_id_token(
            id_token=token,
            client_id="test-client-id-adversarial.apps.googleusercontent.com",
            jwks=mock_google_jwks_cache,
        )

    assert "Algoritmo no soportado" in str(exc_info.value) or "RS256" in str(exc_info.value)
