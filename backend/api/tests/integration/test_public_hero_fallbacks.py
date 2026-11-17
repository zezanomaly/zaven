"""Pruebas de integración de fallbacks automáticos para los fondos de tema del HERO (US2).

Verifica:
- Inyección determinista de /images/hero/hero-bg-default-light.webp cuando no hay fondo claro configurado.
- Inyección determinista de /images/hero/hero-bg-default-dark.webp cuando no hay fondo oscuro configurado.
- Preservación de URLs personalizadas cuando están definidas en la base de datos.
- Extracción limpia de URL cuando se almacena un objeto estructurado MediaRef.
"""
from __future__ import annotations

import pytest

from app.services.storefront_service import (
    DEFAULT_HERO_BG_DARK,
    DEFAULT_HERO_BG_LIGHT,
    resolve_public_hero,
)


def test_resolve_public_hero_empty_fallbacks():
    """Verifica que un diccionario vacío o sin fondos recibe los activos WebP por defecto."""
    raw_hero = {
        "badge": "Badge",
        "title": "Title",
        "lead": "Lead",
        "cta_text": "CTA",
        "cta_destination": "#",
        "proof_strip_text": "Proof",
        "cover_image": {"public_url": "/cover.jpg", "alt_text": "Cover"},
        "background_image_light": None,
        "background_image_dark": None,
    }

    resolved = resolve_public_hero(raw_hero)
    assert resolved["background_image_light"] == DEFAULT_HERO_BG_LIGHT
    assert resolved["background_image_dark"] == DEFAULT_HERO_BG_DARK
    assert resolved["background_image_light"] == "/images/hero/hero-bg-default-light.webp"
    assert resolved["background_image_dark"] == "/images/hero/hero-bg-default-dark.webp"


def test_resolve_public_hero_custom_urls_preserved():
    """Verifica que URLs personalizadas explícitas no se sobreescriben."""
    raw_hero = {
        "badge": "Badge",
        "title": "Title",
        "background_image_light": "https://cdn.zaven.co/custom-light.webp",
        "background_image_dark": "https://cdn.zaven.co/custom-dark.webp",
    }

    resolved = resolve_public_hero(raw_hero)
    assert resolved["background_image_light"] == "https://cdn.zaven.co/custom-light.webp"
    assert resolved["background_image_dark"] == "https://cdn.zaven.co/custom-dark.webp"


def test_resolve_public_hero_structured_dict_unpacked():
    """Verifica que objetos MediaRef ({url: ...} o {public_url: ...}) se desenpaquetan como string URL."""
    raw_hero = {
        "badge": "Badge",
        "title": "Title",
        "background_image_light": {
            "media_asset_id": 401,
            "url": "https://cdn.zaven.co/media-401.webp",
            "alt_text": "Light Texture",
        },
        "background_image_dark": {
            "public_url": "https://cdn.zaven.co/media-402.webp",
            "alt_text": "Dark Texture",
        },
    }

    resolved = resolve_public_hero(raw_hero)
    assert resolved["background_image_light"] == "https://cdn.zaven.co/media-401.webp"
    assert resolved["background_image_dark"] == "https://cdn.zaven.co/media-402.webp"
