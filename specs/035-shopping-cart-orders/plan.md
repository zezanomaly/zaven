# Implementation Plan: Carrito de Compras Integrado, Checkout por WhatsApp y Gestión Administrativa de Pedidos

**Branch**: `035-shopping-cart-orders` | **Date**: 2026-11-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/035-shopping-cart-orders/spec.md`

## Summary

Implementar de extremo a extremo el flujo comercial de carrito de compras, cierre asistido por WhatsApp y gestión administrativa de pedidos sincronizada con el libro mayor inmutable de inventario (**Storefront Astro 5 → Backend FastAPI → PostgreSQL 16 ← Backoffice Administrativo**):

1. **Carrito persistente, privado y multi-pestaña en Storefront**: Almacén reactivo inmutable (`cart-store.ts` sobre `createStateStore`) persistido en `localStorage` (`zaven:cart:v1`) con validación de esquema cerrado anti-contaminación, cotas `1..10` unidades por variante y `1..20` líneas por pedido, sincronización instantánea vía evento `storage`, recuperación post-checkout en `sessionStorage` (`zaven:last_order:v1`), cajón accesible (`CartDrawer.astro` con atrapamiento/retorno de foco y cierre `Escape`) y coexistencia jerárquica en `VariantSelector.astro` ("Agregar al carrito" primario + consulta informativa secundaria).
2. **Checkout público blindado de mínimo privilegio (`/v1/checkout/whatsapp`)**: Función `SECURITY DEFINER` `zaven.create_whatsapp_order` ejecutada por `zaven_web` sin acceso directo a tablas de órdenes, recálculo entero exclusivo con precios vigentes del servidor, confirmación explícita ante cambios de precio (`409 price_changed`), deduplicación de ráfagas (`checkout_idempotency_key` en ventana de 60 s), limitador de tasa anti-spoofing (`5 req/min`) + señuelo accesible `website`, generación de referencia no predecible `ZVN-XXXXXXXX` y enlace RFC 3986 (`<= 2.000` caracteres) dirigido al WhatsApp oficial publicado en **Contacto** (con respaldo institucional automático).
3. **Máquina de 5 estados e inventario transaccional append-only (`/admin/v1/orders`)**: Migración `0015_orders` con tablas `zaven.orders` y `zaven.order_items` (instantánea histórica inmutable), extensión de `zaven.inventory_movements` con motivos `cart_confirm` (`-qty`) y `cart_cancel` (`+qty`), índice único parcial anti-doble afectación, bloqueo determinista `ORDER BY variant_id FOR UPDATE` anti-deadlocks, reporte completo de variantes deficitarias, soporte de **Pagado** sincronizado con `payment_status`/`paid_at` y reintegro condicional desde **Confirmado** o **Pagado**.
4. **Gobernanza, Auditoría y Habeas Data (Ley 1581)**: Trigger `audit.tg_log_change('id', 'notes')` que enmascara `notes` como `"[redacted]"` en `audit.change_log` preservando inmutabilidad, actor `public:checkout` en altas públicas e identidad OIDC en panel, función `zaven.redact_order_notes` para anonimización irreversible de notas operativas y soporte completo en Modo Demostración aislado (`DemoStorage`).

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 + Astro 5.0 (Frontend Storefront y Backoffice)

**Primary Dependencies**:
- Backend: FastAPI 0.115, `psycopg 3` (`psycopg_pool` asíncrono centralizado en `app.db.Database`), Pydantic v2 (`In(extra="forbid", str_strip_whitespace=True)`, `Out(frozen=True)`), `pytest` + `pytest-asyncio` + `hypothesis`.
- Frontend: Astro 5 (`output: 'static'`), TypeScript 5.6 (`createStateStore` nativo sin librerías externas nuevas), Vitest + `fast-check` + `@astrojs/check`.

**Storage**:
- PostgreSQL 16 (esquemas `zaven` y `audit`): nuevas tablas `zaven.orders` y `zaven.order_items`, extensión de motivos en `zaven.inventory_movements`, auditoría automática en `audit.change_log` (con `notes` enmascarado).
- Navegador Storefront: `localStorage` (`zaven:cart:v1`) y `sessionStorage` (`zaven:last_order:v1`).
- Navegador Backoffice (Modo Demostración): `sessionStorage` (`zaven_demo_orders`) acoplado a `zaven_demo_inventory_levels` y `zaven_demo_movements`.

**Testing**:
- Backend: `pytest` (unitarias de constructor RFC 3986 y validadores, integración contra PostgreSQL 16 real para concurrencia `FOR UPDATE`, idempotencia, reversión multilínea y Habeas Data, verificación de contrato `openapi.json`) + `hypothesis` (`adversarial-ci` >= 10.000 ejemplos sobre invariantes contables y aritméticos) + `mutmut` sobre `orders_service.py` (clasificado bajo taxonomía empírica `(1)..(4)` de Principio II) + `pyright`.
- Frontend: `vitest` + `fast-check` (>= 2.000 local / >= 10.000 CI para hidratación segura de `cart-store`, sincronización multi-pestaña, accesibilidad de `CartDrawer` y `DemoStorage`) + `astro check` + `npm run build --prefix frontend`.

**Target Platform**:
- Backend en contenedores Linux Docker (Docker Compose / Railway) sobre PostgreSQL 16.
- Frontend estático híbrido servido en CDN/edge para navegadores modernos en móvil (`360 px`), tablet (`768 px`) y escritorio (`1280 px+`).

**Project Type**: Web Application (Storefront Público SSG con islas hidratadas + Backoffice Administrativo + REST API FastAPI + PostgreSQL 16).

**Performance Goals**:
- Checkout completo por comprador visitante (selección de hasta 3 variantes → enlace WhatsApp) en `< 60 s` (`SC-001`), con respuesta de `POST /v1/checkout/whatsapp` en `p95 < 150 ms`.
- Localización por referencia `ZVN-XXXXXXXX` y confirmación/cancelación administrativa sobre `>= 500` órdenes en `< 30 s` (`SC-007`), respaldada por índices `ix_orders_created_at_desc` y `uq_orders_order_code` (`p95 < 50 ms`).
- Preservación del caché público del catálogo (`Cache-Control: public, max-age=60, s-maxage=300`) mientras `/v1/cart/*`, `/v1/checkout/*` y `/admin/v1/orders/*` imponen `Cache-Control: no-store, private`.

**Constraints**:
- Prohibido ejecutar `UPDATE` directo sobre `zaven.inventory_levels.on_hand` (exclusivamente `INSERT` en `zaven.inventory_movements`).
- Prohibido usar placeholders `?` o `cursor.lastrowid` (exclusivamente `%s` / `%(param)s` y cláusulas `RETURNING`).
- Prohibido usar dependencias FastAPI con `yield` para transacciones de escritura (exclusivamente bloques `async with db.admin(...)` / `async with db.web(read_only=False)`).
- Prohibido exponer identificadores numéricos internos (`id`, `product_id`, `variant_id`) o `on_hand` al público.
- `global.css` <= 80 líneas y `tokens.css` <= 25 líneas actuando solo como orquestadores `@layer` / `@import`; cero duplicación de componentes para Dark/Light Mode.

**Scale/Scope**:
- Hasta `20` variantes distintas por carrito/pedido y `1..10` unidades enteras por línea; enlaces `wa.me` `<= 2.000` caracteres.
- 2 endpoints públicos nuevos (`/v1/cart/validate`, `/v1/checkout/whatsapp`) y 6 operaciones administrativas nuevas bajo `/admin/v1/orders`.
- 1 nueva vista administrativa (`/admin/orders`, entrada lateral **"Pedidos"**) + cajón global de carrito en Storefront (`CartDrawer.astro`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio / Gate Constitucional | Pre-Fase 0 | Post-Fase 1 | Evidencia de Cumplimiento en el Diseño |
| --- | :---: | :---: | --- |
| **I. Integridad y Autoridad del Motor DB e Inmutabilidad** | PASS | PASS | Stock modificado **solo** vía `INSERT` en `zaven.inventory_movements` (`cart_confirm` / `cart_cancel`) más índice único parcial `ux_inventory_movements_order_reason_variant`. `zaven.order_items` protegido con `tg_prevent_mutation()`. `zaven.orders` con `tg_immutable_columns`, `ck_orders_paid_status_consistency` y trigger de máquina de estados en PostgreSQL. Esquemas de salida Pydantic `Out(frozen=True)`. |
| **II. TDD y Verificación Empírica** | PASS | PASS | Ciclo Red-Green-Refactor planificado con suites unitarias, integración real en PostgreSQL (concurrencia sobre última unidad y rollback multilínea), contrato OpenAPI y suite adversarial Hypothesis + `fast-check` validando `on_hand >= 0`, `confirm + cancel = 0` y aritmética entera COP en 3 corridas consecutivas. |
| **III. Simplicidad, Mantenibilidad y Clean Code & SOLID** | PASS | PASS | Cero dependencias npm nuevas (reutiliza `createStateStore`). Separación limpia entre `routers/{public,admin}/orders.py`, `services/{orders_service,whatsapp_checkout}.py` y `schemas_orders.py`. Entradas heredan de `In(extra="forbid", str_strip_whitespace=True)`. `global.css` se mantiene en 39 líneas (`<= 80`). Identificadores en `snake_case` inglés y textos/`COMMENT ON` en español. |
| **IV. Seguridad, Privacidad y Habeas Data Estricto** | PASS | PASS | Escritura pública confinada a `zaven.create_whatsapp_order` (`SECURITY DEFINER`) con `RateLimiter(5, 60.0)` + `client_ip` anti-spoofing y honeypot `website`. Cero IDs numéricos internos ni `on_hand` en modelos públicos (`sku` + `public_id` + `ZVN-XXXXXXXX`). `notes` enmascarado como `"[redacted]"` en `audit.change_log` y anonimizable vía `zaven.redact_order_notes` (Ley 1581). Escape determinista anti-XSS/mXSS y validación de esquema cerrado en `cart-store.ts`. |
| **V. Estándares PostgreSQL, Conectividad y Migraciones** | PASS | PASS | Conectividad centralizada en `app.db.Database` (`db.web()` / `db.admin(actor.audit_name)` sin `yield`). Consultas 100% con `%s` / `%(param)s` y `RETURNING`. Par `0015_orders.up.sql` / `0015_orders.down.sql` con prefijos `pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_`, entropía `pg_catalog.gen_random_uuid()` sin `pgcrypto`, `SET search_path = pg_catalog, zaven, pg_temp`, `GRANT`/`REVOKE` y `COMMENT ON`. |
| **Quality Gates QG-1 a QG-7** | PASS | PASS | Comandos verificables para `pytest`, `vitest`, `mutmut`, `pyright`, `astro check`, `npm run build`, `backend/scripts/check_drift.sh`, `backend/api/scripts/export_openapi.py --check` y suite adversarial documentados en [quickstart.md](quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/035-shopping-cart-orders/
├── spec.md                                   # Especificación funcional subsanada (Ready for Planning)
├── plan.md                                   # Este documento (Plan maestro de implementación)
├── research.md                               # Fase 0: Investigación y decisiones arquitectónicas (R-01..R-06)
├── data-model.md                             # Fase 1: DDL PostgreSQL 0015_orders, máquina de estados y storage
├── quickstart.md                             # Fase 1: Guía ejecutable de validación E2E y Quality Gates
├── contracts/                                # Fase 1: Contratos formales OpenAPI 3.1 y URI WhatsApp
│   ├── public-checkout-api.yaml              # POST /v1/cart/validate y POST /v1/checkout/whatsapp
│   ├── admin-orders-api.yaml                 # GET/PATCH/POST /admin/v1/orders/*
│   └── whatsapp-order-deeplink.md            # Gramática RFC 3986, formato COP y cota <= 2.000 car.
├── checklists/
│   ├── requirements.md                       # Calidad de especificación (16/16)
│   └── cart-orders.md                        # Auditoría exhaustiva de requisitos (38/38)
└── tasks.md                                  # Fase 2 (generado por /speckit-tasks - NO creado aquí)
```

### Source Code (repository root)

```text
backend/
├── db/
│   ├── audit/
│   │   └── expected_schema.json                      # [MOD] Snapshot actualizado tras 0015_orders
│   └── migrations/
│       ├── 0015_orders.up.sql                        # [NEW] Tablas orders/order_items, extensión inventory_movements, funciones SECURITY DEFINER, triggers, vista integridad y grants
│       └── 0015_orders.down.sql                      # [NEW] Reversión limpia para entornos dev/test
└── api/
    ├── openapi.json                                  # [MOD] Contrato OpenAPI regenerado con rutas de carrito/checkout/pedidos
    └── app/
        ├── main.py                                   # [MOD] Inicializar checkout_limiter (5/min) y montar routers public/admin de orders
        ├── errors.py                                 # [MOD] Mapear códigos zaven:order_* y restricciones de orders/inventory_movements
        ├── schemas_orders.py                         # [NEW] Esquemas Pydantic In(extra="forbid") y Out(frozen=True) públicos y admin
        ├── services/
        │   ├── whatsapp_checkout.py                  # [NEW] Constructor puro RFC 3986 (<= 2.000 car.), formato COP y resolución de teléfono oficial/respaldo
        │   ├── whatsapp_checkout.test.py             # [NEW] Pruebas unitarias y contrato de enlace WhatsApp
        │   └── orders_service.py                     # [NEW] Orquestación transaccional (confirmación FOR UPDATE, reintegro condicional, idempotencia, notas y Habeas Data)
        └── routers/
            ├── public/
            │   ├── __init__.py                       # [MOD] Registrar orders router bajo /v1
            │   ├── orders.py                         # [NEW] POST /v1/cart/validate y POST /v1/checkout/whatsapp (Cache-Control: no-store, private)
            │   └── orders.test.py                    # [NEW] Integración PostgreSQL real (precios autoritativos, 409 price_changed, rate limit, honeypot, idempotencia)
            └── admin/
                ├── __init__.py                       # [MOD] Registrar orders router bajo /admin/v1
                ├── orders.py                         # [NEW] GET/PATCH/POST /admin/v1/orders/* (require_admin + db.admin)
                └── orders.test.py                    # [NEW] Integración PostgreSQL real (concurrencia última unidad, rollback multilínea, Pagado, auditoría y redact-notes)

tests/
└── adversarial/
    └── test_orders_inventory_invariants.py           # [NEW] Fuzzing Hypothesis (>= 10.000 ejemplos) sobre no negatividad, conservación neta y aritmética COP

frontend/
└── src/
    ├── types/
    │   └── orders.ts                                 # [NEW] Tipos inmutables de carrito, checkout, pedidos admin y conflictos
    ├── lib/
    │   ├── cart-store.ts                             # [NEW] Almacén sobre createStateStore + localStorage/sessionStorage + sync multi-pestaña + esquema cerrado
    │   ├── whatsapp.ts                               # [MOD] Añadir constructor de consulta secundaria y enlace de pedido ZVN-XXXXXXXX
    │   ├── public-api.ts                             # [MOD] Métodos validateCart y createWhatsAppCheckout
    │   ├── api.ts                                    # [MOD] Métodos administrativos de pedidos con enrutamiento automático a DemoStorage
    │   ├── demo-seeds.ts                             # [MOD] Semillas iniciales de pedidos en los 5 estados
    │   └── demo-storage.ts                           # [MOD] Simulación aislada de pedidos acoplada a inventario y movimientos de demostración
    ├── components/
    │   └── public/
    │       ├── Header.astro                          # [MOD] Botón disparador global del carrito con contador reactivo (>= 44x44 px)
    │       ├── LiquidHeaderCapsule.astro             # [MOD] Acceso rápido sincronizado al carrito en cabecera flotante de portada
    │       ├── VariantSelector.astro                 # [MOD] "Agregar al carrito" primario + enlace secundario discreto "Consultar dudas por WhatsApp"
    │       └── CartDrawer.astro                      # [NEW] Cajón modal accesible (focus trap, Escape, 4 estados, confirmación de precio y resumen post-checkout)
    ├── layouts/
    │   ├── PublicLayout.astro                        # [MOD] Montar isla global CartDrawer.astro
    │   └── AdminLayout.astro                         # [MOD] Añadir entrada lateral "Pedidos" (/admin/orders)
    ├── pages/
    │   └── admin/
    │       └── orders.astro                          # [NEW] Vista administrativa de gestión paginada, detalle, confirmación, pago, cancelación y Habeas Data
    ├── scripts/
    │   ├── orders.ts                                 # [NEW] Controlador de vista administrativa (4 estados UI, concurrencia, déficits y anonimización)
    │   └── orders.test.ts                            # [NEW] Pruebas Vitest de controlador administrativo y Modo Demo
    ├── styles/
    │   ├── global.css                                # [MOD] Importar ./components/cart.css en layer(components) (39 líneas <= 80)
    │   └── components/
    │       └── cart.css                              # [NEW] Estilos por tokens semánticos claro/oscuro, responsive 360/768/1280+ y prefers-reduced-motion
    └── tests/
        ├── cart-store.test.ts                        # [NEW] Pruebas unitarias + fast-check anti-contaminación/corrupción y sync multi-pestaña
        └── cart-drawer-a11y.test.ts                  # [NEW] Pruebas de foco, Escape, cambio de precio en checkout y recuperación en recarga
```

**Structure Decision**: Se adopta la arquitectura web full-stack existente del monorepo ZAVEN (`backend/db/`, `backend/api/app/`, `tests/adversarial/`, `frontend/src/`), manteniendo las capas delgadas, la segregación estricta de roles PostgreSQL (`zaven_web` / `zaven_admin`) y el sistema modular de estilos `@layer` sin crear proyectos ni paquetes adicionales.

## Complexity Tracking

> Sin violaciones constitucionales. Todas las compuertas Pre-Fase 0 y Post-Fase 1 aprueban sin excepciones.
