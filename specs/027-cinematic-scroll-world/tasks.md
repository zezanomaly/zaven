# Tasks: Experiencia Cinemática de Scroll "Pantalla Estática, Mundo en Movimiento"

**Input**: Design documents from `specs/027-cinematic-scroll-world/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (aprobado), `spec.md` (aprobado), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  
**Constitutional Compliance**: Principio II (TDD estricto y evidencia empírica obligatoria), Principio III (0 dependencias externas añadidas, CSS modular), Principio IV (Accesibilidad WCAG 2.1 AA e inmunidad frontend).  

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de estructura de directorios, tokens semánticos CSS y hojas de estilo base.

- [X] T001 Crear directorio de scripts modulares en `frontend/src/scripts/cinematic-scroll/` y directorio de tipos en `frontend/src/types/cinematic-scroll.ts`
- [X] T002 [P] Definir tokens CSS de capas de apilamiento `--z-layer-0-document` a `--z-layer-6-drawer`, easings cinemáticos y duraciones en `frontend/src/styles/tokens/_aliases.css`
- [X] T003 [P] Definir tokens cromáticos semánticos para línea central, resplandor, bordes y foco en `frontend/src/styles/tokens/_semantic-dark.css` y `frontend/src/styles/tokens/_semantic-light.css`
- [X] T004 [P] Crear archivo de estilos base cinemáticos con reglas para `.cinematic-track`, `.cinematic-sticky-frame` y contención `contain: paint` en `frontend/src/styles/components/cinematic-scroll.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura central que DEBE completarse antes de que cualquier historia de usuario pueda implementarse.

> **CRÍTICO**: El trabajo en historias de usuario no puede comenzar hasta finalizar esta fase.

- [X] T005 [P] Implementar tipos e interfaces TypeScript (`CinematicSceneConfig`, `ScrollTimelineState`, `LayerCompositionBudget`, `ActiveStepState`, `TelemetryPayload`) en `frontend/src/types/cinematic-scroll.ts`
- [X] T006 [P] Implementar funciones puras de interpolación y cálculo de progreso de escena determinista (`clamp`, `calculateSceneProgress`) en `frontend/src/scripts/cinematic-scroll/timeline-calculator.ts`
- [X] T007 [P] Implementar script síncrono de detección temprana de soporte de `animation-timeline: scroll()` en `frontend/src/scripts/cinematic-scroll/engine-detector.ts` e inyectarlo como script bloqueante ligero (< 200 bytes) en `<head>` de `frontend/src/layouts/PublicLayout.astro` para evitar FOUC de timeline
- [X] T008 Implementar orquestador de respaldo nativo con `requestAnimationFrame` e `IntersectionObserver` de baja latencia en `frontend/src/scripts/cinematic-scroll/raf-fallback.ts`
- [X] T009 [P] Implementar despachador de telemetría asíncrona no bloqueante vía `navigator.sendBeacon` y `fetch` con `keepalive` en `frontend/src/scripts/cinematic-scroll/telemetry.ts`
- [X] T010 Integrar el inicializador principal del ciclo de vida y restauración de scroll manual (`history.scrollRestoration = 'manual'`) en `frontend/src/scripts/cinematic-scroll/index.ts`, enlazando el arranque condicional según las clases raíz `.has-css-scroll-timeline` y `.has-js-scroll-timeline`

**Checkpoint**: Fundación lista. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Apertura Cinemática y Hero con Salida en Obturador (Priority: P1) 🎯 MVP

**Goal**: Presentar el impacto visual de apertura en portada con Hero a pantalla completa (`100dvh`), anclado durante exactamente `40dvh` de recorrido normativo (Track `140dvh`), con entrada escalonada a 1050ms (`cubic-bezier(0.16, 1, 0.3, 1)`), salida en grúa (opacidad 1 a 0 y escala 1 a 0.92 entre `scrollProgress` 0.25 y 1.00) y botón interactivo `"EXPLORAR PIEZAS"`.

**Independent Test**: Cargar `http://localhost:4321/` en escritorio. Verificar que el Hero ocupa `100dvh`, que la entrada culmina en menos de 1.1s (1050ms), que el botón `"EXPLORAR PIEZAS"` es plenamente operable, y que al avanzar los primeros `40dvh` de scroll el contenedor permanece anclado mientras se desvanece y escala a 0.92, revirtiéndose simétricamente al subir el scroll.

### Tests for User Story 1 (TDD Mandatorio) 🧪
- [X] T011 [P] [US1] Escribir prueba unitaria TDD para Hero validando apertura en 1050ms, botón CTA `"EXPLORAR PIEZAS"` con destino `#drop-activo`, y salida gradual de opacidad (1 a 0) y escala (1 a 0.92) entre 0.25 y 1.00 en `frontend/src/tests/hero-cinematics.test.ts`

### Implementation for User Story 1
- [X] T012 [US1] Adaptar estructura de `frontend/src/components/public/Hero.astro` con contenedor de track (`calc(100dvh + 40dvh)`), marco sticky (`100dvh`), y botón primario con data-attribute `data-track-cta="hero"`
- [X] T013 [US1] Implementar coreografía de apertura a 1050ms con curva `cubic-bezier(0.16, 1, 0.3, 1)` y salida progresiva (opacidad 1 a 0, escala 1 a 0.92) en `frontend/src/styles/components/cinematic-scroll.css` y `frontend/src/components/public/Hero.astro`
- [X] T014 [US1] Configurar parallax de imagen del Hero al 15% exclusivamente para pantallas de escritorio (`>= 1024px`) con puntero fino en `frontend/src/scripts/cinematic-scroll/index.ts` y `frontend/src/components/public/Hero.astro`

**Checkpoint**: User Story 1 (MVP) es completamente funcional y testeable de forma independiente.

---

## Phase 4: User Story 2 - El Manifiesto Escrito en el Aire por Desplazamiento (Priority: P1)

**Goal**: Anclar la sección Tagline Reveal a pantalla completa (`100dvh`) a lo largo de un recorrido normativo de `100dvh` (Track `200dvh`), iluminando progresivamente cada palabra de 0.00 a 0.70 (`0dvh` a `70dvh`) con opacidad de 0.28 a 1.0 y elevación vertical, sosteniendo una pausa de lectura de `15dvh` (0.70 a 0.85) a opacidad 1.0 y desvanecimiento suave de salida de `15dvh` (0.85 a 1.00) con reducción de escala a 0.98. Separación accesible estricta sin fragmentación en lectores de pantalla.

**Independent Test**: Desplazarse al Manifiesto. Constatar que el contenedor se fija en pantalla (`100dvh`), que cada palabra transiciona de atenuada a plena ligada milimétricamente al avance de scroll (0 a 70dvh), que se sostiene la pausa de 15dvh, que la salida se desvanece limpiamente en los últimos 15dvh, y que un lector de pantalla lee la frase completa continua en un único bloque (`<p class="visually-hidden">`) mientras la capa visual posee `aria-hidden="true"`. Al retroceder, las palabras se atenúan en orden inverso.

### Tests for User Story 2 (TDD Mandatorio) 🧪
- [X] T015 [P] [US2] Escribir prueba unitaria TDD para Manifiesto validando revelación palabra por palabra (0 a 70dvh), pausa de confort de 15dvh (70 a 85dvh), salida de 15dvh (85 a 100dvh) y separación semántica `.visually-hidden` en `frontend/src/tests/tagline-reveal.test.ts`

### Implementation for User Story 2
- [X] T016 [US2] Refactorizar `frontend/src/components/public/TaglineReveal.astro` para separar capa semántica continua accesible (`<p class="visually-hidden">`) y capa visual animada con `aria-hidden="true"`, track de `calc(100dvh + 100dvh)` y marco sticky de `100dvh`
- [X] T017 [US2] Implementar mapeo de opacidad (0.28 a 1.0) y elevación (`translateY(4px)` a 0) palabra por palabra, pausa de confort visual a opacidad 1.0 y desvanecimiento final a escala 0.98 en `frontend/src/scripts/cinematic-scroll/timeline-calculator.ts` y `frontend/src/components/public/TaglineReveal.astro`

**Checkpoint**: User Stories 1 y 2 funcionan de manera continua y reversible.

---

## Phase 5: User Story 3 - Vitrina de Beneficios en Profundidad Z-Axis (Priority: P2)

**Goal**: Transformar la sección de Beneficios en una vitrina tridimensional fijada a pantalla completa (`100dvh`) con recorrido normativo de `120dvh` (Track `220dvh`), revelando 4 tarjetas secuencialmente en tramos de 25% (`30dvh`) con perspectiva de `1000px`, traslación virtual `translateZ(-150px)` a `0px`, micro-rotación axial en eje Y de 5° a 0°, micro-parallax inverso del 5% en icon-boxes, y coexistencia armónica de micro-interacciones `:hover` (`translateY(-4px)`) y `:active` (`scale(0.98) translateY(-2px)`). Fallback 2D plano en tablet y móvil.

**Independent Test**: En escritorio (`>= 1024px`), recorrer Beneficios: verificar que las 4 tarjetas emergen en profundidad secuencialmente a lo largo de los 120dvh, que el cursor reacciona con hover y active sin romper la cinemática, y que en tablet (768px-1023px) o móvil (<768px) se muestra una cuadrícula 2D plana sin transformaciones 3D.

### Tests for User Story 3 (TDD Mandatorio) 🧪
- [X] T018 [P] [US3] Escribir prueba unitaria TDD para Beneficios validando 4 tramos de 30dvh, transformaciones 3D (`translateZ`, `rotateY`), micro-interacciones hover/active y fallback plano 2D en `frontend/src/tests/benefits-reveal.test.ts`

### Implementation for User Story 3
- [X] T019 [US3] Adaptar `frontend/src/components/public/BenefitsSection.astro` con contenedor de track `calc(100dvh + 120dvh)`, marco sticky `100dvh` y `perspective: 1000px` condicionado a escritorio (`>= 1024px`) con puntero fino
- [X] T020 [US3] Implementar secuencia de entrada en profundidad virtual (`translateZ(-150px)` a 0, `rotateY(5deg)` a 0, opacidad 0 a 1) y micro-parallax inverso del 5% en icon-boxes en `frontend/src/components/public/BenefitsSection.astro`
- [X] T021 [US3] Implementar estilos de micro-interacciones `:hover` (`translateY(-4px)`) y `:active` (`scale(0.98) translateY(-2px)`, borde `var(--color-action-pressed)`) asegurando coexistencia con las transformaciones de scroll en `frontend/src/styles/components/cinematic-scroll.css`
- [X] T022 [US3] Configurar fallback responsive en `frontend/src/components/public/BenefitsSection.astro` y CSS para mostrar cuadrícula 2D plana en tablet (768px-1023px) y flujo vertical en móvil (<768px)

**Checkpoint**: User Stories 1, 2 y 3 se ejecutan sucesivamente con rendimiento fluido.

---

## Phase 6: User Story 4 - Plano Secuencia en "Cómo Funciona" con Línea Central Continua (Priority: P2)

**Goal**: Anclar la sección "Cómo funciona" a pantalla completa (`100dvh`) durante un recorrido normativo de `110dvh` (Track `210dvh`), trazando en tiempo real una línea central continua de 2px centrada al 50% (`left: 50%; transform: translateX(-50%)`) desde `var(--color-border-divider)` hacia `var(--color-action)`. Revelar tarjetas con alternancia horizontal en umbrales 0.20 (paso 1, izquierda), 0.50 (paso 2, derecha) y 0.80 (paso 3, izquierda) con pulso de escala (1.08 a 1), resplandor lumínico en `scrollProgress >= 0.90` (200ms `ease-out`) y desvanecimiento suave a escala 0.98 entre 0.90 y 1.00 antes de liberar el anclaje.

**Independent Test**: Desplazarse sobre Cómo funciona. Constatar que la línea de 2px centrada avanza continua proporcional al scroll, que cada tarjeta se proyecta al ser alcanzada por la línea manteniéndose estática si se pausa el scroll, que los badges numéricos pulsan a 1.08, y que al completar el paso 3 se activa el destello de 200ms y la escena se desvanece suavemente liberando la pantalla hacia el catálogo. Al scrollear en reversa, la línea retrocede de 100% a 0% de forma determinista.

### Tests for User Story 4 (TDD Mandatorio) 🧪
- [X] T023 [P] [US4] Escribir prueba unitaria TDD para "Cómo Funciona" validando línea central de 2px, activación secuencial de pasos (0.20, 0.50, 0.80), resplandor en 0.90 y desvanecimiento a escala 0.98 en `frontend/src/tests/how-it-works-narrative.test.ts`

### Implementation for User Story 4
- [X] T024 [US4] Adaptar `frontend/src/components/public/HowItWorksSection.astro` con track `calc(100dvh + 110dvh)`, marco sticky `100dvh` y línea central continua de 2px centrada al 50% (`left: 50%; transform: translateX(-50%)`)
- [X] T025 [US4] Implementar progresión cromática de la línea (base `var(--color-border-divider)` y activa `var(--color-action)`) y revelación continua con alternancia horizontal de las tarjetas de paso ligada estrictamente a `scrollProgress` en `frontend/src/components/public/HowItWorksSection.astro`
- [X] T026 [US4] Implementar pulso de escala diegético (`scale(1.08)` a 1) en badges numéricos y resplandor de culminación en `scrollProgress >= 0.90` (`box-shadow: 0 0 12px 2px var(--color-focus)`, 200ms `ease-out`) con salida suave a escala 0.98 en `frontend/src/components/public/HowItWorksSection.astro`

**Checkpoint**: Las 4 escenas cinematográficas ancladas operan con determinismo bidireccional puro.

---

## Phase 7: User Story 5 - Transición Fluida a Flujo Convencional y Acompañamiento del Header (Priority: P1)

**Goal**: Garantizar que a partir de `#drop-activo` el documento retorna al flujo vertical estándar (`document flow`) sin retenciones de pantalla. El encabezado (`Header`) acompaña al usuario en Layer 3 (`z-index: 45`) con `backdrop-filter: blur(12px)`, fondo semitransparente al 85%, borde 1px `var(--color-border-subtle)` y contraste tipográfico ≥ 4.5:1. El menú móvil se despliega en Layer 6 (`z-index: 60`, opaco) con backdrop en Layer 5 (`z-index: 55`, `touch-action: none`) e inyección de `pointer-events: none` e `inert="true"` en las escenas de fondo, sin aplicar `overflow: hidden` a la raíz (`FR-020`).

**Independent Test**: Desplazarse desde `#drop-activo` hasta el pie de página: verificar flujo libre convencional. Verificar que el Header transiciona suavemente a estado scrolled al superar 50px de scroll manteniendo contraste de texto ≥ 4.5:1. Abrir menú móvil y constatar que las escenas de fondo están inertes sin que se altere la física de scroll del navegador.

### Tests for User Story 5 (TDD Mandatorio) 🧪
- [X] T027 [P] [US5] Escribir prueba unitaria TDD para Header y flujo convencional validando capas de apilamiento Layer 2 (40) y Layer 3 (45), contraste ≥ 4.5:1, y aislamiento del menú móvil con `inert` en `frontend/src/tests/header-floating.test.ts`

### Implementation for User Story 5
- [X] T028 [US5] Adaptar `frontend/src/components/public/Header.astro` para transicionar de transparente en Layer 2 a scrolled en Layer 3 (`z-index: 45`) en `scrollY > 50px` con `backdrop-filter: blur(12px)`, borde 1px `var(--color-border-subtle)` y sombras de elevación
- [X] T029 [US5] Implementar cajón de navegación móvil en Layer 6 (`z-index: 60`, opaco) con telón de fondo en Layer 5 (`z-index: 55`, `touch-action: none; overscroll-behavior: contain`) e inyección de `pointer-events: none` e `inert="true"` en escenas de fondo en `frontend/src/components/public/Header.astro`
- [X] T030 [US5] Asegurar retorno inmediato a flujo de documento normal (`document flow`) a partir de `#drop-activo` en `frontend/src/pages/index.astro`

**Checkpoint**: El encabezado, el menú móvil y la transición a catálogo funcionan con estabilidad visual absoluta.

---

## Phase 8: User Story 6 - Accesibilidad Universal, Respeto a Movimiento Reducido y Desempeño a 60 FPS (Priority: P1)

**Goal**: Subordinar toda la experiencia a la salud vestibular y la inclusión universal: neutralización instantánea (0ms) ante `prefers-reduced-motion: reduce` (sin anclajes sticky ni escalas), enlace skip-link en Layer 4 (`z-index: 50`) con destino a `#drop-activo`, auto-scroll asistido para foco por teclado en escenas ancladas (`element.scrollIntoView({ block: 'center', behavior: 'smooth' })`), controles con área táctil mínima de 44x44px, telemetría asíncrona no bloqueante (0 ms en hilo principal) y 60 FPS sostenidos.

**Independent Test**: Activar `prefers-reduced-motion: reduce` en DevTools: verificar que la página se despliega estática de inmediato en 0ms. Navegar por teclado: verificar skip-link, anillos `:focus-visible` de 2px `var(--color-focus)` con contraste ≥ 3:1 y auto-scroll suave. Correr auditoría de telemetría y constatar eventos `cta_click` y `scroll_depth` despachados vía `sendBeacon`.

### Tests for User Story 6 (TDD Mandatorio) 🧪
- [X] T031 [P] [US6] Escribir prueba unitaria TDD de accesibilidad y motion validando neutralización ante `prefers-reduced-motion: reduce`, auto-scroll en teclado y skip-link en Layer 4 en `frontend/src/tests/motion-accessibility.test.ts`

### Implementation for User Story 6
- [X] T032 [US6] Implementar media query `@media (prefers-reduced-motion: reduce)` que anula anclajes sticky, paralajes y escalas a 0ms en `frontend/src/styles/components/cinematic-scroll.css`
- [X] T033 [US6] Implementar skip-link accesible canónico (`<a href="#drop-activo" class="skip-link">`) en Layer 4 (`z-index: 50`) como primer hijo interactivo de `<body>` en `frontend/src/layouts/PublicLayout.astro`, garantizando destino directo a `#drop-activo` en la portada sin duplicación en `Header.astro`
- [X] T034 [US6] Implementar gestor de foco y auto-scroll suave (`element.scrollIntoView({ block: 'center', behavior: 'smooth' })`) para controles interactivos en escenas ancladas en `frontend/src/scripts/cinematic-scroll/focus-manager.ts`
- [X] T035 [US6] Asegurar área táctil mínima de 44x44px (`--min-touch-target`) e indicador `:focus-visible` de 2px `var(--color-focus)` con offset de 2px en todos los botones y enlaces de la portada
- [X] T036 [US6] Implementar canal de telemetría para eventos `cta_click` y milestones de `scroll_depth` (25%, 50%, 75%, 100%) en `frontend/src/scripts/cinematic-scroll/telemetry.ts` con tests en `frontend/src/tests/cinematic-scroll-telemetry.test.ts`

**Checkpoint**: Accesibilidad WCAG 2.1 AA plena y neutralización total de movimiento operativas.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verificación holística de compuertas de calidad, presupuestos de rendimiento, auditorías de dependencias y builds de producción.

- [X] T037 [P] Auditar presupuesto de dependencias en CI ejecutando `npm ls --prefix frontend --prod --json` certificando 0 kB de dependencias externas añadidas en `frontend/package.json`
- [X] T038 Ejecutar verificación de tipado con `npm run check --prefix frontend` y compilación de producción con `npm run build --prefix frontend`
- [X] T039 Ejecutar la suite completa de pruebas con `npm test --prefix frontend` y verificar 100% de tests pasando en verde
- [X] T040 Ejecutar el protocolo de auditoría de rendimiento a 60 FPS en Chrome DevTools (perfil móvil 4x slowdown a 600 px/s y escritorio a 800 px/s) según `specs/027-cinematic-scroll-world/quickstart.md`
- [X] T041 Ejecutar auditoría Lighthouse en incógnito para verificar Performance ≥ 95 y Accesibilidad 100

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup"] --> Foundational["Phase 2: Foundational (Blocking)"]
    Foundational --> US1["Phase 3: US1 - Hero Apertura (P1, MVP)"]
    US1 --> US2["Phase 4: US2 - Manifiesto Tagline (P1)"]
    US2 --> US3["Phase 5: US3 - Vitrina Beneficios (P2)"]
    US3 --> US4["Phase 6: US4 - Cómo Funciona Línea 2px (P2)"]
    US4 --> US5["Phase 7: US5 - Header & Flujo Catálogo (P1)"]
    US5 --> US6["Phase 8: US6 - Accesibilidad & 60 FPS (P1)"]
    US6 --> Polish["Phase 9: Polish & Cross-Cutting"]
```

### User Story Dependencies

- **US1 (Hero Apertura)**: Depende de Phase 2 (Foundational). Define el marco de anclaje inicial (`100dvh` / `40dvh`).
- **US2 (Manifiesto)**: Depende de Phase 2. Se acopla secuencialmente inmediatamente después del Hero en `40dvh`.
- **US3 (Beneficios 3D)**: Depende de Phase 2. Se activa en `140dvh` y cede el paso en `260dvh`.
- **US4 (Cómo Funciona)**: Depende de Phase 2. Se activa en `260dvh` y concluye en `370dvh`.
- **US5 (Header & Flujo)**: Depende de Phase 2. Controla la visibilidad superior persistente y el retorno a document flow en `#drop-activo`.
- **US6 (Accesibilidad)**: Aplica transversalmente a todas las escenas (neutraliza motion y gestiona foco).

### Parallel Opportunities

- **Setup (Phase 1)**: T002, T003 y T004 pueden ejecutarse en paralelo (archivos CSS independientes).
- **Foundational (Phase 2)**: T005, T006, T007 y T009 pueden implementarse en paralelo (módulos TS independientes).
- **Tests Unitarios**: Las tareas de pruebas T011, T015, T018, T023, T027 y T031 pueden redactarse en paralelo una vez completada la fase Foundational.
- **Polish (Phase 9)**: T037 puede correr en paralelo con T038.

---

## Parallel Example: User Story 1 (Hero)

```bash
# Lanzar test unitario TDD:
Task: "Escribir prueba unitaria TDD para Hero en frontend/src/tests/hero-cinematics.test.ts" (T011)

# Implementar componentes y estilos en paralelo:
Task: "Adaptar estructura de Hero.astro" (T012)
Task: "Implementar coreografía de apertura a 1050ms en cinematic-scroll.css" (T013)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar **Phase 1: Setup** (tokens, capas de apilamiento y CSS base).
2. Completar **Phase 2: Foundational** (tipos TS, calculador determinista y detección bifásica).
3. Completar **Phase 3: User Story 1** (apertura en 1050ms, botón `"EXPLORAR PIEZAS"`, anclaje de 40dvh y salida progresiva).
4. **VALIDACIÓN MVP**: Ejecutar `npm test --prefix frontend -t hero` y probar `http://localhost:4321/` en navegador.

### Incremental Delivery
1. Añadir **User Story 2 (Manifiesto)**: Validar pausa de confort de 15dvh y accesibilidad `.visually-hidden`.
2. Añadir **User Story 3 (Beneficios)**: Validar perspectiva 3D en escritorio y cuadrícula 2D en tablet/móvil.
3. Añadir **User Story 4 (Cómo Funciona)**: Validar trazado de línea de 2px continua y destello en 0.90.
4. Añadir **User Story 5 (Header)**: Validar blur, contraste ≥ 4.5:1 y aislamiento de menú con `inert="true"`.
5. Añadir **User Story 6 (Accesibilidad)**: Validar `prefers-reduced-motion: reduce` y navegación por teclado.
6. Completar **Phase 9: Polish**: Certificar 0 kB de dependencias añadidas, 60 FPS en DevTools y Lighthouse ≥ 95 / 100.
