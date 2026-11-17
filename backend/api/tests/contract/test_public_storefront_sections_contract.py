"""Pruebas de contrato OpenAPI para la entrega de fondos temáticos en los 6 módulos del Storefront público (US2).

Valida:
- GET /v1/storefront bajo rol zaven_web.
- Presencia concurrente de background_image_light y background_image_dark en:
  'tagline', 'benefits', 'how_it_works', 'social_proof', 'faq', 'final_cta'.
- Cache-Control apropiado para distribución perimetral y CDN.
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

TARGET_SECTIONS = [
    "tagline",
    "benefits",
    "how_it_works",
    "social_proof",
    "faq",
    "final_cta",
]


@pytest.mark.asyncio
async def test_public_storefront_sections_contract_theme_backgrounds():
    """Valida que GET /v1/storefront expone concurrentemente background_image_light y background_image_dark en los 6 módulos."""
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

            for sec_key in TARGET_SECTIONS:
                assert sec_key in data, f"Sección {sec_key} debe estar presente en /v1/storefront"
                section_data = data[sec_key]
                assert isinstance(section_data, dict), f"Sección {sec_key} debe ser un diccionario"
                assert "background_image_light" in section_data, (
                    f"background_image_light debe existir en la sección {sec_key}"
                )
                assert "background_image_dark" in section_data, (
                    f"background_image_dark debe existir en la sección {sec_key}"
                )

            # Validación de modelo Pydantic público
            validated = PublicStorefrontContentOut.model_validate(data)
            assert validated is not None
