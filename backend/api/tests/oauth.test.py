"""Pruebas automatizadas para Google OAuth 2.0 (OIDC) con PKCE (RFC 7636),
sesiones HttpOnly, lista blanca y endpoints /auth/*.
"""
from __future__ import annotations

import time
from urllib.parse import parse_qs, urlparse

import pytest
import pytest_asyncio
import httpx

from app.config import Settings
from app.main import create_app
from app.mailer import ConsoleMailer
from app.oauth import (
    COOKIE_NAME,
    create_session_token,
    pkce_store,
    verify_oauth_state,
)

pytestmark = pytest.mark.asyncio(loop_scope="session")


@pytest_asyncio.fixture(scope="module", loop_scope="session")
async def oauth_app(monkeypatch_module):
    test_settings = Settings(
        env="test",
        database_url_web="postgresql://api_public:zaven_dev_public@localhost:5432/zaven_test",
        database_url_admin="postgresql://api_admin:zaven_dev_admin@localhost:5432/zaven_test",
        consent_policy_version="politica-test-v1",
        frontend_base_url="https://zaven.test",
        google_client_id="test-google-client-id",
        google_client_secret="test-google-client-secret",
        google_redirect_uri="https://zaven.test/auth/google/callback",
        admin_allowed_emails="admin@zaven.co,operador@zaven.co",
        admin_allowed_domain="zaven.co",
        oauth_state_ttl_seconds=300,
        session_secret="test_session_secret_at_least_32_characters_long",
        allow_legacy_api_key=True,
    )

    from app.db import Database

    async def _async_noop(self):
        pass

    monkeypatch_module.setattr(Database, "open", _async_noop)
    monkeypatch_module.setattr(Database, "close", _async_noop)

    application = create_app(test_settings, mailer=ConsoleMailer(test_settings))
    return application


@pytest.fixture(scope="module")
def monkeypatch_module():
    from _pytest.monkeypatch import MonkeyPatch
    mp = MonkeyPatch()
    yield mp
    mp.undo()


@pytest_asyncio.fixture(scope="function", loop_scope="session")
async def oauth_client(oauth_app):
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=oauth_app),
        base_url="https://zaven.test",
        follow_redirects=False,
    ) as c:
        yield c


# ---------------------------------------------------------------------------
# Tests para GET /auth/google/start (PKCE S256 & State HMAC)
# ---------------------------------------------------------------------------

async def test_auth_google_start_redirects_with_pkce_and_state(oauth_client, oauth_app):
    r = await oauth_client.get("/auth/google/start?next=/admin/products")
    assert r.status_code == 307
    location = r.headers.get("location")
    assert location is not None

    parsed = urlparse(location)
    assert parsed.scheme == "https"
    assert parsed.netloc == "accounts.google.com"
    assert parsed.path == "/o/oauth2/v2/auth"

    params = parse_qs(parsed.query)
    assert params["client_id"] == ["test-google-client-id"]
    assert params["redirect_uri"] == ["https://zaven.test/auth/google/callback"]
    assert params["response_type"] == ["code"]
    assert params["code_challenge_method"] == ["S256"]

    # code_challenge sin '='
    challenge = params["code_challenge"][0]
    assert "=" not in challenge

    # state firmado con HMAC
    state = params["state"][0]
    secret = oauth_app.state.settings.session_secret
    state_data = verify_oauth_state(state, secret)
    assert state_data is not None
    assert state_data["next"] == "/admin/products"

    # code_verifier guardado en memoria efímera
    nonce = state_data["nonce"]
    verifier = pkce_store.pop(nonce)
    assert verifier is not None


# ---------------------------------------------------------------------------
# Tests para GET /auth/google/callback (Manejo de errores y flujo exitoso)
# ---------------------------------------------------------------------------

async def test_callback_cancelled_by_user_redirects_with_error(oauth_client):
    r = await oauth_client.get("/auth/google/callback?error=access_denied")
    assert r.status_code == 302
    assert r.headers["location"] == "https://zaven.test/admin/login?error=auth_cancelled"


async def test_callback_invalid_state_redirects_with_error(oauth_client):
    r = await oauth_client.get("/auth/google/callback?code=fake_code&state=invalid.state")
    assert r.status_code == 302
    assert r.headers["location"] == "https://zaven.test/admin/login?error=invalid_state"


async def test_callback_missing_verifier_redirects_with_invalid_state(oauth_client, oauth_app):
    from app.oauth import create_oauth_state

    secret = oauth_app.state.settings.session_secret
    state, nonce = create_oauth_state(secret, "/admin/dashboard")
    # No se guarda el verifier en pkce_store (simula expiración o desalojo)

    r = await oauth_client.get(f"/auth/google/callback?code=test_code&state={state}")
    assert r.status_code == 302
    assert r.headers["location"] == "https://zaven.test/admin/login?error=invalid_state"


async def test_callback_unauthorized_email_redirects_forbidden(oauth_client, oauth_app, monkeypatch):
    import app.routers.admin.auth as auth_module
    from app.oauth import create_oauth_state

    secret = oauth_app.state.settings.session_secret
    state, nonce = create_oauth_state(secret, "/admin/dashboard")
    pkce_store.set(nonce, "dummy_verifier")

    async def mock_exchange(*args, **kwargs):
        return {"id_token": "dummy_id_token"}

    async def mock_verify(*args, **kwargs):
        return {
            "email": "intruder@gmail.com",
            "email_verified": True,
            "aud": "test-google-client-id",
            "iss": "https://accounts.google.com",
            "exp": time.time() + 3600,
        }

    monkeypatch.setattr(auth_module, "exchange_code_for_tokens", mock_exchange)
    monkeypatch.setattr(auth_module, "verify_google_id_token", mock_verify)

    r = await oauth_client.get(f"/auth/google/callback?code=test_code&state={state}")
    assert r.status_code == 302
    assert r.headers["location"] == "https://zaven.test/admin/login?error=forbidden_account"
    # No debe haberse emitido cookie
    assert COOKIE_NAME not in r.headers.get("set-cookie", "")


async def test_callback_authorized_email_emits_httponly_cookie(oauth_client, oauth_app, monkeypatch):
    import app.routers.admin.auth as auth_module
    from app.oauth import create_oauth_state

    secret = oauth_app.state.settings.session_secret
    state, nonce = create_oauth_state(secret, "/admin/collections")
    pkce_store.set(nonce, "dummy_verifier_valid")

    async def mock_exchange(*args, **kwargs):
        return {"id_token": "dummy_id_token_valid"}

    async def mock_verify(*args, **kwargs):
        return {
            "email": " Admin@Zaven.Co ",  # probar normalización automática .strip().lower()
            "email_verified": True,
            "aud": "test-google-client-id",
            "iss": "https://accounts.google.com",
            "exp": time.time() + 3600,
        }

    monkeypatch.setattr(auth_module, "exchange_code_for_tokens", mock_exchange)
    monkeypatch.setattr(auth_module, "verify_google_id_token", mock_verify)

    r = await oauth_client.get(f"/auth/google/callback?code=valid_code&state={state}")
    assert r.status_code == 302
    assert r.headers["location"] == "https://zaven.test/admin/collections"

    set_cookie = r.headers.get("set-cookie", "")
    assert COOKIE_NAME in set_cookie
    assert "HttpOnly" in set_cookie
    assert "Path=/" in set_cookie
    assert "Max-Age=28800" in set_cookie


# ---------------------------------------------------------------------------
# Tests para GET /auth/me (Hidratación y verificación de cookie)
# ---------------------------------------------------------------------------

async def test_auth_me_unauthorized_without_cookie(oauth_client):
    r = await oauth_client.get("/auth/me")
    assert r.status_code == 401
    body = r.json()
    assert body["error"] == "unauthorized"
    assert body["code"] == "SESSION_INVALID"


async def test_auth_me_authorized_with_valid_cookie(oauth_client, oauth_app):
    secret = oauth_app.state.settings.session_secret
    token, exp = create_session_token("operador@zaven.co", secret)

    oauth_client.cookies.set(COOKIE_NAME, token)
    try:
        r = await oauth_client.get("/auth/me")
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == "operador@zaven.co"
        assert data["actor"] == "google:operador@zaven.co"
        assert data["authenticated"] is True
        assert data["role"] == "admin"
        assert data["expires_at"] == exp
    finally:
        oauth_client.cookies.delete(COOKIE_NAME)


# ---------------------------------------------------------------------------
# Tests para POST /auth/logout (Cierre de sesión e invalidación de cookie)
# ---------------------------------------------------------------------------

async def test_auth_logout_clears_cookie(oauth_client):
    oauth_client.cookies.set(COOKIE_NAME, "active_session_token")
    r = await oauth_client.post("/auth/logout")
    assert r.status_code == 200
    assert r.json() == {"status": "logged_out"}

    set_cookie = r.headers.get("set-cookie", "")
    assert COOKIE_NAME in set_cookie
    assert "Max-Age=0" in set_cookie
