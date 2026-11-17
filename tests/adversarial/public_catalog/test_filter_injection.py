"""Pruebas adversariales: Inyecciones y valores fuera de límites en filtros públicos (FR-012).

Valida que los filtros públicos del catálogo (precios mínimos y máximos, colecciones,
tallas y cortes) apliquen validaciones de esquema estrictas rechazando valores negativos,
caracteres ilegales y estructuras no autorizadas.
"""
from __future__ import annotations

import httpx
import pytest


@pytest.mark.parametrize(
    "invalid_filter",
    [
        "min_price=-5000",
        "max_price=-1",
        "size=TOOLONGSIZE123",
        "size=../../etc",
        "collection=INVALID_UPPERCASE_AND_SPACES!",
        "fit=invalid-fit-with-hyphen!",
        "fit=../../passwd",
    ],
)
@pytest.mark.asyncio
async def test_invalid_filter_parameters_rejected(
    invalid_filter: str,
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que filtros con patrones sintácticos inválidos o negativos retornen 422 Unprocessable Entity."""
    response = await adversarial_client.get(f"/v1/products?{invalid_filter}")
    assert response.status_code == 422
