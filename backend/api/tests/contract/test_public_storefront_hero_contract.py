"""Pruebas de contrato OpenAPI para la entrega de fondos del HERO en el Storefront público (US2).

Verifica:
- Cabecera Cache-Control: public, max-age=60, s-maxage=300
- Concurrencia en la entrega de background_image_light y background_image_dark sin llamadas adicionales.
- Cumplimiento de esquema estricto (ambos fondos son strings no nulos).
"""
from __future__ import annotations

import httpx
import pytest

from app.config import Settings
from app.mailer import ConsoleMailer
from app.main import create_app
from app.schemas_public import PublicStorefrontContentOut

TEST_SETTINGS = Settings(
    env="test",
    database_url_web="postgresql://api_public:zaven_dev_public@localhost:5432/zaven",
    database_url_admin="postgresql://api_admin:zaven_dev_admin@localhost:5432/zaven",
    consent_policy_version="v1.0",
    frontend_base_url="http://localhost:4321",
    session_secret="test-secret-at-least-32-chars-long",
    mail_backend="console",
)


@pytest.mark.asyncio
async def test_public_storefront_hero_contract():
    """Valida el contrato HTTP y las cabeceras de caché de GET /v1/storefront."""
    application = create_app(TEST_SETTINGS, mailer=ConsoleMailer(TEST_SETTINGS))
    async with application.router.lifespan_context(application):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=application), base_url="http://test") as client:
            resp = await client.get("/v1/storefront")
            assert resp.status_code == 200

            # Validación de cabecera de caché OpenAPI
            cache_ctrl = resp.headers.get("Cache-Control", "")
            assert "public" in cache_ctrl
            assert "max-age=60" in cache_ctrl
            assert "s-maxage=300" in cache_ctrl

            data = resp.json()
            assert "hero" in data
            hero = data["hero"]

            # Campos obligatorios del contrato OpenAPI
            assert "background_image_light" in hero
            assert "background_image_dark" in hero
            assert isinstance(hero["background_image_light"], str)
            assert isinstance(hero["background_image_dark"], str)
            assert len(hero["background_image_light"]) > 0
            assert len(hero["background_image_dark"]) > 0

            # Validar con el modelo de salida
            validated = PublicStorefrontContentOut.model_validate(data)
            assert validated.hero["background_image_light"] is not None
            assert validated.hero["background_image_dark"] is not None


def test_resolve_public_hero_non_regression_defaults():
    """Valida no-regresión de resolve_public_hero preservando los fallbacks WebP institucionales (US5: T029)."""
    from app.services.storefront_service import (
        resolve_public_hero,
        DEFAULT_HERO_BG_LIGHT,
        DEFAULT_HERO_BG_DARK,
    )

    # Caso 1: Diccionario vacío sin claves de fondo
    empty_hero = {"title": "Test Hero"}
    resolved = resolve_public_hero(empty_hero)
    assert resolved["background_image_light"] == DEFAULT_HERO_BG_LIGHT
    assert resolved["background_image_dark"] == DEFAULT_HERO_BG_DARK

    # Caso 2: Claves explícitamente en None
    none_hero = {"background_image_light": None, "background_image_dark": None}
    resolved = resolve_public_hero(none_hero)
    assert resolved["background_image_light"] == DEFAULT_HERO_BG_LIGHT
    assert resolved["background_image_dark"] == DEFAULT_HERO_BG_DARK

    # Caso 3: Objeto MediaRef
    media_hero = {
        "background_image_light": {"url": "https://img.com/hero-l.webp"},
        "background_image_dark": {"public_url": "https://img.com/hero-d.webp"},
    }
    resolved = resolve_public_hero(media_hero)
    assert resolved["background_image_light"] == "https://img.com/hero-l.webp"
    assert resolved["background_image_dark"] == "https://img.com/hero-d.webp"

