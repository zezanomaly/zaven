"""Interesados (datos personales): lista de envío, baja y supresión. Solo se escribe mediante funciones de la base."""
from __future__ import annotations

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request

from ...db import Database
from ...schemas_admin import AnonymizeResult, LaunchListRowOut, UnsubscribeResult
from ...security import Actor, require_admin
from ...sqlutil import fetch_all, fetch_one
from .common import Limit, Offset, db_dep, not_found

router = APIRouter(tags=["Admin · Interesados"])


LeadStatusFilter = Literal["active", "pending", "all"]


def _status_clause(status_filter: LeadStatusFilter) -> str:
    if status_filter == "pending":
        return "s.status = 'pending'"
    if status_filter == "all":
        return "s.status IN ('active', 'pending')"
    return "s.status = 'active'"


@router.get("/collections/{slug}/launch-list", response_model=list[LaunchListRowOut],
            summary="Lista de envío del aviso de lanzamiento (Q10). Contiene correos: dato personal")
async def launch_list(
    slug: str,
    status: LeadStatusFilter = Query("active", description="Filtro de estado: active (confirmados), pending o all."),
    limit: Limit = 100,
    offset: Offset = 0,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    status_sql = _status_clause(status)
    async with db.admin(actor.audit_name) as conn:
        if not await fetch_one(conn, "SELECT 1 AS ok FROM zaven.collections WHERE slug = %s", [slug]):
            raise not_found("Colección")
        return await fetch_all(
            conn,
            f"""SELECT l.public_id, l.email, l.full_name, s.consent_given_at, s.consent_policy_version, s.status
                  FROM zaven.subscriptions s
                  JOIN zaven.collections c ON c.id = s.collection_id
                  JOIN zaven.leads l ON l.id = s.lead_id
                 WHERE c.slug = %s AND {status_sql} AND s.purpose = 'launch_notification' AND l.erased_at IS NULL
                 ORDER BY s.confirmed_at NULLS LAST, s.consent_given_at DESC, s.id DESC LIMIT %s OFFSET %s""",
            [slug, limit, offset],
        )


@router.get("/leads/brand-news", response_model=list[LaunchListRowOut],
            summary="Lista de interesados de Acceso Prioritario / Novedades Generales (brand_news). Dato personal")
async def brand_news_list(
    status: LeadStatusFilter = Query("active", description="Filtro de estado: active (confirmados), pending o all."),
    limit: Limit = 100,
    offset: Offset = 0,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    status_sql = _status_clause(status)
    async with db.admin(actor.audit_name) as conn:
        return await fetch_all(
            conn,
            f"""SELECT l.public_id, l.email, l.full_name, s.consent_given_at, s.consent_policy_version, s.status
                  FROM zaven.subscriptions s
                  JOIN zaven.leads l ON l.id = s.lead_id
                 WHERE s.purpose = 'brand_news' AND s.collection_id IS NULL AND {status_sql} AND l.erased_at IS NULL
                 ORDER BY s.confirmed_at NULLS LAST, s.consent_given_at DESC, s.id DESC LIMIT %s OFFSET %s""",
            [limit, offset],
        )


@router.post("/leads/{public_id}/unsubscribe", response_model=UnsubscribeResult)
async def unsubscribe_lead(
    public_id: UUID,
    request: Request,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    email_before: str | None = None
    async with db.admin(actor.audit_name) as conn:
        lead_row = await fetch_one(conn, "SELECT email, erased_at FROM zaven.leads WHERE public_id = %s", [public_id])
        if lead_row and lead_row.get("erased_at") is None:
            email_before = lead_row["email"]
        row = await fetch_one(conn, "SELECT zaven.unsubscribe_lead(%s) AS n", [public_id])

    unsub_count = int(row["n"]) if row and row.get("n") is not None else 0
    settings = getattr(request.app.state, "settings", None)
    brevo_client = getattr(request.app.state, "brevo_client", None)
    if email_before and settings and settings.is_brevo_configured and brevo_client is not None:
        from ...services.marketing_service import propagate_lead_unsubscribe

        await propagate_lead_unsubscribe(
            db,
            brevo_client,
            settings,
            lead_public_id=public_id,
            email=email_before,
            actor=actor.audit_name,
            role=actor.role,
        )
    return {"unsubscribed": unsub_count}


@router.post("/leads/{public_id}/anonymize", response_model=AnonymizeResult,
             summary="Supresión a solicitud del titular (Ley 1581): anonimiza y conserva la evidencia de consentimiento")
async def anonymize_lead(
    public_id: UUID,
    request: Request,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
):
    email_before: str | None = None
    async with db.admin(actor.audit_name) as conn:
        lead = await fetch_one(conn, "SELECT id, email, erased_at FROM zaven.leads WHERE public_id = %s", [public_id])
        if not lead:
            raise not_found("Interesado")
        if lead.get("erased_at") is None:
            email_before = lead["email"]
        row = await fetch_one(conn, "SELECT zaven.anonymize_lead(%s) AS done", [lead["id"]])

    anonymized = bool(row and row["done"])
    settings = getattr(request.app.state, "settings", None)
    brevo_client = getattr(request.app.state, "brevo_client", None)
    if anonymized and email_before and settings and settings.is_brevo_configured and brevo_client is not None:
        from ...services.marketing_service import propagate_lead_anonymize

        await propagate_lead_anonymize(
            db,
            brevo_client,
            settings,
            lead_public_id=public_id,
            email=email_before,
            actor=actor.audit_name,
            role=actor.role,
        )
    return {"anonymized": anonymized}
