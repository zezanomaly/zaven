# Task 7: Extraer Lógica de Dominio hacia catalog_service.py (ACT-008)

## Files:
- Create: `backend/api/app/services/catalog_service.py`
- Modify: `backend/api/app/routers/admin/catalog.py`
- Test: `backend/api/tests/admin/test_catalog_service.py` (create)

## Requirements:
1. Create `backend/api/app/services/catalog_service.py`:
   - Encapsulate the SQL queries (`PRODUCT_SELECT`, `VARIANT_SELECT`, `MEDIA_SELECT`), helper functions (`_chart`, `_upsert_measurements`, `_product`, `_resolve_product_refs`, `_set_verified`), and data access logic:
     - `get_reference_data(conn)`
     - `list_colors(conn, is_active: bool | None = None)`
     - `create_color(conn, data: dict)`
     - `patch_color(conn, code: str, data: dict)`
     - `delete_color(conn, code: str)`
     - `create_fit_type(conn, data: dict)`
     - `create_print_technique(conn, data: dict)`
     - `list_collections(conn)`
     - `create_collection(conn, data: dict)`
     - `patch_collection(conn, slug: str, data: dict)`
     - `list_size_charts(conn)`
     - `get_size_chart(conn, chart_id: int)`
     - `create_size_chart(conn, data: dict, measurements: list)`
     - `put_size_chart_measurements(conn, chart_id: int, measurements: list)`
     - `list_products(conn, status: str | None, collection: str | None, limit: int, offset: int)`
     - `get_product(conn, code: str)`
     - `create_product(conn, data: dict)`
     - `patch_product(conn, code: str, data: dict)`
     - `list_variants(conn, product_code: str)`
     - `create_variant(conn, product_code: str, color_code: str, size_code: str)`
     - `patch_variant(conn, sku: str, data: dict)`
     - `list_product_media(conn, product_code: str)`
     - `attach_product_media(conn, product_code: str, media_asset_id: int, role: str | None, position: int, color_code: str | None)`
     - `detach_product_media(conn, product_code: str, media_id: int)`
     - `create_media_asset(conn, data: dict)`
     - `list_media_assets(conn, limit: int, offset: int)`
     - `get_media_asset_by_id(conn, media_asset_id: int)`
     - `find_media_by_checksum(conn, checksum: str)`
     - `is_media_in_use_by_published_products(conn, media_asset_id: int)`
     - `delete_media_asset_record(conn, media_asset_id: int)`
2. In `backend/api/app/routers/admin/catalog.py`:
   - Refactor to act purely as an HTTP controller delegating SQL operations and domain logic to `catalog_service.py`.
   - Preserve all route paths, status codes, OpenAPI metadata, request/response models, and error behaviors (`ApiError`, 404, 409, 422, etc.).
   - Use `%s` placeholders in any SQL queries.
3. Tests:
   - Create `backend/api/tests/admin/test_catalog_service.py` to test service functions.
   - Run full test suite (`pytest backend/api/tests/ -m "not e2e" -q`) and ensure 100% pass rate.
4. Do NOT execute git commit or git push. Leave changes in working tree.
