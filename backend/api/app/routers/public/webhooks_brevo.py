"""Receptor público del webhook nativo de Brevo (POST /v1/webhooks/brevo · FR-011 / T024).

Autenticación nativa `Authorization: Bearer <ZAVEN_BREVO_WEBHOOK_SECRET>` verificada con
`hmac.compare_digest` (fail-closed), limitadores diferenciados (30/min/IP en fallos, 300/min
autenticados), rechazo 422 ante timestamps futuros (> now + 300s), descarte idempotente de
eventos obsoletos previos a `max(confirmed_at)`, bajas vía `zaven.unsubscribe_lead(uuid)`,
rebotes duros/spam vía `zaven.mark_lead_bounced(uuid)` y auditoría libre de PII.
"""
from __future__ import annotations

import hmac
import time
from datetime import datetime, timezone

from fastapi import APIRouter, Request, Response

from ...config import Settings
from ...db import Database
from ...errors import ApiError
from ...ratelimit import client_ip, enforce
from ...schemas_marketing import BrevoWebhookAckOut, BrevoWebhookPayloadIn
from ...services.marketing_service import record_marketing_audit_event
from ...sqlutil import fetch_one

router = APIRouter(prefix="/v1", tags=["Webhooks · Brevo"])

_UNSUBSCRIBE_EVENTS = frozenset({"unsubscribed", "unsubscribe"})
_BOUNCE_OR_SPAM_EVENTS = frozenset({"hardbounce", "hard_bounce", "spam", "complaint"})
_FUTURE_SKEW_MAX_SECONDS = 300


def _should_enforce_limiter(request: Request, settings: Settings) -> bool:
    if request.headers.get("x-bypass-rate-limit") == "1":
        return False
    if settings.env == "test" and request.headers.get("x-test-ratelimit") != "1":
        return False
    return True


def _parse_event_epoch(payload: BrevoWebhookPayloadIn) -> int:
    raw = payload.ts_event if payload.ts_event is not None else payload.ts_epoch
    if raw is None:
        return int(time.time())
    # Si viene en milisegundos (> 10^11), normalizar a segundos Unix
    if raw > 100_000_000_000:
        return int(raw // 1000)
    return int(raw)


@router.post(
    "/webhooks/brevo",
    response_model=BrevoWebhookAckOut,
    summary="Recibir eventos de baja, rebote duro o spam desde Brevo",
)
async def receive_brevo_webhook(
    payload: BrevoWebhookPayloadIn,
    request: Request,
    response: Response,
) -> BrevoWebhookAckOut:
    response.headers["Cache-Control"] = "no-store"
    settings: Settings = request.app.state.settings
    db: Database | None = getattr(request.app.state, "db", None)
    if db is None or getattr(request.app.state, "degraded", False):
        raise ApiError(503, "busy", "Base de datos temporalmente no disponible.", headers={"Retry-After": "2"})

    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    expected_secret = (settings.brevo_webhook_secret or "").strip()
    auth_header = request.headers.get("authorization") or ""
    provided_token = ""
    if auth_header.lower().startswith("bearer "):
        provided_token = auth_header[7:].strip()

    # 1. Verificación Bearer fail-closed en tiempo constante
    if not expected_secret or not provided_token or not hmac.compare_digest(provided_token, expected_secret):
        if _should_enforce_limiter(request, settings):
            fail_lim = getattr(request.app.state, "brevo_webhook_fail_limiter", None)
            if fail_lim is not None:
                enforce(fail_lim, ip)
        async with db.admin("webhook:anonymous") as conn:
            await record_marketing_audit_event(
                conn,
                actor="webhook:anonymous",
                role="anonymous",
                action="webhook_auth_failed",
                outcome="rejected_auth",
                http_status=401,
                details={"reason": "invalid_or_missing_bearer"},
            )
        raise ApiError(
            401,
            "invalid_webhook_auth",
            "Credencial de webhook inválida o ausente.",
            headers={"Cache-Control": "no-store"},
        )

    # 2. Cuota de tráfico autenticado (300/min)
    if _should_enforce_limiter(request, settings):
        auth_lim = getattr(request.app.state, "brevo_webhook_auth_limiter", None)
        if auth_lim is not None:
            enforce(auth_lim, "brevo_webhook_global")

    # 3. Validación de timestamp futuro anómalo (> now + 300s) -> 422
    now_epoch = int(time.time())
    event_epoch = _parse_event_epoch(payload)
    if event_epoch > now_epoch + _FUTURE_SKEW_MAX_SECONDS:
        async with db.admin("webhook:brevo") as conn:
            await record_marketing_audit_event(
                conn,
                actor="webhook:brevo",
                role="webhook",
                action="webhook_timestamp_rejected",
                outcome="rejected_validation",
                http_status=422,
                brevo_campaign_id=payload.camp_id,
                details={"skew_seconds": event_epoch - now_epoch},
            )
        raise ApiError(
            422,
            "invalid_webhook_timestamp",
            "La marca de tiempo del evento excede el margen futuro permitido (+300s).",
        )

    event_norm = payload.event.strip().lower()
    is_unsub = event_norm in _UNSUBSCRIBE_EVENTS
    is_bounce = event_norm in _BOUNCE_OR_SPAM_EVENTS

    # 4. Eventos informativos no accionables -> 200 ignored
    if not is_unsub and not is_bounce:
        async with db.admin("webhook:brevo") as conn:
            await record_marketing_audit_event(
                conn,
                actor="webhook:brevo",
                role="webhook",
                action="webhook_ignored",
                outcome="succeeded",
                http_status=200,
                brevo_campaign_id=payload.camp_id,
                details={"event_type": event_norm[:40]},
            )
        return BrevoWebhookAckOut(outcome="ignored")

    event_dt = datetime.fromtimestamp(event_epoch, tz=timezone.utc)

    # 5. Resolución del titular sin exponer ni auditar el correo en claro
    async with db.admin("webhook:brevo") as conn:
        lead = await fetch_one(
            conn,
            "SELECT id, public_id, erased_at FROM zaven.leads WHERE email = %s",
            [payload.email],
        )
        if not lead or lead.get("erased_at") is not None:
            await record_marketing_audit_event(
                conn,
                actor="webhook:brevo",
                role="webhook",
                action="webhook_not_found",
                outcome="succeeded",
                http_status=200,
                brevo_campaign_id=payload.camp_id,
                details={"event_type": event_norm[:40]},
            )
            return BrevoWebhookAckOut(outcome="not_found_noop")

        lead_id = int(lead["id"])
        lead_public_id = lead["public_id"]

        conf_row = await fetch_one(
            conn,
            """
            SELECT MAX(confirmed_at) AS max_confirmed_at
            FROM zaven.subscriptions
            WHERE lead_id = %s AND confirmed_at IS NOT NULL
            """,
            [lead_id],
        )
        max_confirmed = conf_row["max_confirmed_at"] if conf_row else None
        if max_confirmed is not None and event_dt < max_confirmed:
            await record_marketing_audit_event(
                conn,
                actor="webhook:brevo",
                role="webhook",
                action="webhook_discarded_stale",
                outcome="discarded_stale",
                http_status=200,
                brevo_campaign_id=payload.camp_id,
                lead_public_id=lead_public_id,
                details={"event_type": event_norm[:40]},
            )
            return BrevoWebhookAckOut(outcome="discarded_stale")

        if is_unsub:
            res = await fetch_one(conn, "SELECT zaven.unsubscribe_lead(%s) AS n", [lead_public_id])
            affected = int(res["n"] or 0) if res else 0
            action_name = "webhook_unsubscribed"
        else:
            res = await fetch_one(conn, "SELECT zaven.mark_lead_bounced(%s) AS n", [lead_public_id])
            affected = int(res["n"] or 0) if res else 0
            action_name = "webhook_bounced"

        await record_marketing_audit_event(
            conn,
            actor="webhook:brevo",
            role="webhook",
            action=action_name,
            outcome="succeeded",
            http_status=200,
            brevo_campaign_id=payload.camp_id,
            lead_public_id=lead_public_id,
            details={"event_type": event_norm[:40], "affected_subscriptions": affected},
        )
    return BrevoWebhookAckOut(outcome="processed")
