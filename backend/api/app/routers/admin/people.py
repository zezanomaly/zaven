"""Interesados (datos personales): lista de envío, baja y supresión. Solo se escribe mediante funciones de la base."""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends

from ...db import Database
from ...schemas_admin import AnonymizeResult, LaunchListRowOut, UnsubscribeResult
from ...security import Actor, require_admin
from ...sqlutil import fetch_all, fetch_one
from .common import Limit, Offset, db_dep, not_found

router = APIRouter(tags=["Admin · Interesados"])


@router.get("/collections/{slug}/launch-list", response_model=list[LaunchListRowOut],
            summary="Lista de envío del aviso de lanzamiento (Q10). Contiene correos: dato personal")
async def launch_list(slug: str, limit: Limit = 100, offset: Offset = 0, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        if not await fetch_one(conn, "SELECT 1 AS ok FROM zaven.collections WHERE slug = %s", [slug]):
            raise not_found("Colección")
        return await fetch_all(
            conn,
            """SELECT l.public_id, l.email, l.full_name, s.consent_given_at, s.consent_policy_version
                 FROM zaven.subscriptions s
                 JOIN zaven.collections c ON c.id = s.collection_id
                 JOIN zaven.leads l ON l.id = s.lead_id
                WHERE c.slug = %s AND s.status = 'active' AND s.purpose = 'launch_notification' AND l.erased_at IS NULL
                ORDER BY s.confirmed_at, s.id LIMIT %s OFFSET %s""",
            [slug, limit, offset],
        )


@router.post("/leads/{public_id}/unsubscribe", response_model=UnsubscribeResult)
async def unsubscribe_lead(public_id: UUID, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        row = await fetch_one(conn, "SELECT zaven.unsubscribe_lead(%s) AS n", [public_id])
    return {"unsubscribed": row["n"] if row else 0}


@router.post("/leads/{public_id}/anonymize", response_model=AnonymizeResult,
             summary="Supresión a solicitud del titular (Ley 1581): anonimiza y conserva la evidencia de consentimiento")
async def anonymize_lead(public_id: UUID, db: Database = Depends(db_dep), actor: Actor = Depends(require_admin)):
    async with db.admin(actor.audit_name) as conn:
        lead = await fetch_one(conn, "SELECT id FROM zaven.leads WHERE public_id = %s", [public_id])
        if not lead:
            raise not_found("Interesado")
        row = await fetch_one(conn, "SELECT zaven.anonymize_lead(%s) AS done", [lead["id"]])
    return {"anonymized": bool(row and row["done"])}
