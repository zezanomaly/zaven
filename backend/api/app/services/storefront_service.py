"""Servicio de dominio y persistencia para la gestión de contenido del Storefront (CMS).
Conforme a la Constitución ZAVEN:
- Principio I: Integridad y validación en base de datos.
- Principio III: Clean code, validación Pydantic estricta.
- Principio V: Consultas parametrizadas con %s, transacciones asíncronas seguras.
"""
from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from pydantic import ValidationError

from ..errors import ApiError
from ..schemas_admin import (
    SECTION_SCHEMA_MAP,
    PreflightCheckItem,
    SectionDiffItem,
    StorefrontPreflightAuditOut,
    StorefrontSectionOut,
    StorefrontSeoSettingsIn,
    StorefrontSettingsResponse,
)
from ..sqlutil import fetch_all, fetch_one

log = logging.getLogger("zaven.storefront")


def _row_to_section_out(row: dict[str, Any]) -> StorefrontSectionOut:
    """Convierte una fila de base de datos en un objeto StorefrontSectionOut validado."""
    draft = row["draft_payload"]
    if isinstance(draft, str):
        draft = json.loads(draft)

    published = row["published_payload"]
    if isinstance(published, str):
        published = json.loads(published)

    rev_id = row["revision_id"]
    if isinstance(rev_id, str):
        rev_id = UUID(rev_id)

    return StorefrontSectionOut(
        section_key=row["section_key"],
        draft_payload=draft,
        published_payload=published,
        has_pending_draft=bool(row["has_pending_draft"]),
        revision_id=rev_id,
        published_at=row["published_at"],
        published_by=row["published_by"],
        updated_at=row["updated_at"],
        updated_by=row["updated_by"],
    )


DEFAULT_HERO_BG_LIGHT = "/images/hero/hero-bg-default-light.webp"
DEFAULT_HERO_BG_DARK = "/images/hero/hero-bg-default-dark.webp"
DEFAULT_STOREFRONT_SEO: dict[str, str] = {
    "title": "ZAVEN · Moda Urbana Ilustrada y Camisetas de Autor en Colombia",
    "description": (
        "Descubre el drop inaugural de ZAVEN: camisetas de autor con ilustraciones exclusivas en "
        "serigrafía, algodón de 240g y confección ética en Colombia. Tiraje limitado."
    ),
}


def resolve_public_hero(hero_data: dict[str, Any]) -> dict[str, Any]:
    """Garantiza la inyección determinista de URLs absolutas de fondo para modo light y dark."""
    res = dict(hero_data)

    # 1. Resolver fondo para modo claro (Light)
    bg_light = res.get("background_image_light")
    if not bg_light:
        res["background_image_light"] = DEFAULT_HERO_BG_LIGHT
    elif isinstance(bg_light, dict):
        url = bg_light.get("url") or bg_light.get("public_url")
        res["background_image_light"] = url.strip() if (url and url.strip()) else DEFAULT_HERO_BG_LIGHT
    elif isinstance(bg_light, str) and bg_light.strip():
        res["background_image_light"] = bg_light.strip()
    else:
        res["background_image_light"] = DEFAULT_HERO_BG_LIGHT

    # 2. Resolver fondo para modo oscuro (Dark)
    bg_dark = res.get("background_image_dark")
    if not bg_dark:
        res["background_image_dark"] = DEFAULT_HERO_BG_DARK
    elif isinstance(bg_dark, dict):
        url = bg_dark.get("url") or bg_dark.get("public_url")
        res["background_image_dark"] = url.strip() if (url and url.strip()) else DEFAULT_HERO_BG_DARK
    elif isinstance(bg_dark, str) and bg_dark.strip():
        res["background_image_dark"] = bg_dark.strip()
    else:
        res["background_image_dark"] = DEFAULT_HERO_BG_DARK

    # 3. Resolver portadas bitemáticas con fallback a cover_image
    cover = res.get("cover_image")
    if "cover_image_light" not in res or not res.get("cover_image_light"):
        res["cover_image_light"] = cover
    if "cover_image_dark" not in res or not res.get("cover_image_dark"):
        res["cover_image_dark"] = cover

    return res


SECTIONS_WITH_THEME_BACKGROUNDS: tuple[str, ...] = (
    "tagline",
    "benefits",
    "how_it_works",
    "social_proof",
    "faq",
    "final_cta",
)


async def get_public_storefront_content(conn: Any) -> dict[str, Any]:
    """Obtiene el contenido publicado de todas las secciones del Storefront desde la vista de seguridad."""
    rows = await fetch_all(
        conn,
        "SELECT section_key, content, updated_at FROM zaven.v_public_storefront_settings ORDER BY section_key",
        [],
    )
    result: dict[str, Any] = {}
    latest_update: datetime = datetime.fromtimestamp(0, tz=timezone.utc)

    for row in rows:
        key = row["section_key"]
        content = row["content"]
        if isinstance(content, str):
            content = json.loads(content)
        result[key] = content
        if row["updated_at"] and row["updated_at"] > latest_update:
            latest_update = row["updated_at"]

    # Inyección determinista de fondos del Hero para garantizar cumplimiento de contrato OpenAPI
    if "hero" in result and isinstance(result["hero"], dict):
        result["hero"] = resolve_public_hero(result["hero"])

    # Exposición determinista de campos de fondo temático para los 6 módulos editoriales (US2)
    for sec_key in SECTIONS_WITH_THEME_BACKGROUNDS:
        if sec_key in result and isinstance(sec_dict := result[sec_key], dict):
            if "background_image_light" not in sec_dict:
                sec_dict["background_image_light"] = None
            if "background_image_dark" not in sec_dict:
                sec_dict["background_image_dark"] = None

    # Exposición determinista de metadatos SEO para garantizar contrato público
    raw_seo = result.get("seo")
    if not isinstance(raw_seo, dict):
        result["seo"] = dict(DEFAULT_STOREFRONT_SEO)
    else:
        seo_title = raw_seo.get("title")
        seo_desc = raw_seo.get("description")
        result["seo"] = {
            "title": seo_title.strip() if isinstance(seo_title, str) and seo_title.strip() else DEFAULT_STOREFRONT_SEO["title"],
            "description": seo_desc.strip() if isinstance(seo_desc, str) and seo_desc.strip() else DEFAULT_STOREFRONT_SEO["description"],
        }

    result["updated_at"] = latest_update
    return result


async def get_all_storefront_settings(conn: Any) -> StorefrontSettingsResponse:
    """Obtiene la configuración administrativa completa de todas las secciones (borradores y publicados)."""
    rows = await fetch_all(
        conn,
        """SELECT section_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by
             FROM zaven.storefront_settings
            ORDER BY section_key""",
        [],
    )
    sections: dict[str, StorefrontSectionOut] = {}
    has_any_pending = False

    for row in rows:
        sec = _row_to_section_out(row)
        sections[sec.section_key] = sec
        if sec.has_pending_draft:
            has_any_pending = True

    return StorefrontSettingsResponse(
        sections=sections,
        has_any_pending_draft=has_any_pending,
    )


async def get_section_settings(conn: Any, section_key: str) -> StorefrontSectionOut:
    """Obtiene la configuración de una sección específica."""
    row = await fetch_one(
        conn,
        """SELECT section_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by
             FROM zaven.storefront_settings
            WHERE section_key = %s""",
        [section_key],
    )
    if not row:
        raise ApiError(404, "not_found", f"Sección de Storefront no encontrada: {section_key}")
    return _row_to_section_out(row)


async def save_section_draft(
    conn: Any,
    section_key: str,
    draft_payload: dict[str, Any],
    actor: str,
    expected_revision_id: UUID | None = None,
) -> StorefrontSectionOut:
    """Persiste las modificaciones de una sección en estado borrador, verificando concurrencia y validez."""
    if section_key not in SECTION_SCHEMA_MAP:
        raise ApiError(400, "invalid_section", f"Clave de sección no permitida: {section_key}")

    # Validación estructural previa según esquema Pydantic
    schema_cls = SECTION_SCHEMA_MAP[section_key]
    try:
        validated_data = schema_cls.model_validate(draft_payload)
        cleaned_payload = validated_data.model_dump()
    except ValidationError as e:
        raise ApiError(422, "validation_error", f"Error de validación en sección {section_key}: {e.errors()}")

    # Bloqueo pesimista para control de concurrencia optimista
    existing = await fetch_one(
        conn,
        "SELECT revision_id, published_payload FROM zaven.storefront_settings WHERE section_key = %s FOR UPDATE",
        [section_key],
    )
    if not existing:
        raise ApiError(404, "not_found", f"Sección {section_key} no existe en la base de datos.")

    current_rev = existing["revision_id"]
    if isinstance(current_rev, str):
        current_rev = UUID(current_rev)

    if expected_revision_id is not None and current_rev != expected_revision_id:
        raise ApiError(
            409,
            "concurrency_conflict",
            f"Conflicto de concurrencia en la sección {section_key}. La versión actual fue modificada por otro operador.",
        )

    published_payload = existing["published_payload"]
    if isinstance(published_payload, str):
        published_payload = json.loads(published_payload)

    # Determinar si el borrador difiere de la versión actualmente publicada
    has_pending = (cleaned_payload != published_payload)
    new_rev = uuid.uuid4()

    updated_row = await fetch_one(
        conn,
        """UPDATE zaven.storefront_settings
              SET draft_payload = %s::jsonb,
                  has_pending_draft = %s,
                  revision_id = %s,
                  updated_at = clock_timestamp(),
                  updated_by = %s
            WHERE section_key = %s
        RETURNING section_key, draft_payload, published_payload, has_pending_draft, revision_id,
                  published_at, published_by, updated_at, updated_by""",
        [json.dumps(cleaned_payload), has_pending, str(new_rev), actor, section_key],
    )

    if not updated_row:
        raise ApiError(500, "update_failed", "No se pudo actualizar el borrador de la sección.")

    return _row_to_section_out(updated_row)


async def publish_storefront(
    conn: Any,
    section_key: str | None,
    actor: str,
) -> StorefrontSettingsResponse:
    """Promueve el borrador al estado publicado activo."""
    if section_key:
        if section_key not in SECTION_SCHEMA_MAP:
            raise ApiError(400, "invalid_section", f"Clave de sección no permitida: {section_key}")

        sec = await fetch_one(
            conn,
            "SELECT draft_payload FROM zaven.storefront_settings WHERE section_key = %s FOR UPDATE",
            [section_key],
        )
        if not sec:
            raise ApiError(404, "not_found", f"Sección {section_key} no encontrada.")

        draft = sec["draft_payload"]
        if isinstance(draft, str):
            draft = json.loads(draft)

        # Validar exhaustivamente que el borrador esté completo
        schema_cls = SECTION_SCHEMA_MAP[section_key]
        try:
            schema_cls.model_validate(draft)
        except ValidationError as e:
            raise ApiError(422, "incomplete_draft", f"El borrador de {section_key} no cumple con los campos obligatorios: {e.errors()}")

        await fetch_one(
            conn,
            """UPDATE zaven.storefront_settings
                  SET published_payload = draft_payload,
                      has_pending_draft = false,
                      revision_id = gen_random_uuid(),
                      published_at = clock_timestamp(),
                      published_by = %s,
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE section_key = %s
            RETURNING section_key""",
            [actor, actor, section_key],
        )
    else:
        # Publicación global: validar todas las secciones con borrador pendiente o diferencia de payload
        pending_rows = await fetch_all(
            conn,
            """SELECT section_key, draft_payload
                 FROM zaven.storefront_settings
                WHERE has_pending_draft = true
                   OR draft_payload IS DISTINCT FROM published_payload
                  FOR UPDATE""",
            [],
        )
        for row in pending_rows:
            key = row["section_key"]
            draft = row["draft_payload"]
            if isinstance(draft, str):
                draft = json.loads(draft)
            schema_cls = SECTION_SCHEMA_MAP.get(key)
            if schema_cls:
                try:
                    schema_cls.model_validate(draft)
                except ValidationError as e:
                    raise ApiError(422, "incomplete_draft", f"La sección {key} no se puede publicar porque tiene errores: {e.errors()}")

        await fetch_all(
            conn,
            """UPDATE zaven.storefront_settings
                  SET published_payload = draft_payload,
                      has_pending_draft = false,
                      revision_id = gen_random_uuid(),
                      published_at = clock_timestamp(),
                      published_by = %s,
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE has_pending_draft = true
                   OR draft_payload IS DISTINCT FROM published_payload
            RETURNING section_key""",
            [actor, actor],
        )

    return await get_all_storefront_settings(conn)


async def discard_draft(
    conn: Any,
    section_key: str | None,
    actor: str,
) -> StorefrontSettingsResponse:
    """Descarta los cambios en borrador restableciendo los valores a la versión publicada activa."""
    if section_key:
        if section_key not in SECTION_SCHEMA_MAP:
            raise ApiError(400, "invalid_section", f"Clave de sección no permitida: {section_key}")

        await fetch_one(
            conn,
            """UPDATE zaven.storefront_settings
                  SET draft_payload = published_payload,
                      has_pending_draft = false,
                      revision_id = gen_random_uuid(),
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE section_key = %s
            RETURNING section_key""",
            [actor, section_key],
        )
    else:
        await fetch_all(
            conn,
            """UPDATE zaven.storefront_settings
                  SET draft_payload = published_payload,
                      has_pending_draft = false,
                      revision_id = gen_random_uuid(),
                      updated_at = clock_timestamp(),
                      updated_by = %s
                WHERE has_pending_draft = true
                   OR draft_payload IS DISTINCT FROM published_payload
            RETURNING section_key""",
            [actor],
        )

    return await get_all_storefront_settings(conn)


async def audit_storefront_preflight(
    conn: Any,
    target_section_key: str | None = None,
) -> StorefrontPreflightAuditOut:
    """Ejecuta la auditoría previa de publicación validando los 10 requisitos y calculando diffs."""
    rows = await fetch_all(
        conn,
        """SELECT section_key, draft_payload, published_payload, has_pending_draft, revision_id
             FROM zaven.storefront_settings
            ORDER BY section_key""",
        [],
    )
    if not rows:
        raise ApiError(500, "database_error", "No se encontraron secciones de Storefront configuradas.")

    by_key: dict[str, dict[str, Any]] = {}
    for r in rows:
        draft = r["draft_payload"]
        if isinstance(draft, str):
            draft = json.loads(draft)
        pub = r["published_payload"]
        if isinstance(pub, str):
            pub = json.loads(pub)
        by_key[r["section_key"]] = {
            "draft": draft,
            "published": pub,
            "has_pending_draft": r["has_pending_draft"],
        }

    checklist: list[PreflightCheckItem] = []
    diffs: list[SectionDiffItem] = []
    sections_with_changes: list[str] = []

    # 1. Calcular diffs de cada sección
    for sec_key, data in by_key.items():
        draft = data["draft"]
        pub = data["published"]
        changed_fields = [k for k in set(draft.keys()) | set(pub.keys()) if draft.get(k) != pub.get(k)]
        has_changes = bool(changed_fields)
        if has_changes:
            sections_with_changes.append(sec_key)
        diffs.append(
            SectionDiffItem(
                section_key=sec_key,
                changed_fields=changed_fields,
                has_changes=has_changes,
            )
        )

    # 2. Checklist de integridad de las 10 secciones
    # R1: Branding
    brand_draft = by_key.get("branding", {}).get("draft", {})
    brand_passed = True
    brand_err = None
    for lk in (
        "header_logo_dark",
        "header_logo_light",
        "floating_logo_dark",
        "floating_logo_light",
        "footer_logo_dark",
        "footer_logo_light",
    ):
        item = brand_draft.get(lk)
        if not isinstance(item, dict) or not item.get("public_url") or not item.get("alt_text"):
            brand_passed = False
            brand_err = f"Falta configurar {lk} con URL y texto descriptivo alt."
            break
    checklist.append(
        PreflightCheckItem(
            section_key="branding",
            rule_id="CHK-BRAND-01",
            title="Logotipos Dark y Light Configurados",
            description="Las 6 variantes de logotipo (Header, Flotante y Footer) cuentan con URL válida y texto alternativo.",
            passed=brand_passed,
            error_message=brand_err,
        )
    )

    # R2: Hero
    hero_draft = by_key.get("hero", {}).get("draft", {})
    hero_title = hero_draft.get("title", "").strip() if isinstance(hero_draft.get("title"), str) else ""
    hero_lead = hero_draft.get("lead", "").strip() if isinstance(hero_draft.get("lead"), str) else ""
    hero_cta = hero_draft.get("cta_text", "").strip() if isinstance(hero_draft.get("cta_text"), str) else ""
    hero_passed = bool(len(hero_title) >= 5 and len(hero_lead) >= 10 and hero_cta)
    hero_err = None if hero_passed else "Título debe tener mín. 5 caracteres, bajada mín. 10 y CTA definido."
    checklist.append(
        PreflightCheckItem(
            section_key="hero",
            rule_id="CHK-HERO-02",
            title="Integridad Editorial del Hero",
            description="Título comercial de autor, bajada explicativa y botón de llamado a la acción completos.",
            passed=hero_passed,
            error_message=hero_err,
        )
    )

    # R3: Tagline
    tag_draft = by_key.get("tagline", {}).get("draft", {})
    tag_quote = tag_draft.get("quote", "").strip() if isinstance(tag_draft.get("quote"), str) else ""
    tag_label = tag_draft.get("label", "").strip() if isinstance(tag_draft.get("label"), str) else ""
    tag_passed = bool(len(tag_quote) >= 10 and len(tag_label) >= 3)
    tag_err = None if tag_passed else "El manifiesto debe tener al menos 10 caracteres y una etiqueta de postura definida."
    checklist.append(
        PreflightCheckItem(
            section_key="tagline",
            rule_id="CHK-TAG-03",
            title="Manifiesto de Marca (Tagline Reveal)",
            description="Frase editorial declarativa de marca y etiqueta de postura de autor completas.",
            passed=tag_passed,
            error_message=tag_err,
        )
    )

    # R4: Benefits
    ben_draft = by_key.get("benefits", {}).get("draft", {})
    ben_items = ben_draft.get("items") or ben_draft.get("cards") or []
    ben_passed = bool(
        isinstance(ben_items, list)
        and 1 <= len(ben_items) <= 4
        and all(c.get("title") and c.get("description") for c in ben_items if isinstance(c, dict))
    )
    ben_err = None if ben_passed else "Debe incluir entre 1 y 4 pilares de beneficio completos."
    checklist.append(
        PreflightCheckItem(
            section_key="benefits",
            rule_id="CHK-BEN-04",
            title="Pilares de Valor y Beneficios",
            description="Entre 1 y 4 tarjetas de valor explicativas con título, descripción e icono asignado.",
            passed=ben_passed,
            error_message=ben_err,
        )
    )

    # R5: How It Works
    how_draft = by_key.get("how_it_works", {}).get("draft", {})
    steps = how_draft.get("steps", [])
    step_nums = [s.get("number") or s.get("step_number") for s in steps if isinstance(s, dict)]
    how_passed = bool(
        isinstance(steps, list)
        and len(steps) == 3
        and step_nums == ["01", "02", "03"]
        and all(s.get("title") for s in steps if isinstance(s, dict))
    )
    how_err = None if how_passed else "Debe contener exactamente 3 pasos secuenciales ('01', '02', '03') con título."
    checklist.append(
        PreflightCheckItem(
            section_key="how_it_works",
            rule_id="CHK-HOW-05",
            title="Pasos Secuenciales del Proceso",
            description="Secuencia exacta de 3 pasos numerados ('01', '02', '03') que orientan al cliente.",
            passed=how_passed,
            error_message=how_err,
        )
    )

    # R6: Drop Gallery
    drop_draft = by_key.get("drop_gallery", {}).get("draft", {})
    drop_title = drop_draft.get("title", "").strip() if isinstance(drop_draft.get("title"), str) else ""
    drop_passed = bool(len(drop_title) >= 3 and drop_draft.get("mouse_hint") and drop_draft.get("touch_hint"))
    drop_err = None if drop_passed else "Título del pasillo y ayudas de interacción de usuario completas."
    checklist.append(
        PreflightCheckItem(
            section_key="drop_gallery",
            rule_id="CHK-DROP-06",
            title="Pasillo Editorial Drop Gallery 3D",
            description="Encabezados de sección y textos guía de interacción (ratón/táctil) para el motor Three.js.",
            passed=drop_passed,
            error_message=drop_err,
        )
    )

    # R7: Social Proof
    soc_draft = by_key.get("social_proof", {}).get("draft", {})
    stats = soc_draft.get("stats", [])
    soc_passed = bool(
        isinstance(stats, list)
        and 1 <= len(stats) <= 4
        and all(s.get("value") and s.get("label") for s in stats if isinstance(s, dict))
    )
    soc_err = None if soc_passed else "Mínimo 1 métrica numérica con etiqueta definida."
    checklist.append(
        PreflightCheckItem(
            section_key="social_proof",
            rule_id="CHK-SOC-07",
            title="Prueba Social y Estadísticas",
            description="Métricas cuantificables de impacto y testimonios de compradores verificados.",
            passed=soc_passed,
            error_message=soc_err,
        )
    )

    # R8: FAQ
    faq_draft = by_key.get("faq", {}).get("draft", {})
    faq_items = faq_draft.get("items", [])
    faq_passed = bool(
        isinstance(faq_items, list)
        and len(faq_items) >= 1
        and all(i.get("question") and i.get("answer") for i in faq_items if isinstance(i, dict))
    )
    faq_err = (
        None
        if faq_passed
        else "Debe tener al menos 1 pregunta con texto y respuesta para el marcado Schema.org."
    )
    checklist.append(
        PreflightCheckItem(
            section_key="faq",
            rule_id="CHK-FAQ-08",
            title="Preguntas Frecuentes y SEO FAQPage",
            description="Al menos una pregunta publicada para sincronizar los datos estructurados Schema.org.",
            passed=faq_passed,
            error_message=faq_err,
        )
    )

    # R9: Final CTA
    cta_draft = by_key.get("final_cta", {}).get("draft", {})
    cta_title = cta_draft.get("title", "").strip() if isinstance(cta_draft.get("title"), str) else ""
    cta_btn = cta_draft.get("cta_text", "").strip() if isinstance(cta_draft.get("cta_text"), str) else ""
    cta_passed = bool(len(cta_title) >= 5 and len(cta_btn) >= 2)
    cta_err = None if cta_passed else "Título del cierre comercial y botón de conversión definidos."
    checklist.append(
        PreflightCheckItem(
            section_key="final_cta",
            rule_id="CHK-CTA-09",
            title="Llamado a la Acción de Cierre y Garantías",
            description="Encabezado de conversión, destino comercial y formulario de captura rápida de interesados.",
            passed=cta_passed,
            error_message=cta_err,
        )
    )

    # R10: Metadatos para Buscadores (SEO)
    seo_draft = by_key.get("seo", {}).get("draft", {})
    seo_passed = True
    seo_err = None
    try:
        StorefrontSeoSettingsIn.model_validate(seo_draft)
    except ValidationError:
        seo_passed = False
        seo_err = (
            "Título SEO (1–100 car.) y Descripción SEO (1–220 car.) deben estar completos y sin saltos de línea."
        )
    checklist.append(
        PreflightCheckItem(
            section_key="seo",
            rule_id="CHK-SEO-10",
            title="Metadatos para Buscadores (SEO)",
            description="Título SEO (máx. 100 car.) y descripción SEO (máx. 220 car.) completos y sin saltos de línea para buscadores y redes sociales.",
            passed=seo_passed,
            error_message=seo_err,
        )
    )

    # Si se solicitó una sección específica, filtrar la auditoría
    if target_section_key:
        filtered_checklist = [c for c in checklist if c.section_key == target_section_key]
        has_target_changes = target_section_key in sections_with_changes
        can_publish = bool(has_target_changes and all(c.passed for c in filtered_checklist))
        return StorefrontPreflightAuditOut(
            can_publish=can_publish,
            total_requirements=len(filtered_checklist),
            passed_requirements=sum(1 for c in filtered_checklist if c.passed),
            sections_with_changes=[target_section_key] if has_target_changes else [],
            checklist=filtered_checklist,
            diffs=[d for d in diffs if d.section_key == target_section_key],
        )

    can_publish = bool(len(sections_with_changes) > 0 and all(c.passed for c in checklist))
    return StorefrontPreflightAuditOut(
        can_publish=can_publish,
        total_requirements=len(checklist),
        passed_requirements=sum(1 for c in checklist if c.passed),
        sections_with_changes=sections_with_changes,
        checklist=checklist,
        diffs=diffs,
    )
