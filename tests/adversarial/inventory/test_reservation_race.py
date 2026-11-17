"""Pruebas adversariales: Condiciones de carrera en reservas y expiración de stock (FR-010).

Valida que la transición entre estados de reserva (activa, confirmada, expirada)
sea determinista y que la concurrencia entre confirmación y expiración no duplique
ni pierda unidades de inventario.
"""
from __future__ import annotations

import asyncio
import pytest

from tests.adversarial.adversarial_fixtures import run_concurrently


class ReservationManager:
    def __init__(self, stock: int):
        self.available_stock = stock
        self.reserved_stock = 0
        self.confirmed_stock = 0
        self._lock = asyncio.Lock()

    async def reserve(self) -> bool:
        async with self._lock:
            if self.available_stock >= 1:
                self.available_stock -= 1
                self.reserved_stock += 1
                return True
            return False

    async def confirm_or_expire(self, action: str) -> str:
        """Intento en carrera de confirmar o expirar una reserva."""
        async with self._lock:
            if self.reserved_stock >= 1:
                self.reserved_stock -= 1
                if action == "confirm":
                    self.confirmed_stock += 1
                    return "confirmed"
                else:
                    self.available_stock += 1
                    return "expired"
            return "noop"


@pytest.mark.asyncio
async def test_race_between_confirmation_and_expiration():
    """Valida que una reserva solo pueda terminar en 'confirmed' o 'expired', nunca ambas."""
    manager = ReservationManager(stock=1)

    # 1. Reservar la única unidad
    reserved = await manager.reserve()
    assert reserved is True
    assert manager.reserved_stock == 1
    assert manager.available_stock == 0

    # 2. Carrera concurrente: cliente confirma vs worker de expiración cancela
    results = await asyncio.gather(
        manager.confirm_or_expire("confirm"),
        manager.confirm_or_expire("expire"),
    )

    # Solo una acción debió ser efectiva
    assert "noop" in results
    assert ("confirmed" in results) or ("expired" in results)

    # Invariante de conservación: stock total siempre es 1
    total = manager.available_stock + manager.reserved_stock + manager.confirmed_stock
    assert total == 1
