# Tasks: HU-STYLES-001 - Modularizar global.css hacia una arquitectura CSS por capas

**Input**: Design documents from `specs/005-modular-global-css/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Verificación estática con `astro check`, `npm run build`, Vitest (`frontend/tests/`) y script de aserciones de `quickstart.md`.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

---

## Format: `- [X] [ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths included in every task

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificar el estado inicial del frontend y crear la estructura de carpetas requerida.

- [X] T001 Verify baseline frontend build and check health via `npm --prefix frontend run check` and `npm --prefix frontend run build`
- [X] T002 Create modular directory structure `base/`, `typography/`, `components/`, and `utilities/` under `frontend/src/styles/`

---

## Phase 2: Foundational (Capa Base y Tipografía)

**Purpose**: Extraer las reglas fundamentales compartidas por todas las historias de usuario.

⚠️ **CRITICAL**: Las tareas fundacionales deben completarse antes de orquestar la cascada de componentes.

- [X] T003 [P] Extract universal box reset (`*`, `*::before`, `*::after`, `html`, `body`) to `frontend/src/styles/base/reset.css` quoting `box-sizing: border-box`, `margin: 0`, `padding: 0`, `min-height: 100vh`, and `color: var(--color-text-primary)` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T004 [P] Extract heading and link typography rules (`h1`-`h6`, `p`, `a`, `a:hover`) to `frontend/src/styles/typography/typography.css` consuming `var(--font-family-headings)`, `var(--color-focus)`, and `var(--color-action-hover)` per `specs/005-modular-global-css/contracts/style-modules.md`

**Checkpoint**: Base reset y tipografía extraídos en sus respectivos módulos.

---

## Phase 3: User Story 1 - Modularización Estructural y Orquestación por Capas (Priority: P1) 🎯 MVP

**Goal**: Extraer los módulos de componentes y utilidades, reescribiendo `global.css` como orquestador puro con `@layer` (< 80 líneas) sin selectores directos.

**Independent Test**: Inspeccionar `frontend/src/styles/global.css` constatando que contiene exclusivamente `@layer` y directivas `@import ... layer(...)` con menos de 80 líneas, y ejecutar el script de validación de `quickstart.md`.

### Implementation for User Story 1

- [X] T005 [P] [US1] Extract button component styles (`.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn:disabled`) to `frontend/src/styles/components/buttons.css` preserving `min-height: var(--min-touch-target)` and `min-width: var(--min-touch-target)` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T006 [P] [US1] Extract form control styles (`.form-group`, `.form-label`, `.form-control`, `.form-input`, `.form-select`, `.form-textarea`, `.field-hint`, `.form-error-msg`) to `frontend/src/styles/components/forms.css` preserving `min-height: var(--min-touch-target)` on controls per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T007 [P] [US1] Extract responsive table and data table styles (`.table-responsive`, `.data-table`, `th`, `td`, `tr:hover`) to `frontend/src/styles/components/tables.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T008 [P] [US1] Extract admin card container styles (`.admin-card`, `.card-header`, `.card-title`, `.card-subtitle`) to `frontend/src/styles/components/cards.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T009 [P] [US1] Extract badge styles (`.badge`, `.code-badge`) to `frontend/src/styles/components/badges.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T010 [P] [US1] Extract screen banners and alert styles (`.banner`, `.alert`, and `-error`, `-warning`, `-success` variants) to `frontend/src/styles/components/alerts.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T011 [P] [US1] Extract native modal dialog and backdrop styles (`dialog`, `dialog::backdrop`) to `frontend/src/styles/components/dialog.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T012 [P] [US1] Extract loading skeleton pulse utility and animation (`.skeleton`, `@keyframes skeletonPulse`) to `frontend/src/styles/utilities/loaders.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T013 [US1] Rewrite `frontend/src/styles/global.css` as a pure orchestrator declaring `@layer reset, base, tokens, typography, components, utilities, overrides;`, font imports, and ordered `@import ... layer(...);` directives under 80 lines per `specs/005-modular-global-css/contracts/layer-hierarchy.md`
- [X] T014 [US1] Execute static PowerShell assertions in `specs/005-modular-global-css/quickstart.md` verifying `global.css` line count < 80, zero direct selectors, and module file existence

**Checkpoint**: User Story 1 (MVP) completamente funcional y orquestado bajo `@layer`.

---

## Phase 4: User Story 2 - Preservación Visual Idéntica y Compatibilidad de Temas (Priority: P1)

**Goal**: Garantizar que todas las pantallas administrativas conservan el 100% de paridad visual, estados interactivos (`hover`, `active`, `disabled`) y ausencia de valores hexadecimales nuevos en Dark y Light Mode.

**Independent Test**: Recorrer `/admin/login`, `/admin/dashboard`, `/admin/products` y vistas secundarias en temas claro y oscuro, certificando ausencia de diferencias visuales o regresiones cromáticas frente a la versión previa.

### Implementation for User Story 2

- [X] T015 [US2] Audit all migrated styles in `frontend/src/styles/` with PowerShell regex assertion to guarantee zero new hexadecimal values and 100% semantic token usage (`var(--color-*)`) per `specs/005-modular-global-css/quickstart.md`
- [X] T016 [US2] Validate visual parity and interactive states (`hover`, `active`, `disabled`) on login screen in `frontend/src/pages/admin/login.astro` in both Light and Dark Mode
- [X] T017 [US2] Validate visual parity and metric card presentation on dashboard in `frontend/src/pages/admin/dashboard.astro` in both Light and Dark Mode
- [X] T018 [US2] Validate visual parity on data tables, badges, and modal dialogs in `frontend/src/pages/admin/products/index.astro` in both Light and Dark Mode
- [X] T019 [US2] Validate visual parity across collections, inventory, leads, and audit views in `frontend/src/pages/admin/` in both Light and Dark Mode

**Checkpoint**: User Stories 1 y 2 plenamente operativas y verificadas sin regresiones visuales.

---

## Phase 5: User Story 3 - Preservación Estricta de Accesibilidad y Preferencias del Usuario (Priority: P2)

**Goal**: Desacoplar reglas de accesibilidad (`focus.css`, `a11y.css`), validando el contorno `:focus-visible` de 2px, anulación temporal de movimiento a 0.01ms y área táctil mínima de 44px conforme a WCAG 2.1 AA.

**Independent Test**: Navegar por teclado con la tecla `Tab` verificando el contorno de 2px con desfase de 2px en `--color-focus`; emular `prefers-reduced-motion: reduce` constatando duración de 0.01ms; inspeccionar área táctil de 44px en controles interactivos.

### Implementation for User Story 3

- [X] T020 [P] [US3] Extract accessible focus ring (`:focus-visible` with `outline: 2px solid var(--color-focus)` and `outline-offset: 2px`) to `frontend/src/styles/base/focus.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T021 [P] [US3] Extract reduced motion media query (`@media (prefers-reduced-motion: reduce)` setting animation and transition durations to `0.01ms !important` and `scroll-behavior: auto !important`) to `frontend/src/styles/base/a11y.css` per `specs/005-modular-global-css/contracts/style-modules.md`
- [X] T022 [US3] Verify keyboard navigation and 2px focus ring indicator on interactive elements in `frontend/src/pages/admin/login.astro` and `frontend/src/pages/admin/dashboard.astro` per WCAG 2.1 AA
- [X] T023 [US3] Verify reduced motion simulation suppressing skeleton pulse and button transitions in `frontend/src/styles/base/a11y.css` per WCAG 2.1 AA
- [X] T024 [US3] Verify minimum touch target dimensions (`--min-touch-target: 44px`) on buttons and form inputs across admin views per WCAG 2.1 AA

**Checkpoint**: Todas las historias de usuario (US1, US2, US3) implementadas y conformes con WCAG 2.1 AA.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Validación integral de calidad de código, compilación y cierre documental.

- [X] T025 Execute Astro static quality check and production build via `npm --prefix frontend run check` and `npm --prefix frontend run build` confirming 0 errors and 0 warnings
- [X] T026 Execute frontend test suite with Vitest via `npm --prefix frontend test` confirming zero regressions across all 6 existing test suites
- [X] T027 Update checklist results in `specs/005-modular-global-css/checklists/requirements.md` and finalize implementation documentation

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas; inicia inmediatamente.
- **Foundational (Phase 2)**: Depende de Setup (Phase 1); BLOQUEA la orquestación de historias de usuario.
- **User Story 1 (Phase 3)**: Depende de Foundational (Phase 2). Constituye el MVP arquitectónico.
- **User Story 2 (Phase 4)**: Depende de User Story 1 (Phase 3) para la verificación visual sobre el orquestador reescrito.
- **User Story 3 (Phase 5)**: Depende de Foundational (Phase 2) y User Story 1 (Phase 3). Puede ejecutarse en paralelo con US2.
- **Polish (Phase 6)**: Depende de la finalización de US1, US2 y US3.

### User Story Dependencies

- **User Story 1 (P1)**: Extracción modular y orquestador `@layer`. Habilita la compilación modular.
- **User Story 2 (P1)**: Auditoría de paridad visual y tokens. Requiere el orquestador de US1 en ejecución.
- **User Story 3 (P2)**: Extracción de `focus.css` y `a11y.css` y verificación de accesibilidad.

---

## Parallel Execution Examples

### Parallel Opportunities in Setup & Foundation
```bash
# Ejecutar en paralelo la extracción de reset y tipografía:
Task T003: "Extract universal box reset to frontend/src/styles/base/reset.css"
Task T004: "Extract heading and link typography to frontend/src/styles/typography/typography.css"
```

### Parallel Opportunities in User Story 1 (Component Modules)
```bash
# Lanzar en paralelo la extracción de los 8 módulos independientes de componentes y utilidades:
Task T005: "Extract button styles to frontend/src/styles/components/buttons.css"
Task T006: "Extract form styles to frontend/src/styles/components/forms.css"
Task T007: "Extract table styles to frontend/src/styles/components/tables.css"
Task T008: "Extract card styles to frontend/src/styles/components/cards.css"
Task T009: "Extract badge styles to frontend/src/styles/components/badges.css"
Task T010: "Extract alert styles to frontend/src/styles/components/alerts.css"
Task T011: "Extract dialog styles to frontend/src/styles/components/dialog.css"
Task T012: "Extract loaders to frontend/src/styles/utilities/loaders.css"
```

### Parallel Opportunities in User Story 3 (Accessibility Modules)
```bash
# Lanzar en paralelo la extracción de módulos de accesibilidad:
Task T020: "Extract accessible focus ring to frontend/src/styles/base/focus.css"
Task T021: "Extract reduced motion to frontend/src/styles/base/a11y.css"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar Phase 1 (Setup) y Phase 2 (Foundational).
2. Completar Phase 3 (User Story 1: extracción de módulos y reescritura de `global.css` con `@layer`).
3. **VALIDACIÓN MVP**: Ejecutar `quickstart.md` y `astro check` para confirmar orquestador < 80 líneas y cero errores de compilación.

### Entrega Incremental
1. Setup + Foundational -> Estructura base lista.
2. User Story 1 -> Modularización y orquestador completado (MVP).
3. User Story 2 -> Paridad visual 100% y ausencia de hex nuevos en Dark/Light Mode.
4. User Story 3 -> Verificación rigurosa de WCAG 2.1 AA (`:focus-visible`, `a11y`, `min-touch-target`).
5. Polish -> Compuertas de compilación finales y pruebas de regresión.
