"""Enrutador administrativo (/admin/v1/pages) para el CMS de páginas del Storefront
(034-storefront-pages-cms).

Cumple Constitución ZAVEN:
- Principio I: Integridad transaccional atómica y bloqueo optimista.
- Principio IV: require_admin (OAuth OIDC + PKCE) + Cache-Control: no-store.
- Principio V: async with db.admin(actor.audit_name) (sin yield para escritura).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, Response

from ...db import Database
from ...schemas_pages import (
    StorefrontPageDiscardIn,
    StorefrontPageDraftUpdateIn,
    StorefrontPageKey,
    StorefrontPageOut,
    StorefrontPagePublishIn,
    StorefrontPagesPreflightAuditOut,
    StorefrontPagesResponse,
)
from ...security import Actor, require_admin
from ...services import pages_service
from .common import db_dep

router = APIRouter(prefix="/pages", tags=["Admin Storefront Pages CMS"])


@router.get(
    "",
    response_model=StorefrontPagesResponse,
    summary="Obtener configuración completa (borrador y publicado) de las 5 páginas administrables",
)
async def list_pages(
    response: Response,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPagesResponse:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.get_all_admin_pages(conn)


@router.get(
    "/publish/preflight",
    response_model=StorefrontPagesPreflightAuditOut,
    summary="Ejecutar verificación previa de publicación y cálculo de diferencias por página",
)
async def preflight_audit(
    response: Response,
    page_key: StorefrontPageKey | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPagesPreflightAuditOut:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.audit_pages_preflight(conn, target_page_key=page_key)


@router.post(
    "/publish",
    response_model=StorefrontPagesResponse,
    summary="Publicar borrador de una página específica o de todas las pendientes",
)
async def publish_pages(
    body: StorefrontPagePublishIn,
    response: Response,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPagesResponse:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.publish_pages(
            conn=conn,
            page_key=body.page_key,
            actor=actor.audit_name,
            expected_revision_id=body.expected_revision_id,
            expected_revisions=body.expected_revisions,
        )


@router.post(
    "/draft/discard",
    response_model=StorefrontPagesResponse,
    summary="Descartar borrador de una página específica o de todas las pendientes",
)
async def discard_page_draft(
    body: StorefrontPageDiscardIn,
    response: Response,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPagesResponse:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.discard_page_draft(
            conn=conn,
            page_key=body.page_key,
            actor=actor.audit_name,
            expected_revision_id=body.expected_revision_id,
            expected_revisions=body.expected_revisions,
        )


@router.get(
    "/{page_key}",
    response_model=StorefrontPageOut,
    summary="Obtener configuración administrativa de una página específica",
)
async def get_page(
    page_key: str,
    response: Response,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPageOut:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.get_admin_page(conn, page_key)


@router.put(
    "/{page_key}/draft",
    response_model=StorefrontPageOut,
    summary="Guardar borrador de una página con validación estricta y concurrencia optimista",
)
async def save_page_draft(
    page_key: str,
    body: StorefrontPageDraftUpdateIn,
    response: Response,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPageOut:
    response.headers["Cache-Control"] = "no-store"
    async with db.admin(actor.audit_name) as conn:
        return await pages_service.save_page_draft(
            conn=conn,
            page_key=page_key,
            draft_payload=body.draft_payload,
            actor=actor.audit_name,
            expected_revision_id=body.expected_revision_id,
        )
