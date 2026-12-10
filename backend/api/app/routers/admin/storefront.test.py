import pytest
import uuid

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_get_storefront_settings(admin):
    """GET /admin/v1/storefront devuelve todas las 10 secciones configuradas."""
    r = await admin.get("/storefront")
    assert r.status_code == 200
    data = r.json()
    assert "sections" in data
    assert "has_any_pending_draft" in data
    assert "branding" in data["sections"]
    assert "seo" in data["sections"]
    assert "hero" in data["sections"]


async def test_get_branding_section(admin):
    """GET /admin/v1/storefront/sections/branding devuelve la sección de identidad de marca."""
    r = await admin.get("/storefront/sections/branding")
    assert r.status_code == 200
    sec = r.json()
    assert sec["section_key"] == "branding"
    assert "header_logo_dark" in sec["published_payload"]
    assert "header_logo_light" in sec["published_payload"]
    assert "floating_logo_dark" in sec["published_payload"]
    assert "floating_logo_light" in sec["published_payload"]
    assert "footer_logo_dark" in sec["published_payload"]
    assert "footer_logo_light" in sec["published_payload"]


async def test_put_branding_draft_success(admin):
    """PUT /admin/v1/storefront/sections/branding/draft actualiza el borrador."""
    initial = (await admin.get("/storefront/sections/branding")).json()
    new_draft = {
        "header_logo_dark": {"public_url": "/assets/custom-dark.svg", "alt_text": "Logo Dark Custom"},
        "header_logo_light": {"public_url": "/assets/custom-light.svg", "alt_text": "Logo Light Custom"},
        "floating_logo_dark": {"public_url": "/assets/custom-float-dark.svg", "alt_text": "Float Dark"},
        "floating_logo_light": {"public_url": "/assets/custom-float-light.svg", "alt_text": "Float Light"},
        "footer_logo_dark": {"public_url": "/assets/custom-footer-dark.svg", "alt_text": "Footer Dark"},
        "footer_logo_light": {"public_url": "/assets/custom-footer-light.svg", "alt_text": "Footer Light"}
    }
    r = await admin.put(
        "/storefront/sections/branding/draft",
        json={
            "expected_revision_id": initial["revision_id"],
            "draft_payload": new_draft
        }
    )
    assert r.status_code == 200
    res = r.json()
    assert res["has_pending_draft"] is True
    assert res["draft_payload"]["header_logo_dark"]["public_url"] == "/assets/custom-dark.svg"
    # La versión publicada debe seguir intacta
    assert res["published_payload"]["header_logo_dark"]["public_url"] != "/assets/custom-dark.svg"


async def test_put_branding_draft_validation_error(admin):
    """PUT con campo desconocido o faltante falla con HTTP 422."""
    bad_payload = {
        "expected_revision_id": None,
        "draft_payload": {
            "header_logo_dark": {"public_url": "/assets/dark.svg"}, # falta alt_text
            "unknown_extra_field": "invalido"
        }
    }
    r = await admin.put("/storefront/sections/branding/draft", json=bad_payload)
    assert r.status_code == 422


async def test_put_branding_concurrency_conflict(admin):
    """PUT con revision_id obsoleto debe fallar con HTTP 409."""
    fake_rev = str(uuid.uuid4())
    payload = {
        "expected_revision_id": fake_rev,
        "draft_payload": {
            "header_logo_dark": {"public_url": "/assets/logo.svg", "alt_text": "Logo"},
            "header_logo_light": {"public_url": "/assets/logo.svg", "alt_text": "Logo"},
            "floating_logo_dark": {"public_url": "/assets/logo.svg", "alt_text": "Logo"},
            "floating_logo_light": {"public_url": "/assets/logo.svg", "alt_text": "Logo"},
            "footer_logo_dark": {"public_url": "/assets/logo.svg", "alt_text": "Logo"},
            "footer_logo_light": {"public_url": "/assets/logo.svg", "alt_text": "Logo"}
        }
    }
    r = await admin.put("/storefront/sections/branding/draft", json=payload)
    assert r.status_code == 409


async def test_hero_draft_and_publish_flow(admin):
    """Prueba completa del ciclo Borrador -> Publicar en la sección Hero."""
    initial = (await admin.get("/storefront/sections/hero")).json()
    rev = initial["revision_id"]

    # 1. Modificar en borrador
    updated_draft = {
        "badge": "Drop Especial · 2026",
        "title": "Nuevo Título Hero Dinámico",
        "lead": "Texto de prueba para la bajada editorial de autor.",
        "cta_text": "COMPRAR AHORA",
        "cta_destination": "#catalogo",
        "proof_strip_text": "50 unidades limitadas",
        "cover_image": {
            "public_url": "/assets/hero-test.jpg",
            "alt_text": "Portada de prueba",
            "aspect_ratio": "4/5"
        }
    }
    r_draft = await admin.put(
        "/storefront/sections/hero/draft",
        json={"expected_revision_id": rev, "draft_payload": updated_draft}
    )
    assert r_draft.status_code == 200
    sec_draft = r_draft.json()
    assert sec_draft["has_pending_draft"] is True
    assert sec_draft["draft_payload"]["title"] == "Nuevo Título Hero Dinámico"
    assert sec_draft["published_payload"]["title"] != "Nuevo Título Hero Dinámico"

    # 2. Publicar cambios
    r_pub = await admin.post("/storefront/publish", json={"section_key": "hero"})
    assert r_pub.status_code == 200
    hero_pub = r_pub.json()["sections"]["hero"]
    assert hero_pub["has_pending_draft"] is False
    assert hero_pub["published_payload"]["title"] == "Nuevo Título Hero Dinámico"


async def test_tagline_discard_draft_flow(admin):
    """Prueba del descarte de borrador en Tagline."""
    initial = (await admin.get("/storefront/sections/tagline")).json()
    original_quote = initial["published_payload"]["quote"]

    # 1. Modificar borrador
    await admin.put(
        "/storefront/sections/tagline/draft",
        json={
            "draft_payload": {
                "label": "Manifiesto Descartable",
                "quote": "Esta frase será descartada."
            }
        }
    )

    # 2. Descartar borrador
    r_disc = await admin.post("/storefront/draft/discard", json={"section_key": "tagline"})
    assert r_disc.status_code == 200
    tagline_disc = r_disc.json()["sections"]["tagline"]
    assert tagline_disc["has_pending_draft"] is False
    assert tagline_disc["draft_payload"]["quote"] == original_quote


async def test_benefits_cardinality_validation(admin):
    """Beneficios debe rechazar 5 tarjetas (> 4) con HTTP 422."""
    items_5 = [
        {"id": f"b-{i}", "title": f"B {i}", "description": f"Desc {i}"}
        for i in range(1, 6)
    ]
    r = await admin.put(
        "/storefront/sections/benefits/draft",
        json={
            "draft_payload": {
                "title": "Beneficios Excedidos",
                "items": items_5
            }
        }
    )
    assert r.status_code == 422


async def test_how_it_works_cardinality_validation(admin):
    """Cómo Funciona debe rechazar un número distinto de 3 pasos con HTTP 422."""
    steps_2 = [
        {"number": "01", "title": "Paso 1", "description": "Desc 1"},
        {"number": "02", "title": "Paso 2", "description": "Desc 2"},
    ]
    r = await admin.put(
        "/storefront/sections/how_it_works/draft",
        json={
            "draft_payload": {
                "title": "Pasos Incompletos",
                "steps": steps_2
            }
        }
    )
    assert r.status_code == 422


async def test_faq_and_social_proof_mutation(admin):
    """US4: Colecciones dinámicas de FAQ y Social Proof aceptan mutaciones y reordenamientos."""
    # 1. Mutar FAQ
    faq_draft = {
        "title": "Preguntas Frecuentes ZAVEN",
        "items": [
            {"id": "faq-1", "position": 1, "question": "¿Pregunta 1?", "answer": "Respuesta 1 detallada."},
            {"id": "faq-2", "position": 2, "question": "¿Pregunta 2?", "answer": "Respuesta 2 detallada."}
        ]
    }
    r_faq = await admin.put("/storefront/sections/faq/draft", json={"draft_payload": faq_draft})
    assert r_faq.status_code == 200
    assert r_faq.json()["draft_payload"]["items"][0]["question"] == "¿Pregunta 1?"

    # 2. Mutar Social Proof
    sp_draft = {
        "title": "Comunidad ZAVEN",
        "stats": [{"value": "100%", "label": "Algodón peinado 240g"}],
        "testimonials": [
            {"id": "t-1", "position": 1, "quote": "Excelente corte.", "author": "Carlos R.", "city": "Medellín"}
        ]
    }
    r_sp = await admin.put("/storefront/sections/social_proof/draft", json={"draft_payload": sp_draft})
    assert r_sp.status_code == 200
    assert len(r_sp.json()["draft_payload"]["testimonials"]) == 1


async def test_drop_gallery_editorial_persistence(admin):
    """US5: Drop Gallery actualiza textos editoriales sin acoplar el canvas 3D."""
    gallery_draft = {
        "eyebrow": "Curaduría Textil",
        "title": "PASILLO DE AUTOR · EDICIÓN LIMITADA",
        "mouse_hint": "Arrastra para orbitar las piezas",
        "touch_hint": "Desliza para explorar la silueta",
        "tag_action_text": "Ver"
    }
    r = await admin.put("/storefront/sections/drop_gallery/draft", json={"draft_payload": gallery_draft})
    assert r.status_code == 200
    res = r.json()
    assert res["draft_payload"]["eyebrow"] == "Curaduría Textil"
    assert res["draft_payload"]["title"] == "PASILLO DE AUTOR · EDICIÓN LIMITADA"


async def test_publish_preflight_audit_evaluates_requirements(admin):
    """GET /admin/v1/storefront/publish/preflight evalúa los 10 requisitos de publicación y calcula diffs."""
    r = await admin.get("/storefront/publish/preflight")
    assert r.status_code == 200
    data = r.json()
    assert "can_publish" in data
    assert data["total_requirements"] == 10
    assert len(data["checklist"]) == 10
    assert len(data["diffs"]) == 10
    rule_ids = {c["rule_id"] for c in data["checklist"]}
    expected_rules = {
        "CHK-BRAND-01",
        "CHK-HERO-02",
        "CHK-TAG-03",
        "CHK-BEN-04",
        "CHK-HOW-05",
        "CHK-DROP-06",
        "CHK-SOC-07",
        "CHK-FAQ-08",
        "CHK-CTA-09",
        "CHK-SEO-10",
    }
    assert expected_rules == rule_ids


async def test_seo_draft_and_publish_flow(admin):
    """Ciclo Borrador -> Preflight -> Publicar para la sección SEO del Storefront."""
    initial = (await admin.get("/storefront/sections/seo")).json()
    rev = initial["revision_id"]

    # 1. Guardar borrador SEO válido
    r_draft = await admin.put(
        "/storefront/sections/seo/draft",
        json={
            "expected_revision_id": rev,
            "draft_payload": {
                "title": "ZAVEN · Edición Limitada Colombia",
                "description": "Camisetas de autor en algodón peinado 240g con ilustraciones exclusivas.",
            },
        },
    )
    assert r_draft.status_code == 200
    assert r_draft.json()["has_pending_draft"] is True

    # 2. Verificar preflight específico de SEO
    r_pre = await admin.get("/storefront/publish/preflight?section_key=seo")
    assert r_pre.status_code == 200
    pre = r_pre.json()
    assert pre["can_publish"] is True
    assert pre["checklist"][0]["rule_id"] == "CHK-SEO-10"

    # 3. Publicar SEO
    r_pub = await admin.post("/storefront/publish", json={"section_key": "seo"})
    assert r_pub.status_code == 200
    seo_pub = r_pub.json()["sections"]["seo"]
    assert seo_pub["has_pending_draft"] is False
    assert seo_pub["published_payload"]["title"] == "ZAVEN · Edición Limitada Colombia"


async def test_publish_preflight_audit_single_section(admin):
    """GET /admin/v1/storefront/publish/preflight?section_key=hero audita una sección específica."""
    r = await admin.get("/storefront/publish/preflight?section_key=hero")
    assert r.status_code == 200
    data = r.json()
    assert data["total_requirements"] == 1
    assert len(data["checklist"]) == 1
    assert data["checklist"][0]["section_key"] == "hero"
    assert data["checklist"][0]["rule_id"] == "CHK-HERO-02"




