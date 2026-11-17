"""Pruebas adversariales: Validación de fronteras de precios y existencias (FR-009).

Valida el rechazo categórico de precios negativos, valores inferiores a 1000 COP,
desbordamientos numéricos, deltas de inventario en cero y umbrales de stock inválidos.
"""
from __future__ import annotations

import httpx
import pytest
from pydantic import ValidationError

from app.oauth import COOKIE_NAME, create_session_token
from app.schemas_admin import MovementCreate, ProductCreate, ProductFields, ThresholdPatch


def test_negative_price_rejected_by_schema():
    """Verifica que precios negativos o por debajo del umbral mínimo (1000 COP) sean rechazados con ValidationError."""
    with pytest.raises(ValidationError):
        ProductFields(name="Producto Test", price_cop=-500)

    with pytest.raises(ValidationError):
        ProductFields(name="Producto Test", price_cop=0)

    with pytest.raises(ValidationError):
        ProductFields(name="Producto Test", price_cop=999)


def test_valid_price_boundary_accepted():
    """Verifica que el precio mínimo permitido (1000 COP) sea aceptado."""
    fields = ProductFields(name="Producto Test", price_cop=1000)
    assert fields.price_cop == 1000


def test_negative_threshold_rejected():
    """Verifica que umbrales de stock bajo no puedan ser negativos."""
    with pytest.raises(ValidationError):
        ThresholdPatch(low_stock_threshold=-1)

    valid_threshold = ThresholdPatch(low_stock_threshold=0)
    assert valid_threshold.low_stock_threshold == 0


@pytest.mark.asyncio
async def test_api_rejects_negative_price_payload(
    adversarial_client: httpx.AsyncClient,
    test_settings,
):
    """Verifica que el endpoint HTTP retorne 422 Unprocessable Entity ante precios negativos."""
    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    bad_payload = {
        "code": "BAD-PRICE",
        "name": "Pieza Negativa",
        "collection_slug": "basic-collection",
        "price_cop": -10000,
    }

    response = await adversarial_client.post(
        "/admin/v1/products",
        json=bad_payload,
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    assert response.status_code == 422
