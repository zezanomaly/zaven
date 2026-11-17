# Tasks: Header Vivo con Cápsula de Cristal Líquido Interactivo (Storefront ZAVEN INICIO)

**Input**: Design documents from `/specs/028-interactive-liquid-header/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [research.md](./research.md), [quickstart.md](./quickstart.md)  
**Tests**: Se incluyen pruebas automatizadas bajo metodología TDD obligatoria conforme al Principio II de la Constitución de ZAVEN.  
**Organization**: Tareas agrupadas por historia de usuario para garantizar desarrollo, prueba y despliegue independientes.  

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias bloqueantes)
- **[Story]**: Historia de usuario correspondiente (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización del proyecto, contratos de tipos y utilidades de entorno para el header líquido.

- [X] T001 Crear estructura de directorios y vincular contratos de tipos en `frontend/src/types/liquid-header.ts`
- [X] T002 [P] Definir tokens CSS y variables semánticas de composición para la cápsula en `frontend/src/styles/components/liquid-header.css`
- [X] T003 [P] Configurar utilidades de testing y mocks para WebGL2/RAF en `frontend/src/tests/helpers/liquid-header-test-utils.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal obligatoria previa al desarrollo de las historias de usuario.

**⚠️ CRITICAL**: Ninguna historia de usuario puede iniciar hasta completar esta fase.

- [X] T004 Implementar detector de capacidades y perfil de accesibilidad en `frontend/src/scripts/liquid-header/device-detector.ts` (evaluando `prefers-reduced-motion: reduce`, dispositivos móviles/coarse y soporte WebGL2)
- [X] T005 [P] Implementar gestor de estratos y soberanía de eventos en `frontend/src/scripts/liquid-header/layer-controller.ts` (aislando clics accidentales en capas subyacentes)
- [X] T006 [P] Implementar orquestador de telemetría de rendimiento y Core Web Vitals en `frontend/src/scripts/liquid-header/telemetry.ts` (monitoreo de FPS, latencia de entrada, CLS y fallback)

**Checkpoint**: Infraestructura base lista. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Header Flotante Inicial y Condensación Progresiva en Cápsula (Priority: P1) 🎯 MVP

**Goal**: Permitir que el encabezado nazca 100% transparente en el Hero (`scrollY = 0`) y transicione suavemente entre 50px y 300px mediante curva cúbica, condensándose en una cápsula fija de exactamente 64px de alto, 840px de ancho máximo y 32px de radio perimetral, con reversibilidad continua.

**Independent Test**: Cargar `http://localhost:4321/` en `scrollY = 0` y verificar transparencia absoluta. Desplazar hacia abajo: constatar que entre 50px y 300px se condensa progresivamente (escala 1.00 a 0.85, opacidad 0.0 a 1.0) consolidándose a los 300px en la cápsula anclada a 16px del borde superior. Desplazar hacia arriba y comprobar reversibilidad fluida sin parpadeos.

### Tests for User Story 1 🧪

> **NOTE: Escribir y verificar que estas pruebas fallen antes de implementar el código de producción.**

- [X] T007 [P] [US1] Escribir pruebas unitarias TDD para condensación de scroll e interpolación cúbica en `frontend/src/tests/liquid-header-scroll.test.ts`

### Implementation for User Story 1

- [X] T008 [US1] Implementar controlador de estado de scroll con curva cúbica suave `(scrollY - 50) / 250` en `frontend/src/scripts/liquid-header/state-controller.ts`
- [X] T009 [US1] Crear componente de la cápsula fija (64px alto, 840px máx, 32px radio) con contenedor slot para canvas (`data-liquid-canvas-slot="capsule"`) y estratos base en `frontend/src/components/public/LiquidHeaderCapsule.astro`
- [X] T010 [US1] Integrar la cápsula condicional en `frontend/src/components/public/Header.astro` acotada a `isHome === true` garantizando CLS = 0.000
- [X] T011 [US1] Ejecutar y validar que las pruebas de condensación y reversibilidad pasen en verde en `frontend/src/tests/liquid-header-scroll.test.ts`

**Checkpoint**: User Story 1 funcional y testable de forma independiente como MVP inicial.

---

## Phase 4: User Story 2 - Comportamiento Háptico del Fluido Viscoso y Refracción Óptica (Priority: P1)

**Goal**: Incorporar el motor hidrodinámico en GPU con Three.js para renderizar la estela del cursor (14–20 px), reposo viscoso (200 ms / 600 ms), impulso radial por clic (48 px, 6–12 gotas, 600 ms), pulsación continua sostenida (*hold* ≤ 8 px), agitación inercial por scroll (> 800 px/s, oscilación ≤ 8 px) y refracción óptica sutil (desplazamiento ≤ 4 px).

**Independent Test**: Interactuar con el cursor sobre la cápsula fija y verificar la estela orgánica; detener el cursor y comprobar reposo viscoso a los 600 ms; hacer clic simple y observar salpicadura radial con reabsorción; mantener presionado y verificar micro-tensión sin ráfagas; hacer scroll veloz y constatar agitación inercial; verificar distorsión óptica ≤ 4 px sobre contenido subyacente.

### Tests for User Story 2 🧪

- [X] T012 [P] [US2] Escribir pruebas unitarias TDD para física de fluidos, estela, viscosidad en reposo e impulsos en `frontend/src/tests/liquid-header-physics.test.ts`

### Implementation for User Story 2

- [X] T013 [US2] Implementar fragment shaders WebGL2 y FBO ping-pong en `frontend/src/scripts/liquid-header/fluid-shaders.ts` (advección, difusión, inyección gaussiana de densidad y refracción óptica ≤ 4 px)
- [X] T014 [US2] Implementar motor de simulación física GPU en `frontend/src/scripts/liquid-header/fluid-engine.ts` (ciclo de simulación Three.js, amortiguación perimetral en 150 ms al salir el cursor y refracción)
- [X] T015 [US2] Implementar controlador de microinteracciones hápticas en `frontend/src/scripts/liquid-header/interaction-controller.ts` (estela 14-20px/300ms, reposo viscoso 200ms/600ms, impulso radial 48px/6-12 gotas/600ms, hold ≤ 8px/300ms y agitación por scroll > 800px/s amortiguada en 450ms)
- [X] T016 [US2] Montar dinámicamente el canvas WebGL2 de Three.js en el slot `data-liquid-canvas-slot="capsule"` de `LiquidHeaderCapsule.astro` e inicializar el ciclo de renderizado en `frontend/src/scripts/liquid-header/index.ts`
- [X] T017 [US2] Ejecutar y validar que las pruebas de física de fluidos pasen en verde en `frontend/src/tests/liquid-header-physics.test.ts`

**Checkpoint**: User Stories 1 y 2 plenamente operativas y acopladas sin degradación.

---

## Phase 5: User Story 3 - Modo Respetuoso de Accesibilidad y Eficiencia en Dispositivos Móviles (Priority: P2)

**Goal**: Presentar una cápsula sólida al 85% de opacidad de fondo con `backdrop-filter: blur(30px)` y suprimir completamente la simulación de fluidos cuando el usuario navegue en móviles (< 768px), con puntero táctil grueso o con `prefers-reduced-motion: reduce`, pausando el bucle al ocultar la pestaña.

**Independent Test**: Emular `prefers-reduced-motion: reduce` o pantalla móvil: constatar que la cápsula se muestra sólida con desenfoque de 30 px, sin cálculo de Three.js, sin ondas ni salpicaduras, y que el consumo de CPU permanece en niveles base estáticos.

### Tests for User Story 3 🧪

- [ ] T018 [P] [US3] Escribir pruebas unitarias TDD de accesibilidad y supresión de simulación en `frontend/src/tests/liquid-header-a11y.test.ts`

### Implementation for User Story 3

- [ ] T019 [US3] Implementar reglas de estilo para cápsula sólida estática en `frontend/src/styles/components/liquid-header.css` (85% de opacidad base, desenfoque de 30 px, supresión de animaciones)
- [ ] T020 [US3] Implementar compuerta de neutralización de Three.js y listener de visibilidad de pestaña (`document.visibilityState`) en `frontend/src/scripts/liquid-header/index.ts`
- [ ] T021 [US3] Ejecutar y validar que las pruebas de accesibilidad y modo respetuoso pasen en verde en `frontend/src/tests/liquid-header-a11y.test.ts`

**Checkpoint**: Modo respetuoso verificado, garantizando inclusión y ahorro de batería.

---

## Phase 6: User Story 4 - Adaptabilidad Cromática a Temas y Resiliencia sin Degradación Comercial (Priority: P1)

**Goal**: Adaptar la personalidad cromática del fluido dinámicamente según el tema (Naranja Señal/Marfil en dark vs ámbar profundo en light con contraste ≥ 4.5:1), garantizar fallback automático < 50 ms ante fallos gráficos y asegurar 0 ms de retraso en la interactividad comercial del catálogo ("Añadir a la bolsa").

**Independent Test**: Alternar entre tema claro y oscuro durante agitación y verificar interpolación limpia sin reinicios; forzar fallo de WebGL2 y constatar conmutación a fallback en < 50 ms sin pantallas en blanco; hacer clic en enlaces de compra y verificar respuesta interactiva inmediata.

### Tests for User Story 4 🧪

- [ ] T022 [P] [US4] Escribir pruebas unitarias TDD para contraste cromático, conmutación de temas y resiliencia en `frontend/src/tests/liquid-header-resilience.test.ts`

### Implementation for User Story 4

- [ ] T023 [US4] Implementar controlador cromático de temas en `frontend/src/scripts/liquid-header/theme-controller.ts` (Naranja Señal/Marfil en dark, ámbar profundo en light, contraste ≥ 4.5:1 WCAG AA, interpolación limpia)
- [ ] T024 [US4] Implementar controlador de fallback estático inmediato (< 50 ms) ante fallo o pérdida de contexto WebGL2 en `frontend/src/scripts/liquid-header/fallback-controller.ts`
- [ ] T025 [US4] Blindar la jerarquía de capas (`HeaderLayerHierarchy`) en `frontend/src/components/public/Header.astro`, alineando los sub-estratos locales con los tokens globales de ZAVEN (`--z-layer-2-header-floating: 40`, `--z-layer-5-backdrop: 50`, `--z-layer-6-drawer: 60`) asegurando 0 ms de retraso de entrada en botones comerciales
- [ ] T026 [US4] Ejecutar y validar que las pruebas de resiliencia, contraste y fallback pasen en verde en `frontend/src/tests/liquid-header-resilience.test.ts`

**Checkpoint**: Todas las historias de usuario (1, 2, 3 y 4) completadas e integradas.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral de calidad, auditoría de rendimiento y documentación.

- [ ] T027 [P] Ejecutar suite de validación completa de los 6 escenarios end-to-end según `specs/028-interactive-liquid-header/quickstart.md`
- [ ] T028 [P] Verificar compilación estática y ausencia de errores de tipado con `npm --prefix frontend run check` y `npm --prefix frontend run build`
- [ ] T029 Ejecutar compuerta de estabilidad de 3 corridas consecutivas de pruebas sin fallos intermitentes conforme a la Constitución de ZAVEN
- [ ] T030 Actualizar el checklist de calidad en `specs/028-interactive-liquid-header/checklists/ux.md` con los resultados finales de ejecución

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias, arranca inmediatamente.
- **Foundational (Phase 2)**: Depende de Setup (Phase 1). Bloquea el inicio de todas las historias de usuario.
- **User Stories (Phases 3–6)**: Dependen de Foundational (Phase 2).
  - US1 (P1 - MVP Core): Prioridad máxima. Puede desplegarse como MVP inicial.
  - US2 (P1): Depende de US1 (se monta sobre la cápsula de US1).
  - US3 (P2): Puede ejecutarse en paralelo o tras US1/US2.
  - US4 (P1): Depende de US1/US2 para la temática y fallback.
- **Polish (Phase 7)**: Depende de completar todas las historias de usuario.

### Parallel Opportunities

- **Setup (Phase 1)**: T002 y T003 pueden ejecutarse en paralelo una vez completado T001.
- **Foundational (Phase 2)**: T005 y T006 pueden ejecutarse en paralelo con T004.
- **Tests TDD**: Todas las tareas de pruebas marcadas con `[P]` (T007, T012, T018, T022) pueden escribirse en paralelo.
- **Polish (Phase 7)**: T027 y T028 pueden ejecutarse en paralelo.

---

## Parallel Example: User Story 1

```bash
# Escribir las pruebas de la historia de usuario 1:
Task: "T007 [P] [US1] Escribir pruebas unitarias TDD para condensación de scroll e interpolación cúbica en frontend/src/tests/liquid-header-scroll.test.ts"

# Desarrollar los componentes visuales y controladores en paralelo:
Task: "T008 [US1] Implementar controlador de estado de scroll con curva cúbica en frontend/src/scripts/liquid-header/state-controller.ts"
Task: "T009 [US1] Crear componente de la cápsula fija en frontend/src/components/public/LiquidHeaderCapsule.astro"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (`T001` - `T003`).
2. Completar Phase 2: Foundational (`T004` - `T006`).
3. Completar Phase 3: User Story 1 (`T007` - `T011`).
4. **STOP and VALIDATE**: Verificar el funcionamiento del header flotante y la cápsula a 64px a los 300px con reversibilidad. Desplegar MVP inicial si se requiere.

### Incremental Delivery

1. Setup + Foundational → Cimientos técnicos listos.
2. User Story 1 → Header flotante y condensación en cápsula de cristal (MVP).
3. User Story 2 → Fluido viscoso interactivo en GPU, estelas, reposo y salpicaduras.
4. User Story 3 → Modo respetuoso para móviles y accesibilidad sensorial.
5. User Story 4 → Adaptabilidad cromática de temas, resiliencia y fallback < 50ms.
6. Polish → Validación cruzada contra `quickstart.md`, compuerta de 3 corridas de pruebas y verificación final de compilación.
