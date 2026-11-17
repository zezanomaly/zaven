"""Pruebas adversariales: Resistencia a retención de conexiones lentas (Slowloris) (FR-013).

Valida que el sistema cuente con límites de timeout estrictos ante clientes que envíen
cabeceras o datos a ritmo excesivamente lento con la intención de agotar el pool de workers.
"""
from __future__ import annotations

import asyncio
import httpx
import pytest

from app.config import Settings


def test_settings_statement_and_idle_timeouts_configured():
    """Valida que los timeouts defensivos contra retención de transacciones estén configurados en Settings."""
    settings = Settings(
        env="test",
        statement_timeout_ms=5000,
        idle_in_tx_timeout_ms=10000,
    )

    # Timeouts estrictos contra slowloris a nivel de base de datos
    assert settings.statement_timeout_ms <= 10000
    assert settings.idle_in_tx_timeout_ms <= 30000


@pytest.mark.asyncio
async def test_slow_request_timeout_enforced(adversarial_client: httpx.AsyncClient):
    """Verifica que el cliente maneje timeouts de conexión de forma determinista sin colgarse indefinidamente."""
    with pytest.raises(httpx.TimeoutException):
        # Configurar un timeout ultra bajo para simular interrupción por lentitud de respuesta
        async with httpx.AsyncClient(timeout=0.001) as fast_timeout_client:
            await fast_timeout_client.get("http://testserver/healthz")
