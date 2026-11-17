"""Pruebas adversariales: Resiliencia ante patrones de búsqueda ReDoS catastróficos (FR-012 / CHK016).

Valida que términos de búsqueda complejos o con patrones de retroceso catastrófico
(Regular Expression Denial of Service - ReDoS) sean acotados en longitud (máx 80 caracteres)
y resueltos de forma expedita dentro del umbral de tiempo límite seguro (< 200 ms).
"""
from __future__ import annotations

import time
import httpx
import pytest


@pytest.mark.parametrize(
    "redos_payload",
    [
        "a" * 81,  # Supera límite de 80 caracteres
        "(a+)+$",
        "([a-zA-Z]+)*",
        "((a*)*)*",
        "a" * 70 + "!@#$%",
    ],
)
@pytest.mark.asyncio
async def test_search_query_redos_resilience(
    redos_payload: str,
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que patrones de búsqueda no causen cuelgues de CPU ni tarden más de 200 ms."""
    t0 = time.perf_counter()
    response = await adversarial_client.get(f"/v1/products?q={redos_payload}")
    duration = time.perf_counter() - t0

    if len(redos_payload) > 80:
        # Longitud excedida: debe ser rechazada de inmediato
        assert response.status_code == 422
    else:
        # Longitud válida: debe resolverse sin colgar el hilo
        assert response.status_code in (200, 422)

    # Requisito de disponibilidad: respuesta en menos de 200 ms
    assert duration < 0.200, f"Búsqueda tardó excesivamente ({duration:.3f} s), posible ReDoS."
