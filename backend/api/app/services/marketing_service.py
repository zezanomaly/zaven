"""Servicio de dominio de Email Marketing (Brevo) para ZAVEN.

Responsabilidades fundacionales (T012) y operativas (US1..US5):
- Cifrado AEAD Fernet (clave derivada con HKDF-SHA256 desde ZAVEN_SESSION_SECRET) para
  correos efímeros en zaven.brevo_propagation_outbox.
- Escritura de auditoría inmutable sin PII ni secretos en zaven.marketing_audit_events.
- Cálculo exacto de tasas con Decimal (ROUND_HALF_UP a 2 decimales, 0.00 ante divisor 0)
  y evaluación de semáforos KPI.
- Gestión de catálogos, campañas, sincronización por lotes, programación Colombia (UTC-5),
  reconciliación, métricas operativas y drenaje concurrente del outbox (FR-019).
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import math
import re
import time
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from ..config import Settings
from ..errors import (
    ApiError,
    BrevoIntegrationDegradedError,
    BrevoOutboxPendingError,
    CampaignNotInDraftError,
    EmptyRecipientListError,
    InvalidBrevoResourceError,
    RateLimitedError,
    ScheduleMarginTooShortError,
)
from ..schemas_marketing import (
    BrevoListOut,
    BrevoSenderOut,
    BrevoTemplateOut,
    CampaignBenchmarksOut,
    CampaignCreateIn,
    CampaignCreateOut,
    CampaignDetailOut,
    CampaignMetricsDetailOut,
    CampaignPageOut,
    CampaignSummaryOut,
    CollectionOptionOut,
    ContactsSyncIn,
    MarketingCatalogsOut,
    MarketingMetricsOut,
    SyncRunOut,
)
from .brevo_client import BrevoClient, BrevoDegradedError, BrevoProviderError

log = logging.getLogger("zaven.marketing")
log_metrics = logging.getLogger("zaven.metrics")

_OUTBOX_HKDF_SALT = b"zaven-brevo-outbox-aead-salt-v1"
_OUTBOX_HKDF_INFO = b"zaven:brevo:propagation:outbox:fernet:v1"

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_SECRET_RE = re.compile(r"(xkeysib-[A-Za-z0-9._-]+|Bearer\s+[A-Za-z0-9._-]{8,})", re.IGNORECASE)

FORBIDDEN_AUDIT_KEYS: frozenset[str] = frozenset(
    {
        "email",
        "email_address",
        "correo",
        "api_key",
        "api-key",
        "apikey",
        "secret",
        "password",
        "token",
        "authorization",
        "cookie",
        "bearer",
        "lead_id",
        "collection_id",
        "id",
        "encrypted_email",
        "ciphertext",
        "brevo_api_key",
        "brevo_webhook_secret",
        "session_secret",
    }
)

_ZERO_PCT = Decimal("0.00")
_HUNDRED = Decimal("100")
_TWO_DEC = Decimal("0.01")

KPI_DELIVERY_MIN_PCT = Decimal("98.00")
KPI_OPEN_MIN_PCT = Decimal("25.00")
KPI_CLICK_MIN_PCT = Decimal("3.00")
KPI_UNSUBSCRIBE_MAX_PCT = Decimal("0.50")


# ---------------------------------------------------------------------------
# AEAD Fernet (HKDF-SHA256 desde ZAVEN_SESSION_SECRET) para outbox efímero
# ---------------------------------------------------------------------------


def derive_outbox_fernet(session_secret: str) -> Fernet:
    """Deriva una clave Fernet de 32 bytes determinista con HKDF-SHA256 (fail-closed)."""
    secret = (session_secret or "").strip()
    if not secret:
        raise ValueError("ZAVEN_SESSION_SECRET es obligatorio para derivar la clave AEAD del outbox.")
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=_OUTBOX_HKDF_SALT,
        info=_OUTBOX_HKDF_INFO,
    )
    key_raw = hkdf.derive(secret.encode("utf-8"))
    return Fernet(base64.urlsafe_b64encode(key_raw))


def encrypt_outbox_email(email: str, session_secret: str) -> bytes:
    """Cifra un correo normalizado con AEAD Fernet antes de persistirlo en el outbox."""
    norm = (email or "").strip().lower()
    if not norm or "@" not in norm:
        raise ValueError("Correo inválido para cifrado en outbox.")
    fernet = derive_outbox_fernet(session_secret)
    return fernet.encrypt(norm.encode("utf-8"))


def decrypt_outbox_email(ciphertext: bytes | memoryview, session_secret: str) -> str:
    """Descifra un correo almacenado en zaven.brevo_propagation_outbox."""
    fernet = derive_outbox_fernet(session_secret)
    raw = bytes(ciphertext)
    return fernet.decrypt(raw).decode("utf-8").strip().lower()


# ---------------------------------------------------------------------------
# Auditoría inmutable sin PII ni secretos (zaven.marketing_audit_events)
# ---------------------------------------------------------------------------


def _validate_audit_value(val: Any, path: str) -> Any:
    if isinstance(val, dict):
        sanitized: dict[str, Any] = {}
        for k, v in val.items():
            key_str = str(k)
            if key_str.strip().lower() in FORBIDDEN_AUDIT_KEYS:
                raise ValueError(f"Clave prohibida en metadatos de auditoría: {path}{key_str}")
            sanitized[key_str] = _validate_audit_value(v, f"{path}{key_str}.")
        return sanitized
    if isinstance(val, list):
        return [_validate_audit_value(item, f"{path}[].") for item in val]
    if isinstance(val, str):
        if _EMAIL_RE.search(val) or _SECRET_RE.search(val):
            raise ValueError(f"Valor con PII o secreto prohibido en metadatos de auditoría: {path}")
        return val
    return val


def sanitize_audit_metadata(metadata: dict[str, Any] | None) -> dict[str, Any]:
    """Valida recursivamente que los metadatos de auditoría no contengan PII, secretos ni IDs internos."""
    if not metadata:
        return {}
    return _validate_audit_value(metadata, "")


async def record_marketing_audit_event(
    conn: Any,
    *,
    actor: str,
    role: str,
    action: str,
    outcome: str = "succeeded",
    http_status: int = 200,
    campaign_public_id: UUID | str | None = None,
    brevo_campaign_id: int | None = None,
    template_id: int | None = None,
    list_id: int | None = None,
    sync_run_public_id: UUID | str | None = None,
    lead_public_id: UUID | str | None = None,
    details: dict[str, Any] | None = None,
) -> int:
    """Inserta un evento inmutable en zaven.marketing_audit_events usando placeholders %s."""
    clean_details = sanitize_audit_metadata(details)
    sql = """
        INSERT INTO zaven.marketing_audit_events (
            actor,
            role,
            action,
            outcome,
            http_status,
            campaign_public_id,
            brevo_campaign_id,
            template_id,
            list_id,
            sync_run_public_id,
            lead_public_id,
            details
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
        RETURNING id
    """
    async with conn.cursor() as cur:
        await cur.execute(
            sql,
            (
                actor,
                role,
                action,
                outcome,
                int(http_status),
                str(campaign_public_id) if campaign_public_id is not None else None,
                brevo_campaign_id,
                template_id,
                list_id,
                str(sync_run_public_id) if sync_run_public_id is not None else None,
                str(lead_public_id) if lead_public_id is not None else None,
                json.dumps(clean_details, default=str),
            ),
        )
        row = await cur.fetchone()
    return int(row["id"] if isinstance(row, dict) else row[0])


# ---------------------------------------------------------------------------
# Cálculo exacto Decimal y semáforos KPI (FR-009 / SC-005)
# ---------------------------------------------------------------------------


def compute_rate_pct(numerator: int, denominator: int) -> Decimal:
    """Calcula porcentaje exacto con Decimal ROUND_HALF_UP a 2 decimales (0.00 si divisor <= 0)."""
    if denominator <= 0 or numerator <= 0:
        return _ZERO_PCT
    raw = (Decimal(numerator) * _HUNDRED) / Decimal(denominator)
    return raw.quantize(_TWO_DEC, rounding=ROUND_HALF_UP)


def compute_campaign_metrics(
    *,
    sent_count: int,
    delivered_count: int,
    unique_opens_count: int,
    unique_clicks_count: int,
    unsubscriptions_count: int,
    hard_bounces_count: int,
    soft_bounces_count: int,
) -> CampaignMetricsDetailOut:
    """Construye métricas consolidadas y evaluación de semáforos KPI de ZAVEN."""
    sent = max(0, int(sent_count))
    delivered = max(0, int(delivered_count))
    opens = max(0, int(unique_opens_count))
    clicks = max(0, int(unique_clicks_count))
    unsubs = max(0, int(unsubscriptions_count))
    hard_b = max(0, int(hard_bounces_count))
    soft_b = max(0, int(soft_bounces_count))

    delivery_rate = compute_rate_pct(delivered, sent)
    open_rate = compute_rate_pct(opens, delivered)
    click_rate = compute_rate_pct(clicks, delivered)
    unsub_rate = compute_rate_pct(unsubs, delivered)

    return CampaignMetricsDetailOut(
        sent=sent,
        delivered=delivered,
        delivery_rate_pct=float(delivery_rate),
        unique_opens=opens,
        open_rate_pct=float(open_rate),
        unique_clicks=clicks,
        click_rate_pct=float(click_rate),
        unsubscriptions=unsubs,
        unsubscribe_rate_pct=float(unsub_rate),
        total_bounces=hard_b + soft_b,
        hard_bounces=hard_b,
        soft_bounces=soft_b,
        benchmarks=CampaignBenchmarksOut(
            delivery_meets_target=delivery_rate >= KPI_DELIVERY_MIN_PCT,
            open_meets_target=open_rate >= KPI_OPEN_MIN_PCT,
            click_meets_target=click_rate >= KPI_CLICK_MIN_PCT,
            unsubscribe_within_target=unsub_rate < KPI_UNSUBSCRIBE_MAX_PCT,
        ),
    )


# ---------------------------------------------------------------------------
# Drenaje concurrente de outbox y propagación saliente FR-019 (T022)
# ---------------------------------------------------------------------------


async def count_pending_outbox_rows(conn: Any) -> int:
    async with conn.cursor() as cur:
        await cur.execute("SELECT COUNT(*)::int AS cnt FROM zaven.brevo_propagation_outbox")
        row = await cur.fetchone()
    if row is None:
        return 0
    return int(row["cnt"] if isinstance(row, dict) else row[0])


async def enqueue_brevo_propagation_outbox(
    db: Any,
    settings: Settings,
    *,
    lead_public_id: UUID,
    operation: str,
    email: str,
    last_error: str,
    actor: str = "system:outbox_enqueue",
) -> None:
    """Encola un correo cifrado AEAD Fernet en la cola efímera de reintentos (FR-019)."""
    ciphertext = encrypt_outbox_email(email, settings.session_secret)
    safe_error = _EMAIL_RE.sub("[redacted]", _SECRET_RE.sub("[redacted]", last_error or "provider_error"))[:295]
    async with db.admin(actor) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO zaven.brevo_propagation_outbox (
                    lead_public_id,
                    operation,
                    encrypted_email,
                    attempts,
                    last_error,
                    next_retry_at
                )
                VALUES (%s, %s, %s, 1, %s, now() + interval '30 seconds')
                ON CONFLICT (lead_public_id, operation)
                DO UPDATE SET
                    encrypted_email = EXCLUDED.encrypted_email,
                    attempts = zaven.brevo_propagation_outbox.attempts + 1,
                    last_error = EXCLUDED.last_error,
                    next_retry_at = now() + interval '30 seconds'
                """,
                (lead_public_id, operation, ciphertext, safe_error),
            )


async def drain_brevo_propagation_outbox(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    limit: int = 100,
) -> dict[str, int]:
    """Drena filas vencidas del outbox usando FOR UPDATE SKIP LOCKED y borra físicamente al confirmar."""
    processed = 0
    deleted = 0
    failed = 0
    unlink_ids = [settings.brevo_default_list_id] if settings.brevo_default_list_id else None

    async with db.admin("system:outbox_drain") as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                SELECT id, lead_public_id, operation, encrypted_email, attempts
                FROM zaven.brevo_propagation_outbox
                WHERE next_retry_at <= now()
                ORDER BY id ASC
                LIMIT %s
                FOR UPDATE SKIP LOCKED
                """,
                (limit,),
            )
            rows = await cur.fetchall()

        for row in rows:
            processed += 1
            row_id = int(row["id"])
            lead_pub = row["lead_public_id"]
            operation = str(row["operation"])
            attempts = int(row["attempts"] or 0)

            try:
                email = decrypt_outbox_email(row["encrypted_email"], settings.session_secret)
            except Exception:
                # Si la fila quedó corrupta o irrecuperable, no revelar contenido y eliminar
                async with conn.cursor() as cur:
                    await cur.execute("DELETE FROM zaven.brevo_propagation_outbox WHERE id = %s", (row_id,))
                failed += 1
                continue

            try:
                if operation == "unsubscribe":
                    await brevo_client.blacklist_contact(email, unlink_list_ids=unlink_ids)
                else:
                    await brevo_client.delete_contact(email, unlink_list_ids=unlink_ids)
            except (BrevoDegradedError, BrevoProviderError, Exception) as exc:
                failed += 1
                backoff_secs = min(3600, 30 * (2 ** min(attempts, 8)))
                safe_err = _EMAIL_RE.sub("[redacted]", _SECRET_RE.sub("[redacted]", str(exc)))[:295]
                async with conn.cursor() as cur:
                    await cur.execute(
                        """
                        UPDATE zaven.brevo_propagation_outbox
                        SET attempts = attempts + 1,
                            last_error = %s,
                            next_retry_at = now() + make_interval(secs => %s)
                        WHERE id = %s
                        """,
                        (safe_err, backoff_secs, row_id),
                    )
                continue

            # Confirmado (2xx / 404 idempotente): borrado físico inmediato
            async with conn.cursor() as cur:
                await cur.execute("DELETE FROM zaven.brevo_propagation_outbox WHERE id = %s", (row_id,))
            deleted += 1
            await record_marketing_audit_event(
                conn,
                actor="system:outbox_drain",
                role="public",
                action=f"outbox_{operation}_propagated",
                outcome="succeeded",
                http_status=200,
                lead_public_id=lead_pub,
                details={"attempts": attempts + 1},
            )

        remaining = await count_pending_outbox_rows(conn)

    return {"processed": processed, "deleted": deleted, "failed": failed, "remaining": remaining}


async def propagate_lead_unsubscribe(
    db: Any,
    brevo_client: BrevoClient | None,
    settings: Settings | None,
    *,
    lead_public_id: UUID,
    email: str | None,
    actor: str,
    role: str,
) -> None:
    """Propaga una baja directa de ZAVEN a Brevo (FR-019); ante fallo encola cifrado sin revertir."""
    if not settings or not settings.is_brevo_configured or brevo_client is None:
        return
    norm_email = (email or "").strip().lower()
    if not norm_email or "@" not in norm_email or norm_email.endswith("@erased.invalid"):
        return

    unlink_ids = [settings.brevo_default_list_id] if settings.brevo_default_list_id else None
    try:
        await brevo_client.blacklist_contact(norm_email, unlink_list_ids=unlink_ids)
        async with db.admin(actor) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor,
                role=role,
                action="lead_unsubscribe_propagated",
                outcome="succeeded",
                http_status=200,
                lead_public_id=lead_public_id,
            )
    except Exception as exc:
        await enqueue_brevo_propagation_outbox(
            db,
            settings,
            lead_public_id=lead_public_id,
            operation="unsubscribe",
            email=norm_email,
            last_error=str(exc),
            actor=actor,
        )
        async with db.admin(actor) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor,
                role=role,
                action="lead_unsubscribe_propagated",
                outcome="queued_retry",
                http_status=503,
                lead_public_id=lead_public_id,
                details={"provider_error_type": type(exc).__name__},
            )


async def propagate_lead_anonymize(
    db: Any,
    brevo_client: BrevoClient | None,
    settings: Settings | None,
    *,
    lead_public_id: UUID,
    email: str | None,
    actor: str,
    role: str,
) -> None:
    """Propaga una supresión/anonimización (Ley 1581) a Brevo (FR-019); ante fallo encola cifrado."""
    if not settings or not settings.is_brevo_configured or brevo_client is None:
        return
    norm_email = (email or "").strip().lower()
    if not norm_email or "@" not in norm_email or norm_email.endswith("@erased.invalid"):
        return

    unlink_ids = [settings.brevo_default_list_id] if settings.brevo_default_list_id else None
    try:
        await brevo_client.delete_contact(norm_email, unlink_list_ids=unlink_ids)
        async with db.admin(actor) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor,
                role=role,
                action="lead_anonymize_propagated",
                outcome="succeeded",
                http_status=200,
                lead_public_id=lead_public_id,
            )
    except Exception as exc:
        await enqueue_brevo_propagation_outbox(
            db,
            settings,
            lead_public_id=lead_public_id,
            operation="anonymize",
            email=norm_email,
            last_error=str(exc),
            actor=actor,
        )
        async with db.admin(actor) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor,
                role=role,
                action="lead_anonymize_propagated",
                outcome="queued_retry",
                http_status=503,
                lead_public_id=lead_public_id,
                details={"provider_error_type": type(exc).__name__},
            )


async def _preflight_outbox_guard(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
) -> None:
    """Bloquea despachos o sincronizaciones si existen bajas/supresiones sin propagar (FR-019)."""
    async with db.admin("system:outbox_preflight") as conn:
        pending = await count_pending_outbox_rows(conn)
    if pending <= 0:
        return
    result = await drain_brevo_propagation_outbox(db, brevo_client, settings)
    if result.get("remaining", 0) > 0:
        raise BrevoOutboxPendingError(
            details={"pending_outbox_count": result["remaining"]},
        )


# ---------------------------------------------------------------------------
# Helpers de mapeo SQL -> DTO (US1..US4)
# ---------------------------------------------------------------------------

_CAMPAIGN_SELECT_COLS = """
    id,
    public_id,
    brevo_campaign_id,
    name,
    subject,
    status,
    template_id,
    list_id,
    sender_id,
    sender_name,
    sender_email,
    scheduled_at,
    recipients_count,
    sent_count,
    delivered_count,
    unique_opens_count,
    unique_clicks_count,
    unsubscriptions_count,
    hard_bounces_count,
    soft_bounces_count,
    failure_reason,
    created_by,
    dispatched_at,
    completed_at,
    last_reconciled_at,
    created_at
"""


def _campaign_row_to_summary(row: dict[str, Any]) -> CampaignSummaryOut:
    return CampaignSummaryOut(
        public_id=row["public_id"],
        brevo_campaign_id=int(row["brevo_campaign_id"]),
        name=row["name"],
        subject=row["subject"],
        status=row["status"],
        template_id=int(row["template_id"]),
        list_id=int(row["list_id"]),
        sender_name=row["sender_name"],
        sender_email=row["sender_email"],
        scheduled_at=row["scheduled_at"],
        recipients_count=int(row["recipients_count"] or 0),
        delivered_count=int(row["delivered_count"] or 0),
        unique_opens_count=int(row["unique_opens_count"] or 0),
        unique_clicks_count=int(row["unique_clicks_count"] or 0),
        unsubscriptions_count=int(row["unsubscriptions_count"] or 0),
        failure_reason=row["failure_reason"],
        created_by=row["created_by"],
        dispatched_at=row["dispatched_at"],
        completed_at=row["completed_at"],
        last_reconciled_at=row["last_reconciled_at"],
        created_at=row["created_at"],
    )


# ---------------------------------------------------------------------------
# US1 (T015): Catálogos dinámicos, creación y envío inmediato de campañas
# ---------------------------------------------------------------------------


async def get_marketing_catalogs(
    conn: Any,
    brevo_client: BrevoClient,
    settings: Settings,
) -> MarketingCatalogsOut:
    """Obtiene plantillas activas, listas, remitentes verificados y colecciones publicadas."""
    async with conn.cursor() as cur:
        await cur.execute(
            """
            SELECT slug, name
            FROM zaven.collections
            WHERE status = 'published'
            ORDER BY launch_at DESC NULLS LAST, name ASC
            """
        )
        col_rows = await cur.fetchall()
    collections = [CollectionOptionOut(slug=r["slug"], name=r["name"]) for r in col_rows]

    if not settings.is_brevo_configured:
        return MarketingCatalogsOut(
            integration_status="degraded",
            degraded_reason="Integración con Brevo no configurada (falta clave API en el servidor).",
            default_list_id=settings.brevo_default_list_id,
            templates=[],
            lists=[],
            senders=[],
            collections=collections,
        )

    try:
        templates_raw, lists_raw, senders_raw = await asyncio.gather(
            brevo_client.list_active_templates(),
            brevo_client.list_contact_lists(),
            brevo_client.list_verified_senders(),
        )
    except BrevoDegradedError as exc:
        log.warning("brevo_catalogs_degraded: %s", exc)
        return MarketingCatalogsOut(
            integration_status="degraded",
            degraded_reason=str(exc),
            default_list_id=settings.brevo_default_list_id,
            templates=[],
            lists=[],
            senders=[],
            collections=collections,
        )
    except BrevoProviderError as exc:
        log.warning("brevo_catalogs_provider_error: %s", exc)
        return MarketingCatalogsOut(
            integration_status="degraded",
            degraded_reason="El proveedor de correo no respondió correctamente al consultar catálogos.",
            default_list_id=settings.brevo_default_list_id,
            templates=[],
            lists=[],
            senders=[],
            collections=collections,
        )

    return MarketingCatalogsOut(
        integration_status="ready",
        degraded_reason=None,
        default_list_id=settings.brevo_default_list_id,
        templates=[
            BrevoTemplateOut(id=t.id, name=t.name, subject=t.subject, is_active=t.is_active)
            for t in templates_raw
            if t.is_active
        ],
        lists=[
            BrevoListOut(id=lst.id, name=lst.name, confirmed_subscribers=lst.confirmed_subscribers)
            for lst in lists_raw
        ],
        senders=[
            BrevoSenderOut(id=s.id, name=s.name, email=s.email, is_active=s.is_active)
            for s in senders_raw
            if s.is_active
        ],
        collections=collections,
    )


try:
    BOGOTA_TZ = ZoneInfo("America/Bogota")
except ZoneInfoNotFoundError:
    BOGOTA_TZ = timezone(timedelta(hours=-5))

SCHEDULE_MIN_MARGIN_SECONDS = 300


def validate_and_format_bogota_schedule(scheduled_at: datetime | None) -> tuple[datetime, str]:
    """Valida margen >= 300s en America/Bogota (UTC-5) y retorna (dt_bogota, iso_con_offset)."""
    if scheduled_at is None:
        raise ScheduleMarginTooShortError()
    aware = scheduled_at.replace(tzinfo=BOGOTA_TZ) if scheduled_at.tzinfo is None else scheduled_at
    bogota_dt = aware.astimezone(BOGOTA_TZ)
    now_bogota = datetime.now(BOGOTA_TZ)
    if (bogota_dt - now_bogota).total_seconds() < SCHEDULE_MIN_MARGIN_SECONDS:
        raise ScheduleMarginTooShortError()
    return bogota_dt, bogota_dt.isoformat(timespec="seconds")


_SENDER_EMAIL_RE = re.compile(r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$")


async def _validate_brevo_resources_for_campaign(
    brevo_client: BrevoClient,
    *,
    template_id: int,
    sender_id: int,
    list_id: int,
) -> tuple[Any | None, Any | None, Any | None, str | None, ApiError | None]:
    """Revalida plantilla activa, remitente verificado (RFC 5322) y lista con >=1 suscriptor en Brevo (FR-002/FR-004)."""
    try:
        templates_raw, lists_raw, senders_raw = await asyncio.gather(
            brevo_client.list_active_templates(),
            brevo_client.list_contact_lists(),
            brevo_client.list_verified_senders(),
        )
    except BrevoDegradedError as exc:
        raise BrevoIntegrationDegradedError(str(exc)) from exc
    except BrevoProviderError as exc:
        raise ApiError(502, "brevo_provider_error", "No fue posible validar recursos contra Brevo.") from exc

    template = next((t for t in templates_raw if t.is_active and t.id == template_id), None)
    if template is None:
        return (
            None,
            None,
            None,
            "invalid_template",
            InvalidBrevoResourceError("La plantilla seleccionada no existe o no está activa en Brevo."),
        )

    sender = next((s for s in senders_raw if s.is_active and s.id == sender_id), None)
    if sender is None:
        return (
            None,
            None,
            None,
            "invalid_sender",
            InvalidBrevoResourceError("El remitente seleccionado no existe o no está verificado en Brevo."),
        )
    sender_email_norm = (sender.email or "").strip().lower()
    sender_name_norm = (sender.name or "").strip()
    if (
        len(sender_email_norm) > 254
        or not _SENDER_EMAIL_RE.fullmatch(sender_email_norm)
        or not (2 <= len(sender_name_norm) <= 80)
    ):
        return (
            None,
            None,
            None,
            "invalid_sender_metadata",
            InvalidBrevoResourceError("Los metadatos del remitente en Brevo no cumplen el formato válido."),
        )

    target_list = next((lst for lst in lists_raw if lst.id == list_id), None)
    if target_list is None:
        return (
            None,
            None,
            None,
            "invalid_list",
            InvalidBrevoResourceError("La lista destinataria seleccionada no existe en Brevo."),
        )
    if target_list.confirmed_subscribers < 1:
        return (None, None, None, "empty_recipient_list", EmptyRecipientListError())

    return template, sender, target_list, None, None


async def create_campaign(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    payload: CampaignCreateIn,
    actor_email: str,
    actor_role: str,
) -> CampaignCreateOut:
    """Crea una campaña en Brevo y la registra localmente con soporte para borrador y envío inmediato."""
    if payload.idempotency_key:
        async with db.admin(actor_email) as conn:
            async with conn.cursor() as cur:
                await cur.execute(
                    f"SELECT {_CAMPAIGN_SELECT_COLS} FROM zaven.email_campaigns WHERE idempotency_key = %s",
                    (payload.idempotency_key,),
                )
                existing = await cur.fetchone()
        if existing is not None:
            return CampaignCreateOut(
                campaign=_campaign_row_to_summary(existing),
                partial_created=False,
                dispatch_error=None,
            )

    if not settings.is_brevo_configured:
        raise BrevoIntegrationDegradedError()

    scheduled_bogota_dt: datetime | None = None
    scheduled_at_iso: str | None = None
    if payload.dispatch_mode == "schedule":
        try:
            scheduled_bogota_dt, scheduled_at_iso = validate_and_format_bogota_schedule(payload.scheduled_at)
        except ScheduleMarginTooShortError:
            async with db.admin(actor_email) as conn:
                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="campaign_schedule",
                    outcome="rejected_validation",
                    http_status=422,
                    template_id=payload.template_id,
                    list_id=payload.list_id,
                    details={"reason": "schedule_margin_too_short"},
                )
            raise

    if payload.dispatch_mode in ("send_now", "schedule"):
        await _preflight_outbox_guard(db, brevo_client, settings)

    # Revalidación estricta del lado servidor contra Brevo (FR-002 / FR-004)
    template, sender, target_list, rejection_reason, rejection_err = await _validate_brevo_resources_for_campaign(
        brevo_client,
        template_id=payload.template_id,
        sender_id=payload.sender_id,
        list_id=payload.list_id,
    )
    if rejection_err is not None or template is None or sender is None or target_list is None:
        async with db.admin(actor_email) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor_email,
                role=actor_role,
                action="campaign_create",
                outcome="rejected_validation",
                http_status=422,
                template_id=payload.template_id,
                list_id=payload.list_id,
                details={"reason": rejection_reason or "invalid_brevo_resource"},
            )
        raise rejection_err or InvalidBrevoResourceError("Recursos de Brevo inválidos.")

    # Creación en Brevo (0 reintentos automáticos - FR-020)
    try:
        brevo_campaign_id = await brevo_client.create_campaign(
            name=payload.name,
            subject=payload.subject,
            template_id=template.id,
            list_id=target_list.id,
            sender_id=sender.id,
            sender_name=sender.name,
            sender_email=sender.email,
            scheduled_at_iso=scheduled_at_iso,
        )
    except BrevoDegradedError as exc:
        raise BrevoIntegrationDegradedError(str(exc)) from exc
    except BrevoProviderError as exc:
        raise ApiError(502, "brevo_provider_error", "No fue posible crear la campaña en Brevo.") from exc

    initial_status = "scheduled" if payload.dispatch_mode == "schedule" else "draft"

    # Persistencia atómica inicial (draft o scheduled)
    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                f"""
                INSERT INTO zaven.email_campaigns (
                    brevo_campaign_id,
                    name,
                    subject,
                    status,
                    template_id,
                    list_id,
                    sender_id,
                    sender_name,
                    sender_email,
                    scheduled_at,
                    recipients_count,
                    idempotency_key,
                    created_by,
                    last_reconciled_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, now())
                RETURNING {_CAMPAIGN_SELECT_COLS}
                """,
                (
                    brevo_campaign_id,
                    payload.name,
                    payload.subject,
                    initial_status,
                    template.id,
                    target_list.id,
                    sender.id,
                    sender.name,
                    sender.email,
                    scheduled_bogota_dt,
                    target_list.confirmed_subscribers,
                    payload.idempotency_key,
                    actor_email,
                ),
            )
            created_row = await cur.fetchone()
        summary = _campaign_row_to_summary(created_row)
        await record_marketing_audit_event(
            conn,
            actor=actor_email,
            role=actor_role,
            action="campaign_schedule" if initial_status == "scheduled" else "campaign_create",
            outcome="succeeded",
            http_status=201,
            campaign_public_id=summary.public_id,
            brevo_campaign_id=brevo_campaign_id,
            template_id=template.id,
            list_id=target_list.id,
            details={"dispatch_mode": payload.dispatch_mode},
        )

    if payload.dispatch_mode in ("draft", "schedule"):
        return CampaignCreateOut(campaign=summary, partial_created=False, dispatch_error=None)

    # dispatch_mode == "send_now"
    try:
        await brevo_client.send_campaign_now(brevo_campaign_id)
    except (BrevoDegradedError, BrevoProviderError, Exception) as exc:
        err_msg = "La campaña se creó en borrador, pero el envío inmediato falló en Brevo. Puede dispararla con 'Enviar ahora'."
        async with db.admin(actor_email) as conn:
            async with conn.cursor() as cur:
                await cur.execute(
                    f"""
                    UPDATE zaven.email_campaigns
                    SET failure_reason = %s, last_reconciled_at = now()
                    WHERE public_id = %s
                    RETURNING {_CAMPAIGN_SELECT_COLS}
                    """,
                    (err_msg[:300], summary.public_id),
                )
                updated_row = await cur.fetchone()
            await record_marketing_audit_event(
                conn,
                actor=actor_email,
                role=actor_role,
                action="campaign_send",
                outcome="provider_error",
                http_status=502,
                campaign_public_id=summary.public_id,
                brevo_campaign_id=brevo_campaign_id,
                template_id=template.id,
                list_id=target_list.id,
                details={"partial_created": True, "provider_error_type": type(exc).__name__},
            )
        return CampaignCreateOut(
            campaign=_campaign_row_to_summary(updated_row),
            partial_created=True,
            dispatch_error=err_msg,
        )

    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                f"""
                UPDATE zaven.email_campaigns
                SET status = 'sending',
                    dispatched_at = now(),
                    failure_reason = NULL,
                    last_reconciled_at = now()
                WHERE public_id = %s
                RETURNING {_CAMPAIGN_SELECT_COLS}
                """,
                (summary.public_id,),
            )
            sent_row = await cur.fetchone()
        await record_marketing_audit_event(
            conn,
            actor=actor_email,
            role=actor_role,
            action="campaign_send",
            outcome="succeeded",
            http_status=200,
            campaign_public_id=summary.public_id,
            brevo_campaign_id=brevo_campaign_id,
            template_id=template.id,
            list_id=target_list.id,
        )
    return CampaignCreateOut(
        campaign=_campaign_row_to_summary(sent_row),
        partial_created=False,
        dispatch_error=None,
    )


async def send_campaign_now(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    public_id: UUID,
    actor_email: str,
    actor_role: str,
) -> CampaignSummaryOut:
    """Dispara el envío inmediato de un borrador con bloqueo FOR UPDATE anti-duplicado (409) y revalidación Brevo (T047)."""
    if not settings.is_brevo_configured:
        raise BrevoIntegrationDegradedError()

    await _preflight_outbox_guard(db, brevo_client, settings)

    deferred_error: ApiError | None = None
    result_summary: CampaignSummaryOut | None = None

    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {_CAMPAIGN_SELECT_COLS} FROM zaven.email_campaigns WHERE public_id = %s FOR UPDATE",
                (public_id,),
            )
            row = await cur.fetchone()

        if row is None:
            deferred_error = ApiError(404, "not_found", "La campaña solicitada no existe.")
        elif row["status"] != "draft":
            await record_marketing_audit_event(
                conn,
                actor=actor_email,
                role=actor_role,
                action="campaign_send",
                outcome="rejected_conflict",
                http_status=409,
                campaign_public_id=public_id,
                brevo_campaign_id=int(row["brevo_campaign_id"]),
                details={"current_status": str(row["status"])},
            )
            deferred_error = CampaignNotInDraftError()
        else:
            brevo_campaign_id = int(row["brevo_campaign_id"])
            template_id = int(row["template_id"])
            list_id = int(row["list_id"])
            sender_id = int(row["sender_id"])

            # T047 / FR-004: Revalidar recursos en Brevo antes de despachar /sendNow
            _, _, _, rejection_reason, rejection_err = await _validate_brevo_resources_for_campaign(
                brevo_client,
                template_id=template_id,
                sender_id=sender_id,
                list_id=list_id,
            )
            if rejection_err is not None:
                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="campaign_send",
                    outcome="rejected_validation",
                    http_status=422,
                    campaign_public_id=public_id,
                    brevo_campaign_id=brevo_campaign_id,
                    template_id=template_id,
                    list_id=list_id,
                    details={"reason": rejection_reason or "invalid_brevo_resource"},
                )
                deferred_error = rejection_err
            else:
                try:
                    await brevo_client.send_campaign_now(brevo_campaign_id)
                except BrevoDegradedError as exc:
                    raise BrevoIntegrationDegradedError(str(exc)) from exc
                except BrevoProviderError as exc:
                    raise ApiError(502, "brevo_provider_error", "No fue posible iniciar el envío en Brevo.") from exc

                async with conn.cursor() as cur:
                    await cur.execute(
                        f"""
                        UPDATE zaven.email_campaigns
                        SET status = 'sending',
                            dispatched_at = now(),
                            failure_reason = NULL,
                            last_reconciled_at = now()
                        WHERE id = %s
                        RETURNING {_CAMPAIGN_SELECT_COLS}
                        """,
                        (row["id"],),
                    )
                    updated = await cur.fetchone()

                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="campaign_send",
                    outcome="succeeded",
                    http_status=200,
                    campaign_public_id=public_id,
                    brevo_campaign_id=brevo_campaign_id,
                    template_id=template_id,
                    list_id=list_id,
                )
                result_summary = _campaign_row_to_summary(updated)

    if deferred_error is not None:
        raise deferred_error
    assert result_summary is not None
    return result_summary


# ---------------------------------------------------------------------------
# US2 (T022): Sincronización asíncrona por lotes filtrada por finalidad
# ---------------------------------------------------------------------------

SYNC_BATCH_SIZE = 1000
SYNC_QUOTA_MAX_RUNS = 3
SYNC_QUOTA_WINDOW_MINUTES = 60


def _sync_row_to_out(row: dict[str, Any]) -> SyncRunOut:
    duration_ms = row.get("duration_ms")
    duration_seconds = round(float(duration_ms) / 1000.0, 3) if duration_ms is not None else None
    return SyncRunOut(
        sync_run_id=row["public_id"],
        list_id=int(row["list_id"]),
        purpose=row["purpose"],
        collection_slug=row.get("collection_slug"),
        status=row["status"],
        total_eligible=int(row["total_eligible"] or 0),
        batches_completed=int(row["batches_completed"] or 0),
        batches_total=int(row["batches_total"] or 0),
        contacts_synced=int(row["contacts_synced"] or 0),
        contacts_excluded=int(row["contacts_excluded"] or 0),
        contacts_failed=int(row["contacts_failed"] or 0),
        duration_seconds=duration_seconds,
        error_summary=row.get("error_summary"),
        started_at=row["started_at"],
        finished_at=row.get("finished_at"),
    )


def _build_eligible_where_clause(
    *,
    purpose: str,
    collection_id: int | None,
    min_policy_version: str,
    cursor_lead_id: int,
) -> tuple[str, list[Any]]:
    clauses = [
        "l.id > %s",
        "l.erased_at IS NULL",
        "s.status = 'active'",
        "s.confirmed_at IS NOT NULL",
        "s.unsubscribed_at IS NULL",
        "s.purpose = %s",
    ]
    params: list[Any] = [cursor_lead_id, purpose]
    if purpose == "launch_notification":
        clauses.append("s.collection_id = %s")
        params.append(collection_id)
    else:
        clauses.append("s.collection_id IS NULL")
    if min_policy_version:
        clauses.append("s.consent_policy_version >= %s")
        params.append(min_policy_version)
    return " AND ".join(clauses), params


async def start_contacts_sync(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    payload: ContactsSyncIn,
    actor_email: str,
    actor_role: str,
) -> SyncRunOut:
    """Inicia una corrida asíncrona de sincronización aplicando preflight, validación de lista Brevo (T049), cuota 3/60m y lock único."""
    if not settings.is_brevo_configured:
        raise BrevoIntegrationDegradedError()

    await _preflight_outbox_guard(db, brevo_client, settings)

    # T049 / FR-002: Validar existencia real de payload.list_id en Brevo antes de iniciar la corrida
    try:
        lists_raw = await brevo_client.list_contact_lists()
    except BrevoDegradedError as exc:
        raise BrevoIntegrationDegradedError(str(exc)) from exc
    except BrevoProviderError as exc:
        raise ApiError(502, "brevo_provider_error", "No fue posible validar la lista destino contra Brevo.") from exc

    if not any(lst.id == payload.list_id for lst in lists_raw):
        async with db.admin(actor_email) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor_email,
                role=actor_role,
                action="contacts_sync",
                outcome="rejected_validation",
                http_status=422,
                list_id=payload.list_id,
                details={"reason": "invalid_list"},
            )
        raise InvalidBrevoResourceError("La lista destinataria seleccionada no existe en Brevo.")

    min_ver = (settings.min_valid_consent_policy_version or "").strip()
    deferred_error: ApiError | None = None
    result_run: SyncRunOut | None = None

    async with db.admin(actor_email) as conn:
        # Verificar si ya hay una corrida activa antes de evaluar cuota (409 tiene prioridad sobre 429)
        async with conn.cursor() as cur:
            await cur.execute(
                "SELECT 1 FROM zaven.brevo_sync_runs WHERE status = 'running' LIMIT 1"
            )
            has_running = await cur.fetchone() is not None

        if has_running:
            await record_marketing_audit_event(
                conn,
                actor=actor_email,
                role=actor_role,
                action="contacts_sync",
                outcome="rejected_conflict",
                http_status=409,
                list_id=payload.list_id,
                details={"reason": "sync_already_running"},
            )
            deferred_error = ApiError(
                409,
                "sync_already_running",
                "Ya existe una sincronización de contactos en curso. Espere a que finalice antes de iniciar otra.",
            )
        else:
            async with conn.cursor() as cur:
                # Cuota operativa: máximo 3 corridas cada 60 minutos
                await cur.execute(
                    """
                    SELECT COUNT(*)::int AS cnt
                    FROM zaven.brevo_sync_runs
                    WHERE started_at >= now() - make_interval(mins => %s)
                    """,
                    (SYNC_QUOTA_WINDOW_MINUTES,),
                )
                quota_row = await cur.fetchone()
                recent_count = int(quota_row["cnt"] if quota_row else 0)

            if recent_count >= SYNC_QUOTA_MAX_RUNS:
                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="contacts_sync",
                    outcome="rejected_rate_limit",
                    http_status=429,
                    list_id=payload.list_id,
                    details={"recent_runs": recent_count},
                )
                deferred_error = RateLimitedError(retry_after=3600)
            else:
                async with conn.cursor() as cur:
                    collection_id: int | None = None
                    collection_slug: str | None = None
                    if payload.purpose == "launch_notification":
                        await cur.execute(
                            "SELECT id, slug FROM zaven.collections WHERE slug = %s AND status = 'published'",
                            (payload.collection_slug,),
                        )
                        col_row = await cur.fetchone()
                        if col_row is None:
                            raise ApiError(404, "collection_not_available", "La colección indicada no existe o no está publicada.")
                        collection_id = int(col_row["id"])
                        collection_slug = str(col_row["slug"])

                    start_cursor = 0
                    if payload.resume_from_run_id is not None:
                        await cur.execute(
                            """
                            SELECT list_id, purpose, collection_id, status, last_processed_lead_id
                            FROM zaven.brevo_sync_runs
                            WHERE public_id = %s
                            """,
                            (payload.resume_from_run_id,),
                        )
                        prev = await cur.fetchone()
                        if prev is None:
                            raise ApiError(404, "not_found", "La corrida de sincronización previa no existe.")
                        if int(prev["list_id"]) != payload.list_id or str(prev["purpose"]) != payload.purpose:
                            raise ApiError(422, "invalid_resume_target", "La corrida a reanudar no coincide en lista o finalidad.")
                        start_cursor = int(prev["last_processed_lead_id"] or 0)

                    where_sql, where_params = _build_eligible_where_clause(
                        purpose=payload.purpose,
                        collection_id=collection_id,
                        min_policy_version=min_ver,
                        cursor_lead_id=start_cursor,
                    )
                    await cur.execute(
                        f"""
                        SELECT COUNT(DISTINCT l.id)::int AS eligible_cnt
                        FROM zaven.leads l
                        JOIN zaven.subscriptions s ON s.lead_id = l.id
                        WHERE {where_sql}
                        """,
                        where_params,
                    )
                    elig_row = await cur.fetchone()
                    total_eligible = int(elig_row["eligible_cnt"] if elig_row else 0)

                    await cur.execute("SELECT COUNT(*)::int AS total_leads FROM zaven.leads")
                    total_leads_row = await cur.fetchone()
                    total_leads = int(total_leads_row["total_leads"] if total_leads_row else 0)
                    contacts_excluded = max(0, total_leads - total_eligible)
                    batches_total = math.ceil(total_eligible / SYNC_BATCH_SIZE) if total_eligible > 0 else 0

                    await cur.execute(
                        """
                        INSERT INTO zaven.brevo_sync_runs (
                            list_id,
                            purpose,
                            collection_id,
                            status,
                            total_eligible,
                            batches_completed,
                            batches_total,
                            contacts_synced,
                            contacts_excluded,
                            contacts_failed,
                            last_processed_lead_id,
                            initiated_by
                        )
                        VALUES (%s, %s, %s, 'running', %s, 0, %s, 0, %s, 0, %s, %s)
                        RETURNING *
                        """,
                        (
                            payload.list_id,
                            payload.purpose,
                            collection_id,
                            total_eligible,
                            batches_total,
                            contacts_excluded,
                            start_cursor,
                            actor_email,
                        ),
                    )
                    run_row = dict(await cur.fetchone())
                    run_row["collection_slug"] = collection_slug

                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="contacts_sync_started",
                    outcome="succeeded",
                    http_status=202,
                    list_id=payload.list_id,
                    sync_run_public_id=run_row["public_id"],
                    details={"purpose": payload.purpose, "total_eligible": total_eligible},
                )
                result_run = _sync_row_to_out(run_row)

    if deferred_error is not None:
        raise deferred_error
    assert result_run is not None
    return result_run


async def execute_contacts_sync_batches(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    sync_run_id: UUID,
    actor_email: str,
    actor_role: str,
    batch_size: int = SYNC_BATCH_SIZE,
) -> None:
    """Procesa por lotes <= 1.000 los contactos elegibles y actualiza progreso en brevo_sync_runs."""
    t0 = time.monotonic()
    min_ver = (settings.min_valid_consent_policy_version or "").strip()

    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                SELECT id, public_id, list_id, purpose, collection_id, status,
                       total_eligible, last_processed_lead_id
                FROM zaven.brevo_sync_runs
                WHERE public_id = %s
                """,
                (sync_run_id,),
            )
            run = await cur.fetchone()
    if run is None or run["status"] != "running":
        return

    run_id = int(run["id"])
    list_id = int(run["list_id"])
    purpose = str(run["purpose"])
    collection_id = int(run["collection_id"]) if run["collection_id"] is not None else None
    cursor_id = int(run["last_processed_lead_id"] or 0)
    total_eligible = int(run["total_eligible"] or 0)
    synced_total = 0
    batches_done = 0

    while True:
        where_sql, where_params = _build_eligible_where_clause(
            purpose=purpose,
            collection_id=collection_id,
            min_policy_version=min_ver,
            cursor_lead_id=cursor_id,
        )
        async with db.admin(actor_email) as conn:
            async with conn.cursor() as cur:
                await cur.execute(
                    f"""
                    SELECT DISTINCT ON (l.id) l.id, l.email, l.full_name
                    FROM zaven.leads l
                    JOIN zaven.subscriptions s ON s.lead_id = l.id
                    WHERE {where_sql}
                    ORDER BY l.id ASC
                    LIMIT %s
                    """,
                    [*where_params, batch_size],
                )
                rows = await cur.fetchall()

        if not rows:
            break

        # Minimización estricta de atributos (Ley 1581): solo email + NOMBRE ("" si NULL)
        contacts_payload = [
            {
                "email": str(r["email"]).strip().lower(),
                "attributes": {"NOMBRE": (str(r["full_name"]).strip() if r["full_name"] else "")},
            }
            for r in rows
        ]

        try:
            await brevo_client.import_contacts_batch(list_id=list_id, contacts=contacts_payload)
        except Exception as exc:
            elapsed_ms = max(0, int((time.monotonic() - t0) * 1000))
            remaining_failed = max(len(rows), total_eligible - synced_total)
            final_status = "partial_failure" if synced_total > 0 else "failed"
            safe_err = _EMAIL_RE.sub("[redacted]", _SECRET_RE.sub("[redacted]", str(exc)))[:490]
            async with db.admin(actor_email) as conn:
                async with conn.cursor() as cur:
                    await cur.execute(
                        """
                        UPDATE zaven.brevo_sync_runs
                        SET status = %s,
                            batches_completed = %s,
                            contacts_synced = %s,
                            contacts_failed = %s,
                            last_processed_lead_id = %s,
                            duration_ms = %s,
                            error_summary = %s,
                            finished_at = now()
                        WHERE id = %s
                        """,
                        (
                            final_status,
                            batches_done,
                            synced_total,
                            remaining_failed,
                            cursor_id,
                            elapsed_ms,
                            safe_err,
                            run_id,
                        ),
                    )
                await record_marketing_audit_event(
                    conn,
                    actor=actor_email,
                    role=actor_role,
                    action="contacts_sync_completed",
                    outcome="provider_error",
                    http_status=502,
                    list_id=list_id,
                    sync_run_public_id=sync_run_id,
                    details={
                        "status": final_status,
                        "contacts_synced": synced_total,
                        "contacts_failed": remaining_failed,
                    },
                )
            return

        cursor_id = int(rows[-1]["id"])
        synced_total += len(rows)
        batches_done += 1

        async with db.admin(actor_email) as conn:
            async with conn.cursor() as cur:
                await cur.execute(
                    """
                    UPDATE zaven.brevo_sync_runs
                    SET batches_completed = %s,
                        contacts_synced = %s,
                        last_processed_lead_id = %s
                    WHERE id = %s
                    """,
                    (batches_done, synced_total, cursor_id, run_id),
                )

    elapsed_ms = max(0, int((time.monotonic() - t0) * 1000))
    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                """
                UPDATE zaven.brevo_sync_runs
                SET status = 'completed',
                    batches_completed = %s,
                    contacts_synced = %s,
                    contacts_failed = 0,
                    last_processed_lead_id = %s,
                    duration_ms = %s,
                    finished_at = now()
                WHERE id = %s
                """,
                (batches_done, synced_total, cursor_id, elapsed_ms, run_id),
            )
        await record_marketing_audit_event(
            conn,
            actor=actor_email,
            role=actor_role,
            action="contacts_sync_completed",
            outcome="succeeded",
            http_status=200,
            list_id=list_id,
            sync_run_public_id=sync_run_id,
            details={
                "status": "completed",
                "contacts_synced": synced_total,
                "batches_completed": batches_done,
            },
        )


async def get_sync_run_status(conn: Any, sync_run_id: UUID) -> SyncRunOut:
    async with conn.cursor() as cur:
        await cur.execute(
            """
            SELECT r.*, c.slug AS collection_slug
            FROM zaven.brevo_sync_runs r
            LEFT JOIN zaven.collections c ON c.id = r.collection_id
            WHERE r.public_id = %s
            """,
            (sync_run_id,),
        )
        row = await cur.fetchone()
    if row is None:
        raise ApiError(404, "not_found", "La corrida de sincronización solicitada no existe.")
    return _sync_row_to_out(dict(row))


# ---------------------------------------------------------------------------
# US4 (T033): Listado paginado con TTL de 5 min y detalle en tiempo real
# ---------------------------------------------------------------------------

SENT_RECONCILE_TTL_SECONDS = 300
_NON_TERMINAL_STATUSES = frozenset({"draft", "scheduled", "sending"})


async def _reconcile_campaign_row(
    conn: Any,
    brevo_client: BrevoClient,
    row: dict[str, Any],
) -> dict[str, Any]:
    """Consulta Brevo GET /v3/emailCampaigns/{id} y persiste estado y métricas actualizadas."""
    brevo_id = int(row["brevo_campaign_id"])
    try:
        snapshot = await brevo_client.get_campaign(brevo_id)
    except Exception as exc:
        log.warning("campaign_reconcile_skipped brevo_id=%s err=%s", brevo_id, type(exc).__name__)
        return row

    if snapshot is None:
        return row

    stats = snapshot.stats
    recipients = max(int(row.get("recipients_count") or 0), snapshot.recipients_count, stats.sent)
    async with conn.cursor() as cur:
        await cur.execute(
            f"""
            UPDATE zaven.email_campaigns
            SET status = %s,
                recipients_count = %s,
                sent_count = %s,
                delivered_count = %s,
                unique_opens_count = %s,
                unique_clicks_count = %s,
                unsubscriptions_count = %s,
                hard_bounces_count = %s,
                soft_bounces_count = %s,
                completed_at = CASE
                    WHEN %s = 'sent' AND completed_at IS NULL THEN now()
                    ELSE completed_at
                END,
                last_reconciled_at = now()
            WHERE id = %s
            RETURNING {_CAMPAIGN_SELECT_COLS}
            """,
            (
                snapshot.status,
                recipients,
                stats.sent,
                stats.delivered,
                stats.unique_opens,
                stats.unique_clicks,
                stats.unsubscriptions,
                stats.hard_bounces,
                stats.soft_bounces,
                snapshot.status,
                row["id"],
            ),
        )
        updated = await cur.fetchone()
    return dict(updated) if updated is not None else row


def _should_reconcile_in_list(row: dict[str, Any], now_utc: datetime) -> bool:
    status = str(row["status"])
    if status in _NON_TERMINAL_STATUSES:
        return True
    if status == "sent":
        last_rec = row.get("last_reconciled_at")
        if last_rec is None:
            return True
        if isinstance(last_rec, datetime):
            if last_rec.tzinfo is None:
                last_rec = last_rec.replace(tzinfo=timezone.utc)
            return (now_utc - last_rec).total_seconds() > SENT_RECONCILE_TTL_SECONDS
    return False


async def list_campaigns_paginated(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    page: int = 1,
    page_size: int = 20,
    actor_email: str,
) -> CampaignPageOut:
    """Lista campañas paginadas (created_at DESC) reconciliando no terminales y sent > 5 min TTL."""
    offset = (page - 1) * page_size
    now_utc = datetime.now(timezone.utc)

    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute("SELECT COUNT(*)::int AS cnt FROM zaven.email_campaigns")
            cnt_row = await cur.fetchone()
            total = int(cnt_row["cnt"] if cnt_row else 0)

            await cur.execute(
                f"""
                SELECT {_CAMPAIGN_SELECT_COLS}
                FROM zaven.email_campaigns
                ORDER BY created_at DESC, id DESC
                LIMIT %s OFFSET %s
                """,
                (page_size, offset),
            )
            rows = [dict(r) for r in await cur.fetchall()]

        reconciled_items: list[CampaignSummaryOut] = []
        for row in rows:
            current = row
            if settings.is_brevo_configured and _should_reconcile_in_list(row, now_utc):
                current = await _reconcile_campaign_row(conn, brevo_client, row)
            reconciled_items.append(_campaign_row_to_summary(current))

    return CampaignPageOut(
        items=reconciled_items,
        total=total,
        page=page,
        page_size=page_size,
    )


async def get_campaign_detail_realtime(
    db: Any,
    brevo_client: BrevoClient,
    settings: Settings,
    *,
    public_id: UUID,
    actor_email: str,
) -> CampaignDetailOut:
    """Obtiene el detalle de una campaña refrescando métricas en tiempo real desde Brevo."""
    async with db.admin(actor_email) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                f"SELECT {_CAMPAIGN_SELECT_COLS} FROM zaven.email_campaigns WHERE public_id = %s",
                (public_id,),
            )
            row = await cur.fetchone()
        if row is None:
            raise ApiError(404, "not_found", "La campaña solicitada no existe.")

        current = dict(row)
        if settings.is_brevo_configured:
            current = await _reconcile_campaign_row(conn, brevo_client, current)

    summary = _campaign_row_to_summary(current)
    metrics = compute_campaign_metrics(
        sent_count=int(current.get("sent_count") or current.get("recipients_count") or 0),
        delivered_count=int(current.get("delivered_count") or 0),
        unique_opens_count=int(current.get("unique_opens_count") or 0),
        unique_clicks_count=int(current.get("unique_clicks_count") or 0),
        unsubscriptions_count=int(current.get("unsubscriptions_count") or 0),
        hard_bounces_count=int(current.get("hard_bounces_count") or 0),
        soft_bounces_count=int(current.get("soft_bounces_count") or 0),
    )
    return CampaignDetailOut(**summary.model_dump(), metrics=metrics)


# ---------------------------------------------------------------------------
# US5 (T038): Indicadores operativos internos (FR-015)
# ---------------------------------------------------------------------------


async def get_operational_metrics(conn: Any) -> MarketingMetricsOut:
    """Agrega conteos operativos sin PII desde marketing_audit_events y brevo_sync_runs."""
    campaign_ops: dict[str, dict[str, int]] = {}
    webhook_events: dict[str, int] = {}

    async with conn.cursor() as cur:
        await cur.execute(
            """
            SELECT action, outcome, COUNT(*)::int AS cnt
            FROM zaven.marketing_audit_events
            WHERE role <> 'webhook'
            GROUP BY action, outcome
            ORDER BY action ASC, outcome ASC
            """
        )
        for row in await cur.fetchall():
            act = str(row["action"])
            out = str(row["outcome"])
            campaign_ops.setdefault(act, {})[out] = int(row["cnt"])

        await cur.execute(
            """
            SELECT action, COUNT(*)::int AS cnt
            FROM zaven.marketing_audit_events
            WHERE role = 'webhook' OR action LIKE 'webhook_%'
            GROUP BY action
            ORDER BY action ASC
            """
        )
        for row in await cur.fetchall():
            webhook_events[str(row["action"])] = int(row["cnt"])

        await cur.execute(
            """
            SELECT r.*, c.slug AS collection_slug
            FROM zaven.brevo_sync_runs r
            LEFT JOIN zaven.collections c ON c.id = r.collection_id
            ORDER BY r.started_at DESC, r.id DESC
            LIMIT 10
            """
        )
        sync_rows = [dict(r) for r in await cur.fetchall()]

    recent_syncs = [_sync_row_to_out(r) for r in sync_rows]
    result = MarketingMetricsOut(
        campaign_operations=campaign_ops,
        webhook_events=webhook_events,
        recent_sync_runs=recent_syncs,
    )
    log_metrics.info(
        "marketing_operational_metrics %s",
        json.dumps(
            {
                "campaign_operations_keys": len(campaign_ops),
                "webhook_events_total": sum(webhook_events.values()),
                "recent_sync_runs_count": len(recent_syncs),
            }
        ),
    )
    return result
