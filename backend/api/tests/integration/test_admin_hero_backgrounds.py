"""Pruebas de integración para la gestión administrativa de fondos diferenciados del HERO por tema (US1).

Verifica:
- Guardado atómico de background_image_light y background_image_dark en borrador.
- Persistencia fidedigna en tabla zaven.storefront_settings.
- Control de concurrencia optimista con revision_id.
- Rechazo de campos extra por extra='forbid'.
- Validación de esquemas Pydantic para MediaRef.
"""
from __future__ import annotations

import json
import uuid
import psycopg
from psycopg.rows import dict_row
import pytest

from app.errors import ApiError
from app.schemas_admin import HeroSettingsIn, MediaRef
from app.services import storefront_service

DB_DSN = "postgresql://api_admin:zaven_dev_admin@localhost:5432/zaven"


@pytest.mark.asyncio
async def test_save_hero_draft_with_theme_backgrounds():
    """Verifica que el servicio guarda exitosamente fondos diferenciados para light y dark."""
    async with await psycopg.AsyncConnection.connect(DB_DSN, row_factory=dict_row) as conn:
        # Obtener revisión actual
        initial = await storefront_service.get_section_settings(conn, "hero")
        current_rev = initial.revision_id

        # Payload con imágenes diferenciadas para light y dark
        payload = {
            "badge": "Drop Inaugural · Edición Limitada",
            "title": "Nueva Colección Urbana ZAVEN",
            "lead": "Prendas de autor en algodón de alto gramaje con serigrafía artesanal.",
            "cta_text": "EXPLORAR PIEZAS",
            "cta_destination": "#drop-activo",
            "proof_strip_text": "100 unidades numeradas",
            "cover_image": {
                "public_url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/cover.webp",
                "alt_text": "Portada Colección",
                "aspect_ratio": "4/5",
            },
            "background_image_light": {
                "url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-light.webp",
                "alt_text": "Fondo modo claro con trama textil",
                "is_decorative": True,
            },
            "background_image_dark": {
                "url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-dark.webp",
                "alt_text": "Fondo modo oscuro con textura grafito",
                "is_decorative": True,
            },
        }

        # Guardar borrador
        updated = await storefront_service.save_section_draft(
            conn=conn,
            section_key="hero",
            draft_payload=payload,
            actor="test_admin_hero@zaven.co",
            expected_revision_id=current_rev,
        )

        assert updated.has_pending_draft is True
        assert updated.revision_id != current_rev
        assert updated.draft_payload["background_image_light"]["url"] == "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-light.webp"
        assert updated.draft_payload["background_image_dark"]["url"] == "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-dark.webp"

        # Verificar consulta directa en base de datos PostgreSQL
        cur = await conn.execute(
            "SELECT draft_payload, revision_id, updated_by FROM zaven.storefront_settings WHERE section_key = 'hero'"
        )
        row = await cur.fetchone()
        assert row is not None
        db_draft = row["draft_payload"]
        if isinstance(db_draft, str):
            db_draft = json.loads(db_draft)

        assert db_draft["background_image_light"]["url"] == "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-light.webp"
        assert db_draft["background_image_dark"]["url"] == "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-dark.webp"


@pytest.mark.asyncio
async def test_hero_draft_optimistic_concurrency_conflict():
    """Verifica que un revision_id obsoleto o incorrecto provoca error 409 ApiError."""
    async with await psycopg.AsyncConnection.connect(DB_DSN, row_factory=dict_row) as conn:
        fake_revision = uuid.uuid4()
        payload = {
            "badge": "Drop 2026",
            "title": "Conflicto Concurrencia",
            "lead": "Bajada descriptiva.",
            "cta_text": "VER",
            "cta_destination": "#",
            "proof_strip_text": "10 piezas",
            "cover_image": {
                "public_url": "https://example.com/cover.webp",
                "alt_text": "Cover",
            },
            "background_image_light": {
                "url": "https://example.com/light.webp",
                "alt_text": "Light",
            },
            "background_image_dark": None,
        }

        with pytest.raises(ApiError) as exc_info:
            await storefront_service.save_section_draft(
                conn=conn,
                section_key="hero",
                draft_payload=payload,
                actor="test@zaven.co",
                expected_revision_id=fake_revision,
            )

        assert exc_info.value.status == 409
        assert exc_info.value.code == "concurrency_conflict"


@pytest.mark.asyncio
async def test_hero_draft_rejects_extra_fields():
    """Verifica que campos no declarados son rechazados bajo extra='forbid'."""
    async with await psycopg.AsyncConnection.connect(DB_DSN, row_factory=dict_row) as conn:
        payload = {
            "badge": "Badge",
            "title": "Title",
            "lead": "Lead",
            "cta_text": "CTA",
            "cta_destination": "#",
            "proof_strip_text": "Proof",
            "cover_image": {"public_url": "https://example.com/cov.webp", "alt_text": "Cov"},
            "unauthorized_extra_field": "hack",
        }

        with pytest.raises(ApiError) as exc_info:
            await storefront_service.save_section_draft(
                conn=conn,
                section_key="hero",
                draft_payload=payload,
                actor="test@zaven.co",
            )

        assert exc_info.value.status == 422
        assert exc_info.value.code == "validation_error"
