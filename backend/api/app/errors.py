"""Errores de la API: un solo formato y traducción de errores de PostgreSQL a respuestas HTTP.

Formato: {"error": {"code": str, "message": str, "details": ...}, "request_id": str}
Nunca se devuelve el texto crudo de la base de datos al público.
"""
from __future__ import annotations

import logging
import re
from typing import Any

import psycopg
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg import errors as pgerr
from psycopg_pool import PoolClosed, PoolTimeout
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("zaven.api")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, details: Any = None, headers: dict[str, str] | None = None):
        self.status, self.code, self.message, self.details, self.headers = status, code, message, details, headers or {}


# Excepciones tipadas de seguridad y remediación (ZAV-SEC-01..05)
class InvalidPathError(ApiError):
    def __init__(self, message: str = "Ruta de archivo no permitida.", details: Any = None):
        super().__init__(400, "invalid_path", message, details)


class SessionInvalidError(ApiError):
    def __init__(self, message: str = "Credenciales inválidas o expiradas", details: Any = None):
        super().__init__(
            401,
            "SESSION_INVALID",
            message,
            details,
            headers={"WWW-Authenticate": 'Bearer error="invalid_token", error_description="Session invalid"'},
        )


class SessionUnavailableError(ApiError):
    def __init__(self, message: str = "Servicio de autenticación no disponible temporalmente", details: Any = None):
        super().__init__(
            401,
            "session_unavailable",
            message,
            details,
            headers={"WWW-Authenticate": 'Bearer error="temporarily_unavailable"'},
        )


class StorageKeyConflictError(ApiError):
    def __init__(self, message: str = "Ya existe un activo con ese identificador y contenido diferente.", details: Any = None):
        super().__init__(409, "storage_key_conflict", message, details)


class PayloadTooLargeError(ApiError):
    def __init__(self, message: str = "El archivo excede el tamaño máximo permitido.", details: Any = None):
        super().__init__(413, "payload_too_large", message, details)


class UnsupportedMediaTypeError(ApiError):
    def __init__(self, message: str = "Tipo de archivo visual no permitido.", details: Any = None):
        super().__init__(415, "unsupported_media_type", message, details)


class RateLimitedError(ApiError):
    def __init__(self, retry_after: int = 60, details: Any = None, headers: dict[str, str] | None = None):
        h = {"Retry-After": str(retry_after)}
        if headers:
            h.update(headers)
        super().__init__(
            429,
            "rate_limited",
            f"Límite de peticiones excedido. Reintente en {retry_after} segundos.",
            details,
            headers=h,
        )


# Funciones de la base lanzan 'zaven:<código>'.
ZAVEN_ERRORS: dict[str, tuple[int, str]] = {
    "consent_required": (422, "Se requiere la autorización expresa del titular."),
    "invalid_purpose": (422, "Finalidad no válida."),
    "collection_not_available": (404, "La colección no está disponible."),
    "order_price_changed": (
        409,
        "El precio oficial de una o más prendas cambió. Revise el total actualizado y confirme para continuar.",
    ),
    "order_items_unavailable": (
        409,
        "Una o más variantes seleccionadas ya no cuentan con disponibilidad suficiente.",
    ),
    "invalid_order_transition": (
        409,
        "La transición de estado solicitada no está permitida para este pedido.",
    ),
    "version_conflict": (
        409,
        "El pedido fue modificado por otro operador. Recargue antes de continuar.",
    ),
    "idempotency_key_expired": (
        409,
        "La clave de intento de compra ya fue utilizada fuera de la ventana de idempotencia.",
    ),
    "invalid_idempotency_key": (422, "Clave de idempotencia con formato no válido."),
    "invalid_cart_payload": (422, "El contenido del carrito no tiene un formato válido."),
    "invalid_cart_bounds": (
        422,
        "El carrito debe contener entre 1 y 20 líneas y de 1 a 10 unidades por prenda.",
    ),
    "duplicate_cart_sku": (422, "El carrito no puede repetir el mismo SKU en líneas distintas."),
}

# Restricciones con mensaje propio (el resto usa un mensaje genérico por tipo).
CONSTRAINT_MESSAGES: dict[str, tuple[int, str, str]] = {
    "ck_inventory_levels_on_hand_non_negative": (409, "insufficient_stock", "El movimiento dejaría el stock en negativo."),
    "ck_inventory_movements_reason_matches_sign": (422, "invalid_movement", "El signo de la cantidad no corresponde al motivo."),
    "ck_inventory_movements_quantity_delta_non_zero": (422, "invalid_movement", "La cantidad no puede ser cero."),
    "ck_leads_email_format": (422, "invalid_email", "Correo electrónico no válido."),
    "ck_media_assets_alt_text_or_decorative": (422, "alt_text_required", "Una imagen no decorativa requiere texto alternativo."),
    "ck_products_published_requires_datasheet": (422, "publication_requirements_not_met", "La ficha de la pieza está incompleta para publicarla."),
    "ck_collections_published_requires_launch_at": (422, "launch_at_required", "Una colección publicada requiere fecha de lanzamiento."),
    "uq_products_slug": (409, "slug_taken", "El slug ya está en uso."),
    "uq_collections_slug": (409, "slug_taken", "El slug ya está en uso."),
    "uq_products_code": (409, "code_taken", "El código ya está en uso."),
    "uq_colors_code": (409, "color_already_exists", "Ya existe un color registrado con el código especificado."),
    "uq_colors_name": (409, "color_already_exists", "Ya existe un color registrado con el nombre especificado."),
    "fk_product_variants_color_id": (409, "color_has_dependencies", "No se puede eliminar el color porque está vinculado a variantes o imágenes existentes. Inactívelo en su lugar."),
    "fk_product_media_color_id": (409, "color_has_dependencies", "No se puede eliminar el color porque está vinculado a variantes o imágenes existentes. Inactívelo en su lugar."),
    "uq_product_variants_product_id_color_id_size_id": (409, "variant_exists", "La variante ya existe."),
    "ux_product_media_cover_per_color": (409, "cover_exists", "Ya hay una portada para ese color."),
    "ck_storefront_pages_retracto_protected": (
        422,
        "protected_section_violation",
        "La sección protegida Derecho de Retracto (#retracto) es obligatoria y no puede eliminarse ni alterarse su ancla.",
    ),
    "ck_orders_paid_status_consistency": (
        409,
        "payment_status_mismatch",
        "El estado Pagado exige estado de cobro acreditado (paid) y fecha de pago.",
    ),
    "ck_orders_payment_paid_requires_paid_at": (
        409,
        "payment_status_mismatch",
        "Un cobro marcado como pagado requiere fecha de acreditación (paid_at).",
    ),
    "ux_inventory_movements_order_reason_variant": (
        409,
        "duplicate_order_movement",
        "Ya existe un movimiento contable registrado con ese motivo para esta variante y pedido.",
    ),
    "uq_orders_order_code": (
        409,
        "duplicate_order_code",
        "La referencia de pedido ya está registrada.",
    ),
    "ux_orders_checkout_idempotency_key": (
        409,
        "idempotency_conflict",
        "Ya existe un pedido asociado a esa clave de intento de compra.",
    ),
}

PUBLICATION_RE = re.compile(r"violates publication rules: (?P<issues>.+)$")


def _new_diag(e: psycopg.Error) -> tuple[str, str | None, str]:
    d = e.diag
    return (d.message_primary or ""), d.constraint_name, (e.sqlstate or "")


def map_db_error(e: psycopg.Error) -> ApiError:
    msg, constraint, state = _new_diag(e)

    if msg.startswith("zaven:"):
        code = msg[len("zaven:"):]
        status, text = ZAVEN_ERRORS.get(code, (422, "Solicitud no válida."))
        return ApiError(status, code, text)

    m = PUBLICATION_RE.search(msg)
    if m:  # violación diferida de las reglas de publicación (al COMMIT)
        issues = [i.strip() for i in m.group("issues").split(",")]
        return ApiError(422, "publication_requirements_not_met", "La pieza publicada no cumple los requisitos de publicación.", {"issues": issues})

    if constraint and constraint in CONSTRAINT_MESSAGES:
        status, code, text = CONSTRAINT_MESSAGES[constraint]
        return ApiError(status, code, text, {"constraint": constraint})

    if isinstance(e, pgerr.UniqueViolation):
        return ApiError(409, "duplicate", "Ya existe un registro con ese valor.", {"constraint": constraint})
    if isinstance(e, pgerr.ForeignKeyViolation):
        if msg.startswith("update or delete"):
            return ApiError(409, "in_use", "El registro está en uso y no puede eliminarse ni modificarse así.", {"constraint": constraint})
        return ApiError(422, "unknown_reference", "Referencia a un registro inexistente.", {"constraint": constraint})
    if isinstance(e, pgerr.CheckViolation):
        return ApiError(422, "constraint_violation", "El valor no cumple una regla de datos.", {"constraint": constraint})
    if isinstance(e, pgerr.NotNullViolation):
        return ApiError(422, "missing_value", "Falta un valor obligatorio.", {"column": e.diag.column_name})
    if isinstance(e, pgerr.UndefinedColumn) or state == "42703":
        col = getattr(e.diag, "column_name", None)
        return ApiError(422, "undefined_column", "La solicitud incluye referencias a columnas no reconocidas por el esquema de datos.", {"column": col} if col else None)
    if isinstance(e, pgerr.UndefinedTable) or state == "42P01":
        tbl = getattr(e.diag, "table_name", None)
        return ApiError(422, "undefined_table", "Referencia a tabla no reconocida en el esquema de datos.", {"table": tbl} if tbl else None)
    if isinstance(e, pgerr.RestrictViolation):  # columnas inmutables
        return ApiError(409, "immutable", "Ese dato no puede modificarse.")
    if isinstance(e, (pgerr.QueryCanceled, pgerr.LockNotAvailable, pgerr.DeadlockDetected, pgerr.SerializationFailure, psycopg.OperationalError)) or state in ("08006", "08001", "57P01"):
        return ApiError(503, "busy", "El servicio está ocupado; reintente.", headers={"Retry-After": "2"})
    if isinstance(e, pgerr.InvalidTextRepresentation | pgerr.DataError):
        return ApiError(422, "invalid_value", "Valor con formato no válido.")
    log.error("db_error sqlstate=%s constraint=%s", state, constraint)
    return ApiError(500, "internal_error", "Error interno.")


def _body(request: Request, err: ApiError) -> dict[str, Any]:
    if err.code in ("price_changed", "items_unavailable", "order_price_changed", "order_items_unavailable"):
        public_code = "price_changed" if "price_changed" in err.code else "items_unavailable"
        err_payload: dict[str, Any] = {"code": public_code, "message": err.message}
        if isinstance(err.details, dict) and "cart_state" in err.details:
            err_payload["cart_state"] = err.details["cart_state"]
        return {
            "error": err_payload,
            "request_id": getattr(request.state, "request_id", None),
        }

    details = err.details
    if details and not request.url.path.startswith("/admin"):
        details = None  # el público no ve nombres de restricciones

    # Manejo específico para formatos planos de seguridad estandarizados (OpenAPI contracts)
    if err.status == 429 and "rate_limited" in err.code:
        retry_after = 60
        if "Retry-After" in err.headers:
            try:
                retry_after = int(err.headers["Retry-After"])
            except (ValueError, TypeError):
                pass
        return {
            "error": "rate_limited",
            "retry_after": retry_after,
        }

    if err.code == "SESSION_INVALID":
        return {
            "error": "unauthorized",
            "code": "SESSION_INVALID",
            "message": err.message,
        }

    if err.code in ("invalid_path", "storage_key_conflict", "payload_too_large", "unsupported_media_type"):
        return {
            "error": err.code,
            "message": err.message,
            "code": err.code.upper(),
        }

    return {
        "error": {"code": err.code, "message": err.message, **({"details": details} if details else {})},
        "request_id": getattr(request.state, "request_id", None),
    }


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api(request: Request, exc: ApiError):
        return JSONResponse(_body(request, exc), status_code=exc.status, headers=exc.headers)

    @app.exception_handler(psycopg.Error)
    async def _db(request: Request, exc: psycopg.Error):
        err = map_db_error(exc)
        return JSONResponse(_body(request, err), status_code=err.status, headers=err.headers)

    @app.exception_handler(PoolTimeout)
    async def _pool_timeout(request: Request, exc: PoolTimeout):
        err = ApiError(503, "busy", "El servicio está ocupado; reintente.", headers={"Retry-After": "2"})
        return JSONResponse(_body(request, err), status_code=503, headers=err.headers)

    @app.exception_handler(PoolClosed)
    async def _pool_closed(request: Request, exc: PoolClosed):
        err = ApiError(503, "busy", "El servicio está ocupado; reintente.", headers={"Retry-After": "2"})
        return JSONResponse(_body(request, err), status_code=503, headers=err.headers)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError):
        # Sin eco del valor recibido (puede ser un correo u otro dato personal).
        details = [{"field": ".".join(str(p) for p in e["loc"] if p != "body"), "message": e["msg"]} for e in exc.errors()]
        err = ApiError(422, "validation_error", "La solicitud no es válida.", details)
        body = _body(request, err)
        body["error"]["details"] = details
        return JSONResponse(body, status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        err = ApiError(exc.status_code, "not_found" if exc.status_code == 404 else "http_error", str(exc.detail))
        return JSONResponse(_body(request, err), status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        log.exception("unhandled_error path=%s", request.url.path)
        err = ApiError(500, "internal_error", "Error interno.")
        return JSONResponse(_body(request, err), status_code=500)
