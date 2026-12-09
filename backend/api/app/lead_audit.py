"""Auditoría estructurada sin PII para el flujo público de captación de leads (FR-009).

Cumple Ley 1581 de 2012 y Principio IV de la Constitución ZAVEN:
- Nunca registra correos electrónicos en texto claro, tokens de confirmación,
  credenciales/contraseñas ni cargas crudas de solicitud.
- Emite eventos JSON estructurados inmutables vía logger `zaven.leads.audit`.
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal

audit_log = logging.getLogger("zaven.leads.audit")

LeadAuditAction = Literal["lead.subscribe", "lead.confirmation_dispatch"]
LeadAuditErrorCode = Literal[
    "TEMPORARY_UNAVAILABLE",
    "MAIL_DISPATCH_FAILED",
    "RATE_LIMITED",
    "HONEYPOT_TRIGGERED",
    "VALIDATION_ERROR",
]

_VALID_ACTIONS: frozenset[str] = frozenset({"lead.subscribe", "lead.confirmation_dispatch"})
_VALID_ERROR_CODES: frozenset[str] = frozenset(
    {
        "TEMPORARY_UNAVAILABLE",
        "MAIL_DISPATCH_FAILED",
        "RATE_LIMITED",
        "HONEYPOT_TRIGGERED",
        "VALIDATION_ERROR",
    }
)
_ORIGIN_RE = re.compile(r"^[a-z0-9_]{1,60}$")
_URI_CRED_RE = re.compile(r"(://[^:@/\s]+):[^@/\s]+(@)")
_EMAIL_RE = re.compile(r"(?<![:/\w*])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![:/\w])")
_EXC_NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,80}$")


def sanitize_origin(origin: Any) -> str:
    """Devuelve `origin` solo si cumple `^[a-z0-9_]{1,60}$`; de lo contrario `'unknown'`."""
    if isinstance(origin, str) and _ORIGIN_RE.match(origin):
        return origin
    return "unknown"


def mask_credentials(text: str) -> str:
    """Enmascara contraseñas en URIs (`://user:***@`) y redacta correos incidentales."""
    masked = _URI_CRED_RE.sub(r"\1:***\2", text)
    masked = _EMAIL_RE.sub("[redacted-email]", masked)
    return masked


def format_utc_timestamp(dt: datetime | None = None) -> str:
    """Formatea una marca temporal ISO 8601 UTC con milisegundos (`YYYY-MM-DDTHH:mm:ss.sssZ`)."""
    now = dt.astimezone(timezone.utc) if dt is not None else datetime.now(timezone.utc)
    return f"{now.strftime('%Y-%m-%dT%H:%M:%S')}.{now.microsecond // 1000:03d}Z"


@dataclass(frozen=True)
class LeadAuditEvent:
    """Evento inmutable de auditoría pública sin PII (FR-009)."""

    origin: str
    action: LeadAuditAction
    error_code: LeadAuditErrorCode
    timestamp: str
    actor_type: Literal["public_anonymous"] = "public_anonymous"
    actor_id: None = None
    attempt: int | None = None
    exception_type: str | None = None

    def __post_init__(self) -> None:
        if self.actor_type != "public_anonymous":
            raise ValueError("actor_type debe ser 'public_anonymous'.")
        if self.actor_id is not None:
            raise ValueError("actor_id debe ser None.")
        if self.action not in _VALID_ACTIONS:
            raise ValueError(f"action inválida: {self.action!r}")
        if self.error_code not in _VALID_ERROR_CODES:
            raise ValueError(f"error_code inválido: {self.error_code!r}")
        if not _ORIGIN_RE.match(self.origin) and self.origin != "unknown":
            raise ValueError("origin debe cumplir ^[a-z0-9_]{1,60}$ o ser 'unknown'.")
        if self.attempt is not None and not (1 <= self.attempt <= 4):
            raise ValueError("attempt debe estar entre 1 y 4.")
        if self.exception_type is not None and not _EXC_NAME_RE.match(self.exception_type):
            raise ValueError("exception_type debe ser un nombre de clase válido sin PII.")

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "actor_type": self.actor_type,
            "actor_id": self.actor_id,
            "origin": self.origin,
            "action": self.action,
            "error_code": self.error_code,
            "timestamp": self.timestamp,
        }
        if self.attempt is not None:
            payload["attempt"] = self.attempt
        if self.exception_type is not None:
            payload["exception_type"] = self.exception_type
        return payload

    def to_json(self) -> str:
        return json.dumps(self.to_dict(), ensure_ascii=False, separators=(",", ":"))


def build_lead_audit_event(
    *,
    origin: Any,
    action: LeadAuditAction,
    error_code: LeadAuditErrorCode,
    timestamp: datetime | None = None,
    attempt: int | None = None,
    exception_type: str | None = None,
) -> LeadAuditEvent:
    """Construye un evento de auditoría sanitizado e inmutable sin PII."""
    safe_exc: str | None = None
    if exception_type is not None:
        cleaned = mask_credentials(str(exception_type)).strip()
        safe_exc = cleaned if _EXC_NAME_RE.match(cleaned) else "Exception"
    return LeadAuditEvent(
        actor_type="public_anonymous",
        actor_id=None,
        origin=sanitize_origin(origin),
        action=action,
        error_code=error_code,
        timestamp=format_utc_timestamp(timestamp),
        attempt=attempt,
        exception_type=safe_exc,
    )


def emit_lead_audit_event(
    *,
    origin: Any,
    action: LeadAuditAction,
    error_code: LeadAuditErrorCode,
    timestamp: datetime | None = None,
    attempt: int | None = None,
    exception_type: str | None = None,
) -> LeadAuditEvent:
    """Construye y emite el evento estructurado JSON vía logger `zaven.leads.audit`."""
    event = build_lead_audit_event(
        origin=origin,
        action=action,
        error_code=error_code,
        timestamp=timestamp,
        attempt=attempt,
        exception_type=exception_type,
    )
    if error_code in ("TEMPORARY_UNAVAILABLE", "MAIL_DISPATCH_FAILED"):
        audit_log.error(event.to_json())
    else:
        audit_log.warning(event.to_json())
    return event
