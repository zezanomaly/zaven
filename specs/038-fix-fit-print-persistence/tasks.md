---

description: "Lista de tareas ejecutable y orientada a TDD para la persistencia de Corte / Fit y Técnica de Impresión Gráfica"
---

# Tasks: Persistencia de Selección de Corte / Fit y Técnica de Impresión Gráfica en Edición de Piezas

**Input**: Design documents from `/specs/038-fix-fit-print-persistence/`

**Prerequisites**: [plan.md](plan.md) · [spec.md](spec.md) · [research.md](research.md) · [data-model.md](data-model.md) · [contracts/admin-product-fit-print-api.md](contracts/admin-product-fit-print-api.md) · [quickstart.md](quickstart.md)

**Tests**: INCLUIDAS de forma obligatoria en todas las fases con código productivo (ciclo TDD Red-Green-Refactor exigido por `FR-020`, `SC-009` y Principio II de la Constitución ZAVEN).

**Organization**: Tareas agrupadas por historia de usuario en orden de prioridad (`US1 P1` → `US2 P1` → `US3 P2` → `US4 P2`) para permitir entrega incremental y verificación independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas)
- **[Story]**: Historia de usuario asociada (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — únicamente en fases de historias de usuario
- Todas las descripciones incluyen rutas exactas de archivo y restricciones literales de [data-model.md](data-model.md) y [contracts/admin-product-fit-print-api.md](contracts/admin-product-fit-print-api.md)

---

## Phase 1: Setup (Baseline & Verification Harness)

**Purpose**: Establecer línea base verificable de pruebas y confirmar prerrequisitos de esquema antes de modificar código productivo.

- [X] T001 Ejecutar línea base de pruebas existentes en `backend/api/tests/admin/test_catalog_service.py`, `backend/api/tests/test_admin_catalogs.py`, `frontend/src/scripts/product-detail/state.test.ts`, `frontend/src/scripts/product-detail/catalogs.test.ts` y `frontend/src/scripts/product-detail.test.ts` para registrar estado inicial antes del ciclo TDD
- [X] T002 [P] Confirmar que `backend/db/migrations/0011_reference_catalogs.up.sql` y `backend/db/migrations/0003_catalog.up.sql` ya proveen `zaven.fit_types.is_active`, `zaven.print_techniques.is_active`, `ck_products_status_valid` (`'draft','published','archived'`) y `ck_products_published_requires_datasheet` sin requerir nuevas migraciones SQL

---

## Phase 2: Foundational (Blocking Prerequisites — TDD Red → Green)

**Purpose**: Infraestructura transversal de validación de entrada, traducción objetiva de errores, estado de carga de catálogos y resiliencia HTTP que bloquea el inicio de las historias de usuario.

**⚠️ CRITICAL**: Completar las pruebas Red (`T003`–`T004`) y verificar su fallo antes de ejecutar `T005`–`T008` (Principio II de la Constitución).

### Tests for Foundational Phase (TDD — Escribir PRIMERO y verificar fallo) ⚠️

- [X] T003 [P] Escribir pruebas unitarias TDD (Red) en `backend/api/tests/admin/test_catalog_service.py` y `backend/api/tests/test_admin_catalogs.py` verificando validación estricta de `ProductFields` (`fit_type_id`/`print_technique_id` entero estricto `>= 1` rechazando `bool`, decimales y `<= 0`; `fit_type_code`/`print_technique_code` trim + `""` → `None` + patrón `^[a-z][a-z0-9_]{1,29}$`) y traducción en español de `RequestValidationError` y `ck_products_published_requires_datasheet` cumpliendo las 3 reglas de `FR-005`/`FR-009`
- [X] T004 [P] Escribir pruebas unitarias TDD (Red) para `CatalogLoadState` (`'loading' | 'success' | 'empty' | 'error'`) en `frontend/src/scripts/product-detail/state.test.ts` y para timeout de `10_000 ms` (`code: 'timeout_error'`) más diferenciación `401` (`SESSION_INVALID`) / `403` (`forbidden_role`) en `ApiClient.request` dentro de `frontend/src/scripts/product-detail.test.ts`

### Implementation for Foundational Phase (Green)

- [X] T005 Endurecer validación de entrada en `ProductFields` dentro de `backend/api/app/schemas_admin.py` exigiendo `fit_type_id` y `print_technique_id` como enteros estrictos `>= 1` (rechazando `bool`, decimales y `<= 0`) y `fit_type_code` y `print_technique_code` con recorte de espacios (`""` tras trim → `None`) y patrón estricto `^[a-z][a-z0-9_]{1,29}$` (2–30 caracteres en minúsculas, sin espacios internos ni caracteres especiales)
- [X] T006 [P] Actualizar traducción de `RequestValidationError` y `CONSTRAINT_MESSAGES` en `backend/api/app/errors.py` para `fit_type_id`, `fit_type_code`, `print_technique_id`, `print_technique_code` y `ck_products_published_requires_datasheet`, garantizando las 3 reglas objetivas en español (`FR-005`, `FR-009`: nombrar `"Corte / Fit"` o `"Técnica de Impresión Gráfica"`, indicar la causa exacta o estado publicado y 0 términos técnicos internos ni trazas)
- [X] T007 [P] Incorporar `CatalogLoadState` (`'loading' | 'success' | 'empty' | 'error'`) con getters/setters por slug de catálogo (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`) en `frontend/src/scripts/product-detail/state.ts`
- [X] T008 [P] Añadir timeout por defecto de `10_000 ms` vía `AbortController` (`code: 'timeout_error'`), y diferenciar explícitamente respuestas `401` (`SESSION_INVALID`) y `403` (`forbidden_role`) con mensajes claros en español en `ApiClient.request` dentro de `frontend/src/lib/api.ts`

**Checkpoint**: Pruebas fundacionales en verde; validación Pydantic, mensajes objetivos de error, tracking de estado de catálogos y manejo de timeout/sesión HTTP listos para iniciar historias de usuario.

---

## Phase 3: User Story 1 - Selección y Persistencia de Corte / Fit y Técnica de Impresión Gráfica en Datos Generales (Priority: P1) 🎯 MVP

**Goal**: Eliminar la pérdida silenciosa de selecciones activas de "Corte / Fit" y "Técnica de Impresión Gráfica" al guardar datos generales, garantizando higiene de envío sin valores vacíos contradictorios, defensa en profundidad en servidor, omisión segura en actualizaciones parciales, registro de auditoría y recarga fiel (incluyendo opciones históricas `[Inactivo]`).

**Independent Test**: Abrir la edición de una pieza en borrador, seleccionar opciones activas de "Corte / Fit" y "Técnica de Impresión Gráfica", pulsar "Guardar datos generales", verificar que el payload no adjunta `fit_type_code: null`/`print_technique_code: null`, recargar la ficha y confirmar que ambos desplegables conservan exactamente los valores guardados.

### Tests for User Story 1 (TDD — Escribir PRIMERO y verificar fallo) ⚠️

- [X] T009 [P] [US1] Escribir pruebas unitarias TDD en `backend/api/tests/admin/test_catalog_service.py` cubriendo persistencia por `fit_type_id`/`print_technique_id`, precedencia ante `{fit_type_id: X, fit_type_code: None}` sin sobrescritura a `None`, cambio independiente de un solo campo, preservación ante omisión parcial (`FR-007`) y ejecución bajo transacción auditada (`FR-012`)
- [X] T010 [P] [US1] Escribir pruebas unitarias TDD en `frontend/src/scripts/product-detail/state.test.ts` verificando que `buildProductPatchPayload` emite únicamente `fit_type_id` y `print_technique_id` positivos sin adjuntar `fit_type_code: null`/`print_technique_code: null` (`FR-002`) y omite completamente las claves cuando los valores llegan `undefined` (`FR-007`)
- [X] T011 [P] [US1] Escribir pruebas DOM TDD en `frontend/src/scripts/product-detail.test.ts` verificando envío limpio desde `#form-product-datos` al seleccionar `#detail-fit-type` y `#detail-print-technique`, persistencia tras recarga y renderizado `[Inactivo]` para opciones históricamente persistidas (`FR-001`, `FR-002`, `FR-006`)

### Implementation for User Story 1

- [X] T012 [US1] Implementar el helper cohesivo `_resolve_ref_field` e integrarlo en `_resolve_product_refs`, `create_product` y `patch_product` (bloqueando la fila con `SELECT id, status, fit_type_id, print_technique_id FROM zaven.products WHERE code = %s FOR UPDATE`) en `backend/api/app/services/catalog_service.py` para priorizar `fit_type_id`/`print_technique_id` válidos, evitar que un `*_code: None` sobrescriba un ID válido y preservar atributos omitidos (`FR-001`, `FR-003(a)`, `FR-007`, `FR-012`)
- [X] T013 [P] [US1] Corregir `buildProductPatchPayload` en `frontend/src/scripts/product-detail/state.ts` para serializar únicamente `fit_type_id` y `print_technique_id` ante selección activa (nunca `fit_type_code: null` ni `print_technique_code: null` contradictorios) y omitir ambos atributos cuando llegan `undefined` (`FR-002`, `FR-007`)
- [X] T014 [US1] Corregir `initFormDatos` en `frontend/src/scripts/product-detail/forms.ts` para construir `fitTypeId: fitTypeIdRaw ? Number(fitTypeIdRaw) : null` con `fitTypeCode: undefined` (y análogo para `printTechniqueId`/`printTechniqueCode`), eliminando la asignación destructiva a `null` de los códigos cuando hay selección por ID (`FR-001`, `FR-002`)
- [X] T015 [US1] Verificar y asegurar la fidelidad de recarga en `populateDatosTab` de `frontend/src/scripts/product-detail/render.ts` y `populateReferenceSelect` de `frontend/src/scripts/product-detail/catalogs.ts` para reflejar exactamente los valores persistidos de `fit_type_id`/`fit_type_code` y `print_technique_id`/`print_technique_code`, incluyendo opciones históricas marcadas como `[Inactivo]` (`FR-006`)

**Checkpoint**: User Story 1 (MVP) completamente funcional y verificable en verde de forma independiente (`T009`–`T015`).

---

## Phase 4: User Story 2 - Superación de la Auditoría de Preparación y Habilitación de Publicación (Priority: P1)

**Goal**: Reflejar de inmediato en la vista de edición la evaluación actualizada de `zaven.v_admin_product_readiness` tras guardar datos generales (`<= 2 segundos` sin recarga manual), habilitando el control de publicación cuando no existan faltantes, permitiendo guardado parcial en borrador y degradando de forma segura si falla una reconsulta opcional de auditoría.

**Independent Test**: Sobre una pieza borrador bloqueada únicamente por ausencia de "Corte / Fit" y "Técnica de Impresión Gráfica", guardar primero un solo campo (confirmar bloqueo solo por el faltante restante) y luego ambos campos (confirmar `is_publishable = true`, `issues = []` y habilitación visible de `#btn-publish-flow` sin recarga manual en `<= 2 s`, seguida de publicación exitosa).

### Tests for User Story 2 (TDD — Escribir PRIMERO y verificar fallo) ⚠️

- [X] T016 [P] [US2] Escribir pruebas de integración HTTP/servicio TDD en `backend/api/tests/test_admin_catalogs.py` verificando que `PATCH /admin/v1/products/{code}` retorna inmediatamente tras `COMMIT` (0 ms de retardo lógico, sin caché obsoleta) `is_publishable: true` e `issues: []` al completar ambos campos, soporta guardado parcial en borrador listando solo el campo aún faltante (`FR-001`, `FR-010`) y permite publicar sin errores
- [X] T017 [P] [US2] Escribir pruebas DOM TDD en `frontend/src/scripts/product-detail.test.ts` verificando actualización inmediata en pantalla de `#product-readiness-summary` y `#btn-publish-flow` tras `PATCH` exitoso sin recarga manual (`<= 2 s`), y advertencia en español con botón `"Reintentar auditoría"` cuando `PATCH` persiste con éxito pero falla el refresco posterior `getProductByCode` (`FR-010`)

### Implementation for User Story 2

- [X] T018 [US2] Añadir el contenedor accesible `#product-readiness-summary` (`role="status"`, `aria-live="polite"`) y los textos descriptivos asociados por `aria-describedby` en `#detail-fit-type` y `#detail-print-technique` (aclarando que `*` indica obligatoriedad para publicación y no bloquea borradores parciales) en `frontend/src/pages/admin/products/detail.astro` (`FR-001`, `FR-010`, `FR-014`)
- [X] T019 [US2] Implementar `renderReadinessSummary` e integrarlo en `renderHeader` dentro de `frontend/src/scripts/product-detail/render.ts` para mostrar estado publicable o listado de faltantes (`issues`) y actualizar atributos/estado visual de `#btn-publish-flow` al instante sin recarga manual (`FR-010`)
- [X] T020 [US2] Actualizar el flujo post-`PATCH` en `initFormDatos` de `frontend/src/scripts/product-detail/forms.ts` para aplicar de inmediato el `ProductOut` actualizado a `renderHeader`/`renderReadinessSummary` y, si falla una reconsulta adicional `getProductByCode`, confirmar el guardado exitoso y mostrar advertencia en español con botón `"Reintentar auditoría"` en lugar de silenciar con `catch {}` (`FR-010`)

**Checkpoint**: User Stories 1 y 2 completas e independientemente verificables (`T016`–`T020`).

---

## Phase 5: User Story 3 - Validación Referencial, Precedencia Dual, Limpieza Controlada e Integridad de Publicación (Priority: P2)

**Goal**: Garantizar validación integral de formato, existencia y vigencia (`is_active`), rechazo atómico ante conflicto entre identificador y código distintos, resolución por código textual, cobertura simétrica en creación inicial (`POST /admin/v1/products`), limpieza explícita controlada en `draft`/`archived`, bloqueo atómico de vaciado en `published`, rollback completo ante fallo de otros datos generales y paridad total en Modo Demostración.

**Independent Test**: Ejecutar solicitudes (en `PATCH` y `POST`) con conflicto ID vs código distintos, código textual válido, formato inválido, opción inexistente, opción inactiva nueva vs histórica conservada, limpieza explícita en borrador/archivada, intento de limpieza en pieza publicada y fallo simultáneo en otro dato general; verificar códigos HTTP, atomicidad (0 cambios parciales), estructura objetiva de mensajes en español y paridad en `DemoStorage`.

### Tests for User Story 3 (TDD — Escribir PRIMERO y verificar fallo) ⚠️

- [X] T021 [P] [US3] Escribir pruebas TDD en `backend/api/tests/admin/test_catalog_service.py` y `backend/api/tests/test_admin_catalogs.py` cubriendo en edición (`PATCH /admin/v1/products/{code}`) y creación inicial (`POST /admin/v1/products`): conflicto `*_id` + `*_code` de elementos distintos (`422 reference_conflict`), coincidencia `*_id` + `*_code` iguales (`200`/`201`), solo código textual válido (`200`/`201`), código con mayúsculas/caracteres especiales (`422`), IDs malformados `<= 0`/decimal/`bool` (`422`), referencia inexistente por ID o código (`404 fit_type_not_found`/`print_technique_not_found`), opción inactiva nueva (`422 fit_type_inactive`/`print_technique_inactive`) vs histórica conservada en edición (`200`), limpieza explícita en `draft`/`archived` (`200`), intento de vaciado en `published` (`422 published_mandatory_field`) y rollback atómico cuando otro campo general falla en el mismo `PATCH` (`FR-003`–`FR-005`, `FR-008`, `FR-009`, `FR-011`, `Assumptions`)
- [X] T022 [P] [US3] Escribir pruebas unitarias TDD en `frontend/src/scripts/product-detail/state.test.ts` y `frontend/src/scripts/product-detail.test.ts` verificando serialización de limpieza explícita (`fitTypeId: null` → `{ fit_type_id: null }` sin `fit_type_code`), envío por código textual, paridad de `DemoStorage.updateProduct` (precedencia, conflicto, vigencia, bloqueo en `published`, recálculo de `is_publishable`/`issues`) y preservación de selecciones visibles ante rechazo (`FR-004`, `FR-008`, `FR-009`, `FR-019`)

### Implementation for User Story 3

- [X] T023 [US3] Completar `_resolve_ref_field` y `patch_product` en `backend/api/app/services/catalog_service.py` consultando directamente `zaven.fit_types` y `zaven.print_techniques` (sin delegar a `lookup_id`, que emite `422 unknown_reference`) para implementar: validación de conflicto entre `*_id` y `*_code` distintos (`422 reference_conflict`), existencia (`404 fit_type_not_found` / `404 print_technique_not_found` tanto para ID como para código) y vigencia `is_active` con excepción histórica `id == current_id` (`422 fit_type_inactive` / `422 print_technique_inactive`), limpieza explícita permitida solo en `draft`/`archived` y rechazo atómico en `published` (`422 published_mandatory_field` nombrando estado publicado y campo afectado) antes del `UPDATE` (`FR-003`–`FR-005`, `FR-008`, `FR-009`, `FR-011`)
- [X] T024 [P] [US3] Actualizar `buildProductPatchPayload` en `frontend/src/scripts/product-detail/state.ts` para serializar `fit_type_id: null` / `print_technique_id: null` ante limpieza explícita (`null`) y soportar código textual no vacío cuando no se envíe ID numérico (`FR-004`, `FR-008`)
- [X] T025 [P] [US3] Actualizar `DemoStorage.updateProduct` en `frontend/src/lib/demo-storage.ts` para replicar la matriz de precedencia dual, detección de conflicto, validación de vigencia `is_active` (con conservación histórica), bloqueo en `status === 'published'` y recálculo determinista de `is_publishable` e `issues` en `sessionStorage` (`Assumptions`)
- [X] T026 [US3] Asegurar en `initFormDatos` de `frontend/src/scripts/product-detail/forms.ts` que ante cualquier rechazo del `PATCH` (validación, conflicto, pieza publicada o error transitorio) no se reinicie ni sobreescriba el DOM del formulario, conservando visibles las selecciones elegidas por el operador para corrección o reintento (`FR-019`)

**Checkpoint**: User Story 3 verificada en verde cubriendo toda la matriz de validación referencial, creación inicial, ciclo de vida y Modo Demo (`T021`–`T026`).

---

## Phase 6: User Story 4 - Resiliencia Operativa, Estados de Interfaz, Accesibilidad y Protección de Sesión (Priority: P2)

**Goal**: Garantizar resiliencia ante fallos de carga de catálogos y catálogos vacíos (0% sobrescritura destructiva), timeout `>= 10 s` y desconexión al guardar, prevención de doble clic, concurrencia atómica serializada e idempotencia, protección ante `401`/`403` y accesibilidad WCAG 2.1 AA completa.

**Independent Test**: Simular fallo de carga y estado vacío de `fit-types`/`print-techniques` al guardar otro campo (verificar omisión del payload y 0% borrado), timeout `>= 10 s` y desconexión (verificar desbloqueo, preservación en pantalla, alerta con foco y reintento idempotente), doble clic rápido, sesión expirada `401`/permisos `403`, y dos guardados concurrentes sobre la misma pieza.

### Tests for User Story 4 (TDD — Escribir PRIMERO y verificar fallo) ⚠️

- [X] T027 [P] [US4] Escribir pruebas unitarias TDD en `frontend/src/scripts/product-detail/catalogs.test.ts` verificando los cuatro estados de interfaz (`loading`, `success`, `empty`, `error`), `select.disabled = true` en `loading`, `empty` y `error`, atributos accesibles `role="status"`/`role="alert"` y `aria-live`, y funcionamiento del botón `Reintentar` (`FR-013`, `FR-014`, `FR-016`)
- [X] T028 [P] [US4] Escribir pruebas DOM TDD en `frontend/src/scripts/product-detail.test.ts` cubriendo: exclusión de `fit_type_*`/`print_technique_*` del `PATCH` cuando el catálogo está en estado `loading`/`error`/`empty` (`FR-016`), manejo de `timeout_error` (`>= 10 s`) y `network_error` con traslado de foco a `#form-datos-alert` (`FR-014`, `FR-015`), bloqueo de doble clic con `disabled`/`aria-busy` e idempotencia al reintentar (`FR-017`), y mensajes dedicados ante `401`/`403` sin error engañoso de ficha técnica (`FR-018`)
- [X] T029 [P] [US4] Escribir prueba TDD de concurrencia e idempotencia en `backend/api/tests/admin/test_catalog_service.py` verificando bloqueo `FOR UPDATE` (última escritura atómica serializada sin mezcla parcial de escrituras fallidas) e idempotencia tras 2 o más guardados consecutivos idénticos (`FR-017`)

### Implementation for User Story 4

- [X] T030 [US4] Actualizar `renderCatalogStatus` en `frontend/src/scripts/product-detail/catalogs.ts` y `loadCatalogWithStatus` en `frontend/src/scripts/product-detail/init.ts` para persistir `CatalogLoadState` vía `setCatalogLoadState`, establecer `selectEl.disabled = true` en estados `loading`, `empty` y `error` (corrigiendo `empty` que hoy dejaba el select habilitado) y aplicar atributos `role="status"`/`role="alert"` y `aria-live="polite"` (`FR-013`, `FR-014`, `FR-015`, `FR-016`)
- [X] T031 [US4] Añadir contenedor `#form-datos-alert` (`role="alert"`, `tabindex="-1"`, oculto inicialmente) en `#form-product-datos` y asegurar área táctil mínima de `44×44 px` (`min-height: var(--min-touch-target, 44px)`) en `#detail-fit-type`, `#detail-print-technique`, botón de guardado y botones de reintento dentro de `frontend/src/pages/admin/products/detail.astro` (`FR-014`)
- [X] T032 [US4] Actualizar `initFormDatos` en `frontend/src/scripts/product-detail/forms.ts` para: (1) omitir `fitType*`/`printTechnique*` (`undefined`) cuando `getCatalogLoadState(...) !== 'success'` o `select.disabled` (`FR-016`); (2) aplicar `submitBtn.disabled = true` y `aria-busy="true"` durante el envío previniendo doble clic (`FR-017`); y (3) renderizar errores de validación, `timeout_error`, `network_error`, `401` y `403` en `#form-datos-alert` trasladando el foco al campo afectado o a la alerta (`FR-014`, `FR-015`, `FR-018`)

**Checkpoint**: Las 4 historias de usuario (`US1`–`US4`) están implementadas y verificadas de forma independiente (`T027`–`T032`).

---

## Phase 7: Polish, Adversarial Suites & Quality Gates (QG-1..QG-7)

**Purpose**: Certificación adversarial (Hypothesis y `fast-check`), sincronización de contrato OpenAPI y documentación, análisis estático, build y ejecución empírica de todas las compuertas constitucionales.

- [X] T033 [P] Crear suite adversarial basada en propiedades con Hypothesis en `tests/adversarial/catalog_write/test_fit_print_dual_refs.py` cubriendo fuzzing de combinaciones duales `fit_type_id`/`fit_type_code` y `print_technique_id`/`print_technique_code` (nulos, conflictos, `<= 0`, booleanos, strings arbitrarios, espacios, idempotencia y protección de piezas publicadas) (`FR-020`, QG-7)
- [X] T034 [P] Crear suite adversarial basada en propiedades con `fast-check` (`>= 2,000` iteraciones locales / perfil CI) en `frontend/src/tests/product-fit-print-adversarial.test.ts` verificando invariantes de `buildProductPatchPayload` y estados de catálogo (`0%` emisión de `*_code: null` junto a IDs válidos y `0%` sobrescritura cuando catálogo no está en `success`) (`FR-020`, QG-7)
- [X] T035 Regenerar y sincronizar `backend/api/openapi.json` ejecutando `python backend/api/scripts/export_openapi.py` (y actualizar notas técnicas si aplica en `AGENT.md`) reflejando las restricciones actualizadas de `ProductFields` (`ProductCreate` / `ProductPatch`) conforme a QG-6
- [X] T036 Ejecutar análisis estático y build en verde: `pyright backend/api/app`, `npm run check --prefix frontend` y `npm run build --prefix frontend` (QG-3)
- [X] T037 Ejecutar suites completas de no regresión `pytest backend/api/tests -v` y `npm test --prefix frontend` certificando 100% en verde y 0 pruebas desactivadas (QG-2, `SC-009`)
- [X] T038 Ejecutar 3 corridas consecutivas limpias (0 falsos positivos) de `pytest tests/adversarial/catalog_write -v` y `npm test --prefix frontend -- src/tests/product-fit-print-adversarial.test.ts`, y validar los escenarios E2E de `specs/038-fix-fit-print-persistence/quickstart.md` (QG-1, QG-7, `SC-001`–`SC-009`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sin dependencias — inicia de inmediato (`T001`, `T002`).
- **Phase 2 (Foundational)**: Depende de Phase 1 — **BLOQUEA** todas las historias de usuario (`T003`–`T004` Red → `T005`–`T008` Green).
- **Phase 3 (`US1`, P1 — MVP)**: Depende de Phase 2. Sin dependencias de otras historias (`T009`–`T015`).
- **Phase 4 (`US2`, P1)**: Depende de Phase 2 y se apoya en `US1` para el flujo end-to-end en `forms.ts`/`render.ts` (`T016`–`T020`).
- **Phase 5 (`US3`, P2)**: Depende de Phase 2 y extiende `_resolve_ref_field`/`buildProductPatchPayload` establecidos en `US1` (`T021`–`T026`).
- **Phase 6 (`US4`, P2)**: Depende de Phase 2 (`T007`, `T008`) e integra la guarda de `CatalogLoadState` y `#form-datos-alert` sobre `forms.ts`/`detail.astro` (`T027`–`T032`).
- **Phase 7 (Polish & Quality Gates)**: Depende de completar `US1`–`US4` (`T033`–`T038`).

### Story & Task Graph

```text
Phase 1 (T001, T002)
  └── Phase 2 (T003, T004 [P] Red → T005, T006 [P], T007 [P], T008 [P] Green)
        └── Phase 3 US1 (T009..T011 [P] → T012, T013 [P] → T014 → T015)  [MVP]
              ├── Phase 4 US2 (T016, T017 [P] → T018 → T019 → T020)
              ├── Phase 5 US3 (T021, T022 [P] → T023, T024 [P], T025 [P] → T026)
              └── Phase 6 US4 (T027..T029 [P] → T030, T031 → T032)
                    └── Phase 7 Polish & QGs (T033, T034 [P] → T035 → T036 → T037 → T038)
```

### Parallel Opportunities

- **Phase 2**: Pruebas Red `T003` y `T004` en paralelo; luego `T006` (`errors.py`), `T007` (`state.ts`) y `T008` (`api.ts`) en paralelo con `T005` (`schemas_admin.py`).
- **Phase 3 (`US1`)**: Todas las pruebas TDD (`T009`, `T010`, `T011`) en paralelo; luego `T012` (backend) y `T013` (frontend `state.ts`) en paralelo.
- **Phase 4 (`US2`)**: Pruebas `T016` (backend) y `T017` (frontend) en paralelo.
- **Phase 5 (`US3`)**: Pruebas `T021` y `T022` en paralelo; luego `T023` (`catalog_service.py`), `T024` (`state.ts`) y `T025` (`demo-storage.ts`) en paralelo.
- **Phase 6 (`US4`)**: Pruebas `T027`, `T028` y `T029` en paralelo.
- **Phase 7**: Suites adversariales `T033` (Hypothesis) y `T034` (`fast-check`) en paralelo.

---

## Parallel Example: User Story 1 (MVP)

```text
# 1. Lanzar pruebas TDD (Red) en paralelo:
Task: "T009 [P] [US1] Pruebas unitarias en backend/api/tests/admin/test_catalog_service.py"
Task: "T010 [P] [US1] Pruebas unitarias en frontend/src/scripts/product-detail/state.test.ts"
Task: "T011 [P] [US1] Pruebas DOM en frontend/src/scripts/product-detail.test.ts"

# 2. Implementar backend y state frontend en paralelo (Green):
Task: "T012 [US1] Implementar _resolve_ref_field y FOR UPDATE en backend/api/app/services/catalog_service.py"
Task: "T013 [P] [US1] Corregir buildProductPatchPayload en frontend/src/scripts/product-detail/state.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2 — Prioridad P1)

1. Completar **Phase 1 (Setup)** y **Phase 2 (Foundational — Red → Green)**.
2. Completar **Phase 3 (`US1`)**: corrige la causa raíz en backend y frontend y garantiza persistencia sin pérdida silenciosa. **STOP & VALIDATE** ejecutando `T009`–`T011`.
3. Completar **Phase 4 (`US2`)**: sincroniza la auditoría inmediata en pantalla y desbloquea publicación en el primer intento.

### Incremental Delivery (Hardening & Release Gate — Prioridad P2 + QGs)

4. Completar **Phase 5 (`US3`)**: cierra todos los casos de conflicto dual, creación inicial, vigencia `is_active`, limpieza explícita, protección de piezas publicadas y Modo Demostración.
5. Completar **Phase 6 (`US4`)**: cierra resiliencia ante catálogos caídos/vacíos, timeout `10 s`, doble clic, concurrencia, `401`/`403` y WCAG 2.1 AA.
6. Completar **Phase 7 (Polish & QGs)**: suites adversariales (3 corridas limpias), OpenAPI (`export_openapi.py`), `pyright`, `astro check`, `build` y validación `quickstart.md`.

---

## Notes

- Todas las tareas siguen el formato estricto `- [ ] T### [P?] [US#?] Descripción con ruta de archivo`.
- Seguir estrictamente el ciclo TDD (Principio II): escribir las pruebas de cada fase primero, verificar que fallan por la causa esperada y luego implementar el cambio mínimo limpio para pasarlas a verde.
- Prohibido relajar restricciones de PostgreSQL o desactivar pruebas existentes para forzar aprobación.

---

## Phase 8: Convergence

- [X] T039 CRITICAL Remove hardcoded `max_examples` overrides from `@settings(...)` in `tests/adversarial/catalog_write/test_fit_print_dual_refs.py` so the active Hypothesis profile (`adversarial-ci` with `max_examples >= 10000`, `deadline=None`, `suppress_health_check=[HealthCheck.too_slow]`) governs fuzzing depth per Constitution II and FR-020 (contradicts)
- [X] T040 Update error focus handling in `initFormDatos` (`frontend/src/scripts/product-detail/forms.ts`) and add DOM test coverage in `frontend/src/scripts/product-detail.test.ts` to focus `#detail-fit-type` or `#detail-print-technique` when an error identifies that specific enabled field, falling back to `#form-datos-alert` otherwise per FR-014 and contracts/admin-product-fit-print-api.md (partial)
- [X] T041 Align `DemoStorage.updateProduct` and `DemoStorage.resolveDemoRefField` in `frontend/src/lib/demo-storage.ts` (with tests in `frontend/src/scripts/product-detail.test.ts`) to validate strict code format `^[a-z][a-z0-9_]{1,29}$` returning `422 validation_error` and to evaluate `size_chart_id`, active variants, and per-color cover images in `is_publishable`/`issues` in parity with `DemoStorage.publishProduct` per FR-004, FR-010, and Assumptions (partial)
- [X] T042 Add ASGI HTTP endpoint tests in `backend/api/tests/test_admin_catalogs.py` for `POST /admin/v1/products` and `PATCH /admin/v1/products/{code}` asserting end-to-end HTTP responses for `422 reference_conflict`, `404 fit_type_not_found`, `422 fit_type_inactive`, and `422 published_mandatory_field` per US3/AC2, US3/AC5, and FR-005 (partial)


---

## Phase 9: Convergence

- [X] T043 CRITICAL Update `NUM_RUNS` in `frontend/src/tests/product-fit-print-adversarial.test.ts` from hardcoded `2000` to `process.env.CI ? 10000 : 2000` (and verify 3 consecutive clean runs) so CI executes `>= 10,000` `fast-check` iterations per Constitution II and FR-020 (contradicts)
