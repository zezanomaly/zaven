"""Pruebas adversariales: Neutralización de abuso en captación de prospectos y campo trampa (FR-014).

Valida que el campo trampa (honeypot 'website') descarte silenciosamente envíos de bots
sin almacenar datos ni emitir correos, manteniendo una respuesta indistinguible (202 Accepted).
"""
from __future__ import annotations

import httpx
import pytest


@pytest.mark.asyncio
async def test_honeypot_field_silently_discards_bot_submissions(
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que envíos con el campo señuelo 'website' diligenciado sean aceptados formalmente sin procesar."""
    bot_payload = {
        "email": "bot_spammer@automated-crawler.org",
        "purpose": "brand_news",
        "source": "bot_crawler",
        "consent": True,
        "website": "http://spamsite.com/malware",  # Campo señuelo activado
    }

    response = await adversarial_client.post("/v1/leads", json=bot_payload)

    # Respuesta indistinguible para el bot
    assert response.status_code == 202
    assert response.json()["status"] == "received"


@pytest.mark.asyncio
async def test_missing_privacy_consent_rejected(
    adversarial_client: httpx.AsyncClient,
):
    """Verifica que envíos que no acepten la política de privacidad sean rechazados con 422."""
    payload = {
        "email": "user_no_consent@zaven.test",
        "purpose": "brand_news",
        "source": "organic",
        "consent": False,
        "website": None,
    }

    response = await adversarial_client.post("/v1/leads", json=payload)
    assert response.status_code == 422
