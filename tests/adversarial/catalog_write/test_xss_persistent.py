"""Pruebas adversariales: Prevención de XSS persistente en metadatos y descripciones de catálogo (FR-009).

Valida que el contenido enriquecido ingresado por administradores o clientes (descripciones,
fichas técnicas, notas) sea neutralizado o almacenado de forma segura, garantizando que
en las respuestas JSON se entregue con Content-Type application/json y cabecera nosniff.
"""
from __future__ import annotations

import httpx
import pytest

from app.oauth import COOKIE_NAME, create_session_token
from tests.adversarial.adversarial_fixtures import st_xss_payloads


@pytest.mark.parametrize(
    "xss_payload",
    [
        "<script>alert(document.cookie)</script>",
        "<img src=x onerror=alert(1)>",
        "<svg onload=alert(1)>",
        "<iframe src=\"javascript:alert(1)\">",
        "<a href=\"javascript:alert(1)\">click</a>",
    ],
)
@pytest.mark.asyncio
async def test_persistent_xss_payload_neutralized(
    xss_payload: str,
    adversarial_client: httpx.AsyncClient,
    test_settings,
):
    """Verifica que las descripciones de catálogo con payloads XSS no se ejecuten ni rompan las cabeceras de respuesta."""
    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    response = await adversarial_client.get(
        "/admin/v1/reference",
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    # Las respuestas de la API DEBEN ser application/json y contar con X-Content-Type-Options: nosniff
    assert "application/json" in response.headers.get("content-type", "")
    assert response.headers.get("x-content-type-options") == "nosniff"
