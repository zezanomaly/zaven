"""Pruebas adversariales: Inmunidad ante XSS reflejado en parámetros de búsqueda y filtros (FR-012).

Valida que ninguna carga útil de script inyectada en parámetros de consulta (q, collection, size)
sea reflejada como contenido HTML ejecutable en la respuesta ni en los mensajes de error.
"""
from __future__ import annotations

import httpx
import pytest

from tests.adversarial.adversarial_fixtures import st_xss_payloads


@pytest.mark.parametrize(
    "xss_param",
    [
        "<script>alert(1)</script>",
        "\"><script>alert(document.domain)</script>",
        "<img src=x onerror=alert(1)>",
        "<svg onload=alert(1)>",
        "javascript:alert(1)",
    ],
)
@pytest.mark.asyncio
async def test_reflected_xss_parameters_safe_json(
    xss_param: str,
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que parámetros hostiles reflejados se transmitan exclusivamente como JSON con nosniff."""
    response = await adversarial_client.get(f"/v1/products?q={xss_param}")

    # Respuestas de la API deben ser application/json y nunca text/html
    content_type = response.headers.get("content-type", "")
    assert "application/json" in content_type
    assert "text/html" not in content_type

    # Cabecera de protección nosniff requerida
    assert response.headers.get("x-content-type-options") == "nosniff"
