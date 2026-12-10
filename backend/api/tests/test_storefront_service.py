"""Pruebas de servicio e integración para Storefront CMS.

Verifica la persistencia atómica de borradores con fondos por tema (US1, US5).
"""
from datetime import datetime, timezone
import uuid
import pytest
from unittest.mock import AsyncMock, patch

from app.errors import ApiError
from app.services import storefront_service


@pytest.mark.asyncio
async def test_save_section_draft_tagline_persists_backgrounds():
    conn = AsyncMock()
    rev_id = str(uuid.uuid4())
    conn_existing = {
        "revision_id": rev_id,
        "published_payload": {"label": "Old Label", "quote": "Old Quote"},
    }

    now = datetime.now(timezone.utc)
    updated_row = {
        "section_key": "tagline",
        "draft_payload": {
            "label": "Nuevo Label",
            "quote": "Nueva Cita",
            "background_image_light": {"url": "https://res.cloudinary.com/zaven/light.webp", "public_url": "https://res.cloudinary.com/zaven/light.webp", "alt_text": None, "is_decorative": True, "aspect_ratio": None, "media_asset_id": None},
            "background_image_dark": {"url": "https://res.cloudinary.com/zaven/dark.webp", "public_url": "https://res.cloudinary.com/zaven/dark.webp", "alt_text": None, "is_decorative": True, "aspect_ratio": None, "media_asset_id": None},
        },
        "published_payload": conn_existing["published_payload"],
        "has_pending_draft": True,
        "revision_id": rev_id,
        "published_at": None,
        "published_by": None,
        "updated_at": now,
        "updated_by": "test-admin",
    }

    with patch("app.services.storefront_service.fetch_one", side_effect=[conn_existing, updated_row]):
        result = await storefront_service.save_section_draft(
            conn=conn,
            section_key="tagline",
            draft_payload={
                "label": "Nuevo Label",
                "quote": "Nueva Cita",
                "background_image_light": "https://res.cloudinary.com/zaven/light.webp",
                "background_image_dark": "https://res.cloudinary.com/zaven/dark.webp",
            },
            actor="test-admin",
            expected_revision_id=uuid.UUID(rev_id),
        )

        assert result.section_key == "tagline"
        assert result.has_pending_draft is True
        assert result.draft_payload["background_image_light"]["url"] == "https://res.cloudinary.com/zaven/light.webp"
        assert result.draft_payload["background_image_dark"]["url"] == "https://res.cloudinary.com/zaven/dark.webp"


@pytest.mark.asyncio
async def test_save_section_draft_concurrency_conflict():
    conn = AsyncMock()
    real_rev = str(uuid.uuid4())
    stale_rev = uuid.uuid4()
    conn_existing = {
        "revision_id": real_rev,
        "published_payload": {"label": "Label", "quote": "Quote"},
    }

    with patch("app.services.storefront_service.fetch_one", return_value=conn_existing):
        with pytest.raises(ApiError) as exc_info:
            await storefront_service.save_section_draft(
                conn=conn,
                section_key="tagline",
                draft_payload={
                    "label": "Nuevo",
                    "quote": "Cita",
                },
                actor="test-admin",
                expected_revision_id=stale_rev,
            )
        assert exc_info.value.status == 409
        assert exc_info.value.code == "concurrency_conflict"


@pytest.mark.asyncio
async def test_audit_storefront_preflight_detects_theme_background_changes():
    """Valida que audit_storefront_preflight detecta alteraciones en fondos de tema para las 6 secciones (US5: T028)."""
    conn = AsyncMock()

    sections = [
        "branding", "seo", "hero", "tagline", "benefits",
        "how_it_works", "drop_gallery", "social_proof",
        "faq", "final_cta"
    ]

    mock_rows = []
    for s in sections:
        # Base válida para pasar los 10 requisitos
        draft: dict = {}
        pub: dict = {}

        if s == "branding":
            item = {"public_url": "https://img.com/logo.svg", "alt_text": "Logo"}
            draft = {k: item for k in ("header_logo_dark", "header_logo_light", "floating_logo_dark", "floating_logo_light", "footer_logo_dark", "footer_logo_light")}
            pub = dict(draft)
        elif s == "seo":
            draft = {"title": "ZAVEN · Moda Urbana", "description": "Camisetas de autor 240g en Colombia."}
            pub = dict(draft)
        elif s == "hero":
            draft = {"title": "Titulo Hero", "lead": "Bajada descriptiva extensa de autor", "cta_text": "Ver drop", "background_image_light": "/img/light.webp", "background_image_dark": "/img/dark.webp"}
            pub = dict(draft)
        elif s == "tagline":
            draft = {"quote": "Manifiesto de autor Zaven", "label": "Postura", "background_image_light": "https://img.com/tag-light.webp", "background_image_dark": None}
            pub = {"quote": "Manifiesto de autor Zaven", "label": "Postura", "background_image_light": None, "background_image_dark": None}
        elif s == "benefits":
            draft = {"items": [{"title": "Calidad", "description": "Algodon 240g"}], "background_image_dark": "https://img.com/ben-dark.webp"}
            pub = {"items": [{"title": "Calidad", "description": "Algodon 240g"}], "background_image_dark": None}
        elif s == "how_it_works":
            draft = {"steps": [{"number": "01", "title": "Paso 1"}, {"number": "02", "title": "Paso 2"}, {"number": "03", "title": "Paso 3"}], "background_image_light": "https://img.com/how-light.webp"}
            pub = {"steps": [{"number": "01", "title": "Paso 1"}, {"number": "02", "title": "Paso 2"}, {"number": "03", "title": "Paso 3"}], "background_image_light": None}
        elif s == "drop_gallery":
            draft = {"title": "Pasillo", "mouse_hint": "Arrastra", "touch_hint": "Desliza"}
            pub = dict(draft)
        elif s == "social_proof":
            draft = {"stats": [{"value": "100", "label": "Drops"}], "background_image_dark": "https://img.com/sp-dark.webp"}
            pub = {"stats": [{"value": "100", "label": "Drops"}], "background_image_dark": None}
        elif s == "faq":
            draft = {"items": [{"question": "Pregunta 1", "answer": "Respuesta 1"}], "background_image_light": "https://img.com/faq-light.webp"}
            pub = {"items": [{"question": "Pregunta 1", "answer": "Respuesta 1"}], "background_image_light": None}
        elif s == "final_cta":
            draft = {"title": "Titulo CTA", "cta_text": "Comprar", "background_image_dark": "https://img.com/cta-dark.webp"}
            pub = {"title": "Titulo CTA", "cta_text": "Comprar", "background_image_dark": None}

        has_change = s in ("tagline", "benefits", "how_it_works", "social_proof", "faq", "final_cta")
        mock_rows.append({
            "section_key": s,
            "draft_payload": draft,
            "published_payload": pub,
            "has_pending_draft": has_change,
            "revision_id": str(uuid.uuid4()),
        })

    with patch("app.services.storefront_service.fetch_all", return_value=mock_rows):
        audit = await storefront_service.audit_storefront_preflight(conn)

        assert audit.can_publish is True
        assert set(audit.sections_with_changes) == {"tagline", "benefits", "how_it_works", "social_proof", "faq", "final_cta"}

        tagline_diff = next(d for d in audit.diffs if d.section_key == "tagline")
        assert "background_image_light" in tagline_diff.changed_fields

        benefits_diff = next(d for d in audit.diffs if d.section_key == "benefits")
        assert "background_image_dark" in benefits_diff.changed_fields

        how_diff = next(d for d in audit.diffs if d.section_key == "how_it_works")
        assert "background_image_light" in how_diff.changed_fields

        social_diff = next(d for d in audit.diffs if d.section_key == "social_proof")
        assert "background_image_dark" in social_diff.changed_fields

        faq_diff = next(d for d in audit.diffs if d.section_key == "faq")
        assert "background_image_light" in faq_diff.changed_fields

        final_cta_diff = next(d for d in audit.diffs if d.section_key == "final_cta")
        assert "background_image_dark" in final_cta_diff.changed_fields


def test_resolve_public_hero_fills_cover_fallbacks():
    hero_raw = {
        "title": "Hero Title",
        "cover_image": "https://res.cloudinary.com/zaven/canonical.webp",
    }
    resolved = storefront_service.resolve_public_hero(hero_raw)
    assert resolved["cover_image"] == "https://res.cloudinary.com/zaven/canonical.webp"
    assert resolved["cover_image_light"] == "https://res.cloudinary.com/zaven/canonical.webp"
    assert resolved["cover_image_dark"] == "https://res.cloudinary.com/zaven/canonical.webp"

    # Si se especifican portadas explícitas, se deben respetar
    hero_custom = {
        "title": "Hero Custom",
        "cover_image": "https://res.cloudinary.com/zaven/canonical.webp",
        "cover_image_light": "https://res.cloudinary.com/zaven/light.webp",
        "cover_image_dark": "https://res.cloudinary.com/zaven/dark.webp",
    }
    resolved_custom = storefront_service.resolve_public_hero(hero_custom)
    assert resolved_custom["cover_image_light"] == "https://res.cloudinary.com/zaven/light.webp"
    assert resolved_custom["cover_image_dark"] == "https://res.cloudinary.com/zaven/dark.webp"


@pytest.mark.asyncio
async def test_publish_storefront_global_includes_payload_diff_guard():
    """Garantiza que la publicación global sincroniza también filas donde draft_payload difiere de published_payload."""
    conn = AsyncMock()
    executed_queries: list[str] = []

    async def fake_fetch_all(_conn, sql, _params):
        executed_queries.append(sql)
        return []

    with patch("app.services.storefront_service.fetch_all", side_effect=fake_fetch_all):
        await storefront_service.publish_storefront(conn=conn, section_key=None, actor="google:admin@zaven.co")

    select_query = executed_queries[0]
    update_query = executed_queries[1]
    assert "draft_payload IS DISTINCT FROM published_payload" in select_query
    assert "draft_payload IS DISTINCT FROM published_payload" in update_query


@pytest.mark.asyncio
async def test_save_section_draft_seo_persists():
    conn = AsyncMock()
    rev_id = str(uuid.uuid4())
    conn_existing = {
        "revision_id": rev_id,
        "published_payload": {"title": "Antiguo Título", "description": "Antigua Descripción"},
    }
    now = datetime.now(timezone.utc)
    updated_row = {
        "section_key": "seo",
        "draft_payload": {"title": "Nuevo SEO", "description": "Nueva meta descripción"},
        "published_payload": conn_existing["published_payload"],
        "has_pending_draft": True,
        "revision_id": rev_id,
        "published_at": None,
        "published_by": None,
        "updated_at": now,
        "updated_by": "test-admin",
    }

    with patch("app.services.storefront_service.fetch_one", side_effect=[conn_existing, updated_row]):
        result = await storefront_service.save_section_draft(
            conn=conn,
            section_key="seo",
            draft_payload={"title": "  Nuevo SEO  ", "description": "  Nueva meta descripción  "},
            actor="test-admin",
            expected_revision_id=uuid.UUID(rev_id),
        )
        assert result.section_key == "seo"
        assert result.has_pending_draft is True
        assert result.draft_payload["title"] == "Nuevo SEO"


@pytest.mark.asyncio
async def test_get_public_storefront_content_seo_fallback_and_value():
    conn = AsyncMock()
    now = datetime.now(timezone.utc)

    # Caso 1: sin fila seo en BD -> fallback determinista
    with patch("app.services.storefront_service.fetch_all", return_value=[]):
        res_fallback = await storefront_service.get_public_storefront_content(conn)
        assert res_fallback["seo"] == storefront_service.DEFAULT_STOREFRONT_SEO

    # Caso 2: con fila seo en BD
    rows = [
        {"section_key": "seo", "content": {"title": "SEO Custom", "description": "Desc Custom"}, "updated_at": now},
    ]
    with patch("app.services.storefront_service.fetch_all", return_value=rows):
        res_custom = await storefront_service.get_public_storefront_content(conn)
        assert res_custom["seo"] == {"title": "SEO Custom", "description": "Desc Custom"}


@pytest.mark.asyncio
async def test_audit_storefront_preflight_validates_seo():
    conn = AsyncMock()
    rev = str(uuid.uuid4())
    mock_rows = [
        {
            "section_key": "seo",
            "draft_payload": {"title": "", "description": "Desc"},
            "published_payload": {"title": "SEO Original", "description": "Desc Original"},
            "has_pending_draft": True,
            "revision_id": rev,
        }
    ]

    with patch("app.services.storefront_service.fetch_all", return_value=mock_rows):
        audit_fail = await storefront_service.audit_storefront_preflight(conn, target_section_key="seo")
        assert audit_fail.can_publish is False
        assert audit_fail.total_requirements == 1
        assert audit_fail.checklist[0].rule_id == "CHK-SEO-10"
        assert audit_fail.checklist[0].passed is False

    mock_rows[0]["draft_payload"] = {"title": "SEO Válido", "description": "Descripción válida"}
    with patch("app.services.storefront_service.fetch_all", return_value=mock_rows):
        audit_ok = await storefront_service.audit_storefront_preflight(conn, target_section_key="seo")
        assert audit_ok.can_publish is True
        assert audit_ok.checklist[0].passed is True



