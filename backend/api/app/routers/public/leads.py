"""Captura de interesados (doble opt-in) y baja. Único camino de escritura público: funciones SECURITY DEFINER."""
from __future__ import annotations

import hashlib
import secrets
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response

from ...config import Settings
from ...db import Database
from ...errors import ApiError
from ...ratelimit import RateLimiter, client_ip, enforce
from ...schemas_public import (ConfirmIn, ConfirmOut, LeadAccepted, LeadIn, UnsubscribeIn, UnsubscribeOut)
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


@router.post("/leads", status_code=202, response_model=LeadAccepted, dependencies=[Depends(_no_store)])
async def register_lead(body: LeadIn, request: Request, background: BackgroundTasks, db: Database = Depends(_db)):
    """Registra un interesado con su autorización y envía el correo de confirmación (doble opt-in).

    La respuesta es idéntica si el correo es nuevo, está pendiente o ya estaba activo: no permite descubrir
    qué correos existen. El correo solo se envía cuando hay una confirmación pendiente.
    """
    settings: Settings = request.app.state.settings
    limiter: RateLimiter = request.app.state.lead_limiter
    enforce(limiter, _ip(request))

    if body.website:  # señuelo anti-bots: se responde igual y no se guarda nada
        return LeadAccepted()

    token = secrets.token_urlsafe(32)  # el token en claro solo existe aquí y en el correo
    token_hash = hashlib.sha256(token.encode()).digest()

    async with db.web(read_only=False) as conn:
        row = await fetch_one(
            conn,
            "SELECT zaven.register_lead(%s, %s, %s, %s, %s, %s, %s, make_interval(hours => %s)) AS result",
            [body.email, body.full_name, body.purpose, body.collection_slug, body.source,
             settings.consent_policy_version, token_hash, settings.confirmation_ttl_hours],
        )
    if row and row["result"] == "pending_confirmation":
        link = f"{settings.frontend_base_url.rstrip('/')}/confirmar?token={quote(token)}"
        background.add_task(request.app.state.mailer.send_confirmation, body.email.strip().lower(), body.full_name, link)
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
        await fetch_one(conn, "SELECT zaven.unsubscribe_lead(%s) AS n", [body.lead_id])
    return UnsubscribeOut()
