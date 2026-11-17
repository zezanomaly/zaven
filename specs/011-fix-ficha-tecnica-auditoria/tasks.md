---
description: "Task list for Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas"
---

# Tasks: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas

**Input**: Design documents from `specs/011-fix-ficha-tecnica-auditoria/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (tech stack, architecture), `spec.md` (user stories US1, US2, US3), `data-model.md` (entities & constraints), `contracts/` (OpenAPI and frontend client interfaces)  
**Tests**: Included per ZAVEN Constitution Principle II (*Desarrollo Guiado por Pruebas y Verificación Empírica*) and `plan.md`  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`). Omitted in Setup, Foundational, and Polish phases.
- Exact file paths included in every task description.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificación de infraestructura compartida, contenedores Docker y dependencias de ejecución

- [X] T001 Verify Docker containers (`zaven-api-1`, `zaven-db-1`) health and frontend dependencies in `frontend/package.json`
- [X] T002 Verify database connectivity and schema readiness for `zaven.size_charts`, `zaven.size_chart_measurements`, and `zaven.products` in `backend/api/app/db.py`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure and backend services that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this foundational phase is complete.

- [X] T003 [P] Add contract test for `GET /admin/v1/size-charts` in `backend/api/app/routers/admin/catalog.test.py` verifying 200 OK array structure and 401 unauthorized status
- [X] T004 Implement `GET /admin/v1/size-charts` endpoint in `backend/api/app/routers/admin/catalog.py` returning `list[AdminSizeChartOut]` using `db.admin(actor.audit_name)` with positional `%s` parameters, joined with `zaven.size_chart_measurements` ordered by `sizes.sort_order`, protected by `require_admin` dependency
- [X] T005 Regenerate and sync OpenAPI schema in `backend/api/openapi.json` via `backend/api/scripts/export_openapi.py` and verify zero discrepancies in `backend/api/tests/contract.test.py`
- [X] T006 [P] Update `getSizeCharts(): Promise<SizeChart[]>` in `frontend/src/lib/api.ts` to consume `GET /admin/v1/size-charts` with fallback to `DemoStorage.getSizeCharts()` in demo mode per `specs/011-fix-ficha-tecnica-auditoria/contracts/frontend-api-client.contract.ts`
- [X] T007 [P] Align `getVariants(productCode)` and `getProductMedia(productCode)` in `frontend/src/lib/api.ts` to consume canonical route `/admin/v1/products/{code}` instead of numeric IDs per FR-004a

**Checkpoint**: Foundational API endpoint and client methods ready - user story implementation can now begin.

---

## Phase 3: User Story 1 - Consulta Inmediata y Exitosa de Ficha Técnica tras Registro (Priority: P1) 🎯 MVP

**Goal**: Tras registrar una prenda (ej. código `PRU`), el operador es redirigido automáticamente a la Ficha Técnica (`/admin/products/detail?code=PRU`), visualizando inmediatamente los datos persistidos y pestañas activas sin falsos 404 ni bloqueos por fallas auxiliares.

**Independent Test**: Registrar una prenda con código `PRU` (validado con patrón `^[A-Z0-9_-]{2,30}$`), verificar redirección automática a `/admin/products/detail?code=PRU` y comprobar que la interfaz carga título, código, colección, precio y pestañas sin mensaje de "Prenda no encontrada".

### Tests for User Story 1 🧪

> **NOTE: Write these tests FIRST, ensure they fail or expose current limitations before implementation**

- [X] T008 [P] [US1] Add unit tests in `frontend/src/scripts/product-detail.test.ts` verifying graceful degradation and successful rendering when auxiliary calls (`api.getSizeCharts()` or `api.getCollections()`) fail or reject
- [X] T009 [P] [US1] Add unit tests in `frontend/src/scripts/product-detail.test.ts` verifying `PRODUCT_CODE_PATTERN` validates codes matching `^[A-Z0-9_-]{2,30}$` (including 2-character codes like `DI`) and verifying immediate binding of `#btn-publish-flow` to `/admin/products/publish?code=<CODE>` upon code resolution

### Implementation for User Story 1

- [X] T010 [US1] Update `PRODUCT_CODE_PATTERN` from `/^[A-Z0-9_-]{3,30}$/` to `/^[A-Z0-9_-]{2,30}$/` and ensure `resolveProductCode()` applies `.trim().toUpperCase()` before validating the code parameter in `frontend/src/scripts/product-detail.ts` per FR-001 and Edge Cases
- [X] T011 [US1] Refactor `loadProductData()` in `frontend/src/scripts/product-detail.ts` to normalize incoming `?code=` via `.trim().toUpperCase()` prior to resolution, and decouple primary garment retrieval (`api.getProductByCode`) from auxiliary catalog queries (`api.getCollections`, `api.getSizeCharts`) using resilient error isolation so auxiliary service failure does not block product display per FR-006
- [X] T012 [US1] Implement immediate href binding for `#btn-publish-flow` to `/admin/products/publish?code=${encodeURIComponent(currentCode)}` during initial code resolution phase in `frontend/src/scripts/product-detail.ts`
- [X] T013 [US1] Update action bar button markup and default accessibility attributes for `#btn-publish-flow` in `frontend/src/pages/admin/products/detail.astro`
- [X] T014 [US1] Implement non-blocking warning state in `#tab-guia-tallas` within `frontend/src/scripts/product-detail.ts` when size charts list is empty or unavailable without degrading general product tabs

**Checkpoint**: User Story 1 (MVP) is fully functional and independently testable. Freshly created garments (`PRU`) load immediately on Ficha Técnica.

---

## Phase 4: User Story 2 - Flujo Íntegro y Conducente a la Auditoría de Publicación (Priority: P1)

**Goal**: Desde la Ficha Técnica, el operador hace clic en "Auditar Publicación" para ser conducido a `/admin/products/publish?code=PRU`, visualizando el resumen de la prenda y el checklist de los 9 requisitos evaluados reactivamente, sin alertas modales intrusivas (`alert()`).

**Independent Test**: Abrir la ficha técnica de una prenda en borrador, hacer clic en "Auditar Publicación", comprobar que se navega a `/admin/products/publish?code=PRU` con resumen visible, checklist de 9 reglas evaluado (PASS/FAIL) y cero diálogos `window.alert()`.

### Tests for User Story 2 🧪

- [X] T015 [P] [US2] Add unit tests in `frontend/tests/publish.test.ts` asserting eradication of `window.alert()` and verifying rendering of inline alert banners and empty state card when code parameter is absent
- [X] T016 [P] [US2] Add unit tests in `frontend/tests/publish.test.ts` validating reactive evaluation of all 9 publication requirements against FR-009 criteria: (1) `price_cop > 0`, (2) `fit_type_id` not null, (3) `print_technique_id` not null, (4) `fabric_composition` non-empty, (5) `care_instructions` non-empty, (6) `specs_verified_at` timestamp present, (7) at least one variant with `is_active = true`, (8) at least one media asset with `role = 'cover'`, (9) `size_chart_id` assigned with complete measurements

### Implementation for User Story 2

- [X] T017 [US2] Eradicate `window.alert()` calls in `frontend/src/scripts/publish.ts` and replace them with inline banner notifications for missing code and query errors per FR-008 and SC-003
- [X] T018 [US2] Update `frontend/src/pages/admin/products/publish.astro` to add inline alert notification container, accessible role attributes, and guarantee return link `#link-back-product` preserves `?code=<CODIGO>`
- [X] T019 [US2] Refactor `evaluateRequirements()` in `frontend/src/scripts/publish.ts` to implement exact PASS/FAIL logic for the 9 publication rules defined in FR-009 matching `v_admin_product_readiness`
- [X] T020 [US2] Implement controlled empty state card in `frontend/src/scripts/publish.ts` when accessed without `?code=` query parameter, displaying guidance message and direct button to return to catalog per FR-010

**Checkpoint**: User Stories 1 AND 2 are complete. Full round-trip workflow from Garment Creation -> Ficha Técnica -> Auditoría de Publicación works seamlessly.

---

## Phase 5: User Story 3 - Diagnóstico Preciso y Manejo Asertivo de Errores de Consulta (Priority: P2)

**Goal**: Diferenciar de forma nítida en la interfaz entre un recurso legítimamente inexistente (HTTP 404: "Prenda no encontrada") y un problema técnico de comunicación (HTTP 405/5xx/red: "Error de comunicación con el servicio" + botón "Reintentar").

**Independent Test**: Consultar código inexistente (`INEXISTENTE99`) y verificar vista 404 "Prenda no encontrada"; simular respuesta HTTP 500 o fallo de conexión y verificar mensaje "Error de comunicación con el servicio" con botón funcional de "Reintentar".

### Tests for User Story 3 🧪

- [X] T021 [P] [US3] Add unit tests in `frontend/src/scripts/product-detail.test.ts` verifying strict discrimination between HTTP 404 responses and HTTP 405/5xx/network errors, asserting different DOM rendering functions are executed

### Implementation for User Story 3

- [X] T022 [US3] Implement `renderServiceErrorState(code: string, error: unknown, retryFn: () => void): void` in `frontend/src/scripts/product-detail.ts` displaying connection failure alert with retry button
- [X] T023 [US3] Update error handling in `loadProductData()` in `frontend/src/scripts/product-detail.ts` to route HTTP 404 to `renderNotFoundState(code)` and HTTP 405/5xx/network failures to `renderServiceErrorState(...)` per FR-007
- [X] T024 [US3] Add service error banner container `#product-service-error` with retry action trigger in `frontend/src/pages/admin/products/detail.astro`

**Checkpoint**: All three user stories are functional and independently verified.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral, cumplimiento constitucional de CSS por capas, y ejecución de suites de pruebas completas

- [X] T025 [P] Audit CSS styling in `frontend/src/pages/admin/products/detail.astro` and `frontend/src/pages/admin/products/publish.astro` ensuring strict adherence to `@layer` architecture and design tokens without hardcoded hex colors outside `tokens/_primitives.css`
- [X] T026 Execute full backend test suite (`pytest backend/api/tests/ -v` and `pytest backend/api/app/routers/admin/catalog.test.py -v`) ensuring 100% pass rate
- [X] T027 Execute full frontend test suite (`npm --prefix frontend test`) ensuring 100% pass rate across all 15+ test suites
- [X] T028 Validate 5 manual end-to-end scenarios specified in `specs/011-fix-ficha-tecnica-auditoria/quickstart.md` (PRU creation, audit transition, F5 reload, genuine 404, missing code in publish)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion - **BLOCKS all user stories**.
- **User Stories (Phases 3-5)**: All depend on Foundational (Phase 2) completion.
  - **User Story 1 (P1)**: Can proceed immediately once Phase 2 is complete.
  - **User Story 2 (P1)**: Depends on Phase 2; integrates with US1 navigation button, but independently testable.
  - **User Story 3 (P2)**: Depends on Phase 2; enhances error handling in US1.
- **Polish (Phase 6)**: Depends on all user stories (US1, US2, US3) being complete.

### User Story Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T002)"] --> Foundation["Phase 2: Foundational (T003-T007)"]
    Foundation --> US1["Phase 3: User Story 1 (P1 - MVP)<br/>Ficha Técnica Resiliente (T008-T014)"]
    Foundation --> US2["Phase 4: User Story 2 (P1)<br/>Auditoría de Publicación (T015-T020)"]
    US1 --> US3["Phase 5: User Story 3 (P2)<br/>Diagnóstico 404 vs 5xx (T021-T024)"]
    US1 --> Polish["Phase 6: Polish & Verification (T025-T028)"]
    US2 --> Polish
    US3 --> Polish
```

### Within Each User Story

1. Tests MUST be written FIRST and fail or expose current gaps.
2. Core client / schema updates before UI markup.
3. UI template adjustments (`.astro`) before script integration (`.ts`).
4. Story complete and validated before advancing.

---

## Parallel Opportunities

- **Phase 1**:
  - `T001` (Docker & frontend deps) and `T002` (DB connectivity) can run in parallel.
- **Phase 2**:
  - `T003` (contract test) can run in parallel with `T006` (`getSizeCharts` client method) and `T007` (`getVariants`/`getProductMedia` client alignment).
- **Phase 3 (User Story 1)**:
  - `T008` (resilience test) and `T009` (regex & publish button test) can run in parallel.
- **Phase 4 (User Story 2)**:
  - `T015` (alert eradication test) and `T016` (9-requirements evaluation test) can run in parallel.
- **Phase 5 (User Story 3)**:
  - `T021` (404 vs 5xx discrimination test) can run in parallel with other test preparation.
- **Phase 6**:
  - `T025` (CSS layer audit) can run in parallel with test suite preparation.

---

## Parallel Example: User Story 1

```bash
# Launch both test files/suites for User Story 1 in parallel:
Task T008: "Add unit tests in frontend/src/scripts/product-detail.test.ts for resilient loading"
Task T009: "Add unit tests in frontend/src/scripts/product-detail.test.ts verifying PRODUCT_CODE_PATTERN and early binding"
```

## Parallel Example: User Story 2

```bash
# Launch both test tasks for User Story 2 in parallel:
Task T015: "Add unit tests in frontend/tests/publish.test.ts asserting eradication of window.alert()"
Task T016: "Add unit tests in frontend/tests/publish.test.ts validating reactive evaluation of 9 rules"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete **Phase 1: Setup** (T001-T002).
2. Complete **Phase 2: Foundational** (T003-T007) - *Resolves root cause 405 error on backend and exposes size charts*.
3. Complete **Phase 3: User Story 1** (T008-T014) - *Unblocks immediate viewing of newly registered garments (`PRU`)*.
4. **STOP and VALIDATE**: Run Scenario 1 from `specs/011-fix-ficha-tecnica-auditoria/quickstart.md` to confirm `PRU` loads with zero 404 errors.

### Incremental Delivery

1. **Increment 1 (MVP)**: Garment registration redirects cleanly to Ficha Técnica; auxiliary catalog calls are resilient; data is immediately visible.
2. **Increment 2 (US2)**: "Auditar Publicación" button navigates smoothly to Auditoría; zero `alert()`; 9 publication criteria evaluated accurately.
3. **Increment 3 (US3)**: Robust error discrimination separates missing products (404) from service outages (5xx/network) with retry mechanism.
4. **Increment 4 (Polish)**: CSS `@layer` validation, full test suites passing, and quickstart scenarios verified.

---

## Notes

- All tasks follow strict format: `- [ ] T### [P?] [US#?] <description with file path>`
- All constraints from `data-model.md` (`^[A-Z0-9_-]{2,30}$`, `AdminSizeChartOut`, 9 publication rules) are quoted verbatim in task definitions.
- Commit after each task or cohesive task pair.
- Verify tests fail before implementation (Test-First principle).
