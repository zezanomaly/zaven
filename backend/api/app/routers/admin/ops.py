"""Operación y auditoría de datos (consultas Q14, Q16, Q30 a Q34)."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query

from ...db import Database
from ...errors import ApiError
from ...schemas_admin import (ActivityOut, AuditRowOut, ChangeLogEntryOut, DeletionOut, IntegrityIssueOut, PriceChangeOut, ReadinessOut)
from ...security import Actor, require_admin
from ...sqlutil import fetch_all, fetch_one
from .common import Limit, db_dep, not_found

router = APIRouter(tags=["Admin · Operación y auditoría"])

Hours = Annotated[int, Query(ge=1, le=24 * 90, description="Ventana en horas.")]


@router.get("/ops/readiness", response_model=list[ReadinessOut], summary="Qué le falta a cada pieza para publicarse (Q14)")
async def readiness(status: Annotated[str | None, Query(pattern="^(draft|published|archived)$")] = "draft",
                    db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT code, name, status, collection_slug, is_publishable, issues
                 FROM zaven.v_admin_product_readiness WHERE (%s::text IS NULL OR status = %s) ORDER BY code""",
            [status, status],
        )


@router.get("/ops/integrity", response_model=list[IntegrityIssueOut],
            summary="Invariantes que los CHECK no garantizan de forma continua (Q16). Debe devolver lista vacía")
async def integrity(db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(conn, "SELECT issue_type, subject_id, detail FROM zaven.v_admin_integrity_issues")


@router.get("/audit/records/{table}/{record_id}", response_model=list[AuditRowOut], summary="Historial de una fila (Q30)")
async def record_history(table: Annotated[str, Path(pattern=r"^[a-z_]{1,63}$")], record_id: Annotated[str, Path(max_length=80)],
                         limit: Limit = 100, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT id, changed_at, actor, action, changed_columns FROM audit.change_log
                WHERE table_name = %s AND record_id = %s ORDER BY changed_at DESC, id DESC LIMIT %s""",
            [table, record_id, limit],
        )


@router.get("/audit/products/{code}/price-timeline", response_model=list[PriceChangeOut], summary="Cambios de precio de una pieza (Q31)")
async def price_timeline(code: str, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        product = await fetch_one(conn, "SELECT id FROM zaven.products WHERE code = %s", [code])
        if not product:
            raise not_found("Pieza")
        rows = await fetch_all(
            conn,
            """SELECT changed_at, actor,
                      (lag(new_data ->> 'price_cop') OVER w)::bigint AS previous_price_cop,
                      (new_data ->> 'price_cop')::bigint AS price_cop
                 FROM audit.change_log
                WHERE table_name = 'products' AND record_id = %s AND action IN ('INSERT','UPDATE')
                  AND (action = 'INSERT' OR 'price_cop' = ANY (changed_columns))
               WINDOW w AS (ORDER BY changed_at, id) ORDER BY changed_at, id""",
            [str(product["id"])],
        )
    return rows


@router.get("/audit/activity", response_model=list[ActivityOut], summary="Actividad por operador y tabla (Q32)")
async def activity(hours: Hours = 168, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT actor, table_name, action, count(*) AS changes, max(changed_at) AS last_change
                 FROM audit.change_log WHERE changed_at >= now() - make_interval(hours => %s)
                GROUP BY actor, table_name, action ORDER BY changes DESC, actor, table_name""",
            [hours],
        )


@router.get("/audit/deletions", response_model=list[DeletionOut], summary="Borrados recientes con su valor anterior (Q34)")
async def deletions(hours: Hours = 168, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT changed_at, actor, table_name, record_id, old_data FROM audit.change_log
                WHERE action = 'DELETE' AND changed_at >= now() - make_interval(hours => %s) ORDER BY changed_at DESC""",
            [hours],
        )


@router.get("/audit/events", response_model=list[ChangeLogEntryOut], summary="Listado cronológico de eventos con diffs (Q35)")
async def audit_events(
    table: Annotated[str | None, Query(max_length=63, pattern=r"^[a-z_]{1,63}$")] = None,
    action: Annotated[str | None, Query(pattern="^(INSERT|UPDATE|DELETE)$")] = None,
    actor: Annotated[str | None, Query(max_length=120)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    db: Database = Depends(db_dep),
    current_actor: Actor = Depends(require_admin),
):
    actor_pattern = f"%{actor}%" if actor else None
    async with db.admin(current_actor.audit_name) as conn:
        return await fetch_all(
            conn,
            """SELECT id, changed_at, actor, table_name, record_id, action, changed_columns,
                      old_data AS old_values, new_data AS new_values
                 FROM audit.change_log
                WHERE (%s::text IS NULL OR table_name = %s)
                  AND (%s::text IS NULL OR action = %s)
                  AND (%s::text IS NULL OR actor ILIKE %s)
                ORDER BY changed_at DESC, id DESC
                LIMIT %s OFFSET %s""",
            [table, table, action, action, actor_pattern, actor_pattern, limit, offset],
        )
