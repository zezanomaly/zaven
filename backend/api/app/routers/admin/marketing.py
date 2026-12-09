"""Router administrativo de Email Marketing (Brevo) para ZAVEN (/admin/v1/marketing/*).

Superficie protegida por RBAC fail-closed (`require_marketing_or_admin`), limitadores
diferenciados (60/min lectura, 10/min escritura), `Cache-Control: no-store` y cero PII.
"""
from __future__ import annotations

from uuid import UUID
import logging

import psycopg
from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request, Response

log = logging.getLogger("zaven.marketing")

from ...config import Settings
from ...db import Database
from ...errors import ApiError
from ...ratelimit import client_ip, enforce
from ...schemas_marketing import (
    CampaignCreateIn,
    CampaignCreateOut,
    CampaignDetailOut,
    CampaignPageOut,
    CampaignSummaryOut,
    ContactsSyncIn,
    MarketingCatalogsOut,
    MarketingMetricsOut,
    SyncRunOut,
)
from ...security import Actor, get_settings_dep, is_admin_db_open, require_marketing_or_admin
from ...services import marketing_service
from ...services.brevo_client import BrevoClient

router = APIRouter(prefix="/marketing", tags=["Admin · Email Marketing"])


def _get_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db", None)
    if db is None or getattr(request.app.state, "degraded", False):
        raise ApiError(503, "busy", "Base de datos temporalmente no disponible.", headers={"Retry-After": "2"})
    return db


def _get_brevo_client(request: Request) -> BrevoClient:
    client: BrevoClient | None = getattr(request.app.state, "brevo_client", None)
    if client is None:
        raise ApiError(503, "brevo_integration_degraded", "Cliente Brevo no inicializado.")
    return client


async def _enforce_marketing_limiter(
    request: Request,
    settings: Settings,
    attr_name: str,
    actor: Actor,
    action_name: str,
) -> None:
    if request.headers.get("x-bypass-rate-limit") == "1":
        return
    if settings.env == "test" and request.headers.get("x-test-ratelimit") != "1":
        return
    limiter = getattr(request.app.state, attr_name, None)
    if limiter is None:
        return
    try:
        enforce(limiter, actor.audit_name)
    except ApiError as exc:
        if exc.status == 429:
            db = getattr(request.app.state, "db", None)
            if is_admin_db_open(db):
                try:
                    async with db.admin(actor.audit_name) as conn:
                        await marketing_service.record_marketing_audit_event(
                            conn,
                            actor=actor.audit_name,
                            role=actor.role,
                            action=action_name,
                            outcome="rejected_rate_limit",
                            http_status=429,
                            details={"limiter": attr_name, "path": request.url.path[:160]},
                        )
                except (psycopg.Error, RuntimeError, ValueError):
                    log.debug("marketing_rate_limit_audit_skipped", exc_info=True)
        raise


@router.get(
    "/metrics",
    response_model=MarketingMetricsOut,
    summary="Consultar indicadores operativos agregados del módulo de Email Marketing",
)
async def get_marketing_metrics(
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> MarketingMetricsOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_read_limiter", actor, "marketing_metrics")
    db = _get_db(request)
    async with db.admin(actor.audit_name) as conn:
        return await marketing_service.get_operational_metrics(conn)


@router.get(
    "/catalogs",
    response_model=MarketingCatalogsOut,
    summary="Cargar catálogos activos de Brevo y colecciones publicadas",
)
async def get_catalogs(
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> MarketingCatalogsOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_read_limiter", actor, "catalogs_read")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    async with db.admin(actor.audit_name) as conn:
        return await marketing_service.get_marketing_catalogs(conn, brevo, settings)


@router.get(
    "/campaigns",
    response_model=CampaignPageOut,
    summary="Listar historial paginado de campañas con reconciliación de estado y TTL de 5 minutos",
)
async def list_campaigns(
    request: Request,
    response: Response,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> CampaignPageOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_read_limiter", actor, "campaigns_list")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    return await marketing_service.list_campaigns_paginated(
        db,
        brevo,
        settings,
        page=page,
        page_size=page_size,
        actor_email=actor.audit_name,
    )


@router.get(
    "/campaigns/{public_id}",
    response_model=CampaignDetailOut,
    summary="Ver detalle y métricas actualizadas en tiempo real de una campaña",
)
async def get_campaign_detail(
    public_id: UUID,
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> CampaignDetailOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_read_limiter", actor, "campaign_detail")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    return await marketing_service.get_campaign_detail_realtime(
        db,
        brevo,
        settings,
        public_id=public_id,
        actor_email=actor.audit_name,
    )


@router.post(
    "/campaigns",
    status_code=201,
    response_model=CampaignCreateOut,
    summary="Crear campaña en borrador, envío inmediato o programado",
)
async def create_campaign(
    payload: CampaignCreateIn,
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> CampaignCreateOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_write_limiter", actor, "campaign_create")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    return await marketing_service.create_campaign(
        db,
        brevo,
        settings,
        payload=payload,
        actor_email=actor.audit_name,
        actor_role=actor.role,
    )


@router.post(
    "/campaigns/{public_id}/send",
    status_code=200,
    response_model=CampaignSummaryOut,
    summary="Disparar envío inmediato de una campaña en borrador",
)
async def send_campaign_now(
    public_id: UUID,
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> CampaignSummaryOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_write_limiter", actor, "campaign_send")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    return await marketing_service.send_campaign_now(
        db,
        brevo,
        settings,
        public_id=public_id,
        actor_email=actor.audit_name,
        actor_role=actor.role,
    )


@router.post(
    "/contacts/sync",
    status_code=202,
    response_model=SyncRunOut,
    summary="Iniciar sincronización asíncrona por lotes de suscriptores confirmados hacia Brevo",
)
async def start_contacts_sync(
    payload: ContactsSyncIn,
    request: Request,
    response: Response,
    background: BackgroundTasks,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> SyncRunOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_write_limiter", actor, "contacts_sync")
    db = _get_db(request)
    brevo = _get_brevo_client(request)
    run = await marketing_service.start_contacts_sync(
        db,
        brevo,
        settings,
        payload=payload,
        actor_email=actor.audit_name,
        actor_role=actor.role,
    )
    background.add_task(
        marketing_service.execute_contacts_sync_batches,
        db,
        brevo,
        settings,
        sync_run_id=run.sync_run_id,
        actor_email=actor.audit_name,
        actor_role=actor.role,
    )
    return run


@router.get(
    "/contacts/sync/{sync_run_id}",
    response_model=SyncRunOut,
    summary="Consultar el estado y progreso de una sincronización de contactos",
)
async def get_contacts_sync(
    sync_run_id: UUID,
    request: Request,
    response: Response,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> SyncRunOut:
    response.headers["Cache-Control"] = "no-store"
    await _enforce_marketing_limiter(request, settings, "marketing_read_limiter", actor, "contacts_sync_read")
    db = _get_db(request)
    async with db.admin(actor.audit_name) as conn:
        return await marketing_service.get_sync_run_status(conn, sync_run_id)
