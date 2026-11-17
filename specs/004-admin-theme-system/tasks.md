# Tasks: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador

**Input**: Design documents from `specs/004-admin-theme-system/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Automated unit tests using Vitest (`frontend/tests/theme.test.ts`) required per Constitution Principle II (Test-First & Evidence).  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

---

## Format: `- [ ] [ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths included in every task

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish baseline test health and prepare the foundational CSS design token architecture.

- [X] T001 Verify existing frontend environment and test baseline via `npm --prefix frontend test`
- [X] T002 [P] Refactor `frontend/src/styles/tokens.css` into a 3-layer architecture: Layer 1 Brand Primitives, Layer 2 Dynamic Semantic Tokens for `:root, [data-theme="dark"]` and `[data-theme="light"]`, and Layer 3 Backward-Compatibility Aliases per `specs/004-admin-theme-system/contracts/theme-tokens.md`
- [X] T003 [P] Update `frontend/src/styles/global.css` to bind `:root` and `html` to semantic tokens, native `color-scheme: dark | light`, high-contrast focus rings (`--color-focus`), and instantaneous (0 ms) transitions per `specs/004-admin-theme-system/contracts/theme-tokens.md`

---

## Phase 2: Foundational (Core Theme Infrastructure)

**Purpose**: Core client-side theme management module and automated unit test suite.

⚠️ **CRITICAL**: Foundational tasks must complete before user story UI integration.

- [X] T004 Create unit test suite in `frontend/tests/theme.test.ts` covering initial resolution hierarchy (stored > system > fallback), storage fallback exceptions, toggle logic, and `storage` event synchronization per `specs/004-admin-theme-system/contracts/theme-api.md` (MUST fail initially)
- [X] T005 Implement client theme management module in `frontend/src/lib/theme.ts` exporting `THEME_STORAGE_KEY = 'zaven_theme'`, `ThemeMode`, `getStoredTheme()`, `getSystemTheme()`, `resolveInitialTheme()`, `applyTheme()`, `getCurrentTheme()`, `toggleTheme()`, and `initThemeSync()` per `specs/004-admin-theme-system/contracts/theme-api.md`
- [X] T006 Run and verify all unit tests in `frontend/tests/theme.test.ts` pass cleanly with Vitest via `npm --prefix frontend test`

**Checkpoint**: Core theme module and tokens are tested and operational. User story implementations can now begin.

---

## Phase 3: User Story 1 - Alternancia Dinámica entre Dark Mode y Light Mode (Priority: P1) 🎯 MVP

**Goal**: Permitir a los operadores administrativos alternar instantáneamente entre Dark Mode y Light Mode mediante un control conmutador accesible en la cabecera y en el login, conmutando colores e isologos de marca sin recargar la página.

**Independent Test**: Hacer clic o presionar Enter en el conmutador en `admin-header` y en `/admin/login`, constatando que todos los elementos visuales transmutan inmediatamente al tema opuesto, los isologos cambian (negativo/positivo) y los atributos accesibles (`aria-label`) se actualizan.

### Implementation for User Story 1

- [X] T007 [P] [US1] Create accessible theme toggle component in `frontend/src/components/admin/ThemeToggle.astro` with declarative SVG Sun and Moon icons, minimum 44px touch target, and ARIA attributes per `specs/004-admin-theme-system/contracts/theme-component.md`
- [X] T008 [US1] Integrate `ThemeToggle.astro` into the header bar (`admin-header`) and embed dynamic dual isologos (`isologo-negativo.svg` for dark mode, `isologo-positivo.svg` for light mode) in `frontend/src/layouts/AdminLayout.astro`
- [X] T009 [US1] Integrate `ThemeToggle.astro` in the top-right corner and dynamic dual isologos in `frontend/src/pages/admin/login.astro`
- [X] T010 [US1] Wire click and keyboard event listeners to invoke `toggleTheme()` from `frontend/src/lib/theme.ts` in `frontend/src/layouts/AdminLayout.astro` and `frontend/src/pages/admin/login.astro`

**Checkpoint**: User Story 1 is functional and testable independently as the minimal viable increment (MVP).

---

## Phase 4: User Story 2 - Persistencia de Preferencia y Carga sin Parpadeo (Priority: P1)

**Goal**: Retener la preferencia del usuario en `localStorage` (`zaven_theme`), aplicar el tema sin FOUC en `<head>` antes del renderizado del body, consultar `prefers-color-scheme` por defecto y sincronizar en tiempo real entre múltiples pestañas abiertas vía el evento `storage`.

**Independent Test**: Seleccionar Light Mode, recargar forzadamente la página (`Ctrl + F5`) y confirmar que carga directamente en claro desde el primer frame (0 FOUC); abrir dos pestañas (`/admin/products` e `/admin/inventory`) y verificar que cambiar el tema en una conmuta la otra en tiempo real (< 50 ms).

### Implementation for User Story 2

- [X] T011 [US2] Implement synchronous anti-FOUC inline script (`<script is:inline>`) in `<head>` of `frontend/src/layouts/AdminLayout.astro` to evaluate `localStorage` > `matchMedia` > `'dark'` fallback and set `data-theme` and `color-scheme` before DOM rendering
- [X] T012 [US2] Implement synchronous anti-FOUC inline script (`<script is:inline>`) in `<head>` of `frontend/src/pages/admin/login.astro` matching the layout resolution logic
- [X] T013 [US2] Initialize cross-tab reactive synchronization by calling `initThemeSync()` from `frontend/src/lib/theme.ts` within `frontend/src/layouts/AdminLayout.astro`
- [X] T014 [US2] Add unit test cases in `frontend/tests/theme.test.ts` verifying safe error handling when `localStorage` throws `SecurityError` (incognito/restricted mode) ensuring transparent in-memory operation

**Checkpoint**: User Stories 1 AND 2 are fully functional and integrated.

---

## Phase 5: User Story 3 - Coherencia Cromática Integral en Componentes y Vistas (Priority: P2)

**Goal**: Refactorizar todos los componentes existentes del panel administrativo para consumir los tokens semánticos de diseño y garantizar un contraste conforme a WCAG 2.1 AA en todas las vistas administrativas.

**Independent Test**: Recorrer `/admin/dashboard`, `/admin/products`, `/admin/collections`, `/admin/inventory`, `/admin/leads`, `/admin/audit` y `/admin/login` en ambos temas, certificando que tarjetas, tablas, formularios, modales, toasts e insignias mantengan legibilidad óptima y sin estilos rotos.

### Implementation for User Story 3

- [X] T015 [P] [US3] Refactor surface, typography, and border tokens in `frontend/src/components/admin/AdminCard.astro`, `frontend/src/components/admin/AdminPageHeader.astro`, and `frontend/src/components/MetricCard.astro` to consume `--color-surface-card`, `--color-text-primary`, and `--color-border-subtle`
- [X] T016 [P] [US3] Refactor form controls in `frontend/src/components/admin/AdminInput.astro`, `frontend/src/components/admin/AdminSelect.astro`, and `frontend/src/components/admin/AdminTextarea.astro` to consume `--color-field-border`, `--color-surface-sunken`, and `--color-text-primary`
- [X] T017 [P] [US3] Refactor action buttons and status badges in `frontend/src/components/admin/AdminButton.astro`, `frontend/src/components/admin/AdminBadge.astro`, and `frontend/src/components/StatusBadge.astro` to consume semantic action and feedback tokens
- [X] T018 [P] [US3] Refactor data tables in `frontend/src/components/admin/AdminTable.astro` (headers, alternating row backgrounds, borders, hover states) to consume `--color-canvas-subtle` and `--color-border-divider`
- [X] T019 [P] [US3] Refactor overlay, alert, and feedback components in `frontend/src/components/ModalDialog.astro`, `frontend/src/components/ReauthModal.astro`, `frontend/src/components/Toast.astro`, `frontend/src/components/admin/AdminAlert.astro`, and `frontend/src/components/EmptyState.astro` to consume `--color-surface-overlay` and semantic feedback tokens
- [X] T020 [US3] Audit and refactor page-level inline styles across all admin views (`frontend/src/pages/admin/dashboard.astro`, `frontend/src/pages/admin/products/index.astro`, `frontend/src/pages/admin/products/[code].astro`, `frontend/src/pages/admin/products/publish.astro`, `frontend/src/pages/admin/collections/index.astro`, `frontend/src/pages/admin/inventory.astro`, `frontend/src/pages/admin/leads.astro`, `frontend/src/pages/admin/audit.astro`, and `frontend/src/pages/admin/login.astro`) ensuring 100% theme token coverage, verifying that #demo-banner uses an active theme semantic token

**Checkpoint**: All existing components and views present full aesthetic coherence and WCAG AA contrast in both themes.

---

## Phase 6: User Story 4 - Accesibilidad Visual, Foco Claro y Respeto a Preferencias de Movimiento (Priority: P3)

**Goal**: Garantizar conmutación cromática instantánea (0 ms) sin transiciones graduales en CSS, contorno de enfoque visible (`:focus-visible`) de alto contraste (mínimo 3:1) y soporte completo para navegación con teclado y tecnologías de asistencia.

**Independent Test**: Navegar con la tecla `Tab` por botones, campos y el conmutador de tema certificando el contorno de enfoque Naranja Señal; activar el conmutador verificando respuesta inmediata (< 16 ms) sin transiciones CSS intermedias.

### Implementation for User Story 4

- [X] T021 [P] [US4] Enforce zero-duration (0 ms) instant transitions on theme switches across `frontend/src/styles/tokens.css` and `frontend/src/styles/global.css`, ensuring native alignment with `prefers-reduced-motion: reduce` and zero lag on data tables
- [X] T022 [P] [US4] Audit and enforce accessible focus rings (`:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }`) on all interactive elements in `frontend/src/styles/global.css`
- [X] T023 [US4] Validate screen reader accessibility on `ThemeToggle.astro` ensuring dynamic updates of `aria-label` ("Cambiar a modo claro" / "Cambiar a modo oscuro"), `title`, SVG `aria-hidden="true"`, and keyboard activation via Enter/Space

**Checkpoint**: Full accessibility (WCAG 2.1 AA) and instant motion requirements satisfied across both modes.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Holistic quality gates, type safety verification, production build, and quickstart scenario execution.

- [X] T024 [P] Run Astro and TypeScript diagnostic checks across the frontend repository via `npm --prefix frontend run check`
- [X] T025 Run production build verification via `npm --prefix frontend run build` ensuring 0 compilation errors and clean bundle output
- [X] T026 Execute all automated test suites via `npm --prefix frontend test` and perform visual validation against scenarios in `specs/004-admin-theme-system/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1: Setup**: No dependencies - can start immediately.
- **Phase 2: Foundational**: Depends on Phase 1 completion - **BLOCKS all user stories**.
- **Phase 3: User Story 1 (P1)**: Depends on Phase 2 completion. Delivers MVP toggle functionality.
- **Phase 4: User Story 2 (P1)**: Depends on Phase 2 & Phase 3 completion. Delivers persistence, anti-FOUC, and cross-tab sync.
- **Phase 5: User Story 3 (P2)**: Depends on Phase 1, Phase 2, and Phase 3 completion. Can proceed in parallel with US2 on component refactoring.
- **Phase 6: User Story 4 (P3)**: Depends on Phase 1 & Phase 3 completion. Refines focus rings, instantaneous timing, and screen reader labels.
- **Phase 7: Polish**: Depends on completion of all desired user stories.

### User Story Dependencies

```mermaid
flowchart TD
    Setup[Phase 1: Setup Tokens & Styles] --> Foundational[Phase 2: Foundational theme.ts & Tests]
    Foundational --> US1[Phase 3: US1 Dynamic Toggle MVP]
    US1 --> US2[Phase 4: US2 Persistence, Anti-FOUC & Multi-Tab Sync]
    US1 --> US3[Phase 5: US3 Comprehensive Component Refactoring]
    US1 --> US4[Phase 6: US4 WCAG AA Focus & 0ms Motion]
    US2 --> Polish[Phase 7: Polish, Typecheck & Build]
    US3 --> Polish
    US4 --> Polish
```

---

## Parallel Opportunities

- **Setup Phase**: T002 and T003 can run in parallel (different CSS files).
- **User Story 1**: T007 (`ThemeToggle.astro`) can be created independently before integration into T008 and T009.
- **User Story 3 (Components)**: T015, T016, T017, T018, and T019 touch distinct components and can be executed completely in parallel.
- **User Story 4**: T021 and T022 can run in parallel.
- **Polish Phase**: T024 (`astro check`) can run in parallel with review tasks.

---

## Parallel Example: User Story 3 Component Refactoring

```bash
# Execute refactoring of decoupled component clusters in parallel:
Task T015: "Refactor surface, typography, and border tokens in AdminCard, AdminPageHeader, MetricCard"
Task T016: "Refactor form controls in AdminInput, AdminSelect, AdminTextarea"
Task T017: "Refactor action buttons and status badges in AdminButton, AdminBadge, StatusBadge"
Task T018: "Refactor data tables in AdminTable"
Task T019: "Refactor overlay, alert, and feedback components in ModalDialog, Toast, AdminAlert, EmptyState"
```

---

## Implementation Strategy

### MVP First (Phases 1, 2, and 3)
1. Complete Setup (`tokens.css` and `global.css` foundational layers).
2. Complete Foundational (`theme.ts` and passing `theme.test.ts`).
3. Complete User Story 1 (`ThemeToggle.astro`, header/login integration, dynamic isologos).
4. **STOP and VALIDATE**: Verify manual toggle in header and login page in browser.

### Incremental Delivery
1. Add User Story 2: Inline anti-FOUC script and multi-tab reactive sync (`storage` event).
2. Add User Story 3: Refactor existing components to semantic tokens cluster by cluster.
3. Add User Story 4: Enforce instant 0 ms timing, keyboard focus indicators, and screen reader announcements.
4. Execute Polish: `npm run check`, `npm run build`, and `npm test`.
