# Tasks: Rediseño Editorial y Minimalista del Login ZAVEN

**Input**: Design documents from `/specs/002-login-redesign/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/ui-login-contract.md`, `quickstart.md`)

**Prerequisites**: plan.md (aprobado), spec.md (aprobado con 100% de calidad en `editorial-login.md`), research.md, data-model.md, contracts/

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure & Design Tokens)

**Purpose**: Verificación de tokens de diseño, auditoría del marcado existente y preparación del marco conceptual en OpenPencil.

- [X] T001 [P] Verify design token definitions and CSS custom properties in frontend/src/styles/tokens.css
- [X] T002 [P] Audit existing login implementation and DOM structure in frontend/src/pages/admin/login.astro
- [X] T003 [P] Conceptualize and compare Propuestas A y B in OpenPencil design document per specs/002-login-redesign/research.md

---

## Phase 2: Foundational (Layout Shell & Common Accessibility)

**Purpose**: Estructura base del contenedor editorial y reglas universales de accesibilidad requeridas por todas las historias.

**CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Configure baseline CSS container and viewport rules in frontend/src/pages/admin/login.astro (background `--color-canvas-dark: #111110`, card max-width 440px, safe margins 16px, vertical/horizontal centering)
- [X] T005 Implement accessible alert container (#login-alert) with role="alert" and aria-live="assertive" in frontend/src/pages/admin/login.astro
- [X] T006 [P] Configure global focus visible styles (:focus-visible) and touch target scale (>= 44x44px) in frontend/src/pages/admin/login.astro
- [X] T007 [P] Configure prefers-reduced-motion reset and micro-animation constraints (<= 200ms, <= 4px) in frontend/src/pages/admin/login.astro

**Checkpoint**: Foundation ready - user story implementation can now begin.

---

## Phase 3: User Story 1 - Autenticación Corporativa con Experiencia Editorial (Priority: P1) [MVP]

**Goal**: Permitir el acceso de operadores corporativos mediante Google Identity Services en una interfaz editorial minimalista de alta gama que respete rigurosamente la escala tipográfica Montserrat y los tokens ZAVEN.

**Independent Test**: Cargar `/admin/login`, validar la geometría de la tarjeta (máximo 440px sobre fondo `#111110`), tipografía Montserrat (700 para encabezados y 300 para microcopy), ejecutar la autenticación OIDC de Google y verificar el guardado de credenciales en `sessionStorage` (`zaven_session_*`) y redirección inmediata.

### Implementation for User Story 1

- [X] T008 [US1] Structure editorial header with brand logo (/assets/isologo-positivo.svg) and Montserrat typography scale in frontend/src/pages/admin/login.astro (Encabezado 40px/32px peso 700 line-height 1.08 letter-spacing -0.015em; Subtítulo 16px peso 300 line-height 1.7)
- [X] T009 [US1] Implement Google Identity Services container (#g_id_onload and .g_id_signin) with tokenized card framing in frontend/src/pages/admin/login.astro
- [X] T010 [US1] Style the 4 interactive states (idle, loading, error, disabled) for Google Identity Services per FR-007 in frontend/src/pages/admin/login.astro
- [X] T011 [US1] Verify Google OIDC credential callback and sessionStorage persistence (zaven_session_*) via frontend/src/scripts/login.ts

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently as an MVP.

---

## Phase 4: User Story 2 - Acceso Rápido al Modo Demostración Autónomo (Priority: P2)

**Goal**: Proveer un acceso secundario claro y elegante para habilitar el Modo Demostración en un solo clic, permitiendo evaluar el catálogo sin backend.

**Independent Test**: Pulsar el botón `#btn-demo-mode`, verificar que se genera la sesión ficticia en `sessionStorage` (`zaven_demo_*`) y que se navega al tablero administrativo sin interferir con credenciales reales.

### Implementation for User Story 2

- [X] T012 [US2] Structure editorial section divider and subtitle for test environment in frontend/src/pages/admin/login.astro (1px fine border `--color-border: #292926`, text 14px weight 300 line-height 1.65)
- [X] T013 [US2] Implement secondary action button (#btn-demo-mode) with 44px min-height and hover state in frontend/src/pages/admin/login.astro
- [X] T014 [US2] Style the 4 interactive states (idle, loading, error, disabled) for Demo button per FR-007 in frontend/src/pages/admin/login.astro
- [X] T015 [US2] Verify Demo Mode activation event and sessionStorage isolation (zaven_demo_*) via frontend/src/scripts/login.ts

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently.

---

## Phase 5: User Story 3 - Acceso Técnico por Token para Desarrollo Local (Priority: P3)

**Goal**: Ofrecer a desarrolladores un acceso técnico discreto y colapsable para introducir tokens Bearer JWT manuales sin competir visualmente con el acceso corporativo.

**Independent Test**: Desplegar el componente `<details>`, probar validación de token vacío desplegando `#login-alert`, ingresar token de desarrollo y verificar almacenamiento en `sessionStorage` y redirección.

### Implementation for User Story 3

- [X] T016 [US3] Implement semantic collapsible container (<details> and <summary>) for dev token access in frontend/src/pages/admin/login.astro
- [X] T017 [US3] Implement and style manual token form controls (#form-manual-token, #manual-token, #manual-email) in frontend/src/pages/admin/login.astro (inputs con min-height 44px, fondo `--color-canvas-dark`, borde `--color-border-subtle`, botón submit en `--color-action`)
- [X] T018 [US3] Style the 4 interactive states (idle, loading, error, disabled) for dev token inputs and submit button per FR-007 in frontend/src/pages/admin/login.astro
- [X] T019 [US3] Verify client-side token validation and error presentation in #login-alert via frontend/src/scripts/login.ts

**Checkpoint**: All three user stories should now be independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verificación de casos límite, resiliencia ante fallos externos, escalado responsivo y generación del reporte de entrega.

- [X] T020 [P] Implement Edge Case for expired session (?expired=1) banner presentation in frontend/src/pages/admin/login.astro
- [X] T021 [P] Implement Edge Case for Google SDK failure notice in #login-alert in frontend/src/pages/admin/login.astro
- [X] T022 [P] Validate responsive viewport scaling from 320px mobile to 4K desktop in frontend/src/pages/admin/login.astro
- [X] T023 Run static type and markup verification with astro check in frontend/
- [X] T024 Execute quickstart validation scenarios per specs/002-login-redesign/quickstart.md
- [X] T025 Generate final deliverable report adhering to SC-006 schema in specs/002-login-redesign/contracts/ui-login-contract.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories.
- **User Story 1 (Phase 3 - P1)**: Depends on Foundational phase completion. Delivers the core corporate MVP.
- **User Story 2 (Phase 4 - P2)**: Depends on Foundational phase completion. Integrates alongside US1.
- **User Story 3 (Phase 5 - P3)**: Depends on Foundational phase completion. Integrates under US1 and US2.
- **Polish (Phase 6)**: Depends on completion of User Stories 1, 2, and 3.

### User Story Dependencies

- **User Story 1 (P1)**: Independent of US2 and US3. Can be deployed alone as MVP.
- **User Story 2 (P2)**: Independent of US3; visually subordinate to US1.
- **User Story 3 (P3)**: Subordinated in `<details>`; independent execution.

### Parallel Opportunities

- Phase 1: T001, T002, T003 can run in parallel.
- Phase 2: T006 and T007 can run in parallel after T004.
- Phase 6: T020, T021, and T022 can run in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001-T003).
2. Complete Phase 2: Foundational (T004-T007) - CRITICAL.
3. Complete Phase 3: User Story 1 (T008-T011).
4. **STOP and VALIDATE**: Test Google login and editorial styling independently.

### Incremental Delivery

1. Setup + Foundational -> Estructura base, contenedor centrado y accesibilidad lista.
2. User Story 1 -> Cabecera ZAVEN, tipografía Montserrat y Google Identity Services (MVP).
3. User Story 2 -> Separador sutil y botón secundario del Modo Demostración.
4. User Story 3 -> Panel colapsable de desarrollo con token manual y validación.
5. Polish -> Casos límite de expiración, caída de Google SDK, `astro check` y reporte final.
