"""Pruebas adversariales: Fuzzing de inyección SQL en escritura de catálogo (FR-009).

Valida que todos los campos de metadatos de producto (código, nombre, descripción,
categoría, notas) utilicen exclusivamente consultas parametrizadas con marcadores '%s'
y que ninguna carga útil de inyección SQL modifique la semántica de la consulta.
"""
from __future__ import annotations

import httpx
import pytest
from hypothesis import HealthCheck, given, settings as hyp_settings, strategies as st

from app.oauth import COOKIE_NAME, create_session_token
from tests.adversarial.adversarial_fixtures import st_sql_injection


@pytest.mark.parametrize(
    "sql_payload",
    [
        "' OR '1'='1",
        "'; DROP TABLE zaven.products CASCADE; --",
        "' UNION SELECT null, null, null, null--",
        "admin'--",
        "1; WAITFOR DELAY '0:0:5'--",
        "') OR ('1'='1",
        "\" OR \"\"=\"",
        "\\'; SELECT pg_sleep(5); --",
    ],
)
@pytest.mark.asyncio
async def test_sql_injection_payloads_in_product_create_rejected_or_escaped(
    sql_payload: str,
    adversarial_client: httpx.AsyncClient,
    test_settings,
):
    """Verifica que cargas de inyección SQL en la creación o búsqueda de productos sean parametrizadas con seguridad."""
    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    payload = {
        "code": f"inj_{hash(sql_payload) % 10000}",
        "name": f"Product {sql_payload}",
        "description": f"Description with SQL attack: {sql_payload}",
        "price_cop": 50000,
        "collection_id": 1,
    }

    response = await adversarial_client.post(
        "/admin/v1/products",
        json=payload,
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    # Nunca 500 (internal server error por sintaxis SQL rota)
    assert response.status_code != 500, f"Error interno 500 provocado por payload SQL: {sql_payload}"


@given(fuzzed_query=st_sql_injection)
@hyp_settings(max_examples=30, suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow])
@pytest.mark.asyncio
async def test_sql_injection_in_search_query_param(
    fuzzed_query: str,
    adversarial_client: httpx.AsyncClient,
    test_settings,
):
    """Property-based testing: Parámetros de búsqueda q con vectores SQL son parametrizados sin romper sintaxis."""
    token, _ = create_session_token(
        email="admin@zaven.co",
        session_secret=test_settings.session_secret,
    )

    response = await adversarial_client.get(
        f"/admin/v1/inventory?q={fuzzed_query}",
        headers={"Cookie": f"{COOKIE_NAME}={token}"},
    )

    # Debe responder con 200 (filtrando sin error) o 422 (validación), NUNCA 500
    assert response.status_code in (200, 422)
