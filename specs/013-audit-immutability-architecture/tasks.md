---
description: "Task list for comprehensive immutability and architecture audit implementation"
---

# Tasks: Auditoría Integral de Arquitectura e Inmutabilidad

**Input**: Design documents from `/specs/013-audit-immutability-architecture/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  
**Tests**: Se ejecutan suites existentes de backend (`pytest`) y frontend (`vitest`) exclusivamente en modo lectura no destructivo para verificar la línea base de no regresión.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Audit Infrastructure & Schema Definition)

**Purpose**: Inicialización del entorno de auditoría, modelos de datos del informe y herramientas de soporte.

- [X] T001 Initialize audit runner working directory and output structure in `backend/scripts/` and `specs/013-audit-immutability-architecture/`
- [X] T002 [P] Implement audit domain data structures in `backend/scripts/audit_domain.py` matching `data-model.md` (`AuditFinding`, `AuditableModule`, `LayerEvaluation`, `RemediationAction`, `CouplingMetric`)
- [X] T003 [P] Implement JSON report generator and schema validator against `specs/013-audit-immutability-architecture/contracts/audit-report.schema.json` in `backend/scripts/audit_report_builder.py`

---

## Phase 2: Foundational (Module Registry & Baseline Verification)

**Purpose**: Infraestructura central que bloquea la ejecución de las historias de usuario; registra el denominador de 30 módulos y valida la línea base no destructiva.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Register the formal denominator of 30 auditable modules across database, backend, and frontend in `backend/scripts/audit_registry.py` matching `data-model.md` section 4
- [X] T005 [P] Execute existing backend test suite in read-only mode to establish baseline non-destructive verification in `backend/api/tests/` per `quickstart.md`
- [X] T006 [P] Execute existing frontend test suite in read-only mode to establish baseline non-destructive verification in `frontend/tests/` per `quickstart.md`
- [X] T007 [P] Create AST parsing and code extraction utilities in `backend/scripts/audit_ast_utils.py` for static inspection of Python and TypeScript files

**Checkpoint**: Foundation ready - user story audit execution can now begin in parallel or sequentially.

---

## Phase 3: User Story 1 - Diagnóstico de Inmutabilidad en Persistencia y Trazabilidad Histórica (Priority: P1) 🎯 MVP

**Goal**: Auditar la capa de persistencia en PostgreSQL (`MOD-DB-01` a `MOD-DB-04`), verificando que las tablas de movimientos de inventario implementen doble barrera append-only, que `tg_immutable_columns()` proteja identificadores históricos, y que las transacciones compuestas con restricciones `DEFERRABLE INITIALLY DEFERRED` garanticen atomicidad estricta y rollback ante fallos al commit.

**Independent Test**: Inspección de catálogo SQL y análisis estático de migraciones confirmando que las existencias no permitan `UPDATE` directo, que existan triggers de inmutabilidad en columnas clave y que no existan rollbacks parciales silenciosos.

- [X] T008 [P] [US1] Create automated database catalog inspection script in `backend/scripts/audit_db_catalog.py` to inspect triggers, permissions, and constraints
- [X] T009 [P] [US1] Audit migrations in `backend/db/migrations/` for `tg_immutable_columns()` triggers on `id`, `public_id`, `created_at`, `sku`, `checksum_sha256`, and `actor`
- [X] T010 [P] [US1] Audit append-only protection on `backend/db/migrations/` for `inventory_movements`, verifying `REVOKE UPDATE, DELETE` and `BEFORE UPDATE OR DELETE` blocking trigger
- [X] T011 [US1] Audit SQL queries in `backend/api/app/db.py` and `backend/api/app/sqlutil.py` verifying absence of direct `UPDATE` on `inventory_levels` and enforcement of placeholders `%s` and `RETURNING id`
- [X] T012 [US1] Audit transactional isolation and commit-time exception handling in `backend/api/app/routers/admin.py` for composite writes with `DEFERRABLE INITIALLY DEFERRED` constraints
- [X] T013 [US1] Compile database persistence findings into `LayerEvaluation` for `LAYER_DB` using `backend/scripts/audit_report_builder.py`

**Checkpoint**: At this point, User Story 1 is fully evaluated and delivers the persistence audit diagnostic (MVP).

---

## Phase 4: User Story 2 - Evaluación de Inmutabilidad, Pureza y Estado en Backend y APIs (Priority: P2)

**Goal**: Auditar esquemas Pydantic (`frozen=True` en Value Objects y configuración vs DTOs transitorios con `extra="forbid"`), pureza funcional en servicios (cero mutación de globals, sin I/O no inyectado, sin mutación in-place de argumentos), ciclo de vida de pools en `db.py`, y aislamiento de `BackgroundTasks` en `MOD-BK-01` a `MOD-BK-08`, `MOD-BS-01` a `MOD-BS-06` y `MOD-BR-01` a `MOD-BR-03`.

**Independent Test**: Análisis estático de AST sobre todos los modelos y servicios de backend certificando el cumplimiento de las 4 reglas objetivas de pureza y las directrices de congelación de Pydantic v2.

- [X] T014 [P] [US2] Implement Python AST scanner in `backend/scripts/audit_backend_ast.py` verifying no module globals mutation, no un-injected I/O, no in-place parameter mutations, and returning new derived copies
- [X] T015 [P] [US2] Audit Pydantic models in `backend/api/app/schemas_admin.py` verifying `model_config = ConfigDict(frozen=True, extra="forbid")` for Value Objects, configuration, and security contexts
- [X] T016 [P] [US2] Audit public schemas in `backend/api/app/schemas_public.py` verifying `extra="forbid"`, `str_strip_whitespace=True`, and masking of internal numeric identifiers
- [X] T017 [US2] Audit service functions in `backend/api/app/services/` for functional purity and absence of in-place argument mutations (`.append()`, `.extend()`, `.update()`)
- [X] T018 [US2] Audit inventory service functions in `backend/api/app/routers/admin/inventory.py` verifying ledger-driven stock updates and pessimistic row locking (`FOR UPDATE`)
- [X] T019 [P] [US2] Audit connection pool lifecycle in `backend/api/app/db.py` verifying `pool_open_timeout_s=10.0s`, `timeout=2.0s` per close, and zero shared mutable state between coroutines
- [X] T020 [P] [US2] Audit background task dispatching in `backend/api/app/routers/admin.py` and `backend/api/app/services/` verifying `BackgroundTasks` execute with isolated connections and primitive immutable arguments
- [X] T021 [US2] Compile backend findings and layer evaluation into `LayerEvaluation` for `LAYER_BACKEND` and `LAYER_API` using `backend/scripts/audit_report_builder.py`

**Checkpoint**: At this point, User Stories 1 AND 2 are complete, covering persistence and backend layers.

---

## Phase 5: User Story 3 - Análisis de Reactividad, Estado y Flujos en Frontend (Priority: P3)

**Goal**: Auditar controladores de interfaz y modo demostración (`MOD-FC-01` a `MOD-FC-05` y `MOD-FS-01` a `MOD-FS-04`), verificando transformaciones inmutables en tablas, clonación profunda con `structuredClone` en `demo-storage.ts`, manejo de `QuotaExceededError` en `sessionStorage`, y cancelación de condiciones de carrera en eventos asíncronos concurrentes.

**Independent Test**: Inspección de código TypeScript de controladores y librerías de cliente confirmando el uso de copias inmutables, ausencia de métodos destructivos (`sort()`, `splice()` in-place), y aislamiento total del estado de demostración.

- [X] T022 [P] [US3] Implement TypeScript static analyzer script in `frontend/scripts/audit_frontend_immutability.mjs` to detect in-place array mutations (`sort()`, `splice()`) and un-cloned references
- [X] T023 [P] [US3] Audit demo storage implementation in `frontend/src/lib/demo-storage.ts` verifying deep cloning via `structuredClone()` on read/write and explicit handling of `QuotaExceededError`
- [X] T024 [P] [US3] Audit table controller in `frontend/src/lib/table-controller.ts` verifying non-destructive filtering, sorting, and pagination creating new copies of state
- [X] T025 [US3] Audit screen controllers in `frontend/src/scripts/inventory.ts` and `frontend/src/scripts/products.ts` for immutable state updates and event listener cleanup
- [X] T026 [US3] Audit product detail controller in `frontend/src/scripts/product-detail.ts` for concurrent UI event handling and race condition cancellation during asynchronous fetches
- [X] T027 [US3] Compile frontend findings into `LayerEvaluation` for `LAYER_FRONTEND` using `backend/scripts/audit_report_builder.py`

**Checkpoint**: All three execution layers (Database, Backend, Frontend) are fully audited.

---

## Phase 6: User Story 4 - Síntesis Arquitectónica, Deuda Técnica y Hoja de Ruta de Remediación (Priority: P4)

**Goal**: Sintetizar los hallazgos en la matriz de severidad, evaluar las métricas de acoplamiento e inestabilidad ($Ce, Ca, I$), auditar la encapsulación mediante el patrón Adapter para librerías externas (Cloudinary), verificar la anonimización bajo Ley 1581 (`anonymize_lead`), y emitir el informe integral y el plan de remediación priorizado.

**Independent Test**: Generación exitosa de `specs/013-audit-immutability-architecture/audit-report.md` validado contra `audit-report.schema.json` cubriendo el 100% de los 30 módulos y satisfaciendo las 7 secciones obligatorias.

- [X] T028 [P] [US4] Implement coupling and instability analyzer in `backend/scripts/audit_coupling_metrics.py` computing $Ca$, $Ce$, and $I = Ce / (Ca + Ce)$ across all 30 modules
- [X] T029 [P] [US4] Audit media service in `backend/api/app/services/cloudinary_service.py` verifying Adapter/Anti-Corruption Layer encapsulation for Cloudinary binary streaming buffers
- [X] T030 [P] [US4] Audit Habeas Data implementation in `backend/api/app/routers/admin/people.py` and `0005_leads.up.sql` verifying irreversible anonymization via `anonymize_lead` while preserving `audit.change_log` inmutability
- [X] T031 [US4] Categorize all identified findings by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) and assign actionable `RemediationAction` items with phase, effort, and regression risk in `specs/013-audit-immutability-architecture/audit-report.json`
- [X] T032 [US4] Generate the final comprehensive audit report in `specs/013-audit-immutability-architecture/audit-report.md` fulfilling the 7 mandatory sections required by the specification

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validación integral, verificación de esquemas y garantía de no regresión en todo el repositorio.

- [X] T033 [P] Validate final `audit-report.json` against `specs/013-audit-immutability-architecture/contracts/audit-report.schema.json`
- [X] T034 [P] Run validation walkthrough commands in `specs/013-audit-immutability-architecture/quickstart.md` ensuring reproducibility
- [X] T035 Review and verify zero code drift or accidental production file mutations via git status check

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1["Phase 1: Setup"] --> P2["Phase 2: Foundational (Blocking)"]
    P2 --> P3["Phase 3: User Story 1 (P1 - DB MVP)"]
    P2 --> P4["Phase 4: User Story 2 (P2 - Backend)"]
    P2 --> P5["Phase 5: User Story 3 (P3 - Frontend)"]
    P3 & P4 & P5 --> P6["Phase 6: User Story 4 (P4 - Synthesis & Remediation)"]
    P6 --> P7["Phase 7: Polish & Validation"]
```

- **Setup (Phase 1)**: Sin dependencias previas; inicializa herramientas y esquemas.
- **Foundational (Phase 2)**: Depende de Phase 1; bloquea todas las historias de usuario hasta registrar los 30 módulos y validar las pruebas base.
- **User Stories (Phases 3, 4, 5)**: Pueden ejecutarse secuencialmente por prioridad (P1 → P2 → P3) o en paralelo si se dispone de capacidad.
- **User Story 4 (Phase 6)**: Depende de la finalización de US1, US2 y US3 para consolidar la totalidad de hallazgos.
- **Polish (Phase 7)**: Depende de Phase 6 para la validación del contrato JSON final.

---

## Parallel Opportunities

```bash
# Ejecución en paralelo de utilidades de infraestructura (Phase 1):
Task: "Implement audit domain data structures in backend/scripts/audit_domain.py"
Task: "Implement JSON report generator in backend/scripts/audit_report_builder.py"

# Ejecución en paralelo de inspecciones estáticas de persistencia (Phase 3 - US1):
Task: "Audit migrations for tg_immutable_columns() in backend/db/migrations/"
Task: "Audit append-only protection for inventory_movements in backend/db/migrations/"

# Ejecución en paralelo de análisis de modelos y pool backend (Phase 4 - US2):
Task: "Audit Pydantic models in backend/api/app/schemas_admin.py"
Task: "Audit public schemas in backend/api/app/schemas_public.py"
Task: "Audit connection pool lifecycle in backend/api/app/db.py"

# Ejecución en paralelo de análisis de frontend (Phase 5 - US3):
Task: "Audit demo storage implementation in frontend/src/lib/demo-storage.ts"
Task: "Audit table controller in frontend/src/lib/table-controller.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar Phase 1: Setup (T001 - T003).
2. Completar Phase 2: Foundational (T004 - T007).
3. Completar Phase 3: User Story 1 (T008 - T013).
4. **Validar MVP**: Verificar el diagnóstico de persistencia y triggers de base de datos de forma autónoma.

### Entrega Incremental
1. Añadir Phase 4: User Story 2 (Backend & APIs) → Validar pureza funcional y esquemas congelados.
2. Añadir Phase 5: User Story 3 (Frontend) → Validar inmutabilidad reactiva y modo demostración.
3. Añadir Phase 6: User Story 4 (Síntesis) → Emitir matriz de riesgos, métricas SOLID y plan de remediación priorizado.
4. Finalizar con Phase 7: Polish → Certificar validación contra JSON Schema y cero mutaciones accidentales.

---

## Notes

- Todas las tareas respetan estrictamente la directriz de **no destrucción**: no modifican código productivo durante la inspección.
- Las tareas marcadas con `[P]` pueden ejecutarse concurrentemente en hilos o subagentes independientes al no compartir archivos de salida.
- Toda evidencia recolectada incluye ruta de archivo relativa y rango de líneas conforme al contrato `audit-report.schema.json`.
