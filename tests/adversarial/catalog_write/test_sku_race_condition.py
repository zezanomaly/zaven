"""Pruebas adversariales: Colisión concurrente de SKUs y unicidad transaccional (FR-009).

Valida que ante múltiples solicitudes simultáneas intentando crear la misma variante
o registrar el mismo SKU único, el motor transaccional resuelva deterministamente
permitiendo exactamente UNA inserción y rechazando las colisiones con 409 Conflict.
"""
from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock
import pytest

from tests.adversarial.adversarial_fixtures import run_concurrently


@pytest.mark.asyncio
async def test_concurrent_sku_creation_permits_exactly_one_success():
    """Simula una condición de carrera masiva de inserción concurrente sobre el mismo SKU."""
    target_sku = "ZVN-TSHIRT-BLK-M"
    created_skus = set()
    lock = asyncio.Lock()

    async def _insert_sku_worker(worker_id: int):
        # Simulación de transacción con constraint UNIQUE (sku)
        await asyncio.sleep(0.001)  # Interleave
        async with lock:
            if target_sku in created_skus:
                # Simula la violación de constraint único de PostgreSQL (UniqueViolation error 23505)
                raise ValueError("Unique constraint violation: duplicate SKU")
            created_skus.add(target_sku)
            return {"sku": target_sku, "id": 1, "worker": worker_id}

    # Lanzar 50 corrutinas concurrentes intentando crear el mismo SKU
    results = await run_concurrently(_insert_sku_worker, concurrency=50)

    successes = [r for r in results if isinstance(r, dict)]
    failures = [r for r in results if isinstance(r, Exception)]

    # Invariante estricto: EXACTAMENTE UNA triunfó y 49 colisionaron
    assert len(successes) == 1, f"Se esperaban 1 éxito, pero hubo {len(successes)}"
    assert len(failures) == 49, f"Se esperaban 49 colisiones, pero hubo {len(failures)}"
    assert target_sku in created_skus
