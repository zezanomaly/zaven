# Quickstart & Validation Guide: Carrito de Compras, Checkout por WhatsApp y Gestión de Pedidos (`035-shopping-cart-orders`)

**Spec**: [spec.md](spec.md) | **Data Model**: [data-model.md](data-model.md) | **Contracts**: [public-checkout-api.yaml](contracts/public-checkout-api.yaml), [admin-orders-api.yaml](contracts/admin-orders-api.yaml), [whatsapp-order-deeplink.md](contracts/whatsapp-order-deeplink.md)

---

## 1. Prerrequisitos

- PostgreSQL 16 en ejecución (local o vía `docker compose up -d db` esperando `service_healthy`).
- Entorno Python 3.12 (`backend/api`) con `psycopg`, `fastapi`, `pydantic`, `pytest`, `hypothesis`, `pyright`.
- Entorno Node.js 20+ (`frontend/`) con dependencias instaladas (`npm ci --prefix frontend`).
- Variables de entorno `ZAVEN_DATABASE_URL_WEB`, `ZAVEN_DATABASE_URL_ADMIN` y configuración de pruebas activas.

---

## 2. Aplicación de Migraciones y Verificación de Drift (`QG-4`)

1. Aplicar migraciones hasta `0015_orders.up.sql`:
   ```bash
   bash backend/scripts/migrate.sh
   ```
2. Verificar cero deriva de esquema contra el snapshot auditado:
   ```bash
   bash backend/scripts/check_drift.sh
   ```
   **Resultado esperado**: Cero diferencias reportadas; tablas `zaven.orders` y `zaven.order_items`, función `zaven.create_whatsapp_order`, función `zaven.redact_order_notes` y restricciones `cart_confirm` / `cart_cancel` activas.

---

## 3. Ejecución de Suites Automatizadas (`QG-2`, `QG-7`)

### 3.1 Backend (Unitarias, Integración PostgreSQL Real, Contratos, Mutación y Fuzzing)

```bash
# Pruebas unitarias y de integración del módulo de pedidos y checkout
pytest backend/api/app/services/whatsapp_checkout.test.py \
       backend/api/app/routers/public/orders.test.py \
       backend/api/app/routers/admin/orders.test.py -v

# Verificación de contrato OpenAPI sincronizado
python backend/api/scripts/export_openapi.py --check

# Suite adversarial / fuzzing basado en propiedades (invariantes de stock >= 0, conservación neta = 0, RFC 3986)
pytest tests/adversarial/test_orders_inventory_invariants.py --hypothesis-profile=adversarial-ci -v

# Pruebas de mutación sobre módulos críticos de inventario y Habeas Data (Principio II; clasificar (1)..(4) según entorno)
mutmut run --paths-to-mutate=backend/api/app/services/orders_service.py
```

### 3.2 Frontend (Almacén Inmutable, Multi-pestaña, Accesibilidad, Sanitización y Modo Demo)

```bash
npm test --prefix frontend
```

---

## 4. Análisis Estático y Build de Producción (`QG-3`)

```bash
pyright backend/api
npm run check --prefix frontend
npm run build --prefix frontend
```

**Resultado esperado**: `0 errors` en `pyright`, `0 errors` en `astro check` y compilación estática limpia en `frontend/dist/`.

---

## 5. Escenarios de Validación Funcional de Extremo a Extremo (`QG-1`, `QG-5`)

### Escenario A: Carrito Persistente, Sincronización Multi-Pestaña y Coexistencia en Ficha (`US1`)
1. Abrir `/productos/{slug}` en dos pestañas del navegador.
2. Verificar que **"Agregar al carrito"** sea la acción principal y **"Consultar dudas por WhatsApp"** aparezca como enlace secundario discreto sin crear orden.
3. Agregar 2 unidades de una variante en la Pestaña 1; comprobar que el contador y cajón del carrito en la Pestaña 2 se actualizan instantáneamente sin recargar, que el tope por línea bloquea superar `10` unidades y que ningún payload local ni DOM contiene `product_id`, `variant_id` ni `on_hand`.

### Escenario B: Validación Autoritativa, Cambio de Precio y Enlace de WhatsApp (`US2`)
1. Modificar artificialmente `unit_price_cop` en `localStorage` (`zaven:cart:v1`) e iniciar **"Finalizar por WhatsApp"**.
2. Confirmar que el servidor responde `409 price_changed` sin vaciar el carrito, actualiza el precio visible en el cajón y exige confirmación explícita del comprador.
3. Confirmar el nuevo importe: verificar respuesta `201`, formato `ZVN-XXXXXXXX`, `Cache-Control: no-store, private`, URL `https://wa.me/57...?text=...` `<= 2.000` caracteres, vaciado del carrito activo y recuperación del resumen desde `sessionStorage` al recargar la página; verificar en el panel que `on_hand` sigue intacto.

### Escenario C: Confirmación Atómica, Concurrencia sobre Última Unidad e Idempotencia (`US3`)
1. Crear dos pedidos `pending` que soliciten la última unidad física (`on_hand = 1`) de una misma variante.
2. En `/admin/orders`, confirmar ambos simultáneamente: comprobar que exactamente uno pasa a `confirmed` (insertando `cart_confirm` con `-1` en `inventory_movements`), mientras el segundo recibe `409 insufficient_stock` detallando la variante deficitaria (`requested_qty=1`, `available_qty=0`) conservando `status='pending'` y `version=1`.
3. Reenviar la misma confirmación sobre el primer pedido: verificar respuesta idempotente `200` sin segundo movimiento en `inventory_movements`.

### Escenario D: Ciclo `paid` / `fulfilled` / `cancelled` y Anonimización Ley 1581 (`US4`, `US5`)
1. Cancelar el pedido que quedó en `pending`: verificar `status='cancelled'` y `0` movimientos nuevos de inventario.
2. Pasar el pedido `confirmed` a `paid` (verificando exigencia de `payment_status='paid'` y `paid_at`) y luego cancelarlo: verificar transición a `cancelled` e inserción de `cart_cancel` (`+1`) restaurando `on_hand = 1` (`salida + entrada = 0`).
3. Registrar una nota operativa con datos de entrega y ejecutar **"Anonimizar notas (Habeas Data)"**: verificar `notes = null`, `notes_redacted_at` poblado, `"notes": "[redacted]"` en `audit.change_log` e integridad intacta en `zaven.v_admin_integrity_issues` (`0` filas).
