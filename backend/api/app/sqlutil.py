"""Ayudas SQL. Los nombres de tabla y columna salen de listas fijas del código, nunca de la entrada
del usuario, y aun así se componen con psycopg.sql.Identifier. Los valores siempre van como parámetros."""
from __future__ import annotations

import logging
from typing import Any, Mapping, Sequence

from psycopg import AsyncConnection, sql

log = logging.getLogger("zaven.api.sqlutil")

TABLE_COLUMNS: dict[str, set[str]] = {
    "collections": {
        "slug", "name", "description", "status", "launch_at",
        "cover_media_id", "cover_mobile_media_id",
    },
    "colors": {
        "code", "name", "hex_code", "is_active",
    },
    "categories": {
        "code", "name", "sort_order", "is_active",
    },
    "fit_types": {
        "code", "name", "is_active",
    },
    "print_techniques": {
        "code", "name", "is_active",
    },
    "fabric_compositions": {
        "code", "name", "is_active",
    },
    "size_charts": {
        "name", "tolerance_cm", "notes",
    },
    "products": {
        "code", "slug", "name", "collection_id", "status",
        "concept_summary", "description", "price_cop", "sort_order",
        "category_id", "fit_type_id", "print_technique_id", "print_placement",
        "fabric_composition_id", "fabric_composition", "fabric_weight_gsm", "care_instructions",
        "size_chart_id", "specs_verified_at",
    },
    "product_variants": {
        "product_id", "color_id", "size_id", "is_active",
    },
    "product_media": {
        "product_id", "media_asset_id", "role", "position", "color_id",
    },
    "media_assets": {
        "storage_key", "checksum_sha256", "byte_size", "mime_type",
        "width_px", "height_px", "alt_text", "is_decorative",
    },
}


def _filter_table_columns(table: str, data: Mapping[str, Any]) -> dict[str, Any]:
    valid_cols = TABLE_COLUMNS.get(table)
    if valid_cols is None:
        return dict(data)
    filtered = {k: v for k, v in data.items() if k in valid_cols}
    discarded = set(data.keys()) - valid_cols
    if discarded:
        log.warning("Campos no reconocidos descartados para tabla zaven.%s: %s", table, discarded)
    return filtered


async def fetch_all(conn: AsyncConnection[Any], query: Any, params: Sequence[Any] | Mapping[str, Any] | None = None) -> list[dict[str, Any]]:
    cur = await conn.execute(query, params)
    rows = await cur.fetchall()
    return list(rows)  # type: ignore[return-value]


async def fetch_one(conn: AsyncConnection[Any], query: Any, params: Sequence[Any] | Mapping[str, Any] | None = None) -> dict[str, Any] | None:
    cur = await conn.execute(query, params)
    return await cur.fetchone()  # type: ignore[return-value]


async def insert_row(conn: AsyncConnection[Any], table: str, data: Mapping[str, Any]) -> dict[str, Any]:
    cleaned = _filter_table_columns(table, data)
    cols = sql.SQL(", ").join(sql.Identifier(c) for c in cleaned)
    marks = sql.SQL(", ").join(sql.Placeholder() for _ in cleaned)
    q = sql.SQL("INSERT INTO zaven.{} ({}) VALUES ({}) RETURNING *").format(sql.Identifier(table), cols, marks)
    row = await fetch_one(conn, q, list(cleaned.values()))
    assert row is not None
    return row


async def update_row(conn: AsyncConnection[Any], table: str, key_col: str, key: Any, data: Mapping[str, Any]) -> dict[str, Any] | None:
    cleaned = _filter_table_columns(table, data)
    if not cleaned:
        q = sql.SQL("SELECT * FROM zaven.{} WHERE {} = %s").format(sql.Identifier(table), sql.Identifier(key_col))
        return await fetch_one(conn, q, [key])
    sets = sql.SQL(", ").join(sql.SQL("{} = %s").format(sql.Identifier(c)) for c in cleaned)
    q = sql.SQL("UPDATE zaven.{} SET {} WHERE {} = %s RETURNING *").format(sql.Identifier(table), sets, sql.Identifier(key_col))
    return await fetch_one(conn, q, [*cleaned.values(), key])
