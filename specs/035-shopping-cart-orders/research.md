# Phase 0 Research: Carrito de Compras Integrado, Checkout por WhatsApp y Gestión Administrativa de Pedidos (`035-shopping-cart-orders`)

**Date**: 2026-11-24
**Feature Spec**: [spec.md](spec.md)
**Constitution Baseline**: `v1.3.0`

## Resumen Ejecutivo

La investigación sobre el código fuente actual de ZAVEN (`backend/db/migrations/0001..0014`, `backend/api/app/`, `frontend/src/`) resolvió el 100% de las incógnitas técnicas sin introducir dependencias externas nuevas ni violar principios constitucionales. A continuación se documentan las decisiones arquitectónicas clave que sustentan la Fase 1.

---

## R-01: Gestión de Estado del Carrito en Frontend y Sincronización Multi-Pestaña

- **Decision**: Implementar el almacén del carrito en `frontend/src/lib/cart-store.ts` reutilizando la fábrica inmutable nativa del proyecto `createStateStore<T>` (`frontend/src/lib/state-store.ts`), con persistencia en `localStorage` bajo la clave versionada `zaven:cart:v1`, respaldo del último pedido creado en `sessionStorage` (`zaven:last_order:v1`) y sincronización reactiva entre pestañas vía `window.addEventListener('storage', ...)`.
- **Rationale**:
  1. `frontend/package.json` solo incluye `astro` y `three` en producción; reutilizar `createStateStore` cumple los principios constitucionales **KISS/YAGNI** y **pureza funcional** (`Object.freeze`) con **0 KB** de dependencias adicionales.
  2. La validación estructural cerrada al hidratar `zaven:cart:v1` rechaza claves desconocidas o reservadas (`__proto__`, `constructor`, `prototype`), cantidades no enteras o fuera de `1..10` y más de `20` líneas (`FR-001`, `FR-016`), reiniciando limpiamente ante corrupción (`FR-002`).
  3. El evento `storage` propaga instantáneamente cambios a todas las pestañas abiertas del mismo navegador sin recarga (`FR-002`), mientras `sessionStorage` (`zaven:last_order:v1`) permite recuperar la referencia `ZVN-XXXXXXXX` y el enlace de WhatsApp tras una recarga accidental posterior al vaciado del carrito (`FR-004`).
- **Alternatives considered**:
  - *Agregar Zustand como dependencia npm*: Rechazada por introducir una dependencia externa innecesaria cuando `createStateStore` ya provee estado inmutable congelado y suscripción reactiva probada en Vitest.
  - *Persistir carritos de invitados en PostgreSQL en cada clic*: Rechazada por generar escrituras huérfanas masivas en base de datos, latencia innecesaria y complejidad de sesiones anónimas fuera del alcance aprobado (`A-001`).

---

## R-02: Escritura Pública de Mínimo Privilegio en Checkout (`zaven_web` + `SECURITY DEFINER`)

- **Decision**: Encapsular la validación autoritativa y el alta del pedido `pending` dentro de la función `zaven.create_whatsapp_order(...)` declarada como `SECURITY DEFINER` con `SET search_path = zaven, pg_temp`, otorgando al rol público `zaven_web` únicamente privilegio `EXECUTE` sobre dicha función (cero privilegios `SELECT`/`INSERT`/`UPDATE` directos sobre `zaven.orders` o `zaven.order_items`), invocada desde `POST /v1/checkout/whatsapp` mediante `async with db.web(read_only=False) as conn`.
- **Rationale**:
  1. Replica exactamente el patrón probado de `zaven.register_lead` en `0005_leads.up.sql` y `backend/api/app/routers/public/leads.py`.
  2. Garantiza por construcción en PostgreSQL que una petición pública jamás pueda leer pedidos de otros clientes, alterar precios unitarios (`price_cop` se toma exclusivamente de `zaven.products` unido a `zaven.v_live_products`) ni exponer identificadores numéricos internos (`id`, `product_id`, `variant_id`) o conteos exactos de stock (`on_hand`) (`FR-003`, `FR-015`).
  3. Fija `PERFORM set_config('zaven.actor', 'public:checkout', true)` dentro de la transacción para que el trigger de auditoría registre el origen explícito de creación pública (`FR-012`).
- **Alternatives considered**:
  - *Usar `db.admin(...)` dentro de un endpoint público*: Rechazada categóricamente por violar el Principio V de la Constitución (segregación estricta de pools y roles `zaven_web` vs. `zaven_admin`).
  - *Conceder `INSERT, SELECT` sobre `zaven.orders` a `zaven_web`*: Rechazada por violar mínimo privilegio y abrir riesgo de lectura cruzada de órdenes.

---

## R-03: Integración con el Libro Mayor Inmutable de Inventario y Prevención de Deadlocks

- **Decision**: Extender las restricciones `ck_inventory_movements_reason_valid` y `ck_inventory_movements_reason_matches_sign` de `zaven.inventory_movements` para admitir `'cart_confirm'` (`quantity_delta < 0`) y `'cart_cancel'` (`quantity_delta > 0`). Al confirmar (`pending → confirmed`) o cancelar desde estados con stock descontado (`confirmed | paid → cancelled`), bloquear primero el pedido (`SELECT ... FOR UPDATE`), luego bloquear todas las filas involucradas de `zaven.inventory_levels` en orden determinista ascendente de `variant_id` (`ORDER BY l.variant_id FOR UPDATE`), verificar disponibilidad completa e insertar los movimientos en `zaven.inventory_movements` dejando que el trigger existente `trg_inventory_movements_after_insert_apply` actualice `on_hand`.
- **Rationale**:
  1. Cumple de forma absoluta el Principio I de la Constitución: **prohibido ejecutar `UPDATE` directo sobre `zaven.inventory_levels`** (`zaven_admin` solo posee `GRANT SELECT` y `UPDATE (low_stock_threshold)` sobre `inventory_levels` según `0009_grants.up.sql`).
  2. Bloquear las variantes en orden ascendente estricto (`ORDER BY l.variant_id FOR UPDATE`) elimina por completo los interbloqueos (*deadlocks*) cuando dos operadores confirman simultáneamente pedidos multilínea que comparten las mismas variantes en distinto orden.
  3. Evaluar todas las líneas bloqueadas antes de insertar movimientos permite devolver en un solo rechazo HTTP `409 insufficient_stock` el listado íntegro de variantes deficitarias (`sku`, `product_name`, `color_name`, `size_label`, `requested_qty`, `available_qty`) sin cambios parciales ni alteración de `version` (`FR-008`).
- **Alternatives considered**:
  - *Ejecutar `UPDATE zaven.inventory_levels SET on_hand = on_hand - qty` directamente desde el servicio*: Rechazada por estar expresamente prohibida en la Constitución (`Principio I: Inventario append-only`) y bloqueada por los permisos `GRANT` de `zaven_admin`.
  - *Depender solo del fallo del primer `INSERT` que viole `ck_inventory_levels_on_hand_non_negative`*: Rechazada porque solo identificaría la primera línea fallida en lugar de reportar simultáneamente todas las variantes deficitarias de un pedido multilínea (`FR-008` / `CHK020`).

---

## R-04: Cumplimiento Ley 1581 (Habeas Data) Compatible con `audit.change_log` Append-Only

- **Decision**: Configurar el trigger de auditoría de `zaven.orders` con enmascaramiento nativo de la columna `notes` (`EXECUTE FUNCTION audit.tg_log_change('id', 'notes')`) e implementar la función `zaven.redact_order_notes(p_order_public_id uuid)` (`SECURITY DEFINER`, `SET search_path = zaven, pg_temp`) que limpia `notes = NULL`, fija `notes_redacted_at = now()` e incrementa `version = version + 1`.
- **Rationale**:
  1. `audit.change_log` posee triggers `trg_change_log_before_update_prevent_mutation` (`0006_audit.up.sql`) que prohíben cualquier `UPDATE` o `DELETE` posterior sobre la bitácora.
  2. `audit.tg_log_change` ya soporta como segundo argumento la lista de columnas con datos personales para almacenar `"notes": "[redacted]"` en `old_data` y `new_data` (mismo diseño institucional de `trg_leads_after_change_audit` en `0006_audit.up.sql`), registrando qué operador modificó o redactó `notes` y en qué instante exacto sin retener jamás copias secundarias inmutables de PII en `audit.change_log`.
  3. Al invocar `POST /admin/v1/orders/{order_code}/redact-notes`, `notes` se suprime irreversiblemente en `zaven.orders` y queda asentado el evento auditable `notes_redacted_at`, preservando al 100% totales, `order_items` y movimientos de inventario (`FR-016`, `SC-006`).
- **Alternatives considered**:
  - *Guardar `notes` en texto claro dentro de `audit.change_log` y hacer `UPDATE audit.change_log` al anonimizar*: Rechazada porque rompería el invariante constitucional de inmutabilidad de `audit.change_log` y fallaría contra `trg_change_log_before_update_prevent_mutation`.

---

## R-05: Formato de Referencia Pública `ZVN-XXXXXXXX`, Idempotencia y Anti-Abuso

- **Decision**:
  1. Generar `order_code` en motor PostgreSQL con alfabeto Crockford reducido sin ambiguos (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, 32 símbolos = 5 bits/carácter; 8 caracteres = 40 bits ≈ 1,1 billones de combinaciones) derivando bytes aleatorios criptográficos directamente de `pg_catalog.gen_random_uuid()` nativo de PostgreSQL 16 (sin requerir la extensión `pgcrypto`), fijando `SET search_path = pg_catalog, zaven, pg_temp` y aplicando reintento automático ante colisión sobre `uq_orders_order_code`.
  2. Deduplicar envíos repetidos en checkout mediante `checkout_idempotency_key` (`SHA-256` o UUID v4 generado por intento de carrito en cliente) dentro de una ventana de `60` segundos (`FR-004`).
  3. Proteger `POST /v1/checkout/whatsapp` con un `RateLimiter(limit=5, window_s=60.0)` dedicado en `app.state.checkout_limiter` usando `client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)` (`ratelimit.py`) más campo señuelo `website` (`FR-015`).
- **Rationale**:
  - Satisface simultáneamente legibilidad humana en WhatsApp (`ZVN-XXXXXXXX`), impredecibilidad criptográfica contra enumeración (`FR-004`), inmunidad ante doble clic (`Edge Cases`) y defensa contra inundación de pedidos falsos (`FR-015` / `SC-005`).
- **Alternatives considered**:
  - *Usar `BIGSERIAL` formateado (`ZVN-00000123`)*: Rechazada por exponer el volumen real de ventas y permitir enumeración trivial (violación de `FR-004` y Principio IV).
  - *Mostrar el UUID completo de 36 caracteres en el mensaje de WhatsApp*: Rechazada por dificultar la lectura y conciliación rápida por parte del operador en el chat (`SC-007`).

---

## R-06: Topología de Enrutadores API y Propagación del Teléfono Oficial de WhatsApp

- **Decision**:
  - Exponer las rutas públicas bajo `/v1/cart/validate` y `/v1/checkout/whatsapp` (`backend/api/app/routers/public/orders.py`, con `Cache-Control: no-store, private`) manteniendo intacto `Cache-Control: public, max-age=60, s-maxage=300` en `/v1/products`, `/v1/collections` y `/v1/pages`.
  - Exponer las rutas administrativas bajo `/admin/v1/orders` (`backend/api/app/routers/admin/orders.py`, alineado con el prefijo canónico `/admin/v1/*` de todo el backoffice ZAVEN: `/admin/v1/products`, `/admin/v1/inventory`, `/admin/v1/pages`, `/admin/v1/leads`).
  - Resolver el teléfono oficial de WhatsApp en el servidor consultando `published_payload -> 'whatsapp_channel' ->> 'phone_number'` de `zaven.storefront_pages` (`page_key = 'contacto'`), normalizándolo a formato E.164 colombiano (`573XXXXXXXXX`) y conmutando automáticamente a `settings.default_whatsapp_phone` (`573009876543`) si no estuviera disponible (`FR-004`, `A-002`).
- **Rationale**:
  - Mantiene coherencia total con la convención `/admin/v1/*` existente en `errors.py` (línea 170: `request.url.path.startswith("/admin")`), `AdminLayout.astro` y `frontend/src/lib/api.ts`, y garantiza que el enlace `https://wa.me/...` devuelto por el checkout use siempre el teléfono oficial vigente sin depender del estado local del navegador.
- **Alternatives considered**:
  - *Exponer rutas administrativas sin prefijo `/admin` (`/v1/orders`)*: Rechazada porque rompería la convención uniforme `/admin/v1/*` del repositorio y el filtro de detalles de error en `errors.py`.
