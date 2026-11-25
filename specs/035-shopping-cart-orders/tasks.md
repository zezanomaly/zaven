---

description: "Lista ejecutable de tareas ordenada por dependencias e historias de usuario para 035-shopping-cart-orders"
---

# Tasks: Carrito de Compras Integrado, Checkout por WhatsApp y Gestión Administrativa de Pedidos

**Input**: Documentos de diseño en `/specs/035-shopping-cart-orders/`
**Prerequisites**: `plan.md` (requerido), `spec.md` (requerido), `research.md`, `data-model.md`, `contracts/` (`public-checkout-api.yaml`, `admin-orders-api.yaml`, `whatsapp-order-deeplink.md`), `quickstart.md`

**Tests (Obligatorios por Constitución ZAVEN `v1.3.0` — Principio II TDD y `US-001`)**: Todas las fases fundacionales y de historias de usuario siguen estrictamente el ciclo **Red → Green → Refactor**. Las pruebas DEBEN escribirse primero y fallar por la causa esperada antes de implementar el código productivo.

**Organization**: Tareas agrupadas por Historia de Usuario (`US1`–`US5`) para permitir implementación, validación e incremento de valor independiente (MVP inicial = Fase 1 + Fase 2 + Fase 3 `US1`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas).
- **[Story]**: Historia de usuario asociada (`[US1]` a `[US5]`); se omite en Setup, Foundational y Polish.
- Todas las tareas especifican rutas exactas del repositorio y citan literalmente las restricciones de `data-model.md` y `contracts/`.

## Path Conventions

- **Base de datos**: `backend/db/migrations/` y `backend/db/audit/`
- **Backend API**: `backend/api/app/` y `backend/api/openapi.json`
- **Pruebas adversariales**: `tests/adversarial/`
- **Frontend (Storefront y Backoffice)**: `frontend/src/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Crear y aplicar la migración versionada PostgreSQL 16 (`0015_orders`), sincronizar el snapshot de esquema (`check_drift.sh`), declarar contratos de tipos TypeScript y registrar la hoja de estilos modular del carrito respetando el límite constitucional de `global.css`.

- [X] T001 Create versioned PostgreSQL 16 migration in `backend/db/migrations/0015_orders.up.sql` extending `zaven.inventory_movements` (`ck_inventory_movements_reason_valid` `CHECK (reason IN ('initial_stock', 'restock', 'adjustment', 'write_off', 'cart_confirm', 'cart_cancel'))`, `ck_inventory_movements_reason_matches_sign` with `cart_confirm` `< 0` and `cart_cancel` `> 0`, `ix_inventory_movements_reference`, and `ux_inventory_movements_order_reason_variant ON zaven.inventory_movements (variant_id, reason, reference) WHERE reason IN ('cart_confirm', 'cart_cancel')`), creating `zaven.orders` (`id bigint GENERATED ALWAYS AS IDENTITY`, `public_id uuid NOT NULL DEFAULT gen_random_uuid()`, `order_code text NOT NULL` `CHECK (order_code ~ '^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$')`, `user_public_id uuid NULL`, `status text NOT NULL DEFAULT 'pending'` `CHECK (status IN ('pending', 'confirmed', 'paid', 'fulfilled', 'cancelled'))`, `payment_method text NOT NULL DEFAULT 'whatsapp'` `CHECK (payment_method IN ('whatsapp', 'stripe', 'mercadopago'))`, `payment_status text NOT NULL DEFAULT 'pending'` `CHECK (payment_status IN ('pending', 'paid', 'failed'))`, `payment_intent_id text NULL` `CHECK (payment_intent_id IS NULL OR char_length(btrim(payment_intent_id)) BETWEEN 1 AND 255)`, `paid_at timestamptz NULL`, `total_cop bigint NOT NULL` `CHECK (total_cop > 0)`, `item_count smallint NOT NULL` `CHECK (item_count BETWEEN 1 AND 20)`, `notes text NULL` `CHECK (notes IS NULL OR char_length(notes) <= 1000)`, `notes_redacted_at timestamptz NULL`, `checkout_idempotency_key text NULL` `CHECK (checkout_idempotency_key IS NULL OR checkout_idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$')`, `version integer NOT NULL DEFAULT 1` `CHECK (version >= 1)`, `ck_orders_paid_status_consistency` `CHECK (status <> 'paid' OR (payment_status = 'paid' AND paid_at IS NOT NULL))`, `ck_orders_payment_paid_requires_paid_at` `CHECK (payment_status <> 'paid' OR paid_at IS NOT NULL)`, indexes `ix_orders_created_at_desc` and `ix_orders_status_created_at_desc`, triggers `trg_orders_before_update_set_updated_at`, `trg_orders_before_update_immutable_identity`, `trg_orders_before_update_state_machine`, and `trg_orders_after_change_audit` executing `audit.tg_log_change('id', 'notes')`), creating append-only `zaven.order_items` (`line_number BETWEEN 1 AND 20`, `quantity BETWEEN 1 AND 10`, `unit_price_cop > 0`, `subtotal_cop = quantity::bigint * unit_price_cop`, `uq_order_items_order_id_variant_id`, `ON DELETE RESTRICT` FKs, and `tg_prevent_mutation()`), defining `zaven.generate_order_code()` (deriving cryptographic entropy directly from native `pg_catalog.gen_random_uuid()` without requiring `pgcrypto`), `SECURITY DEFINER` `zaven.create_whatsapp_order(jsonb, text, boolean)` and `zaven.redact_order_notes(text)` (`SET search_path = pg_catalog, zaven, pg_temp`), extending `zaven.v_admin_integrity_issues`, adding Spanish `COMMENT ON`, and setting `REVOKE`/`GRANT` for `zaven_web` and `zaven_admin`
- [X] T002 [P] Create clean rollback migration in `backend/db/migrations/0015_orders.down.sql` restoring `zaven.v_admin_integrity_issues` and `zaven.inventory_movements` constraints and dropping `zaven.redact_order_notes`, `zaven.create_whatsapp_order`, `zaven.generate_order_code`, `zaven.order_items`, and `zaven.orders` for dev/test environments
- [X] T003 Apply migration `0015_orders.up.sql` via `bash backend/scripts/migrate.sh`, update schema audit snapshot `backend/db/audit/expected_schema.json` via `bash backend/scripts/check_drift.sh --update`, and confirm zero differences with `bash backend/scripts/check_drift.sh`
- [X] T004 [P] Define immutable TypeScript contracts (`OrderStatus`, `PaymentMethod`, `PaymentStatus`, `CartItem`, `ShoppingCartState`, `LastOrderRecovery`, `CartLineIn`, `CartValidateOut`, `WhatsAppCheckoutIn`, `WhatsAppCheckoutOut`, `AdminOrderSummaryOut`, `AdminOrderDetailOut`, `StockDeficitItem`) in `frontend/src/types/orders.ts` and add `'orders'` to `AuditedTable` in `frontend/src/types/api.ts`
- [X] T005 [P] Create semantic-token component styles for cart badge, slide-over drawer, price-change banner, and responsive `360px`/`768px`/`1280px+` layouts with `--min-touch-target: 44px` and `prefers-reduced-motion: reduce` in `frontend/src/styles/components/cart.css`, and register `@import './components/cart.css' layer(components);` in `frontend/src/styles/global.css` (maintaining `<= 80` lines)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Construir el constructor puro de enlaces RFC 3986 en COP, los esquemas Pydantic v2 estrictos, el mapeo de errores PostgreSQL, el limitador de tasa público y la capa compartida de Modo Demostración.

**⚠️ CRITICAL**: Ninguna historia de usuario puede comenzar hasta completar esta fase.

### Tests Fundacionales (TDD — Escribir y verificar fallo RED primero) ⚠️

- [X] T006 [P] Write failing unit and contract tests in `backend/api/app/services/whatsapp_checkout.test.py` validating `format_cop_thousands` (integer dot thousands separator, no decimals), `normalize_colombian_whatsapp_phone` (`573XXXXXXXXX` or fallback `573009876543`), `build_order_whatsapp_message` (4-block invariant order and deterministic product-name truncation keeping encoded URI `<= 2000` chars), RFC 3986 percent-encoding of `&`, `%`, `#`, `+`, `"`, `ñ`, and tildes, and `order_code` regex `^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$`

### Implementación Fundacional (GREEN)

- [X] T007 Implement pure WhatsApp URI/message builder, integer COP formatter, and official `contacto` phone resolver (querying `zaven.v_public_storefront_pages` with automatic fallback to `573009876543`) in `backend/api/app/services/whatsapp_checkout.py` making `T006` pass
- [X] T008 [P] Create strict Pydantic v2 schemas (`In(extra="forbid", str_strip_whitespace=True)` and `Out(frozen=True, extra="forbid")`) in `backend/api/app/schemas_orders.py` for `CartLineIn` (`sku` `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`, `quantity` `ge=1, le=10`, `expected_unit_price_cop` `ge=1`), `CartValidateIn` (`items` `min_length=1, max_length=20`), `CartValidateOut`, `WhatsAppCheckoutIn` (`checkout_idempotency_key` `^[A-Za-z0-9_-]{16,128}$`, `confirm_price_change: bool = False`, `website: str | None = Field(None, max_length=200)`, `items` `1..20`), `WhatsAppCheckoutOut` (`whatsapp_url` `max_length=2000`), `OrderConfirmIn` (`expected_version` `ge=1`, `notes` `max_length=1000`), `OrderTransitionIn` (`target_status: Literal['paid', 'fulfilled', 'cancelled']`, `expected_version` `ge=1`, `payment_status`, `payment_intent_id` `max_length=255`, `notes` `max_length=1000`), `OrderNotesPatchIn`, `AdminOrderPageOut`, `AdminOrderDetailOut`, `StockDeficitItem`, and `OrderRedactNotesOut`, and extend `MovementReason` in `backend/api/app/schemas_admin.py` with `'cart_confirm'` and `'cart_cancel'`
- [X] T009 Map PostgreSQL constraint and `zaven:*` domain errors (`ck_orders_paid_status_consistency`, `ck_orders_payment_paid_requires_paid_at`, `ux_inventory_movements_order_reason_variant`, `zaven:order_price_changed`, `zaven:order_items_unavailable`, `zaven:invalid_order_transition`) to typed `ApiError` responses in `backend/api/app/errors.py`
- [X] T010 Initialize `app.state.checkout_limiter = RateLimiter(limit=5, window_s=60.0)` in `backend/api/app/main.py`
- [X] T011 [P] Extend `frontend/src/lib/whatsapp.ts` with `buildProductInquiryWhatsAppLink` (secondary product inquiry without order creation) and `buildOrderWhatsAppLink` (4-block order message aligned with `specs/035-shopping-cart-orders/contracts/whatsapp-order-deeplink.md`)
- [X] T012 [P] Add representative sample orders across all 5 states (`pending`, `confirmed`, `paid`, `fulfilled`, `cancelled`) in `frontend/src/lib/demo-seeds.ts` and implement isolated Demo Mode order persistence (`zaven_demo_orders` simulating `cart_confirm` `-qty` and `cart_cancel` `+qty` on `zaven_demo_inventory_levels`/`zaven_demo_movements`, optimistic `version` checks, and `notes: "[redacted]"` audit masking) in `frontend/src/lib/demo-storage.ts`

**Checkpoint**: Infraestructura de base de datos, contratos tipados, constructor RFC 3986, limitador anti-abuso y Modo Demo listos; las historias de usuario pueden iniciarse.

---

## Phase 3: User Story 1 - Selección de Prendas y Carrito Persistente en la Tienda Online (Priority: P1) 🎯 MVP

**Goal**: Entregar un carrito de compras persistente, privado y sincronizado entre pestañas en la tienda online, accesible globalmente desde la cabecera y desde las fichas de producto (en coexistencia jerárquica con el enlace secundario de consulta por WhatsApp).

**Independent Test**: Navegar a `/productos/{slug}` en dos pestañas, verificar que "Agregar al carrito" es la acción principal y "Consultar dudas por WhatsApp" es secundaria sin crear orden, agregar variantes (`1..10` unidades, hasta `20` líneas), comprobar sincronización instantánea en la segunda pestaña y tras recargar el navegador, ajustar/eliminar/vaciar artículos y verificar subtotales y total enteros en COP con `0` exposición de IDs numéricos o `on_hand`.

### Tests for User Story 1 (TDD — RED primero) ⚠️

- [X] T013 [P] [US1] Write failing unit and `fast-check` property-based tests (`numRuns: process.env.CI ? 10000 : 2000`) in `frontend/src/tests/cart-store.test.ts` validating `addItem`, line consolidation by `sku`, `updateQuantity` (`1..10` integer cap), `20` distinct lines cap, `removeItem`, `clearCart`, exact integer COP subtotals/total, closed-schema hydration rejecting `__proto__`/`constructor`/`prototype`/unknown keys, clean reset on corrupted `localStorage` (`zaven:cart:v1`), live multi-tab `storage` event sync, and absence of numeric IDs or `on_hand`
- [X] T014 [P] [US1] Write failing UI and accessibility tests in `frontend/src/tests/cart-drawer-a11y.test.ts` validating hierarchical CTA coexistence in `VariantSelector`, live badge counter updates, keyboard focus trap inside `CartDrawer`, `Escape` close restoring focus to trigger, 4 UI states (`loading`, `success`, `empty`, `error`), `44x44px` touch targets, and `prefers-reduced-motion`

### Implementation for User Story 1

- [X] T015 [US1] Implement immutable reactive cart store (`addItem`, `updateQuantity`, `removeItem`, `clearCart`, `applyServerValidation`, `saveLastOrderRecovery`, `getLastOrderRecovery`, closed-schema validator, `localStorage` `zaven:cart:v1` persistence with graceful fallback, and `window` `storage` multi-tab sync) in `frontend/src/lib/cart-store.ts` making `T013` pass
- [X] T016 [P] [US1] Update `frontend/src/components/public/VariantSelector.astro` to render `"Agregar al carrito"` (`min-height: 52px >= 44px`) as the primary CTA whenever `availability_status` is `'available'`, `'low_stock'`, or `'in_stock'` (blocking only `'sold_out'` / `'out_of_stock'`) alongside `"Consultar dudas por WhatsApp"` as a discrete secondary informational link (`buildProductInquiryWhatsAppLink`), keeping sold-out restock behavior intact
- [X] T017 [P] [US1] Add global cart trigger button with live unit-count badge (`min-width/min-height >= 44px`, `aria-expanded`, `aria-controls="cart-drawer"`) to `frontend/src/components/public/Header.astro` and `frontend/src/components/public/LiquidHeaderCapsule.astro`
- [X] T018 [US1] Create accessible slide-over cart component `frontend/src/components/public/CartDrawer.astro` (displaying cover image, product name, color, size, `1..10` quantity controls, remove/clear actions, integer COP subtotals/total, empty state CTA to `/colecciones`, focus trap, and `Escape` focus restoration) and mount it in `frontend/src/layouts/PublicLayout.astro` making `T014` pass

**Checkpoint**: User Story 1 (MVP de Storefront) es 100% funcional y verificable de forma independiente.

---

## Phase 4: User Story 2 - Finalización de Compra por WhatsApp y Registro de Pedido Pendiente (Priority: P1)

**Goal**: Validar autoritativamente precios y disponibilidad en el servidor, crear un único pedido `pending` con referencia `ZVN-XXXXXXXX` e instantánea histórica `OrderItem` sin reservar stock, y abrir el enlace oficial de WhatsApp con recuperación post-recarga.

**Independent Test**: Armar un carrito válido y pulsar "Finalizar por WhatsApp"; comprobar creación de pedido `pending` (`ZVN-XXXXXXXX`), `on_hand` intacto, vaciado del carrito activo, recuperación del resumen y enlace desde `sessionStorage` al recargar la página, bloqueo con confirmación explícita ante cambio de precio (`409 price_changed`) y rechazo `429` ante ráfagas `> 5 req/min`.

### Tests for User Story 2 (TDD — RED primero) ⚠️

- [X] T019 [P] [US2] Write failing PostgreSQL integration and contract tests in `backend/api/app/routers/public/orders.test.py` covering `POST /v1/cart/validate` and `POST /v1/checkout/whatsapp`: `201` creation with `ZVN-XXXXXXXX`, `Cache-Control: no-store, private`, untouched `inventory_levels.on_hand`, `audit.change_log` actor `'public:checkout'`, `order_items` immutability against subsequent catalog price/name edits, `409 price_changed` when `confirm_price_change=false`, `409 items_unavailable` when unpublished or `on_hand < quantity` (zero `on_hand` leaked), `200` idempotent replay within 60s via `checkout_idempotency_key`, `website` honeypot rejection, and `429 rate_limited` via `trusted_proxies`
- [X] T020 [P] [US2] Extend `frontend/src/tests/cart-drawer-a11y.test.ts` with failing checkout flow tests covering button disabling while in-flight, `409 price_changed` confirmation banner updating visible cart prices, preserving cart intact on `409 items_unavailable` or network error, clearing active cart on `201`, and restoring `ZVN-XXXXXXXX` + WhatsApp reopen CTA from `sessionStorage` (`zaven:last_order:v1`) across page reload until a new item is added

### Implementation for User Story 2

- [X] T021 [US2] Implement public router `backend/api/app/routers/public/orders.py` (`POST /v1/cart/validate` via `db.web()` and `POST /v1/checkout/whatsapp` via `db.web(read_only=False)` invoking `zaven.create_whatsapp_order` and `whatsapp_checkout.py`, enforcing `checkout_limiter` with `client_ip`, `website` honeypot check, and `Cache-Control: no-store, private`) and register it in `backend/api/app/routers/public/__init__.py` making `T019` pass
- [X] T022 [P] [US2] Add `validateCart` (`POST /v1/cart/validate`) and `createWhatsAppCheckout` (`POST /v1/checkout/whatsapp` with `cache: 'no-store'`) methods in `frontend/src/lib/public-api.ts`
- [X] T023 [US2] Integrate checkout submission, accessible hidden `website` honeypot (`aria-hidden="true" tabindex="-1"`), `checkout_idempotency_key` management, `409 price_changed` buyer confirmation step, network/availability error preservation, and `sessionStorage` (`zaven:last_order:v1`) confirmation view with reopen WhatsApp button in `frontend/src/components/public/CartDrawer.astro` making `T020` pass

**Checkpoint**: User Stories 1 y 2 completan la conversión pública de extremo a extremo hacia pedidos `pending` y WhatsApp.

---

## Phase 5: User Story 3 - Confirmación Administrativa de Ventas y Descuento Atómico de Inventario (Priority: P1)

**Goal**: Permitir al operador administrativo listar, filtrar y buscar pedidos por `ZVN-XXXXXXXX` y confirmar atómicamente ventas acordadas descontando inventario vía `cart_confirm` en el libro mayor con bloqueo anti-deadlocks, reporte completo de déficits e idempotencia.

**Independent Test**: Autenticarse en `/admin/orders`, buscar un pedido `pending` por `ZVN-XXXXXXXX`, confirmarlo verificando paso a `confirmed`, descuento exacto en `inventory_levels` vía asiento `cart_confirm` en `inventory_movements`, registro en `audit.change_log`, respuesta `200` idempotente al repetir clic y rechazo `409 insufficient_stock` con todos los déficits sin alterar estado ni `version` cuando falta stock.

### Tests for User Story 3 (TDD — RED primero) ⚠️

- [X] T024 [P] [US3] Write failing PostgreSQL integration tests in `backend/api/app/routers/admin/orders.test.py` covering RBAC (`401` without valid `zaven_admin_session`), `GET /admin/v1/orders` (`created_at DESC`, `limit=20`, `status` filter, case-insensitive `q` search on `order_code`), `GET /admin/v1/orders/{order_code}`, `PATCH /admin/v1/orders/{order_code}/confirm` (`pending → confirmed`, `version + 1`, `cart_confirm` `-qty` movements, operator audit trail), multi-line rollback listing all `deficits` (`sku`, `product_name`, `color_name`, `size_label`, `requested_qty`, `available_qty`) keeping `status='pending'` and `version=1`, idempotent retry returning `200` with zero extra movements, and simultaneous confirmation contention on `on_hand=1` (`1` confirmed, `1` rejected `409`, `on_hand=0`)
- [X] T025 [P] [US3] Write failing Vitest controller tests in `frontend/src/scripts/orders.test.ts` covering paginated table (`20` per page), `status` filter, `ZVN-XXXXXXXX` search, 4 UI states (`loading`, `success`, `empty`, `error`), confirm action, multi-line stock deficit table display, concurrency conflict notice, and Demo Mode confirmation updating demo stock

### Implementation for User Story 3

- [X] T026 [US3] Implement `list_admin_orders` (`ORDER BY o.created_at DESC, o.id DESC LIMIT %s OFFSET %s`), `get_admin_order_detail` (joining `order_items`, `inventory_movements`, and `audit.change_log`), and `confirm_order` (locking order `FOR UPDATE`, locking `inventory_levels` in deterministic `ORDER BY l.variant_id FOR UPDATE`, collecting all deficits, inserting `cart_confirm` `-qty` rows with `reference=order_code` `1..120` chars and `note` `1..500` chars, and distinguishing idempotency vs `version_conflict`) using `%s` parameters and `RETURNING` in `backend/api/app/services/orders_service.py`
- [X] T027 [US3] Implement `GET ""`, `GET "/{order_code}"`, and `PATCH "/{order_code}/confirm"` in `backend/api/app/routers/admin/orders.py` (`Depends(require_admin)`, `async with db.admin(actor.audit_name)`, `Cache-Control: no-store`) and register it in `backend/api/app/routers/admin/__init__.py` making `T024` pass
- [X] T028 [P] [US3] Add `getOrders`, `getOrderDetail`, and `confirmOrder` client methods (with transparent `DemoStorage` routing) in `frontend/src/lib/api.ts` and add sidebar navigation item **"Pedidos"** (`/admin/orders`, `activeNav="orders"`) in `frontend/src/layouts/AdminLayout.astro`
- [X] T029 [US3] Create admin orders page `frontend/src/pages/admin/orders.astro` and controller `frontend/src/scripts/orders.ts` implementing paginated list (`20` per page), `status` filter, `ZVN-XXXXXXXX` search, detail drawer/modal, `"Confirmar pedido"` action, multi-line deficit alert breakdown, and 4 UI states making `T025` pass

**Checkpoint**: El flujo central `Storefront → WhatsApp → Confirmación Admin → Libro de Inventario` opera de forma atómica e idempotente.

---

## Phase 6: User Story 4 - Cobro, Entrega, Cancelación Condicional y Cumplimiento de Privacidad (Priority: P2)

**Goal**: Completar el ciclo administrativo posterior (`fulfilled`, `cancelled` con reintegro condicional desde `confirmed` o `paid`), la edición auditada de notas operativas (`<= 1000` caracteres, texto plano escapado) y la anonimización irreversible de notas bajo la Ley 1581 de 2012.

**Independent Test**: Cancelar un pedido `pending` (`0` movimientos), cancelar pedidos en `confirmed` y en `paid` (verificando asiento `cart_cancel` `+qty` y conservación `salida + entrada = 0`), marcar otro pedido como `fulfilled`, editar una nota en un pedido cerrado y ejecutar `"Anonimizar notas"` comprobando `notes = null`, `notes_redacted_at` asignado y `"notes": "[redacted]"` en `audit.change_log`.

### Tests for User Story 4 (TDD — RED primero) ⚠️

- [X] T030 [P] [US4] Extend `backend/api/app/routers/admin/orders.test.py` with failing PostgreSQL integration tests for `PATCH /admin/v1/orders/{order_code}/status` (`pending → cancelled` with `0` movements; `confirmed → cancelled` and `paid → cancelled` inserting `cart_cancel` `+qty` restoring exact stock; `confirmed | paid → fulfilled`; `409 invalid_order_transition` on backward transitions from `paid` or terminal `fulfilled`/`cancelled`; atomic rollback preserving `version`), `PATCH /admin/v1/orders/{order_code}/notes` (`<= 1000` chars allowed even on closed orders, `"notes": "[redacted]"` in `audit.change_log`), and `POST /admin/v1/orders/{order_code}/redact-notes` (`zaven.redact_order_notes` setting `notes=NULL` and `notes_redacted_at` while keeping totals/inventory intact)
- [X] T031 [P] [US4] Extend `frontend/src/scripts/orders.test.ts` with failing Vitest tests for `fulfilled`/`cancelled` transitions, stock-restoration confirmation prompt when cancelling `confirmed`/`paid` orders, safe DOM text rendering of `notes` (zero `innerHTML` anti-XSS), editing notes on closed orders (`<= 1000` chars counter), and `"Anonimizar notas (Habeas Data)"` modal in live and Demo Mode

### Implementation for User Story 4

- [X] T032 [US4] Implement `transition_order_status` (enforcing state machine, conditional `cart_cancel` `+qty` ledger insertion when cancelling from `confirmed` or `paid`, and atomic rollback), `update_order_notes`, and `redact_order_notes` in `backend/api/app/services/orders_service.py`, and expose `PATCH "/{order_code}/status"`, `PATCH "/{order_code}/notes"`, and `POST "/{order_code}/redact-notes"` in `backend/api/app/routers/admin/orders.py` making `T030` pass
- [X] T033 [P] [US4] Add `transitionOrderStatus`, `updateOrderNotes`, and `redactOrderNotes` methods (with `DemoStorage` routing) in `frontend/src/lib/api.ts`
- [X] T034 [US4] Add UI actions and confirmation modals for `"Marcar Completado"`, `"Cancelar Pedido"` (with conditional stock-restoration notice), plain-text `notes` editor (`<= 1000` character counter, deterministic `textContent` rendering), and `"Anonimizar notas (Ley 1581)"` in `frontend/src/pages/admin/orders.astro` and `frontend/src/scripts/orders.ts` making `T031` pass

**Checkpoint**: Gestión completa de ciclo de vida, reintegro contable exacto y cumplimiento de Habeas Data operativos.

---

## Phase 7: User Story 5 - Estructura de Pedido Preparada para Futuras Pasarelas de Pago (Priority: P3)

**Goal**: Gestionar y presentar los atributos comerciales de pago desacoplados (`payment_method`, `payment_status`, `payment_intent_id`, `paid_at`) garantizando consistencia estricta con el estado operativo `paid` sin introducir flujos especulativos de pasarela en línea.

**Independent Test**: Crear una orden por WhatsApp verificando `payment_method='whatsapp'`, `payment_status='pending'`, `payment_intent_id=null` y `paid_at=null`; acreditar el pago en `/admin/orders` verificando transición sincronizada a `status='paid'`, `payment_status='paid'` y `paid_at` poblado, y comprobar rechazo `409 payment_status_mismatch` ante combinaciones contradictorias.

### Tests for User Story 5 (TDD — RED primero) ⚠️

- [X] T035 [P] [US5] Extend `backend/api/app/routers/admin/orders.test.py` with failing tests validating default `OrderPaymentInfo` values on checkout, automatic `payment_status='paid'` and `paid_at` assignment when transitioning `confirmed → paid`, optional `payment_intent_id` (`1..255` chars), and `409 payment_status_mismatch` rejection when attempting `status='paid'` with `payment_status` in `('pending', 'failed')`

### Implementation for User Story 5

- [X] T036 [US5] Enforce `OrderPaymentInfo` synchronization (`status='paid'` ↔ `payment_status='paid'` + `paid_at IS NOT NULL`) and optional `payment_intent_id` persistence in `backend/api/app/services/orders_service.py` making `T035` pass
- [X] T037 [US5] Render decoupled payment panel (`payment_method`, `payment_status` badge, `payment_intent_id`, `paid_at`) and `"Registrar Pago"` workflow in `frontend/src/pages/admin/orders.astro`, `frontend/src/scripts/orders.ts`, and `frontend/src/scripts/orders.test.ts`

**Checkpoint**: Las 5 historias de usuario están completas y son verificables de manera independiente.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Certificar resiliencia adversarial (`QG-7`), sincronización documental y de contrato OpenAPI (`QG-6`), análisis estático/build (`QG-3`, `QG-4`) y estabilidad en 3 corridas consecutivas (`QG-2`).

- [X] T038 [P] Implement Hypothesis property-based adversarial suite in `tests/adversarial/test_orders_inventory_invariants.py` (supporting `adversarial-ci` profile `max_examples >= 10000`, `deadline=None`, `suppress_health_check=[HealthCheck.too_slow]`) asserting `on_hand >= 0`, `cart_confirm + cart_cancel == 0`, integer COP exactness (`subtotal == qty * unit_price`, `total == sum(subtotals)`), lossless RFC 3986 encoding `<= 2000` chars, and `0` rows in `zaven.v_admin_integrity_issues`
- [X] T039 [P] Regenerate `backend/api/openapi.json` via `python backend/api/scripts/export_openapi.py` and update architecture/endpoint documentation in `README.md` and `AGENT.md`
- [X] T040 Execute schema drift, contract, typing, and production build gates (`bash backend/scripts/check_drift.sh`, `python backend/api/scripts/export_openapi.py --check`, `pyright backend/api`, `npm run check --prefix frontend`, `npm run build --prefix frontend`)
- [X] T041 Execute 3 consecutive clean runs of backend `pytest` (including `tests/adversarial/test_orders_inventory_invariants.py`), frontend `npm test --prefix frontend`, mutation resilience verification (`mutmut` on `backend/api/app/services/orders_service.py` reported under Constitution Principle II empirical taxonomy `(1)..(4)`), and the end-to-end validation scenarios in `specs/035-shopping-cart-orders/quickstart.md` confirming 100% pass rate and 0 false positives

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    P1["Phase 1: Setup (T001-T005)"] --> P2["Phase 2: Foundational (T006-T012)"]
    P2 --> US1["Phase 3: US1 - Carrito Storefront (T013-T018) 🎯 MVP"]
    P2 --> US3["Phase 5: US3 - Confirmación Admin e Inventario (T024-T029)"]
    US1 --> US2["Phase 4: US2 - Checkout WhatsApp y Orden Pending (T019-T023)"]
    US3 --> US4["Phase 6: US4 - Entrega, Cancelación y Habeas Data (T030-T034)"]
    US3 --> US5["Phase 7: US5 - Atributos de Pago Desacoplados (T035-T037)"]
    US2 --> P8["Phase 8: Polish & Adversarial Gate (T038-T041)"]
    US4 --> P8
    US5 --> P8
```

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas; `T001`→`T003` aplican `0015_orders` mientras `T002`, `T004` y `T005` corren en paralelo.
- **Foundational (Phase 2)**: Depende de Phase 1 y **bloquea** todas las historias de usuario.
- **User Story 1 (`P1` — Phase 3)**: Puede iniciar apenas termina Phase 2; entrega el MVP funcional en Storefront sin depender de otras historias.
- **User Story 2 (`P1` — Phase 4)**: Su backend (`T019`, `T021`, `T022`) puede desarrollarse en paralelo tras Phase 2; la integración UI en `CartDrawer.astro` (`T023`) se conecta sobre `T018` (`US1`).
- **User Story 3 (`P1` — Phase 5)**: Puede desarrollarse en paralelo con `US1`/`US2` tras Phase 2 (archivos `admin/orders.*` y `orders_service.py` independientes del Storefront).
- **User Story 4 (`P2` — Phase 6)** y **User Story 5 (`P3` — Phase 7)**: Extienden el servicio y vista administrativa creados en `US3`; pueden ejecutarse secuencialmente (`US4 → US5`) o coordinadas tras `T029`.
- **Polish (Phase 8)**: Se ejecuta al completar `US1`–`US5`.

---

## Parallel Execution Examples

### User Story 1 (MVP Storefront)

```bash
# 1. Lanzar pruebas TDD en paralelo (RED):
Task T013: "Write failing unit and fast-check tests in frontend/src/tests/cart-store.test.ts"
Task T014: "Write failing UI and a11y tests in frontend/src/tests/cart-drawer-a11y.test.ts"

# 2. Tras T015 (cart-store.ts), lanzar integraciones de islas en paralelo:
Task T016: "Update VariantSelector.astro with primary Add-to-Cart + secondary inquiry link"
Task T017: "Add global cart badge trigger in Header.astro and LiquidHeaderCapsule.astro"
```

### User Story 2 + User Story 3 en Paralelo (Backend Público vs. Backoffice Admin)

```bash
# Mientras un desarrollador/agente implementa Checkout Público (US2):
Task T019: "Write failing PostgreSQL checkout tests in backend/api/app/routers/public/orders.test.py"
Task T021: "Implement public router in backend/api/app/routers/public/orders.py"

# Otro desarrollador/agente implementa Confirmación Admin e Inventario (US3) sin colisión de archivos:
Task T024: "Write failing PostgreSQL admin order tests in backend/api/app/routers/admin/orders.test.py"
Task T026: "Implement orders_service.py (confirm_order with ORDER BY variant_id FOR UPDATE)"
```

---

## Implementation Strategy

### MVP First (User Story 1 → User Story 2 → User Story 3)

1. Completar **Phase 1: Setup** (`T001`–`T005`) y **Phase 2: Foundational** (`T006`–`T012`).
2. Completar **Phase 3: User Story 1** (`T013`–`T018`) → **Validar independientemente** el carrito persistente, multi-pestaña y accesible en Storefront.
3. Completar **Phase 4: User Story 2** (`T019`–`T023`) → **Validar independientemente** la creación protegida de pedidos `pending` y el enlace oficial de WhatsApp.
4. Completar **Phase 5: User Story 3** (`T024`–`T029`) → **Validar independientemente** el cierre comercial administrativo con descuento atómico en el libro mayor de inventario (núcleo P1 completo).

### Incremental Delivery (`P2` y `P3` + Compuerta Adversarial)

5. Añadir **Phase 6: User Story 4** (`T030`–`T034`) para habilitar entregas, cancelaciones con reintegro condicional desde `confirmed`/`paid` y anonimización Ley 1581.
6. Añadir **Phase 7: User Story 5** (`T035`–`T037`) para completar el panel y sincronización de pagos desacoplados.
7. Cerrar con **Phase 8: Polish** (`T038`–`T041`) superando las 7 compuertas constitucionales (`QG-1` a `QG-7`).
