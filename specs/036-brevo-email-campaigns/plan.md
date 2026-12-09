# Implementation Plan: Gestión de Campañas de Email Marketing desde el Panel de Administración de ZAVEN

**Branch**: `036-brevo-email-campaigns` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/036-brevo-email-campaigns/spec.md`

## Summary

Implementar de extremo a extremo el módulo administrativo de gestión de campañas de email marketing integrado con Brevo API v3, cumpliendo estrictamente la Ley 1581 de 2012 (Colombia) y la Constitución ZAVEN v1.3.0 (**Backoffice Astro 5 → Backend FastAPI → PostgreSQL 16 ↔ Brevo API v3**):

1. **Integración asíncrona tipada con Brevo API v3 y gobierno RBAC `admin`/`marketing` (`FR-001`, `FR-002`, `FR-020`, `FR-021`)**: Cliente asíncrono `brevo_client.py` sobre `httpx.AsyncClient` (cero dependencias nuevas) con modelos Pydantic `frozen=True`, catálogos dinámicos (plantillas activas, listas destinatarias y remitentes verificados), degradación controlada *fail-closed* ante credenciales ausentes/revocadas, reintentos exponenciales (`1,0 s`, `3,0 s`) acotados exclusivamente a operaciones idempotentes y separación estricta *fail-closed* entre roles `admin` (`ZAVEN_ADMIN_ALLOWED_EMAILS`) y `marketing` (`ZAVEN_MARKETING_ALLOWED_EMAILS`) sobre Google OAuth 2.0 (OIDC) + PKCE.
2. **Modelo híbrido en PostgreSQL 16, programación `America/Bogota` y métricas exactas (`FR-003`–`FR-009`, `FR-014`, `FR-015`)**: Migración `0016_brevo_email_campaigns` con tabla espejo `zaven.email_campaigns` (máquina cerrada de `6` estados, `public_id` UUID, `brevo_campaign_id`, bloqueo atómico `FOR UPDATE` contra doble envío → `HTTP 409`, preservación como **Borrador** ante fallo parcial en "Crear y enviar", programación validada en `UTC-5` con margen `>= 5 min`), reconciliación en listado paginado con TTL de `5 minutos` para campañas `sent` y refresco en tiempo real en "Ver detalle" (`0,00%` determinista ante `0` entregas y desglose de rebotes duros/blandos), bitácora inmutable libre de PII (`zaven.marketing_audit_events`) e indicadores operativos internos (`GET /admin/v1/marketing/metrics`).
3. **Sincronización por lotes por finalidad y cumplimiento bidireccional de Habeas Data (`FR-010`, `FR-011`, `FR-019`)**: Tabla `zaven.brevo_sync_runs` con índice único parcial en motor (`ux_brevo_sync_runs_single_running`) imponiendo máximo `1` corrida activa y tope global de `3 corridas / 60 min`, filtrando estrictamente por `purpose` (`brand_news` por defecto o `launch_notification` por `collection_slug`) y exportando únicamente `email` + `NOMBRE` (`""` si nulo); receptor nativo `POST /v1/webhooks/brevo` autenticado con `Authorization: Bearer` en tiempo constante (`hmac.compare_digest`) procesando `unsubscribed` (`zaven.unsubscribe_lead`) y `hardBounce`/`spam` (`zaven.mark_lead_bounced` → `status = 'bounced'`) con ordenamiento seguro frente a `confirmed_at`; y propagación inmediata hacia Brevo de `unsubscribe_lead` y `anonymize_lead` respaldada por cola efímera cifrada AEAD (`zaven.brevo_propagation_outbox`, `Fernet` + `DELETE` físico tras confirmación) con drenaje dual determinista (`FOR UPDATE SKIP LOCKED` en barrera preflight pre-despacho/pre-sync con bloqueo `503 brevo_outbox_pending` + worker periódico supervisado en `lifespan`).
4. **Interfaz Backoffice accesible WCAG 2.1 AA, Modo Demostración aislado y guía operativa (`FR-016`–`FR-018`)**: Nueva pantalla `/admin/marketing/campaigns` dentro de `AdminLayout.astro` (menú adaptado por rol), hoja modular `components/marketing.css` bajo `@layer components` con tokens semánticos `data-theme`, `4` estados visuales obligatorios, controles `>= 44x44 px`, `prefers-reduced-motion`, Modo Demostración persistido exclusivamente en `sessionStorage` (`zaven:demo:marketing:*`) con `0` llamadas externas y guía operativa `docs/admin/brevo-campaigns.md` de `5` secciones.

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 + Astro 5.0 (Frontend Backoffice)

**Primary Dependencies**:
- Backend: FastAPI 0.115, `psycopg 3` (`psycopg_pool` asíncrono centralizado en `app.db.Database`), Pydantic v2 (`In(extra="forbid", str_strip_whitespace=True)`, `Out(frozen=True)`), `httpx>=0.27,<0.29` (cliente asíncrono Brevo API v3), `cryptography>=42,<43` (`Fernet` + `HKDF-SHA256` para cola efímera cifrada), `zoneinfo` (stdlib `America/Bogota`), `pytest` + `pytest-asyncio` + `hypothesis`. Cero dependencias Python nuevas.
- Frontend: Astro 5 (`output: 'static'`), TypeScript 5.6, Vitest + `fast-check` + `@astrojs/check`. Cero dependencias npm nuevas.

**Storage**:
- PostgreSQL 16 (esquemas `zaven` y `audit`): nuevas tablas `zaven.email_campaigns`, `zaven.brevo_sync_runs`, `zaven.brevo_propagation_outbox`, `zaven.marketing_audit_events` y función `SECURITY DEFINER` `zaven.mark_lead_bounced(uuid)`.
- Navegador Backoffice (Modo Demostración): `sessionStorage` exclusivamente bajo el prefijo `zaven:demo:marketing:*`.

**Testing**:
- Backend: `pytest` (unitarias puras de `brevo_client`, fórmulas `Decimal`, zona horaria `UTC-5`, RBAC y cifrado AEAD; integración contra PostgreSQL 16 real para bloqueos `FOR UPDATE`, `ux_brevo_sync_runs_single_running`, filtrado por `purpose`, webhooks Bearer y outbox cifrado; validación de contrato `openapi.json`) + `hypothesis` (`adversarial-ci` `>= 10.000` ejemplos en `3` corridas consecutivas) + `mutmut` sobre módulos críticos + `pyright`.
- Frontend: `vitest` + `fast-check` (`>= 2.000` local / `>= 10.000` CI para `marketing-demo`, cálculos de métricas y validación horaria) + `astro check` + `npm run build --prefix frontend`.

**Target Platform**:
- Backend en contenedores Linux Docker (Docker Compose / Railway) sobre PostgreSQL 16.
- Frontend estático servido en CDN/edge para navegadores modernos en móvil (`360 px`), tablet (`768 px`) y escritorio (`1280 px+`).

**Project Type**: Web Application (Backoffice Administrativo Astro 5 + REST API FastAPI + PostgreSQL 16 + Integración externa Brevo API v3).

**Performance Goals**:
- Flujo completo creación → envío/programación por operador en `< 2 minutos` (`120 s`, `SC-001`).
- Sincronización asíncrona por lotes de hasta `1.000` registros: `5.000` contactos en `< 2 minutos` (`120 s`) y `50.000` contactos en `< 15 minutos` (`900 s`) con `0` duplicados (`SC-003`).
- Procesamiento de webhooks autenticados de baja / rebote duro / spam: `p99 < 60 segundos` sosteniendo hasta `300 notificaciones autenticadas/minuto` (`5 req/s`, `SC-006`).
- Paginación del listado de campañas (`<= 50` ítems/página) protegida por TTL de `5 minutos` en campañas `sent` (`FR-008`).

**Constraints**:
- Prohibido almacenar secretos (`ZAVEN_BREVO_API_KEY`, `ZAVEN_BREVO_WEBHOOK_SECRET`), correos en claro o IDs numéricos internos (`id`, `lead_id`, `collection_id`) en respuestas de error, cliente, logs o auditoría (`FR-012`, `SC-007`).
- Prohibido ejecutar reintentos automáticos en operaciones no idempotentes (`POST /v3/emailCampaigns`, `POST /v3/emailCampaigns/{id}/sendNow`, `FR-020`).
- Prohibido usar placeholders `?`, `cursor.lastrowid`, dependencias FastAPI con `yield` para escrituras o columnas `float`/`double precision`/`timestamp` sin zona en PostgreSQL (Principio V y `schema_audit.sql` `A9_bad_type`).
- `global.css` `<= 80` líneas (`40` líneas tras incorporar `components/marketing.css`) y `tokens.css` `<= 25` líneas; cero duplicación de componentes para Dark/Light Mode.

**Scale/Scope**:
- Audiencia objetivo de `5.000` a `50.000` suscriptores confirmados activos; cadencia de `2` a `4` campañas mensuales más lanzamientos especiales.
- `8` endpoints administrativos bajo `/admin/v1/marketing/*` (más actualización de `GET /auth/me`), `1` receptor webhook público (`POST /v1/webhooks/brevo`), extensión de propagación en `unsubscribe_lead` y `anonymize_lead`, `1` nueva vista administrativa (`/admin/marketing/campaigns`) y `1` guía operativa (`docs/admin/brevo-campaigns.md`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio / Gate Constitucional | Pre-Fase 0 | Post-Fase 1 | Evidencia de Cumplimiento en el Diseño |
| --- | :---: | :---: | --- |
| **I. Integridad y Autoridad del Motor DB e Inmutabilidad** | PASS | PASS | Unicidad de corrida activa impuesta en PostgreSQL (`ux_brevo_sync_runs_single_running`), bloqueo pesimista `FOR UPDATE` en despacho de borradores (`FR-007`), `tg_prevent_mutation()` prohibiendo `DELETE` en `email_campaigns` y mutaciones en `marketing_audit_events`, `tg_immutable_columns` sobre claves/actores, modelos Pydantic de salida y DTOs Brevo con `frozen=True`. |
| **II. TDD y Verificación Empírica** | PASS | PASS | Plan de pruebas Red-Green-Refactor abarcando unitarias puras (`brevo_client`, tasas `Decimal`, RBAC, `UTC-5`, AEAD), integración real en PostgreSQL 16 (concurrencia `409`, filtrado por `purpose`, webhook Bearer y outbox cifrado), contrato OpenAPI, `vitest` + `fast-check`, `hypothesis` (`adversarial-ci` 3 corridas consecutivas) y `mutmut`. |
| **III. Simplicidad, Mantenibilidad y Clean Code & SOLID** | PASS | PASS | Cero dependencias Python o npm nuevas (`httpx` y `cryptography` ya instalados). Separación limpia entre `brevo_client.py`, `marketing_service.py`, `schemas_marketing.py` (`In(extra="forbid", str_strip_whitespace=True)`) y routers finos. `global.css` en `40` líneas (`<= 80`). Identificadores `snake_case` en inglés y textos/`COMMENT ON` en español. |
| **IV. Seguridad, Privacidad y Habeas Data Estricto** | PASS | PASS | RBAC *fail-closed* `admin`/`marketing` sobre Google OIDC + PKCE (`require_admin` intacto), webhook autenticado vía `Authorization: Bearer` con `hmac.compare_digest` + rate limiting anti-spoofing (`parsed_trusted_proxies`), minimización estricta de atributos (`email` + `NOMBRE`) filtrada por `purpose` (Ley 1581), preservación inmutable de evidencia de consentimiento y cola efímera cifrada `Fernet` con `DELETE` físico y redacción `"[redacted]"` en `audit.change_log`. |
| **V. Estándares PostgreSQL, Conectividad y Migraciones** | PASS | PASS | Conectividad centralizada en `app.db.Database` (`db.admin(...)` / `db.web(...)` sin `yield`). Consultas 100% con `%s` y `RETURNING`. Par `0016_brevo_email_campaigns.{up,down}.sql` cumpliendo `schema_audit.sql` `A1`–`A10` (prefijos `pk_`/`fk_`/`uq_`/`ux_`/`ix_`/`ck_`/`trg_`, sin `float`/`double precision`, índice de apoyo a FK `collection_id`, `REVOKE ALL FROM PUBLIC`, `SET search_path = pg_catalog, zaven, pg_temp` y `COMMENT ON`). |
| **Quality Gates QG-1 a QG-7** | PASS | PASS | Comandos reproducibles para `pytest`, `vitest`, `pyright`, `astro check`, `npm run build`, `schema_audit.sql`, `check_drift.sh`, `export_openapi.py --check`, suite adversarial (3 corridas) y guía operativa `docs/admin/brevo-campaigns.md` consolidados en [quickstart.md](quickstart.md). |

## Project Structure

### Documentation (this feature)

```text
specs/036-brevo-email-campaigns/
├── spec.md                                     # Especificación funcional aclarada (5/5 clarificaciones integradas)
├── plan.md                                     # Este documento (Plan maestro de implementación)
├── research.md                                 # Fase 0: Decisiones técnicas R-01..R-08
├── data-model.md                               # Fase 1: DDL 0016_brevo_email_campaigns, máquinas de estado y sessionStorage
├── quickstart.md                               # Fase 1: Guía ejecutable de validación E2E y Quality Gates
├── contracts/                                  # Fase 1: Contratos formales OpenAPI 3.1
│   ├── admin-marketing-api.yaml                # GET /auth/me + /admin/v1/marketing/*
│   └── public-brevo-webhook-api.yaml           # POST /v1/webhooks/brevo
├── checklists/
│   ├── requirements.md                         # Calidad de especificación (16/16)
│   └── pre-plan.md                             # Auditoría pre-plan (32/32)
└── tasks.md                                    # Fase 2 (generado por /speckit-tasks - NO creado aquí)
```

### Source Code (repository root)

```text
backend/
├── db/
│   ├── audit/
│   │   ├── schema_audit.sql                    # [MOD] Añadir 'marketing_audit_events' a allow_no_audit_trigger
│   │   └── expected_schema.json                # [MOD] Snapshot actualizado tras 0016_brevo_email_campaigns
│   └── migrations/
│       ├── 0016_brevo_email_campaigns.up.sql   # [NEW] Tablas email_campaigns, brevo_sync_runs, brevo_propagation_outbox, marketing_audit_events, mark_lead_bounced y grants
│       └── 0016_brevo_email_campaigns.down.sql # [NEW] Reversión limpia para entornos dev/test
└── api/
    ├── openapi.json                            # [MOD] Contrato OpenAPI regenerado con rutas de marketing y webhook
    └── app/
        ├── config.py                           # [MOD] Settings ZAVEN_BREVO_*, brevo_outbox_poll_seconds, ZAVEN_MARKETING_ALLOWED_EMAILS, ZAVEN_MIN_VALID_CONSENT_POLICY_VERSION
        ├── oauth.py                            # [MOD] resolve_operator_role (admin | marketing, fail-closed)
        ├── security.py                         # [MOD] Actor.role, require_admin estricto (admin) y require_marketing_or_admin
        ├── errors.py                           # [MOD] Mapeo de errores tipados de campañas, sync, brevo_outbox_pending y proveedor Brevo
        ├── main.py                             # [MOD] Inicializar brevo_client, rate limiters diferenciados (FR-013), worker periódico outbox en lifespan y montar routers marketing/webhook
        ├── schemas_admin.py                    # [MOD] AdminMeOut.role: Literal["admin", "marketing"]
        ├── schemas_marketing.py                # [NEW] Esquemas Pydantic In(extra="forbid") y Out(frozen=True) para campañas, métricas, sync y webhooks
        ├── services/
        │   ├── brevo_client.py                 # [NEW] Cliente asíncrono httpx para Brevo API v3, reintentos selectivos FR-020 y degradación FR-021
        │   ├── brevo_client.test.py            # [NEW] Pruebas unitarias y de contrato HTTP (MockTransport)
        │   └── marketing_service.py            # [NEW] Orquestación transaccional, cálculos Decimal, validación UTC-5, sync batch, outbox Fernet (FOR UPDATE SKIP LOCKED + preflight) y auditoría
        └── routers/
            ├── admin/
            │   ├── __init__.py                 # [MOD] Registrar router marketing bajo /admin/v1
            │   ├── auth.py                     # [MOD] GET /auth/me con require_marketing_or_admin y redirect por defecto según rol
            │   ├── people.py                   # [MOD] Propagación inmediata + outbox FR-019 en unsubscribe_lead y anonymize_lead
            │   ├── marketing.py                # [NEW] Endpoints /admin/v1/marketing/{catalogs,campaigns,contacts/sync,metrics}
            │   └── marketing.test.py           # [NEW] Integración PostgreSQL real (RBAC, concurrencia 409, fallo parcial, TTL 5m, sync por purpose)
            └── public/
                ├── __init__.py                 # [MOD] Registrar router webhooks_brevo bajo /v1
                ├── leads.py                    # [MOD] Propagación inmediata + outbox FR-019 en baja pública
                ├── webhooks_brevo.py           # [NEW] POST /v1/webhooks/brevo (Bearer tiempo constante, unsubscribed/hardBounce/spam, anti-desorden)
                └── webhooks_brevo.test.py      # [NEW] Integración PostgreSQL real (401/422/429, stale, bounced, preservación de evidencia)

frontend/
└── src/
    ├── layouts/
    │   └── AdminLayout.astro                   # [MOD] Enlace "Campañas" en barra lateral y filtrado visual de menú según role ('admin' | 'marketing')
    ├── pages/
    │   └── admin/
    │       └── marketing/
    │           └── campaigns.astro             # [NEW] Vista principal paginada de campañas, acciones, estados visuales y acceso a sincronización/métricas
    ├── components/
    │   └── admin/
    │       └── marketing/
    │           ├── CampaignFormModal.astro     # [NEW] Formulario de creación, programación America/Bogota y "Crear y enviar" con recuperación parcial
    │           ├── CampaignStatsModal.astro    # [NEW] Tarjeta detallada de métricas, tasas a 2 decimales, rebotes duros/blandos y semáforos KPI
    │           └── SyncContactsModal.astro     # [NEW] Selector de finalidad (brand_news / launch_notification), lista y progreso asíncrono por lotes
    ├── types/
    │   ├── api.ts                              # [MOD] Extender AuditedTable con tablas de marketing auditadas
    │   └── marketing.ts                        # [NEW] Contratos TypeScript espejo de schemas_marketing.py
    ├── lib/
    │   ├── session.ts                          # [MOD] Propagar role ('admin' | 'marketing') desde GET /auth/me
    │   ├── demo-storage.ts                     # [MOD] Conectar limpieza de claves zaven:demo:marketing:* al restablecimiento global
    │   ├── marketing-api.ts                    # [NEW] Cliente fetch tipado con credentials: 'include' y conmutación automática a Modo Demostración
    │   ├── marketing-demo.ts                   # [NEW] Persistencia aislada en sessionStorage (zaven:demo:marketing:*) y semilla determinista (6 estados)
    │   ├── marketing-demo.test.ts              # [NEW] Pruebas Vitest + fast-check de aislamiento, validaciones UTC-5 y bloqueo de doble envío
    │   ├── marketing-metrics.ts                # [NEW] Funciones puras de formato/tasas (0,00% ante denominador 0) y evaluación KPI
    │   ├── marketing-metrics.test.ts           # [NEW] Pruebas unitarias y de propiedades fast-check sobre fórmulas de métricas
    │   ├── marketing-campaigns-controller.ts   # [NEW] Orquestación reactiva de la vista, 4 estados visuales y accesibilidad aria-live
    │   └── marketing-campaigns-controller.test.ts # [NEW] Pruebas Vitest de controlador, formulario, validación UTC-5 y recuperación parcial
    └── styles/
        ├── global.css                          # [MOD] Importar ./components/marketing.css en layer(components) (40 líneas <= 80)
        └── components/
            └── marketing.css                   # [NEW] Estilos semánticos data-theme, objetivos táctiles >= 44px y prefers-reduced-motion

tests/
└── adversarial/
    └── test_brevo_campaigns_adversarial.py     # [NEW] Suite Hypothesis adversarial-ci (>= 10.000 ejemplos: tasas, elegibilidad Ley 1581, PII y estados)

docs/
└── admin/
    └── brevo-campaigns.md                      # [NEW] Guía operativa obligatoria de 5 secciones (FR-018, SC-008)

README.md                                       # [MOD] Sincronización documental de arquitectura, variables ZAVEN_BREVO_* y rutas (QG-6)
AGENT.md                                        # [MOD] Sincronización de convenciones y contrato del módulo de email marketing (QG-6)
```

**Structure Decision**: Se preserva la arquitectura monolítica modular existente (`backend/db/`, `backend/api/`, `frontend/`, `tests/adversarial/`, `docs/`), integrando el módulo de email marketing como un subdominio cohesivo dentro de `/admin/v1/marketing` y `/v1/webhooks/brevo` sin añadir servicios externos ni nuevas librerías de terceros.

## Complexity Tracking

No existen violaciones a la Constitución ZAVEN v1.3.0 que requieran justificación (`0` violaciones registradas en Pre-Fase 0 y Post-Fase 1).
