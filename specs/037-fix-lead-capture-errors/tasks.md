---

description: "Actionable, dependency-ordered TDD task list for 037-fix-lead-capture-errors"
---

# Tasks: Corrección de Fallo y Manejo Diferenciado de Errores en "Únete al Acceso Prioritario"

**Input**: Design documents from `specs/037-fix-lead-capture-errors/`

**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/lead-capture-api.yaml`, `contracts/lead-capture-ui-contract.md`, `quickstart.md`

**Tests**: **MANDATORY** per ZAVEN Constitution Principle II (Red-Green-Refactor TDD), `SC-005` (cobertura dual servicio + presentación) y `SC-006` / QG-7 (3 corridas consecutivas adversariales con 0 falsos positivos).

**Organization**: Tasks are grouped by user story (`US1`, `US2`, `US3`) to enable independent implementation, TDD verification, and incremental delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story (`[US1]`, `[US2]`, `[US3]`) — omitted in Setup, Foundational, and Polish phases
- Exact repository-relative file paths are included in every task

## Path Conventions

- **Backend DB**: `backend/db/migrations/`
- **Backend API**: `backend/api/app/`, `backend/api/tests/`, `backend/api/openapi.json`
- **Frontend**: `frontend/src/` and `frontend/src/tests/`
- **Adversarial Suites**: `tests/adversarial/`
- **Docs**: `backend/docs/`, `README.md`, `AGENT.md`, `specs/037-fix-lead-capture-errors/`

---

## Phase 1: Setup (Diagnóstico Reproducible y Verificación de Línea Base)

**Purpose**: Confirmar la reproducibilidad empírica de la causa raíz documentada en `research.md` (`FR-001`) y verificar la salud de los entornos de prueba antes de modificar código productivo.

- [X] T001 Confirmar línea base del entorno ejecutando `backend/api/app/routers/public/leads.test.py` y `frontend/src/tests/lead-capture-grounding.test.ts` para verificar salud de PostgreSQL, pytest, Vitest e invariantes actuales de honeypot y área táctil `44px`
- [X] T002 [P] Verificar reproducibilidad empírica del fallo 422 actual (`consent_privacy_policy` extra + `purpose: 'launch_notification'` sin `collection_slug`) documentado en `specs/037-fix-lead-capture-errors/research.md` y registrar evidencia en la bitácora de diagnóstico de `backend/docs/11-seguridad-y-operacion.md`
- [X] T003 [P] Confirmar línea base del contrato OpenAPI ejecutando `pytest backend/api/tests/test_contract.py -v` contra `backend/api/openapi.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura de datos aplicada en PostgreSQL, contratos de entrada/salida y módulo de auditoría sin PII que bloquean a todas las User Stories (`US1`, `US2`, `US3`).

**⚠️ CRITICAL**: Ninguna implementación de User Story puede iniciar hasta completar esta fase y aplicar la migración `0017` en PostgreSQL.

- [X] T004 Crear migración aditiva PostgreSQL en `backend/db/migrations/0017_leads_confirmation_cooldown.up.sql` añadiendo a `zaven.subscriptions` las columnas `last_confirmation_sent_at timestamptz` y `confirmation_send_count smallint NOT NULL DEFAULT 0` con restricción `CONSTRAINT ck_subscriptions_confirmation_send_count_bounds CHECK (confirmation_send_count BETWEEN 0 AND 3)`, comentarios `COMMENT ON COLUMN`, actualizar `zaven.register_lead` (`SECURITY DEFINER SET search_path = zaven, pg_temp`) con los 5 estados del ciclo de vida, enfriamiento de `15 minutes`, tope de `3` despachos sin extender `confirmation_expires_at` original de `48 hours`, reinicio en `pending` expirado (`<= now()`) o `unsubscribed`/`bounced`, manejo atómico `FOR UPDATE` contra carreras concurrentes y retorno `'pending_throttled'` cuando se suprime el correo, y actualizar `zaven.confirm_subscription` (`SECURITY DEFINER SET search_path = zaven, pg_temp`) para limpiar `last_confirmation_sent_at = NULL` y reiniciar `confirmation_send_count = 0` al confirmar
- [X] T005 [P] Crear migración de reversión dev/test en `backend/db/migrations/0017_leads_confirmation_cooldown.down.sql` revirtiendo `last_confirmation_sent_at`, `confirmation_send_count`, `ck_subscriptions_confirmation_send_count_bounds` y restaurando las versiones previas de `zaven.register_lead` y `zaven.confirm_subscription`
- [X] T006 Aplicar la migración `0017_leads_confirmation_cooldown.up.sql` sobre la base de datos de desarrollo/pruebas mediante `scripts/migrate.sh` y verificar ausencia de drift inicial con `scripts/check_drift.sh` (depende de `T004`)
- [X] T007 [P] Crear módulo puro e inmutable de auditoría sin PII en `backend/api/app/lead_audit.py` con dataclass `@dataclass(frozen=True) LeadAuditEvent` que emita JSON estructurado vía logger `zaven.leads.audit` con los 6 campos obligatorios (`actor_type="public_anonymous"`, `actor_id=None`, `origin` validado contra `^[a-z0-9_]{1,60}$` o `"unknown"`, `action` en `{"lead.subscribe", "lead.confirmation_dispatch"}`, `error_code` en `{"TEMPORARY_UNAVAILABLE", "MAIL_DISPATCH_FAILED", "RATE_LIMITED", "HONEYPOT_TRIGGERED", "VALIDATION_ERROR"}`, `timestamp` ISO 8601 UTC `YYYY-MM-DDTHH:mm:ss.sssZ`), prohibiendo correos en claro, tokens, credenciales y payloads crudos y aplicando enmascaramiento `://user:***@`
- [X] T008 [P] Actualizar `LeadIn` (con `model_config = ConfigDict(extra="forbid", frozen=True)` y `@field_validator("email", mode="before")` aplicando `strip().lower()` antes de validar `min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"`, `consent: bool` estrictamente `True`, `purpose: Literal["launch_notification", "brand_news"]`, `collection_slug` `max_length=80, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$"` obligatorio para `launch_notification` y prohibido para `brand_news`, `source` `pattern=r"^[a-z0-9_]{1,60}$"`, `full_name` `max_length=120`, `website` `max_length=200`) y `LeadAccepted` (mensaje neutro literal invariante de `FR-004`) en `backend/api/app/schemas_public.py`
- [X] T009 [P] Alinear los tipos TypeScript `LeadPurpose` (`'launch_notification' | 'brand_news'`), `LeadIn` (`email: string`, `consent: boolean`, `purpose: LeadPurpose`, `source: string`, `collection_slug?: string | null`, `full_name?: string | null`, `website?: string | null`), `LeadAccepted` y `LeadErrorCategory` (`'VALIDATION_ERROR' | 'RATE_LIMITED' | 'TEMPORARY_UNAVAILABLE'`) en `frontend/src/types/storefront.ts`

**Checkpoint**: Migración `0017` aplicada en PostgreSQL, contrato de entrada/salida y auditoría sin PII listos — las User Stories pueden ejecutarse siguiendo TDD contra esquema actualizado.

---

## Phase 3: User Story 1 - Suscripción Exitosa al Acceso Prioritario sin Fallos Genéricos (Priority: P1) 🎯 MVP

**Goal**: Eliminar las causas raíz primarias del fallo genérico en "Únete al acceso prioritario", garantizar doble opt-in fiable con despacho asíncrono (`< 200 ms`), paridad anti-enumeración exacta para los 5 estados del ciclo de vida y campo señuelo, enfriamiento anti-*mail bombing* (`15 min` / tope `3` despachos) e idempotencia concurrente, manteniendo compilación limpia en todos los callers de `LeadIn`.

**Independent Test**: Enviar el formulario público con correo válido y privacidad marcada (con y sin `collectionSlug`, correo con espacios/mayúsculas, correos en los 5 estados previos, campo señuelo y 8 envíos concurrentes) y comprobar respuesta `202 Accepted` uniforme, mensaje neutro invariante exacto, enfriamiento de 15 min, reversión atómica ante fallo síncrono de programación y reintentos exponenciales ante fallo asíncrono de correo.

### Tests for User Story 1 (TDD — Write FIRST and ensure FAIL) ⚠️

- [X] T010 [P] [US1] Añadir pruebas de contrato e integración backend en `backend/api/app/routers/public/leads.test.py` cubriendo: normalización de correo con espacios y mayúsculas (`"  Ana.Prueba@Example.COM  "`), mensaje neutro literal invariante en `202 Accepted`, los 5 estados previos (pendiente vigente `< 48 h`, pendiente expirado `> 48 h`, confirmado/activo, dado de baja y anonimizado por `anonymize_lead`), enfriamiento `< 15 min` (`pending_throttled` sin reenvío), reenvío `≥ 15 min` hasta tope de `3` sin extender `confirmation_expires_at` original, reset de `confirmation_send_count` al confirmar, campo señuelo con respuesta idéntica y 8 solicitudes concurrentes idempotentes (`FR-002`, `FR-004`, `FR-008`, `FR-010`, `FR-016`)
- [X] T011 [P] [US1] Añadir pruebas unitarias backend de reversión atómica ante fallo síncrono de programación y reintento exponencial asíncrono (`1m`, `5m`, `15m` inyectados) ante fallo de `SmtpMailer` en `backend/api/tests/unit/test_lead_capture_errors.py`
- [X] T012 [P] [US1] Añadir pruebas unitarias frontend del constructor de payload y flujo exitoso (`consent: true`, `purpose: 'brand_news'` sin `collection_slug` y `purpose: 'launch_notification'` con `collection_slug`, normalización `trim().toLowerCase()`, señuelo `website`, mensaje neutro invariante y limpieza de campos tras éxito) en `frontend/src/tests/lead-capture.test.ts`

### Implementation for User Story 1

- [X] T013 [US1] Endurecer `POST /v1/leads` en `backend/api/app/routers/public/leads.py` para: ejecutar `zaven.register_lead` y la programación de la tarea asíncrona dentro de la misma transacción `async with db.web(read_only=False) as conn:` garantizando reversión atómica si falla la programación (`FR-006`), suprimir el envío de correo cuando el resultado sea `'pending_throttled'` o `'already_active'` (`FR-008`), descartar silenciosamente con respuesta `202 Accepted` idéntica ante campo señuelo (`FR-010`) y preservar el tiempo de respuesta `< 200 ms`
- [X] T014 [P] [US1] Actualizar `SmtpMailer` y agregar envoltorio de reintentos exponenciales (delays por defecto `(60, 300, 900)` segundos inyectables, máximo `3` reintentos) en `backend/api/app/mailer.py` para recuperar fallos asíncronos en segundo plano sin alterar la respuesta pública `202 Accepted` ni filtrar PII/tokens/credenciales (`FR-006`, `FR-008`)
- [X] T015 [P] [US1] Crear módulo puro de lógica de captación en `frontend/src/lib/lead-capture.ts` con constantes congeladas (`LEAD_MESSAGES`), normalización de correo (`trim().toLowerCase()`), validación de correo (`3..254`, `^[^@\s]+@[^@\s]+\.[^@\s]+$`) y consentimiento booleano, y constructor `buildLeadPayload` que seleccione `purpose: 'launch_notification'` con `collection_slug` o `purpose: 'brand_news'` sin `collection_slug` y envíe `consent: true` (`FR-003`, `FR-004`)
- [X] T016 [US1] Actualizar `frontend/src/components/public/LeadCaptureForm.astro` para consumir `buildLeadPayload` y `LEAD_MESSAGES.SUCCESS` de `frontend/src/lib/lead-capture.ts`, eliminar `consent_privacy_policy` y el hardcodeo de `purpose`, renderizar confirmación con `textContent` (cero `innerHTML`) y limpiar correo + casilla de consentimiento tras éxito (`FR-002`, `FR-004`, `FR-012`)
- [X] T017 [P] [US1] Alinear el payload de `UpcomingCollectionCard.astro` (`consent: consentInput.checked`, `purpose: 'launch_notification'`, `collection_slug: collectionSlug`) en `frontend/src/components/public/UpcomingCollectionCard.astro` al tipo compartido `LeadIn` de `frontend/src/types/storefront.ts`
- [X] T018 [P] [US1] Alinear el caller `publicApi.registerLead` en `frontend/src/components/public/VariantSelector.astro` al contrato real `LeadIn` (`consent: consentInput.checked`, `purpose: 'launch_notification'`, `collection_slug: product.collection_slug`, omitiendo el campo extra `sku` rechazado por `extra="forbid"`) para asegurar compilación TypeScript/Astro limpia en QG-3

**Checkpoint**: User Story 1 (MVP) es completamente funcional, compila sin errores TypeScript y es verificable de forma independiente (`pytest` + `vitest` en verde para suscripción, anti-enumeración y enfriamiento).

---

## Phase 4: User Story 2 - Mensajes de Error Claros, Accesibles y Accionables según el Tipo de Incidencia (Priority: P2)

**Goal**: Garantizar taxonomía cerrada de errores sin fuga de detalles internos (`VALIDATION_ERROR`, `RATE_LIMITED`, `TEMPORARY_UNAVAILABLE` + mapeo por defecto), mensajes literales exactos en español, timeout determinista de `10 s`, manejo de conectividad/respuesta malformada, 4 estados explícitos de interfaz, prevención de doble clic, limpieza de avisos, degradación segura sin afectar la navegación pública y accesibilidad WCAG 2.1 AA.

**Independent Test**: Simular cada categoría de error (`422` validación cliente y servidor de atributos no editables, `429` con `Retry-After`, `503`/`500`, fallo de red, timeout de `10 s`, JSON corrupto y código desconocido) verificando mensajes literales exactos, conservación de correo y consentimiento, atributos `role="alert"` / `role="status"`, gestión de foco, bloqueo/reactivación ante doble clic y continuidad de navegación.

### Tests for User Story 2 (TDD — Write FIRST and ensure FAIL) ⚠️

- [X] T019 [P] [US2] Añadir pruebas backend de taxonomía cerrada y cero fuga de detalles internos (`VALIDATION_ERROR` sin `details` de campos ni nombres de restricciones en `/v1/leads`, `RATE_LIMITED` con `429` + `Retry-After` + `code: "RATE_LIMITED"`, `TEMPORARY_UNAVAILABLE` en `503` ante fallo de pool/DB/programación) en `backend/api/tests/unit/test_lead_capture_errors.py` y `backend/api/app/routers/public/leads.test.py`
- [X] T020 [P] [US2] Añadir pruebas unitarias y DOM frontend en `frontend/src/tests/lead-capture.test.ts` cubriendo: mensajes literales exactos (`FR-003`, `FR-005`, `FR-006`), no interpolación de `Retry-After`, atributos no editables rechazados en servidor mapeados al mensaje seguro de `FR-006`, timeout determinista de `10 segundos`, fallo de red, respuesta malformada/no JSON y código desconocido mapeados a `TEMPORARY_UNAVAILABLE`, los 4 estados (`idle`, `loading`, `success`, `error`), conservación de datos en error, limpieza de avisos al editar/reintentar, prevención de doble clic y reactivación determinista, y WCAG 2.1 AA (`role="alert"`, `aria-live="assertive"`, `role="status"`, `aria-live="polite"`, traslado de foco al campo inválido y cero `innerHTML`)

### Implementation for User Story 2

- [X] T021 [US2] Endurecer `backend/api/app/errors.py` para el endpoint público `/v1/leads`: suprimir la re-inyección de `body["error"]["details"]` en `RequestValidationError` sobre `/v1/leads` (`FR-007`), emitir códigos canónicos cerrados (`VALIDATION_ERROR`, `RATE_LIMITED` preservando `"error": "rate_limited"` y `"retry_after"`, y `TEMPORARY_UNAVAILABLE` en `503`/`500` de DB/pool) sin exponer restricciones, columnas, SQLSTATE ni trazas
- [X] T022 [P] [US2] Implementar `PublicLeadApiError`, función pura `mapLeadErrorCategory`, parseo defensivo de JSON y `AbortController` con *timeout* determinista de `10_000 ms` en `publicApi.registerLead` dentro de `frontend/src/lib/public-api.ts` (`FR-005`, `FR-006`, `FR-015`)
- [X] T023 [US2] Ampliar `frontend/src/lib/lead-capture.ts` con la máquina de estados `LeadFormState` (`'idle' | 'loading' | 'success' | 'error'`), traductor puro `resolveLeadFeedback` (mapeo cerrado + *fallback* obligatorio a `TEMPORARY_UNAVAILABLE`, no interpolación de `Retry-After` y mensaje seguro de `FR-006` ante `VALIDATION_ERROR` de servidor en atributos no editables) y reglas de limpieza de avisos (`FR-003`, `FR-005`, `FR-006`, `FR-012`)
- [X] T024 [US2] Integrar en `frontend/src/components/public/LeadCaptureForm.astro` los 4 estados explícitos (`data-form-state`), prevención de doble clic (`inFlight` + `disabled` + `aria-busy`) con reactivación en `finally`, conservación de correo/consentimiento en error, limpieza inmediata de avisos en `input`/`change`/`submit`, aislamiento de excepciones sin degradar la navegación y accesibilidad WCAG 2.1 AA (`role="alert"` + `aria-live="assertive"` en error, `role="status"` + `aria-live="polite"` en éxito, foco de teclado al primer campo inválido con `:focus-visible`, área táctil `≥ 44×44 px` en campo/checkbox/botón, contraste claro/oscuro `≥ 4.5:1` / `≥ 3:1` y `@media (prefers-reduced-motion: reduce)`) (`FR-012`, `FR-013`, `FR-014`, `FR-015`)

**Checkpoint**: User Stories 1 AND 2 operan y se prueban de forma independiente en backend y frontend con cobertura total de mensajes diferenciados y WCAG 2.1 AA.

---

## Phase 5: User Story 3 - Diagnóstico Documentado, Auditoría de Fallos y Resiliencia sin Regresiones (Priority: P3)

**Goal**: Garantizar emisión completa de auditoría estructurada sin PII/tokens/credenciales/cargas crudas para las 5 clases auditables en servidor (`FR-009`), documentación operativa y técnica sincronizada conforme a QG-6 (`FR-001`, `US3 Escenario 2`) y aprobación de la compuerta adversarial QG-7 (backend `Hypothesis` + frontend `fast-check`, 3 corridas consecutivas, 100%, 0 falsos positivos sobre leads y los 7 flujos críticos).

**Independent Test**: Provocar las 5 incidencias auditables en servidor y verificar los 6 campos exactos sin PII/tokens/secretos/payloads crudos; inspeccionar la documentación operativa y técnica sincronizada (QG-6); y ejecutar 3 corridas consecutivas de las suites adversariales de backend (`Hypothesis >= 10,000`) y frontend (`fast-check >= 2,000 / 10,000`) verificando presupuestos de tiempo y `ADVERSARIAL_FINDINGS.md`.

### Tests for User Story 3 (TDD — Write FIRST and ensure FAIL) ⚠️

- [X] T025 [P] [US3] Añadir pruebas unitarias de `lead_audit.py` en `backend/api/tests/unit/test_lead_capture_errors.py` verificando el esquema exacto de los 6 campos (`actor_type="public_anonymous"`, `actor_id=None`, `origin` sanitizado o `"unknown"`, `action`, `error_code`, `timestamp` ISO 8601 UTC) y ausencia absoluta de correo en texto claro, tokens, contraseñas/cadenas de conexión y payloads crudos para las 5 clases (`TEMPORARY_UNAVAILABLE`, `MAIL_DISPATCH_FAILED`, `RATE_LIMITED`, `HONEYPOT_TRIGGERED`, `VALIDATION_ERROR`) (`FR-009`, `SC-003`, `SC-004`)
- [X] T026 [P] [US3] Extender la suite adversarial de captación de leads en `tests/adversarial/public_catalog/test_leads_abuse.py` con pruebas basadas en propiedades (`Hypothesis`) para: normalización/fuzzing de correos y orígenes maliciosos, anti-enumeración uniforme en estados previos + señuelo, enfriamiento de 15 min / tope de 3 despachos, carreras concurrentes y ausencia de fuga de PII o `details` internos (`FR-011`, `SC-006`)
- [X] T027 [P] [US3] Verificar/extender las pruebas adversariales de paridad temporal y latencia en `tests/adversarial/public_catalog/test_enumeration_timing.py` para comprobar latencia pública `p95 < 200 ms` y paridad anti-enumeración `|p95_nuevo - p95_existente| ≤ 50 ms` (`FR-004`, `SC-001`)
- [X] T028 [P] [US3] Crear suite adversarial frontend basada en propiedades con `fast-check` (`≥ 2,000` iteraciones local / `≥ 10,000` CI) en `tests/adversarial/public_catalog/lead_capture_fuzz.test.ts` fuzzing `buildLeadPayload`, `mapLeadErrorCategory` y `resolveLeadFeedback` (inmunidad ante payloads maliciosos/prototipos, taxonomía cerrada, cero fugas y no interpolación de `Retry-After`) y añadir `public_catalog/**/*.test.ts` en `tests/adversarial/vitest.config.ts` (`FR-011`, `SC-006`)

### Implementation for User Story 3

- [X] T029 [US3] Integrar la emisión de eventos estructurados de `backend/api/app/lead_audit.py` en `backend/api/app/routers/public/leads.py` (para `RATE_LIMITED`, `HONEYPOT_TRIGGERED`, `TEMPORARY_UNAVAILABLE` y `VALIDATION_ERROR` por `collection_not_available`), en `backend/api/app/errors.py` (para `VALIDATION_ERROR` y `TEMPORARY_UNAVAILABLE` ocurridos en `/v1/leads`) y en `backend/api/app/mailer.py` (para `MAIL_DISPATCH_FAILED` en cada intento fallido en segundo plano) (`FR-009`, `SC-004`)
- [X] T030 [P] [US3] Documentar el informe operativo completo exigido por `FR-001` y QG-6 en `backend/docs/11-seguridad-y-operacion.md` incluyendo la estructura mínima obligatoria: condiciones reproducibles de disparo, frontera exacta y causa raíz verificada en las 5 etapas, matriz de casos borde validados, tabla vigente de taxonomía cerrada y mensajes literales, contrato de auditoría sin PII, decisiones de remediación y fecha de última verificación (`2026-12-06`)
- [X] T031 [P] [US3] Sincronizar documentación técnica QG-6 actualizando `backend/api/openapi.json` (y validando con `pytest backend/api/tests/test_contract.py -v`), junto con las referencias de esquema/enfriamiento/errores de leads en `README.md` y `AGENT.md` (`FR-001`, `SC-005`)

**Checkpoint**: Auditoría estructurada sin PII, documentación QG-6 y cobertura adversarial dual (backend `Hypothesis` + frontend `fast-check`) integradas y verificables de forma independiente.

---

## Phase 6: Polish & Cross-Cutting Concerns (Quality Gates QG-1..QG-7)

**Purpose**: Verificación empírica integral, análisis estático, integridad final de esquema, no regresión sobre los 7 flujos críticos y validación previa a producción (`SC-001`–`SC-007`).

- [X] T032 Ejecutar verificación final de integridad de esquema PostgreSQL mediante `scripts/check_drift.sh` confirmando cero diferencias con la migración `0017_leads_confirmation_cooldown` (QG-4)
- [X] T033 [P] Ejecutar análisis estático y build completo sin errores: `pyright backend/api/app`, `npx --prefix frontend astro check` y `npm run build --prefix frontend` (QG-3)
- [X] T034 [P] Ejecutar las suites automatizadas completas de backend (`pytest backend/api/`) y frontend (`npm test --prefix frontend`) verificando 100% de aprobación en capas de servicio y presentación sin pruebas silenciadas ni regresiones (`QG-2`, `SC-005`)
- [X] T035 Ejecutar la compuerta adversarial **QG-7** bajo congelamiento de código productivo (*code freeze*) en **3 corridas consecutivas** (`HYPOTHESIS_PROFILE=adversarial-ci pytest tests/adversarial/ -v` y `npx vitest run --config tests/adversarial/vitest.config.ts`) sobre captación de leads y los 7 flujos críticos verificando 100% de aprobación, 0 falsos positivos, presupuestos de tiempo (`< 30 min` backend, `< 15 min` frontend) y registro formal de anomalías (si hubiera) en `ADVERSARIAL_FINDINGS.md` (`FR-011`, `SC-006`)
- [X] T036 Ejecutar la lista de verificación integral previa a producción de `specs/037-fix-lead-capture-errors/quickstart.md` confirmando los 5 flujos de `SC-007` (correo nuevo, correo existente, límite de tasa, indisponibilidad temporal simulada sin degradar navegación y entrada inválida) y registrando percentiles medibles (`p95 < 200 ms` en servicio vía `test_enumeration_timing.py` y `p95 < 1000 ms` / `p99 < 1500 ms` en cliente vía muestreo cronometrado con `performance.now()` en `≥ 20` envíos bajo `5 req/min` por conexión y `50 req/min` agregadas) (`SC-001`, `SC-007`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sin dependencias — inicia de inmediato (`T001`–`T003`).
- **Phase 2 (Foundational)**: Depende de Phase 1 — **BLOQUEA** todas las User Stories (`T004`–`T009`, incluyendo aplicación de migración `0017` en `T006`).
- **Phase 3 (US1 — P1 🎯 MVP)**: Depende de Phase 2 (`T006`, `T008`, `T009`).
- **Phase 4 (US2 — P2)**: Depende de Phase 2 (`T008`, `T009`) y extiende los módulos cliente/UI de `US1` (`T015`, `T016`), manteniéndose independientemente testeable.
- **Phase 5 (US3 — P3)**: Depende de Phase 2 (`T007`) y conecta auditoría en los puntos de `US1`/`US2` (`T013`, `T014`, `T021`).
- **Phase 6 (Polish & Quality Gates)**: Depende de completar `US1`, `US2` y `US3`.

### Within Each User Story (TDD Obligatorio)

1. Pruebas automatizadas (`T010`–`T012`, `T019`–`T020`, `T025`–`T028`) **PRIMERO** y confirmar fallo esperado (Red).
2. Implementación de backend/frontend hasta verde (Green).
3. Refactorización limpia manteniendo 100% en verde (Refactor) antes de pasar a la siguiente historia.

### Parallel Opportunities

- **Phase 1**: `T002` y `T003` en paralelo tras `T001`.
- **Phase 2**: `T005`, `T007`, `T008` y `T009` en paralelo tras definir `T004`; `T006` ejecuta `scripts/migrate.sh` inmediatamente tras `T004`.
- **Phase 3 (US1)**: Todas las pruebas TDD (`T010`, `T011`, `T012`) en paralelo; luego `T014`, `T015`, `T017` y `T018` en paralelo mientras se ejecuta `T013`, cerrando con `T016`.
- **Phase 4 (US2)**: Pruebas (`T019`, `T020`) en paralelo; `T021` (backend) y `T022` (cliente HTTP) en paralelo; luego `T023` → `T024`.
- **Phase 5 (US3)**: Pruebas (`T025`, `T026`, `T027`, `T028`) en paralelo; documentación (`T030`, `T031`) en paralelo con `T029`.
- **Phase 6**: `T033` y `T034` en paralelo tras `T032`, luego `T035` y `T036`.

---

## Parallel Example: User Story 1 (MVP)

```bash
# 1. Lanzar todas las pruebas TDD de US1 en paralelo (Red):
Task: "T010 [P] [US1] Pruebas contrato/integración backend en backend/api/app/routers/public/leads.test.py"
Task: "T011 [P] [US1] Pruebas unitarias reversión atómica y reintento exponencial en backend/api/tests/unit/test_lead_capture_errors.py"
Task: "T012 [P] [US1] Pruebas unitarias payload y flujo exitoso frontend en frontend/src/tests/lead-capture.test.ts"

# 2. Implementar piezas desacopladas en paralelo (Green):
Task: "T014 [P] [US1] Reintentos exponenciales en backend/api/app/mailer.py"
Task: "T015 [P] [US1] Módulo puro frontend/src/lib/lead-capture.ts"
Task: "T017 [P] [US1] Alinear payload en frontend/src/components/public/UpcomingCollectionCard.astro"
Task: "T018 [P] [US1] Alinear caller en frontend/src/components/public/VariantSelector.astro"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1 (Setup) + Phase 2 (Foundational: migración `0017` aplicada en DB, `lead_audit.py`, `schemas_public.py`, `storefront.ts`).
2. Completar Phase 3 (`US1`): corrige el bloqueo total `422` en todos los callers de `LeadIn`, activa enfriamiento de `15 min`, atomicidad, reintentos exponenciales y paridad anti-enumeración en los 5 estados.
3. **STOP & VALIDATE**: Ejecutar pruebas de `US1` y `astro check` para confirmar que los visitantes ya pueden suscribirse sin error genérico y sin errores TypeScript.

### Incremental Delivery

1. **Incremento 1 (MVP — US1)**: Suscripción fiable, doble opt-in asíncrono, enfriamiento y anti-enumeración (`T001`–`T018`).
2. **Incremento 2 (UX & Accesibilidad — US2)**: Taxonomía cerrada sin fuga interna, mensajes literales exactos, timeout `10 s`, 4 estados UI, doble clic y WCAG 2.1 AA (`T019`–`T024`).
3. **Incremento 3 (Cumplimiento & Estabilidad — US3 + Polish)**: Auditoría estructurada sin PII, documentación sincronizada QG-6 (`backend/api/openapi.json`, `11-seguridad-y-operacion.md`, `README.md`, `AGENT.md`) y 3 corridas consecutivas QG-7 duales sin regresiones (`T025`–`T036`).

---

## Notes

- Toda tarea `[P]` opera sobre archivos independientes sin conflicto de edición.
- Mantener congelamiento estricto (*code freeze*) de código de producción durante la ejecución final de las corridas adversariales de `T035` (Principio II).
- No relajar ninguna restricción `CHECK`, `UNIQUE`, `extra="forbid"` ni `SECURITY DEFINER` para facilitar pruebas.


---

## Phase 7: Convergence

- [X] T037 Actualizar `backend/docs/diccionario-datos.md` en la sección `zaven.subscriptions` incorporando las columnas `last_confirmation_sent_at` (`timestamptz`) y `confirmation_send_count` (`smallint NOT NULL DEFAULT 0`), la restricción `ck_subscriptions_confirmation_send_count_bounds CHECK (confirmation_send_count BETWEEN 0 AND 3)` y los comentarios actualizados de `zaven.register_lead` y `zaven.confirm_subscription` per FR-001 / Constitution QG-6 (partial)
- [X] T038 Garantizar que `PublicLeadApiError` en `frontend/src/lib/public-api.ts` exponga por defecto un mensaje seguro en español acorde a la categoría cerrada y alinear los bloques `catch` de `frontend/src/components/public/UpcomingCollectionCard.astro` y `frontend/src/components/public/VariantSelector.astro` mediante `resolveLeadFeedback(err)` para impedir que muestren códigos internos crudos (`RATE_LIMITED`, `VALIDATION_ERROR`, `TEMPORARY_UNAVAILABLE`) al visitante, cubriendo el comportamiento con pruebas unitarias en `frontend/src/tests/lead-capture.test.ts` per FR-005 / FR-006 / FR-007 (partial)
- [X] T039 Corregir el contraste WCAG 2.1 AA en modo oscuro de `.form-feedback.error` y `.form-feedback.success` en `frontend/src/components/public/LeadCaptureForm.astro` usando `color: var(--color-text-primary)` para el texto de retroalimentación (manteniendo borde e `.feedback-icon` con `--color-error` / `--color-success`, logrando ≥ 9.9:1 en oscuro y ≥ 15:1 en claro frente al mínimo exigido de 4.5:1) y añadir verificación en `frontend/src/tests/lead-capture.test.ts` per FR-014 / Constitution Arquitectura (partial)
- [X] T040 Declarar explícitamente en `POST /v1/leads` (`backend/api/app/routers/public/leads.py` y modelos congelados en `backend/api/app/schemas_public.py`) las respuestas OpenAPI `422` (`LeadStructuredError`), `429` (`LeadRateLimitedError`) y `503` (`LeadStructuredError`) según `specs/037-fix-lead-capture-errors/contracts/lead-capture-api.yaml`, regenerar `backend/api/openapi.json` con `backend/api/scripts/export_openapi.py` y verificar `pytest backend/api/tests/contract.test.py -v` per contracts/lead-capture-api.yaml / FR-001 / Constitution QG-6 (partial)
- [X] T041 Ampliar `tests/adversarial/public_catalog/test_leads_abuse.py` con pruebas explícitas de anti-enumeración/supresión de correo en `pending_throttled` y `already_active` y de rechazo anti-spoofing de cabecera `X-Forwarded-For` no confiable en `/v1/leads`, endurecer las aserciones de `unknown` (`code == "VALIDATION_ERROR"`, sin `details`) en `backend/api/app/routers/public/leads.test.py`, y revalidar QG-7 (3 corridas consecutivas limpias) tras congelar el código productivo per FR-008 / FR-010 / FR-011 / T026 (partial)
