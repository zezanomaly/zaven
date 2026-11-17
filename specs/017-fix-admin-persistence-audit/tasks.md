# Tasks: Corrección de Persistencia y Auditoría Integral de Módulos Administrativos

**Input**: Design documents from `specs/017-fix-admin-persistence-audit/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`  
**Constitution**: Strict adherence to Principles I (Database Authority), II (TDD Test-First), III (Clean Code), IV (Security/Privacy), and V (PostgreSQL `%s`, `RETURNING`, `Database` pool).

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecución en paralelo permitida (archivos independientes sin dependencias bloqueantes)
- **[Story]**: Historia de usuario asociada (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Infraestructura Compartida y Configuración de Auditoría)

**Purpose**: Verificación de prerrequisitos del entorno y configuración de línea base de pruebas.

- [x] T001 Inspect and verify environment prerequisites (PostgreSQL 16 connection and database schemas `zaven` and `audit` active) in `backend/api/app/config.py` and `backend/api/app/db.py`
- [x] T002 [P] Establish test baseline and verify test execution runner (`pytest backend/api/app/routers/admin/`) in `backend/api/app/routers/admin/catalog.test.py`

---

## Phase 2: Foundational (Infraestructura Bloqueante de Persistencia y Errores)

**Purpose**: Blindaje transversal del generador SQL dinámico y matriz de excepciones de PostgreSQL.

**⚠️ CRITICAL**: Ninguna tarea de historias de usuario puede comenzar hasta que esta fase esté completada.

- [x] T003 [P] Define canonical immutable column whitelist dictionary `TABLE_COLUMNS: dict[str, set[str]]` and implement defensive field filtering in `backend/api/app/sqlutil.py` for tables `collections`, `products`, `product_variants`, `product_media`, `colors`, `fit_types`, `print_techniques`, `size_charts`, and `media_assets`
- [x] T004 [P] Implement zero-row update handling returning `None` in `update_row` in `backend/api/app/sqlutil.py` to support explicit concurrency conflict detection
- [x] T005 [P] Implement PostgreSQL SQLSTATE exception translation matrix in `backend/api/app/errors.py` to map `UndefinedColumn` (`42703`) to `ApiError(422, "undefined_column", ...)`, `UniqueViolation` (`23505`) to `ApiError(409, ...)`, `ForeignKeyViolation` (`23503`) to `ApiError(400/422, ...)`, `CheckViolation` (`23514`) to `ApiError(422, ...)`, `NotNullViolation` (`23502`) to `ApiError(422, ...)`, and operational/pool timeouts (`08006`, `08001`, `57P01`, `PoolTimeout`) to `ApiError(503, "busy", ..., headers={"Retry-After": "2"})`

**Checkpoint**: Base de persistencia y excepciones blindada - puede comenzar la implementación de historias de usuario.

---

## Phase 3: User Story 1 - Creación y Edición Confiable de Colecciones de Lanzamiento (Priority: P1) 🎯 MVP

**Goal**: Permitir la creación y edición de colecciones (drops) sin fallos SQLSTATE 42703, resolviendo el alias semántico `title` -> `name`, respetando la restricción de fecha de lanzamiento y manejando duplicados (`slug_taken`).

**Independent Test**: Ejecutar `pytest backend/api/app/routers/admin/catalog.test.py -k test_collection` y validar la creación con `title`, con `name`, con slug duplicado (409) y actualización con `title`.

### Tests para User Story 1 (TDD Obligatorio) 🧪

- [x] T006 [P] [US1] Write failing unit and integration tests in `backend/api/app/routers/admin/catalog.test.py` for collection creation with `title` alias, with `name`, with duplicate slug (`slug_taken` 409), missing `launch_at` in published state (`launch_at_required` 422), and patch updating collection with `title`

### Implementación para User Story 1

- [x] T007 [US1] Implement domain normalization helper `_clean_collection_data(data: dict[str, Any]) -> dict[str, Any]` in `backend/api/app/services/catalog_service.py` to map `title` to `name`, pop `title`, and retain only canonical columns `slug` (pattern `^[a-z0-9]+(-[a-z0-9]+)*$`, max 80), `name` (1-120 chars), `description` (max 5000 chars), `status` (`draft`, `published`, `archived`), `launch_at`, `cover_media_id`, and `cover_mobile_media_id`
- [x] T008 [US1] Update `create_collection` and `patch_collection` in `backend/api/app/services/catalog_service.py` to sanitize payloads with `_clean_collection_data` prior to `insert_row` and `update_row`
- [x] T009 [US1] Update `create_collection` and `patch_collection` endpoints in `backend/api/app/routers/admin/catalog.py` to raise `ApiError(404, "not_found", "Colección no encontrada")` when `patch_collection` returns `None` (0 rows affected)
- [x] T010 [P] [US1] Verify frontend contract alignment in `frontend/src/scripts/collections.ts` to ensure payload submission conforms to `CollectionCreateInput` and error toasts handle `slug_taken` and `launch_at_required`

**Checkpoint**: User Story 1 (MVP) completamente funcional y probada de forma independiente.

---

## Phase 4: User Story 2 - Alta y Consulta Íntegra de Prendas en el Catálogo (Priority: P1)

**Goal**: Garantizar la persistencia y lectura consistente de prendas, variantes y galería multimedia, asegurando transacciones atómicas multi-tabla y descarte de campos auxiliares.

**Independent Test**: Ejecutar `pytest backend/api/app/routers/admin/catalog.test.py -k test_product` y verificar la creación de prendas con código, variantes, imágenes y rollback ante errores de claves foráneas.

### Tests para User Story 2 (TDD Obligatorio) 🧪

- [x] T011 [P] [US2] Write failing integration tests in `backend/api/app/routers/admin/catalog.test.py` for product creation with mandatory attributes, variant association, media attachment, and atomic transaction rollback on invalid foreign key

### Implementación para User Story 2

- [x] T012 [US2] Update `_resolve_product_refs` in `backend/api/app/services/catalog_service.py` to enforce verbatim column constraints for `code` (pattern `^[A-Z0-9]{2,8}$`), `slug`, `name`, `collection_id`, `price_cop` (minimum 1), `sort_order`, `status` (`draft`, `published`, `archived`), and discard any auxiliary unmodeled fields prior to `insert_row`
- [x] T013 [US2] Implement atomic transaction multi-table persistence in `backend/api/app/services/catalog_service.py` for creating products, variants (`product_variants`), and media (`product_media`) under `async with db.admin(...)` with complete rollback on partial failure
- [x] T014 [US2] Update `patch_product` in `backend/api/app/routers/admin/catalog.py` and `backend/api/app/services/catalog_service.py` to handle zero rows updated with `not_found("Pieza")`

**Checkpoint**: User Stories 1 y 2 completamente operativas e integradas.

---

## Phase 5: User Story 3 - Registro Fiable de Movimientos y Niveles de Inventario (Priority: P2)

**Goal**: Auditar y certificar que los movimientos del libro mayor de inventario se persistan con integridad append-only y que los saldos se actualicen respetando restricciones CHECK de no negatividad.

**Independent Test**: Ejecutar `pytest backend/api/app/routers/admin/inventory.test.py` y validar movimientos de entrada, salida y rechazo con HTTP 409 ante stock insuficiente.

### Tests para User Story 3 (TDD Obligatorio) 🧪

- [x] T015 [P] [US3] Write failing integration tests in `backend/api/app/routers/admin/inventory.test.py` for inventory movements with positive restock, negative sale, and rejection with HTTP 409 (`insufficient_stock`) when quantity delta would drive stock below zero (`ck_inventory_levels_on_hand_non_negative`)

### Implementación para User Story 3

- [x] T016 [US3] Verify and ensure static SQL query consistency in `backend/api/app/routers/admin/inventory.py` for `create_movement`, `list_movements`, `list_inventory`, and `low_stock`, validating `%s` placeholders and `RETURNING id, quantity_delta, reason, reference, note, created_at, created_by`
- [x] T017 [US3] Audit threshold patch in `backend/api/app/routers/admin/inventory.py` to ensure `UPDATE zaven.inventory_levels` handles zero rows updated with `not_found("Variante")`

**Checkpoint**: Módulo de inventario auditado y blindado contra desajustes de esquema.

---

## Phase 6: User Story 4 - Consulta de Trazabilidad y Registro de Auditoría de Operaciones (Priority: P2)

**Goal**: Garantizar la consulta confiable de la bitácora histórica de cambios (`audit.change_log`), filtrado por entidad/acción y despliegue preciso de diferencias entre versiones.

**Independent Test**: Ejecutar `pytest backend/api/app/routers/admin/ops.test.py` y verificar que las consultas de auditoría retornan estructuras válidas con paginación y filtros.

### Tests para User Story 4 (TDD Obligatorio) 🧪

- [x] T018 [P] [US4] Write regression tests in `backend/api/app/routers/admin/ops.test.py` querying audit events with table, action, and actor filters, verifying `old_values` and `new_values` JSON structures and pagination parameters

### Implementación para User Story 4

- [x] T019 [US4] Audit and verify query parameters and column aliases in `backend/api/app/routers/admin/ops.py` for `audit_events`, `record_history`, and `price_timeline` to guarantee schema parity with `audit.change_log`

**Checkpoint**: Módulo de auditoría validado con trazabilidad íntegra.

---

## Phase 7: User Story 5 - Captación y Gestión de Interesados con Privacidad Estricta (Priority: P3)

**Goal**: Permitir la consulta de interesados por colección y la ejecución de supresión/anonimización bajo Habeas Data mediante procedimientos almacenados seguros.

**Independent Test**: Ejecutar `pytest backend/api/app/routers/admin/people.test.py` y verificar `launch_list`, `unsubscribe_lead` y `anonymize_lead`.

### Tests para User Story 5 (TDD Obligatorio) 🧪

- [x] T020 [P] [US5] Write regression tests in `backend/api/app/routers/admin/people.test.py` for `GET /admin/v1/collections/{slug}/launch-list`, `POST /admin/v1/leads/{public_id}/unsubscribe`, and `POST /admin/v1/leads/{public_id}/anonymize`

### Implementación para User Story 5

- [x] T021 [US5] Audit and verify stored procedure invocations in `backend/api/app/routers/admin/people.py` (`zaven.unsubscribe_lead(%s)` and `zaven.anonymize_lead(%s)`) ensuring proper `UUID` parameter passing and 404 handling when lead is not found

**Checkpoint**: Todos los 5 módulos administrativos auditados y certificados.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Verificación de compuertas de calidad constitucionales (OpenAPI QG-6 y Deriva QG-4) y guía rápida.

- [x] T022 [P] Export synchronized OpenAPI specification schema to `backend/api/openapi.json` using `python backend/api/scripts/export_openapi.py`
- [x] T023 Run OpenAPI contract verification suite in `backend/api/tests/contract.test.py` to confirm 100% test pass rate (Quality Gate QG-6)
- [x] T024 Run schema drift detection script `bash scripts/check_drift.sh` to confirm 0 differences with `expected_schema.json` (Quality Gate QG-4)
- [x] T025 Execute complete end-to-end quickstart validation guide in `specs/017-fix-admin-persistence-audit/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
graph TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> P3[Phase 3: US1 - Colecciones MVP]
    P2 --> P4[Phase 4: US2 - Piezas Catálogo]
    P2 --> P5[Phase 5: US3 - Inventario]
    P2 --> P6[Phase 6: US4 - Auditoría]
    P2 --> P7[Phase 7: US5 - Interesados]
    P3 --> P8[Phase 8: Polish & Quality Gates]
    P4 --> P8
    P5 --> P8
    P6 --> P8
    P7 --> P8
```

- **Setup (Phase 1)**: Sin dependencias iniciales.
- **Foundational (Phase 2)**: Depende de Setup; **bloquea todas las historias de usuario**.
- **User Stories (Phases 3-7)**: Dependen de Foundational; pueden ejecutarse secuencialmente en orden de prioridad (`US1` -> `US2` -> `US3` -> `US4` -> `US5`) o en paralelo por componentes aislados.
- **Polish (Phase 8)**: Requiere la finalización de las historias de usuario para exportar OpenAPI y verificar derivas.

---

## Parallel Execution Examples

### User Story 1 (Colecciones)
```bash
# Ejecutar tests de User Story 1:
pytest backend/api/app/routers/admin/catalog.test.py -k test_collection -v

# Validar en paralelo frontend y backend:
Task T006: Tests en backend/api/app/routers/admin/catalog.test.py
Task T010: Verificación de frontend en frontend/src/scripts/collections.ts
```

### User Story 2 (Piezas)
```bash
# Ejecutar tests de User Story 2:
pytest backend/api/app/routers/admin/catalog.test.py -k test_product -v
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar **Phase 1: Setup** (T001 - T002).
2. Completar **Phase 2: Foundational** (T003 - T005).
3. Completar **Phase 3: User Story 1** (T006 - T010).
4. **Validación de Parada**: Ejecutar pruebas de creación/edición de colecciones y verificar erradicación del error 42703.

### Entrega Incremental
1. Setup + Foundational -> Cimientos blindados con `TABLE_COLUMNS` y matriz `ApiError`.
2. User Story 1 -> Fix crítico de colecciones (MVP operativo).
3. User Story 2 -> Persistencia atómica de prendas, variantes y multimedia.
4. User Story 3 -> Verificación de inventario append-only y saldos.
5. User Story 4 -> Verificación de trazabilidad y diffs de auditoría.
6. User Story 5 -> Verificación de interesados y Habeas Data.
7. Polish -> Exportación de `openapi.json` y verificación de `scripts/check_drift.sh`.
