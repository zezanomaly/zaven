"""Servicio de dominio y acceso a datos del catálogo."""
from __future__ import annotations

import json
import logging
from typing import Any, Sequence

from psycopg import IntegrityError, sql

from ..errors import ApiError
from ..sqlutil import TABLE_COLUMNS, fetch_all, fetch_one, insert_row, update_row

log_audit = logging.getLogger("zaven.audit")


def not_found(what: str) -> ApiError:
    return ApiError(404, "not_found", f"{what} no encontrado.")


async def lookup_id(conn: Any, table: str, col: str, value: Any, what: str) -> int:
    """Resuelve un código/slug a su id. table y col son constantes del código, no de la entrada."""
    q = sql.SQL("SELECT id FROM zaven.{} WHERE {} = %s").format(sql.Identifier(table), sql.Identifier(col))
    row = await fetch_one(conn, q, [value])
    if not row:
        raise ApiError(422, "unknown_reference", f"No existe {what}: {value}.")
    return row["id"]

PRODUCT_SELECT = """
SELECT p.code, p.slug, p.name, p.collection_id, c.slug AS collection_slug, p.status, p.concept_summary, p.description, p.price_cop,
       p.sort_order, p.category_id, cat.code AS category_code, cat.name AS category, p.fit_type_id, ft.code AS fit_type_code, p.print_technique_id, pt.code AS print_technique_code, p.print_placement,
       p.fabric_composition_id, COALESCE(p.fabric_composition, fc.name) AS fabric_composition, p.fabric_weight_gsm, p.care_instructions, p.size_chart_id, p.specs_verified_at,
       r.is_publishable, r.issues, cover.storage_key AS cover_storage_key, p.created_at, p.updated_at
  FROM zaven.products p
  JOIN zaven.collections c ON c.id = p.collection_id
  JOIN zaven.v_admin_product_readiness r ON r.product_id = p.id
  LEFT JOIN zaven.categories cat ON cat.id = p.category_id
  LEFT JOIN zaven.fit_types ft ON ft.id = p.fit_type_id
  LEFT JOIN zaven.print_techniques pt ON pt.id = p.print_technique_id
  LEFT JOIN zaven.fabric_compositions fc ON fc.id = p.fabric_composition_id
  LEFT JOIN LATERAL (
    SELECT ma.storage_key
      FROM zaven.product_media pm
      JOIN zaven.media_assets ma ON ma.id = pm.media_asset_id
     WHERE pm.product_id = p.id
     ORDER BY CASE WHEN pm.role = 'cover' THEN 0 ELSE 1 END,
              pm.color_id NULLS FIRST,
              pm.position,
              pm.id
     LIMIT 1
  ) cover ON true
"""

VARIANT_SELECT = """SELECT sku, product_code, product_name, collection_slug, size_code, color_code, is_active, on_hand,
                           low_stock_threshold, availability_status, last_movement_at
                      FROM zaven.v_admin_inventory"""

MEDIA_SELECT = """SELECT pm.id, pm.media_asset_id, ma.storage_key, ma.alt_text, ma.mime_type, ma.width_px, ma.height_px,
                         pm.role, pm.position, c.code AS color_code
                    FROM zaven.product_media pm
                    JOIN zaven.media_assets ma ON ma.id = pm.media_asset_id
                    LEFT JOIN zaven.colors c ON c.id = pm.color_id"""


# ------------------------------------------------------------------ helpers de dominio

async def _chart(conn: Any, chart_id: int) -> dict[str, Any] | None:
    chart = await fetch_one(conn, "SELECT id, name, tolerance_cm, notes FROM zaven.size_charts WHERE id = %s", [chart_id])
    if not chart:
        return None
    chart["measurements"] = await fetch_all(
        conn,
        """SELECT s.code AS size_code, m.width_cm, m.length_cm
             FROM zaven.size_chart_measurements m JOIN zaven.sizes s ON s.id = m.size_id
            WHERE m.size_chart_id = %s ORDER BY s.sort_order""",
        [chart_id],
    )
    return chart


async def _upsert_measurements(conn: Any, chart_id: int, items: Sequence[Any]) -> None:
    seen: set[int] = set()
    for m in items:
        size_code = m["size_code"] if isinstance(m, dict) else m.size_code
        width_cm = m["width_cm"] if isinstance(m, dict) else m.width_cm
        length_cm = m["length_cm"] if isinstance(m, dict) else m.length_cm
        size_id = await lookup_id(conn, "sizes", "code", size_code, "la talla")
        if size_id in seen:
            raise ApiError(422, "duplicate_size", f"La talla {size_code} está repetida.")
        seen.add(size_id)
        await conn.execute(
            """INSERT INTO zaven.size_chart_measurements (size_chart_id, size_id, width_cm, length_cm)
               VALUES (%s, %s, %s, %s)
               ON CONFLICT (size_chart_id, size_id) DO UPDATE SET width_cm = EXCLUDED.width_cm, length_cm = EXCLUDED.length_cm""",
            [chart_id, size_id, width_cm, length_cm],
        )
    await conn.execute(
        "DELETE FROM zaven.size_chart_measurements WHERE size_chart_id = %s AND size_id <> ALL(%s)",
        [chart_id, list(seen)],
    )


def _format_product_row(row: dict[str, Any]) -> dict[str, Any]:
    """Proyecta cover_image_url desde cover_storage_key y descarta la clave cruda antes de validar ProductOut."""
    out = dict(row)
    cover_storage_key = out.pop("cover_storage_key", None)
    out["cover_image_url"] = resolve_media_public_url(cover_storage_key)
    return out


async def _product(conn: Any, code: str) -> dict[str, Any] | None:
    row = await fetch_one(conn, PRODUCT_SELECT + " WHERE p.code = %s", [code])
    return _format_product_row(row) if row else None


async def _resolve_ref_field(
    conn: Any,
    out: dict[str, Any],
    *,
    id_key: str,
    code_key: str,
    table: str,
    label: str,
    error_prefix: str,
    current_id: int | None = None,
) -> None:
    """Resuelve de forma atómica y segura un par dual (*_id / *_code) para fit_types o print_techniques."""
    has_id = id_key in out
    has_code = code_key in out
    if not has_id and not has_code:
        return

    raw_id = out.get(id_key)
    raw_code = out.pop(code_key, None)
    clean_code = raw_code.strip() if isinstance(raw_code, str) else raw_code
    if clean_code == "":
        clean_code = None

    # Caso 1: limpieza explícita (al menos una clave presente y ambas None/vacías)
    if raw_id is None and clean_code is None:
        out[id_key] = None
        return

    q_by_id = sql.SQL("SELECT id, is_active FROM zaven.{} WHERE id = %s").format(sql.Identifier(table))
    q_by_code = sql.SQL("SELECT id, is_active FROM zaven.{} WHERE code = %s").format(sql.Identifier(table))

    resolved_row: dict[str, Any] | None = None
    if raw_id is not None:
        id_row = await fetch_one(conn, q_by_id, [raw_id])
        if not id_row:
            raise ApiError(
                404,
                f"{error_prefix}_not_found",
                f"La referencia seleccionada para {label} no existe en el catálogo.",
            )
        if clean_code is not None:
            code_row = await fetch_one(conn, q_by_code, [clean_code])
            if not code_row:
                raise ApiError(
                    404,
                    f"{error_prefix}_not_found",
                    f"La referencia seleccionada para {label} no existe en el catálogo.",
                )
            if int(code_row["id"]) != int(id_row["id"]):
                raise ApiError(
                    422,
                    "reference_conflict",
                    f"El identificador y el código enviados para {label} no coinciden con la misma opción del catálogo.",
                )
        resolved_row = id_row
    else:
        code_row = await fetch_one(conn, q_by_code, [clean_code])
        if not code_row:
            raise ApiError(
                404,
                f"{error_prefix}_not_found",
                f"La referencia seleccionada para {label} no existe en el catálogo.",
            )
        resolved_row = code_row

    resolved_id = int(resolved_row["id"])
    is_active = resolved_row.get("is_active", True)
    if is_active is False and (current_id is None or int(current_id) != resolved_id):
        raise ApiError(
            422,
            f"{error_prefix}_inactive",
            f"La opción seleccionada para {label} se encuentra inactiva o fuera de vigencia.",
        )

    out[id_key] = resolved_id


async def _resolve_product_refs(
    conn: Any,
    data: dict[str, Any],
    *,
    current_product: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Traduce códigos legibles (colección, categoría, corte, técnica, verificación) a columnas y descarta auxiliares."""
    out = dict(data)
    if "collection_id" in out and out["collection_id"] is not None:
        col_id = out["collection_id"]
        valid = await fetch_one(conn, "SELECT id FROM zaven.collections WHERE id = %s", [col_id])
        if not valid:
            raise ApiError(404, "collection_not_found", f"La colección con ID {col_id} no existe.")
        out["collection_id"] = col_id
        out.pop("collection_slug", None)
    elif "collection_slug" in out and out["collection_slug"] is not None:
        out["collection_id"] = await lookup_id(conn, "collections", "slug", out.pop("collection_slug"), "la colección")
    elif "collection_slug" in out and out["collection_slug"] is None:
        out.pop("collection_slug")

    if "category_code" in out:
        code = out.pop("category_code")
        out["category_id"] = None if code is None else await lookup_id(conn, "categories", "code", code, "la categoría")
    if "category_id" in out and out["category_id"] is not None:
        cat_id = out["category_id"]
        valid = await fetch_one(conn, "SELECT id FROM zaven.categories WHERE id = %s", [cat_id])
        if not valid:
            raise ApiError(404, "category_not_found", f"La categoría con ID {cat_id} no existe.")

    await _resolve_ref_field(
        conn,
        out,
        id_key="fit_type_id",
        code_key="fit_type_code",
        table="fit_types",
        label="Corte / Fit",
        error_prefix="fit_type",
        current_id=current_product.get("fit_type_id") if current_product else None,
    )
    await _resolve_ref_field(
        conn,
        out,
        id_key="print_technique_id",
        code_key="print_technique_code",
        table="print_techniques",
        label="Técnica de Impresión Gráfica",
        error_prefix="print_technique",
        current_id=current_product.get("print_technique_id") if current_product else None,
    )
    if "fabric_composition_id" in out and out["fabric_composition_id"] is not None:
        fc_id = out["fabric_composition_id"]
        valid = await fetch_one(conn, "SELECT id, name FROM zaven.fabric_compositions WHERE id = %s", [fc_id])
        if not valid:
            raise ApiError(404, "fabric_composition_not_found", f"La composición con ID {fc_id} no existe.")
        if not out.get("fabric_composition") and isinstance(valid, dict) and valid.get("name"):
            out["fabric_composition"] = valid["name"]

    if "specs_verified" in out:
        verified = out.pop("specs_verified")
        out["specs_verified_at"] = "now" if verified else None

    # Descartar atributos auxiliares no persistibles en zaven.products
    valid_cols = TABLE_COLUMNS.get("products", set())
    if valid_cols:
        out = {k: v for k, v in out.items() if k in valid_cols or k == "specs_verified_at"}
    return out


async def _set_verified(conn: Any, row_id: int, data: dict[str, Any]) -> dict[str, Any]:
    if data.get("specs_verified_at") == "now":
        data = {k: v for k, v in data.items() if k != "specs_verified_at"}
        await conn.execute("UPDATE zaven.products SET specs_verified_at = now() WHERE id = %s", [row_id])
    return data


# ------------------------------------------------------------------ referencias

async def get_reference_data(conn: Any) -> dict[str, list[dict[str, Any]]]:
    return {
        "sizes": await fetch_all(conn, "SELECT code, label, sort_order FROM zaven.sizes ORDER BY sort_order"),
        "colors": await fetch_all(conn, "SELECT code, name, hex_code, is_active FROM zaven.colors ORDER BY name"),
        "fit_types": await fetch_all(conn, "SELECT code, name FROM zaven.fit_types ORDER BY name"),
        "print_techniques": await fetch_all(conn, "SELECT code, name FROM zaven.print_techniques ORDER BY name"),
    }


async def list_colors(conn: Any, is_active: bool | None = None) -> list[dict[str, Any]]:
    if is_active is not None:
        return await fetch_all(
            conn,
            "SELECT code, name, hex_code, is_active FROM zaven.colors WHERE is_active = %s ORDER BY name",
            [is_active],
        )
    return await fetch_all(
        conn,
        "SELECT code, name, hex_code, is_active FROM zaven.colors ORDER BY name",
    )


async def create_color(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
    row = await insert_row(conn, "colors", data)
    return {k: row[k] for k in ("code", "name", "hex_code", "is_active") if k in row}


async def patch_color(conn: Any, code: str, data: dict[str, Any]) -> dict[str, Any]:
    row = await update_row(conn, "colors", "code", code, data)
    if not row:
        raise not_found("Color")
    return {k: row[k] for k in ("code", "name", "hex_code", "is_active") if k in row}


async def delete_color(conn: Any, code: str) -> None:
    existing = await fetch_one(conn, "SELECT id FROM zaven.colors WHERE code = %s", [code])
    if not existing:
        raise not_found("Color")
    await conn.execute("DELETE FROM zaven.colors WHERE code = %s", [code])


async def create_fit_type(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
    return await insert_row(conn, "fit_types", data)


async def create_print_technique(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
    return await insert_row(conn, "print_techniques", data)


# ------------------------------------------------------------------ catálogos dinámicos

CATALOG_TABLE_MAP: dict[str, str] = {
    "categories": "categories",
    "fit-types": "fit_types",
    "print-techniques": "print_techniques",
    "fabric-compositions": "fabric_compositions",
}


def _resolve_catalog_table(catalog_slug: str) -> str:
    table = CATALOG_TABLE_MAP.get(catalog_slug)
    if not table:
        raise ApiError(404, "catalog_not_found", f"Catálogo de referencia '{catalog_slug}' no encontrado.")
    return table


async def list_reference_items(
    conn: Any,
    catalog_slug: str,
    is_active: bool | None = None,
) -> list[dict[str, Any]]:
    table = _resolve_catalog_table(catalog_slug)
    has_sort_order = table == "categories"

    cols_sql = sql.SQL("id, code, name, sort_order, is_active, updated_at") if has_sort_order else sql.SQL("id, code, name, NULL::smallint AS sort_order, is_active, updated_at")
    order_sql = sql.SQL("ORDER BY sort_order ASC, name ASC, id ASC") if has_sort_order else sql.SQL("ORDER BY name ASC, id ASC")

    if is_active is not None:
        q = sql.SQL("SELECT {} FROM zaven.{} WHERE is_active = %s {}").format(
            cols_sql,
            sql.Identifier(table),
            order_sql,
        )
        return await fetch_all(conn, q, [is_active])

    q = sql.SQL("SELECT {} FROM zaven.{} {}").format(
        cols_sql,
        sql.Identifier(table),
        order_sql,
    )
    return await fetch_all(conn, q)


async def create_reference_item(
    conn: Any,
    catalog_slug: str,
    data: dict[str, Any],
) -> dict[str, Any]:
    table = _resolve_catalog_table(catalog_slug)
    clean_data = dict(data)
    if table != "categories":
        clean_data.pop("sort_order", None)

    try:
        row = await insert_row(conn, table, clean_data)
    except IntegrityError as exc:
        cname = (getattr(getattr(exc, "diag", None), "constraint_name", "") or "") + " " + str(exc)
        if "code" in cname:
            raise ApiError(409, "reference_code_exists", f"El código '{clean_data.get('code')}' ya existe en el catálogo.")
        if "name" in cname:
            raise ApiError(409, "reference_name_exists", f"El nombre '{clean_data.get('name')}' ya existe en el catálogo.")
        raise ApiError(409, "conflict", "Conflicto de integridad en catálogo de referencia.")

    if "sort_order" not in row:
        row["sort_order"] = None
    return row


async def patch_reference_item(
    conn: Any,
    catalog_slug: str,
    item_id: int,
    data: dict[str, Any],
) -> dict[str, Any]:
    table = _resolve_catalog_table(catalog_slug)
    exists = await fetch_one(conn, f"SELECT id FROM zaven.{table} WHERE id = %s", [item_id])
    if not exists:
        raise ApiError(404, "reference_item_not_found", f"Elemento de referencia #{item_id} no encontrado en '{catalog_slug}'.")

    clean_data = dict(data)
    clean_data.pop("code", None)  # El código es estrictamente inmutable
    if table != "categories":
        clean_data.pop("sort_order", None)

    try:
        row = await update_row(conn, table, "id", item_id, clean_data)
    except IntegrityError as exc:
        cname = (getattr(getattr(exc, "diag", None), "constraint_name", "") or "") + " " + str(exc)
        if "name" in cname:
            raise ApiError(409, "reference_name_exists", f"El nombre '{clean_data.get('name')}' ya existe en el catálogo.")
        raise ApiError(409, "conflict", "Conflicto de integridad en catálogo de referencia.")

    if not row:
        raise ApiError(404, "reference_item_not_found", f"Elemento de referencia #{item_id} no encontrado en '{catalog_slug}'.")

    if "sort_order" not in row:
        row["sort_order"] = None
    return row


# ------------------------------------------------------------------ colecciones

COLLECTION_CANONICAL_COLUMNS = frozenset({
    "slug", "name", "description", "status", "launch_at",
    "cover_media_id", "cover_mobile_media_id",
})

COLLECTION_SELECT = """
SELECT c.id, c.slug, c.name, c.description, c.status, c.launch_at,
       c.cover_media_id, c.cover_mobile_media_id,
       COALESCE(cm.storage_key, pm_fallback.storage_key) AS cover_storage_key,
       c.created_at, c.updated_at
  FROM zaven.collections c
  LEFT JOIN zaven.media_assets cm ON cm.id = c.cover_media_id
  LEFT JOIN LATERAL (
    SELECT ma.storage_key
      FROM zaven.products p
      JOIN zaven.product_media pm ON pm.product_id = p.id
      JOIN zaven.media_assets ma ON ma.id = pm.media_asset_id
     WHERE p.collection_id = c.id
       AND p.status = 'published'
     ORDER BY p.sort_order ASC,
              p.id ASC,
              CASE WHEN pm.role = 'cover' THEN 0 ELSE 1 END,
              pm.color_id NULLS FIRST,
              pm.position ASC,
              pm.id ASC
     LIMIT 1
  ) pm_fallback ON c.cover_media_id IS NULL
"""


def _format_collection_row(row: dict[str, Any]) -> dict[str, Any]:
    """Proyecta cover_image_url desde cover_storage_key y descarta la clave cruda antes de validar AdminCollectionOut."""
    out = dict(row)
    cover_storage_key = out.pop("cover_storage_key", None)
    out["cover_image_url"] = resolve_media_public_url(cover_storage_key)
    return out


def _clean_collection_data(data: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(data)
    if "title" in cleaned:
        title_val = cleaned.pop("title")
        if "name" not in cleaned or not cleaned["name"]:
            cleaned["name"] = title_val
    return {k: v for k, v in cleaned.items() if k in COLLECTION_CANONICAL_COLUMNS}


async def list_collections(conn: Any) -> list[dict[str, Any]]:
    rows = await fetch_all(conn, COLLECTION_SELECT + " ORDER BY c.launch_at DESC NULLS FIRST, c.name")
    return [_format_collection_row(r) for r in rows]


async def get_collection(conn: Any, slug: str) -> dict[str, Any] | None:
    row = await fetch_one(conn, COLLECTION_SELECT + " WHERE c.slug = %s", [slug])
    return _format_collection_row(row) if row else None


async def create_collection(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
    sanitized = _clean_collection_data(data)
    row = await insert_row(conn, "collections", sanitized)
    hydrated = await get_collection(conn, row["slug"])
    return hydrated if hydrated is not None else _format_collection_row(row)


async def patch_collection(conn: Any, slug: str, data: dict[str, Any]) -> dict[str, Any]:
    sanitized = _clean_collection_data(data)
    row = await update_row(conn, "collections", "slug", slug, sanitized)
    if not row:
        raise not_found("Colección")
    hydrated = await get_collection(conn, row["slug"])
    return hydrated if hydrated is not None else _format_collection_row(row)


# ------------------------------------------------------------------ guías de tallas

async def list_size_charts(conn: Any) -> list[dict[str, Any]]:
    charts = await fetch_all(conn, "SELECT id, name, tolerance_cm, notes FROM zaven.size_charts ORDER BY name, id")
    rows = await fetch_all(
        conn,
        """SELECT m.size_chart_id, s.code AS size_code, m.width_cm, m.length_cm
             FROM zaven.size_chart_measurements m JOIN zaven.sizes s ON s.id = m.size_id
            ORDER BY m.size_chart_id, s.sort_order""",
    )
    by_chart: dict[int, list[dict[str, Any]]] = {chart["id"]: [] for chart in charts}
    for row in rows:
        chart_id = row.pop("size_chart_id")
        if chart_id in by_chart:
            by_chart[chart_id].append(row)
    for chart in charts:
        chart["measurements"] = by_chart[chart["id"]]
    return charts


async def get_size_chart(conn: Any, chart_id: int) -> dict[str, Any] | None:
    return await _chart(conn, chart_id)


async def create_size_chart(conn: Any, data: dict[str, Any], measurements: Sequence[Any]) -> dict[str, Any]:
    row = await insert_row(conn, "size_charts", data)
    await _upsert_measurements(conn, row["id"], measurements)
    return row


async def put_size_chart_measurements(conn: Any, chart_id: int, measurements: Sequence[Any]) -> None:
    if not await fetch_one(conn, "SELECT 1 AS ok FROM zaven.size_charts WHERE id = %s", [chart_id]):
        raise not_found("Guía de tallas")
    await _upsert_measurements(conn, chart_id, measurements)


# ------------------------------------------------------------------ productos (piezas)

async def list_products(
    conn: Any,
    status: str | None = None,
    collection: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[dict[str, Any]]:
    rows = await fetch_all(
        conn,
        PRODUCT_SELECT + """ WHERE (%(s)s::text IS NULL OR p.status = %(s)s) AND (%(c)s::text IS NULL OR c.slug = %(c)s)
                            ORDER BY c.slug, p.sort_order, p.code LIMIT %(l)s OFFSET %(o)s""",
        {"s": status, "c": collection, "l": limit, "o": offset},
    )
    return [_format_product_row(r) for r in rows]


async def get_product(conn: Any, code: str) -> dict[str, Any] | None:
    return await _product(conn, code)


async def create_product(conn: Any, data: dict[str, Any]) -> dict[str, Any]:
    resolved = await _resolve_product_refs(conn, data)
    return await insert_row(conn, "products", resolved)


async def create_product_atomic(
    conn: Any,
    product_data: dict[str, Any],
    variants: Sequence[dict[str, str]] | None = None,
    media: Sequence[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Crea una prenda con variantes y multimedia de forma atómica bajo la transacción actual."""
    prod = await create_product(conn, product_data)
    code = prod["code"]
    if variants:
        for v in variants:
            await create_variant(conn, code, v["color_code"], v["size_code"])
    if media:
        for m in media:
            await attach_product_media(
                conn,
                code,
                m["media_asset_id"],
                m.get("role", "gallery"),
                m.get("position", 0),
                m.get("color_code"),
            )
    return prod


async def patch_product(conn: Any, code: str, data: dict[str, Any]) -> dict[str, Any]:
    found = await fetch_one(
        conn,
        "SELECT id, status, fit_type_id, print_technique_id FROM zaven.products WHERE code = %s FOR UPDATE",
        [code],
    )
    if not found:
        raise not_found("Pieza")
    resolved = await _resolve_product_refs(conn, data, current_product=found)
    target_status = resolved.get("status", found.get("status", "draft"))
    if target_status == "published":
        if "fit_type_id" in resolved and resolved["fit_type_id"] is None:
            raise ApiError(
                422,
                "published_mandatory_field",
                "La pieza se encuentra publicada: Corte / Fit es obligatorio y no puede quedar vacío.",
            )
        if "print_technique_id" in resolved and resolved["print_technique_id"] is None:
            raise ApiError(
                422,
                "published_mandatory_field",
                "La pieza se encuentra publicada: Técnica de Impresión Gráfica es obligatorio y no puede quedar vacío.",
            )
    resolved = await _set_verified(conn, found["id"], resolved)
    row = await update_row(conn, "products", "id", found["id"], resolved)
    if not row:
        raise not_found("Pieza")
    return row


# ------------------------------------------------------------------ variantes

async def list_variants(conn: Any, product_code: str) -> list[dict[str, Any]]:
    if not await fetch_one(conn, "SELECT 1 AS ok FROM zaven.products WHERE code = %s", [product_code]):
        raise not_found("Pieza")
    return await fetch_all(conn, VARIANT_SELECT + " WHERE product_code = %s ORDER BY sku", [product_code])


async def create_variant(conn: Any, product_code: str, color_code: str, size_code: str) -> dict[str, Any]:
    product_id = await lookup_id(conn, "products", "code", product_code, "la pieza")
    color_id = await lookup_id(conn, "colors", "code", color_code, "el color")
    size_id = await lookup_id(conn, "sizes", "code", size_code, "la talla")
    return await insert_row(conn, "product_variants", {"product_id": product_id, "color_id": color_id, "size_id": size_id})


async def patch_variant(conn: Any, sku: str, data: dict[str, Any]) -> dict[str, Any]:
    row = await update_row(conn, "product_variants", "sku", sku, data)
    if not row:
        raise not_found("Variante")
    return row


async def get_variant_by_sku(conn: Any, sku: str) -> dict[str, Any] | None:
    return await fetch_one(conn, VARIANT_SELECT + " WHERE sku = %s", [sku])


# ------------------------------------------------------------------ imágenes de producto

def resolve_media_public_url(storage_key: str | None) -> str | None:
    """Resuelve un storage_key hacia una URL pública reproducible (absoluta, local /media o Cloudinary)."""
    key = (storage_key or "").strip()
    if not key:
        return None

    if key.startswith(("http://", "https://", "/", "data:")):
        return key

    clean_key = key.lstrip("/")
    try:
        from ..config import get_settings
        st = get_settings()

        # 1. Si existe físicamente en almacenamiento local en disco (o bundled_uploads_dir), servir desde endpoint local
        local_path = st.uploads_dir / clean_key
        bundled_dir = getattr(st, "bundled_uploads_dir", None)
        if local_path.is_file() or (bundled_dir is not None and (bundled_dir / clean_key).is_file()):
            base = st.api_media_base_url.rstrip("/")
            return f"{base}/media/{clean_key}"

        # 2. Si Cloudinary está configurado con credenciales reales, usar CDN
        if st.is_cloudinary_configured:
            cloud_name = st.cloudinary_cloud_name
            return f"https://res.cloudinary.com/{cloud_name}/image/upload/f_auto,q_auto/{clean_key}"

        # 3. Fallback de desarrollo: entregar a través del proxy local de medios
        base = st.api_media_base_url.rstrip("/")
        return f"{base}/media/{clean_key}"
    except Exception:
        return f"http://localhost:8000/media/{clean_key}"


def _format_media_row(row: dict[str, Any]) -> dict[str, Any]:
    row["public_url"] = resolve_media_public_url(row.get("storage_key"))
    return row


async def list_product_media(conn: Any, product_code: str) -> list[dict[str, Any]]:
    rows = await fetch_all(
        conn,
        MEDIA_SELECT + " JOIN zaven.products p ON p.id = pm.product_id WHERE p.code = %s ORDER BY pm.role, pm.position, pm.id",
        [product_code],
    )
    return [_format_media_row(r) for r in rows]


async def attach_product_media(
    conn: Any,
    product_code: str,
    media_asset_id: int,
    role: str | None = None,
    position: int = 0,
    color_code: str | None = None,
) -> dict[str, Any]:
    product_id = await lookup_id(conn, "products", "code", product_code, "la pieza")
    color_id = None if color_code is None else await lookup_id(conn, "colors", "code", color_code, "el color")

    # Idempotencia: si la asociación ya existe en zaven.product_media, retornarla sin error 23505
    if role:
        existing = await fetch_one(
            conn,
            "SELECT * FROM zaven.product_media "
            "WHERE product_id = %s AND media_asset_id = %s AND role = %s AND (color_id IS NOT DISTINCT FROM %s) "
            "LIMIT 1",
            [product_id, media_asset_id, role, color_id],
        )
    else:
        existing = await fetch_one(
            conn,
            "SELECT * FROM zaven.product_media "
            "WHERE product_id = %s AND media_asset_id = %s AND (color_id IS NOT DISTINCT FROM %s) "
            "ORDER BY CASE role WHEN 'cover' THEN 0 ELSE 1 END, id LIMIT 1",
            [product_id, media_asset_id, color_id],
        )
    if existing:
        return existing

    if not role:
        # Regla de portada automática: si el color no tiene portada aún, asignar 'cover'; de lo contrario, 'gallery'
        has_cover = await fetch_one(
            conn,
            "SELECT 1 FROM zaven.product_media WHERE product_id = %s AND (color_id IS NOT DISTINCT FROM %s) AND role = 'cover' LIMIT 1",
            [product_id, color_id],
        )
        role = "gallery" if has_cover else "cover"
    return await insert_row(
        conn,
        "product_media",
        {
            "product_id": product_id,
            "media_asset_id": media_asset_id,
            "color_id": color_id,
            "role": role,
            "position": position,
        },
    )


async def get_product_media_by_id(conn: Any, product_media_id: int) -> dict[str, Any] | None:
    row = await fetch_one(conn, MEDIA_SELECT + " WHERE pm.id = %s", [product_media_id])
    return _format_media_row(row) if row else None


async def detach_product_media(conn: Any, product_code: str, media_id: int) -> None:
    cur = await conn.execute(
        "DELETE FROM zaven.product_media pm USING zaven.products p WHERE pm.id = %s AND pm.product_id = p.id AND p.code = %s",
        [media_id, product_code],
    )
    if cur.rowcount == 0:
        raise not_found("Imagen de la pieza")


async def set_cover_product_media(conn: Any, product_code: str, media_id: int, color_code: str | None = None) -> None:
    product_id = await lookup_id(conn, "products", "code", product_code, "la pieza")
    if color_code:
        target_color_id: int | None = await lookup_id(conn, "colors", "code", color_code, "el color")
    else:
        existing = await fetch_one(
            conn,
            "SELECT color_id FROM zaven.product_media WHERE id = %s AND product_id = %s",
            [media_id, product_id],
        )
        if not existing:
            raise not_found("Imagen de la pieza")
        target_color_id = existing["color_id"]

    await conn.execute(
        "UPDATE zaven.product_media SET role = 'gallery' WHERE product_id = %s AND (color_id IS NOT DISTINCT FROM %s) AND role = 'cover'",
        [product_id, target_color_id],
    )
    cur = await conn.execute(
        "UPDATE zaven.product_media SET role = 'cover', color_id = %s WHERE id = %s AND product_id = %s",
        [target_color_id, media_id, product_id],
    )
    if cur.rowcount == 0:
        raise not_found("Imagen de la pieza")


# ------------------------------------------------------------------ activos multimedia (media assets)

async def create_media_asset(conn: Any, data: dict[str, Any], operator_id: str | None = None) -> dict[str, Any]:
    row = await insert_row(conn, "media_assets", data)
    # FR-001 (e): Registro estructurado de auditoría media.write
    audit_payload = {
        "event_type": "media.write",
        "storage_key": data.get("storage_key"),
        "sha256": data.get("checksum_sha256"),
        "size": data.get("byte_size"),
        "operator_id": operator_id or "system",
    }
    log_audit.info("media.write: %s", json.dumps(audit_payload))
    return row


async def list_media_assets(conn: Any, limit: int = 50, offset: int = 0) -> list[dict[str, Any]]:
    return await fetch_all(conn, "SELECT * FROM zaven.media_assets ORDER BY id DESC LIMIT %s OFFSET %s", [limit, offset])


async def get_media_asset_by_id(conn: Any, media_asset_id: int) -> dict[str, Any] | None:
    return await fetch_one(conn, "SELECT id, storage_key FROM zaven.media_assets WHERE id = %s", [media_asset_id])


async def find_media_by_checksum(conn: Any, checksum: str) -> dict[str, Any] | None:
    return await fetch_one(
        conn,
        "SELECT id, storage_key, mime_type, width_px, height_px, byte_size, checksum_sha256, alt_text, is_decorative, created_at "
        "FROM zaven.media_assets WHERE checksum_sha256 = %s LIMIT 1",
        [checksum],
    )


async def is_media_in_use_by_published_products(conn: Any, media_asset_id: int) -> bool:
    in_use = await fetch_one(
        conn,
        """SELECT 1 FROM zaven.product_media pm
             JOIN zaven.products p ON p.id = pm.product_id
            WHERE pm.media_asset_id = %s AND p.status = 'published'
            LIMIT 1""",
        [media_asset_id],
    )
    return in_use is not None


async def delete_media_asset_record(conn: Any, media_asset_id: int) -> None:
    await conn.execute("DELETE FROM zaven.product_media WHERE media_asset_id = %s", [media_asset_id])
    await conn.execute("DELETE FROM zaven.media_assets WHERE id = %s", [media_asset_id])
