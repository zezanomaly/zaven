"""Pruebas unitarias de esquemas Pydantic v2 para la gestión de imágenes de fondo por tema.

Conforme a la Constitución ZAVEN (Principios I, II, IV y V).
"""
import pytest
from pydantic import ValidationError
from hypothesis import given, strategies as st

from app.schemas_admin import (
    MediaRef,
    TaglineSettingsIn,
    BenefitsSettingsIn,
    BenefitItemIn,
    HowItWorksSettingsIn,
    HowItWorksStepIn,
    SocialProofSettingsIn,
    StatItemIn,
    TestimonialItemIn,
    FaqSettingsIn,
    FaqItemIn,
    FinalCtaSettingsIn,
    LeadFormIn,
    HeroSettingsIn,
    DropGallerySettingsIn,
    StorefrontSeoSettingsIn,
)


def test_media_ref_validation():
    # URL string directa
    m1 = MediaRef.model_validate("https://res.cloudinary.com/zaven/light.webp")
    assert m1.url == "https://res.cloudinary.com/zaven/light.webp"
    assert m1.public_url == "https://res.cloudinary.com/zaven/light.webp"
    assert m1.is_decorative is True

    # Dict con metadata
    m2 = MediaRef.model_validate({
        "url": "https://res.cloudinary.com/zaven/dark.webp",
        "alt_text": "Fondo abstracto",
        "is_decorative": False,
    })
    assert m2.url == "https://res.cloudinary.com/zaven/dark.webp"
    assert m2.alt_text == "Fondo abstracto"
    assert m2.is_decorative is False

    # URL vacía falla
    with pytest.raises(ValidationError):
        MediaRef.model_validate("")

    # Falta de URL falla
    with pytest.raises(ValidationError):
        MediaRef.model_validate({"alt_text": "Sin URL"})


def test_media_ref_anti_ssrf():
    # Rechazar IPs privadas de metadata cloud y loopback
    private_urls = [
        "http://169.254.169.254/latest/meta-data/",
        "http://127.0.0.1:8000/secret",
        "http://localhost/admin",
        "http://10.0.0.1/internal",
        "http://192.168.1.1/router",
        "http://172.16.0.1/private",
    ]
    for url in private_urls:
        with pytest.raises(ValidationError, match="SSRF|privada|loopback|no permitida"):
            MediaRef.model_validate(url)

    # Permitir URLs legítimas del servicio local de medios de ZAVEN
    local_media = MediaRef.model_validate("http://localhost:8000/media/zaven/some_hash.webp")
    assert local_media.url == "http://localhost:8000/media/zaven/some_hash.webp"



def test_tagline_settings_with_backgrounds():
    data = {
        "label": "Manifiesto",
        "quote": "ZAVEN redefine la sastrería urbana.",
        "background_image_light": "https://res.cloudinary.com/zaven/tagline_light.webp",
        "background_image_dark": "https://res.cloudinary.com/zaven/tagline_dark.webp",
    }
    settings = TaglineSettingsIn.model_validate(data)
    assert settings.background_image_light is not None
    assert settings.background_image_light.url == "https://res.cloudinary.com/zaven/tagline_light.webp"
    assert settings.background_image_dark is not None
    assert settings.background_image_dark.url == "https://res.cloudinary.com/zaven/tagline_dark.webp"


def test_benefits_settings_with_backgrounds():
    data = {
        "title": "Beneficios ZAVEN",
        "items": [
            BenefitItemIn(id="b1", title="Termorregulación", description="Fibras técnicas.")
        ],
        "background_image_light": "https://res.cloudinary.com/zaven/benefits_light.webp",
        "background_image_dark": "   ",  # whitespace -> None
    }
    settings = BenefitsSettingsIn.model_validate(data)
    assert settings.background_image_light is not None
    assert settings.background_image_dark is None


def test_how_it_works_settings_with_backgrounds():
    data = {
        "title": "Cómo Funciona",
        "steps": [
            HowItWorksStepIn(number="01", title="Selecciona", description="Elige tu prenda."),
            HowItWorksStepIn(number="02", title="Personaliza", description="Ajusta tu talla."),
            HowItWorksStepIn(number="03", title="Recibe", description="Entrega rápida."),
        ],
        "background_image_light": None,
        "background_image_dark": {
            "url": "https://res.cloudinary.com/zaven/how_dark.webp",
            "alt_text": "Pasos",
        },
    }
    settings = HowItWorksSettingsIn.model_validate(data)
    assert settings.background_image_light is None
    assert settings.background_image_dark is not None
    assert settings.background_image_dark.url == "https://res.cloudinary.com/zaven/how_dark.webp"


TestimonialItemIn.__test__ = False


def test_social_proof_settings_with_backgrounds():
    data = {
        "title": "Prueba Social",
        "stats": [StatItemIn(value="99%", label="Satisfacción")],
        "testimonials": [TestimonialItemIn(id="t1", position=1, quote="Excelente", author="Carlos M.")],
        "background_image_light": "https://res.cloudinary.com/zaven/soc_light.webp",
        "background_image_dark": "https://res.cloudinary.com/zaven/soc_dark.webp",
    }
    settings = SocialProofSettingsIn.model_validate(data)
    assert settings.background_image_light.url == "https://res.cloudinary.com/zaven/soc_light.webp"
    assert settings.background_image_dark.url == "https://res.cloudinary.com/zaven/soc_dark.webp"


def test_faq_settings_with_backgrounds():
    data = {
        "title": "Preguntas Frecuentes",
        "items": [
            FaqItemIn(id="f1", position=1, question="¿Tiempos de envío?", answer="2 a 3 días hábiles.")
        ],
        "background_image_light": "",  # Cadena vacía -> None
        "background_image_dark": None,
    }
    settings = FaqSettingsIn.model_validate(data)
    assert settings.background_image_light is None
    assert settings.background_image_dark is None


def test_final_cta_settings_with_backgrounds():
    data = {
        "title": "Únete a la Vanguardia",
        "description": "Acceso anticipado exclusivo.",
        "cta_text": "Comprar Ahora",
        "cta_destination": "#drop",
        "lead_form": LeadFormIn(title="Newsletter", description="Recibe novedades"),
        "background_image_light": "https://res.cloudinary.com/zaven/cta_light.webp",
        "background_image_dark": "https://res.cloudinary.com/zaven/cta_dark.webp",
    }
    settings = FinalCtaSettingsIn.model_validate(data)
    assert settings.background_image_light.url == "https://res.cloudinary.com/zaven/cta_light.webp"
    assert settings.background_image_dark.url == "https://res.cloudinary.com/zaven/cta_dark.webp"


def test_schemas_extra_forbidden():
    # Verificar que extra="forbid" rechaza campos no autorizados
    with pytest.raises(ValidationError):
        TaglineSettingsIn.model_validate({
            "label": "Manifiesto",
            "quote": "ZAVEN",
            "injected_unknown_field": "exploit",
        })


@given(st.text(min_size=1, max_size=200).filter(lambda s: not s.startswith("http") and not s.startswith("/")))
def test_hypothesis_invalid_urls_rejected(invalid_url):
    # Cualquier texto que no sea URL ni path relativo debe ser rechazado
    with pytest.raises(ValidationError):
        MediaRef.model_validate(invalid_url)


def test_hero_settings_with_theme_covers():
    data = {
        "badge": "Inaugural",
        "title": "Viste autor",
        "lead": "Bajada editorial completa de alta costura.",
        "cta_text": "Explorar",
        "cta_destination": "#drop",
        "proof_strip_text": "100 piezas",
        "cover_image": "https://res.cloudinary.com/zaven/cover_canonical.webp",
        "cover_image_light": "https://res.cloudinary.com/zaven/cover_light.webp",
        "cover_image_dark": "https://res.cloudinary.com/zaven/cover_dark.webp",
        "background_image_light": "https://res.cloudinary.com/zaven/bg_light.webp",
        "background_image_dark": "https://res.cloudinary.com/zaven/bg_dark.webp",
    }
    settings = HeroSettingsIn.model_validate(data)
    assert settings.cover_image.url == "https://res.cloudinary.com/zaven/cover_canonical.webp"
    assert settings.cover_image_light.url == "https://res.cloudinary.com/zaven/cover_light.webp"
    assert settings.cover_image_dark.url == "https://res.cloudinary.com/zaven/cover_dark.webp"


def test_hero_settings_backward_compatibility():
    # Valida que un payload existente con solo cover_image siga siendo 100% válido
    data = {
        "badge": "Inaugural",
        "title": "Viste autor",
        "lead": "Bajada editorial completa de alta costura.",
        "cta_text": "Explorar",
        "cta_destination": "#drop",
        "proof_strip_text": "100 piezas",
        "cover_image": "https://res.cloudinary.com/zaven/cover_canonical.webp",
    }
    settings = HeroSettingsIn.model_validate(data)
    assert settings.cover_image.url == "https://res.cloudinary.com/zaven/cover_canonical.webp"
    assert settings.cover_image_light is None
    assert settings.cover_image_dark is None


def test_drop_gallery_settings_end_wall_text_and_image():
    # Retrocompatibilidad sin campos end_wall_*
    legacy = DropGallerySettingsIn.model_validate({
        "eyebrow": "DROP 01",
        "title": "Pasillo de Autor",
        "mouse_hint": "Desplázate",
        "touch_hint": "Desliza",
        "tag_action_text": "Ver",
    })
    assert legacy.end_wall_mode is None
    assert legacy.end_wall_title is None
    assert legacy.end_wall_subtitle is None
    assert legacy.end_wall_image is None

    # Modo texto personalizado + whitespace en imagen -> None
    text_mode = DropGallerySettingsIn.model_validate({
        "title": "FOUR IDEAS",
        "mouse_hint": "Rueda",
        "touch_hint": "Desliza",
        "end_wall_mode": "text",
        "end_wall_title": "ZEZ ANOMALY",
        "end_wall_subtitle": "FIN DEL PASILLO · COLECCIONES",
        "end_wall_image": "   ",
    })
    assert text_mode.end_wall_mode == "text"
    assert text_mode.end_wall_title == "ZEZ ANOMALY"
    assert text_mode.end_wall_subtitle == "FIN DEL PASILLO · COLECCIONES"
    assert text_mode.end_wall_image is None

    # Modo imagen personalizada con MediaRef
    img_mode = DropGallerySettingsIn.model_validate({
        "title": "FOUR IDEAS",
        "mouse_hint": "Rueda",
        "touch_hint": "Desliza",
        "end_wall_mode": "image",
        "end_wall_image": "https://api.zez-anomaly.com/media/zaven/mural.png",
    })
    assert img_mode.end_wall_mode == "image"
    assert img_mode.end_wall_image is not None
    assert img_mode.end_wall_image.url == "https://api.zez-anomaly.com/media/zaven/mural.png"

    # Modo inválido y SSRF rechazados
    with pytest.raises(ValidationError):
        DropGallerySettingsIn.model_validate({
            "title": "FOUR IDEAS",
            "mouse_hint": "Rueda",
            "touch_hint": "Desliza",
            "end_wall_mode": "video",
        })

    with pytest.raises(ValidationError):
        DropGallerySettingsIn.model_validate({
            "title": "FOUR IDEAS",
            "mouse_hint": "Rueda",
            "touch_hint": "Desliza",
            "end_wall_mode": "image",
            "end_wall_image": "http://169.254.169.254/latest/meta-data/",
        })


def test_final_cta_lead_form_optional_button_text():
    legacy = FinalCtaSettingsIn.model_validate({
        "title": "No sigas el patrón",
        "description": "Explora el universo ZEZ.",
        "cta_text": "DESCUBRIR",
        "lead_form": {"title": "Acceso VIP", "description": "Novedades exclusivas"},
    })
    assert legacy.lead_form.button_text is None

    custom = FinalCtaSettingsIn.model_validate({
        "title": "No sigas el patrón",
        "description": "Explora el universo ZEZ.",
        "cta_text": "DESCUBRIR",
        "lead_form": {
            "title": "Acceso VIP",
            "description": "Novedades exclusivas",
            "button_text": "QUIERO ACCESO",
        },
    })
    assert custom.lead_form.button_text == "QUIERO ACCESO"


def test_storefront_seo_settings_validation():
    valid = StorefrontSeoSettingsIn.model_validate({
        "title": "  ZEZ ANOMALY · Arte Textil en Colombia  ",
        "description": "  Camisetas de autor en algodón 240g confeccionadas en Colombia.  ",
    })
    assert valid.title == "ZEZ ANOMALY · Arte Textil en Colombia"
    assert valid.description == "Camisetas de autor en algodón 240g confeccionadas en Colombia."

    # Vacío o excediendo límites
    for bad in (
        {"title": "", "description": "Descripción válida"},
        {"title": "Título válido", "description": ""},
        {"title": "a" * 101, "description": "Descripción válida"},
        {"title": "Título válido", "description": "b" * 221},
        {"title": "Línea 1\nLínea 2", "description": "Descripción válida"},
        {"title": "Título válido", "description": "Desc\r\ncon salto"},
        {"title": "Título", "description": "Desc", "extra": "prohibido"},
    ):
        with pytest.raises(ValidationError):
            StorefrontSeoSettingsIn.model_validate(bad)


