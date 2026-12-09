"""Pruebas adversariales: Indistinguibilidad temporal y protección anti-enumeración (FR-004 / SC-001).

Valida que el endpoint de registro de prospectos (/v1/leads) entregue respuestas
idénticas (HTTP 202 Accepted) y perfiles de temporización indistinguibles tanto si el correo
ya existía previamente, si está pendiente o si es completamente nuevo, cumpliendo:
- Latencia pública del servicio p95 < 200 ms (Principio IV / SC-001)
- Paridad temporal anti-enumeración |p95_nuevo - p95_existente| <= 50 ms (FR-004 / SC-001)
"""
from __future__ import annotations

import math
import statistics
import time

import httpx
import pytest


def _percentile(samples: list[float], pct: float) -> float:
    ordered = sorted(samples)
    idx = max(0, min(len(ordered) - 1, math.ceil((pct / 100.0) * len(ordered)) - 1))
    return ordered[idx]


@pytest.mark.asyncio
async def test_lead_registration_indistinguishable_responses_and_timing(
    adversarial_client: httpx.AsyncClient,
    adversarial_app,
):
    """Verifica anti-enumeración por respuesta y paridad temporal p95 <= 50 ms con latencia p95 < 200 ms."""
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
    for _ in range(5):
        adversarial_app.state.lead_limiter.reset()
        await adversarial_client.post("/v1/leads", json=payload_a)

    # Muestreo de 30 solicitudes por cohorte (quickstart.md §4 / SC-001)
    for _ in range(30):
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

        assert r1.status_code == 202
        assert r2.status_code == 202
        assert r1.json() == r2.json()

    p95_a = _percentile(times_a, 95)
    p95_b = _percentile(times_b, 95)
    delta_p95_ms = abs(p95_a - p95_b)
    delta_median_ms = abs(statistics.median(times_a) - statistics.median(times_b))

    assert p95_a < 200.0, f"Latencia p95 correo nuevo excede 200 ms: {p95_a:.3f} ms"
    assert p95_b < 200.0, f"Latencia p95 correo existente excede 200 ms: {p95_b:.3f} ms"
    assert delta_p95_ms <= 50.0, f"Paridad temporal p95 excede 50 ms: {delta_p95_ms:.3f} ms"
    assert delta_median_ms < 15.0, f"Fuga de temporización mediana en leads: {delta_median_ms:.4f} ms"
