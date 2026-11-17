"""Pruebas unitarias para la asignación de portada multimedia por color (US2 / FR-016, FR-017)."""
from __future__ import annotations

from unittest.mock import AsyncMock, patch
import pytest

from app.services import catalog_service


@pytest.fixture
def mock_conn():
    conn = AsyncMock()
    cursor = AsyncMock()
    cursor.rowcount = 1
    conn.execute.return_value = cursor
    return conn


@pytest.mark.asyncio
async def test_set_cover_updates_color_id_atomically(mock_conn):
    """set_cover_product_media debe actualizar role='cover' Y color_id con el ID del color especificado."""
    with patch("app.services.catalog_service.lookup_id", new_callable=AsyncMock) as mock_lookup:
        # lookup_id para producto retorna 1, para color "NEG" retorna 5
        mock_lookup.side_effect = [1, 5]

        await catalog_service.set_cover_product_media(mock_conn, "DIST", 12, "NEG")

        # Verificar llamadas a conn.execute
        assert mock_conn.execute.call_count == 2
        calls = mock_conn.execute.call_args_list

        # Primera llamada: degrada a gallery portadas previas de este color y producto
        first_sql, first_params = calls[0].args
        assert "SET role = 'gallery'" in first_sql
        assert first_params == [1, 5]

        # Segunda llamada: promueve a cover Y fija color_id
        second_sql, second_params = calls[1].args
        assert "SET role = 'cover'" in second_sql
        assert "color_id" in second_sql
        assert second_params == [5, 12, 1]


@pytest.mark.asyncio
async def test_set_cover_inherits_existing_color_id_when_color_code_omitted(mock_conn):
    """Si color_code es omitido, debe recuperar el color_id existente de la imagen y degradar para ese color."""
    with patch("app.services.catalog_service.lookup_id", new_callable=AsyncMock) as mock_lookup, \
         patch("app.services.catalog_service.fetch_one", new_callable=AsyncMock) as mock_fetch:
        mock_lookup.return_value = 1
        mock_fetch.return_value = {"color_id": 8}

        await catalog_service.set_cover_product_media(mock_conn, "DIST", 12, None)

        mock_fetch.assert_awaited_once()
        calls = mock_conn.execute.call_args_list
        assert len(calls) == 2

        # Primera llamada: degrada portadas previas del color existente (8)
        first_sql, first_params = calls[0].args
        assert "SET role = 'gallery'" in first_sql
        assert first_params == [1, 8]

        # Segunda llamada: promueve a cover conservando color_id (8)
        second_sql, second_params = calls[1].args
        assert "SET role = 'cover'" in second_sql
        assert second_params == [8, 12, 1]
