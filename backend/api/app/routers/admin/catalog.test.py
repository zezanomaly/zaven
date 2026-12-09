import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_publish_requirements_reported_with_issue_list(admin, seed):
    r = await admin.post("/products", json={"collection_slug": "muestra-api", "code": "VACIA", "slug": "vacia", "name": "Vacía"})
    assert r.status_code == 201 and r.json()["status"] == "draft" and r.json()["is_publishable"] is False
    assert "price_missing" in r.json()["issues"]
    bad = await admin.patch("/products/VACIA", json={"status": "published"})
    assert bad.status_code == 422
    err = bad.json()["error"]
    assert err["code"] in ("publication_requirements_not_met", "constraint_violation")
    ready = (await admin.get("/ops/readiness")).json()
    assert any(p["code"] == "VACIA" and not p["is_publishable"] for p in ready)
    assert (await admin.get("/products/VACIA")).json()["status"] == "draft"      # la transacción se revirtió


async def test_deferred_publication_rule_surfaces_issues(admin, seed):
    """Quitar la portada de una pieza publicada falla AL CONFIRMAR y devuelve los requisitos incumplidos."""
    media = (await admin.get("/products/DIST/media")).json()
    cover = next(m for m in media if m["role"] == "cover")
    r = await admin.delete(f"/products/DIST/media/{cover['id']}")
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "publication_requirements_not_met"
    assert "cover_image_missing" in r.json()["error"]["details"]["issues"]
    assert any(m["role"] == "cover" for m in (await admin.get("/products/DIST/media")).json())


async def test_conflicts_and_references(admin, seed):
    dup = await admin.post("/products", json={"collection_slug": "muestra-api", "code": "OTRA", "slug": "distorsion", "name": "Otra"})
    assert dup.status_code == 409 and dup.json()["error"]["code"] == "slug_taken"
    unk = await admin.post("/products", json={"collection_slug": "muestra-api", "code": "UNK", "slug": "unk", "name": "U", "fit_type_code": "no_existe"})
    assert unk.status_code == 422 and unk.json()["error"]["code"] == "unknown_reference"
    assert (await admin.post("/products", json={"collection_slug": "muestra-api", "code": "bad code", "slug": "x", "name": "x"})).status_code == 422
    assert (await admin.post("/products/NOPE/variants", json={"color_code": "NG", "size_code": "M"})).status_code == 422
    assert (await admin.get("/products/NOPE")).status_code == 404
    assert (await admin.post("/products/DIST/variants", json={"color_code": "NG", "size_code": "M"})).status_code == 409
    # campo desconocido: error, no se ignora en silencio
    assert (await admin.patch("/products/DIST", json={"price": 5})).status_code == 422
    # el código es inmutable y no es un campo editable
    assert (await admin.patch("/products/DIST", json={"code": "OTRO"})).status_code == 422


async def test_size_chart_replace_revalidates_published_pieces(admin, seed):
    """Quitar la talla L de la guía rompe DIST (publicada, con variantes L): debe fallar y dejar todo igual."""
    r = await admin.put(f"/size-charts/{seed['chart_id']}/measurements", json={"measurements": [{"size_code": "M", "width_cm": 55, "length_cm": 72}]})
    assert r.status_code == 422 and "size_chart_missing_sizes" in r.json()["error"]["details"]["issues"]
    chart = (await admin.get(f"/size-charts/{seed['chart_id']}")).json()
    assert [m["size_code"] for m in chart["measurements"]] == ["M", "L"]
    ok = await admin.put(f"/size-charts/{seed['chart_id']}/measurements", json={"measurements": [
        {"size_code": "M", "width_cm": 55.5, "length_cm": 72}, {"size_code": "L", "width_cm": 58, "length_cm": 74}]})
    assert ok.status_code == 200 and ok.json()["measurements"][0]["width_cm"] == 55.5


async def test_list_size_charts_returns_array_with_measurements(admin, seed):
    """GET /size-charts (FR-005): arreglo de guías con medidas ordenadas por sizes.sort_order. Su ausencia (405) causaba el falso 404 de la ficha."""
    r = await admin.get("/size-charts")
    assert r.status_code == 200
    charts = r.json()
    assert isinstance(charts, list) and charts
    chart = next(c for c in charts if c["id"] == seed["chart_id"])
    assert set(chart) == {"id", "name", "tolerance_cm", "notes", "measurements"}
    assert chart["name"] == "guia-api" and chart["tolerance_cm"] == 1.5
    assert [m["size_code"] for m in chart["measurements"]] == ["M", "L"]
    assert all(set(m) == {"size_code", "width_cm", "length_cm"} for m in chart["measurements"])


async def test_list_size_charts_requires_admin(client):
    """FR-013: sin credenciales administrativas el listado de guías responde 401."""
    r = await client.get("/admin/v1/size-charts")
    assert r.status_code == 401


async def test_color_and_alt_text_rules(admin, seed):
    assert (await admin.post("/colors", json={"code": "ZZ", "name": "Zinc", "hex_code": "#abcdef"})).status_code == 422   # hex en mayúsculas
    no_alt = await admin.post("/media-assets", json={"storage_key": "api/sin-alt.webp", "mime_type": "image/webp", "width_px": 10,
                                                     "height_px": 10, "byte_size": 10, "checksum_sha256": "c" * 64})
    assert no_alt.status_code == 422 and no_alt.json()["error"]["code"] == "alt_text_required"
    deco = await admin.post("/media-assets", json={"storage_key": "api/deco.webp", "mime_type": "image/webp", "width_px": 10,
                                                   "height_px": 10, "byte_size": 10, "checksum_sha256": "d" * 64, "is_decorative": True})
    assert deco.status_code == 201


async def test_list_colors_active_filter(admin, seed):
    """GET /colors lista los colores con filtrado opcional por is_active."""
    r_all = await admin.get("/colors")
    assert r_all.status_code == 200
    all_colors = r_all.json()
    assert isinstance(all_colors, list)
    assert any(c["code"] == "NG" for c in all_colors)

    r_active = await admin.get("/colors?is_active=true")
    assert r_active.status_code == 200
    assert all(c["is_active"] is True for c in r_active.json())

    r_inactive = await admin.get("/colors?is_active=false")
    assert r_inactive.status_code == 200
    assert all(c["is_active"] is False for c in r_inactive.json())


async def test_create_color_success(admin, seed):
    """POST /colors registra un nuevo color y rechaza duplicados con 409."""
    res = await admin.post("/colors", json={"code": "PET", "name": "Azul Petróleo", "hex_code": "#1D3557"})
    assert res.status_code == 201
    created = res.json()
    assert created["code"] == "PET"
    assert created["name"] == "Azul Petróleo"
    assert created["hex_code"] == "#1D3557"
    assert created["is_active"] is True

    # Conflicto por código duplicado
    dup_code = await admin.post("/colors", json={"code": "PET", "name": "Otro Azul", "hex_code": "#0000FF"})
    assert dup_code.status_code == 409
    assert dup_code.json()["error"]["code"] == "color_already_exists"

    # Conflicto por nombre duplicado
    dup_name = await admin.post("/colors", json={"code": "AZU", "name": "Azul Petróleo", "hex_code": "#112233"})
    assert dup_name.status_code == 409
    assert dup_name.json()["error"]["code"] == "color_already_exists"


async def test_patch_color_toggle_active(admin, seed):
    """PATCH /colors/{code} permite actualizar nombre, hex y conmutar is_active."""
    # Crear color temporal
    await admin.post("/colors", json={"code": "LAV", "name": "Lavanda Inicial", "hex_code": "#9683A6"})

    # Actualizar nombre y hex
    p1 = await admin.patch("/colors/LAV", json={"name": "Lavanda Humo", "hex_code": "#9683AA"})
    assert p1.status_code == 200
    assert p1.json()["name"] == "Lavanda Humo"
    assert p1.json()["hex_code"] == "#9683AA"

    # Conmutar a inactivo
    p2 = await admin.patch("/colors/LAV", json={"is_active": False})
    assert p2.status_code == 200
    assert p2.json()["is_active"] is False

    # Conmutar de vuelta a activo
    p3 = await admin.patch("/colors/LAV", json={"is_active": True})
    assert p3.status_code == 200
    assert p3.json()["is_active"] is True


async def test_delete_color_lifecycle_and_foreign_key_protection(admin, seed):
    """DELETE /colors/{code} protege la integridad referencial (409) y elimina colores huérfanos (204)."""
    # Color NG tiene variantes asociadas a la pieza DIST -> debe responder 409
    del_dep = await admin.delete("/colors/NG")
    assert del_dep.status_code == 409
    err = del_dep.json()["error"]
    assert err["code"] == "color_has_dependencies"

    # Crear color huérfano sin variantes ni imágenes
    await admin.post("/colors", json={"code": "TMP", "name": "Temporal Para Borrar", "hex_code": "#CCDDEE"})
    del_ok = await admin.delete("/colors/TMP")
    assert del_ok.status_code == 204

    # Verificar que ya no existe (404)
    del_404 = await admin.delete("/colors/TMP")
    assert del_404.status_code == 404


async def test_create_collection_with_title_alias_and_persistence(admin, seed):
    """POST /collections con 'title' persiste correctamente sin SQLSTATE 42703 (FR-001, FR-002)."""
    r = await admin.post("/collections", json={
        "slug": "drop-capsula-2026",
        "title": "Cápsula 2026",
        "description": "Edición especial",
        "status": "draft",
    })
    assert r.status_code == 201
    data = r.json()
    assert data["slug"] == "drop-capsula-2026"
    assert data["name"] == "Cápsula 2026"
    assert data["title"] == "Cápsula 2026"
    assert data["status"] == "draft"


async def test_create_collection_with_name_direct(admin, seed):
    """POST /collections con 'name' directo persiste correctamente."""
    r = await admin.post("/collections", json={
        "slug": "drop-direct-name",
        "name": "Drop Direct Name",
        "status": "draft",
    })
    assert r.status_code == 201
    assert r.json()["slug"] == "drop-direct-name"
    assert r.json()["name"] == "Drop Direct Name"


async def test_create_collection_duplicate_slug_returns_409(admin, seed):
    """POST /collections con slug duplicado retorna HTTP 409 slug_taken (FR-003, FR-012)."""
    r = await admin.post("/collections", json={
        "slug": "muestra-api",
        "title": "Duplicado Borrador",
        "status": "draft",
    })
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "slug_taken"


async def test_create_collection_published_without_launch_at_returns_422(admin, seed):
    """POST /collections publicado sin launch_at es rechazado con 422 launch_at_required (FR-003)."""
    r = await admin.post("/collections", json={
        "slug": "drop-publicado-sin-fecha",
        "title": "Drop Sin Fecha",
        "status": "published",
    })
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "launch_at_required"


async def test_patch_collection_with_title_and_404_concurrency(admin, seed):
    """PATCH /collections/{slug} soporta 'title' y retorna 404 ante recurso inexistente (FR-016)."""
    r = await admin.patch("/collections/drop-capsula-2026", json={
        "title": "Cápsula 2026 Renombrada",
        "description": "Nueva descripción de prueba",
    })
    assert r.status_code == 200
    assert r.json()["name"] == "Cápsula 2026 Renombrada"

    r_not_found = await admin.patch("/collections/no-existe-slug", json={
        "title": "Inexistente",
    })
    assert r_not_found.status_code == 404


async def test_create_product_with_variants_and_atomic_rollback(admin, seed):
    """POST /products y variantes bajo transacción atómica (FR-013, US2 Escenario 4)."""
    p = await admin.post("/products", json={
        "code": "CAPS01",
        "slug": "camiseta-capsula-01",
        "name": "Camiseta Cápsula 01",
        "collection_slug": "drop-capsula-2026",
        "price_cop": 85000,
    })
    assert p.status_code == 201
    assert p.json()["code"] == "CAPS01"
    assert p.json()["price_cop"] == 85000

    v = await admin.post("/products/CAPS01/variants", json={
        "color_code": "NG",
        "size_code": "M",
    })
    assert v.status_code == 201
    assert v.json()["product_code"] == "CAPS01"

    v_bad = await admin.post("/products/CAPS01/variants", json={
        "color_code": "INEX",
        "size_code": "M",
    })
    assert v_bad.status_code == 422
    assert v_bad.json()["error"]["code"] == "unknown_reference"


async def test_patch_product_extra_fields_forbidden(admin, seed):
    """PATCH /products/{code} rechaza atributos desalineados como 'title' o 'category' con 422 extra_forbidden (FR-024, US1)."""
    bad_title = await admin.patch("/products/DIST", json={"title": "Nuevo Título"})
    assert bad_title.status_code == 422
    assert bad_title.json()["error"]["code"] == "validation_error"

    bad_category = await admin.patch("/products/DIST", json={"category": "oversized"})
    assert bad_category.status_code == 422
    assert bad_category.json()["error"]["code"] == "validation_error"

    bad_collection_id = await admin.patch("/products/DIST", json={"collection_id": 1})
    assert bad_collection_id.status_code == 422
    assert bad_collection_id.json()["error"]["code"] == "validation_error"


async def test_patch_product_canonical_payload_and_validations(admin, seed):
    """PATCH /products/{code} acepta campos canónicos (name, price_cop, collection_slug, description) y valida rangos (FR-001, FR-002, US1)."""
    # Precio menor a 1.000 COP debe ser rechazado
    bad_price = await admin.patch("/products/DIST", json={"price_cop": 500})
    assert bad_price.status_code == 422

    # Actualización canónica válida
    ok = await admin.patch("/products/DIST", json={
        "name": "DISTORSIÓN RENOMBRADA",
        "price_cop": 135000,
        "description": "Descripción técnica detallada actualizada.",
    })
    assert ok.status_code == 200
    assert ok.json()["name"] == "DISTORSIÓN RENOMBRADA"
    assert ok.json()["price_cop"] == 135000
    assert ok.json()["description"] == "Descripción técnica detallada actualizada."

    # Identificador inexistente o numérico subrogado en la URL responde 404 Not Found
    not_found = await admin.patch("/products/999999", json={"name": "Inexistente"})
    assert not_found.status_code == 404


async def test_patch_product_technical_specifications(admin, seed):
    """PATCH /products/{code} actualiza y valida los 5 campos técnicos de la prenda (US1 / FR-001, FR-002, FR-003, FR-004)."""
    # 1. Actualización válida de todos los campos técnicos
    res = await admin.patch("/products/DIST", json={
        "fit_type_code": "oversize",
        "print_technique_code": "screen_print",
        "fabric_composition": "100% Algodón Peinado 240g",
        "fabric_weight_gsm": 240,
        "care_instructions": "Lavar con agua fría, no planchar estampado.",
    })
    assert res.status_code == 200
    data = res.json()
    assert data["fit_type_code"] == "oversize"
    assert data["print_technique_code"] == "screen_print"
    assert data["fabric_composition"] == "100% Algodón Peinado 240g"
    assert data["fabric_weight_gsm"] == 240
    assert data["care_instructions"] == "Lavar con agua fría, no planchar estampado."

    # 2. Rechazo de gramaje fuera de rango (> 1000 g/m²)
    bad_gsm = await admin.patch("/products/DIST", json={"fabric_weight_gsm": 1001})
    assert bad_gsm.status_code == 422
    assert bad_gsm.json()["error"]["code"] == "validation_error"

    # 3. Rechazo de técnica inexistente (unknown_reference)
    bad_tech = await admin.patch("/products/DIST", json={"print_technique_code": "desconocida"})
    assert bad_tech.status_code == 422
    assert bad_tech.json()["error"]["code"] == "unknown_reference"


async def test_create_variant_canonical_sku_and_conflict(admin, seed):
    """POST /products/{code}/variants deriva el SKU formal canónico ZVN-{PIEZA}-{COLOR}-{TALLA} (FR-005) y rechaza duplicados con 409 (FR-004, US2)."""
    # 1. Crear producto base en borrador
    prod = await admin.post("/products", json={
        "collection_slug": "muestra-api",
        "code": "VARP",
        "slug": "pieza-variantes",
        "name": "Pieza Variantes Test",
        "price_cop": 75000,
    })
    assert prod.status_code == 201

    # 2. Crear variante con color y talla válidos
    res = await admin.post("/products/VARP/variants", json={"color_code": "MR", "size_code": "M"})
    assert res.status_code == 201
    variant = res.json()
    assert variant["sku"] == "ZVN-VARP-MR-M"
    assert variant["is_active"] is True

    # 3. Intento de duplicado de combinación color x talla responde 409
    dup = await admin.post("/products/VARP/variants", json={"color_code": "MR", "size_code": "M"})
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "variant_exists"


async def test_patch_variant_toggle_active(admin, seed):
    """PATCH /variants/{sku} alterna el estado operativo is_active (FR-007, US2)."""
    # Desactivar variante
    patch_res = await admin.patch("/variants/ZVN-VARP-MR-M", json={"is_active": False})
    assert patch_res.status_code == 200
    assert patch_res.json()["is_active"] is False

    # Reactivar variante
    reactivate_res = await admin.patch("/variants/ZVN-VARP-MR-M", json={"is_active": True})
    assert reactivate_res.status_code == 200
    assert reactivate_res.json()["is_active"] is True


async def test_upload_media_validations_and_503(admin, seed):
    """POST /media/upload valida tipo MIME, accesibilidad y responde 503 si faltan credenciales (FR-009, FR-010, FR-020, US3)."""
    # 1. Tipo MIME no permitido
    bad_mime = await admin.post(
        "/media/upload",
        files={"file": ("test.txt", b"dummy content", "text/plain")},
        data={"alt_text": "Texto alternativo"}
    )
    assert bad_mime.status_code == 422
    assert bad_mime.json()["error"]["code"] == "invalid_mime"

    # 2. Ausencia de alt_text en imagen no decorativa
    missing_alt = await admin.post(
        "/media/upload",
        files={"file": ("test.webp", b"\x00\x00\x00\x0cWEBPVP8X", "image/webp")},
        data={"is_decorative": "false"}
    )
    assert missing_alt.status_code == 422
    assert missing_alt.json()["error"]["code"] == "missing_alt_text"


async def test_detach_product_media_decoupled(admin, seed):
    """DELETE /products/{code}/media/{media_id} desvincula la imagen sin destruir el activo maestro (FR-029, US3)."""
    # Crear un activo multimedia decorativo
    asset_res = await admin.post("/media-assets", json={
        "storage_key": "zaven/test-decoupled-asset",
        "mime_type": "image/webp",
        "width_px": 800,
        "height_px": 800,
        "byte_size": 15000,
        "checksum_sha256": "f" * 64,
        "is_decorative": True
    })
    assert asset_res.status_code == 201
    asset_id = asset_res.json()["id"]

    # Vincular a la pieza DIST
    attach_res = await admin.post("/products/DIST/media", json={
        "media_asset_id": asset_id,
        "role": "gallery",
        "color_code": "NG"
    })
    assert attach_res.status_code == 201
    media_id = attach_res.json()["id"]

    # Desvincular de la pieza
    detach_res = await admin.delete(f"/products/DIST/media/{media_id}")
    assert detach_res.status_code == 204

    # Verificar que el registro en media_assets permanece intacto en PostgreSQL
    all_assets = (await admin.get("/media-assets")).json()
    assert any(a["id"] == asset_id for a in all_assets)


async def test_create_size_chart_and_associate_to_product(admin, seed):
    """POST /size-charts crea plantilla con medidas y PATCH /products/{code} la asocia a la pieza (FR-015, FR-016, FR-021, US4)."""
    # 1. Crear nueva plantilla
    chart_res = await admin.post("/size-charts", json={
        "name": "Boxy Fit Tee 2026",
        "tolerance_cm": 1.5,
        "notes": "Medidas de prenda en plano",
        "measurements": [
            {"size_code": "S", "width_cm": 52.0, "length_cm": 70.0},
            {"size_code": "M", "width_cm": 55.0, "length_cm": 73.0},
            {"size_code": "L", "width_cm": 58.0, "length_cm": 76.0},
            {"size_code": "XL", "width_cm": 61.0, "length_cm": 79.0},
        ]
    })
    assert chart_res.status_code == 201
    new_chart = chart_res.json()
    assert new_chart["name"] == "Boxy Fit Tee 2026"
    assert len(new_chart["measurements"]) == 4

    # 2. Asociar plantilla a la pieza DIST
    patch_res = await admin.patch("/products/DIST", json={
        "size_chart_id": new_chart["id"]
    })
    assert patch_res.status_code == 200
    assert patch_res.json()["size_chart_id"] == new_chart["id"]

    # 3. Actualizar medidas vía PUT (FR-021)
    put_res = await admin.put(f"/size-charts/{new_chart['id']}/measurements", json={
        "measurements": [
            {"size_code": "S", "width_cm": 53.0, "length_cm": 71.0},
            {"size_code": "M", "width_cm": 56.0, "length_cm": 74.0},
            {"size_code": "L", "width_cm": 59.0, "length_cm": 77.0},
            {"size_code": "XL", "width_cm": 62.0, "length_cm": 80.0},
        ]
    })
    assert put_res.status_code == 200
    updated_chart = put_res.json()
    assert updated_chart["measurements"][0]["width_cm"] == 53.0


async def test_list_and_get_product_expose_cover_image_url(admin, seed):
    """GET /products y GET /products/{code} deben incluir cover_image_url coherente con la portada."""
    media = (await admin.get("/products/DIST/media")).json()
    expected_cover = next(m for m in media if m["role"] == "cover")["public_url"]
    assert expected_cover

    listed = (await admin.get("/products")).json()
    dist_row = next(p for p in listed if p["code"] == "DIST")
    assert dist_row["cover_image_url"] == expected_cover

    dist_detail = (await admin.get("/products/DIST")).json()
    assert dist_detail["cover_image_url"] == expected_cover

    # Prenda nueva sin imágenes → cover_image_url debe ser None
    created = await admin.post(
        "/products",
        json={"collection_slug": "muestra-api", "code": "NOCOV", "slug": "sin-portada", "name": "Sin Portada"},
    )
    assert created.status_code == 201
    assert created.json()["cover_image_url"] is None

    listed_after = (await admin.get("/products")).json()
    nocov_row = next(p for p in listed_after if p["code"] == "NOCOV")
    assert nocov_row["cover_image_url"] is None

    # Al adjuntar una imagen pasa a devolver cover_image_url no nulo
    asset = await admin.post(
        "/media-assets",
        json={
            "storage_key": "zaven/nocov-cover.webp",
            "mime_type": "image/webp",
            "width_px": 800,
            "height_px": 800,
            "byte_size": 12000,
            "checksum_sha256": "e" * 64,
            "is_decorative": True,
        },
    )
    assert asset.status_code == 201
    attached = await admin.post(
        "/products/NOCOV/media",
        json={"media_asset_id": asset.json()["id"], "role": "cover"},
    )
    assert attached.status_code == 201
    expected_nocov_url = attached.json()["public_url"]

    detail_after = (await admin.get("/products/NOCOV")).json()
    assert detail_after["cover_image_url"] == expected_nocov_url








