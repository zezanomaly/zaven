# Flujo 4: Inventario y Movimientos de Stock
**Archivo**: `docs/adversarial/04-inventory-adversarial.md`  
**Owner**: Backend Lead + Operations  
**Prioridad**: P0 — Integridad financiera, overselling/underselling

---

## 1. Objetivo
Garantizar que **ninguna operación de inventario** pueda:
- Generar stock negativo (overselling) o stock fantasma (underselling)
- Corromper costos promedio (WAC) para manipular márgenes
- Evadir auditoría (movimientos sin trazabilidad)
- Crear race conditions en reservas concurrentes
- Permitir transiciones de estado imposibles

---

## 2. Superficie de Ataque

| Operación | Vectores |
|-----------|----------|
| **Entrada (Purchase/Return)** | Cantidad negativa, costo unitario manipulado, proveedor inexistente |
| **Salida (Sale/Transfer/Adjustment)** | Overselling, reserva doble, ajuste sin motivo válido |
| **Reserva / Hold** | Race condition: reservar > disponible, hold infinito, release bypass |
| **Transferencia Multi-almacén** | Stock dividido inconsistentemente, transferencia circular |
| **Revaluación / Costo Promedio** | Division by zero, overflow, manipulación de historial |

---

## 3. Escenarios Adversariales Obligatorios

### 3.1 Overselling bajo Concurrencia Extrema
```python
# tests/adversarial/inventory/test_overselling.py
async def test_no_overselling_under_high_concurrency():
    # Setup: producto con stock=10
    product = await create_product(stock=10)
    
    # 100 usuarios intentan comprar 1 unidad cada uno SIMULTÁNEAMENTE
    async def attempt_purchase():
        return await async_client.post(
            f"/admin/inventory/movements",
            json={"product_id": product["id"], "type": "sale", "quantity": 1, "reference": "order-123"}
        )
    
    results = await asyncio.gather(*[attempt_purchase() for _ in range(100)], return_exceptions=True)
    
    # Exactamente 10 exitosos, 90 rechazados (409 Conflict / 422)
    successes = [r for r in results if hasattr(r, 'status_code') and r.status_code == 201]
    rejections = [r for r in results if hasattr(r, 'status_code') and r.status_code in (409, 422)]
    
    assert len(successes) == 10
    assert len(rejections) == 90
    
    # Verificar stock final = 0 (nunca negativo)
    final = await async_client.get(f"/admin/products/{product['id']}")
    assert final.json()["stock"] == 0
```

### 3.2 Manipulación de Costo Promedio Ponderado (WAC)
```python
@given(st.lists(st.tuples(
    st.integers(min_value=1, max_value=10000),   # quantity
    st.decimals(min_value=-1000, max_value=10000, places=4)  # unit_cost (puede ser negativo!)
), min_size=1, max_size=20))
def test_wac_calculation_resilient(movements):
    # Simular secuencia de entradas con costos adversariales
    product = create_product(stock=0, avg_cost=0)
    for qty, cost in movements:
        resp = client.post("/admin/inventory/movements", json={
            "product_id": product["id"],
            "type": "purchase",
            "quantity": qty,
            "unit_cost": float(cost)
        })
        # Debe rechazar costos negativos o zero-quantity
        if qty <= 0 or cost < 0:
            assert resp.status_code == 422
        else:
            assert resp.status_code == 201
    
    # Verificar WAC final: nunca NaN, Inf, negativo, ni overflow
    final = client.get(f"/admin/products/{product['id']}").json()
    wac = final["avg_cost"]
    assert not math.isnan(wac)
    assert not math.isinf(wac)
    assert wac >= 0
    assert wac < 1e10  # Límite razonable
```

### 3.3 Race Condition en Reservas (Hold/Release)
```python
async def test_reservation_race_condition():
    product = await create_product(stock=5)
    
    # 20 requests concurrentes: reservar 3 unidades cada uno
    async def reserve():
        return await async_client.post(
            f"/admin/inventory/reservations",
            json={"product_id": product["id"], "quantity": 3, "ttl_seconds": 300}
        )
    
    results = await asyncio.gather(*[reserve() for _ in range(20)], return_exceptions=True)
    
    # Máximo 1 reserva exitosa (5 stock / 3 = 1 con remainder)
    successes = [r for r in results if hasattr(r, 'status_code') and r.status_code == 201]
    assert len(successes) <= 1
    
    # Verificar que stock disponible refleja reservas
    available = await async_client.get(f"/admin/products/{product['id']}/available")
    assert available.json()["available"] <= 5
```

### 3.4 Transiciones de Estado Imposibles
```python
# tests/adversarial/inventory/test_state_transitions.py
INVALID_TRANSITIONS = [
    ("draft", "completed"),      # Saltar validación
    ("completed", "draft"),      # Revertir completado
    ("cancelled", "completed"),  # Revivir cancelado
    ("pending", "shipped"),      # Sin picking/packing
]

@pytest.mark.parametrize("from_state,to_state", INVALID_TRANSITIONS)
def test_invalid_movement_state_transition(from_state, to_state):
    movement = create_movement(state=from_state)
    resp = client.patch(f"/admin/inventory/movements/{movement['id']}", json={"state": to_state})
    assert resp.status_code == 422
    assert "invalid transition" in resp.json()["detail"].lower()
```

### 3.5 Ajustes de Inventario sin Justificación / Auditoría
```python
@given(st.text(min_size=1, max_size=5000))
def test_adjustment_requires_valid_reason(reason):
    # Razones válidas predefinidas (enum en DB)
    valid_reasons = ["damage", "theft", "count_correction", "expired", "promotional"]
    
    resp = client.post("/admin/inventory/adjustments", json={
        "product_id": product_id,
        "quantity_delta": -5,
        "reason": reason,
        "notes": "adversarial test"
    })
    
    if reason not in valid_reasons:
        assert resp.status_code == 422
        assert "invalid reason" in resp.json()["detail"].lower()
    else:
        assert resp.status_code == 201
        # Verificar que se loggeó en audit trail con user_id, ip, timestamp
        audit = client.get(f"/admin/audit/inventory/{resp.json()['id']}").json()
        assert audit["user_id"] == current_user_id
        assert audit["ip"] == current_ip
```

### 3.6 Transferencia Circular / Stock Desaparecido
```python
def test_multi_warehouse_transfer_conservation():
    # 3 almacenes: A(100) -> B(0) -> C(0) -> A(0)
    # Transferir 50: A->B, luego B->C, luego C->A
    # Stock total SIEMPRE = 100
    
    for _ in range(100):  # Stress test
        client.post("/admin/inventory/transfers", json={"from": "A", "to": "B", "qty": 50})
        client.post("/admin/inventory/transfers", json={"from": "B", "to": "C", "qty": 50})
        client.post("/admin/inventory/transfers", json={"from": "C", "to": "A", "qty": 50})
        
        total = sum(w["stock"] for w in get_all_warehouses().values())
        assert total == 100  # Conservación de masa
```

---

## 4. Property-Based Testing (Hypothesis)

```python
# Estrategia: secuencias de movimientos que rompen invariantes
movement_sequence = st.lists(
    st.one_of(
        st.builds(create_purchase, qty=st.integers(1, 1000), cost=st.decimals(0.01, 10000)),
        st.builds(create_sale, qty=st.integers(1, 1000)),
        st.builds(create_adjustment, delta=st.integers(-1000, 1000), reason=st.sampled_from(VALID_REASONS)),
        st.builds(create_transfer, from_wh=st.sampled_from(WHS), to_wh=st.sampled_from(WHS), qty=st.integers(1, 1000)),
        st.builds(create_reservation, qty=st.integers(1, 1000)),
        st.builds(create_release, reservation_id=st.uuids()),
    ),
    min_size=1, max_size=100
)

@given(movement_sequence)
def test_inventory_invariants_hold(sequence):
    product = create_product(stock=1000)
    for mov in sequence:
        resp = apply_movement(product["id"], mov)
        # Nunca 500
        assert resp.status_code != 500
    
    # Invariantess finales
    final = get_product(product["id"])
    assert final["stock"] >= 0                    # No overselling
    assert final["reserved"] >= 0                 # Reservas no negativas
    assert final["available"] == final["stock"] - final["reserved"]  # Consistencia
    assert final["avg_cost"] >= 0                 # WAC válido
    assert final["total_value"] == final["stock"] * final["avg_cost"]  # Valor coherente
```

---

## 5. Herramientas y Recursos

| Herramienta | Uso |
|-------------|-----|
| **Jepsen / Elle** | Test de consistencia distribuida (si DB sharded) |
| **Chaos Mesh** | Inyectar particiones de red, latencia DB |
| **Hypothesis Stateful** | `RuleBasedStateMachine` para secuencias de movimientos |
| **pg_advisory_lock / Redis Redlock** | Verificar implementación de locks |

---

## 6. Criterios de Aceptación

- [ ] 0 overselling en 10,000 compras concurrentes (stock=100)
- [ ] WAC: 0 NaN/Inf/negativo en 100,000 secuencias aleatorias
- [ ] Reservas: 0 race conditions, stock disponible siempre consistente
- [ ] Transiciones: 100% invalid transitions rechazadas (422)
- [ ] Ajustes: 100% requieren razón válida + audit trail completo
- [ ] Transferencias: conservación de stock total en 100% iteraciones
- [ ] Latencia P99 < 200ms bajo carga adversarial

---

## 7. Integración CI

```yaml
jobs:
  adversarial-inventory:
    runs-on: ubuntu-latest
    timeout-minutes: 90
    steps:
      - uses: actions/checkout@v4
      - name: Start DB with row-level locking
        run: docker run -d -p 5432:5432 postgres:16 -c max_locks_per_transaction=256
      - name: Run stateful Hypothesis tests
        run: pytest tests/adversarial/inventory/ -v --hypothesis-max-examples=50000 --hypothesis-phases=generate,target,reproduce,shrink
      - name: Concurrency stress (locust)
        run: locust -f tests/adversarial/inventory/locustfile.py --headless -u 500 -r 100 --run-time 5m
      - name: Verify audit trail completeness
        run: python scripts/verify_inventory_audit.py
```

---

## 8. Referencias de Código del Proyecto

- `backend/api/tests/test_admin_inventory_movements.py`
- `backend/api/app/routers/admin/inventory.test.py`
- `frontend/src/tests/inventory.test.ts`
- `frontend/src/scripts/inventory.test.ts`
- `backend/api/app/models/inventory.py` — Movimiento, Reserva, Ajuste
- `backend/api/app/services/inventory_service.py` — Lógica de stock, WAC, reservas