"""Inventario: el stock solo cambia insertando movimientos (el trigger de la base actualiza el saldo)."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from ...db import Database
from ...errors import ApiError
from ...schemas_admin import (AdminMovementRowOut, InventoryRowOut, InventoryValueOut, LedgerRowOut,
                              MovementCreate, MovementOut, ThresholdPatch)
from ...security import Actor, require_admin
from ...sqlutil import fetch_all, fetch_one
from .common import Limit, Offset, db_dep, lookup_id, not_found

router = APIRouter(prefix="/inventory", tags=["Admin · Inventario"])

COLS = """variant_id, sku, product_code, product_name, collection_slug, size_code, color_code, is_active, on_hand,
          low_stock_threshold, availability_status, last_movement_at"""


@router.get("", response_model=list[InventoryRowOut])
async def list_inventory(
    collection: str | None = None,
    status: Annotated[Literal["available", "low_stock", "sold_out"] | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=40, description="Texto contenido en el SKU o en el nombre.")] = None,
    limit: Limit = 50, offset: Offset = 0,
    db: Database = Depends(db_dep), actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            f"""SELECT {COLS} FROM zaven.v_admin_inventory
                 WHERE (%(c)s::text IS NULL OR collection_slug = %(c)s)
                   AND (%(s)s::text IS NULL OR availability_status = %(s)s)
                   AND (%(q)s::text IS NULL OR strpos(lower(sku), lower(%(q)s)) > 0 OR strpos(lower(product_name), lower(%(q)s)) > 0)
                 ORDER BY sku LIMIT %(l)s OFFSET %(o)s""",
            {"c": collection, "s": status, "q": q, "l": limit, "o": offset},
        )


@router.get("/low-stock", response_model=list[InventoryRowOut], summary="Variantes activas agotadas o en umbral (Q12)")
async def low_stock(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(conn, f"SELECT {COLS} FROM zaven.v_admin_inventory WHERE is_active AND availability_status <> 'available' ORDER BY on_hand, sku")


@router.get("/value", response_model=list[InventoryValueOut], summary="Valor del inventario a precio de lista por colección (Q13)")
async def inventory_value(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT COALESCE(c.slug, 'TOTAL') AS collection, COALESCE(sum(i.on_hand), 0)::bigint AS units,
                      COALESCE(sum(i.on_hand * p.price_cop), 0)::bigint AS list_value_cop
                 FROM zaven.v_admin_inventory i
                 JOIN zaven.products p ON p.code = i.product_code
                 JOIN zaven.collections c ON c.id = p.collection_id
                WHERE i.is_active
                GROUP BY ROLLUP (c.slug) ORDER BY GROUPING(c.slug), c.slug""",
        )


@router.get("/movements", response_model=list[AdminMovementRowOut], summary="Lista los movimientos recientes de inventario")
async def list_movements(
    sku: str | None = None,
    limit: Limit = 50,
    offset: Offset = 0,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    async with db.admin(actor.audit_name) as conn:
        clean_sku = sku.strip() if (sku and sku.strip()) else None
        return await fetch_all(
            conn,
            """SELECT m.id, m.variant_id, v.sku, m.quantity_delta, m.reason,
                      m.note AS notes, m.reference, m.created_at, m.created_by
                 FROM zaven.inventory_movements m
                 JOIN zaven.product_variants v ON v.id = m.variant_id
                WHERE (%s::text IS NULL OR v.sku = %s)
                ORDER BY m.created_at DESC, m.id DESC
                LIMIT %s OFFSET %s""",
            [clean_sku, clean_sku, limit, offset],
        )


@router.post("/movements", status_code=201, response_model=MovementOut,
             summary="Registra un movimiento (entrada, ajuste o merma). Un saldo negativo se rechaza con 409")
async def create_movement(body: MovementCreate, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        target_sku = body.sku
        variant_id = body.variant_id
        if target_sku and variant_id:
            row = await fetch_one(
                conn,
                """SELECT v.id, v.sku
                     FROM zaven.product_variants v
                     JOIN zaven.products p ON p.id = v.product_id
                    WHERE v.id = %s AND v.sku = %s""",
                [variant_id, target_sku],
            )
            if not row:
                raise ApiError(422, "unknown_reference", f"La variante ({variant_id}) no existe o no coincide con el SKU ({target_sku}).")
        elif target_sku:
            variant_id = await lookup_id(conn, "product_variants", "sku", target_sku, "la variante")
        elif variant_id:
            row = await fetch_one(
                conn,
                """SELECT v.sku
                     FROM zaven.product_variants v
                     JOIN zaven.products p ON p.id = v.product_id
                    WHERE v.id = %s""",
                [variant_id],
            )
            if not row:
                raise ApiError(422, "unknown_reference", f"No existe la variante: {variant_id}.")
            target_sku = row["sku"]
        else:
            raise ApiError(422, "missing_value", "Debe especificar variant_id o sku para registrar el movimiento.")

        effective_note = body.notes or body.note
        mov = await fetch_one(
            conn,
            """INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason, reference, note)
               VALUES (%s, %s, %s, %s, %s) RETURNING id, variant_id, quantity_delta, reason, reference, note, created_at, created_by""",
            [variant_id, body.quantity_delta, body.reason, body.reference, effective_note],
        )
        level = await fetch_one(conn, "SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = %s", [variant_id])
    assert mov and level
    return {**mov, "sku": target_sku, "on_hand_after": level["on_hand"]}


@router.get("/{sku}", response_model=InventoryRowOut)
async def get_inventory(sku: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await fetch_one(conn, f"SELECT {COLS} FROM zaven.v_admin_inventory WHERE sku = %s", [sku])
    if not row:
        raise not_found("Variante")
    return row


@router.get("/{sku}/ledger", response_model=list[LedgerRowOut], summary="Historial con saldo acumulado (Q15)")
async def ledger(sku: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        if not await fetch_one(conn, "SELECT 1 AS ok FROM zaven.product_variants WHERE sku = %s", [sku]):
            raise not_found("Variante")
        return await fetch_all(
            conn,
            """SELECT m.id, m.created_at, m.reason, m.quantity_delta,
                      sum(m.quantity_delta) OVER (ORDER BY m.created_at, m.id)::int AS running_balance, m.created_by, m.reference
                 FROM zaven.inventory_movements m JOIN zaven.product_variants v ON v.id = m.variant_id
                WHERE v.sku = %s ORDER BY m.created_at, m.id""",
            [sku],
        )


@router.patch("/{sku}/threshold", response_model=InventoryRowOut, summary="Ajusta el umbral de stock bajo de una variante")
async def set_threshold(sku: str, body: ThresholdPatch, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        variant_id = await lookup_id(conn, "product_variants", "sku", sku, "la variante")
        cur = await conn.execute(
            "UPDATE zaven.inventory_levels SET low_stock_threshold = %s WHERE variant_id = %s",
            [body.low_stock_threshold, variant_id],
        )
        if cur.rowcount == 0:
            raise not_found("Variante")
    async with db.admin(actor.audit_name) as conn:
        row = await fetch_one(conn, f"SELECT {COLS} FROM zaven.v_admin_inventory WHERE sku = %s", [sku])
    if not row:
        raise not_found("Variante")
    return row
