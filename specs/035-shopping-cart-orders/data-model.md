# Data Model: Carrito de Compras Integrado, Checkout por WhatsApp y Gestión Administrativa de Pedidos (`035-shopping-cart-orders`)

**Date**: 2026-11-24
**Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)
**Database Engine**: PostgreSQL 16 (`zaven` & `audit` schemas)

---

## 1. Visión General de Entidades y Relaciones

```mermaid
erDiagram
    PRODUCT_VARIANTS ||--|| INVENTORY_LEVELS : "1:1 stock actual"
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : "1:N libro inmutable"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "1:N referencia RESTRICT"
    ORDERS ||--|{ ORDER_ITEMS : "1:N líneas congeladas (1..20)"
    ORDERS ||--o{ INVENTORY_MOVEMENTS : "referencia order_code"
    ORDERS ||--o{ AUDIT_CHANGE_LOG : "trigger con notes enmascarado"
```

---

## 2. Migración Versionada `0015_orders` (`up.sql` / `down.sql`)

Toda modificación de esquema se entrega en el par `backend/db/migrations/0015_orders.up.sql` y `0015_orders.down.sql`, empleando exclusivamente claves primarias internas `bigint GENERATED ALWAYS AS IDENTITY`, restricciones nombradas (`pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_`), comentarios en español (`COMMENT ON`) y privilegios explícitos (`REVOKE`/`GRANT`).

### 2.1 Extensión de `zaven.inventory_movements` (Libro Mayor Append-Only)

Se amplían las dos restricciones de `0004_inventory.up.sql` para incorporar los motivos contables de comercio sin relajar la integridad existente:

- **`ck_inventory_movements_reason_valid`**:
  `CHECK (reason IN ('initial_stock', 'restock', 'adjustment', 'write_off', 'cart_confirm', 'cart_cancel'))`
- **`ck_inventory_movements_reason_matches_sign`**:
  ```sql
  CHECK (
    (reason IN ('initial_stock', 'restock', 'cart_cancel') AND quantity_delta > 0)
    OR (reason IN ('write_off', 'cart_confirm') AND quantity_delta < 0)
    OR reason = 'adjustment'
  )
  ```
- **Índice adicional de conciliación por referencia**:
  `ix_inventory_movements_reference` sobre `(reference)` `WHERE reference IS NOT NULL` para auditar movimientos por `order_code` en `O(log n)`.

---

### 2.2 Tabla `zaven.orders`

Representa la orden comercial generada desde el checkout público y administrada desde el backoffice (`Order` + `OrderPaymentInfo`).

| Columna | Tipo PostgreSQL | Nulabilidad / Default | Descripción y Regla de Dominio |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY` | PK interna (`pk_orders`). **Nunca** se expone en contratos públicos. |
| `public_id` | `uuid` | `NOT NULL DEFAULT gen_random_uuid()` | Identificador público opaco único (`uq_orders_public_id`). Inmutable. |
| `order_code` | `text` | `NOT NULL` | Referencia legible no predecible `ZVN-XXXXXXXX` (`uq_orders_order_code`, 12 car.). Inmutable. |
| `user_public_id` | `uuid` | `NULL` | Vínculo opcional reservado para cuentas futuras de comprador (`FR-002`, `A-001`). |
| `status` | `text` | `NOT NULL DEFAULT 'pending'` | Estado operativo: `pending`, `confirmed`, `paid`, `fulfilled`, `cancelled`. |
| `payment_method` | `text` | `NOT NULL DEFAULT 'whatsapp'` | Método comercial desacoplado: `whatsapp`, `stripe`, `mercadopago`. |
| `payment_status` | `text` | `NOT NULL DEFAULT 'pending'` | Estado del cobro: `pending`, `paid`, `failed`. |
| `payment_intent_id` | `text` | `NULL` | Identificador externo de transacción para pasarelas futuras (`1..255` car.). |
| `paid_at` | `timestamptz` | `NULL` | Marca temporal de acreditación del pago (obligatoria si `payment_status = 'paid'`). |
| `total_cop` | `bigint` | `NOT NULL` | Suma entera exacta en COP de `order_items.subtotal_cop` (`> 0`). |
| `item_count` | `smallint` | `NOT NULL` | Cantidad de líneas distintas (`1..20`). |
| `notes` | `text` | `NULL` | Notas operativas de texto plano (`<= 1000` car.), enmascaradas en auditoría y anonimizables (Ley 1581). |
| `notes_redacted_at` | `timestamptz` | `NULL` | Marca temporal de anonimización irreversible de `notes` por Habeas Data (`FR-016`). |
| `checkout_idempotency_key` | `text` | `NULL` | Clave de deduplicación de intento de checkout (`16..128` car.). Inmutable. |
| `version` | `integer` | `NOT NULL DEFAULT 1` | Contador monótono (`>= 1`) para bloqueo optimista e idempotencia (`FR-011`). |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha/hora de creación del pedido. Inmutable. |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha/hora de última modificación (`trg_orders_before_update_set_updated_at`). |

#### Restricciones en Motor sobre `zaven.orders`

- `pk_orders`: `PRIMARY KEY (id)`
- `uq_orders_public_id`: `UNIQUE (public_id)`
- `uq_orders_order_code`: `UNIQUE (order_code)`
- `ux_orders_checkout_idempotency_key`: `UNIQUE (checkout_idempotency_key) WHERE checkout_idempotency_key IS NOT NULL`
- `ck_orders_order_code_format`: `CHECK (order_code ~ '^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$')`
- `ck_orders_status_valid`: `CHECK (status IN ('pending', 'confirmed', 'paid', 'fulfilled', 'cancelled'))`
- `ck_orders_payment_method_valid`: `CHECK (payment_method IN ('whatsapp', 'stripe', 'mercadopago'))`
- `ck_orders_payment_status_valid`: `CHECK (payment_status IN ('pending', 'paid', 'failed'))`
- `ck_orders_payment_intent_length`: `CHECK (payment_intent_id IS NULL OR char_length(btrim(payment_intent_id)) BETWEEN 1 AND 255)`
- `ck_orders_paid_status_consistency`: `CHECK (status <> 'paid' OR (payment_status = 'paid' AND paid_at IS NOT NULL))` (`FR-013` / `CHK014`)
- `ck_orders_payment_paid_requires_paid_at`: `CHECK (payment_status <> 'paid' OR paid_at IS NOT NULL)` (`FR-013` / `CHK014`)
- `ck_orders_total_cop_positive`: `CHECK (total_cop > 0)`
- `ck_orders_item_count_bounds`: `CHECK (item_count BETWEEN 1 AND 20)`
- `ck_orders_notes_length`: `CHECK (notes IS NULL OR char_length(notes) <= 1000)`
- `ck_orders_idempotency_key_format`: `CHECK (checkout_idempotency_key IS NULL OR checkout_idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$')`
- `ck_orders_version_positive`: `CHECK (version >= 1)`

#### Índices sobre `zaven.orders`

- `ix_orders_created_at_desc`: `ON zaven.orders (created_at DESC, id DESC)` (soporta paginación predeterminada `< 30 s` sobre `>= 500` órdenes — `FR-006`, `SC-007`).
- `ix_orders_status_created_at_desc`: `ON zaven.orders (status, created_at DESC, id DESC)` (filtrado combinado por estado).

#### Disparadores sobre `zaven.orders`

1. `trg_orders_before_update_set_updated_at`: ejecuta `zaven.tg_set_updated_at()`.
2. `trg_orders_before_update_immutable_identity`: ejecuta `zaven.tg_immutable_columns('public_id', 'order_code', 'total_cop', 'item_count', 'checkout_idempotency_key', 'created_at')`.
3. `trg_orders_before_update_state_machine`: ejecuta `zaven.tg_orders_enforce_state_machine()` validando en motor que toda transición de `OLD.status` a `NEW.status` pertenezca exclusivamente al grafo permitido y que `NEW.version >= OLD.version`.
4. `trg_orders_after_change_audit`: `AFTER INSERT OR UPDATE OR DELETE ON zaven.orders FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id', 'notes')` (enmascara `notes` como `"[redacted]"` en `audit.change_log` desde el alta — `FR-012`, `FR-016`).

---

### 2.3 Tabla `zaven.order_items` (Instantánea Histórica Inmutable)

Congela el detalle comercial exacto de cada variante al instante del checkout (`FR-004` / `CHK016`). Es estrictamente `append-only` (inmutable tras `INSERT`).

| Columna | Tipo PostgreSQL | Nulabilidad | Descripción y Regla de Dominio |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY` | PK interna (`pk_order_items`). |
| `order_id` | `bigint` | `NOT NULL` | FK hacia `zaven.orders(id) ON DELETE RESTRICT`. |
| `variant_id` | `bigint` | `NOT NULL` | FK hacia `zaven.product_variants(id) ON DELETE RESTRICT` (impide borrar variantes con historial comercial). |
| `line_number` | `smallint` | `NOT NULL` | Posición correlativa en el pedido (`1..20`). |
| `sku` | `text` | `NOT NULL` | Instantánea del SKU (`^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`). |
| `product_slug` | `text` | `NOT NULL` | Instantánea del slug de la prenda en el momento de la compra. |
| `product_name` | `text` | `NOT NULL` | Instantánea de la denominación comercial de la prenda (`1..120` car.). |
| `color_code` | `text` | `NOT NULL` | Instantánea del código de color (`2..4` car.). |
| `color_name` | `text` | `NOT NULL` | Instantánea del nombre legible del color (`1..60` car.). |
| `size_code` | `text` | `NOT NULL` | Instantánea del código de talla (`1..4` car.). |
| `size_label` | `text` | `NOT NULL` | Instantánea de la etiqueta de talla (`1..20` car.). |
| `quantity` | `smallint` | `NOT NULL` | Cantidad entera solicitada (`CHECK (quantity BETWEEN 1 AND 10)`). |
| `unit_price_cop` | `bigint` | `NOT NULL` | Precio unitario oficial vigente al crear la orden (`CHECK (unit_price_cop > 0)`). |
| `subtotal_cop` | `bigint` | `NOT NULL` | Subtotal exacto (`CHECK (subtotal_cop = quantity::bigint * unit_price_cop)`). |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Marca temporal de registro. |

#### Restricciones y Triggers sobre `zaven.order_items`

- `uq_order_items_order_id_variant_id`: `UNIQUE (order_id, variant_id)` (impide duplicar la misma variante en dos líneas del mismo pedido).
- `uq_order_items_order_id_line_number`: `UNIQUE (order_id, line_number)`.
- `ck_order_items_line_number_bounds`: `CHECK (line_number BETWEEN 1 AND 20)`.
- `ck_order_items_quantity_bounds`: `CHECK (quantity BETWEEN 1 AND 10)`.
- `ck_order_items_subtotal_exact`: `CHECK (unit_price_cop > 0 AND subtotal_cop = quantity::bigint * unit_price_cop)`.
- `trg_order_items_before_update_prevent_mutation` y `trg_order_items_before_truncate_prevent_mutation`: ejecutan `zaven.tg_prevent_mutation()` garantizando inmutabilidad histórica absoluta frente a cambios posteriores en el catálogo (`FR-004`).

---

## 3. Máquina de Estados del Pedido y Reglas de Inventario

```mermaid
stateDiagram-v2
    [*] --> pending : POST /v1/checkout/whatsapp (stock intacto)
    pending --> confirmed : Admin confirma (SELECT FOR UPDATE + INSERT cart_confirm -qty)
    pending --> cancelled : Admin cancela (0 movimientos de inventario)
    confirmed --> paid : Admin acredita pago (exige payment_status=paid y paid_at)
    confirmed --> fulfilled : Admin marca entregado (0 movimientos adicionales)
    confirmed --> cancelled : Admin cancela (INSERT cart_cancel +qty)
    paid --> fulfilled : Admin marca entregado (0 movimientos adicionales)
    paid --> cancelled : Admin cancela (INSERT cart_cancel +qty)
    fulfilled --> [*]
    cancelled --> [*]
```

### Matriz de Transiciones y Efectos Contables

| Estado Origen | Estado Destino | Válida | Efecto en `inventory_movements` | Regla de Idempotencia / Concurrencia |
| --- | --- | :---: | --- | --- |
| `pending` | `confirmed` | Sí | `INSERT` salida `cart_confirm` (`-qty`) por línea; falla `409 insufficient_stock` con lista completa de déficits si alguna variante tiene `on_hand < qty`. | Si ya está `confirmed` con `expected_version` / clave idempotente coincidente → `200 OK` sin re-descontar; si `cancelled` o versión obsoleta → `409`. |
| `pending` | `cancelled` | Sí | Ninguno (`0` movimientos). | Si ya está `cancelled` con misma intención → `200 OK` no-op; si ya está `confirmed`/`paid`/`fulfilled` con versión obsoleta → `409`. |
| `confirmed` | `paid` | Sí | Ninguno (`0` movimientos). Exige `payment_status = 'paid'` y `paid_at IS NOT NULL`. | Idempotente si ya está `paid`; `409` si versión no coincide o `payment_status != 'paid'`. |
| `confirmed` | `fulfilled` | Sí | Ninguno (`0` movimientos). | Idempotente si ya está `fulfilled`; `409` si ya fue `cancelled`. |
| `confirmed` | `cancelled` | Sí | `INSERT` entrada `cart_cancel` (`+qty`) por línea (`salida + entrada = 0`). | Idempotente si ya fue `cancelled` por la misma operación; nunca duplica `cart_cancel` (verificación en motor + `version`). |
| `paid` | `fulfilled` | Sí | Ninguno (`0` movimientos). | Idempotente si ya está `fulfilled`. |
| `paid` | `cancelled` | Sí | `INSERT` entrada `cart_cancel` (`+qty`) por línea (`salida + entrada = 0`). | Idempotente; nunca duplica `cart_cancel`. |
| `fulfilled` | *(otro estado)* | **No** | Rechazado en motor (`409 invalid_order_transition`). | Reintento `fulfilled → fulfilled` con misma intención retorna `200 OK` no-op. |
| `cancelled` | *(otro estado)* | **No** | Rechazado en motor (`409 invalid_order_transition`). | Reintento `cancelled → cancelled` con misma intención retorna `200 OK` no-op. |
| `paid` / `confirmed` | `pending` / `confirmed` | **No** | Rechazado en motor (`409 invalid_order_transition`). | Prohibida toda transición regresiva (`FR-007`). |

> **Doble blindaje anti-duplicación en libro mayor**: Además del bloqueo `FOR UPDATE` y `version` sobre `zaven.orders`, se añade un índice único parcial en `zaven.inventory_movements`:
> `ux_inventory_movements_order_reason_variant ON zaven.inventory_movements (variant_id, reason, reference) WHERE reason IN ('cart_confirm', 'cart_cancel')`
> Esto hace **matemáticamente imposible** a nivel de motor PostgreSQL insertar dos descuentos `cart_confirm` o dos reintegros `cart_cancel` para el mismo `(variant_id, order_code)` incluso ante errores lógicos de aplicación.

---

## 4. Funciones `SECURITY DEFINER`, Vistas de Integridad y Matriz `GRANT`

1. **`zaven.generate_order_code() RETURNS text`** (`VOLATILE`, `SET search_path = pg_catalog, zaven, pg_temp`): genera `ZVN-XXXXXXXX` derivando entropía criptográfica directamente de `pg_catalog.gen_random_uuid()` nativo de PostgreSQL 16 (sin requerir `pgcrypto`) mapeada al alfabeto de 32 caracteres sin ambiguos (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
2. **`zaven.create_whatsapp_order(p_items jsonb, p_idempotency_key text, p_confirm_price_change boolean) RETURNS jsonb`** (`SECURITY DEFINER`, `SET search_path = pg_catalog, zaven, pg_temp`):
   - Ejecutable por `zaven_web`.
   - Declara `PERFORM set_config('zaven.actor', 'public:checkout', true)` si no hay actor fijado.
   - Si `p_idempotency_key` ya existe en `zaven.orders` con antigüedad `<= 60 seconds`, retorna el resumen público de esa misma orden `pending` sin crear otra (`FR-004`).
   - Valida cardinalidad `1..20` líneas y `1..10` unidades enteras, verifica contra `zaven.v_live_products` + `zaven.product_variants` + `zaven.inventory_levels` que todas las variantes solicitadas estén publicadas, activas y con `on_hand >= quantity` (retornando lista estructurada de SKUs no disponibles sin exponer `on_hand`), verifica si algún `expected_unit_price_cop` difiere de `p.price_cop` cuando `p_confirm_price_change = false` (lanzando `zaven:order_price_changed` o devolviendo el diferencial para actualizar el carrito), e inserta atómicamente `zaven.orders` + `zaven.order_items`.
3. **`zaven.redact_order_notes(p_order_code text) RETURNS boolean`** (`SECURITY DEFINER`, `SET search_path = pg_catalog, zaven, pg_temp`):
   - Ejecutable exclusivamente por `zaven_admin`.
   - Ejecuta `UPDATE zaven.orders SET notes = NULL, notes_redacted_at = now(), version = version + 1 WHERE order_code = p_order_code AND (notes IS NOT NULL OR notes_redacted_at IS NULL)` dejando rastro auditable en `audit.change_log` sin exponer el texto previo (`"[redacted]"`).
4. **Extensión de `zaven.v_admin_integrity_issues`**:
   - Verifica `order_total_mismatch` (`orders.total_cop <> sum(order_items.subtotal_cop)`).
   - Verifica `confirmed_order_missing_movements` (órdenes en `confirmed`/`paid`/`fulfilled` sin asientos `cart_confirm` exactos) y `cancelled_confirmed_order_unbalanced` (órdenes `cancelled` con `cart_confirm` cuya suma `cart_confirm + cart_cancel <> 0`).
5. **Permisos `GRANT` / `REVOKE`**:
   - `REVOKE ALL` sobre `zaven.orders`, `zaven.order_items` y funciones nuevas de `PUBLIC`.
   - `zaven_web`: `GRANT EXECUTE ON FUNCTION zaven.create_whatsapp_order(jsonb, text, boolean) TO zaven_web` (cero acceso directo a tablas de pedidos).
   - `zaven_admin`: `GRANT SELECT, INSERT, UPDATE ON zaven.orders TO zaven_admin` (sin `DELETE`: los pedidos nunca se borran físicamente), `GRANT SELECT, INSERT ON zaven.order_items TO zaven_admin`, `GRANT EXECUTE ON FUNCTION zaven.redact_order_notes(text) TO zaven_admin`.

---

## 5. Esquemas de Almacenamiento en Navegador (Storefront y Modo Demo)

### 5.1 Carrito Público en `localStorage` (`zaven:cart:v1`)

Validado contra esquema cerrado al leer/escribir (rechaza cualquier clave ajena o reservada `__proto__`, `constructor`, `prototype`):

```json
{
  "schema_version": 1,
  "checkout_attempt_key": "bb90e840-e29b-41d4-a716-446655440000",
  "updated_at": "2026-11-24T22:50:00.000Z",
  "items": [
    {
      "sku": "ZVN-DIST-NEG-M",
      "product_slug": "distorsion",
      "product_name": "DISTORSIÓN",
      "color_code": "NEG",
      "color_name": "Negro Asfalto",
      "size_code": "M",
      "size_label": "M",
      "cover_url": "/media/zaven_product_distorsion_front.webp",
      "cover_alt": "Camiseta Distorsión frente",
      "unit_price_cop": 120000,
      "quantity": 2
    }
  ]
}
```

### 5.2 Recuperación Post-Checkout en `sessionStorage` (`zaven:last_order:v1`)

Se guarda al completarse `POST /v1/checkout/whatsapp` y se limpia automáticamente en cuanto el visitante agrega un nuevo artículo al carrito (`FR-004` / `CHK012`):

```json
{
  "schema_version": 1,
  "order_code": "ZVN-7K4M9P2X",
  "total_cop": 240000,
  "whatsapp_url": "https://wa.me/573009876543?text=...",
  "created_at": "2026-11-24T22:51:00.000Z",
  "items": [
    {
      "sku": "ZVN-DIST-NEG-M",
      "product_name": "DISTORSIÓN",
      "color_name": "Negro Asfalto",
      "size_label": "M",
      "quantity": 2,
      "unit_price_cop": 120000,
      "subtotal_cop": 240000
    }
  ]
}
```

### 5.3 Modo Demostración en `sessionStorage` (`zaven_demo_orders`)

Integrado en `DemoStorage` (`frontend/src/lib/demo-storage.ts`) con semillas representativas en estados `pending`, `confirmed`, `paid`, `fulfilled` y `cancelled`, ejecutando descuentos `cart_confirm` y reintegros `cart_cancel` directamente sobre `zaven_demo_inventory_levels` y `zaven_demo_movements` sin tráfico de red externo (`FR-014`).
