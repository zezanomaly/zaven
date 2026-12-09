"""Router de autenticación de administradores: Google OAuth 2.0 (OIDC) + PKCE.

Endpoints:
- GET  /auth/google/start: Inicia flujo PKCE S256 y redirección a Google.
- GET  /auth/google/callback: Valida PKCE, intercambia código, verifica OIDC, lista blanca y emite cookie HttpOnly.
- GET  /auth/me: Sincronización e hidratación del operador para el cliente frontend.
- POST /auth/logout: Cierre de sesión e invalidación de cookie en cliente y servidor.
"""
from __future__ import annotations

import datetime
import hashlib
import logging
import time
from urllib.parse import urlencode

import httpx
import psycopg
from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse

log = logging.getLogger("zaven.api.auth")

from ...config import Settings
from ...errors import ApiError
from ...oauth import (
    COOKIE_NAME,
    DEFAULT_STATE_TTL_SECONDS,
    GOOGLE_AUTH_URL,
    SESSION_TTL_SECONDS,
    create_oauth_state,
    create_session_token,
    exchange_code_for_tokens,
    pkce_store,
    resolve_operator_role,
    verify_google_id_token,
    verify_oauth_state,
    verify_session_token,
)
from ...schemas_admin import AdminLogoutOut, AdminMeOut
from ...security import Actor, get_settings_dep, is_admin_db_open, require_marketing_or_admin
from ...ratelimit import client_ip, enforce
from ...services.session_service import get_session_service

router = APIRouter(prefix="/auth", tags=["Admin · Autenticación"])


def _sanitize_next_path(next_param: str | None) -> str:
    """Asegura que el parámetro next sea una ruta relativa interna bajo /admin/ sin Open Redirect."""
    if not next_param:
        return "/admin/dashboard"
    cleaned = next_param.strip()
    if not cleaned.startswith("/admin/") or "//" in cleaned or "\\" in cleaned:
        return "/admin/dashboard"
    return cleaned


@router.get("/google/start", summary="Iniciar autenticación Google OAuth 2.0 con PKCE")
@router.get("/google/login", summary="Alias de inicio de autenticación Google")
@router.get("/login", summary="Alias de inicio de autenticación")
async def google_start(
    request: Request,
    next: str = Query("/admin/dashboard", description="Ruta relativa interna post-login"),
    settings: Settings = Depends(get_settings_dep),
) -> RedirectResponse:
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    if hasattr(request.app.state, "auth_login_limiter"):
        enforce(request.app.state.auth_login_limiter, ip)

    from ...oauth import generate_code_challenge, generate_code_verifier

    sanitized_next = _sanitize_next_path(next)
    verifier = generate_code_verifier()
    challenge = generate_code_challenge(verifier)

    state_token, nonce = create_oauth_state(
        session_secret=settings.session_secret,
        next_path=sanitized_next,
        ttl_seconds=settings.oauth_state_ttl_seconds,
    )

    pkce_store.set(nonce, verifier, ttl_seconds=settings.oauth_state_ttl_seconds)

    params = {
        "response_type": "code",
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "scope": "openid email profile",
        "state": state_token,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "prompt": "select_account",
    }

    redirect_url = f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
    return RedirectResponse(url=redirect_url, status_code=307)


@router.get("/google/callback", summary="Callback de Google OAuth 2.0")
@router.get("/callback", summary="Callback de Google OAuth 2.0")
async def google_callback(
    request: Request,
    code: str | None = Query(None),
    state: str | None = Query(None),
    error: str | None = Query(None),
    settings: Settings = Depends(get_settings_dep),
) -> RedirectResponse:
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    if hasattr(request.app.state, "auth_login_limiter"):
        enforce(request.app.state.auth_login_limiter, ip)

    base_login = f"{settings.frontend_base_url}/admin/login"

    # 1. Error retornado directamente por Google o cancelación del operador
    if error:
        return RedirectResponse(f"{base_login}?error=auth_cancelled", status_code=302)

    # 2. Validación de state y mitigación CSRF
    if not state:
        return RedirectResponse(f"{base_login}?error=invalid_state", status_code=302)

    state_data = verify_oauth_state(
        state_token=state,
        session_secret=settings.session_secret,
        ttl_seconds=settings.oauth_state_ttl_seconds,
    )
    if not state_data:
        return RedirectResponse(f"{base_login}?error=invalid_state", status_code=302)

    nonce = state_data.get("nonce", "")
    verifier = pkce_store.pop(nonce)
    if not verifier:
        return RedirectResponse(f"{base_login}?error=invalid_state", status_code=302)

    if not code:
        return RedirectResponse(f"{base_login}?error=invalid_request", status_code=302)

    # 3. Intercambio de authorization_code por tokens
    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            token_response = await exchange_code_for_tokens(
                client=client,
                code=code,
                verifier=verifier,
                redirect_uri=settings.google_redirect_uri,
                client_id=settings.google_client_id,
                client_secret=settings.google_client_secret,
            )
        except Exception as exc:
            log.error("Fallo intercambio de código por tokens con Google: %s", exc, exc_info=True)
            return RedirectResponse(f"{base_login}?error=token_exchange_failed", status_code=302)

        id_token = token_response.get("id_token")
        if not id_token:
            return RedirectResponse(f"{base_login}?error=missing_id_token", status_code=302)

        # 4. Verificación integral OIDC (RS256 con JWKS de Google, aud, iss, exp, email_verified)
        try:
            claims = await verify_google_id_token(
                id_token=id_token,
                client_id=settings.google_client_id,
                client=client,
            )
        except Exception as exc:
            log.error("Fallo verificación de id_token de Google: %s", exc, exc_info=True)
            return RedirectResponse(f"{base_login}?error=invalid_id_token", status_code=302)

    # 5. Control de acceso por lista blanca (fail-closed, normalización case-insensitive)
    email = claims.get("email", "").strip().lower()
    role = resolve_operator_role(
        email,
        settings.allowed_emails_set,
        settings.marketing_allowed_emails_set,
        settings.allowed_domain_normalized,
    )
    if role is None:
        db = getattr(request.app.state, "db", None)
        if is_admin_db_open(db):
            try:
                from ...services.marketing_service import record_marketing_audit_event

                async with db.admin("google:unauthorized") as conn:
                    await record_marketing_audit_event(
                        conn,
                        actor="google:unauthorized",
                        role="anonymous",
                        action="oauth_callback_denied",
                        outcome="rejected_forbidden",
                        http_status=403,
                        details={"reason": "forbidden_account"},
                    )
            except (psycopg.Error, RuntimeError, ValueError):
                log.debug("oauth_callback_denied_audit_skipped", exc_info=True)
        return RedirectResponse(f"{base_login}?error=forbidden_account", status_code=302)

    # 6. Emisión de sesión HttpOnly y redirección limpia
    session_token, _ = create_session_token(
        email=email,
        session_secret=settings.session_secret,
        expires_in_seconds=SESSION_TTL_SECONDS,
        role=role,
    )

    next_path = _sanitize_next_path(state_data.get("next"))
    if role == "marketing" and next_path == "/admin/dashboard":
        next_path = "/admin/marketing/campaigns"
    target_url = f"{settings.frontend_base_url}{next_path}"

    response = RedirectResponse(url=target_url, status_code=302)

    # Atributos de seguridad de la cookie
    is_secure = settings.env == "prod" or "https://" in settings.frontend_base_url
    samesite_policy = "lax"

    response.set_cookie(
        key=COOKIE_NAME,
        value=session_token,
        max_age=SESSION_TTL_SECONDS,
        path="/",
        httponly=True,
        secure=is_secure,
        samesite=samesite_policy,
    )
    return response


@router.get("/me", response_model=AdminMeOut, summary="Sincronización de sesión administrativa")
async def auth_me(
    request: Request,
    actor: Actor = Depends(require_marketing_or_admin),
    settings: Settings = Depends(get_settings_dep),
) -> AdminMeOut:
    cookie_token = request.cookies.get(COOKIE_NAME)
    expires_at = int(time.time() + SESSION_TTL_SECONDS)

    if cookie_token and settings.session_secret:
        claims = verify_session_token(cookie_token, settings.session_secret)
        if claims and "exp" in claims:
            expires_at = int(claims["exp"])

    return AdminMeOut(
        email=actor.name,
        actor=actor.audit_name,
        authenticated=True,
        role=actor.role,
        expires_at=expires_at,
    )


@router.post("/logout", response_model=AdminLogoutOut, summary="Cierre de sesión de administrador")
async def auth_logout(
    request: Request,
    response: Response,
    settings: Settings = Depends(get_settings_dep),
) -> AdminLogoutOut:
    ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
    if hasattr(request.app.state, "auth_logout_limiter"):
        enforce(request.app.state.auth_logout_limiter, ip)

    # FR-007 / T024: Revocación atómica del lado servidor antes de eliminar cookie
    token = request.cookies.get(COOKIE_NAME)
    auth_header = request.headers.get("authorization")
    if not token and auth_header and auth_header.lower().startswith("bearer "):
        candidate = auth_header[7:].strip()
        if candidate.count(".") == 2:
            token = candidate

    if token and settings.session_secret:
        claims = verify_session_token(token, settings.session_secret)
        actor_name = claims.get("sub", "unknown") if claims else "unknown"
        exp_ts = claims.get("exp") if claims else None
        if exp_ts:
            expires_at = datetime.datetime.fromtimestamp(exp_ts, tz=datetime.timezone.utc)
        else:
            expires_at = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=30)

        db = getattr(request.app.state, "db", None)
        svc = get_session_service()
        if db is not None:
            try:
                async with db.admin(f"google:{actor_name}") as conn:
                    await svc.revoke_token(conn, token, f"google:{actor_name}", expires_at)
            except Exception as exc:
                log.warning("error_persisting_revocation: %s", exc)
                # Garantizar invalidación en caché local fail-closed
                svc._add_to_cache(hashlib.sha256(token.encode("utf-8")).hexdigest())
        else:
            svc._add_to_cache(hashlib.sha256(token.encode("utf-8")).hexdigest())

    is_secure = settings.env == "prod" or "https://" in settings.frontend_base_url
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        httponly=True,
        secure=is_secure,
        samesite="lax",
    )
    return AdminLogoutOut(status="logged_out")
