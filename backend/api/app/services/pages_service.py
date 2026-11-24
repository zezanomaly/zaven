"""Servicio transaccional de persistencia y dominio para el CMS de páginas del Storefront
(034-storefront-pages-cms).

Cumple Constitución ZAVEN:
- Principio I: Integridad impuesta en motor y validación estricta de #retracto.
- Principio III: Separación limpia entre validadores, esquemas y persistencia.
- Principio V: Consultas parametrizadas exclusivamente con %s y cláusulas RETURNING.
"""
from __future__ import annotations

import json
import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Any, cast
from uuid import UUID

from pydantic import ValidationError

from ..errors import ApiError
from ..schemas_pages import (
    PAGE_SCHEMA_MAP,
    VALID_PAGE_KEYS,
    PageDiffItem,
    PagePreflightCheckItem,
    PublicStorefrontPageOut,
    PublicStorefrontPagesOut,
    StorefrontPageKey,
    StorefrontPageOut,
    StorefrontPagesPreflightAuditOut,
    StorefrontPagesResponse,
)
from ..sqlutil import fetch_all, fetch_one
from .page_validators import PageValidationError, validate_colombian_mobile_phone

log = logging.getLogger("zaven.pages")

DEFAULT_OFFICIAL_WHATSAPP_PHONE = "573009876543"
_E164_CO_MOBILE_RE = re.compile(r"^573\d{9}$")

_PREFLIGHT_METADATA: dict[StorefrontPageKey, tuple[str, str, str]] = {
    "nosotros": (
        "CHK-PAGE-ABOUT-01",
        "Integridad Editorial de Nosotros",
        "Metadatos SEO, encabezado, historia (1–6 párrafos con negrita segura), tarjeta destacada, pilares éticos (1–6), manifiesto y CTA válidos.",
    ),
    "contacto": (
        "CHK-PAGE-CONTACT-02",
        "Canales Oficiales y WhatsApp de Contacto",
        "Teléfono móvil colombiano oficial validado y normalizado, canales secundarios con correos válidos (1–6) y tarjeta informativa consistente.",
    ),
    "preguntas_frecuentes": (
        "CHK-PAGE-FAQ-03",
        "Centro de Ayuda y Categorías FAQ",
        "Entre 1 y 15 categorías con anclas únicas válidas, 1–30 preguntas por categoría y bloque CTA final completo.",
    ),
    "politica_de_privacidad": (
        "CHK-PAGE-PRIVACY-04",
        "Política de Privacidad (Ley 1581)",
        "Fecha de última actualización AAAA-MM-DD válida, 1–25 cláusulas con contenido y gramática enriquecida segura.",
    ),
    "terminos_y_condiciones": (
        "CHK-PAGE-TERMS-05",
        "Términos y Condiciones y Cláusula Protegida #retracto",
        "Fecha AAAA-MM-DD válida, 1–25 cláusulas, formato enriquecido seguro y sección protegida Derecho de Retracto (#retracto) íntegra.",
    ),
}


def _decode_json(value: Any) -> dict[str, Any]:
    if isinstance(value, str):
        return cast(dict[str, Any], json.loads(value))
    return cast(dict[str, Any], value)


def _as_uuid(value: Any) -> UUID:
    return value if isinstance(value, UUID) else UUID(str(value))


def _row_to_page_out(row: dict[str, Any]) -> StorefrontPageOut:
    return StorefrontPageOut(
        page_key=cast(StorefrontPageKey, row["page_key"]),
        draft_payload=_decode_json(row["draft_payload"]),
        published_payload=_decode_json(row["published_payload"]),
        has_pending_draft=bool(row["has_pending_draft"]),
        revision_id=_as_uuid(row["revision_id"]),
        published_at=row["published_at"],
        published_by=row["published_by"],
        updated_at=row["updated_at"],
        updated_by=row["updated_by"],
    )


def _extract_validation_error(page_key: str, exc: ValidationError) -> ApiError:
    """Preserva el código semántico de PageValidationError cuando Pydantic envuelve errores de dominio."""
    first_domain_code: str | None = None
    first_domain_msg: str | None = None
    details: list[dict[str, Any]] = []

    for err in exc.errors():
        ctx = err.get("ctx") or {}
        raw_exc = ctx.get("error")
        if isinstance(raw_exc, PageValidationError) and first_domain_code is None:
            first_domain_code = raw_exc.code
            first_domain_msg = raw_exc.message
        field_path = ".".join(str(part) for part in err.get("loc", ()))
        details.append({"field": field_path, "message": err.get("msg", "Valor inválido.")})

    code = first_domain_code or "validation_error"
    message = first_domain_msg or f"Error de validación en la página '{page_key}'."
    return ApiError(422, code, message, details)


def _validate_page_payload(page_key: str, payload: dict[str, Any]) -> dict[str, Any]:
    schema_cls = PAGE_SCHEMA_MAP.get(page_key)
    if schema_cls is None:
        raise ApiError(400, "invalid_page_key", f"Clave de página no permitida: {page_key}")
    try:
        validated = schema_cls.model_validate(payload)
        return validated.model_dump()
    except PageValidationError as exc:
        raise ApiError(422, exc.code, exc.message) from exc
    except ValidationError as exc:
        raise _extract_validation_error(page_key, exc) from exc


def _extract_official_whatsapp_phone(contact_payload: dict[str, Any] | None) -> str:
    if not isinstance(contact_payload, dict):
        return DEFAULT_OFFICIAL_WHATSAPP_PHONE
    wa = contact_payload.get("whatsapp")
    if not isinstance(wa, dict):
        return DEFAULT_OFFICIAL_WHATSAPP_PHONE

    e164 = wa.get("phone_e164")
    if isinstance(e164, str) and _E164_CO_MOBILE_RE.match(e164.strip()):
        return e164.strip()

    display = wa.get("phone_display")
    if isinstance(display, str):
        try:
            return validate_colombian_mobile_phone(display)
        except PageValidationError:
            return DEFAULT_OFFICIAL_WHATSAPP_PHONE

    return DEFAULT_OFFICIAL_WHATSAPP_PHONE


# ============================================================================
# Operaciones Administrativas (db.admin)
# ============================================================================


async def get_all_admin_pages(conn: Any) -> StorefrontPagesResponse:
    rows = await fetch_all(
        conn,
        """SELECT page_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by
             FROM zaven.storefront_pages
            ORDER BY page_key""",
        [],
    )
    pages: dict[str, StorefrontPageOut] = {}
    has_any_pending = False
    for row in rows:
        out = _row_to_page_out(row)
        pages[out.page_key] = out
        if out.has_pending_draft:
            has_any_pending = True

    return StorefrontPagesResponse(pages=pages, has_any_pending_draft=has_any_pending)


async def get_admin_page(conn: Any, page_key: str) -> StorefrontPageOut:
    if page_key not in PAGE_SCHEMA_MAP:
        raise ApiError(400, "invalid_page_key", f"Clave de página no permitida: {page_key}")
    row = await fetch_one(
        conn,
        """SELECT page_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by
             FROM zaven.storefront_pages
            WHERE page_key = %s""",
        [page_key],
    )
    if not row:
        raise ApiError(404, "not_found", f"Página del Storefront no encontrada: {page_key}")
    return _row_to_page_out(row)


async def save_page_draft(
    conn: Any,
    page_key: str,
    draft_payload: dict[str, Any],
    actor: str,
    expected_revision_id: UUID,
) -> StorefrontPageOut:
    """Valida y persiste un borrador verificando concurrencia optimista obligatoria (FR-010, FR-013)."""
    cleaned_payload = _validate_page_payload(page_key, draft_payload)

    existing = await fetch_one(
        conn,
        """SELECT revision_id, published_payload
             FROM zaven.storefront_pages
            WHERE page_key = %s
              FOR UPDATE""",
        [page_key],
    )
    if not existing:
        raise ApiError(404, "not_found", f"Página '{page_key}' no existe en la base de datos.")

    current_rev = _as_uuid(existing["revision_id"])
    if current_rev != expected_revision_id:
        raise ApiError(
            409,
            "concurrency_conflict",
            f"Conflicto de concurrencia en la página '{page_key}'. Otro operador guardó cambios más recientes.",
            details={"page_key": page_key, "current_revision_id": str(current_rev)},
        )

    published_payload = _decode_json(existing["published_payload"])
    has_pending = cleaned_payload != published_payload
    new_rev = uuid.uuid4()

    updated = await fetch_one(
        conn,
        """UPDATE zaven.storefront_pages
              SET draft_payload = %s::jsonb,
                  has_pending_draft = %s,
                  revision_id = %s,
                  updated_at = clock_timestamp(),
                  updated_by = %s
            WHERE page_key = %s
        RETURNING page_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by""",
        [json.dumps(cleaned_payload, ensure_ascii=False), has_pending, str(new_rev), actor, page_key],
    )
    if not updated:
        raise ApiError(500, "update_failed", "No se pudo actualizar el borrador de la página.")
    return _row_to_page_out(updated)


async def audit_pages_preflight(
    conn: Any,
    target_page_key: str | None = None,
) -> StorefrontPagesPreflightAuditOut:
    """Evalúa integridad y diferencias de borrador vs. publicado para una o todas las páginas."""
    if target_page_key is not None and target_page_key not in PAGE_SCHEMA_MAP:
        raise ApiError(400, "invalid_page_key", f"Clave de página no permitida: {target_page_key}")

    rows = await fetch_all(
        conn,
        """SELECT page_key, draft_payload, published_payload, has_pending_draft
             FROM zaven.storefront_pages
            ORDER BY page_key""",
        [],
    )
    if not rows:
        raise ApiError(500, "database_error", "No se encontraron páginas del Storefront configuradas.")

    by_key: dict[str, dict[str, Any]] = {
        r["page_key"]: {
            "draft": _decode_json(r["draft_payload"]),
            "published": _decode_json(r["published_payload"]),
            "has_pending_draft": bool(r["has_pending_draft"]),
        }
        for r in rows
    }

    target_keys: list[StorefrontPageKey] = (
        [cast(StorefrontPageKey, target_page_key)] if target_page_key else list(VALID_PAGE_KEYS)
    )

    checklist: list[PagePreflightCheckItem] = []
    diffs: list[PageDiffItem] = []
    pages_with_changes: list[StorefrontPageKey] = []

    for key in target_keys:
        entry = by_key.get(key)
        draft = entry["draft"] if entry else {}
        pub = entry["published"] if entry else {}

        all_fields = sorted(set(draft.keys()) | set(pub.keys()))
        changed_fields = [f for f in all_fields if draft.get(f) != pub.get(f)]
        has_changes = bool(changed_fields)
        if has_changes:
            pages_with_changes.append(key)

        diffs.append(
            PageDiffItem(page_key=key, changed_fields=changed_fields, has_changes=has_changes)
        )

        rule_id, title, description = _PREFLIGHT_METADATA[key]
        passed = True
        error_msg: str | None = None
        if not entry:
            passed = False
            error_msg = f"No existe registro persistido para la página '{key}'."
        else:
            try:
                _validate_page_payload(key, draft)
            except ApiError as exc:
                passed = False
                error_msg = exc.message

        checklist.append(
            PagePreflightCheckItem(
                page_key=key,
                rule_id=rule_id,
                title=title,
                description=description,
                passed=passed,
                error_message=error_msg,
            )
        )

    can_publish = bool(len(pages_with_changes) > 0 and all(item.passed for item in checklist))
    return StorefrontPagesPreflightAuditOut(
        can_publish=can_publish,
        total_requirements=len(checklist),
        passed_requirements=sum(1 for item in checklist if item.passed),
        pages_with_changes=pages_with_changes,
        checklist=checklist,
        diffs=diffs,
    )


async def publish_pages(
    conn: Any,
    page_key: StorefrontPageKey | None,
    actor: str,
    expected_revision_id: UUID | None = None,
    expected_revisions: dict[StorefrontPageKey, UUID] | None = None,
) -> StorefrontPagesResponse:
    """Promueve borradores validados a publicado exigiendo concurrencia optimista (FR-010, FR-013)."""
    if page_key is not None:
        if expected_revision_id is None:
            raise ApiError(422, "missing_revision", "expected_revision_id es obligatorio para publicar.")

        row = await fetch_one(
            conn,
            """SELECT draft_payload, revision_id
                 FROM zaven.storefront_pages
                WHERE page_key = %s
                  FOR UPDATE""",
            [page_key],
        )
        if not row:
            raise ApiError(404, "not_found", f"Página '{page_key}' no encontrada.")

        current_rev = _as_uuid(row["revision_id"])
        if current_rev != expected_revision_id:
            raise ApiError(
                409,
                "concurrency_conflict",
                f"Conflicto de concurrencia al publicar '{page_key}'. La página fue modificada por otro operador.",
                details={"page_key": page_key, "current_revision_id": str(current_rev)},
            )

        cleaned = _validate_page_payload(page_key, _decode_json(row["draft_payload"]))
        await fetch_one(
            conn,
            """UPDATE zaven.storefront_pages
                  SET draft_payload = %s::jsonb,
                      published_payload = %s::jsonb,
                      has_pending_draft = false,
                      revision_id = %s,
                      published_at = clock_timestamp(),
                      published_by = %s,
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE page_key = %s
            RETURNING page_key""",
            [
                json.dumps(cleaned, ensure_ascii=False),
                json.dumps(cleaned, ensure_ascii=False),
                str(uuid.uuid4()),
                actor,
                actor,
                page_key,
            ],
        )
    else:
        if not expected_revisions:
            raise ApiError(422, "missing_revision", "expected_revisions es obligatorio para publicación masiva.")

        pending_rows = await fetch_all(
            conn,
            """SELECT page_key, draft_payload, revision_id
                 FROM zaven.storefront_pages
                WHERE has_pending_draft = true
                   OR draft_payload IS DISTINCT FROM published_payload
                ORDER BY page_key
                  FOR UPDATE""",
            [],
        )

        validated_updates: list[tuple[str, dict[str, Any]]] = []
        for row in pending_rows:
            key = cast(StorefrontPageKey, row["page_key"])
            current_rev = _as_uuid(row["revision_id"])
            expected_rev = expected_revisions.get(key)
            if expected_rev is None or current_rev != expected_rev:
                raise ApiError(
                    409,
                    "concurrency_conflict",
                    f"Conflicto de concurrencia al publicar '{key}'. Recargue antes de continuar.",
                    details={"page_key": key, "current_revision_id": str(current_rev)},
                )
            cleaned = _validate_page_payload(key, _decode_json(row["draft_payload"]))
            validated_updates.append((key, cleaned))

        for key, cleaned in validated_updates:
            encoded = json.dumps(cleaned, ensure_ascii=False)
            await fetch_one(
                conn,
                """UPDATE zaven.storefront_pages
                      SET draft_payload = %s::jsonb,
                          published_payload = %s::jsonb,
                          has_pending_draft = false,
                          revision_id = %s,
                          published_at = clock_timestamp(),
                          published_by = %s,
                          updated_at = clock_timestamp(),
                          updated_by = %s
                    WHERE page_key = %s
                RETURNING page_key""",
                [encoded, encoded, str(uuid.uuid4()), actor, actor, key],
            )

    return await get_all_admin_pages(conn)


async def discard_page_draft(
    conn: Any,
    page_key: StorefrontPageKey | None,
    actor: str,
    expected_revision_id: UUID | None = None,
    expected_revisions: dict[StorefrontPageKey, UUID] | None = None,
) -> StorefrontPagesResponse:
    """Descarta borradores pendientes restableciendo published_payload con concurrencia optimista obligatoria."""
    if page_key is not None:
        if expected_revision_id is None:
            raise ApiError(422, "missing_revision", "expected_revision_id es obligatorio para descartar.")

        row = await fetch_one(
            conn,
            """SELECT revision_id
                 FROM zaven.storefront_pages
                WHERE page_key = %s
                  FOR UPDATE""",
            [page_key],
        )
        if not row:
            raise ApiError(404, "not_found", f"Página '{page_key}' no encontrada.")

        current_rev = _as_uuid(row["revision_id"])
        if current_rev != expected_revision_id:
            raise ApiError(
                409,
                "concurrency_conflict",
                f"Conflicto de concurrencia al descartar '{page_key}'. Otro operador modificó la página.",
                details={"page_key": page_key, "current_revision_id": str(current_rev)},
            )

        await fetch_one(
            conn,
            """UPDATE zaven.storefront_pages
                  SET draft_payload = published_payload,
                      has_pending_draft = false,
                      revision_id = %s,
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE page_key = %s
            RETURNING page_key""",
            [str(uuid.uuid4()), actor, page_key],
        )
    else:
        if not expected_revisions:
            raise ApiError(422, "missing_revision", "expected_revisions es obligatorio para el descarte masivo.")

        pending_rows = await fetch_all(
            conn,
            """SELECT page_key, revision_id
                 FROM zaven.storefront_pages
                WHERE has_pending_draft = true
                   OR draft_payload IS DISTINCT FROM published_payload
                ORDER BY page_key
                  FOR UPDATE""",
            [],
        )
        for row in pending_rows:
            key = cast(StorefrontPageKey, row["page_key"])
            current_rev = _as_uuid(row["revision_id"])
            expected_rev = expected_revisions.get(key)
            if expected_rev is None or current_rev != expected_rev:
                raise ApiError(
                    409,
                    "concurrency_conflict",
                    f"Conflicto de concurrencia al descartar '{key}'. Recargue antes de continuar.",
                    details={"page_key": key, "current_revision_id": str(current_rev)},
                )

        for row in pending_rows:
            await fetch_one(
                conn,
                """UPDATE zaven.storefront_pages
                      SET draft_payload = published_payload,
                          has_pending_draft = false,
                          revision_id = %s,
                          updated_at = clock_timestamp(),
                          updated_by = %s
                    WHERE page_key = %s
                RETURNING page_key""",
                [str(uuid.uuid4()), actor, row["page_key"]],
            )

    return await get_all_admin_pages(conn)


# ============================================================================
# Operaciones Públicas de Solo Lectura (db.web -> v_public_storefront_pages)
# ============================================================================


async def get_public_pages(conn: Any) -> PublicStorefrontPagesOut:
    """Lee exclusivamente contenido publicado de las 5 páginas desde la vista security_barrier."""
    rows = await fetch_all(
        conn,
        """SELECT page_key, content, updated_at
             FROM zaven.v_public_storefront_pages
            ORDER BY page_key""",
        [],
    )
    pages: dict[str, dict[str, Any]] = {}
    latest_update: datetime = datetime.fromtimestamp(0, tz=timezone.utc)

    for row in rows:
        key = row["page_key"]
        pages[key] = _decode_json(row["content"])
        if row["updated_at"] and row["updated_at"] > latest_update:
            latest_update = row["updated_at"]

    official_phone = _extract_official_whatsapp_phone(pages.get("contacto"))
    return PublicStorefrontPagesOut(
        pages=pages,
        official_whatsapp_phone=official_phone,
        updated_at=latest_update,
    )


async def get_public_page(conn: Any, page_key: str) -> PublicStorefrontPageOut:
    """Lee exclusivamente el contenido publicado de una página y deriva official_whatsapp_phone."""
    if page_key not in PAGE_SCHEMA_MAP:
        raise ApiError(404, "not_found", f"Página no encontrada: {page_key}")

    rows = await fetch_all(
        conn,
        """SELECT page_key, content, updated_at
             FROM zaven.v_public_storefront_pages
            WHERE page_key = %s OR page_key = 'contacto'""",
        [page_key],
    )
    by_key = {row["page_key"]: row for row in rows}
    target = by_key.get(page_key)
    if not target:
        raise ApiError(404, "not_found", f"Página no encontrada: {page_key}")

    contact_content = _decode_json(by_key["contacto"]["content"]) if "contacto" in by_key else None
    official_phone = _extract_official_whatsapp_phone(contact_content)
    return PublicStorefrontPageOut(
        page_key=cast(StorefrontPageKey, page_key),
        content=_decode_json(target["content"]),
        official_whatsapp_phone=official_phone,
        updated_at=target["updated_at"],
    )
