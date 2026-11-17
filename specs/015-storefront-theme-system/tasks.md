# Tasks: Sistema de Temas Claro y Oscuro para el Storefront

**Input**: Design documents from `specs/015-storefront-theme-system/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Automated unit tests using Vitest (`frontend/src/tests/storefront-theme.test.ts`) required per Constitution Principle II (Test-First & Evidence).  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.  

---

## Format: `- [ ] [ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Exact file paths included in every task

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish baseline test health and verify design token inventory.

- [X] T001 Verify existing frontend environment and test baseline via `npm test --prefix frontend`
- [X] T002 [P] Audit and verify available semantic tokens in `frontend/src/styles/tokens/_semantic-dark.css`, `frontend/src/styles/tokens/_semantic-light.css`, and `frontend/src/styles/tokens/_aliases.css` per `specs/015-storefront-theme-system/contracts/theme-tokens-map.md`

---

## Phase 2: Foundational (Core Theme Infrastructure & Test Suite Setup)

**Purpose**: Core theme test suite and verification of universal client controller.

⚠️ **CRITICAL**: Foundational tasks must complete before user story UI integration.

- [X] T003 Create storefront theme test suite in `frontend/src/tests/storefront-theme.test.ts` covering theme switching, persistence, DOM attributes, and multi-tab synchronization per `specs/015-storefront-theme-system/contracts/theme-api.md` (MUST fail initially for storefront assertions)
- [X] T004 [P] Verify client theme controller exports in `frontend/src/lib/theme.ts` to ensure full compatibility with storefront requirements per `specs/015-storefront-theme-system/contracts/theme-api.md`

**Checkpoint**: Foundational test harness ready. User story implementations can now begin.

---

## Phase 3: User Story 1 - Alternancia Dinámica de Tema en el Storefront (Priority: P1) 🎯 MVP

**Goal**: Permitir a los visitantes del Storefront alternar instantáneamente entre Dark Mode y Light Mode mediante un control conmutador accesible en la navegación principal y en el pie de página, sin recargar la página.

**Independent Test**: Hacer clic o presionar Enter en el conmutador de tema en la cabecera, menú móvil o pie de página, constatando que todos los elementos visuales conmutan inmediatamente (< 50 ms) al tema opuesto y los atributos accesibles (`aria-label`) se actualizan dinámicamente.

### Implementation for User Story 1

- [X] T005 [P] [US1] Create accessible theme toggle component in `frontend/src/components/public/ThemeToggle.astro` with declarative SVG Sun and Moon icons, minimum 44px touch target (`--min-touch-target`), and pure CSS visibility control per `specs/015-storefront-theme-system/contracts/theme-toggle-component.md`
- [X] T006 [P] [US1] Integrate `ThemeToggle.astro` into desktop navigation bar and mobile slide-out drawer in `frontend/src/components/public/Header.astro`
- [X] T007 [P] [US1] Integrate secondary `ThemeToggle.astro` into footer brand actions in `frontend/src/components/public/Footer.astro`
- [X] T008 [US1] Wire click and keyboard event listeners to invoke `toggleTheme()` from `frontend/src/lib/theme.ts` for all `.theme-toggle-btn` instances in `frontend/src/layouts/PublicLayout.astro`

**Checkpoint**: User Story 1 is functional and testable independently as the minimal viable increment (MVP).

---

## Phase 4: User Story 2 - Carga Anti-FOUC, Persistencia y Sincronización Multi-Pestaña (Priority: P1)

**Goal**: Retener la preferencia del usuario en `localStorage` (`zaven_theme`), aplicar el tema sin FOUC en `<head>` antes del renderizado del body, consultar `prefers-color-scheme` por defecto y sincronizar en tiempo real entre múltiples pestañas abiertas vía el evento `storage`.

**Independent Test**: Seleccionar Light Mode, recargar forzadamente la página (`Ctrl + F5`) y confirmar que carga directamente en claro desde el primer frame (0 ms FOUC); abrir dos pestañas (`/` y `/colecciones`) y verificar que cambiar el tema en una conmuta la otra en tiempo real (< 50 ms).

### Implementation for User Story 2

- [X] T009 [US2] Implement synchronous anti-FOUC inline script (`<script is:inline>`) in `<head>` of `frontend/src/layouts/PublicLayout.astro` to evaluate `localStorage` > `matchMedia` > `'dark'` fallback and set `data-theme` and `color-scheme` before DOM rendering
- [X] T010 [US2] Remove hardcoded `data-theme="dark"` attribute from `<html>` tag in `frontend/src/layouts/PublicLayout.astro` to allow dynamic runtime theme initialization
- [X] T011 [US2] Initialize cross-tab reactive theme synchronization by invoking `initThemeSync()` from `frontend/src/lib/theme.ts` within the client script of `frontend/src/layouts/PublicLayout.astro`
- [X] T012 [US2] Implement unit test cases in `frontend/src/tests/storefront-theme.test.ts` validating `SecurityError` tolerance in private browsing mode, storage key isolation (`zaven_theme`), and cross-tab `storage` event synchronization

**Checkpoint**: User Stories 1 AND 2 are fully functional and integrated with zero FOUC.

---

## Phase 5: User Story 3 - Coherencia Cromática e Identidad de Marca Corporativa en Catálogo (Priority: P2)

**Goal**: Refactorizar los componentes interactivos del catálogo público y páginas de colección/producto para consumir tokens semánticos dinámicos, adaptando el logotipo corporativo (isologo negativo/positivo) y respetando la paleta oficial (Asfalto, Marfil, Naranja Señal, Concreto).

**Independent Test**: Recorrer `/`, `/colecciones` y `/productos/[slug]` en ambos modos, certificando que tarjetas de producto, galería de drops, filtros y banners se presenten con excelente contraste y los isologos se adapten al modo activo.

### Implementation for User Story 3

- [X] T013 [P] [US3] Refactor brand wordmark and add dynamic dual isologo support (`isologo-negativo.svg` in dark mode, `isologo-positivo.svg` in light mode) in `frontend/src/components/public/Header.astro` and `frontend/src/components/public/Footer.astro`
- [X] T014 [P] [US3] Refactor surface, typography, and CTA button tokens in `frontend/src/components/public/Hero.astro` to consume `--color-canvas-base`, `--color-text-primary`, and `--color-action` per `specs/015-storefront-theme-system/contracts/theme-tokens-map.md`
- [X] T015 [P] [US3] Refactor card surfaces, badges, and pricing typography in `frontend/src/components/public/ProductCard.astro` and `frontend/src/components/public/UpcomingCollectionCard.astro` to consume `--color-surface-card`, `--color-border-subtle`, and `--color-text-primary`
- [X] T016 [P] [US3] Refactor exhibition gallery and anatomical pillar cards in `frontend/src/components/public/DropGallery.astro` and `frontend/src/components/public/AnatomyPillars.astro` to consume `--color-canvas-subtle` and `--color-surface-card`
- [X] T017 [P] [US3] Refactor filter pills, sort controls, and active state indicators in `frontend/src/components/public/CatalogFilter.astro` to consume `--color-surface-sunken`, `--color-field-border`, and `--color-text-primary`
- [X] T018 [US3] Refactor inline styles and hardcoded color primitives across catalog pages in `frontend/src/pages/index.astro`, `frontend/src/pages/colecciones/index.astro`, and `frontend/src/pages/productos/[slug].astro` to consume semantic design tokens

**Checkpoint**: Catalog pages, drop gallery, hero, and product cards display consistent corporate visual identity in both themes.

---

## Phase 6: User Story 4 - Cobertura Integral en Formularios, Modales y Páginas Informativas (Priority: P2)

**Goal**: Garantizar que todas las páginas informativas, modales y el formulario de captación de leads se adapten armónicamente al tema seleccionado, aplicando la jerarquía de elevación de 5 niveles y retroalimentación multimodal.

**Independent Test**: Abrir `/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`, `/confirmar`, `/404`, el modal de guía de tallas y el zoom de arte en Light Mode, certificando que campos de formulario, tablas y modales mantengan legibilidad óptima.

### Implementation for User Story 4

- [X] T019 [P] [US4] Refactor `LeadCaptureForm` in `frontend/src/components/public/LeadCaptureForm.astro` to apply `--color-surface-sunken` for inputs, `--color-field-border`, `--color-text-muted` for placeholders, `--color-text-secondary` for helper texts, and multimodal feedback for response alerts per `specs/015-storefront-theme-system/spec.md`
- [X] T020 [P] [US4] Refactor modal dialogs, measurement tables, and close buttons in `frontend/src/components/public/SizeChartModal.astro` and `frontend/src/components/public/ArtZoomModal.astro` to consume `--color-surface-overlay`, `--color-border-subtle`, and balanced backdrop shading
- [X] T021 [P] [US4] Refactor institutional editorial pages in `frontend/src/pages/nosotros.astro`, `frontend/src/pages/contacto.astro`, and `frontend/src/pages/preguntas-frecuentes.astro` to consume semantic canvas and typography tokens
- [X] T022 [P] [US4] Refactor legal, confirmation, and error views in `frontend/src/pages/politica-de-privacidad.astro`, `frontend/src/pages/terminos-y-condiciones.astro`, `frontend/src/pages/confirmar.astro`, and `frontend/src/pages/404.astro` to consume semantic design tokens

**Checkpoint**: All public forms, modals, and institutional views present full aesthetic coherence and WCAG AA contrast in both themes.

---

## Phase 7: User Story 5 - Accesibilidad Visual, Estado Deshabilitado y Conformidad WCAG 2.2 AA (Priority: P3)

**Goal**: Garantizar la accesibilidad visual universal, contorno de foco claro (`:focus-visible`), soporte formal del estado `disabled` en selectores de variantes y conmutación instantánea (0 ms) sin transiciones animadas agresivas.

**Independent Test**: Navegar con la tecla `Tab` por botones, campos y el conmutador de tema certificando el contorno de enfoque; verificar que variantes sin stock muestren estilo deshabilitado con `pointer-events: none` y exclusión de foco; comprobar conmutación inmediata (< 16 ms).

### Implementation for User Story 5

- [X] T023 [P] [US5] Refactor variant size and color chips in `frontend/src/components/public/VariantSelector.astro` to implement explicit disabled state with `--color-action-disabled`, `--color-text-muted`, `pointer-events: none`, and `tabindex="-1"` per `specs/015-storefront-theme-system/spec.md`
- [X] T024 [P] [US5] Audit and enforce high-contrast focus rings (`outline: 2px solid var(--color-focus); outline-offset: 2px;`) across all interactive elements in `frontend/src/components/public/Header.astro`, `frontend/src/components/public/Footer.astro`, and `frontend/src/components/public/ThemeToggle.astro`
- [X] T025 [US5] Add accessibility assertion tests in `frontend/src/tests/storefront-theme.test.ts` validating contrast compliance, touch target sizing (>= 44px), ARIA labels, and instantaneous conmutation (0 ms)

**Checkpoint**: Full WCAG 2.2 AA accessibility and disabled state compliance verified.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Automated test suite validation, static diagnostics check, and zero-regression audit.

- [X] T026 Execute automated test suite via `npm test --prefix frontend` and verify 100% test pass rate with zero regressions
- [X] T027 [P] Execute Astro type and template check via `npx astro check --root frontend` to ensure zero TypeScript/Astro diagnostics
- [X] T028 [P] Audit all public components and pages to confirm 0 hardcoded incompatible hex colors remain in `frontend/src/components/public/*.astro` and `frontend/src/pages/*.astro`
- [X] T029 Execute end-to-end validation scenarios documented in `specs/015-storefront-theme-system/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories.
- **User Story 1 (Phase 3 - MVP)**: Depends on Foundational completion.
- **User Story 2 (Phase 4)**: Depends on Foundational completion; integrates with `PublicLayout.astro`.
- **User Story 3 (Phase 5)**: Depends on US1/US2 theme toggle & layout initialization.
- **User Story 4 (Phase 6)**: Can proceed in parallel with US3 on separate component files.
- **User Story 5 (Phase 7)**: Depends on component refactor completion.
- **Polish (Phase 8)**: Depends on all user stories being implemented.

### Parallel Opportunities

- Tasks marked `[P]` operate on distinct files and can execute concurrently:
  - Phase 3: `T005` (ThemeToggle), `T006` (Header), and `T007` (Footer) in parallel.
  - Phase 5: `T013` (Isologos), `T014` (Hero), `T015` (ProductCard), `T016` (DropGallery/Anatomy), and `T017` (CatalogFilter) in parallel.
  - Phase 6: `T019` (LeadCaptureForm), `T020` (Modals), `T021` (Nosotros/Contacto), and `T022` (Legal/404) in parallel.
  - Phase 7: `T023` (VariantSelector) and `T024` (Focus rings) in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 & 2)

1. Execute Phase 1 (Setup) and Phase 2 (Foundational test harness).
2. Execute Phase 3 (User Story 1: `ThemeToggle.astro` + layout integration).
3. Execute Phase 4 (User Story 2: anti-FOUC script + multi-tab sync).
4. **STOP and VALIDATE**: Verify conmutation in browser and run `storefront-theme.test.ts`. This provides a fully functional MVP.

### Incremental Delivery

1. Setup + Foundational → Test harness ready.
2. User Stories 1 & 2 → Functional theme switching with persistence & zero FOUC (MVP).
3. User Story 3 → Corporate catalog, hero, cards, and filters styled with semantic tokens.
4. User Story 4 → Lead capture form, modals, and institutional pages themed.
5. User Story 5 → Accessible focus indicators, disabled variants, and WCAG AA verification.
6. Polish → 100% test pass rate, zero type errors, zero regressions on `/admin/*`.
