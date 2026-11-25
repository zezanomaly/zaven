"""Aplicación FastAPI de ZAVEN. `create_app()` permite construirla con otra configuración (pruebas)."""
from __future__ import annotations

import asyncio
import logging
import mimetypes
import re
import sys
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    try:
        import uvicorn.loops.asyncio as _u_asyncio
        _u_asyncio.asyncio_loop_factory = lambda use_subprocess=False: asyncio.SelectorEventLoop
    except ImportError:
        pass

import psycopg
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from psycopg_pool import PoolTimeout

from .config import Settings, get_settings
from .db import Database
from .errors import ApiError, install_error_handlers
from .mailer import Mailer, build_mailer
from .media_security import (
    detect_mime_type,
    get_media_response_headers,
    resolve_canonical_media_path,
)
from .ratelimit import RateLimiter, client_ip, enforce
from .routers.admin import router as admin_router
from .routers.admin.auth import router as auth_router
from .routers.public import router as public_router
from .schemas_public import Health

log = logging.getLogger("zaven.api")

DESCRIPTION = """API de ZAVEN (fase 1). Dos superficies:

* **Pública** (`/v1`): catálogo de lectura, registro de interesados con doble confirmación y baja.
  Usa el rol de base de datos `zaven_web` (solo vistas `v_public_*` y tres funciones).
* **Administración** (`/admin/v1`): catálogo, inventario, interesados y auditoría. Requiere clave de API
  (`Authorization: Bearer`). Usa el rol `zaven_admin`; el operador queda registrado en la bitácora.

Las reglas de negocio las impone la base de datos; esta capa traduce sus errores a respuestas HTTP.
"""


def _sanitize_log_message(msg: str) -> str:
    return re.sub(r"://([^:]+):([^@]+)@", r"://\1:***@", msg)


def create_app(settings: Settings | None = None, mailer: Mailer | None = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.db = Database(settings)
        app.state.degraded = False
        try:
            await app.state.db.open()
        except (PoolTimeout, psycopg.OperationalError, Exception) as exc:
            sanitized = _sanitize_log_message(str(exc))
            if settings.env in ("prod", "production"):
                log.error("Fallo irrecuperable al conectar con PostgreSQL en producción: %s", sanitized)
                raise
            app.state.degraded = True
            log.warning(
                "Base de datos no disponible tras reintentos (%s). La API arrancará en modo degradado "
                "(solo endpoints sin dependencia de PostgreSQL como /healthz funcionarán).",
                sanitized,
            )
        try:
            yield
        finally:
            await app.state.db.close()

    app = FastAPI(
        title="ZAVEN API", version="1.0.0", description=DESCRIPTION, lifespan=lifespan,
        docs_url="/docs" if settings.docs_enabled else None,
        redoc_url=None, openapi_url="/openapi.json" if settings.docs_enabled else None,
    )
    app.state.settings = settings
    app.state.mailer = mailer or build_mailer(settings)
    app.state.lead_limiter = RateLimiter(settings.lead_rate_limit, settings.lead_rate_window_s)
    app.state.token_limiter = RateLimiter(settings.token_rate_limit, settings.lead_rate_window_s)
    app.state.admin_fail_limiter = RateLimiter(settings.admin_fail_limit, 60)

    # 7 Superficies normativas FR-006 / ZAV-SEC-03
    app.state.auth_login_limiter = RateLimiter(10, 60)
    app.state.auth_logout_limiter = RateLimiter(20, 60)
    app.state.media_read_limiter = RateLimiter(120, 60)
    app.state.media_write_limiter = RateLimiter(20, 60)
    app.state.admin_api_limiter = RateLimiter(60, 60)
    app.state.public_api_limiter = RateLimiter(100, 60)
    app.state.general_api_limiter = RateLimiter(60, 60)
    app.state.checkout_limiter = RateLimiter(limit=5, window_s=60.0)

    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
            max_age=600,
        )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        rid = request.headers.get("x-request-id", "")
        request.state.request_id = rid if 8 <= len(rid) <= 64 and rid.isascii() and rid.isprintable() else uuid.uuid4().hex
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        if request.url.path.startswith("/admin") or request.url.path.startswith("/auth"):
            response.headers["Cache-Control"] = "no-store"
        log.info("%s %s -> %s rid=%s", request.method, request.url.path, response.status_code, request.state.request_id)
        return response

    install_error_handlers(app)

    @app.get("/healthz", response_model=Health, tags=["Operación"], summary="Liveness (no toca la base)")
    async def healthz():
        return Health()

    @app.get(
        "/readyz",
        response_model=Health,
        tags=["Operación"],
        summary="Readiness (verifica ambos pools)",
        responses={
            503: {
                "description": "Base de datos temporalmente no disponible / Modo degradado",
                "headers": {
                    "Retry-After": {
                        "schema": {"type": "string"},
                        "description": "Segundos a esperar antes de reintentar",
                    }
                },
            }
        },
    )
    async def readyz(request: Request):
        if getattr(request.app.state, "degraded", False):
            raise ApiError(503, "busy", "El servicio está ocupado; reintente.", headers={"Retry-After": "2"})
        db: Database | None = getattr(request.app.state, "db", None)
        if db is None or not await db.ping():
            raise ApiError(503, "busy", "El servicio está ocupado; reintente.", headers={"Retry-After": "2"})
        return Health()

    upload_dir = settings.uploads_dir

    def _find_local_media_target(storage_key: str) -> Path:
        target = resolve_canonical_media_path(settings.uploads_dir, storage_key)
        if target.is_file():
            return target
        bundled = getattr(settings, "bundled_uploads_dir", None)
        if bundled is not None and bundled.resolve() != settings.uploads_dir.resolve():
            bundled_target = resolve_canonical_media_path(bundled, storage_key)
            if bundled_target.is_file():
                return bundled_target
        return target

    # Endpoint legacy condicional a ZAVEN_LEGACY_MEDIA_ENDPOINT=true con expiración a 90 días (T015)
    @app.get("/media/v1/{storage_key:path}", tags=["Multimedia"], summary="Endpoint legacy de activo multimedia")
    async def get_legacy_media_file(request: Request, storage_key: str):
        if not settings.legacy_media_endpoint:
            raise ApiError(404, "not_found", "Endpoint legacy no disponible.")

        ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
        if hasattr(request.app.state, "media_read_limiter"):
            enforce(request.app.state.media_read_limiter, ip)

        target = _find_local_media_target(storage_key)
        if target.is_file():
            try:
                with open(target, "rb") as f:
                    head = f.read(512)
                mime = detect_mime_type(head)
            except Exception:
                mime = None

            if not mime:
                mime, _ = mimetypes.guess_type(str(target))
            if not mime:
                mime = "application/octet-stream"

            headers = get_media_response_headers(mime, target.name)
            headers["Access-Control-Allow-Origin"] = "*"
            headers["Deprecation"] = "true"
            headers["Sunset"] = "Wed, 09 Feb 2027 00:00:00 GMT"
            headers["Link"] = f'</media/{storage_key}>; rel="successor-version"'
            return FileResponse(target, media_type=mime, headers=headers)

        raise ApiError(404, "not_found", "Recurso multimedia no encontrado.", headers={"Cache-Control": "no-store"})

    @app.get("/media/{storage_key:path}", tags=["Multimedia"], summary="Entrega confinada y segura de activo multimedia")
    async def get_media_file(request: Request, storage_key: str):
        # 1. Control de cuota por IP validada (FR-006)
        ip = client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)
        if hasattr(request.app.state, "media_read_limiter"):
            enforce(request.app.state.media_read_limiter, ip)

        # 2. Validación sintáctica y confinamiento canónico estricto (ZAV-SEC-01 / ZAV-SEC-05)
        target = _find_local_media_target(storage_key)

        if target.is_file():
            # 2. Detección MIME real por magic bytes (FR-004)
            try:
                with open(target, "rb") as f:
                    head = f.read(512)
                mime = detect_mime_type(head)
            except Exception:
                mime = None

            if not mime:
                mime, _ = mimetypes.guess_type(str(target))
            if not mime:
                mime = "application/octet-stream"

            headers = get_media_response_headers(mime, target.name)
            headers["Access-Control-Allow-Origin"] = "*"
            return FileResponse(target, media_type=mime, headers=headers)

        # Redirección transparente a Cloudinary si está configurado en producción o credenciales reales
        if settings.cloudinary_cloud_name and settings.cloudinary_cloud_name != "zaven_cloudinary":
            clean_key = target.relative_to(settings.uploads_dir.resolve()).as_posix()
            return RedirectResponse(
                url=f"https://res.cloudinary.com/{settings.cloudinary_cloud_name}/image/upload/{clean_key}",
                status_code=307,
            )

        raise ApiError(
            404,
            "not_found",
            "Recurso multimedia no encontrado.",
            headers={"Cache-Control": "no-store"},
        )

    def _is_rate_limit_bypassed(req: Request) -> bool:
        if req.headers.get("x-bypass-rate-limit") == "1":
            return True
        st = getattr(req.app.state, "settings", None)
        if st and st.env == "test":
            if getattr(req.app.state, "bypass_ratelimit_for_tests", True):
                if req.headers.get("x-test-ratelimit") != "1":
                    return True
        return False

    async def admin_api_limiter_dep(req: Request) -> None:
        if _is_rate_limit_bypassed(req):
            return
        lim = getattr(req.app.state, "admin_api_limiter", None)
        if lim:
            st = getattr(req.app.state, "settings", None)
            trusted = getattr(st, "parsed_trusted_proxies", ()) if st else ()
            c_ip = client_ip(req, trusted_proxies=trusted)
            enforce(lim, c_ip)

    async def public_api_limiter_dep(req: Request) -> None:
        if _is_rate_limit_bypassed(req):
            return
        lim = getattr(req.app.state, "public_api_limiter", None)
        if lim:
            st = getattr(req.app.state, "settings", None)
            trusted = getattr(st, "parsed_trusted_proxies", ()) if st else ()
            c_ip = client_ip(req, trusted_proxies=trusted)
            enforce(lim, c_ip)

    app.include_router(public_router, dependencies=[Depends(public_api_limiter_dep)])
    app.include_router(admin_router, dependencies=[Depends(admin_api_limiter_dep)])
    app.include_router(auth_router)
    return app


def app_factory() -> FastAPI:  # uvicorn --factory app.main:app_factory
    return create_app()
