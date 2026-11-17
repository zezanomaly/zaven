"""Pruebas adversariales: Prevención de Denegación de Servicio por paginación abusiva masiva (FR-012 / CHK015).

Valida que consultas al catálogo público con tamaños de página astronómicos, negativos
o no acotados (ej. limit=999999999, limit=-1, offset=-100) sean automáticamente
acotadas por validación de esquema, impidiendo el agotamiento de memoria del motor de datos.
"""
from __future__ import annotations

import httpx
import pytest


@pytest.mark.parametrize(
    "hostile_query",
    [
        "limit=999999999",
        "limit=-1",
        "offset=-500",
        "limit=0",
        "limit=NaN",
        "limit=1e10",
    ],
)
@pytest.mark.asyncio
async def test_dos_pagination_parameters_acotados_o_rechazados(
    hostile_query: str,
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que parámetros hostiles de paginación sean rechazados con 422 o acotados con 200, NUNCA 500."""
    response = await adversarial_client.get(f"/v1/products?{hostile_query}")

    # No debe haber error 500 por desbordamiento de enteros o excepción no controlada
    assert response.status_code in (200, 422)
    if response.status_code == 200:
        data = response.json()
        assert isinstance(data, list)
        # El tamaño retornado no debe exceder el límite seguro de página
        assert len(data) <= 100
