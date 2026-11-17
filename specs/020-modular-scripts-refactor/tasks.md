---
description: "Lista de tareas accionables para la refactorización modular de scripts frontend"
---

# Tasks: Modular Frontend Scripts Refactoring

**Input**: Documentos de diseño desde `/specs/020-modular-scripts-refactor/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)

**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`

**Tests**: TDD estricto y verificación de no regresión empírica para preservar las 187 pruebas automatizadas existentes en Vitest.

**Organization**: Tareas agrupadas por fases y por historias de usuario para entrega incremental independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Tarea paralelizable (archivos independientes, sin dependencias pendientes)
- **[Story]**: Historia de usuario a la que pertenece ([US1], [US2], [US3])
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de la estructura de soporte para la refactorización

- [X] T001 Crear estructura de directorios para utilidades y submódulos en `frontend/src/lib/` y `frontend/src/scripts/`
- [X] T002 [P] Declarar contratos e interfaces de soporte TypeScript en `frontend/src/types/modular-scripts.d.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal compartida que DEBE estar completa antes de implementar las historias de usuario

- [X] T003 [P] Implementar utilidad centralizada de sanitización anti-XSS con soporte de entradas atípicas en `frontend/src/lib/html.ts`
- [X] T004 [P] Implementar formateadores puros (`formatDate`, `formatCurrency`, `formatVal`) en `frontend/src/lib/format.ts`
- [X] T005 [P] Implementar fábrica de almacenes funcionales de estado inmutable `createStateStore<T>` (`IModuleStateStore`) en `frontend/src/lib/state-store.ts`
- [X] T006 [P] Implementar servicio centralizado de notificaciones toast con auto-creación de contenedor y accesibilidad WCAG en `frontend/src/lib/toast.ts`
- [X] T007 Implementar orquestador estándar de ciclo de vida de vistas `initViewLifecycle` con soporte de debouncing en `frontend/src/lib/lifecycle.ts`

**Checkpoint**: Base de utilidades lista. Las historias de usuario pueden proceder incrementalmente.

---

## Phase 3: User Story 1 - Centralización de Utilidades Puras y Notificaciones Toast (Priority: P1) 🎯 MVP

**Goal**: Eliminar las 8 implementaciones locales duplicadas de `escapeHtml` y `showToast` reemplazándolas por las utilidades compartidas de `lib/` sin alterar el comportamiento de las vistas ni romper las aserciones de pruebas existentes.

**Independent Test**: Ejecutar las pruebas unitarias de utilidades y la suite completa de 187 pruebas de frontend verificando paso al 100%.

### Tests for User Story 1

- [X] T008 [P] [US1] Escribir pruebas unitarias de sanitización HTML, manejo de nulos y benchmark (>500k ops/s) en `frontend/src/tests/html-sanitizer.test.ts`
- [X] T009 [P] [US1] Escribir pruebas unitarias para notificaciones toast accesibles y degradación headless en `frontend/src/tests/toast-service.test.ts`

### Implementation for User Story 1

- [X] T010 [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` por importaciones de `lib/html.ts` y `lib/toast.ts` en `frontend/src/scripts/audit.ts`
- [X] T011 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/colors.ts`
- [X] T012 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/leads.ts`
- [X] T013 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/collections.ts`
- [X] T014 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/publish.ts`
- [X] T015 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/products.ts`
- [X] T016 [P] [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/inventory.ts`
- [X] T017 [US1] Reemplazar definiciones locales de `escapeHtml` y `showToast` en `frontend/src/scripts/product-detail.ts`
- [X] T018 [US1] Ejecutar suite de pruebas de Vitest (`npm --prefix frontend test -- --run`) verificando 187 pruebas aprobadas tras completar US1

**Checkpoint**: Utilidades puras centralizadas con cero duplicados. 187 pruebas aprobadas al 100%.

---

## Phase 4: User Story 2 - Estandarización de Inicialización y Ciclo de Vida de Vistas (Priority: P2)

**Goal**: Unificar el arranque de vistas tabulares mediante `initViewLifecycle`, eliminando boilerplate de comprobación de `document`, vinculando `TableController` con inserciones por lote (`DocumentFragment`), debouncing de 250ms y reciclaje de listeners en teardown.

**Independent Test**: Arrancar vistas en navegador y en entorno JSDOM/Vitest comprobando que los eventos se enlazan y limpian correctamente sin dobles suscripciones ni excepciones en ausencia de nodos.

### Tests for User Story 2

- [X] T019 [P] [US2] Escribir pruebas unitarias para ciclo de vida de vistas, debouncing y reciclaje de listeners en `frontend/src/tests/view-lifecycle.test.ts`

### Implementation for User Story 2

- [X] T020 [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/audit.ts`
- [X] T021 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/colors.ts`
- [X] T022 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/leads.ts`
- [X] T023 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/collections.ts`
- [X] T024 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/publish.ts`
- [X] T025 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/products.ts`
- [X] T026 [P] [US2] Refactorizar bloque `init()` y listeners usando `initViewLifecycle` en `frontend/src/scripts/inventory.ts`
- [X] T027 [US2] Refactorizar bloque `init()` integrando `initViewLifecycle` con cancelación de `AbortController` en `frontend/src/scripts/product-detail.ts`
- [X] T028 [US2] Ejecutar suite de pruebas de Vitest (`npm --prefix frontend test -- --run`) certificando no regresión tras completar US2

**Checkpoint**: Ciclo de vida y arranque de vistas estandarizados en los 8 scripts sin regresiones.

---

## Phase 5: User Story 3 - Desacoplamiento Modular por Dominio (Render, State, Init) (Priority: P3)

**Goal**: Descomponer los scripts de dominio en submódulos especializados (`*.render.ts`, `*.state.ts`, `*.init.ts`) dentro de carpetas dedicadas (`src/scripts/<modulo>/`), preservando shims raíz que re-exportan todos los símbolos públicos para mantener el 100% de compatibilidad con los 187 tests de Vitest.

**Independent Test**: Verificar que ningún archivo resultante supere las 350 líneas / 15KB y que los 187 tests de Vitest pasen tras cada bloque incremental de migración.

### Tests for User Story 3

- [X] T029 [P] [US3] Escribir pruebas unitarias del contenedor de estado `IModuleStateStore` validando inmutabilidad y `resetState()` en `frontend/src/tests/state-store.test.ts`

### Implementation for User Story 3 (Bloque 1: Baja Complejidad)

- [X] T030 [US3] Migrar módulo `audit`: crear `frontend/src/scripts/audit/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/audit.ts`
- [X] T031 [P] [US3] Migrar módulo `colors`: crear `frontend/src/scripts/colors/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/colors.ts`
- [X] T032 [P] [US3] Migrar módulo `leads`: crear `frontend/src/scripts/leads/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/leads.ts`
- [X] T033 [US3] Validar suite de pruebas tras migración del Bloque 1 (`npm --prefix frontend test -- --run`)

### Implementation for User Story 3 (Bloque 2: Complejidad Media)

- [X] T034 [US3] Migrar módulo `collections`: crear `frontend/src/scripts/collections/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/collections.ts`
- [X] T035 [P] [US3] Migrar módulo `publish`: crear `frontend/src/scripts/publish/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/publish.ts`
- [X] T036 [P] [US3] Migrar módulo `products`: crear `frontend/src/scripts/products/render.ts`, `state.ts`, `init.ts`, `index.ts` y shim raíz en `frontend/src/scripts/products.ts`
- [X] T037 [US3] Validar suite de pruebas tras migración del Bloque 2 (`npm --prefix frontend test -- --run`)

### Implementation for User Story 3 (Bloque 3: Alta Complejidad)

- [X] T038 [US3] Descomponer `inventory.ts` en `frontend/src/scripts/inventory/` (`render.ts`, `state.ts`, `init.ts`, `index.ts`), asegurando ningún archivo >350 líneas y shim raíz en `frontend/src/scripts/inventory.ts`
- [X] T039 [US3] Descomponer `product-detail.ts` en `frontend/src/scripts/product-detail/` (`render.ts`, `state.ts`, `init.ts`, `index.ts`), encapsulando `AbortController`, asegurando ningún archivo >350 líneas y shim raíz en `frontend/src/scripts/product-detail.ts`
- [X] T040 [US3] Validar suite de pruebas tras migración del Bloque 3 (`npm --prefix frontend test -- --run`)

**Checkpoint**: 8 módulos desacoplados en carpetas con shims retrocompatibles. 100% de tests aprobados.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verificación global de métricas de calidad, límites de código y empaquetado final

- [X] T041 [P] Ejecutar comprobación de tamaño para certificar que ningún archivo en `frontend/src/scripts/` excede las 350 líneas o 15KB
- [X] T042 [P] Verificar límites de complejidad ciclomática por función (≤ 10) y pureza funcional de plantillas HTML
- [X] T043 Ejecutar compilación de producción (`npm --prefix frontend build`) validando que el incremento en gzip sea ≤ 2% y sin ciclos de importación
- [X] T044 Ejecutar suite completa en Vitest (`npm --prefix frontend test -- --run`) validando 187 pruebas aprobadas en tiempo ≤ 11.0s
- [X] T045 Ejecutar validación de los 6 escenarios de la guía rápida en `specs/020-modular-scripts-refactor/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas; arranca inmediatamente.
- **Foundational (Phase 2)**: Depende de Phase 1. Bloquea el inicio de las historias de usuario.
- **User Story 1 (Phase 3)**: Depende de Phase 2. Entrega el MVP de utilidades transversales.
- **User Story 2 (Phase 4)**: Depende de Phase 3 (US1).
- **User Story 3 (Phase 5)**: Depende de Phase 4 (US2). Se ejecuta en orden de complejidad: Bloque 1 → Bloque 2 → Bloque 3.
- **Polish (Phase 6)**: Depende de la finalización de US3.

### Parallel Opportunities

- **Phase 1**: T002 puede ejecutarse en paralelo con la preparación del árbol.
- **Phase 2**: T003, T004, T005 y T006 pueden implementarse en paralelo al operar en archivos independientes dentro de `frontend/src/lib/`.
- **Phase 3 (US1)**: Pruebas T008 y T009 en paralelo; sustituciones T011, T012, T013, T014, T015, T016 en paralelo.
- **Phase 4 (US2)**: Refactorizaciones T021, T022, T023, T024, T025, T026 en paralelo.
- **Phase 5 (US3)**: Migraciones de módulos independientes en cada bloque (p. ej. T031 y T032 en paralelo; T035 y T036 en paralelo).
- **Phase 6 (Polish)**: Verificaciones estáticas T041 y T042 en paralelo.

---

## Parallel Example: User Story 1

```bash
# Implementar pruebas y reemplazos en paralelo para módulos independientes:
Task T008: "frontend/src/tests/html-sanitizer.test.ts"
Task T009: "frontend/src/tests/toast-service.test.ts"
Task T011: "frontend/src/scripts/colors.ts"
Task T012: "frontend/src/scripts/leads.ts"
Task T013: "frontend/src/scripts/collections.ts"
Task T014: "frontend/src/scripts/publish.ts"
Task T015: "frontend/src/scripts/products.ts"
Task T016: "frontend/src/scripts/inventory.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar Phase 1 (Setup) y Phase 2 (Foundational).
2. Completar Phase 3 (User Story 1).
3. **Validar MVP**: Ejecutar `npm --prefix frontend test -- --run` certificando que las 187 pruebas continúan pasando al 100% con `escapeHtml` y `showToast` centralizados.

### Incremental Delivery (Stories 1 → 2 → 3)
1. **Paso 1 (US1)**: Centralización de utilidades puras y toasts en `lib/`.
2. **Paso 2 (US2)**: Estandarización de ciclo de vida e inicialización de vistas con `lifecycle.ts`.
3. **Paso 3 (US3)**: Descomposición en carpetas dedicadas por complejidad incremental (Bloque 1 → Bloque 2 → Bloque 3).
4. **Paso 4 (Polish)**: Verificación estática de límites de código, bundle size y ejecución de `quickstart.md`.
