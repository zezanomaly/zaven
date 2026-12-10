import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_public_storefront_contract_and_headers(client, seed):
    """GET /v1/storefront devuelve el contrato inmutable con las 9 secciones y cabeceras de caché."""
    r = await client.get("/v1/storefront")
    assert r.status_code == 200

    data = r.json()
    expected_sections = {
        "branding",
        "seo",
        "hero",
        "tagline",
        "benefits",
        "how_it_works",
        "drop_gallery",
        "social_proof",
        "faq",
        "final_cta",
    }
    assert expected_sections.issubset(set(data.keys()))

    # Verificación de cabeceras HTTP de caché y seguridad
    cache_control = r.headers.get("cache-control", "")
    assert "public" in cache_control
    assert "max-age=60" in cache_control
    assert "s-maxage=300" in cache_control
    assert r.headers.get("x-request-id")
    assert r.headers.get("x-content-type-options") == "nosniff"


async def test_public_storefront_sections_structure(client, seed):
    """Valida la estructura interna de los payloads publicados de cada sección."""
    r = await client.get("/v1/storefront")
    assert r.status_code == 200
    data = r.json()

    # 1. Branding
    branding = data["branding"]
    for logo_key in (
        "header_logo_dark",
        "header_logo_light",
        "floating_logo_dark",
        "floating_logo_light",
        "footer_logo_dark",
        "footer_logo_light",
    ):
        assert logo_key in branding
        assert "public_url" in branding[logo_key]
        assert "alt_text" in branding[logo_key]

    # 1b. SEO
    seo = data["seo"]
    assert "title" in seo
    assert "description" in seo

    # 2. Hero
    hero = data["hero"]
    assert "badge" in hero
    assert "title" in hero
    assert "lead" in hero
    assert "cta_text" in hero
    assert "cta_destination" in hero

    # 3. Tagline
    tagline = data["tagline"]
    assert "quote" in tagline
    assert isinstance(tagline.get("highlight_words"), list)

    # 4. Benefits
    benefits = data["benefits"]
    assert "cards" in benefits
    assert 1 <= len(benefits["cards"]) <= 4
    for card in benefits["cards"]:
        assert "title" in card
        assert "description" in card
        assert "icon_name" in card

    # 5. How It Works
    how_it_works = data["how_it_works"]
    assert "steps" in how_it_works
    assert len(how_it_works["steps"]) == 3
    assert [s["step_number"] for s in how_it_works["steps"]] == ["01", "02", "03"]

    # 6. Drop Gallery
    drop_gallery = data["drop_gallery"]
    assert "eyebrow" in drop_gallery
    assert "title" in drop_gallery
    assert "mouse_hint" in drop_gallery
    assert "touch_hint" in drop_gallery
    assert "tag_text" in drop_gallery

    # 7. Social Proof
    social_proof = data["social_proof"]
    assert "stats" in social_proof
    assert "testimonials" in social_proof
    assert 1 <= len(social_proof["stats"]) <= 4

    # 8. FAQ
    faq = data["faq"]
    assert "items" in faq
    assert isinstance(faq["items"], list)
    for item in faq["items"]:
        assert "question" in item
        assert "answer" in item
        assert "is_published" in item

    # 9. Final CTA
    final_cta = data["final_cta"]
    assert "eyebrow" in final_cta
    assert "title" in final_cta
    assert "cta_text" in final_cta
    assert "cta_destination" in final_cta
    assert isinstance(final_cta.get("guarantee_badges"), list)


async def test_public_storefront_reflects_published_changes_only(client, admin, seed):
    """Verifica que borradores no publicados no se filtran al endpoint público y la publicación sí."""
    # Obtener estado inicial de hero
    init_res = await admin.get("/storefront/sections/hero")
    assert init_res.status_code == 200
    hero_init = init_res.json()
    rev = hero_init["revision_id"]

    # Guardar borrador nuevo
    draft_payload = dict(hero_init["published_payload"])
    draft_payload["title"] = "Título Borrador No Publicado"
    put_res = await admin.put(
        "/storefront/sections/hero/draft",
        json={"expected_revision_id": rev, "draft_payload": draft_payload},
    )
    assert put_res.status_code == 200
    new_rev = put_res.json()["revision_id"]

    # Endpoint público NO debe ver el borrador
    pub_res = await client.get("/v1/storefront")
    assert pub_res.status_code == 200
    assert pub_res.json()["hero"]["title"] != "Título Borrador No Publicado"

    # Publicar el borrador
    publish_res = await admin.post(
        "/storefront/sections/hero/publish",
        json={"expected_revision_id": new_rev},
    )
    assert publish_res.status_code == 200

    # Endpoint público ahora SÍ debe reflejar el cambio publicado
    pub_res_after = await client.get("/v1/storefront")
    assert pub_res_after.status_code == 200
    assert pub_res_after.json()["hero"]["title"] == "Título Borrador No Publicado"
