"""Autenticación del backoffice: Google OAuth 2.0 (OIDC) con Cookie HttpOnly y aislamiento legado.

La fuente de verdad primaria es la cookie de sesión HttpOnly 'zaven_admin_session'.
Las claves de API legadas (Bearer) quedan estrictamente aisladas bajo ZAVEN_ALLOW_LEGACY_API_KEY=True
y prohibidas en producción.
"""
from __future__ import annotations

import datetime
import hashlib
import hmac
import json
import logging
import secrets
from dataclasses import dataclass
from typing import Any, Literal

import psycopg
from fastapi import Depends, Request
from fastapi.security import HTTPBearer

from .config import Settings
from .errors import ForbiddenRoleError, SessionInvalidError
from .oauth import COOKIE_NAME, resolve_operator_role, verify_session_token
from .ratelimit import RateLimiter, client_ip, enforce
from .services.session_service import get_session_service

log_security = logging.getLogger("zaven.security")
log_audit = logging.getLogger("zaven.audit")


@dataclass(frozen=True)
class Actor:
    name: str
    source: str = "google"
    role: Literal["admin", "marketing"] = "admin"

    @property
    def audit_name(self) -> str:
        return f"{self.source}:{self.name}"


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def new_admin_key() -> str:
    return "zvn_" + secrets.token_urlsafe(32)


def is_admin_db_open(db: Any) -> bool:
    """Devuelve True solo si el pool admin de PostgreSQL está abierto y operativo."""
    pool = getattr(db, "admin_pool", None)
    return bool(pool is not None and getattr(pool, "_opened", False) and not getattr(pool, "closed", False))


class _UnauthorizedAccountError(Exception):
    """Sesión JWT íntegra cuya cuenta ya no pertenece a ninguna lista blanca ni dominio autorizado."""


async def authenticate(
    settings: Settings,
    authorization: str | None = None,
    cookie_token: str | None = None,
    conn: Any | None = None,
    request: Request | None = None,
) -> Actor | None:
    # 1. Sesión primaria: Cookie HttpOnly o Bearer JWT
    token = cookie_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        candidate = authorization[7:].strip()
        if candidate.count(".") == 2:
            token = candidate

    if token and settings.session_secret:
        claims = verify_session_token(token, settings.session_secret)
        if claims and "sub" in claims:
            # Verificación de revocación del lado servidor (ZAV-SEC-04 / FR-007..011)
            session_svc = get_session_service()
            if await session_svc.is_revoked(conn, token):
                # FR-010: Emitir evento estructurado de auditoría
                token_hash = hashlib.sha256(token.encode()).hexdigest()
                audit_event = {
                    "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    "event_type": "session_replay_attempt",
                    "session_id_hash": token_hash[:16],
                    "ip_client": client_ip(request, trusted_proxies=settings.parsed_trusted_proxies) if request else "unknown",
                    "user_agent": request.headers.get("user-agent", "") if request else "",
                    "endpoint": request.url.path if request else "",
                    "reason": "revoked",
                    "severity": "high",
                }
                log_audit.warning("session_replay_attempt: %s", json.dumps(audit_event))
                raise SessionInvalidError()

            email = claims["sub"].strip().lower()
            role = resolve_operator_role(
                email,
                settings.allowed_emails_set,
                settings.marketing_allowed_emails_set,
                settings.allowed_domain_normalized,
            )
            if role is not None:
                return Actor(name=email, source="google", role=role)
            raise _UnauthorizedAccountError()

    # 2. Modo legado: Clave API estática (prohibido en prod; condicionado a allow_legacy_api_key)
    if settings.allow_legacy_api_key and settings.env != "prod" and authorization and authorization.lower().startswith("bearer "):
        key = authorization[7:].strip()
        digest = hash_key(key)
        for actor, expected in settings.admin_key_map().items():
            if hmac.compare_digest(digest, expected):
                return Actor(name=actor, source="api", role="admin")

    return None


bearer_scheme = HTTPBearer(auto_error=False, description="Clave de API del backoffice o Bearer Token.")


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


async def _record_marketing_auth_event(
    request: Request,
    *,
    actor_label: str,
    role: str,
    action: str,
    outcome: str,
    http_status: int,
    details: dict[str, Any],
) -> None:
    db = getattr(request.app.state, "db", None)
    if not is_admin_db_open(db):
        return
    try:
        from .services.marketing_service import record_marketing_audit_event

        async with db.admin(actor_label) as conn:
            await record_marketing_audit_event(
                conn,
                actor=actor_label,
                role=role,
                action=action,
                outcome=outcome,
                http_status=http_status,
                details=details,
            )
    except (psycopg.Error, RuntimeError, ValueError):
        log_security.debug("marketing_auth_audit_persist_skipped", exc_info=True)


async def _authenticate_request(request: Request, settings: Settings) -> Actor:
    limiter: RateLimiter | None = getattr(request.app.state, "admin_fail_limiter", None)
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    cookie_token = request.cookies.get(COOKIE_NAME)
    auth_header = request.headers.get("authorization")
    is_marketing_path = request.url.path.startswith("/admin/v1/marketing")

    db = getattr(request.app.state, "db", None)
    try:
        if is_admin_db_open(db):
            async with db.admin("auth_verify") as db_conn:
                actor = await authenticate(
                    settings,
                    authorization=auth_header,
                    cookie_token=cookie_token,
                    conn=db_conn,
                    request=request,
                )
        else:
            actor = await authenticate(
                settings,
                authorization=auth_header,
                cookie_token=cookie_token,
                conn=None,
                request=request,
            )
    except _UnauthorizedAccountError:
        if limiter:
            enforce(limiter, ip)
        log_audit.warning(
            "rbac_denied actor=google:unauthorized role=anonymous path=%s method=%s",
            request.url.path,
            request.method,
        )
        await _record_marketing_auth_event(
            request,
            actor_label="google:unauthorized",
            role="anonymous",
            action="rbac_denied",
            outcome="rejected_forbidden",
            http_status=403,
            details={
                "method": request.method,
                "path": request.url.path[:160],
                "reason": "account_not_in_allowlist",
            },
        )
        raise ForbiddenRoleError()
    except SessionInvalidError:
        if limiter:
            enforce(limiter, ip)
        if is_marketing_path:
            await _record_marketing_auth_event(
                request,
                actor_label="anonymous",
                role="anonymous",
                action="marketing_auth_denied",
                outcome="rejected_auth",
                http_status=401,
                details={"method": request.method, "path": request.url.path[:160], "reason": "session_invalid"},
            )
        raise

    if actor is None:
        if limiter:
            enforce(limiter, ip)
        if is_marketing_path:
            await _record_marketing_auth_event(
                request,
                actor_label="anonymous",
                role="anonymous",
                action="marketing_auth_denied",
                outcome="rejected_auth",
                http_status=401,
                details={"method": request.method, "path": request.url.path[:160], "reason": "missing_session"},
            )
        raise SessionInvalidError()

    return actor


async def _record_rbac_denial(request: Request, actor: Actor) -> None:
    log_audit.warning(
        "rbac_denied actor=%s role=%s path=%s method=%s",
        actor.audit_name,
        actor.role,
        request.url.path,
        request.method,
    )
    await _record_marketing_auth_event(
        request,
        actor_label=actor.audit_name,
        role=actor.role,
        action="rbac_denied",
        outcome="rejected_forbidden",
        http_status=403,
        details={"method": request.method, "path": request.url.path[:160]},
    )


async def require_admin(
    request: Request,
    settings: Settings = Depends(get_settings_dep),
    _scheme=Depends(bearer_scheme),
) -> Actor:
    actor = await _authenticate_request(request, settings)
    if actor.role != "admin":
        await _record_rbac_denial(request, actor)
        raise ForbiddenRoleError()
    request.state.actor = actor.audit_name
    return actor


async def require_marketing_or_admin(
    request: Request,
    settings: Settings = Depends(get_settings_dep),
    _scheme=Depends(bearer_scheme),
) -> Actor:
    actor = await _authenticate_request(request, settings)
    if actor.role not in ("admin", "marketing"):
        await _record_rbac_denial(request, actor)
        raise ForbiddenRoleError()
    request.state.actor = actor.audit_name
    return actor
