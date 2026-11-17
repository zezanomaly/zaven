"""Pruebas adversariales: Preservación matemática del Costo Promedio Ponderado (WAC) (FR-011 / CHK013).

Valida que las entradas al libro mayor de existencias calculen con precisión matemática
el costo promedio ponderado sin sufrir distorsiones por manipulación concurrente o salidas de inventario.
"""
from __future__ import annotations

import asyncio
from decimal import Decimal, ROUND_HALF_UP
import pytest


class InventoryCostLedger:
    """Simulador de libro mayor con cálculo inmutable de costo promedio ponderado (WAC)."""

    def __init__(self) -> None:
        self.on_hand: int = 0
        self.wac_cop: Decimal = Decimal("0.00")
        self._lock = asyncio.Lock()

    async def add_stock(self, quantity: int, unit_cost: Decimal) -> None:
        """Entrada de inventario que recalcula el costo promedio ponderado."""
        async with self._lock:
            if quantity <= 0:
                raise ValueError("La cantidad de entrada debe ser positiva.")
            total_current_val = Decimal(self.on_hand) * self.wac_cop
            new_incoming_val = Decimal(quantity) * unit_cost
            new_total_qty = self.on_hand + quantity

            self.wac_cop = (total_current_val + new_incoming_val) / Decimal(new_total_qty)
            self.on_hand = new_total_qty

    async def remove_stock(self, quantity: int) -> None:
        """Salida/venta de inventario: disminuye existencia pero NO altera el WAC."""
        async with self._lock:
            if quantity <= 0 or quantity > self.on_hand:
                raise ValueError("Cantidad de salida inválida.")
            self.on_hand -= quantity
            # El WAC permanece inalterado ante ventas o mermas


@pytest.mark.asyncio
async def test_wac_calculation_exactness():
    """Valida que entradas consecutivas calculen el WAC exacto."""
    ledger = InventoryCostLedger()

    # 1. Entrada de 10 unidades a $50,000 COP c/u
    await ledger.add_stock(10, Decimal("50000.00"))
    assert ledger.on_hand == 10
    assert ledger.wac_cop == Decimal("50000.00")

    # 2. Entrada de 10 unidades a $70,000 COP c/u
    # Total: (10 * 50k + 10 * 70k) / 20 = $60,000 COP
    await ledger.add_stock(10, Decimal("70000.00"))
    assert ledger.on_hand == 20
    assert ledger.wac_cop == Decimal("60000.00")

    # 3. Venta de 5 unidades: el WAC no debe cambiar
    await ledger.remove_stock(5)
    assert ledger.on_hand == 15
    assert ledger.wac_cop == Decimal("60000.00")


@pytest.mark.asyncio
async def test_concurrent_entries_preserve_total_inventory_value():
    """Valida que bajo entradas concurrentes, el valor total del inventario permanezca matemáticamente exacto."""
    ledger = InventoryCostLedger()
    await ledger.add_stock(100, Decimal("10000.00"))

    async def _incoming_batch(batch_id: int):
        await ledger.add_stock(10, Decimal("20000.00"))

    # 10 entradas concurrentes de 10 unidades a $20,000
    await asyncio.gather(*[_incoming_batch(i) for i in range(10)])

    # Existencia final esperada: 100 + 100 = 200
    assert ledger.on_hand == 200
    # Valor total esperado: (100 * 10,000) + (10 * 10 * 20,000) = 1,000,000 + 2,000,000 = 3,000,000
    # WAC esperado = 3,000,000 / 200 = 15,000
    assert ledger.wac_cop == Decimal("15000.00")
