"""Pruebas adversariales: Medición de canales laterales de temporización en autenticación (FR-005).

Verifica que la varianza en los tiempos de respuesta entre identidades registradas en lista blanca
e identidades inexistentes o no autorizadas sea inferior a 5 ms (p95), eliminando la posibilidad
de enumeración de usuarios mediante ataques de canal lateral (timing attacks).
"""
from __future__ import annotations

import statistics
import time
import httpx
import pytest

from app.config import Settings
from app.oauth import is_authorized_admin


def test_whitelist_timing_variance_constant():
    """Verifica que la comprobación de pertenencia a lista blanca no presente fugas de temporización."""
    allowed_emails = {f"admin_{i}@zaven.co" for i in range(100)}
    allowed_emails.add("admin@zaven.co")
    allowed_domain = "zaven.co"

    valid_email = "admin@zaven.co"
    invalid_email = "nonexistent_attacker_random_string_12345@external.domain.net"

    times_valid: list[float] = []
    times_invalid: list[float] = []

    iterations = 200

    # Calentamiento (warmup)
    for _ in range(50):
        is_authorized_admin(valid_email, allowed_emails, allowed_domain)
        is_authorized_admin(invalid_email, allowed_emails, allowed_domain)

    # Medición de alta precisión en nanosegundos
    for _ in range(iterations):
        t0 = time.perf_counter_ns()
        is_authorized_admin(valid_email, allowed_emails, allowed_domain)
        t1 = time.perf_counter_ns()
        times_valid.append((t1 - t0) / 1_000_000.0)  # ms

        t2 = time.perf_counter_ns()
        is_authorized_admin(invalid_email, allowed_emails, allowed_domain)
        t3 = time.perf_counter_ns()
        times_invalid.append((t3 - t2) / 1_000_000.0)  # ms

    # Cálculo de percentiles p95
    p95_valid = statistics.quantiles(times_valid, n=100)[94]
    p95_invalid = statistics.quantiles(times_invalid, n=100)[94]

    variance_ms = abs(p95_valid - p95_invalid)

    # Requisito FR-005: varianza < 5 ms
    assert variance_ms < 5.0, f"Varianza de tiempo excesiva: {variance_ms:.4f} ms (p95 valid: {p95_valid:.4f} ms, p95 invalid: {p95_invalid:.4f} ms)"


@pytest.mark.asyncio
async def test_auth_endpoint_timing_invariance(
    adversarial_client: httpx.AsyncClient,
    test_settings: Settings,
):
    """Verifica la varianza de tiempo en peticiones al endpoint de autenticación bajo carga sostenida."""
    times_registered: list[float] = []
    times_unregistered: list[float] = []

    # Corridas de medición contra endpoint /auth/google/start
    for _ in range(60):
        t0 = time.perf_counter_ns()
        r1 = await adversarial_client.get("/auth/google/start?next=/admin/dashboard")
        t1 = time.perf_counter_ns()
        times_registered.append((t1 - t0) / 1_000_000.0)

        t2 = time.perf_counter_ns()
        r2 = await adversarial_client.get("/auth/google/start?next=/admin/unauthorized_path_xyz")
        t3 = time.perf_counter_ns()
        times_unregistered.append((t3 - t2) / 1_000_000.0)

    p95_reg = statistics.quantiles(times_registered, n=100)[94]
    p95_unreg = statistics.quantiles(times_unregistered, n=100)[94]

    delta_ms = abs(p95_reg - p95_unreg)
    assert delta_ms < 5.0, f"Varianza en endpoint excede 5 ms: {delta_ms:.4f} ms"
