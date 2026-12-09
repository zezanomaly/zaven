"""Captura de interesados (doble opt-in) y baja. Único camino de escritura público: funciones SECURITY DEFINER."""
from __future__ import annotations

import hashlib
import logging
import secrets
from urllib.parse import quote

import psycopg
from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response

log = logging.getLogger("zaven.marketing")

from ...config import Settings
from ...db import Database
from ...errors import ApiError
from ...lead_audit import emit_lead_audit_event
from ...ratelimit import RateLimiter, client_ip, enforce
from ...schemas_public import (
    ConfirmIn,
    ConfirmOut,
    LeadAccepted,
    LeadIn,
    LeadRateLimitedErrorOut,
    LeadStructuredErrorOut,
    UnsubscribeIn,
    UnsubscribeOut,
)
from ...sqlutil import fetch_one

router = APIRouter(prefix="/v1", tags=["Interesados"])


def _db(request: Request) -> Database:
    return request.app.state.db


def _ip(request: Request) -> str:
    settings = getattr(request.app.state, "settings", None)
    trusted = settings.parsed_trusted_proxies if settings else ()
    return client_ip(request, trusted_proxies=trusted)


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


@router.post(
    "/leads",
    status_code=202,
    response_model=LeadAccepted,
    dependencies=[Depends(_no_store)],
    responses={
        422: {
            "model": LeadStructuredErrorOut,
            "description": "Entrada inválida rechazada bajo taxonomía cerrada (VALIDATION_ERROR) sin details internos.",
        },
        429: {
            "model": LeadRateLimitedErrorOut,
            "description": "Cuota de frecuencia excedida (máx. 5 req/min por conexión física o proxy confiable).",
        },
        503: {
            "model": LeadStructuredErrorOut,
            "description": "Indisponibilidad temporal síncrona en persistencia o programación de correo (TEMPORARY_UNAVAILABLE).",
        },
    },
)
async def register_lead(body: LeadIn, request: Request, background: BackgroundTasks, db: Database = Depends(_db)):
    """Registra un interesado con su autorización y envía el correo de confirmación (doble opt-in).

    La respuesta es idéntica si el correo es nuevo, está pendiente (vigente o expirado),
    ya estaba activo, dado de baja, anonimizado o proviene del campo señuelo anti-bots:
    no permite descubrir qué correos existen. El correo se despacha de forma asíncrona
    únicamente cuando el resultado es `pending_confirmation`.
    """
    settings: Settings = request.app.state.settings
    limiter: RateLimiter = request.app.state.lead_limiter
    request.state.lead_origin = body.source

    try:
        enforce(limiter, _ip(request))
    except ApiError as exc:
        if exc.status == 429:
            emit_lead_audit_event(
                origin=body.source,
                action="lead.subscribe",
                error_code="RATE_LIMITED",
            )
        raise

    if body.website:  # señuelo anti-bots: se responde igual y no se guarda nada
        emit_lead_audit_event(
            origin=body.source,
            action="lead.subscribe",
            error_code="HONEYPOT_TRIGGERED",
        )
        return LeadAccepted()

    token = secrets.token_urlsafe(32)  # el token en claro solo existe aquí y en el correo
    token_hash = hashlib.sha256(token.encode()).digest()

    try:
        async with db.web(read_only=False) as conn:
            row = await fetch_one(
                conn,
                "SELECT zaven.register_lead(%s, %s, %s, %s, %s, %s, %s, make_interval(hours => %s)) AS result",
                [
                    body.email,
                    body.full_name,
                    body.purpose,
                    body.collection_slug,
                    body.source,
                    settings.consent_policy_version,
                    token_hash,
                    settings.confirmation_ttl_hours,
                ],
            )
            result = row["result"] if row else None
            if result == "pending_confirmation":
                mailer = getattr(request.app.state, "mailer", None)
                if mailer is None or not hasattr(mailer, "send_confirmation"):
                    raise RuntimeError("mailer_unavailable")
                link = f"{settings.frontend_base_url.rstrip('/')}/confirmar?token={quote(token)}"
                background.add_task(mailer.send_confirmation, body.email, body.full_name, link, body.source)
    except (ApiError, psycopg.Error):
        raise
    except Exception as exc:
        emit_lead_audit_event(
            origin=body.source,
            action="lead.subscribe",
            error_code="TEMPORARY_UNAVAILABLE",
        )
        log.error("lead_schedule_failed origin=%s exc=%s", body.source, type(exc).__name__)
        raise ApiError(
            503,
            "TEMPORARY_UNAVAILABLE",
            "No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos.",
            headers={"Retry-After": "300"},
        ) from exc

    return LeadAccepted()


@router.post("/leads/confirm", response_model=ConfirmOut, dependencies=[Depends(_no_store)])
@router.post("/subscriptions/confirm", response_model=ConfirmOut, dependencies=[Depends(_no_store)])
async def confirm_subscription(body: ConfirmIn, request: Request, db: Database = Depends(_db)):
    """Confirma la suscripción con el token del correo. Es POST (no GET) para que los escáneres de enlaces
    de los proveedores de correo no la confirmen sin intervención del titular."""
    enforce(request.app.state.token_limiter, _ip(request))
    token_hash = hashlib.sha256(body.token.encode()).digest()
    async with db.web(read_only=False) as conn:
        row = await fetch_one(conn, "SELECT zaven.confirm_subscription(%s) AS confirmed", [token_hash])
    if not row or not row["confirmed"]:
        raise ApiError(400, "invalid_or_expired_token", "El enlace no es válido, venció o ya fue usado.")
    return ConfirmOut()


@router.post("/leads/unsubscribe", response_model=UnsubscribeOut, dependencies=[Depends(_no_store)])
@router.post("/subscriptions/unsubscribe", response_model=UnsubscribeOut, dependencies=[Depends(_no_store)])
async def unsubscribe(body: UnsubscribeIn, request: Request, db: Database = Depends(_db)):
    """Baja inmediata e idempotente. Responde igual si el identificador no existe (no confirma existencia)."""
    enforce(request.app.state.token_limiter, _ip(request))
    async with db.web(read_only=False) as conn:
        res = await fetch_one(conn, "SELECT zaven.unsubscribe_lead(%s) AS n", [body.lead_id])

    # FR-019: Propagación saliente inmediata hacia Brevo (best-effort con outbox cifrado; nunca bloquea ni enumera)
    settings: Settings | None = getattr(request.app.state, "settings", None)
    brevo_client = getattr(request.app.state, "brevo_client", None)
    admin_pool = getattr(db, "admin_pool", None)
    admin_db_open = bool(admin_pool is not None and getattr(admin_pool, "_opened", False) and not getattr(admin_pool, "closed", False))
    if res and int(res["n"] or 0) > 0 and settings and settings.is_brevo_configured and brevo_client is not None and admin_db_open:
        try:
            async with db.admin("public:unsubscribe") as admin_conn:
                lead_row = await fetch_one(
                    admin_conn,
                    "SELECT email, erased_at FROM zaven.leads WHERE public_id = %s",
                    [body.lead_id],
                )
            if lead_row and lead_row.get("erased_at") is None:
                from ...services.marketing_service import propagate_lead_unsubscribe

                await propagate_lead_unsubscribe(
                    db,
                    brevo_client,
                    settings,
                    lead_public_id=body.lead_id,
                    email=lead_row["email"],
                    actor="public:unsubscribe",
                    role="public",
                )
        except (psycopg.Error, OSError, RuntimeError, ValueError) as exc:
            log.warning(
                "public_unsubscribe_brevo_propagation_deferred err=%s",
                type(exc).__name__,
            )
    return UnsubscribeOut()
