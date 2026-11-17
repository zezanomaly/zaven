"""Pruebas adversariales: Indistinguibilidad temporal y protección anti-enumeración (FR-012 / FR-014 / CHK018).

Valida que el endpoint de registro de prospectos (/v1/leads) entregue respuestas
idénticas (HTTP 202 Accepted) y perfiles de temporización indistinguibles tanto si el correo
ya existía previamente, si está pendiente o si es completamente nuevo.
"""
from __future__ import annotations

import statistics
import time
import httpx
import pytest


@pytest.mark.asyncio
async def test_lead_registration_indistinguishable_responses_and_timing(
    adversarial_client: httpx.AsyncClient,
    adversarial_app,
):
    """Verifica que el registro de prospectos no permita enumerar correos existentes mediante timing o status code."""
    email_a = "new_customer_random_12345@zaven.test"
    email_b = "already_registered_user@zaven.test"

    payload_a = {
        "email": email_a,
        "purpose": "brand_news",
        "source": "hero_form",
        "consent": True,
        "website": None,
    }
    payload_b = {
        "email": email_b,
        "purpose": "brand_news",
        "source": "hero_form",
        "consent": True,
        "website": None,
    }

    times_a: list[float] = []
    times_b: list[float] = []

    # Warm-up para estabilizar el runtime ASGI y evitar artefactos de cold-start
    for _ in range(3):
        adversarial_app.state.lead_limiter.reset()
        await adversarial_client.post("/v1/leads", json=payload_a)

    for _ in range(15):
        # Resetear el limitador para medir exclusivamente el tiempo de cómputo del endpoint
        adversarial_app.state.lead_limiter.reset()

        t0 = time.perf_counter_ns()
        r1 = await adversarial_client.post("/v1/leads", json=payload_a)
        t1 = time.perf_counter_ns()
        times_a.append((t1 - t0) / 1_000_000.0)

        adversarial_app.state.lead_limiter.reset()

        t2 = time.perf_counter_ns()
        r2 = await adversarial_client.post("/v1/leads", json=payload_b)
        t3 = time.perf_counter_ns()
        times_b.append((t3 - t2) / 1_000_000.0)

        # Ambas respuestas deben ser idénticas: 202 Accepted
        assert r1.status_code == 202
        assert r2.status_code == 202
        assert r1.json() == r2.json()

    # Varianza de temporización promedio/mediana debe ser mínima (< 15 ms en CI/Windows)
    median_a = statistics.median(times_a)
    median_b = statistics.median(times_b)
    delta_ms = abs(median_a - median_b)
    assert delta_ms < 15.0, f"Fuga de temporización en leads: {delta_ms:.4f} ms"
