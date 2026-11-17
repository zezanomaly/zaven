# Tasks: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System

**Input**: Design documents from `specs/006-modular-tokens-css/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Verificación estática con `astro check`, compilación `npm run build`, y script de paridad matemática de 156 variables de `quickstart.md`.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

---

## Format: `- [ ] [ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths included in every task

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificar el estado inicial del frontend y crear el subdirectorio requerido.

- [X] T001 Verify baseline frontend build and check health via `npm --prefix frontend run check` and `npm --prefix frontend run build`
- [X] T002 Create modular directory `frontend/src/styles/tokens/` for decoupled layer modules

---

## Phase 2: Foundational (Capa 1: Primitivas Invariables)

**Purpose**: Extraer las primitivas invariables que constituyen la base de todas las capas semánticas y de aliases.

⚠️ **CRITICAL**: Esta extracción fundacional debe completarse antes de orquestar las capas semánticas y de compatibilidad.

- [X] T003 [P] Extract Layer 1 invariant primitives (80 custom properties: identity palettes, typography, spacing, dimensions, shadows, transitions, breakpoints) from `frontend/src/styles/tokens.css` into `frontend/src/styles/tokens/_primitives.css` under selector `:root` per `specs/006-modular-tokens-css/contracts/token-inventory.md`

**Checkpoint**: Primitivas extraídas e inventariadas en `tokens/_primitives.css` (80 variables).

---

## Phase 3: User Story 1 - Modularización Estructural de Tokens y Orquestador Limpio (Priority: P1) 🎯 MVP

**Goal**: Extraer los módulos semánticos y de aliases bajo `frontend/src/styles/tokens/`, reescribiendo `tokens.css` como orquestador liviano (< 25 líneas) dentro de `@layer tokens;`.

**Independent Test**: Inspeccionar `frontend/src/styles/tokens.css` constatando que contiene exclusivamente declaraciones `@layer` e `@import ... layer(tokens);` con menos de 25 líneas, y ejecutar el script de validación estática de `quickstart.md`.

### Implementation for User Story 1

- [X] T004 [P] [US1] Extract Layer 2 default/dark semantic tokens (30 custom properties: surfaces, texts, borders, actions, feedback) and `color-scheme: dark;` from `frontend/src/styles/tokens.css` to `frontend/src/styles/tokens/_semantic-dark.css` under selectors `:root, [data-theme="dark"]` per `specs/006-modular-tokens-css/contracts/token-inventory.md`
- [X] T005 [P] [US1] Extract Layer 2 light semantic tokens (30 custom properties: surfaces, texts, borders, actions, feedback) and `color-scheme: light;` from `frontend/src/styles/tokens.css` to `frontend/src/styles/tokens/_semantic-light.css` under selector `[data-theme="light"]` per `specs/006-modular-tokens-css/contracts/token-inventory.md`
- [X] T006 [P] [US1] Extract Layer 3 backward compatibility aliases (16 custom properties: 6 structural aliases + 10 legacy Spanish aliases) from `frontend/src/styles/tokens.css` to `frontend/src/styles/tokens/_aliases.css` under selector `:root` per `specs/006-modular-tokens-css/contracts/token-inventory.md`
- [X] T007 [US1] Rewrite `frontend/src/styles/tokens.css` as a clean orchestrator declaring `@layer tokens;` and sequential `@import ... layer(tokens);` directives for the four layer modules under 25 lines per `specs/006-modular-tokens-css/contracts/token-layers.md`
- [X] T008 [US1] Execute static PowerShell assertions in `specs/006-modular-tokens-css/quickstart.md` verifying `tokens.css` line count < 25, zero direct custom properties, and sequential `@import` syntax in `layer(tokens)`

**Checkpoint**: User Story 1 (MVP) completamente estructurado; `tokens.css` actúa exclusivamente como orquestador liviano.

---

## Phase 4: User Story 2 - Integridad Absoluta del Contrato de Variables y Cero Pérdidas (Priority: P1)

**Goal**: Garantizar y certificar matemáticamente la paridad del 100% en las 156 custom properties con cero omisiones, renombrados o alteraciones de valor.

**Independent Test**: Ejecutar el script automatizado de `quickstart.md` constatando que la suma de variables de los 4 submódulos coincide exactamente con las 156 del archivo original.

### Implementation for User Story 2

- [X] T009 [US2] Execute automated parity verification script from `specs/006-modular-tokens-css/quickstart.md` confirming exact property count: `_primitives.css` (80), `_semantic-dark.css` (30), `_semantic-light.css` (30), `_aliases.css` (16), Total = 156
- [X] T010 [US2] Perform strict text diff and variable name audit against original inventory to confirm zero renamed, modified, or removed variables in `frontend/src/styles/tokens/`
- [X] T011 [US2] Verify backward compatibility alias resolution (`--color-marfil`, `--color-asfalto`, `--color-naranja`, `--color-border`) ensuring no undefined CSS variables in application components per `specs/006-modular-tokens-css/contracts/token-inventory.md`
- [X] T012 [US2] Verify synchronization of canonical contract `specs/004-admin-theme-system/contracts/theme-tokens.md` with the new modular structure and inventory per `spec.md §FR-012`

**Checkpoint**: User Stories 1 y 2 plenamente operativas y certificadas con paridad matemática exacta de 156 variables.

---

## Phase 5: User Story 3 - Continuidad Operativa de Temas (Dark/Light Mode) y Desacoplamiento de Scripts (Priority: P2)

**Goal**: Comprobar la conmutación fluida entre temas oscuro y claro en las vistas administrativas, preservando intactos los scripts de cliente `theme-init.js` y `ThemeToggle.astro`.

**Independent Test**: Conmutar el tema entre Dark y Light en el navegador constatando ausencia de FOUC, paridad visual y cero modificaciones en git sobre los scripts de cliente.

### Implementation for User Story 3

- [X] T013 [US3] Verify client script immutability via `git diff --exit-code frontend/src/scripts/theme-init.js` and `git diff --exit-code frontend/src/components/ThemeToggle.astro` per `specs/006-modular-tokens-css/quickstart.md`
- [X] T014 [US3] Validate theme switching and FOUC-free initialization on `/admin/login` in both Dark Mode and Light Mode with interactive controls
- [X] T015 [US3] Validate theme switching, metric cards, and surface contrast on `/admin/dashboard` in both Dark Mode and Light Mode
- [X] T016 [US3] Validate data tables, buttons, form inputs, and badges on `/admin/products` in both Dark Mode and Light Mode

**Checkpoint**: Todas las historias de usuario (US1, US2, US3) implementadas y validadas visualmente sin regresiones de tematización.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Compuertas formales de calidad de compilación, empaquetado y documentación.

- [X] T017 [P] Execute static type and Astro component check via `npm --prefix frontend run check` verifying 0 errors and 0 warnings per `specs/006-modular-tokens-css/quickstart.md`
- [X] T018 Execute production build and bundling via `npm --prefix frontend run build` verifying clean exit (0 errors) and asset generation in `frontend/dist/`
- [X] T019 [P] Review and update PR Quality Gate checklist in `specs/006-modular-tokens-css/checklists/tokens-modular.md`
- [X] T020 Run complete validation suite in `specs/006-modular-tokens-css/quickstart.md` to confirm all quality gates pass before integration

---

## Dependencies & Execution Order

### Phase Dependencies

```text
Phase 1: Setup (T001, T002)
   ↓
Phase 2: Foundational Primitives (T003)
   ↓
Phase 3: User Story 1 - Structural Modularization & Orchestrator (T004-T008) [MVP]
   ↓
Phase 4: User Story 2 - Variable Integrity & Parity (T009-T012)
   ↓
Phase 5: User Story 3 - Theme Continuity & Script Decoupling (T013-T016)
   ↓
Phase 6: Polish & Quality Gates (T017-T020)
```

### User Story Dependencies

- **User Story 1 (P1)**: Depende de Phase 1 y Phase 2. Extrae los submódulos semánticos y de aliases y reescribe `tokens.css`.
- **User Story 2 (P1)**: Depende de User Story 1. Realiza la auditoría de paridad y sincronización de contratos sobre los archivos extraídos.
- **User Story 3 (P2)**: Depende de User Story 1. Realiza la comprobación visual de conmutación de temas e inmutabilidad de scripts.
- **Polish (Final)**: Depende de la finalización de US1, US2 y US3.

### Parallel Opportunities

- **Phase 3 (US1)**:
  - `T004` (`_semantic-dark.css`), `T005` (`_semantic-light.css`) y `T006` (`_aliases.css`) pueden ejecutarse en paralelo al operar sobre archivos destino distintos.
- **Phase 6 (Polish)**:
  - `T017` (`astro check`) y `T019` (`checklist review`) pueden ejecutarse en paralelo.

---

## Parallel Example: User Story 1

```bash
# Lanzar la extracción paralela de los tres submódulos restantes de la Capa 2 y Capa 3:
Task: "Extract Layer 2 default/dark semantic tokens to frontend/src/styles/tokens/_semantic-dark.css"
Task: "Extract Layer 2 light semantic tokens to frontend/src/styles/tokens/_semantic-light.css"
Task: "Extract Layer 3 backward compatibility aliases to frontend/src/styles/tokens/_aliases.css"

# Una vez completados los 3 submódulos, redactar el orquestador:
Task: "Rewrite frontend/src/styles/tokens.css as a clean orchestrator"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1 (Setup: verificar build y crear carpeta `tokens/`).
2. Completar Phase 2 (Foundational: extraer `_primitives.css`).
3. Completar Phase 3 (User Story 1: extraer semánticos, aliases y reescribir `tokens.css`).
4. **STOP and VALIDATE**: Verificar que `tokens.css` tiene < 25 líneas y la aplicación compila con `astro check`.

### Incremental Delivery

1. Setup + Foundational → Primitivas aisladas y directorio creado.
2. User Story 1 (MVP) → Arquitectura modular funcionando en `tokens.css`.
3. User Story 2 → Paridad matemática de 156 variables auditada y aprobada.
4. User Story 3 → Conmutación Dark/Light y verificación de scripts certificada.
5. Polish → Compilación de producción limpia y checklist de PR cerrado al 100%.

---

## Notes

- Las tareas marcadas con `[P]` operan en archivos diferentes y no presentan dependencias entre sí.
- La etiqueta `[US#]` vincula cada tarea con su respectiva historia de usuario para garantizar trazabilidad.
- Los scripts de soporte `theme-init.js` y `ThemeToggle.astro` son inmutables y no deben ser modificados.
- Ninguna variable CSS (`--*`) debe ser renombrada, reasignada o eliminada; el total debe permanecer en 156.
