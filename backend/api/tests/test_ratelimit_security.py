"""Pruebas unitarias y de integración para resolución de IP confiable, anti-spoofing y rate limiting (US3 - ZAV-SEC-03)."""
from __future__ import annotations

import ipaddress
import time
from unittest.mock import MagicMock
from starlette.requests import Request
import httpx
import pytest

from app.config import Settings
from app.errors import ApiError
from app.main import create_app
from app.ratelimit import RateLimiter, client_ip, enforce


def make_request(
    client_host: str = "203.0.113.195",
    headers: dict[str, str] | None = None,
) -> Request:
    header_list = []
    if headers:
        for k, v in headers.items():
            header_list.append((k.lower().encode("latin-1"), v.encode("latin-1")))
    scope = {
        "type": "http",
        "client": (client_host, 12345),
        "headers": header_list,
    }
    return Request(scope)


# =========================================================================
# 1. Pruebas de client_ip con y sin TRUSTED_PROXIES (FR-005)
# =========================================================================

def test_client_ip_defaults_to_transport_when_proxies_not_configured():
    # Sin proxies de confianza, NUNCA se confía en cabeceras de reenvío
    req1 = make_request("198.51.100.1", {"x-forwarded-for": "1.1.1.1"})
    assert client_ip(req1, trusted_proxies=()) == "198.51.100.1"

    req2 = make_request("198.51.100.1", {"forwarded": "for=2.2.2.2"})
    assert client_ip(req2, trusted_proxies=()) == "198.51.100.1"

    req3 = make_request("198.51.100.1", {"x-real-ip": "3.3.3.3"})
    assert client_ip(req3, trusted_proxies=()) == "198.51.100.1"


def test_client_ip_trusted_proxy_single_hop():
    trusted = (ipaddress.ip_network("10.0.0.0/8"),)
    # Transport IP es 10.0.0.1 (proxy confiable)
    req = make_request("10.0.0.1", {"x-forwarded-for": "203.0.113.55"})
    assert client_ip(req, trusted_proxies=trusted) == "203.0.113.55"


def test_client_ip_trusted_proxy_chain_right_to_left():
    trusted = (
        ipaddress.ip_network("10.0.0.0/8"),
        ipaddress.ip_network("172.16.0.0/12"),
    )
    # Cadena: cliente real (198.51.100.77) -> proxy intermedio (172.16.0.5) -> LB inmediato (10.0.0.1)
    req = make_request("10.0.0.1", {"x-forwarded-for": "198.51.100.77, 172.16.0.5"})
    assert client_ip(req, trusted_proxies=trusted) == "198.51.100.77"


def test_client_ip_untrusted_transport_ignores_forwarded_headers():
    trusted = (ipaddress.ip_network("10.0.0.0/8"),)
    # Transport IP es 203.0.113.99 (no está en 10.0.0.0/8)
    req = make_request("203.0.113.99", {"x-forwarded-for": "1.2.3.4"})
    assert client_ip(req, trusted_proxies=trusted) == "203.0.113.99"


def test_client_ip_precedence_forwarded_over_xff_and_xrealip():
    trusted = (ipaddress.ip_network("10.0.0.0/8"),)
    # RFC 7239: Forwarded tiene máxima prioridad
    req = make_request(
        "10.0.0.1",
        {
            "forwarded": "for=198.51.100.10",
            "x-forwarded-for": "198.51.100.20",
            "x-real-ip": "198.51.100.30",
        },
    )
    assert client_ip(req, trusted_proxies=trusted) == "198.51.100.10"


def test_client_ip_malformed_header_falls_back_to_transport():
    trusted = (ipaddress.ip_network("10.0.0.0/8"),)
    req = make_request("10.0.0.1", {"x-forwarded-for": "not-an-ip; injection"})
    assert client_ip(req, trusted_proxies=trusted) == "10.0.0.1"


# =========================================================================
# 2. Pruebas de RateLimiter y enforce() con cabeceras 429
# =========================================================================

def test_enforce_rate_limit_emits_429_with_all_mandatory_headers():
    limiter = RateLimiter(limit=3, window_s=60.0)

    # 3 hits permitidos
    enforce(limiter, "client-1")
    enforce(limiter, "client-1")
    enforce(limiter, "client-1")

    # 4to hit debe disparar ApiError con status 429 y cabeceras completas
    with pytest.raises(ApiError) as exc_info:
        enforce(limiter, "client-1")

    err = exc_info.value
    assert err.status == 429
    assert err.code == "rate_limited"
    assert "Retry-After" in err.headers
    assert int(err.headers["Retry-After"]) >= 1
    assert err.headers.get("X-RateLimit-Limit") == "3"
    assert err.headers.get("X-RateLimit-Remaining") == "0"
    assert "X-RateLimit-Reset" in err.headers


# =========================================================================
# 3. Pruebas de Integración HTTP: Rate Limiting & Anti-Spoofing
# =========================================================================

@pytest.mark.asyncio
async def test_endpoint_rate_limiting_blocks_spoofed_ips():
    settings = Settings(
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
        trusted_proxies="",  # Proxies no configurados: NINGÚN header es de confianza
    )

    app = create_app(settings)
    app.state.db = MagicMock()

    # Reducir límite temporal para prueba rápida en login o media
    app.state.auth_login_limiter = RateLimiter(limit=5, window_s=60.0)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        # Enviar 5 peticiones con X-Forwarded-For rotativo desde el mismo cliente directo
        for i in range(5):
            r = await client.get("/auth/google/login", headers={"X-Forwarded-For": f"198.51.100.{i}"})
            assert r.status_code != 429

        # La 6ta petición DEBE bloquearse a pesar de enviar otra IP spoofed
        r6 = await client.get("/auth/google/login", headers={"X-Forwarded-For": "198.51.100.99"})
        assert r6.status_code == 429
        body = r6.json()
        assert body["error"] == "rate_limited"
        assert "retry_after" in body
        assert "Retry-After" in r6.headers
        assert r6.headers.get("X-RateLimit-Remaining") == "0"


@pytest.mark.asyncio
async def test_admin_api_rate_limiter_enforced():
    settings = Settings(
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
        trusted_proxies="",
    )
    app = create_app(settings)
    app.state.db = MagicMock()
    app.state.admin_api_limiter = RateLimiter(limit=3, window_s=60.0)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        for i in range(3):
            r = await client.get("/admin/v1/reference/categories", headers={"x-test-ratelimit": "1", "Authorization": "Bearer fake"})
            assert r.status_code != 429

        r4 = await client.get("/admin/v1/reference/categories", headers={"x-test-ratelimit": "1", "Authorization": "Bearer fake"})
        assert r4.status_code == 429
        body = r4.json()
        assert body["error"] == "rate_limited"
        assert "Retry-After" in r4.headers
        assert r4.headers.get("X-RateLimit-Remaining") == "0"


@pytest.mark.asyncio
async def test_public_api_rate_limiter_enforced():
    settings = Settings(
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
        trusted_proxies="",
    )
    app = create_app(settings)
    app.state.db = MagicMock()
    app.state.public_api_limiter = RateLimiter(limit=3, window_s=60.0)

    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        for i in range(3):
            r = await client.get("/v1/products", headers={"x-test-ratelimit": "1"})
            assert r.status_code != 429

        r4 = await client.get("/v1/products", headers={"x-test-ratelimit": "1"})
        assert r4.status_code == 429
        body = r4.json()
        assert body["error"] == "rate_limited"
        assert "Retry-After" in r4.headers
        assert r4.headers.get("X-RateLimit-Remaining") == "0"

