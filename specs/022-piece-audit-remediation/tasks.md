# Tasks: Corrección Integral del Proceso de Auditoría y Ficha Técnica de Piezas

**Input**: Design documents from `specs/022-piece-audit-remediation/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/`

**Tests**: Se incluyen tareas de pruebas automatizadas frontend (Vitest) y backend (Pytest) para asegurar la integridad de contratos y la erradicación de falsos rechazos según el Principio II de la Constitución de ZAVEN.

**Organization**: Las tareas están agrupadas por historia de usuario para permitir implementación y verificación independiente de cada incremento.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias bloqueantes)
- **[Story]**: Historia de usuario a la que pertenece la tarea (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- Rutas exactas incluidas en cada descripción

## Path Conventions

- **Frontend**: `frontend/src/` (Astro, TypeScript, Vitest)
- **Backend API**: `backend/api/app/` (FastAPI, Pydantic v2, Pytest)
- **Documentación de diseño**: `specs/022-piece-audit-remediation/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Definición de interfaces compartidas y contratos de datos para soportar la ficha técnica y la auditoría.

- [x] T001 [P] Define shared TypeScript interfaces in `frontend/src/types/catalog.ts` (`FitType` with code `^[a-z][a-z0-9_]*$`, `PrintTechnique`, `SizeRef`, `ReferenceData`, and extend `Product` with `fabric_weight_gsm: number | null`)
- [x] T002 [P] Synchronize frontend audit and form contract interfaces in `specs/022-piece-audit-remediation/contracts/frontend-audit.contract.ts` ensuring strict compatibility with `frontend/src/types/catalog.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura de clientes API y almacén de estado reactivo requerida por todas las historias de usuario.

**⚠️ CRITICAL**: Ninguna historia de usuario puede implementarse hasta completar esta fase.

- [x] T003 [P] Implement `getReference()` method in `frontend/src/lib/api.ts` to consume `GET /admin/v1/reference` returning `ReferenceData` (`sizes`, `colors`, `fit_types`, `print_techniques`)
- [x] T004 [P] Implement mock `getReference()` in `frontend/src/lib/demo-storage.ts` returning static reference collections for isolated demo mode
- [x] T005 Update `frontend/src/scripts/publish/state.ts` to extend `PublishState` with `currentVariants: ProductVariant[]` and `currentMedia: ProductMediaDetail[]` along with getters and setters (`getCurrentVariants`, `setCurrentVariants`, `getCurrentMedia`, `setCurrentMedia`)

**Checkpoint**: Base lista: cliente de referencias y almacén de estado preparados para desacoplar el flujo de datos.

---

## Phase 3: User Story 1 - Captura y Edición de Especificaciones Técnicas en Datos Generales (Priority: P1) 🎯 MVP

**Goal**: Permitir al catalogador registrar, editar y conservar en Datos Generales los 5 campos técnicos obligatorios: Corte/Fit, Técnica de Impresión, Composición Textil, Gramaje (1..1000 g/m²) e Instrucciones de Cuidado, consumiendo el catálogo oficial de referencias.

**Independent Test**: Ingresar a `/admin/products/detail?code=...`, diligenciar Corte/Fit, Técnica, Composición, Gramaje y Cuidados, guardar el formulario, recargar la página (`F5`) y confirmar que los valores persisten intactos.

### Tests for User Story 1 ⚠️

> **NOTE: Escribir estas pruebas primero y verificar que fallen antes de implementar**

- [x] T006 [P] [US1] Add unit tests in `frontend/src/scripts/product-detail.test.ts` for technical fields validation in `buildProductPatchPayload` (`fabric_weight_gsm BETWEEN 1 AND 1000`, `fabric_composition` max 200 chars, `care_instructions` max 1000 chars)
- [x] T007 [P] [US1] Add backend contract integration tests in `backend/api/app/routers/admin/catalog.test.py` for `PATCH /admin/v1/products/{code}` updating `fit_type_code`, `print_technique_code`, `fabric_composition`, `fabric_weight_gsm`, and `care_instructions`

### Implementation for User Story 1

- [x] T008 [P] [US1] Add HTML inputs in `frontend/src/pages/admin/products/detail.astro` for Corte/Fit (`#detail-fit-type`), Técnica de Impresión (`#detail-print-technique`), Composición Textil (`#detail-fabric-composition`, max 200 chars), Gramaje (`#detail-fabric-weight`, min 1 max 1000 g/m²), and Instrucciones de Cuidado (`#detail-care`, max 1000 chars)
- [x] T009 [US1] Update `frontend/src/scripts/product-detail/state.ts` to expand `GeneralDataFormValues` and update `buildProductPatchPayload` to validate and serialize `fitTypeCode`, `printTechniqueCode`, `fabricComposition` (max 200), `fabricWeightGsm` (integer between 1 and 1000), and `careInstructions` (max 1000)
- [x] T010 [US1] Update `frontend/src/scripts/product-detail/forms.ts` (`initFormDatos`) to extract the 5 technical input values from the DOM and pass them to `buildProductPatchPayload`
- [x] T011 [US1] Update `frontend/src/scripts/product-detail/render.ts` (`populateDatosTab`) to rehydrate the 5 technical fields into DOM elements from `currentProduct`
- [x] T012 [US1] Update `frontend/src/scripts/product-detail/init.ts` to call `api.getReference()` and populate `<select>` options for Corte/Fit and Técnica de Impresión

**Checkpoint**: User Story 1 completada y testeable de forma independiente (MVP alcanzado para la captura técnica de fichas).

---

## Phase 4: User Story 2 - Verificación y Certificación Humana de la Ficha Técnica (Priority: P1)

**Goal**: Proporcionar un mecanismo explícito de certificación humana en la Ficha Técnica con estampa temporal (`specs_verified_at`), reflejándose como aprobado (✓) en el Criterio 6 de la auditoría.

**Independent Test**: Marcar la casilla de verificación técnica en la Ficha Técnica, guardar, abrir la pantalla de auditoría y confirmar que el Criterio 6 muestra check verde (✓); desmarcarla, guardar y confirmar que vuelve a pendiente (✗).

### Tests for User Story 2 ⚠️

- [x] T013 [P] [US2] Add unit tests in `frontend/src/scripts/product-detail.test.ts` for toggling `specsVerified: boolean` and mapping to `specs_verified_at`

### Implementation for User Story 2

- [x] T014 [P] [US2] Add HTML checkbox control (`#detail-specs-verified`) and verification timestamp badge (`#detail-specs-verified-at`) in `frontend/src/pages/admin/products/detail.astro`
- [x] T015 [US2] Update `frontend/src/scripts/product-detail/state.ts` and `frontend/src/scripts/product-detail/forms.ts` to capture `specsVerified` boolean in `buildProductPatchPayload` and pass to `PATCH /admin/v1/products/{code}`
- [x] T016 [US2] Update `frontend/src/scripts/product-detail/render.ts` to rehydrate the verification checkbox state and display the formatted certification timestamp or badge in `detail.astro`
- [x] T017 [US2] Update `frontend/src/scripts/publish/init.ts` (`evaluateRequirements`) to evaluate Criterio 6 (Verificación Técnica Humana) based on `Boolean(product.specs_verified_at)`

**Checkpoint**: User Story 2 completada: la certificación técnica humana se persiste y gobierna el Criterio 6.

---

## Phase 5: User Story 3 - Auditoría Confiable de Variantes Activas con Identificador SKU (Priority: P1)

**Goal**: Orquestar la consulta concurrente de variantes activas en la auditoría y validar que exista al menos una variante activa con SKU canónico `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`, eliminando falsos rechazos en el Criterio 7.

**Independent Test**: Prenda con al menos 1 variante activa con SKU canónico obtiene aprobado (✓) en Criterio 7. Si se desactivan todas las variantes, el criterio debe reflejar pendiente (✗).

### Tests for User Story 3 ⚠️

- [x] T018 [P] [US3] Create unit tests in `frontend/src/scripts/publish.test.ts` for Criterio 7 evaluating active variants and canonical SKU pattern `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`

### Implementation for User Story 3

- [x] T019 [US3] Update `frontend/src/scripts/publish/init.ts` (`loadData`) to fetch variants via `api.getVariants(currentCode)` inside `Promise.allSettled` and store them in `publishStore`
- [x] T020 [US3] Update `frontend/src/scripts/publish/init.ts` (`evaluateRequirements`) to evaluate Criterio 7 checking `activeVariants.length > 0` and verifying that at least one active variant has a canonical SKU matching `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`

**Checkpoint**: User Story 3 completada: Criterio 7 evalúa variantes reales y SKUs canónicos sin falsos rechazos.

---

## Phase 6: User Story 4 - Auditoría Integral de Imagen de Portada por Cada Color Activo (Priority: P1)

**Goal**: Orquestar la consulta asíncrona de recursos multimedia en la auditoría y verificar que el 100% de los colores de las variantes activas dispongan de una fotografía designada como portada (`role = 'cover'`).

**Independent Test**: Prenda con variantes en Negro y Blanco: si solo Negro tiene portada, Criterio 8 muestra pendiente (✗); al asignar portada a Blanco, Criterio 8 cambia automáticamente a aprobado (✓).

### Tests for User Story 4 ⚠️

- [x] T021 [P] [US4] Add unit tests in `frontend/src/scripts/publish.test.ts` for Criterio 8 checking cover image coverage per active color

### Implementation for User Story 4

- [x] T022 [US4] Update `frontend/src/scripts/publish/init.ts` (`loadData`) to fetch product media via `api.getProductMedia(currentCode)` inside `Promise.allSettled` and store in `publishStore`
- [x] T023 [US4] Update `frontend/src/scripts/publish/init.ts` (`evaluateRequirements`) to evaluate Criterio 8 checking that every distinct `color_code` present in active variants has at least one media item with `role === 'cover'` (or `is_cover === true`) matching that `color_code`

**Checkpoint**: User Story 4 completada: Criterio 8 evalúa cobertura estricta de portada color por color.

---

## Phase 7: User Story 5 - Verificación Rigurosa de Guía de Tallas y Cobertura de Medidas (Priority: P1)

**Goal**: Validar que la pieza cuente con una guía de tallas vinculada y que dicha plantilla contenga medidas obligatorias de ancho y largo (`width_cm > 0` y `length_cm > 0`) para todas las tallas presentes en las variantes activas.

**Independent Test**: Prenda con variantes activas en tallas S y M vinculada a guía con medidas para S y M aprueba Criterio 9 (✓). Si se agrega una variante activa en L sin medidas en la plantilla, el Criterio 9 pasa de inmediato a pendiente (✗).

### Tests for User Story 5 ⚠️

- [x] T024 [P] [US5] Add unit tests in `frontend/src/scripts/publish.test.ts` for Criterio 9 validating size chart binding and width/length measurements for all active sizes

### Implementation for User Story 5

- [x] T025 [US5] Update `frontend/src/scripts/publish/init.ts` (`evaluateRequirements`) to evaluate Criterio 9 ensuring `product.size_chart_id` exists, retrieving the chart, extracting `activeSizes` from active variants, and checking that every active size has width (`width_cm > 0` or `chest_cm > 0`) and length (`length_cm > 0`)

**Checkpoint**: User Story 5 completada: Criterio 9 valida la completitud técnica de patronaje por talla activa.

---

## Phase 8: User Story 6 - Sincronización Inmediata y Transparencia de Estados en la Auditoría (Priority: P2)

**Goal**: Armonizar las reglas de los criterios 1 a 5, actualizar reactivamente el contador `X / 9 Cumplidos`, gestionar el botón de publicación (`disabled` mientras `X < 9`), enlazar con anclas `#datos`, `#variantes`, `#imagenes`, `#guia-tallas`, y garantizar estados vacíos/404 limpios.

**Independent Test**: Modificar cualquier requisito en Datos Generales, hacer clic en "Auditar Publicación", confirmar que el contador se actualiza en tiempo real, el botón publicar se habilita únicamente al alcanzar 9 / 9, y los enlaces directos llevan a la pestaña correspondiente.

### Tests for User Story 6 ⚠️

- [x] T026 [P] [US6] Add unit tests in `frontend/src/scripts/publish.test.ts` for Criterio 1 (`price_cop >= 1000`), Criterio 4 (`fabric_composition` + `fabric_weight_gsm > 0`), progress counter calculation (`X / 9`), and publish button enabled state

### Implementation for User Story 6

- [x] T027 [US6] Update Criterios 1, 2, 3, 4, 5 in `frontend/src/scripts/publish/init.ts` (`evaluateRequirements`) enforcing `price_cop >= 1000` (FR-007) and both `fabric_composition` and `fabric_weight_gsm > 0` (FR-010)
- [x] T028 [US6] Update `frontend/src/scripts/publish/init.ts` to reactively update the progress counter (`checklist-progress-counter`) and toggle `disabled` state on `#btn-submit-publish` based on `passedCount === 9`
- [x] T029 [US6] Update `frontend/src/pages/admin/products/publish.astro` and `frontend/src/scripts/publish/render.ts` to use canonical hash anchors (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`) on corrective action links and refine Criterio 1 description to `$1.000 COP`
- [x] T030 [US6] Update empty state and 404 handling in `frontend/src/scripts/publish/init.ts` and `frontend/src/pages/admin/products/publish.astro` when `?code=` is missing or invalid

**Checkpoint**: Todas las historias de usuario (US1 a US6) implementadas e integradas.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verificación global de calidad, regresión, tipado estático y chequeo de derivas en base de datos.

- [x] T031 [P] Run frontend test suites (`npm test --prefix frontend`) and verify all tests pass
- [x] T032 [P] Run backend pytest test suites (`pytest backend/api/app/routers/admin/catalog.test.py`) and verify contract tests pass
- [x] T033 Run Astro check (`npm run check --prefix frontend`) to verify TypeScript and template integrity
- [x] T034 Execute quickstart verification scenarios in `specs/022-piece-audit-remediation/quickstart.md` and confirm 0 drift on PostgreSQL database schema

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas - ejecutable de inmediato.
- **Foundational (Phase 2)**: Depende de Phase 1 - BLOQUEA todas las historias de usuario.
- **User Stories (Phases 3-8)**: Todas dependen de Phase 2.
  - US1 (Datos Generales) y US2 (Verificación Humana) pueden avanzar secuencialmente en Ficha Técnica.
  - US3 (Variantes), US4 (Portada) y US5 (Guía de Tallas) pueden desarrollarse en paralelo tras habilitar el almacén en Phase 2.
  - US6 (Sincronización y Contador) depende de la consolidación de los 9 criterios.
- **Polish (Phase 9)**: Depende de la finalización de todas las historias de usuario.

### User Story Dependencies

- **US1 (P1 - Datos Generales)**: Inicia tras Phase 2. No depende de otras historias.
- **US2 (P1 - Verificación Humana)**: Inicia tras US1 (comparte formulario de Datos Generales).
- **US3 (P1 - Variantes con SKU)**: Inicia tras Phase 2.
- **US4 (P1 - Portada por Color)**: Inicia tras US3 (utiliza los colores de las variantes activas).
- **US5 (P1 - Guía de Tallas)**: Inicia tras US3 (utiliza las tallas de las variantes activas).
- **US6 (P2 - Sincronización y Contador)**: Integra los resultados de US1 a US5 en la pantalla de auditoría.

---

## Parallel Execution Opportunities

- En Phase 1: `T001` y `T002` pueden ejecutarse en paralelo.
- En Phase 2: `T003` y `T004` pueden ejecutarse en paralelo.
- Pruebas unitarias de cada historia marcadas con `[P]` (`T006`, `T007`, `T013`, `T018`, `T021`, `T024`, `T026`) pueden escribirse en paralelo antes de la implementación de sus respectivos módulos.
- En Phase 9: `T031` y `T032` pueden ejecutarse en paralelo en terminales independientes.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (`T001`-`T002`).
2. Completar Phase 2: Foundational (`T003`-`T005`).
3. Completar Phase 3: User Story 1 (`T006`-`T012`).
4. **Validar MVP**: Probar captura, edición y recarga de los 5 campos en `/admin/products/detail`.

### Incremental Delivery

1. Setup + Foundation completados → Infraestructura lista.
2. US1 → Captura técnica completa en Ficha Técnica (MVP).
3. US2 → Certificación técnica humana registrada y verificada.
4. US3 → Criterio 7 auditado fielmente con variantes activas y SKU canónico.
5. US4 → Criterio 8 auditado fielmente con cobertura de portada por color.
6. US5 → Criterio 9 auditado fielmente con medidas completas por talla activa.
7. US6 → Checklist reactivo 9/9, anclas directas y habilitación de publicación.
8. Polish → Suite completa ejecutada con cero regresiones y cero derivas.
