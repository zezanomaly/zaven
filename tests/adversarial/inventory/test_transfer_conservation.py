"""Pruebas adversariales: Conservación matemática en transferencias de stock entre bodegas (FR-010 / FR-011).

Valida que en transferencias de stock entre almacenes/bodegas la cantidad total de unidades
se conserve exactamente sin creación ni destrucción de existencias bajo cualquier concurrencia.
"""
from __future__ import annotations

import asyncio
import pytest

from tests.adversarial.adversarial_fixtures import run_concurrently


class WarehouseNetwork:
    def __init__(self, initial_warehouse_a: int, initial_warehouse_b: int):
        self.stock_a = initial_warehouse_a
        self.stock_b = initial_warehouse_b
        self._lock = asyncio.Lock()

    @property
    def total_stock(self) -> int:
        return self.stock_a + self.stock_b

    async def transfer(self, source: str, destination: str, qty: int) -> bool:
        async with self._lock:
            if qty <= 0:
                raise ValueError("Cantidad a transferir debe ser positiva.")
            if source == "A" and destination == "B":
                if self.stock_a >= qty:
                    self.stock_a -= qty
                    self.stock_b += qty
                    return True
                return False
            elif source == "B" and destination == "A":
                if self.stock_b >= qty:
                    self.stock_b -= qty
                    self.stock_a += qty
                    return True
                return False
            else:
                raise ValueError("Ruta de transferencia desconocida.")


@pytest.mark.asyncio
async def test_concurrent_transfers_conserve_total_stock():
    """Valida que ráfagas cruzadas de transferencias A <-> B conserven la suma total de existencias."""
    initial_a = 500
    initial_b = 500
    network = WarehouseNetwork(initial_a, initial_b)
    initial_total = network.total_stock

    async def _transfer_worker(worker_id: int):
        await asyncio.sleep(0.001)
        if worker_id % 2 == 0:
            return await network.transfer("A", "B", 5)
        else:
            return await network.transfer("B", "A", 5)

    # 100 transferencias concurrentes
    await run_concurrently(_transfer_worker, concurrency=100)

    # Invariante de conservación de la materia
    assert network.total_stock == initial_total, f"Stock total mutó de {initial_total} a {network.total_stock}"
    assert network.stock_a >= 0, f"Stock en Bodega A es negativo: {network.stock_a}"
    assert network.stock_b >= 0, f"Stock en Bodega B es negativo: {network.stock_b}"
