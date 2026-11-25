"""Enrutador administrativo de Gestión de Pedidos (/admin/v1/orders).

Protegido por require_admin (sesión HttpOnly OIDC o clave legacy en dev/test),
ejecuta todas las transacciones bajo db.admin(actor.audit_name) y devuelve
Cache-Control: no-store en todas las respuestas.
"""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Response

from ...db import Database
from ...schemas_orders import (
    ORDER_CODE_REGEX,
    AdminOrderDetailOut,
    AdminOrderPageOut,
    OrderConfirmIn,
    OrderNotesPatchIn,
    OrderRedactNotesOut,
    OrderStatus,
    OrderTransitionIn,
)
from ...security import Actor, require_admin
from ...services import orders_service
from .common import Offset, db_dep

router = APIRouter(prefix="/orders", tags=["Admin · Pedidos"])

OrderCodePath = Annotated[str, Path(pattern=ORDER_CODE_REGEX)]
OrdersLimit = Annotated[int, Query(ge=1, le=100)]


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


@router.get(
    "",
    response_model=AdminOrderPageOut,
    summary="Lista paginada de pedidos ordenada por fecha descendente con filtro y búsqueda",
    dependencies=[Depends(_no_store)],
)
async def list_admin_orders(
    status: Annotated[OrderStatus | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=40)] = None,
    limit: OrdersLimit = 20,
    offset: Offset = 0,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> AdminOrderPageOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.list_admin_orders(
            conn,
            status=status,
            q=q,
            limit=limit,
            offset=offset,
        )


@router.get(
    "/{order_code}",
    response_model=AdminOrderDetailOut,
    summary="Obtiene el detalle íntegro de un pedido, sus movimientos de inventario y su auditoría",
    dependencies=[Depends(_no_store)],
)
async def get_admin_order_detail(
    order_code: OrderCodePath,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> AdminOrderDetailOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.get_admin_order_detail(conn, order_code)


@router.patch(
    "/{order_code}/confirm",
    response_model=AdminOrderDetailOut,
    summary="Confirma atómicamente un pedido pendiente descontando inventario vía libro mayor",
    dependencies=[Depends(_no_store)],
)
async def confirm_admin_order(
    order_code: OrderCodePath,
    body: OrderConfirmIn,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> AdminOrderDetailOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.confirm_order(conn, order_code, body)


@router.patch(
    "/{order_code}/status",
    response_model=AdminOrderDetailOut,
    summary="Ejecuta transiciones controladas hacia paid, fulfilled o cancelled (con reintegro condicional)",
    dependencies=[Depends(_no_store)],
)
async def transition_admin_order_status(
    order_code: OrderCodePath,
    body: OrderTransitionIn,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> AdminOrderDetailOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.transition_order_status(conn, order_code, body)


@router.patch(
    "/{order_code}/notes",
    response_model=AdminOrderDetailOut,
    summary="Actualiza de forma auditada las notas operativas del pedido (incluso en estados finales)",
    dependencies=[Depends(_no_store)],
)
async def update_admin_order_notes(
    order_code: OrderCodePath,
    body: OrderNotesPatchIn,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> AdminOrderDetailOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.update_order_notes(conn, order_code, body)


@router.post(
    "/{order_code}/redact-notes",
    response_model=OrderRedactNotesOut,
    summary="Suprime irreversiblemente datos personales de las notas del pedido (Ley 1581 Habeas Data)",
    dependencies=[Depends(_no_store)],
)
async def redact_admin_order_notes(
    order_code: OrderCodePath,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> OrderRedactNotesOut:
    async with db.admin(actor.audit_name) as conn:
        return await orders_service.redact_order_notes(conn, order_code)
