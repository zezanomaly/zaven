"""Pruebas unitarias para catalog_service.py (ACT-008)."""
from __future__ import annotations

from unittest.mock import AsyncMock
import pytest

from app.errors import ApiError
from app.services import catalog_service


@pytest.fixture
def mock_conn():
    conn = AsyncMock()
    cursor = AsyncMock()
    conn.execute.return_value = cursor
    return conn


# ------------------------------------------------------------------ Referencias


@pytest.mark.asyncio
async def test_get_reference_data(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(side_effect=[
        [{"code": "S", "label": "Small", "sort_order": 1}],
        [{"code": "BLK", "name": "Negro", "hex_code": "#000000", "is_active": True}],
        [{"code": "oversize", "name": "Oversize"}],
        [{"code": "screen_print", "name": "Serigrafía"}],
    ])

    refs = await catalog_service.get_reference_data(mock_conn)
    assert "sizes" in refs
    assert "colors" in refs
    assert "fit_types" in refs
    assert "print_techniques" in refs
    assert refs["sizes"][0]["code"] == "S"
    assert refs["colors"][0]["code"] == "BLK"


@pytest.mark.asyncio
async def test_list_colors(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"code": "BLK", "name": "Negro", "hex_code": "#000000", "is_active": True}
    ])

    colors_all = await catalog_service.list_colors(mock_conn)
    assert len(colors_all) == 1
    assert colors_all[0]["code"] == "BLK"

    colors_active = await catalog_service.list_colors(mock_conn, is_active=True)
    assert len(colors_active) == 1


@pytest.mark.asyncio
async def test_create_color(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "code": "WHT",
        "name": "Blanco",
        "hex_code": "#FFFFFF",
        "is_active": True,
    })

    result = await catalog_service.create_color(mock_conn, {
        "code": "WHT",
        "name": "Blanco",
        "hex_code": "#FFFFFF",
        "is_active": True,
    })
    assert result["code"] == "WHT"


@pytest.mark.asyncio
async def test_patch_color_success(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "code": "WHT",
        "name": "Blanco Puro",
        "hex_code": "#FFFFFF",
        "is_active": True,
    })

    result = await catalog_service.patch_color(mock_conn, "WHT", {"name": "Blanco Puro"})
    assert result["name"] == "Blanco Puro"


@pytest.mark.asyncio
async def test_patch_color_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)

    with pytest.raises(ApiError) as exc_info:
        await catalog_service.patch_color(mock_conn, "UNKNOWN", {"name": "Blanco"})
    assert exc_info.value.status == 404
    assert exc_info.value.code == "not_found"


@pytest.mark.asyncio
async def test_delete_color_success(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 10})

    await catalog_service.delete_color(mock_conn, "WHT")
    mock_conn.execute.assert_called()


@pytest.mark.asyncio
async def test_delete_color_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)

    with pytest.raises(ApiError) as exc_info:
        await catalog_service.delete_color(mock_conn, "UNKNOWN")
    assert exc_info.value.status == 404
    assert exc_info.value.code == "not_found"


@pytest.mark.asyncio
async def test_create_fit_type(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"code": "regular", "name": "Regular"})

    result = await catalog_service.create_fit_type(mock_conn, {"code": "regular", "name": "Regular"})
    assert result["code"] == "regular"


@pytest.mark.asyncio
async def test_create_print_technique(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"code": "dtg", "name": "Direct to Garment"})

    result = await catalog_service.create_print_technique(mock_conn, {"code": "dtg", "name": "Direct to Garment"})
    assert result["code"] == "dtg"


# ------------------------------------------------------------------ Colecciones


@pytest.mark.asyncio
async def test_list_collections(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"id": 1, "slug": "drop-01", "name": "Drop 01"}
    ])

    cols = await catalog_service.list_collections(mock_conn)
    assert len(cols) == 1
    assert cols[0]["slug"] == "drop-01"


@pytest.mark.asyncio
async def test_create_collection(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 2, "slug": "drop-02", "name": "Drop 02"
    })

    result = await catalog_service.create_collection(mock_conn, {"slug": "drop-02", "name": "Drop 02"})
    assert result["slug"] == "drop-02"


@pytest.mark.asyncio
async def test_patch_collection_success(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 2, "slug": "drop-02", "name": "Drop 02 Updated"
    })

    result = await catalog_service.patch_collection(mock_conn, "drop-02", {"name": "Drop 02 Updated"})
    assert result["name"] == "Drop 02 Updated"


@pytest.mark.asyncio
async def test_patch_collection_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)

    with pytest.raises(ApiError) as exc_info:
        await catalog_service.patch_collection(mock_conn, "nonexistent", {"name": "Test"})
    assert exc_info.value.status == 404
    assert exc_info.value.code == "not_found"


def test_clean_collection_data_maps_title_to_name_and_discards_unknown():
    data = {
        "title": "Cápsula Invierno",
        "slug": "capsula-invierno",
        "description": "Edición limitada",
        "status": "draft",
        "unknown_extra_field": "injected",
    }
    cleaned = catalog_service._clean_collection_data(data)
    assert "title" not in cleaned
    assert "unknown_extra_field" not in cleaned
    assert cleaned["name"] == "Cápsula Invierno"
    assert cleaned["slug"] == "capsula-invierno"
    assert cleaned["status"] == "draft"


@pytest.mark.asyncio
async def test_create_collection_with_title_alias_sanitizes_payload(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 10, "slug": "drop-alias", "name": "Drop Alias"
    })
    result = await catalog_service.create_collection(mock_conn, {
        "title": "Drop Alias", "slug": "drop-alias"
    })
    assert result["slug"] == "drop-alias"
    # Verify execute was called and query uses name, not title
    args = mock_conn.execute.call_args[0]
    sql_obj = args[0]
    # As string or representation, ensure title is not a column
    assert "title" not in str(sql_obj)


# ------------------------------------------------------------------ Guías de tallas


@pytest.mark.asyncio
async def test_list_size_charts(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(side_effect=[
        [{"id": 1, "name": "Camisetas", "tolerance_cm": 1.5, "notes": "Notas"}],
        [{"size_chart_id": 1, "size_code": "M", "width_cm": 52.0, "length_cm": 72.0}],
    ])

    charts = await catalog_service.list_size_charts(mock_conn)
    assert len(charts) == 1
    assert charts[0]["id"] == 1
    assert len(charts[0]["measurements"]) == 1
    assert charts[0]["measurements"][0]["size_code"] == "M"


@pytest.mark.asyncio
async def test_get_size_chart_found_and_not_found(mock_conn):
    # Found
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 1, "name": "Camisetas", "tolerance_cm": 1.5, "notes": None
    })
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"size_code": "L", "width_cm": 56.0, "length_cm": 75.0}
    ])
    chart = await catalog_service.get_size_chart(mock_conn, 1)
    assert chart is not None
    assert chart["id"] == 1
    assert len(chart["measurements"]) == 1

    # Not found
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    assert await catalog_service.get_size_chart(mock_conn, 999) is None


@pytest.mark.asyncio
async def test_create_size_chart(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10, "name": "Hoodies", "tolerance_cm": 2.0, "notes": None},
        {"id": 1},  # lookup_id for sizes code 'S'
    ])

    measurements = [{"size_code": "S", "width_cm": 54.0, "length_cm": 68.0}]
    row = await catalog_service.create_size_chart(mock_conn, {"name": "Hoodies", "tolerance_cm": 2.0}, measurements)
    assert row["id"] == 10


@pytest.mark.asyncio
async def test_put_size_chart_measurements_success_and_not_found(mock_conn):
    # Success
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"ok": 1},   # check chart existence
        {"id": 1},   # lookup_id
    ])
    measurements = [{"size_code": "S", "width_cm": 50.0, "length_cm": 65.0}]
    await catalog_service.put_size_chart_measurements(mock_conn, 1, measurements)

    # Not found
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    with pytest.raises(ApiError) as exc_info:
        await catalog_service.put_size_chart_measurements(mock_conn, 999, measurements)
    assert exc_info.value.status == 404


@pytest.mark.asyncio
async def test_upsert_measurements_duplicate_size(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1},  # size S
        {"id": 1},  # duplicate size S
    ])
    measurements = [
        {"size_code": "S", "width_cm": 50.0, "length_cm": 65.0},
        {"size_code": "S", "width_cm": 52.0, "length_cm": 67.0},
    ]
    with pytest.raises(ApiError) as exc_info:
        await catalog_service._upsert_measurements(mock_conn, 1, measurements)
    assert exc_info.value.status == 422
    assert exc_info.value.code == "duplicate_size"


# ------------------------------------------------------------------ Productos


@pytest.mark.asyncio
async def test_list_products(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"code": "TEE-01", "name": "Camiseta Básica", "status": "draft"}
    ])

    prods = await catalog_service.list_products(mock_conn, status="draft", collection="drop-01", limit=10, offset=0)
    assert len(prods) == 1
    assert prods[0]["code"] == "TEE-01"


@pytest.mark.asyncio
async def test_get_product_found_and_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"code": "TEE-01", "name": "Camiseta"})
    p = await catalog_service.get_product(mock_conn, "TEE-01")
    assert p is not None
    assert p["code"] == "TEE-01"

    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    assert await catalog_service.get_product(mock_conn, "UNKNOWN") is None


@pytest.mark.asyncio
async def test_create_product(mock_conn):
    # lookup_id for collection, fit_type, print_technique
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1},  # collection
        {"id": 2},  # fit_type
        {"id": 3},  # print_technique
        {"code": "TEE-02", "name": "Oversize Tee"},  # insert_row
    ])

    data = {
        "code": "TEE-02",
        "name": "Oversize Tee",
        "collection_slug": "drop-01",
        "fit_type_code": "oversize",
        "print_technique_code": "screen_print",
        "specs_verified": True,
    }
    row = await catalog_service.create_product(mock_conn, data)
    assert row["code"] == "TEE-02"


@pytest.mark.asyncio
async def test_patch_product_success(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 5},  # found product
        {"id": 5, "code": "TEE-02", "name": "Updated Tee"},  # update_row
    ])

    result = await catalog_service.patch_product(mock_conn, "TEE-02", {"name": "Updated Tee", "specs_verified": True})
    assert result["name"] == "Updated Tee"


@pytest.mark.asyncio
async def test_patch_product_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)

    with pytest.raises(ApiError) as exc_info:
        await catalog_service.patch_product(mock_conn, "NONEXISTENT", {"name": "Test"})
    assert exc_info.value.status == 404
    assert exc_info.value.code == "not_found"


@pytest.mark.asyncio
async def test_create_product_atomic_success(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1},  # collection
        {"code": "TSH01", "name": "Atomic Tee"},  # insert product
        {"id": 10},  # product_id for variant
        {"id": 20},  # color_id
        {"id": 30},  # size_id
        {"id": 100, "sku": "TSH01-BLK-M"},  # insert variant
    ])
    result = await catalog_service.create_product_atomic(
        mock_conn,
        product_data={"code": "TSH01", "name": "Atomic Tee", "collection_slug": "drop-01", "price_cop": 90000},
        variants=[{"color_code": "BLK", "size_code": "M"}],
    )
    assert result["code"] == "TSH01"


@pytest.mark.asyncio
async def test_resolve_product_refs_discards_unmodeled_fields(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 1})
    data = {
        "code": "TSH02",
        "slug": "atomic-tsh-02",
        "name": "Atomic Tee 2",
        "collection_slug": "drop-01",
        "price_cop": 90000,
        "extra_field_unmodeled": "malicious_or_unknown",
    }
    resolved = await catalog_service._resolve_product_refs(mock_conn, data)
    assert "extra_field_unmodeled" not in resolved
    assert resolved["collection_id"] == 1
    assert resolved["code"] == "TSH02"


# ------------------------------------------------------------------ Variantes


@pytest.mark.asyncio
async def test_list_variants_success_and_not_found(mock_conn):
    # Found
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"ok": 1})
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"sku": "TEE-01-BLK-M", "product_code": "TEE-01"}
    ])

    variants = await catalog_service.list_variants(mock_conn, "TEE-01")
    assert len(variants) == 1
    assert variants[0]["sku"] == "TEE-01-BLK-M"

    # Not found product
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    with pytest.raises(ApiError) as exc_info:
        await catalog_service.list_variants(mock_conn, "UNKNOWN")
    assert exc_info.value.status == 404


@pytest.mark.asyncio
async def test_create_variant(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10},  # product_id
        {"id": 20},  # color_id
        {"id": 30},  # size_id
        {"sku": "TEE-01-BLK-M"},  # insert_row
    ])

    row = await catalog_service.create_variant(mock_conn, "TEE-01", "BLK", "M")
    assert row["sku"] == "TEE-01-BLK-M"


@pytest.mark.asyncio
async def test_patch_variant_success_and_not_found(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "sku": "TEE-01-BLK-M", "is_active": False
    })
    v = await catalog_service.patch_variant(mock_conn, "TEE-01-BLK-M", {"is_active": False})
    assert v["is_active"] is False

    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    with pytest.raises(ApiError) as exc_info:
        await catalog_service.patch_variant(mock_conn, "UNKNOWN-SKU", {"is_active": False})
    assert exc_info.value.status == 404


@pytest.mark.asyncio
async def test_get_variant_by_sku(mock_conn):
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"sku": "TEE-01-BLK-M"})
    v = await catalog_service.get_variant_by_sku(mock_conn, "TEE-01-BLK-M")
    assert v is not None
    assert v["sku"] == "TEE-01-BLK-M"


# ------------------------------------------------------------------ Imágenes de Producto


@pytest.mark.asyncio
async def test_list_product_media(mock_conn):
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[
        {"id": 1, "media_asset_id": 10, "role": "cover", "position": 0}
    ])
    media = await catalog_service.list_product_media(mock_conn, "TEE-01")
    assert len(media) == 1
    assert media[0]["role"] == "cover"


@pytest.mark.asyncio
async def test_attach_product_media_cover_auto_rule(mock_conn):
    # Scenario 1: No role, no existing cover -> assigns cover
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10},  # product_id
        {"id": 20},  # color_id
        None,        # has_cover -> None
        {"id": 100, "role": "cover"},  # insert_row
    ])

    row = await catalog_service.attach_product_media(
        mock_conn,
        product_code="TEE-01",
        media_asset_id=5,
        role=None,
        position=0,
        color_code="BLK",
    )
    assert row["id"] == 100

    # Scenario 2: No role, cover already exists -> assigns gallery (color_code is None, no lookup_id for color)
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10},  # product_id
        {"1": 1},    # has_cover -> exists
        {"id": 101, "role": "gallery"},  # insert_row
    ])

    row2 = await catalog_service.attach_product_media(
        mock_conn,
        product_code="TEE-01",
        media_asset_id=6,
        role=None,
        position=1,
        color_code=None,
    )
    assert row2["id"] == 101


@pytest.mark.asyncio
async def test_detach_product_media_success_and_not_found(mock_conn):
    # Success
    cursor = AsyncMock()
    cursor.rowcount = 1
    mock_conn.execute.return_value = cursor
    await catalog_service.detach_product_media(mock_conn, "TEE-01", 100)

    # Not found
    cursor.rowcount = 0
    mock_conn.execute.return_value = cursor
    with pytest.raises(ApiError) as exc_info:
        await catalog_service.detach_product_media(mock_conn, "TEE-01", 999)
    assert exc_info.value.status == 404
    assert exc_info.value.code == "not_found"


# ------------------------------------------------------------------ Activos Multimedia


@pytest.mark.asyncio
async def test_media_asset_operations(mock_conn):
    # create_media_asset
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 50, "storage_key": "zaven/asset_50"})
    created = await catalog_service.create_media_asset(mock_conn, {"storage_key": "zaven/asset_50"})
    assert created["id"] == 50

    # list_media_assets
    mock_conn.execute.return_value.fetchall = AsyncMock(return_value=[{"id": 50}])
    assets = await catalog_service.list_media_assets(mock_conn, limit=10, offset=0)
    assert len(assets) == 1

    # get_media_asset_by_id
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 50, "storage_key": "zaven/asset_50"})
    asset = await catalog_service.get_media_asset_by_id(mock_conn, 50)
    assert asset["id"] == 50

    # find_media_by_checksum
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 50, "checksum_sha256": "abc"})
    found = await catalog_service.find_media_by_checksum(mock_conn, "abc")
    assert found["id"] == 50

    # is_media_in_use_by_published_products
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"1": 1})
    assert await catalog_service.is_media_in_use_by_published_products(mock_conn, 50) is True

    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)
    assert await catalog_service.is_media_in_use_by_published_products(mock_conn, 50) is False

    # delete_media_asset_record
    await catalog_service.delete_media_asset_record(mock_conn, 50)
    assert mock_conn.execute.call_count >= 2


def test_format_media_row_resolves_local_upload():
    from app.services.catalog_service import _format_media_row
    from app.config import get_settings

    st = get_settings()
    test_key = "zaven/test_sample_uuid123"
    local_file = st.uploads_dir / test_key
    local_file.parent.mkdir(parents=True, exist_ok=True)
    local_file.write_bytes(b"dummy image data")

    try:
        row = {"storage_key": test_key}
        formatted = _format_media_row(row)
        assert formatted["public_url"] == f"{st.api_media_base_url}/media/{test_key}"
    finally:
        if local_file.exists():
            local_file.unlink()


# ------------------------------------------------------------------ 038 US1: Persistencia dual Corte / Fit y Técnica (T009)


@pytest.mark.asyncio
async def test_resolve_product_refs_prioritizes_valid_fit_and_print_ids_over_null_codes(mock_conn):
    """T009/FR-003(a): {fit_type_id: 42, fit_type_code: None} y print_technique equivalente NO sobrescriben el ID a None."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 42, "is_active": True},  # fit_types lookup by id
        {"id": 7, "is_active": True},   # print_techniques lookup by id
    ])

    resolved = await catalog_service._resolve_product_refs(
        mock_conn,
        {
            "fit_type_id": 42,
            "fit_type_code": None,
            "print_technique_id": 7,
            "print_technique_code": None,
        },
    )

    assert resolved["fit_type_id"] == 42
    assert "fit_type_code" not in resolved
    assert resolved["print_technique_id"] == 7
    assert "print_technique_code" not in resolved


@pytest.mark.asyncio
async def test_resolve_product_refs_omits_fit_and_print_when_absent_in_partial_update(mock_conn):
    """T009/FR-007: actualización parcial sin fit_type ni print_technique no introduce claves nulas."""
    resolved = await catalog_service._resolve_product_refs(
        mock_conn,
        {"name": "Nombre Actualizado", "description": "Nueva desc"},
    )
    assert "fit_type_id" not in resolved
    assert "print_technique_id" not in resolved
    assert resolved["name"] == "Nombre Actualizado"


@pytest.mark.asyncio
async def test_patch_product_locks_row_for_update_and_persists_fit_and_print(mock_conn):
    """T009/FR-001/FR-012/FR-017: patch_product bloquea fila FOR UPDATE y persiste fit_type_id y print_technique_id."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 11, "status": "draft", "fit_type_id": None, "print_technique_id": None},  # SELECT ... FOR UPDATE
        {"id": 42, "is_active": True},  # fit_types
        {"id": 7, "is_active": True},   # print_techniques
        {"id": 11, "code": "DRP01", "fit_type_id": 42, "print_technique_id": 7},  # UPDATE RETURNING *
    ])

    row = await catalog_service.patch_product(
        mock_conn,
        "DRP01",
        {"fit_type_id": 42, "fit_type_code": None, "print_technique_id": 7, "print_technique_code": None},
    )
    assert row["fit_type_id"] == 42
    assert row["print_technique_id"] == 7
    first_sql = str(mock_conn.execute.call_args_list[0][0][0]).upper()
    assert "FOR UPDATE" in first_sql


# ------------------------------------------------------------------ 038 US3: Conflictos, vigencia, limpieza, published y creación (T021)


@pytest.mark.asyncio
async def test_resolve_product_refs_rejects_conflict_between_id_and_code(mock_conn):
    """T021/FR-003(c): identificador válido y código válido de elementos distintos -> 422 reference_conflict."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1, "is_active": True},  # fit_type_id = 1
        {"id": 2, "is_active": True},  # fit_type_code = 'oversize' -> id 2 != 1
    ])

    with pytest.raises(ApiError) as exc_info:
        await catalog_service._resolve_product_refs(
            mock_conn,
            {"fit_type_id": 1, "fit_type_code": "oversize"},
        )
    assert exc_info.value.status == 422
    assert exc_info.value.code == "reference_conflict"
    assert "Corte / Fit" in exc_info.value.message


@pytest.mark.asyncio
async def test_resolve_product_refs_accepts_matching_id_and_code(mock_conn):
    """T021/FR-003(b): identificador y código correspondientes al mismo elemento -> persiste sin error."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 2, "is_active": True},
        {"id": 2, "is_active": True},
    ])

    resolved = await catalog_service._resolve_product_refs(
        mock_conn,
        {"fit_type_id": 2, "fit_type_code": "oversize"},
    )
    assert resolved["fit_type_id"] == 2
    assert "fit_type_code" not in resolved


@pytest.mark.asyncio
async def test_resolve_product_refs_resolves_by_textual_code_only(mock_conn):
    """T021/FR-004: actualización solo por código de referencia textual resuelve a id."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 3, "is_active": True},
        {"id": 9, "is_active": True},
    ])

    resolved = await catalog_service._resolve_product_refs(
        mock_conn,
        {"fit_type_code": "boxy_fit", "print_technique_code": "dtf"},
    )
    assert resolved["fit_type_id"] == 3
    assert resolved["print_technique_id"] == 9


@pytest.mark.asyncio
async def test_resolve_product_refs_not_found_returns_404_for_id_and_code(mock_conn):
    """T021/FR-005: referencia inexistente por ID o por código -> 404 fit_type_not_found / print_technique_not_found."""
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value=None)

    with pytest.raises(ApiError) as exc_id:
        await catalog_service._resolve_product_refs(mock_conn, {"fit_type_id": 9999})
    assert exc_id.value.status == 404
    assert exc_id.value.code == "fit_type_not_found"
    assert "Corte / Fit" in exc_id.value.message

    with pytest.raises(ApiError) as exc_code:
        await catalog_service._resolve_product_refs(mock_conn, {"print_technique_code": "inexistente"})
    assert exc_code.value.status == 404
    assert exc_code.value.code == "print_technique_not_found"
    assert "Técnica de Impresión Gráfica" in exc_code.value.message


@pytest.mark.asyncio
async def test_resolve_product_refs_inactive_rejected_for_new_but_preserved_when_historical(mock_conn):
    """T021/FR-005(c)/FR-006: opción inactiva nueva -> 422; histórica ya asignada -> conservada."""
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={"id": 8, "is_active": False})

    # Nueva asignación -> 422
    with pytest.raises(ApiError) as exc_new:
        await catalog_service._resolve_product_refs(
            mock_conn,
            {"fit_type_id": 8},
            current_product={"id": 1, "status": "draft", "fit_type_id": 2, "print_technique_id": 1},
        )
    assert exc_new.value.status == 422
    assert exc_new.value.code == "fit_type_inactive"
    assert "Corte / Fit" in exc_new.value.message

    # Conservación histórica -> permitida
    resolved = await catalog_service._resolve_product_refs(
        mock_conn,
        {"fit_type_id": 8},
        current_product={"id": 1, "status": "draft", "fit_type_id": 8, "print_technique_id": 1},
    )
    assert resolved["fit_type_id"] == 8


@pytest.mark.asyncio
async def test_patch_product_explicit_clear_allowed_in_draft_and_archived_but_blocked_in_published(mock_conn):
    """T021/FR-008/FR-009: limpieza explícita permitida en draft/archived y bloqueada atómicamente en published."""
    # Draft -> permitido
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10, "status": "draft", "fit_type_id": 2, "print_technique_id": 1},
        {"id": 10, "code": "DRP01", "fit_type_id": None, "print_technique_id": 1},
    ])
    row_draft = await catalog_service.patch_product(mock_conn, "DRP01", {"fit_type_id": None})
    assert row_draft["fit_type_id"] is None

    # Archived -> permitido
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 10, "status": "archived", "fit_type_id": 2, "print_technique_id": 1},
        {"id": 10, "code": "DRP01", "fit_type_id": 2, "print_technique_id": None},
    ])
    row_arch = await catalog_service.patch_product(mock_conn, "DRP01", {"print_technique_code": None})
    assert row_arch["print_technique_id"] is None

    # Published -> rechazado 422 antes de ejecutar UPDATE
    mock_conn.execute.reset_mock()
    mock_conn.execute.return_value.fetchone = AsyncMock(return_value={
        "id": 10, "status": "published", "fit_type_id": 2, "print_technique_id": 1
    })
    with pytest.raises(ApiError) as exc_pub:
        await catalog_service.patch_product(mock_conn, "DRP01", {"fit_type_id": None})
    assert exc_pub.value.status == 422
    assert exc_pub.value.code == "published_mandatory_field"
    assert "publicada" in exc_pub.value.message.lower()
    assert "Corte / Fit" in exc_pub.value.message
    assert mock_conn.execute.call_count == 1  # solo SELECT FOR UPDATE, cero UPDATE


@pytest.mark.asyncio
async def test_create_product_applies_same_dual_ref_and_inactive_validation(mock_conn):
    """T021/Assumptions (I2): POST /admin/v1/products (create_product) protege creación inicial con las mismas reglas."""
    # Conflicto en creación -> rechazado sin INSERT
    mock_conn.execute.reset_mock()
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1},  # collection_slug
        {"id": 2, "is_active": True},  # fit_type_id = 2
        {"id": 3, "is_active": True},  # fit_type_code = 'boxy_fit' -> id 3 != 2
    ])
    with pytest.raises(ApiError) as exc_conflict:
        await catalog_service.create_product(
            mock_conn,
            {
                "code": "NEW01",
                "slug": "new-01",
                "name": "Nueva Pieza",
                "collection_slug": "drop-01",
                "fit_type_id": 2,
                "fit_type_code": "boxy_fit",
            },
        )
    assert exc_conflict.value.status == 422
    assert exc_conflict.value.code == "reference_conflict"

    # Opción inactiva en creación -> rechazado 422 sin INSERT
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        {"id": 1},  # collection_slug
        {"id": 9, "is_active": False},  # print_technique inactiva
    ])
    with pytest.raises(ApiError) as exc_inact:
        await catalog_service.create_product(
            mock_conn,
            {
                "code": "NEW02",
                "slug": "new-02",
                "name": "Nueva Pieza 2",
                "collection_slug": "drop-01",
                "print_technique_id": 9,
            },
        )
    assert exc_inact.value.status == 422
    assert exc_inact.value.code == "print_technique_inactive"


# ------------------------------------------------------------------ 038 US4: Concurrencia e idempotencia (T029)


@pytest.mark.asyncio
async def test_patch_product_is_idempotent_across_consecutive_identical_saves(mock_conn):
    """T029/FR-017: 2 guardados consecutivos idénticos producen exactamente el mismo estado persistido sin regresar a vacío."""
    mock_conn.execute.return_value.fetchone = AsyncMock(side_effect=[
        # Guardado 1
        {"id": 11, "status": "draft", "fit_type_id": None, "print_technique_id": None},
        {"id": 42, "is_active": True},
        {"id": 7, "is_active": True},
        {"id": 11, "code": "DRP01", "fit_type_id": 42, "print_technique_id": 7},
        # Guardado 2 (idéntico)
        {"id": 11, "status": "draft", "fit_type_id": 42, "print_technique_id": 7},
        {"id": 42, "is_active": True},
        {"id": 7, "is_active": True},
        {"id": 11, "code": "DRP01", "fit_type_id": 42, "print_technique_id": 7},
    ])

    payload = {"fit_type_id": 42, "print_technique_id": 7}
    r1 = await catalog_service.patch_product(mock_conn, "DRP01", payload)
    r2 = await catalog_service.patch_product(mock_conn, "DRP01", payload)
    assert r1 == r2
    assert r2["fit_type_id"] == 42
    assert r2["print_technique_id"] == 7

