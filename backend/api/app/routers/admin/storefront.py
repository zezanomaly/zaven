"""Enrutador administrativo para la gestión de contenido del Storefront (CMS).
Conforme a la Constitución ZAVEN:
- Principio I: Integridad y transacciones atómicas.
- Principio III: Esquemas tipados con extra='forbid' y control de excepciones.
- Principio IV: Autenticación de operador con trazabilidad en bitácora.
- Principio V: db.admin(actor.audit_name) con conexiones centralizadas.
"""
from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Response

from ...db import Database
from ...errors import ApiError
from ...schemas_admin import (
    HeroSettingsIn,
    StorefrontDiscardIn,
    StorefrontPreflightAuditOut,
    StorefrontPublishIn,
    StorefrontSectionDraftUpdateIn,
    StorefrontSectionOut,
    StorefrontSettingsResponse,
)
from ...security import Actor, require_admin
from ...services import storefront_service
from .common import db_dep

log = logging.getLogger("zaven.admin.storefront")

router = APIRouter(prefix="/storefront", tags=["Admin Storefront CMS"])


@router.get("", response_model=StorefrontSettingsResponse, summary="Obtener configuración de todas las secciones del Storefront")
async def get_all_settings(
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSettingsResponse:
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.get_all_storefront_settings(conn)


@router.get("/sections/{section_key}", response_model=StorefrontSectionOut, summary="Obtener configuración de una sección específica")
async def get_section(
    section_key: str,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSectionOut:
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.get_section_settings(conn, section_key)


@router.put("/sections/{section_key}/draft", response_model=StorefrontSectionOut, summary="Guardar modificaciones de una sección en borrador")
async def save_draft(
    section_key: str,
    body: StorefrontSectionDraftUpdateIn,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSectionOut:
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.save_section_draft(
            conn=conn,
            section_key=section_key,
            draft_payload=body.draft_payload,
            actor=actor.audit_name,
            expected_revision_id=body.expected_revision_id,
        )


@router.put("/sections/hero", response_model=StorefrontSectionOut, summary="Actualizar borrador de sección Hero con fondos light y dark")
async def update_hero_section_contract(
    body: HeroSettingsIn,
    if_match: str | None = Header(None, alias="If-Match"),
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSectionOut:
    expected_rev: UUID | None = None
    if if_match:
        try:
            expected_rev = UUID(if_match.strip('"'))
        except ValueError:
            raise ApiError(400, "invalid_header", "Cabecera If-Match debe ser un UUID válido.")

    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.save_section_draft(
            conn=conn,
            section_key="hero",
            draft_payload=body.model_dump(),
            actor=actor.audit_name,
            expected_revision_id=expected_rev,
        )


@router.get(
    "/publish/preflight",
    response_model=StorefrontPreflightAuditOut,
    summary="Auditoría previa a la publicación de contenido del Storefront",
)
async def preflight_audit(
    section_key: str | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontPreflightAuditOut:
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.audit_storefront_preflight(
            conn=conn,
            target_section_key=section_key,
        )


@router.post("/publish", response_model=StorefrontSettingsResponse, summary="Publicar borrador de una sección o de todo el Storefront")
async def publish(
    body: StorefrontPublishIn | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSettingsResponse:
    section_key = body.section_key if body else None
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.publish_storefront(
            conn=conn,
            section_key=section_key,
            actor=actor.audit_name,
        )


@router.post("/draft/discard", response_model=StorefrontSettingsResponse, summary="Descartar borrador de una sección o de todo el Storefront")
async def discard(
    body: StorefrontDiscardIn | None = None,
    db: Database = Depends(db_dep),
    actor: Actor = Depends(require_admin),
) -> StorefrontSettingsResponse:
    section_key = body.section_key if body else None
    async with db.admin(actor.audit_name) as conn:
        return await storefront_service.discard_draft(
            conn=conn,
            section_key=section_key,
            actor=actor.audit_name,
        )
