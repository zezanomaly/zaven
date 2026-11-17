"""Pruebas unitarias para la persistencia y resolución de colección de pertenencia (US1)."""
from __future__ import annotations

from unittest.mock import AsyncMock, patch
import pytest

from app.errors import ApiError
from app.schemas_admin import ProductPatch
from app.services import catalog_service


@pytest.fixture
def mock_conn():
    conn = AsyncMock()
    cursor = AsyncMock()
    conn.execute.return_value = cursor
    return conn


def test_product_patch_schema_accepts_collection_id():
    """ProductPatch admite collection_id entero sin violar extra='forbid'."""
    patch_data = ProductPatch(collection_id=3, name="Camiseta Test")
    dumped = patch_data.model_dump(exclude_unset=True)
    assert dumped["collection_id"] == 3
    assert dumped["name"] == "Camiseta Test"


def test_product_select_has_collection_id():
    """PRODUCT_SELECT debe proyectar p.collection_id explícitamente."""
    assert "p.collection_id" in catalog_service.PRODUCT_SELECT


@pytest.mark.asyncio
async def test_resolve_product_refs_valid_collection_id(mock_conn):
    """Si viene collection_id, valida su existencia en zaven.collections y lo conserva."""
    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = {"id": 2}
        result = await catalog_service._resolve_product_refs(mock_conn, {"collection_id": 2, "name": "Prenda"})
        assert result["collection_id"] == 2


@pytest.mark.asyncio
async def test_resolve_product_refs_invalid_collection_id(mock_conn):
    """Si collection_id no existe en zaven.collections, eleva HTTP 404 collection_not_found."""
    with patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch:
        mock_fetch.return_value = None
        with pytest.raises(ApiError) as exc_info:
            await catalog_service._resolve_product_refs(mock_conn, {"collection_id": 999})
        assert exc_info.value.status == 404
        assert exc_info.value.code == "collection_not_found"


@pytest.mark.asyncio
async def test_resolve_product_refs_omitted_collection_id_preserves_state(mock_conn):
    """Si se omiten collection_id y collection_slug, la relación no se altera ni pasa a null."""
    result = await catalog_service._resolve_product_refs(mock_conn, {"name": "Solo Nombre"})
    assert "collection_id" not in result
