"""Fixtures globales y configuración de Hypothesis para la suite adversarial de ZAVEN."""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path
from typing import Any, AsyncGenerator, Generator
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
import pytest_asyncio
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from hypothesis import HealthCheck, settings

# Inclusión de REPO_ROOT y backend/api en sys.path para resolución de módulos
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

BACKEND_API_PATH = REPO_ROOT / "backend" / "api"
if str(BACKEND_API_PATH) not in sys.path:
    sys.path.insert(0, str(BACKEND_API_PATH))

from app.config import Settings
from app.db import Database
from app.main import create_app
from app.oauth import JWKSCache, b64url_encode

# ---------------------------------------------------------------------------
# Perfiles de Hypothesis (T005)
# ---------------------------------------------------------------------------
settings.register_profile(
    "adversarial-ci",
    max_examples=10000,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.function_scoped_fixture],
)

settings.register_profile(
    "adversarial-dev",
    max_examples=100,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.function_scoped_fixture],
)

# Cargar perfil según entorno (por defecto adversarial-ci)
ACTIVE_PROFILE = os.getenv("HYPOTHESIS_PROFILE", "adversarial-ci")
settings.load_profile(ACTIVE_PROFILE)


# ---------------------------------------------------------------------------
# Criptografía: Claves RSA de prueba para OIDC / Google JWKS y Ataques
# ---------------------------------------------------------------------------
@pytest.fixture(scope="session")
def valid_rsa_key_pair() -> tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str]:
    """Genera un par de claves RSA legítimas para simular el proveedor de identidad (Google)."""
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    kid = "valid-google-key-001"
    return private_key, public_key, kid


@pytest.fixture(scope="session")
def attacker_rsa_key_pair() -> tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str]:
    """Genera un par de claves RSA maliciosas controladas por el atacante."""
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    kid = "attacker-unauthorized-key-666"
    return private_key, public_key, kid


@pytest.fixture(scope="session")
def valid_jwk(valid_rsa_key_pair: tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey, str]) -> dict[str, Any]:
    """Convierte la clave pública válida en formato JWK oficial."""
    _, public_key, kid = valid_rsa_key_pair
    public_numbers = public_key.public_numbers()
    n_bytes = public_numbers.n.to_bytes((public_numbers.n.bit_length() + 7) // 8, byteorder="big")
    e_bytes = public_numbers.e.to_bytes((public_numbers.e.bit_length() + 7) // 8, byteorder="big")
    return {
        "kty": "RSA",
        "alg": "RS256",
        "use": "sig",
        "kid": kid,
        "n": b64url_encode(n_bytes),
        "e": b64url_encode(e_bytes),
    }


@pytest.fixture(scope="session")
def mock_google_jwks_cache(valid_jwk: dict[str, Any]) -> JWKSCache:
    """Caché de JWKS simulado que contiene exclusivamente la clave pública autorizada."""
    cache = JWKSCache(ttl_seconds=3600)
    cache._keys = {valid_jwk["kid"]: valid_jwk}
    cache._expires_at = 9999999999.0
    return cache


# ---------------------------------------------------------------------------
# Configuración y Aplicación FastAPI para Pruebas Hostiles
# ---------------------------------------------------------------------------
@pytest.fixture
def test_settings() -> Settings:
    """Configuración de seguridad y endpoints para la suite adversarial."""
    return Settings(
        env="test",
        database_url_web="postgresql://api_public:secret@localhost:5432/zaven_test",
        database_url_admin="postgresql://api_admin:secret@localhost:5432/zaven_test",
        pool_min_size=1,
        pool_max_web=5,
        pool_max_admin=2,
        pool_open_timeout_s=1.0,
        pool_open_retries=2,
        pool_acquire_timeout_s=1.0,
        statement_timeout_ms=5000,
        idle_in_tx_timeout_ms=10000,
        consent_policy_version="v1.0",
        confirmation_ttl_hours=48,
        max_media_size_mb=10,
        google_client_id="test-client-id-adversarial.apps.googleusercontent.com",
        google_client_secret="test-client-secret-adversarial",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co,security@zaven.co",
        admin_allowed_domain="zaven.co",
        oauth_state_ttl_seconds=300,
        session_secret="super-secret-session-key-must-be-very-long-and-secure-32bytes",
        allow_legacy_api_key=False,
    )


@pytest_asyncio.fixture
async def adversarial_app(test_settings: Settings, monkeypatch: pytest.MonkeyPatch):
    """Instancia de la aplicación FastAPI aislada de conexiones a base de datos externas si no están activas."""
    import contextlib

    async def _noop_open(self):
        pass

    async def _noop_close(self):
        pass

    monkeypatch.setattr(Database, "open", _noop_open)
    monkeypatch.setattr(Database, "close", _noop_close)

    app = create_app(test_settings)

    mock_db = MagicMock(spec=Database)
    mock_conn = AsyncMock()
    mock_cursor = AsyncMock()
    mock_cursor.fetchone.return_value = None
    mock_cursor.fetchall.return_value = []
    mock_conn.execute.return_value = mock_cursor

    @contextlib.asynccontextmanager
    async def _mock_admin(actor: str):
        yield mock_conn

    @contextlib.asynccontextmanager
    async def _mock_web(read_only: bool = True):
        yield mock_conn

    mock_db.admin = _mock_admin
    mock_db.web = _mock_web
    mock_db.ping = AsyncMock(return_value=True)

    app.state.db = mock_db
    return app


@pytest_asyncio.fixture
async def adversarial_client(adversarial_app) -> AsyncGenerator[httpx.AsyncClient, None]:
    """Cliente HTTP asíncrono para ejecutar peticiones contra la aplicación bajo ataque."""
    transport = httpx.ASGITransport(app=adversarial_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client
