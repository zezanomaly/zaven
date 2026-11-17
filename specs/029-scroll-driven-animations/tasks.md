---
description: "Task list for Scroll-Driven Animations feature implementation"
---

# Tasks: Animaciones Vinculadas al Desplazamiento (CSS Scroll-Driven Animations)

**Input**: Design documents from `/specs/029-scroll-driven-animations/`  
**Prerequisites**: [plan.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/plan.md), [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/spec.md), [research.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/research.md), [data-model.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/data-model.md), [contracts/](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/contracts/), [quickstart.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/029-scroll-driven-animations/quickstart.md)

**Tests**: Obligatorias conforme al Principio II de la Constitución de ZAVEN (Test-First & Verificación Empírica mediante Vitest) y a los criterios `SC-006` y `SC-007` de `spec.md`.

**Organization**: Las tareas están agrupadas por historia de usuario para habilitar implementación, verificación y entrega incremental e independiente de cada incremento funcional.

## Format: `- [ ] [ID] [P?] [Story?] Description`

- **[P]**: Ejecutable en paralelo (archivos disjuntos, sin dependencias con tareas pendientes)
- **[Story]**: Identificador de historia de usuario (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Incluye rutas de archivo absolutas o relativas al root del workspace (`frontend/src/...`)

## Path Conventions

- **Frontend Astro**: `frontend/src/components/public/`, `frontend/src/scripts/cinematic-scroll/`, `frontend/src/styles/`
- **Tests Unitarios**: `frontend/src/tests/`
- **Tipos TypeScript**: `frontend/src/types/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de tokens semánticos, tipos TypeScript e infraestructura de estilos compartida.

- [X] T001 [P] Definir tokens de elevación, z-index (`--z-layer-1-social-proof: 10`), área táctil mínima (`--min-touch-target: 44px`) y curva institucional (`--ease-out-cinematic: cubic-bezier(0.22, 1, 0.36, 1)`) en `frontend/src/styles/tokens/_aliases.css`
- [X] T002 [P] Declarar contratos de tipos e interfaces de dominio (`ScrollTimelineContext`, `HorizontalScrollTrack`, `StaggeredRevealItem`, `MagneticCtaElement`, `AnchorLandingSyncState`) con validación de `currentProgress` acotado estrictamente entre `0.0` y `1.0` en `frontend/src/types/scroll-animations.ts`
- [X] T003 [P] Crear la hoja de estilos base modular para animaciones de desplazamiento con capas `@layer components` en `frontend/src/styles/components/scroll-animations.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal de detección técnica, respaldo rAF, gestión de foco y sincronización determinista que DEBE completarse antes de modificar componentes visuales.

**⚠️ CRITICAL**: El trabajo en las historias de usuario no debe comenzar hasta que esta fase esté finalizada y verificada.

- [X] T004 Implementar función de detección de capacidades `checkViewTimelineSupport(): boolean` (`window.CSS.supports('animation-timeline', 'view()')`) e inyección de clases `.has-css-view-timeline` / `.has-js-scroll-timeline` en `frontend/src/scripts/cinematic-scroll/engine-detector.ts`
- [X] T005 [P] Implementar rutina síncrona forzada a 0ms `syncDirectAnchorLanding()` para posicionar instantáneamente el scroll al aterrizar por deep-link o hash (`#drop-activo`, `#faq`) en `frontend/src/scripts/cinematic-scroll/anchor-sync.ts`
- [X] T006 [P] Extender el orquestador de respaldo desacoplado en `requestAnimationFrame` e `IntersectionObserver` con soporte para métricas de pista en navegadores legados en `frontend/src/scripts/cinematic-scroll/raf-fallback.ts`
- [X] T007 [P] Implementar gestor de estabilidad interactiva y anulación de transformaciones en foco (`:focus-within { transform: none !important; transition: none !important; }`) en `frontend/src/scripts/cinematic-scroll/focus-manager.ts`
- [X] T008 Configurar exportación unificada del ciclo de vida y orquestación de scroll en `frontend/src/scripts/cinematic-scroll/index.ts`
- [X] T009 Ejecutar suite de pruebas de no regresión preexistente para garantizar línea base limpia (`npm test --prefix frontend`) antes de alterar componentes

**Checkpoint**: Base foundational operativa. La implementación de las historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Desplazamiento Horizontal en Prueba Social mediante CSS View Timeline (Priority: P1) 🎯 MVP

**Goal**: Convertir la sección de Prueba Social en una pista sticky con traslación horizontal gobernada por CSS `view-timeline` en escritorio, con degradación automática a carrusel táctil accesible con scroll-snap en móvil (`< 768px`) sin scroll-jacking.

**Independent Test**: Cargar la página y hacer scroll vertical a través de `#social-proof-showcase`:
- En Chromium 115+, el marco se ancla en `top: 0` (`z-index: 10`) y las tarjetas se trasladan sobre el eje X proporcionalmente con `translate3d(calc(-100% + 100vw), 0, 0)`.
- En viewport móvil `< 768px`, el anclaje sticky se desactiva (`position: relative; height: auto`) y las tarjetas permiten deslizamiento táctil horizontal con `scroll-snap-type: x mandatory`.
- Ante `prefers-reduced-motion: reduce`, la traslación se anula (`transform: none`, `opacity: 1`).

### Tests for User Story 1 ⚠️
> **NOTE: Escribir estas pruebas primero y verificar que FALLAN antes de implementar el componente.**

- [X] T010 [P] [US1] Crear pruebas unitarias para traslación horizontal de Prueba Social, cálculo de `--scroll-distance`, fórmula `calc(-100% + 100vw)`, y jerarquía de capas `z-index: 10` en `frontend/src/tests/social-proof-scroll.test.ts`
- [X] T011 [P] [US1] Crear pruebas unitarias para viewport móvil (< 768px) verificando anulación de sticky, activación de `scroll-snap-type: x mandatory`, y ausencia de bloqueos de scroll vertical en `frontend/src/tests/mobile-scroll-snap.test.ts`

### Implementation for User Story 1

- [X] T012 [P] [US1] Escribir reglas CSS para `.social-proof-track` (`height: calc(100vh + var(--scroll-distance))`), `.social-proof-sticky-frame` (`position: sticky; top: 0; z-index: 10; contain: paint;`), tira deslizable `.social-proof-stage` (`animation: social-proof-horizontal linear both; animation-timeline: --social-proof-timeline; animation-range: contain 0% contain 100%;`) y media queries móviles en `frontend/src/styles/components/scroll-animations.css`
- [X] T013 [US1] Refactorizar marcado semántico de `frontend/src/components/public/SocialProofSection.astro` incorporando `data-scroll-track="horizontal"`, `.social-proof-sticky-frame` con `z-index: 10`, contenedor deslizable `#social-proof-stage`, y atributos accesibles `aria-labelledby="proof-heading"`
- [X] T014 [US1] Conectar el cálculo dinámico de `travelDistancePx` y `--scroll-distance` en el orquestador `frontend/src/scripts/cinematic-scroll/raf-fallback.ts` para navegadores que carecen de soporte nativo de view-timeline
- [X] T015 [US1] Ejecutar y validar en verde las pruebas unitarias de User Story 1 (`npm test --prefix frontend -t social-proof` y `-t mobile-scroll-snap`)

**Checkpoint**: User Story 1 es completamente funcional y verificable como MVP autónomo.

---

## Phase 4: User Story 2 - Revelado Escalonado y Foco Óptico en Acordeones de FAQ (Priority: P2)

**Goal**: Implementar la coreografía de revelado en cascada (`animation-range: entry 10% entry 40%`) en los 8 acordeones de preguntas frecuentes preservando el 100% de la semántica y accesibilidad nativa de `<details>/<summary>`.

**Independent Test**: Desplazarse por `#faq-showcase`:
- Cada acordeón `<details class="faq-item">` se revela con transición suave de opacidad (`0` a `1`) y micro-elevación (`translateY(16px)` a `0`) sin repintados de diseño.
- Pulsar `Enter` o `Espacio` en `<summary>` expande el acordeón y rota el chevron 180° fluidamente.
- El foco accesible por teclado muestra un anillo perimetral visible sin recortes de desbordamiento.

### Tests for User Story 2 ⚠️
> **NOTE: Escribir estas pruebas primero y verificar que FALLAN antes de la implementación.**

- [X] T016 [P] [US2] Crear pruebas unitarias para rangos de animación en FAQ (`entry 10% entry 40%`), propiedades animadas estrictas (`opacity`, `transform`), preservación semántica de `<details>/<summary>` y navegación por teclado en `frontend/src/tests/faq-staggered-reveal.test.ts`

### Implementation for User Story 2

- [X] T017 [P] [US2] Declarar keyframes `@keyframes faq-reveal` (`opacity: 0 -> 1`, `translate3d(0, 16px, 0) -> translate3d(0, 0, 0)`) y asignación `animation-timeline: --faq-item-timeline; animation-range: entry 10% entry 40%;` en `frontend/src/styles/components/scroll-animations.css`
- [X] T018 [US2] Actualizar el marcado de `frontend/src/components/public/FaqSection.astro` asignando `data-reveal-item="faq"`, área táctil mínima de 44px (`--min-touch-target`) en los resúmenes y chevrons, y preservando la rotación de chevron sin recortes
- [X] T019 [US2] Conectar el observador de umbral de entrada en `frontend/src/scripts/cinematic-scroll/raf-fallback.ts` para activar la clase `.is-revealed` en clientes sin CSS scroll timelines
- [X] T020 [US2] Ejecutar y validar en verde las pruebas unitarias de User Story 2 (`npm test --prefix frontend -t faq-staggered-reveal`)

**Checkpoint**: User Stories 1 y 2 son operativas e independientes.

---

## Phase 5: User Story 3 - Focalización Magnética y Resonancia Visual en Bloque CTA Principal (Priority: P2)

**Goal**: Aplicar interpolación de escala progresiva (`scale(0.96)` a `scale(1.0)`) y opacidad (`0.8` a `1.0`) en la tarjeta `.final-cta-card`, acompañada de un micro-impulso vertical de flecha (`translateY(3px)`) en el rango `cover 35% cover 65%`.

**Independent Test**: Desplazarse hacia el bloque superior de `FinalCtaSection.astro`:
- La tarjeta escala de `0.96` a `1.0` al cruzar el centro del viewport sin desbordamientos horizontales.
- El icono del botón `#final-primary-cta` realiza su micro-desplazamiento vertical invitando al click hacia `#drop-activo`.

### Tests for User Story 3 ⚠️
> **NOTE: Escribir estas pruebas primero y verificar que FALLAN antes de la implementación.**

- [X] T021 [P] [US3] Crear pruebas unitarias para escala magnética (0.96 a 1.0 en `cover 25% cover 55%`), micro-impulso de flecha (`translateY(3px)` en `cover 35% cover 65%`) y evento de click hacia `#drop-activo` en `frontend/src/tests/cta-magnetic-scale.test.ts`

### Implementation for User Story 3

- [X] T022 [P] [US3] Declarar keyframes `@keyframes cta-card-focus` y `@keyframes cta-arrow-bounce` vinculados a view-timeline con sus respectivos `animation-range` en `frontend/src/styles/components/scroll-animations.css`
- [X] T023 [US3] Actualizar el bloque superior de `frontend/src/components/public/FinalCtaSection.astro` con atributos `data-magnetic-card="true"`, identificador `#final-primary-cta` y estructura de icono vectorial aislado
- [X] T024 [US3] Extender el interpolador de progreso cinemático para la escala del CTA en `frontend/src/scripts/cinematic-scroll/raf-fallback.ts`
- [X] T025 [US3] Ejecutar y validar en verde las pruebas unitarias de User Story 3 (`npm test --prefix frontend -t cta-magnetic-scale`)

**Checkpoint**: User Stories 1, 2 y 3 operan armónicamente sin interferencias.

---

## Phase 6: User Story 4 - Elevación Atmosférica y Estabilidad Interactiva en CTA Final / Lead Capture (Priority: P2)

**Goal**: Suave elevación en horizonte para el formulario VIP con dimensionamiento dinámico (`dvh`/`svh`), desconexión de movimiento inmediata al recibir foco (`:focus-within { transform: none !important; }`), y blindaje absoluto del campo honeypot anti-spam (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`).

**Independent Test**: Desplazarse al bloque inferior del CTA:
- El formulario se revela de forma suave y se asienta firmemente en el viewport.
- Al hacer clic en el input de correo, cualquier movimiento se neutraliza de inmediato (`transform: none`).
- En dispositivos móviles, el despliegue del teclado virtual no sacude el contenedor ni provoca saltos visuales.
- El campo señuelo honeypot permanece intacto en el DOM, invisible para usuarios legítimos y accesible para atrapar bots.

### Tests for User Story 4 ⚠️
> **NOTE: Escribir estas pruebas primero y verificar que FALLAN antes de la implementación.**

- [X] T026 [P] [US4] Crear pruebas unitarias para puesta a tierra de interacción en `:focus-within` (`transform: none !important; transition: none !important;`), unidades dinámicas `dvh`/`svh`, e inviolabilidad del campo señuelo honeypot en `frontend/src/tests/lead-capture-grounding.test.ts`

### Implementation for User Story 4

- [X] T027 [P] [US4] Declarar estilos de revelado en horizonte suave, dimensionamiento mediante unidades de altura dinámicas `min-height: 100dvh`, y desconexión estricta `:focus-within { transform: none !important; transition: none !important; }` en `frontend/src/styles/components/scroll-animations.css`
- [X] T028 [US4] Blindar la integridad del formulario de captación en `frontend/src/components/public/LeadCaptureForm.astro` asegurando que los estilos cinemáticos no alteren ni revelen el campo honeypot `<input name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" ...>` ni interfieran con el envío asíncrono
- [X] T029 [US4] Actualizar el bloque inferior de `frontend/src/components/public/FinalCtaSection.astro` con atributos de contención `data-grounding-container="true"` e integración de variables de altura de viewport dinámica
- [X] T030 [US4] Ejecutar y validar en verde las pruebas unitarias de User Story 4 (`npm test --prefix frontend -t lead-capture-grounding`)

**Checkpoint**: Todas las historias de usuario (US1 a US4) están implementadas y testeadas individualmente.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Accesibilidad universal, sincronización determinista de anclas, integración global y validación estricta de calidad y rendimiento sin regresiones.

- [X] T031 [P] Crear suite de pruebas de accesibilidad para validar neutralización absoluta ante `prefers-reduced-motion: reduce` (`transform: none`, `opacity: 1`), target táctil `>= 44px` y margen de anillo de foco visible en `frontend/src/tests/scroll-motion-accessibility.test.ts`
- [X] T032 [P] Crear suite de pruebas de aterrizaje por anclas para verificar sincronización atómica 0ms al navegar directamente a `#drop-activo` o `#faq` en `frontend/src/tests/anchor-sync.test.ts`
- [X] T033 Implementar reglas globales de accesibilidad `@media (prefers-reduced-motion: reduce)` y anillos de foco sin recortes (`outline: 2px solid var(--color-focus)`) en `frontend/src/styles/components/scroll-animations.css`
- [X] T034 Integrar `scroll-animations.css` y las rutinas de inicialización de `cinematic-scroll` en `frontend/src/pages/index.astro`
- [X] T035 Ejecutar suite completa de pruebas unitarias y de integración (`npm test --prefix frontend`) certificando una tasa de aprobación del 100% y cero regresiones conforme a SC-007
- [X] T036 Ejecutar verificación estricta de compilación y tipos (`npm run check --prefix frontend`), build de producción (`npm run build --prefix frontend`), y auditoría de presupuesto de dependencias (`npm ls --prefix frontend --prod --depth=0`) certificando 0 kB agregados a `package.json`

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup (T001-T003)
      ↓
Phase 2: Foundational (T004-T009) [BLOCKING]
      ↓
┌─────────────────┬─────────────────┬─────────────────┬─────────────────┐
│ Phase 3: US1    │ Phase 4: US2    │ Phase 5: US3    │ Phase 6: US4    │
│ (T010-T015) P1  │ (T016-T020) P2  │ (T021-T025) P2  │ (T026-T030) P2  │
│ [MVP Core]      │ [FAQ Reveal]    │ [Magnetic CTA]  │ [Lead Ground]   │
└─────────────────┴─────────────────┴─────────────────┴─────────────────┘
      ↓
Phase 7: Polish & Cross-Cutting (T031-T036)
```

### User Story Dependencies

- **User Story 1 (P1)**: Puede iniciar inmediatamente tras la finalización de la Fase 2 (Foundational). No depende de otras historias.
- **User Story 2 (P2)**: Puede desarrollarse en paralelo con US1 o secuencialmente tras US1. Opera sobre `FaqSection.astro`.
- **User Story 3 (P2)**: Opera sobre el bloque superior de `FinalCtaSection.astro`. Independiente de US1 y US2.
- **User Story 4 (P2)**: Opera sobre `LeadCaptureForm.astro` y el bloque inferior de `FinalCtaSection.astro`. Comparte la tarjeta contenedora con US3 pero sus selectores y lógica de foco están desacoplados.

### Within Each User Story (TDD Enforcement)

1. Escribir pruebas unitarias (`[P] [USx]`) correspondientes a la historia.
2. Ejecutar las pruebas y verificar que FALLAN por ausencia de implementación (Fase Roja).
3. Implementar las reglas CSS y marcado de componentes Astro.
4. Conectar los moduladores y respaldos TypeScript.
5. Ejecutar y verificar que las pruebas PASAN al 100% (Fase Verde).

### Parallel Opportunities

- **Fase 1**: `T001`, `T002` y `T003` en paralelo (archivos distintos).
- **Fase 2**: `T005`, `T006` y `T007` en paralelo (módulos TypeScript independientes).
- **Fases 3 a 6**: Una vez completada la Fase 2, todas las pruebas iniciales (`T010`, `T011`, `T016`, `T021`, `T026`) pueden escribirse en paralelo.
- **Fase 7**: `T031` y `T032` pueden crearse en paralelo.

---

## Parallel Example: User Story 1 (MVP)

```bash
# Lanzar en paralelo la creación de tests para User Story 1:
Task T010: "frontend/src/tests/social-proof-scroll.test.ts"
Task T011: "frontend/src/tests/mobile-scroll-snap.test.ts"

# Proceder con la implementación de estilos y marcado:
Task T012: "frontend/src/styles/components/scroll-animations.css"
Task T013: "frontend/src/components/public/SocialProofSection.astro"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar **Fase 1: Setup** (tokens, tipos e infraestructura CSS).
2. Completar **Fase 2: Foundational** (detección de view-timeline, rAF fallback y baseline de tests).
3. Completar **Fase 3: User Story 1** (desplazamiento horizontal en Prueba Social y scroll-snap móvil).
4. **VALIDAR MVP**: Ejecutar `npm test --prefix frontend -t social-proof` y verificar en navegador de escritorio y emulador móvil.
5. Realizar commit del incremento funcional MVP.

### Incremental Delivery

1. Setup + Foundational → Cimientos técnicos y compuerta de estabilidad listos.
2. Añadir User Story 1 (P1) → Desplazamiento horizontal de Prueba Social (¡MVP entregado!).
3. Añadir User Story 2 (P2) → Revelado escalonado en FAQ sin afectar acordeones.
4. Añadir User Story 3 (P2) → Escala magnética y micro-impulso de CTA hacia drop activo.
5. Añadir User Story 4 (P2) → Estabilidad interactiva y blindaje anti-spam en captura VIP.
6. Fase 7: Polish → Neutralización `prefers-reduced-motion`, sincronización de anclas a 0ms, compilación estricta y 0 kB de dependencias añadidas.
