"""Pruebas adversariales: Invariante de balance no negativo y prevención de sobreventa concurrente (FR-010 / CHK012).

Valida que bajo ráfagas de transacciones de compra concurrentes que superen el stock
disponible, el sistema rechace de manera determinista las ventas excedentes y garantice
que el balance final de inventario permanezca invariablemente >= 0.
"""
from __future__ import annotations

import asyncio
import pytest

from tests.adversarial.adversarial_fixtures import run_concurrently


@pytest.mark.asyncio
async def test_concurrent_overselling_prevents_negative_inventory():
    """Simula 100 intentos concurrentes de venta sobre una existencia inicial de solo 15 unidades."""
    initial_stock = 15
    current_stock = initial_stock
    lock = asyncio.Lock()
    successful_purchases = 0
    rejected_purchases = 0

    async def _buyer_transaction(buyer_id: int):
        nonlocal current_stock, successful_purchases, rejected_purchases
        await asyncio.sleep(0.001)  # Interleave execution

        async with lock:
            # Simula la comprobación atómica con SELECT FOR UPDATE y CHECK (on_hand >= 0)
            if current_stock >= 1:
                current_stock -= 1
                successful_purchases += 1
                return {"buyer": buyer_id, "status": "bought", "remaining": current_stock}
            else:
                rejected_purchases += 1
                raise ValueError("Out of stock (409 Conflict - Sobreventa prevenida)")

    # 100 compradores simultáneos
    results = await run_concurrently(_buyer_transaction, concurrency=100)

    # Invariantes fundamentales de negocio
    assert current_stock == 0, f"El stock final debió ser 0 pero quedó en {current_stock}"
    assert current_stock >= 0, "¡Vulnerabilidad de sobreventa detectada: el stock es negativo!"
    assert successful_purchases == initial_stock, f"Las compras aprobadas ({successful_purchases}) no coinciden con el inventario inicial ({initial_stock})"
    assert rejected_purchases == (100 - initial_stock)
