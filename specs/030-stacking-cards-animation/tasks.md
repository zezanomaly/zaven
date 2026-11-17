# Tasks: Stacking Cards Scroll Animation en Secciones de Conversión

**Input**: Design documents from `/specs/030-stacking-cards-animation/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `research.md`, `quickstart.md`)  
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/  
**Tests**: Se incluyen pruebas TDD obligatorias en Vitest conforme al Principio II de la Constitución de ZAVEN.  
**Organization**: Las tareas están agrupadas por historia de usuario para permitir implementación y verificación modular e independiente.

---

## Phase 1: Setup (Shared Infrastructure & Types)

**Purpose**: Inicialización de tipos TypeScript y tokens globales para Stacking Cards

- [X] T001 Definir interfaces de dominio (`StackingSectionContext`, `StackingCardConfig`, `FaqThematicStackCard`, `InteractionGroundingState`) en `frontend/src/types/scroll-animations.ts`
- [X] T002 [P] Declarar variables CSS y tokens de apilamiento (`--stack-offset-step: 24px`, `--stack-offset-step-mobile: 14px`, `--stack-travel-distance: 40vh`, `--stack-scale-subjacent: 0.95`, `--stack-scale-floor: 0.90`, `--z-stack-base: 10`) en `frontend/src/styles/tokens/_aliases.css`

---

## Phase 2: Foundational (Core CSS & Motion Infrastructure)

**Purpose**: Infraestructura CSS y scripts de soporte que bloquean la implementación de las historias

**⚠️ CRITICAL**: Ninguna historia de usuario puede implementarse hasta completar esta fase base

- [X] T003 [P] Implementar reglas maestras de contenedor `.stacking-track` y tarjeta `.stacking-card` con `position: sticky` y puesta a tierra en `frontend/src/styles/components/scroll-animations.css`
- [X] T004 [P] Extender utilidades de detección de soporte CSS `view-timeline` y despachador de respaldo rAF en `frontend/src/scripts/cinematic-scroll/engine-detector.ts` y `frontend/src/scripts/cinematic-scroll/raf-fallback.ts`
- [X] T005 [P] Implementar rutina de sincronización determinista forzada a 0ms (`html.is-instant-scroll-sync`) para aterrizaje en anclas en `frontend/src/scripts/cinematic-scroll/anchor-sync.ts`

**Checkpoint**: Infraestructura base lista; la implementación de historias de usuario puede comenzar

---

## Phase 3: User Story 1 - Experiencia de Apilamiento en Prueba Social (Priority: P1) 🎯 MVP

**Goal**: Implementar el efecto Stacking Cards con 4 tarjetas escalonadas en Prueba Social (1 de métricas + 3 testimonios) con escala decreciente (`0.95` a `0.90`), separación superior de ~24px y liberación fluida del scroll.

**Independent Test**: Navegar a `#social-proof-showcase`, hacer scroll vertical continuo y verificar que las 4 tarjetas se apilan progresivamente con desfase visible, escala decreciente y desapilamiento simétrico en scroll inverso.

### Tests for User Story 1 (TDD) ⚠️

- [X] T006 [P] [US1] Crear suite de pruebas unitarias para apilamiento de Prueba Social en `frontend/src/tests/social-proof-scroll.test.ts` (validando 4 tarjetas, anclaje sticky, escala 0.95/0.90 y desapilamiento inverso)

### Implementation for User Story 1

- [X] T007 [US1] Refactorizar estructura HTML de `frontend/src/components/public/SocialProofSection.astro` para adoptar `.stacking-track` con 4 tarjetas apilables (`data-stack-card="true"`, `data-stack-index="0..3"`)
- [X] T008 [US1] Implementar estilos CSS de apilamiento, `view-timeline-name: --social-proof-stack-timeline`, atenuación lumínica del 10% y sombra de 16px en `frontend/src/styles/components/scroll-animations.css`
- [X] T009 [US1] Ejecutar y validar que la suite de pruebas unitarias en `frontend/src/tests/social-proof-scroll.test.ts` pasa al 100%

**Checkpoint**: User Story 1 completamente funcional y testable de forma independiente (MVP de Stacking Cards)

---

## Phase 4: User Story 2 - Exploración por Capas en FAQ (Priority: P1)

**Goal**: Organizar las 8 preguntas frecuentes en 4 tarjetas temáticas apilables (2 preguntas c/u), preservando la interactividad del acordeón `<details>/<summary>` y ajuste elástico con scroll interno (`overflow-y: auto`) para respuestas largas.

**Independent Test**: Desplazarse por `#faq-showcase`, comprobar el apilamiento escalonado de las 4 tarjetas temáticas, abrir acordeones sin alteración de la pila y verificar el scroll interno accesible ante respuestas extensas.

### Tests for User Story 2 (TDD) ⚠️

- [X] T010 [P] [US2] Crear suite de pruebas unitarias para tarjetas temáticas apilables de FAQ y accesibilidad de acordeones en `frontend/src/tests/faq-staggered-reveal.test.ts`

### Implementation for User Story 2

- [X] T011 [US2] Refactorizar `frontend/src/components/public/FaqSection.astro` para consolidar las 8 preguntas en 4 tarjetas temáticas apilables (`data-stack-card="true"`, `data-stack-index="0..3"`)
- [X] T012 [US2] Implementar estilos CSS de anclaje sticky en cascada, ajuste elástico de altura y contenedor con `overflow-y: auto` en `frontend/src/styles/components/scroll-animations.css`
- [X] T013 [US2] Ejecutar y validar que la suite de pruebas unitarias en `frontend/src/tests/faq-staggered-reveal.test.ts` pasa al 100%

**Checkpoint**: User Stories 1 y 2 operan de forma independiente y armónica

---

## Phase 5: User Story 3 - Transición y Superposición Secuencial en CTA y CTA Final (Priority: P2)

**Goal**: Implementar la secuencia apilada continua de 2 tarjetas al cierre de la página (Tarjeta CTA Primario hacia `#drop-activo` superpuesta por Tarjeta CTA Final con formulario VIP) con supresión de puntero en scroll rápido.

**Independent Test**: Desplazarse a `#final-cta-showcase`, verificar el anclaje de la tarjeta CTA primario y la superposición de la tarjeta de captación VIP con botón primario e input de correo estables.

### Tests for User Story 3 (TDD) ⚠️

- [X] T014 [P] [US3] Crear suite de pruebas unitarias para secuencia apilada de 2 tarjetas en CTA y CTA Final en `frontend/src/tests/cta-magnetic-scale.test.ts`

### Implementation for User Story 3

- [X] T015 [US3] Refactorizar `frontend/src/components/public/FinalCtaSection.astro` para dividir el contenedor en 2 tarjetas apilables secuenciales (`cta-primary-card` con index 0 y `cta-lead-card` con index 1)
- [X] T016 [US3] Implementar reglas CSS de superposición continua, desfase de solapamiento y supresión transitoria de `pointer-events: none` en scroll rápido en `frontend/src/styles/components/scroll-animations.css`
- [X] T017 [US3] Ejecutar y validar que la suite de pruebas unitarias en `frontend/src/tests/cta-magnetic-scale.test.ts` pasa al 100%

**Checkpoint**: Las tres secciones de conversión incorporan el efecto Stacking Cards con continuidad narrativa

---

## Phase 6: User Story 4 - Resiliencia Móvil, Desconexión Accesible y Estabilidad en Foco (Priority: P2)

**Goal**: Blindar la accesibilidad universal bajo `prefers-reduced-motion: reduce` (flujo vertical estático tradicional), adaptación móvil (< 768px con desfase de ~14px), unidades `dvh`/`svh`, puesta a tierra en `:focus-within` e inviolabilidad del honeypot.

**Independent Test**: Emular viewport móvil (< 768px), activar `prefers-reduced-motion: reduce`, hacer foco en inputs del formulario de captación y comprobar la congelación de movimiento, ausencia de *scroll-jacking* y contraste ≥ 4.5:1.

### Tests for User Story 4 (TDD) ⚠️

- [X] T018 [P] [US4] Crear pruebas unitarias de adaptación móvil (< 768px), desfases compactos y unidades `dvh`/`svh` en `frontend/src/tests/mobile-scroll-snap.test.ts`
- [X] T019 [P] [US4] Crear pruebas unitarias de modo estático bajo `prefers-reduced-motion: reduce`, objetivos táctiles ≥ 44px y anillo de foco visible en `frontend/src/tests/scroll-motion-accessibility.test.ts`
- [X] T020 [P] [US4] Crear pruebas unitarias para congelación en `:focus-within` y preservación de atributos honeypot (`website`, `aria-hidden="true"`, `tabindex="-1"`) en `frontend/src/tests/lead-capture-grounding.test.ts`

### Implementation for User Story 4

- [X] T021 [US4] Implementar reglas de media query `< 768px` con desfases compactos (`--stack-offset-step-mobile: 14px`) y unidades `min-height: 100dvh` / `100svh` en `frontend/src/styles/components/scroll-animations.css`
- [X] T022 [US4] Implementar neutralización estática completa (`position: relative; top: auto; transform: none; opacity: 1;`) bajo `@media (prefers-reduced-motion: reduce)` en `frontend/src/styles/components/scroll-animations.css`
- [X] T023 [US4] Blindar los atributos invariantes del campo señuelo honeypot y guardas perimetrales de foco accesible en `frontend/src/components/public/LeadCaptureForm.astro`
- [X] T024 [US4] Ejecutar y validar que todas las pruebas de resiliencia y accesibilidad en `frontend/src/tests/` pasan al 100%

**Checkpoint**: Experiencia 100% resiliente, inclusiva y conforme a WCAG 2.1 AA en escritorio y móviles

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral de calidad, rendimiento 60 FPS, compuertas de compilación y no regresión

- [X] T025 [P] Ejecutar comprobación estática de tipos `npx astro check` en `frontend/` y certificar 0 errores y 0 advertencias
- [X] T026 [P] Ejecutar compilación de producción `npm run build` en `frontend/` y verificar 0 kB de dependencias externas añadidas en `dist/`
- [X] T027 [P] Ejecutar la suite completa de pruebas del storefront con `npm test --prefix frontend` y certificar 100% de tests aprobados sin regresiones
- [X] T028 Ejecutar los 5 escenarios de validación manual en navegador detallados en `specs/030-stacking-cards-animation/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
graph TD
  Phase1["Phase 1: Setup (Types & Tokens)"] --> Phase2["Phase 2: Foundational (Core CSS & Motion)"]
  Phase2 --> Phase3["Phase 3: User Story 1 (Social Proof Stacking - MVP)"]
  Phase2 --> Phase4["Phase 4: User Story 2 (FAQ Thematic Stacking)"]
  Phase2 --> Phase5["Phase 5: User Story 3 (CTA & CTA Final Sequence)"]
  Phase2 --> Phase6["Phase 6: User Story 4 (Mobile Resilience & A11y)"]
  Phase3 --> Phase7["Phase 7: Polish & Final Quality Gates"]
  Phase4 --> Phase7
  Phase5 --> Phase7
  Phase6 --> Phase7
```

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Inicia inmediatamente tras completar Phase 2. Establece el patrón de 4 tarjetas apiladas.
- **User Story 2 (P1)**: Inicia tras Phase 2; reutiliza las clases base `.stacking-track` y `.stacking-card` para tarjetas temáticas con acordeones.
- **User Story 3 (P2)**: Inicia tras Phase 2; aplica el apilamiento secuencial de 2 tarjetas en el cierre de página.
- **User Story 4 (P2)**: Extiende los estilos de Phase 2 con media queries móviles, soporte de teclado virtual y neutralización accesible.

---

## Parallel Execution Opportunities

### Oportunidades en Setup y Foundational
- `T002` (Tokens CSS) puede ejecutarse en paralelo con `T001` (Interfaces TypeScript).
- `T003`, `T004` y `T005` operan sobre archivos independientes (`scroll-animations.css`, `engine-detector.ts`/`raf-fallback.ts`, `anchor-sync.ts`) y pueden implementarse simultáneamente.

### Oportunidades en User Stories (TDD)
- Los tests `T006` (US1), `T010` (US2), `T014` (US3) y `T018`-`T020` (US4) pueden crearse en paralelo antes de tocar componentes Astro.
- Una vez lista la Phase 2, las historias de usuario pueden repartirse en paralelo entre desarrolladores sin conflictos de archivo.

---

## Implementation Strategy & MVP Scope

1. **MVP (User Story 1 - Prueba Social)**:
   - Completar Phase 1 (Setup) + Phase 2 (Foundational).
   - Implementar y validar User Story 1 (`SocialProofSection.astro`).
   - Demostrar el efecto Stacking Cards con 4 tarjetas en desktop y móvil con 60 FPS estables.
2. **Incremento 2 (User Story 2 - FAQ)**:
   - Agregar tarjetas temáticas en `FaqSection.astro` con acordeones y scroll interno.
3. **Incremento 3 (User Story 3 - Conversión)**:
   - Estructurar la secuencia de 2 tarjetas en `FinalCtaSection.astro`.
4. **Incremento 4 (User Story 4 - Resiliencia y Accesibilidad)**:
   - Verificar `prefers-reduced-motion`, `100dvh`/`100svh`, `:focus-within` y honeypot.
5. **Cierre (Phase 7 - Calidad Integral)**:
   - Correr suite completa de pruebas, `astro check`, `npm run build` y validación de `quickstart.md`.
