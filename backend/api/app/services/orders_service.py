"""Servicio transaccional de dominio para la gestión administrativa de pedidos e inventario
(035-shopping-cart-orders · US3 T026, US4 T032, US5 T036).

Invariantes garantizados:
- Consultas SQL parametrizadas exclusivamente con %s y cláusulas RETURNING.
- Bloqueo determinista anti-deadlocks (ORDER BY l.variant_id ASC FOR UPDATE) antes de
  verificar déficits multilínea e insertar asientos en zaven.inventory_movements.
- Cero UPDATE directo sobre zaven.inventory_levels.on_hand (libro mayor append-only).
- Máquina de estados estricta + consistencia de OrderPaymentInfo + anonimización Ley 1581.
"""
from __future__ import annotations

import json
from typing import Any, cast

from ..errors import ApiError
from ..schemas_orders import (
    AdminOrderAuditEntryOut,
    AdminOrderDetailOut,
    AdminOrderItemOut,
    AdminOrderMovementOut,
    AdminOrderPageOut,
    AdminOrderSummaryOut,
    OrderConfirmIn,
    OrderNotesPatchIn,
    OrderRedactNotesOut,
    OrderStatus,
    OrderTransitionIn,
    PaymentMethod,
    PaymentStatus,
    StockDeficitItem,
)
from ..sqlutil import fetch_all, fetch_one

_ALLOWED_TRANSITIONS: dict[OrderStatus, frozenset[OrderStatus]] = {
    "pending": frozenset({"cancelled"}),
    "confirmed": frozenset({"paid", "fulfilled", "cancelled"}),
    "paid": frozenset({"fulfilled", "cancelled"}),
    "fulfilled": frozenset(),
    "cancelled": frozenset(),
}


def _decode_json_opt(val: Any) -> dict[str, Any] | None:
    if val is None:
        return None
    if isinstance(val, str):
        parsed = json.loads(val)
        return cast(dict[str, Any], parsed) if isinstance(parsed, dict) else None
    return cast(dict[str, Any], val) if isinstance(val, dict) else None


def _row_to_summary(row: dict[str, Any]) -> AdminOrderSummaryOut:
    notes_val = row.get("notes")
    has_notes = (
        bool(row["has_notes"])
        if "has_notes" in row
        else bool(isinstance(notes_val, str) and notes_val.strip())
    )
    return AdminOrderSummaryOut(
        public_id=row["public_id"],
        order_code=row["order_code"],
        status=cast(OrderStatus, row["status"]),
        payment_method=cast(PaymentMethod, row["payment_method"]),
        payment_status=cast(PaymentStatus, row["payment_status"]),
        paid_at=row["paid_at"],
        total_cop=int(row["total_cop"]),
        item_count=int(row["item_count"]),
        has_notes=has_notes,
        notes_redacted_at=row["notes_redacted_at"],
        version=int(row["version"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


async def list_admin_orders(
    conn: Any,
    *,
    status: OrderStatus | None = None,
    q: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> AdminOrderPageOut:
    clean_q = q.strip() if (q and q.strip()) else None

    count_row = await fetch_one(
        conn,
        """SELECT count(*)::int AS total
             FROM zaven.orders o
            WHERE (%s::text IS NULL OR o.status = %s)
              AND (%s::text IS NULL OR strpos(lower(o.order_code), lower(%s)) > 0)""",
        [status, status, clean_q, clean_q],
    )
    total = int(count_row["total"]) if count_row else 0

    rows = await fetch_all(
        conn,
        """SELECT o.public_id,
                  o.order_code,
                  o.status,
                  o.payment_method,
                  o.payment_status,
                  o.paid_at,
                  o.total_cop,
                  o.item_count,
                  (o.notes IS NOT NULL AND char_length(btrim(o.notes)) > 0) AS has_notes,
                  o.notes_redacted_at,
                  o.version,
                  o.created_at,
                  o.updated_at
             FROM zaven.orders o
            WHERE (%s::text IS NULL OR o.status = %s)
              AND (%s::text IS NULL OR strpos(lower(o.order_code), lower(%s)) > 0)
            ORDER BY o.created_at DESC, o.id DESC
            LIMIT %s OFFSET %s""",
        [status, status, clean_q, clean_q, limit, offset],
    )

    return AdminOrderPageOut(
        items=[_row_to_summary(r) for r in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


async def get_admin_order_detail(conn: Any, order_code: str) -> AdminOrderDetailOut:
    order = await fetch_one(
        conn,
        """SELECT id, public_id, order_code, status, payment_method, payment_status,
                  payment_intent_id, paid_at, total_cop, item_count, notes,
                  notes_redacted_at, version, created_at, updated_at
             FROM zaven.orders
            WHERE order_code = %s""",
        [order_code],
    )
    if not order:
        raise ApiError(404, "not_found", f"Pedido '{order_code}' no encontrado.")

    item_rows = await fetch_all(
        conn,
        """SELECT line_number, variant_id, sku, product_slug, product_name,
                  color_code, color_name, size_code, size_label,
                  quantity, unit_price_cop, subtotal_cop
             FROM zaven.order_items
            WHERE order_id = %s
            ORDER BY line_number ASC""",
        [order["id"]],
    )

    movement_rows = await fetch_all(
        conn,
        """SELECT m.id, v.sku, m.quantity_delta, m.reason, m.reference,
                  m.note, m.created_at, m.created_by
             FROM zaven.inventory_movements m
             JOIN zaven.product_variants v ON v.id = m.variant_id
            WHERE m.reference = %s
              AND m.reason IN ('cart_confirm', 'cart_cancel')
            ORDER BY m.created_at ASC, m.id ASC""",
        [order_code],
    )

    audit_rows = await fetch_all(
        conn,
        """SELECT id, changed_at, actor, action, changed_columns, old_data, new_data
             FROM audit.change_log
            WHERE table_name = 'orders'
              AND record_id = %s
            ORDER BY changed_at DESC, id DESC""",
        [str(order["id"])],
    )

    notes_val = order["notes"]
    return AdminOrderDetailOut(
        public_id=order["public_id"],
        order_code=order["order_code"],
        status=cast(OrderStatus, order["status"]),
        payment_method=cast(PaymentMethod, order["payment_method"]),
        payment_status=cast(PaymentStatus, order["payment_status"]),
        payment_intent_id=order["payment_intent_id"],
        paid_at=order["paid_at"],
        total_cop=int(order["total_cop"]),
        item_count=int(order["item_count"]),
        has_notes=bool(isinstance(notes_val, str) and notes_val.strip()),
        notes=notes_val,
        notes_redacted_at=order["notes_redacted_at"],
        version=int(order["version"]),
        created_at=order["created_at"],
        updated_at=order["updated_at"],
        items=[
            AdminOrderItemOut(
                line_number=int(it["line_number"]),
                variant_id=int(it["variant_id"]),
                sku=it["sku"],
                product_slug=it["product_slug"],
                product_name=it["product_name"],
                color_code=it["color_code"],
                color_name=it["color_name"],
                size_code=it["size_code"],
                size_label=it["size_label"],
                quantity=int(it["quantity"]),
                unit_price_cop=int(it["unit_price_cop"]),
                subtotal_cop=int(it["subtotal_cop"]),
            )
            for it in item_rows
        ],
        movements=[
            AdminOrderMovementOut(
                id=int(mv["id"]),
                sku=mv["sku"],
                quantity_delta=int(mv["quantity_delta"]),
                reason=mv["reason"],
                reference=mv["reference"],
                note=mv["note"],
                created_at=mv["created_at"],
                created_by=mv["created_by"],
            )
            for mv in movement_rows
        ],
        audit_trail=[
            AdminOrderAuditEntryOut(
                id=int(au["id"]),
                changed_at=au["changed_at"],
                actor=au["actor"],
                action=au["action"],
                changed_columns=list(au["changed_columns"]) if au["changed_columns"] else None,
                old_values=_decode_json_opt(au["old_data"]),
                new_values=_decode_json_opt(au["new_data"]),
            )
            for au in audit_rows
        ],
    )


async def confirm_order(
    conn: Any,
    order_code: str,
    body: OrderConfirmIn,
) -> AdminOrderDetailOut:
    """Confirma atómicamente un pedido pending descontando stock mediante cart_confirm (-qty)."""
    order = await fetch_one(
        conn,
        """SELECT id, order_code, status, notes, version
             FROM zaven.orders
            WHERE order_code = %s
              FOR UPDATE""",
        [order_code],
    )
    if not order:
        raise ApiError(404, "not_found", f"Pedido '{order_code}' no encontrado.")

    current_status = cast(OrderStatus, order["status"])
    current_version = int(order["version"])

    # Reintento idempotente: ya fue confirmado por la misma intención
    if current_status == "confirmed" and body.expected_version in (current_version, current_version - 1):
        return await get_admin_order_detail(conn, order_code)

    if body.expected_version != current_version:
        raise ApiError(
            409,
            "version_conflict",
            "El pedido fue modificado por otro operador. Recargue antes de continuar.",
            details={"current_status": current_status, "current_version": current_version},
        )

    if current_status != "pending":
        raise ApiError(
            409,
            "invalid_order_transition",
            f"Solo se pueden confirmar pedidos en estado 'pending' (estado actual: '{current_status}').",
            details={"current_status": current_status, "current_version": current_version},
        )

    items = await fetch_all(
        conn,
        """SELECT variant_id, sku, product_name, color_name, size_label, quantity
             FROM zaven.order_items
            WHERE order_id = %s
            ORDER BY variant_id ASC""",
        [order["id"]],
    )
    variant_ids = [int(it["variant_id"]) for it in items]

    # Bloqueo pesimista en orden determinista por variant_id (elimina deadlocks)
    locked_levels = await fetch_all(
        conn,
        """SELECT l.variant_id, l.on_hand
             FROM zaven.inventory_levels l
            WHERE l.variant_id = ANY(%s)
            ORDER BY l.variant_id ASC
              FOR UPDATE""",
        [variant_ids],
    )
    stock_by_variant = {int(lv["variant_id"]): int(lv["on_hand"]) for lv in locked_levels}

    deficits: list[StockDeficitItem] = []
    for item in items:
        vid = int(item["variant_id"])
        requested = int(item["quantity"])
        available = stock_by_variant.get(vid, 0)
        if available < requested:
            deficits.append(
                StockDeficitItem(
                    sku=item["sku"],
                    product_name=item["product_name"],
                    color_name=item["color_name"],
                    size_label=item["size_label"],
                    requested_qty=requested,
                    available_qty=available,
                )
            )

    if deficits:
        raise ApiError(
            409,
            "insufficient_stock",
            "Existencias insuficientes para confirmar todas las líneas del pedido.",
            details={
                "current_status": current_status,
                "current_version": current_version,
                "deficits": [d.model_dump() for d in deficits],
            },
        )

    next_notes = (
        (body.notes.strip() or None) if body.notes is not None else order["notes"]
    )

    updated = await fetch_one(
        conn,
        """UPDATE zaven.orders
              SET status = 'confirmed',
                  notes = %s,
                  version = version + 1
            WHERE id = %s
        RETURNING id""",
        [next_notes, order["id"]],
    )
    if not updated:
        raise ApiError(500, "update_failed", "No se pudo confirmar el pedido.")

    note_ledger = f"Confirmación administrativa de pedido {order_code}"
    for item in items:
        await fetch_one(
            conn,
            """INSERT INTO zaven.inventory_movements
                 (variant_id, quantity_delta, reason, reference, note)
               VALUES (%s, %s, 'cart_confirm', %s, %s)
               RETURNING id""",
            [int(item["variant_id"]), -int(item["quantity"]), order_code, note_ledger],
        )

    return await get_admin_order_detail(conn, order_code)


async def transition_order_status(
    conn: Any,
    order_code: str,
    body: OrderTransitionIn,
) -> AdminOrderDetailOut:
    """Ejecuta transiciones controladas hacia paid, fulfilled o cancelled con reintegro condicional."""
    order = await fetch_one(
        conn,
        """SELECT id, order_code, status, payment_status, payment_intent_id, paid_at, notes, version
             FROM zaven.orders
            WHERE order_code = %s
              FOR UPDATE""",
        [order_code],
    )
    if not order:
        raise ApiError(404, "not_found", f"Pedido '{order_code}' no encontrado.")

    current_status = cast(OrderStatus, order["status"])
    current_version = int(order["version"])
    target_status = cast(OrderStatus, body.target_status)

    # Idempotencia ante doble pulsación sobre el estado destino ya alcanzado
    if current_status == target_status and body.expected_version in (current_version, current_version - 1):
        return await get_admin_order_detail(conn, order_code)

    if body.expected_version != current_version:
        raise ApiError(
            409,
            "version_conflict",
            "El pedido fue modificado por otro operador. Recargue antes de continuar.",
            details={"current_status": current_status, "current_version": current_version},
        )

    if target_status not in _ALLOWED_TRANSITIONS[current_status]:
        raise ApiError(
            409,
            "invalid_order_transition",
            f"La transición de '{current_status}' hacia '{target_status}' no está permitida.",
            details={"current_status": current_status, "current_version": current_version},
        )

    # Consistencia estricta de OrderPaymentInfo (US5 / FR-013)
    if target_status == "paid":
        if body.payment_status is not None and body.payment_status != "paid":
            raise ApiError(
                409,
                "payment_status_mismatch",
                "El estado operativo Pagado exige payment_status = 'paid'.",
                details={"current_status": current_status, "current_version": current_version},
            )
        next_payment_status: PaymentStatus = "paid"
        mark_paid_at = True
    else:
        next_payment_status = body.payment_status or cast(PaymentStatus, order["payment_status"])
        mark_paid_at = next_payment_status == "paid"

    next_payment_intent = (
        (body.payment_intent_id.strip() or None)
        if body.payment_intent_id is not None
        else order["payment_intent_id"]
    )
    next_notes = (
        (body.notes.strip() or None) if body.notes is not None else order["notes"]
    )

    # Reintegro atómico condicional únicamente al cancelar desde confirmed o paid
    if target_status == "cancelled" and current_status in ("confirmed", "paid"):
        items = await fetch_all(
            conn,
            """SELECT variant_id, quantity
                 FROM zaven.order_items
                WHERE order_id = %s
                ORDER BY variant_id ASC""",
            [order["id"]],
        )
        variant_ids = [int(it["variant_id"]) for it in items]
        await fetch_all(
            conn,
            """SELECT variant_id
                 FROM zaven.inventory_levels
                WHERE variant_id = ANY(%s)
                ORDER BY variant_id ASC
                  FOR UPDATE""",
            [variant_ids],
        )
        note_cancel = f"Reintegro por cancelación de pedido {order_code}"
        for item in items:
            await fetch_one(
                conn,
                """INSERT INTO zaven.inventory_movements
                     (variant_id, quantity_delta, reason, reference, note)
                   VALUES (%s, %s, 'cart_cancel', %s, %s)
                   RETURNING id""",
                [int(item["variant_id"]), int(item["quantity"]), order_code, note_cancel],
            )

    updated = await fetch_one(
        conn,
        """UPDATE zaven.orders
              SET status = %s,
                  payment_status = %s,
                  payment_intent_id = %s,
                  paid_at = CASE WHEN %s THEN COALESCE(paid_at, now()) ELSE paid_at END,
                  notes = %s,
                  version = version + 1
            WHERE id = %s
        RETURNING id""",
        [
            target_status,
            next_payment_status,
            next_payment_intent,
            mark_paid_at,
            next_notes,
            order["id"],
        ],
    )
    if not updated:
        raise ApiError(500, "update_failed", "No se pudo actualizar el estado del pedido.")

    return await get_admin_order_detail(conn, order_code)


async def update_order_notes(
    conn: Any,
    order_code: str,
    body: OrderNotesPatchIn,
) -> AdminOrderDetailOut:
    """Actualiza notas operativas en texto plano (permitido incluso en pedidos cerrados)."""
    order = await fetch_one(
        conn,
        """SELECT id, status, version
             FROM zaven.orders
            WHERE order_code = %s
              FOR UPDATE""",
        [order_code],
    )
    if not order:
        raise ApiError(404, "not_found", f"Pedido '{order_code}' no encontrado.")

    current_version = int(order["version"])
    if body.expected_version != current_version:
        raise ApiError(
            409,
            "version_conflict",
            "El pedido fue modificado por otro operador. Recargue antes de continuar.",
            details={"current_status": order["status"], "current_version": current_version},
        )

    clean_notes = (body.notes.strip() or None) if body.notes is not None else None
    await fetch_one(
        conn,
        """UPDATE zaven.orders
              SET notes = %s,
                  version = version + 1
            WHERE id = %s
        RETURNING id""",
        [clean_notes, order["id"]],
    )
    return await get_admin_order_detail(conn, order_code)


async def redact_order_notes(conn: Any, order_code: str) -> OrderRedactNotesOut:
    """Suprime irreversiblemente PII en notes vía zaven.redact_order_notes (Ley 1581)."""
    exists = await fetch_one(
        conn,
        "SELECT id FROM zaven.orders WHERE order_code = %s",
        [order_code],
    )
    if not exists:
        raise ApiError(404, "not_found", f"Pedido '{order_code}' no encontrado.")

    res = await fetch_one(
        conn,
        "SELECT zaven.redact_order_notes(%s) AS redacted",
        [order_code],
    )
    redacted_flag = bool(res["redacted"]) if res else False

    after = await fetch_one(
        conn,
        "SELECT order_code, notes_redacted_at FROM zaven.orders WHERE order_code = %s",
        [order_code],
    )
    assert after is not None and after["notes_redacted_at"] is not None
    return OrderRedactNotesOut(
        order_code=after["order_code"],
        redacted=redacted_flag,
        notes_redacted_at=after["notes_redacted_at"],
    )
