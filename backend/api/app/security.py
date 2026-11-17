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
from typing import Any

from fastapi import Depends, Request
from fastapi.security import HTTPBearer

from .config import Settings
from .errors import SessionInvalidError
from .oauth import COOKIE_NAME, is_authorized_admin, verify_session_token
from .ratelimit import RateLimiter, client_ip, enforce
from .services.session_service import get_session_service

log_security = logging.getLogger("zaven.security")
log_audit = logging.getLogger("zaven.audit")


@dataclass(frozen=True)
class Actor:
    name: str
    source: str = "google"

    @property
    def audit_name(self) -> str:
        return f"{self.source}:{self.name}"


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def new_admin_key() -> str:
    return "zvn_" + secrets.token_urlsafe(32)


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
            if is_authorized_admin(email, settings.allowed_emails_set, settings.allowed_domain_normalized):
                return Actor(name=email, source="google")

    # 2. Modo legado: Clave API estática (prohibido en prod; condicionado a allow_legacy_api_key)
    if settings.allow_legacy_api_key and settings.env != "prod" and authorization and authorization.lower().startswith("bearer "):
        key = authorization[7:].strip()
        digest = hash_key(key)
        for actor, expected in settings.admin_key_map().items():
            if hmac.compare_digest(digest, expected):
                return Actor(name=actor, source="api")

    return None


bearer_scheme = HTTPBearer(auto_error=False, description="Clave de API del backoffice o Bearer Token.")


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


async def require_admin(
    request: Request,
    settings: Settings = Depends(get_settings_dep),
    _scheme=Depends(bearer_scheme),
) -> Actor:
    limiter: RateLimiter | None = getattr(request.app.state, "admin_fail_limiter", None)
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    cookie_token = request.cookies.get(COOKIE_NAME)
    auth_header = request.headers.get("authorization")

    db = getattr(request.app.state, "db", None)
    if db is not None:
        try:
            async with db.admin("auth_verify") as db_conn:
                actor = await authenticate(
                    settings,
                    authorization=auth_header,
                    cookie_token=cookie_token,
                    conn=db_conn,
                    request=request,
                )
        except SessionInvalidError:
            if limiter:
                enforce(limiter, ip)
            raise
    else:
        actor = await authenticate(
            settings,
            authorization=auth_header,
            cookie_token=cookie_token,
            conn=None,
            request=request,
        )

    if actor is None:
        if limiter:
            enforce(limiter, ip)
        raise SessionInvalidError()

    request.state.actor = actor.audit_name
    return actor
