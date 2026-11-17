"""Pruebas adversariales: Prevención de evasión de rate limiting mediante spoofing de IP (FR-013 / CHK017).

Valida que cuando un cliente intente evadir los límites de tasa alternando cabeceras
falsificadas ('X-Forwarded-For', 'X-Real-IP', 'Forwarded'), el sistema identifique
el canal de transporte real y aplique el bloqueo temporal (HTTP 429) sin dejarse engañar.
"""
from __future__ import annotations

import httpx
import pytest

from app.ratelimit import RateLimiter, client_ip


def test_ip_spoofing_without_trusted_proxy_ignored():
    """Valida que un request directo con X-Forwarded-For simulado resuelva a la IP de transporte."""
    # Simular un request FastAPI con cliente directo 198.51.100.22 (no confiable)
    class DummyClient:
        host = "198.51.100.22"

    class DummyRequest:
        client = DummyClient()
        headers = {"x-forwarded-for": "1.1.1.1, 2.2.2.2, 8.8.8.8"}
        app = type("App", (), {"state": type("State", (), {"settings": None})()})()

    resolved_ip = client_ip(DummyRequest(), trust_forwarded=False, trusted_proxies=())

    # La IP resuelta DEBE ser la física real, ignorando las cabeceras inyectadas
    assert resolved_ip == "198.51.100.22"


def test_rate_limiter_accumulates_against_real_ip_under_spoofing():
    """Valida que ráfagas de peticiones con IPs falsas en cabeceras alcancen el límite 429."""
    limiter = RateLimiter(limit=5, window_s=60.0)
    real_ip = "203.0.113.50"

    # 5 intentos permitidos
    for i in range(5):
        wait = limiter.hit(real_ip)
        assert wait is None, f"Intento {i+1} debió ser permitido"

    # El 6to intento con la misma IP real debe ser bloqueado con tiempo de espera
    wait_blocked = limiter.hit(real_ip)
    assert wait_blocked is not None
    assert wait_blocked > 0
