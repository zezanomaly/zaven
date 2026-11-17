# Tasks: Experiencia de Scroll Inmersiva y Header Flotante (Storefront ZAVEN INICIO)

**Input**: Design documents from `specs/026-immersive-scroll-header/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Se incluyen pruebas unitarias y de integración en Vitest conforme al Principio II de la Constitución de ZAVEN.  
**Organization**: Tareas agrupadas estrictamente por historia de usuario para garantizar implementación independiente y entregas incrementales.

## Format: `[ID] [P?] [Story] Description with exact file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias bloqueantes)
- **[Story]**: Identificador de la historia de usuario correspondiente ([US1] a [US6])
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Definición de contratos tipados TypeScript y entorno de pruebas unitarias

- [X] T001 [P] Crear tipos y contratos de configuración de scroll en `frontend/src/types/scroll-header.ts`
- [X] T002 [P] Configurar arnés de pruebas unitarias y stubs DOM de IntersectionObserver/RAF en `frontend/src/tests/scroll-header-setup.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura cinemática base que DEBE completarse antes de orquestar los componentes visuales

- [X] T003 [P] Implementar despachador de eventos de scroll centralizado gobernado por RAF y listeners pasivos `{ passive: true }` en `frontend/src/scripts/scroll-dispatcher.ts`
- [X] T004 [P] Implementar gestor de ciclo de vida de aceleración GPU (`will-change: transform, opacity` dinámico con remoción en `transitionend`) en `frontend/src/scripts/layer-manager.ts`
- [X] T005 Actualizar `frontend/src/layouts/PublicLayout.astro` para propagar `currentPath` al Header y garantizar la semántica y visibilidad inmediata del enlace de salto accesible (`.skip-to-content` hacia `#main-content` en `:focus`)

**Checkpoint**: Infraestructura base lista. Las historias de usuario pueden proceder de manera secuencial o en paralelo.

---

## Phase 3: User Story 1 - Header Flotante Transparente y Transición Scrolled (Priority: P1) 🎯 MVP Core

**Goal**: El Header nace transparente en `scrollY = 0` sobre el Hero y transiciona suavemente a los 50px de scroll hacia un estado semitransparente al 85% (`color-mix`) con sombra, borde sutil y `text-shadow` de contraste, con fallback opaco.

**Independent Test**: Cargar `http://localhost:4321/`: verificar encabezado transparente en `scrollY = 0`. Al hacer scroll > 50px, constatar fondo semitransparente al 85%, borde y sombra. Al retornar a `scrollY <= 50px`, verificar restauración inmediata de transparencia sin flicker.

### Tests for User Story 1

- [X] T006 [P] [US1] Escribir pruebas unitarias para conmutación de estado de Header (umbral 50px, reversión y degradación fallback) en `frontend/src/tests/header-floating.test.ts`

### Implementation for User Story 1

- [X] T007 [P] [US1] Añadir reglas CSS de Header flotante en `frontend/src/components/public/Header.astro` con fondo transparente en reposo, transición de 250ms `ease`, estado scrolled con `color-mix(in srgb, var(--color-canvas-base) 85%, transparent)`, sombra `0 1px 3px rgba(0,0,0,0.15)`, borde `1px solid var(--color-border-subtle)`, `text-shadow: 0 1px 2px rgba(0,0,0,0.3)` y fallback `@supports`
- [X] T008 [US1] Implementar script cliente en `frontend/src/components/public/Header.astro` para gestionar la detección de scroll con RAF, inicialización ante recarga con scroll preexistente (`scrollY > 50px`) y fondo opaco cuando el menú móvil está abierto
- [X] T009 [US1] Integrar atributos semánticos de accesibilidad `role="banner"` en el encabezado y `role="navigation"` con `aria-labelledby` en la barra de navegación en `frontend/src/components/public/Header.astro`

**Checkpoint**: User Story 1 completada y funcional como MVP independiente de navegación flotante.

---

## Phase 4: User Story 2 - Entrada Escalonada y Parallax en Hero Above the Fold (Priority: P1)

**Goal**: Coreografía de entrada inicial escalonada (100ms / 600ms cúbico) en 5 elementos del Hero y efecto parallax del 15% en la imagen de la prenda en pantallas de escritorio (`>= 1024px`).

**Independent Test**: Recargar la página en escritorio y constatar la entrada secuencial automática sin scroll. Al desplazar la rueda del ratón, verificar que la prenda se traslada a `translateY(-scrollY * 0.15)`.

### Tests for User Story 2

- [X] T010 [P] [US2] Escribir pruebas unitarias para la secuencia de retardos del Hero (desfase 100ms, duración 600ms) y cálculo de desplazamiento parallax en `frontend/src/tests/hero-cinematics.test.ts`

### Implementation for User Story 2

- [X] T011 [P] [US2] Definir clases de entrada escalonada en `frontend/src/components/public/Hero.astro` con retraso de 100ms por elemento (badge, título, lead, botón CTA y tira de prueba social) mediante `opacity` (0 a 1) y `translateY(20px a 0)` en 600ms con `cubic-bezier(0.22, 1, 0.36, 1)`
- [X] T012 [US2] Implementar efecto parallax suave al 15% (`translateY(-scrollY * 0.15)`) en la imagen de la prenda (`.image-frame`) acotado a pantallas de escritorio (`>= 1024px`) en `frontend/src/components/public/Hero.astro`
- [X] T013 [US2] Conectar el botón de llamado a la acción primario "Explorar colección" con scroll suave hacia `#drop-activo` y registrar evento de telemetría `cta_click` en `frontend/src/components/public/Hero.astro`

**Checkpoint**: User Stories 1 y 2 integradas; bienvenida visual inmersiva completa above the fold.

---

## Phase 5: User Story 6 - Accesibilidad Universal, Respeto a Movimiento Reducido y Desempeño a 60 FPS (Priority: P1)

**Goal**: Neutralización en 0ms bajo `prefers-reduced-motion: reduce`, desconexión de parallax en pantallas táctiles/móviles, contrastes WCAG AA y presupuesto de 60 FPS.

**Independent Test**: Activar emulación de movimiento reducido en DevTools: verificar que todo el contenido aparece en 0ms sin movimiento. En emulación táctil/móvil, verificar que el parallax se desactiva por completo.

### Tests for User Story 6

- [X] T014 [P] [US6] Escribir pruebas unitarias de neutralización ante `prefers-reduced-motion: reduce`, desactivación en punteros gruesos y validación de ratios de contraste WCAG AA en `frontend/src/tests/motion-accessibility.test.ts`

### Implementation for User Story 6

- [X] T015 [P] [US6] Implementar directivas globales y por componente `@media (prefers-reduced-motion: reduce)` en `frontend/src/styles/global.css` y componentes del Storefront para forzar transiciones de 0ms y `transform: none !important`
- [X] T016 [US6] Implementar barreras de media query en JavaScript (`(hover: none) and (pointer: coarse)` o `< 1024px`) en `frontend/src/scripts/scroll-dispatcher.ts` para suspender los cálculos de parallax en dispositivos móviles y táctiles
- [X] T017 [US6] Auditar y afinar el contraste cromático de foco visible (`:focus-visible` con ratio ≥ 3:1) y contraste de texto (≥ 4.5:1) en modo oscuro y claro en `frontend/src/components/public/Header.astro` y `frontend/src/components/public/Hero.astro`

**Checkpoint**: Requisitos no funcionales críticos P1 satisfechos y certificados.

---

## Phase 6: User Story 3 - Tagline Reveal y Ritmo de Lectura Editorial (Priority: P2)

**Goal**: Revelado anticipado (`rootMargin: '0px 0px -20% 0px'`) del manifiesto palabra a palabra con transición suave de 600ms y desvinculación inmediata (`unobserve`).

**Independent Test**: Desplazarse hacia el manifiesto: constatar que la primera palabra se activa antes del centro de la pantalla y que cada palabra florece en 600ms liberando el observador.

### Tests for User Story 3

- [X] T018 [P] [US3] Escribir pruebas unitarias para el IntersectionObserver del Tagline y la liberación de palabras vía `unobserve` en `frontend/src/tests/tagline-reveal.test.ts`

### Implementation for User Story 3

- [X] T019 [US3] Actualizar `frontend/src/components/public/TaglineReveal.astro` con `rootMargin: '0px 0px -20% 0px'`, transición de 600ms por `span.reveal-word` (`opacity: 0.28; translateY(4px)` a `opacity: 1; translateY(0)`), y desvinculación inmediata `observer.unobserve()` por elemento

**Checkpoint**: Tagline Reveal afinado con lectura sosegada y cero sobrecoste de scroll.

---

## Phase 7: User Story 4 - Revelado en Cascada y Micro-profundidad en Beneficios (Priority: P2)

**Goal**: Revelado escalonado en cascada (`120ms * index`) para las 4 tarjetas de beneficios y micro-parallax al 5% en cajas de iconos en pantallas de escritorio.

**Independent Test**: Desplazarse a "Diseñado con intención": verificar que las tarjetas entran secuencialmente con 120ms de separación y que los iconos exhiben micro-parallax del 5% sin interferir con el hover.

### Tests for User Story 4

- [X] T020 [P] [US4] Escribir pruebas unitarias para la fórmula de cascada (`delay: 120ms * index`) y micro-parallax del 5% en `frontend/src/tests/benefits-reveal.test.ts`

### Implementation for User Story 4

- [X] T021 [P] [US4] Añadir estilos de revelado en cascada (`delay: 120ms * index`), micro-parallax del 5% (`translateY(-scrollY * 0.05)`) y preservación de hover (`translateY(-2px)`) en `frontend/src/components/public/BenefitsSection.astro`
- [X] T022 [US4] Implementar IntersectionObserver en `.benefits-grid` con `rootMargin: '0px 0px -15% 0px'` y `threshold: 0.1` con remoción de `will-change` en `transitionend` en `frontend/src/components/public/BenefitsSection.astro`

**Checkpoint**: Sección de beneficios enriquecida con narrativa secuencial y relieve visual.

---

## Phase 8: User Story 5 - Continuidad Narrativa, Línea de Progreso y Revelado en Proceso de Compra (Priority: P2)

**Goal**: Línea de progreso vertical continua trazada en `.how-grid::before` vía `transform: scaleY()` gobernada por `--scroll-progress`, revelado alternado de tarjetas (500ms al 50% viewport) y micro-parallax al 10% en indicadores numéricos.

**Independent Test**: Desplazarse hacia "Cómo funciona": verificar que la línea vertical se dibuja sincronizada entre los 3 pasos hasta completarse al 100% en el paso 03, que las tarjetas alternan izquierda/derecha, y que los números se mueven al 10% en escritorio.

### Tests for User Story 5

- [X] T023 [P] [US5] Escribir pruebas unitarias para la fórmula de escala `scaleY`, cálculo de direcciones alternadas y micro-parallax numérico en `frontend/src/tests/how-it-works-narrative.test.ts`

### Implementation for User Story 5

- [X] T024 [P] [US5] Crear pseudo-elemento CSS `.how-grid::before` con `transform: scaleY(var(--scroll-progress, 0))` y `transform-origin: top center` en `frontend/src/components/public/HowItWorksSection.astro`
- [X] T025 [US5] Implementar observador único en `.how-grid` con `rootMargin: '0px 0px -25% 0px'`, revelado alternado (impares `translateX(-20px)`, pares `translateX(20px)` en 500ms) y cálculo dinámico de `--scroll-progress` en `frontend/src/components/public/HowItWorksSection.astro`
- [X] T026 [US5] Implementar micro-parallax del 10% en badges `.step-number` (`translateY(-scrollY * 0.1)`) para escritorio y adaptación responsive a 1 columna en móvil en `frontend/src/components/public/HowItWorksSection.astro`

**Checkpoint**: Las 6 historias de usuario se encuentran implementadas e integradas.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral de rendimiento, telemetría y calidad de entrega

- [X] T027 [P] Verificar la integridad de los eventos de telemetría de clics (`cta_click`) y profundidad de scroll (`scroll_depth` al 25%, 50%, 75%, 100%) en `frontend/src/pages/index.astro`
- [X] T028 [P] Ejecutar la suite completa de pruebas unitarias de frontend con Vitest (`npm run test`) asegurando 100% de aprobación en `frontend/src/tests/`
- [X] T029 Ejecutar la guía de verificación rápida de 6 escenarios definida en `specs/026-immersive-scroll-header/quickstart.md`
- [X] T030 Realizar auditoría de perfil de rendimiento en DevTools validando 60 FPS constantes en escritorio (<16.6ms), <8ms por cuadro en móviles y 0 errores en consola

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> P3[Phase 3: US1 - Header Flotante P1 MVP]
    P2 --> P4[Phase 4: US2 - Hero Stagger & Parallax P1]
    P2 --> P5[Phase 5: US6 - A11y, Reduced Motion & 60FPS P1]
    P3 --> P6[Phase 6: US3 - Tagline Reveal P2]
    P4 --> P7[Phase 7: US4 - Benefits Stagger P2]
    P5 --> P8[Phase 8: US5 - HowItWorks Progress Line P2]
    P6 & P7 & P8 --> P9[Phase 9: Polish & Verification]
```

### User Story Dependencies

- **User Story 1 (P1)**: Depende de Phase 2. No depende de ninguna otra historia. Constituye el núcleo del MVP.
- **User Story 2 (P1)**: Depende de Phase 2. Puede ejecutarse en paralelo con US1.
- **User Story 6 (P1)**: Depende de Phase 2. Establece las compuertas de rendimiento y accesibilidad para US1 y US2.
- **User Story 3 (P2)**: Depende de Phase 2. Refina el componente Tagline Reveal existente.
- **User Story 4 (P2)**: Depende de Phase 2. Extiende BenefitsSection de forma independiente.
- **User Story 5 (P2)**: Depende de Phase 2. Extiende HowItWorksSection de forma independiente.

### Parallel Execution Opportunities

- **Fase 1**: T001 y T002 en paralelo.
- **Fase 2**: T003 y T004 en paralelo.
- **Fases de Historias de Usuario**: Las pruebas unitarias T006, T010, T014, T018, T020, T023 marcadas con `[P]` pueden desarrollarse en paralelo con la infraestructura.
- **Fase 9**: T027 y T028 pueden ejecutarse en paralelo.

---

## Implementation Strategy

### MVP First (User Stories P1)
1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar Fase 3 (User Story 1: Header Flotante).
3. Completar Fase 4 (User Story 2: Hero Parallax & Stagger) y Fase 5 (User Story 6: Accesibilidad y Rendimiento).
4. **Validar MVP**: El Storefront INICIO cuenta con primer impacto inmersivo y navegación flotante accesible.

### Entrega Incremental (User Stories P2)
1. Incorporar User Story 3 (Tagline Reveal afinado).
2. Incorporar User Story 4 (Beneficios en cascada).
3. Incorporar User Story 5 (Línea de progreso vertical en HowItWorks).
4. Completar Fase 9 (Polish, pruebas de regresión y quickstart).
