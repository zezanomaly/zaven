"""Pruebas adversariales: Condición de carrera en contadores atómicos de tasa bajo concurrencia (FR-013).

Valida que bajo ráfagas concurrentes masivas (50-100 corrutinas simultáneas)
la contabilización de la ventana deslizante sea estrictamente atómica y thread-safe,
permitiendo exactamente el cupo configurado y bloqueando sin excepción las excedentes.
"""
from __future__ import annotations

import asyncio
import pytest

from app.ratelimit import RateLimiter
from tests.adversarial.adversarial_fixtures import run_concurrently


@pytest.mark.asyncio
async def test_atomic_rate_limiter_concurrency():
    """Valida que un límite de 20 peticiones admita exactamente 20 y bloquee 30 en una ráfaga de 50 peticiones simultáneas."""
    limit = 20
    limiter = RateLimiter(limit=limit, window_s=60.0)
    client_key = "192.0.2.100"

    async def _worker(worker_id: int):
        await asyncio.sleep(0.001)  # Máximo entrelazamiento concurrente
        result = limiter.hit_details(client_key)
        return result.allowed

    results = await run_concurrently(_worker, concurrency=50)

    allowed_count = sum(1 for r in results if r is True)
    denied_count = sum(1 for r in results if r is False)

    # Invariante estricto de atomicidad: ni un solo intento extra permitido
    assert allowed_count == limit, f"Se permitieron {allowed_count} peticiones en lugar de {limit}"
    assert denied_count == (50 - limit), f"Se denegaron {denied_count} peticiones en lugar de {50 - limit}"
