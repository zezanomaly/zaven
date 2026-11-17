# Tasks: Rediseño Inmersivo de Drop Gallery (Storefront ZAVEN)

**Input**: Design documents from `specs/021-immersive-drop-gallery/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Tests**: Se incluyen pruebas automatizadas en Vitest conforme al Principio Constitucional §II (Test-First & Verificación Empírica).  
**Organization**: Tareas agrupadas por historia de usuario para permitir ejecución, prueba y entrega incremental e independiente.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización del entorno, instalación de dependencias 3D y configuración de contratos TypeScript.

- [X] T001 Añadir dependencias `three` (^0.170.0) y `@types/three` a `frontend/package.json` y verificar resolución en `frontend/`
- [X] T002 [P] Configurar soporte de resolución de módulos y tipos para Three.js en `frontend/tsconfig.json`
- [X] T003 [P] Replicar y validar contratos de tipos e interfaces en `frontend/src/scripts/drop-gallery/types.ts` basados en `specs/021-immersive-drop-gallery/contracts/drop-gallery-types.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal crítica (almacén de estado en `sessionStorage`, detector WebGL Singleton y contenedor visual base) que bloquea el desarrollo de las historias de usuario.

- [X] T004 [P] Crear el andamiaje inicial de la suite de pruebas unitarias en `frontend/src/tests/drop-gallery.test.ts`, configurando stubs y mocks deterministas para WebGL (`HTMLCanvasElement.prototype.getContext('webgl')`), `IntersectionObserver`, `requestAnimationFrame` y `cancelAnimationFrame` en entorno JSDOM
- [X] T005 Implementar el detector de capacidades WebGL y el patrón Singleton para la instancia de `WebGLRenderer` en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T006 [P] Implementar el almacén de estado reactivo y algoritmo de selección pseudoaleatoria determinista persistida en `sessionStorage` (`zaven:drop_gallery_selection`) en `frontend/src/scripts/drop-gallery/state.ts`
- [X] T007 [P] Construir la estructura CSS del contenedor de recorrido (*track*) de `600vh` (`600svh` en móvil), posicionamiento *sticky* e integración de tokens de la paleta Luxury (`#0D0C0B`, `#C4A672`) en `frontend/src/components/public/DropGallery.astro`

**Checkpoint**: Base compartida lista. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Recorrido inmersivo del pasillo tridimensional (Priority: P1) 🎯 MVP

**Goal**: Permitir al visitante recorrer visualmente un pasillo 3D guiado por el scroll vertical, revelando las colecciones activas a izquierda y derecha con sensación realista de perspectiva y profundidad, con desanclaje (*unpinning*) natural al final.

**Independent Test**: Cargar la página de inicio, hacer scroll sobre la sección `#drop-activo` y verificar que la cámara avanza suavemente por el pasillo en el eje Z ($5.0 \to -18.0$) a 60 FPS estables y libera el scroll global al final del recorrido.

### Tests for User Story 1 🧪
- [X] T008 [P] [US1] Pruebas unitarias para el mapeo cinemático de scroll vertical $[0.0, 1.0] \to Z [5.0, -18.0]$ y cálculo de coordenadas espaciales ($X=\pm 2.0$, $Y=2.25$, separación $Z=2.15\text{m}$) en `frontend/src/tests/drop-gallery.test.ts`

### Implementation for User Story 1
- [X] T009 [US1] Construir la geometría tridimensional del pasillo (suelo de 1.0m de ancho texturizado a lo largo de 23.0m, rieles superiores dorados, perchas suspendidas e iluminación cálida con niebla volumétrica de $5.0\text{m} \to 24.0\text{m}$) en `frontend/src/scripts/drop-gallery/aisle.ts`
- [X] T010 [US1] Implementar el cálculo y amortiguación de scroll pasivo cinemático con desanclaje (*unpinning*) al 100% de progreso en `frontend/src/scripts/drop-gallery/interaction.ts`
- [X] T011 [US1] Acoplar la cinemática de cámara lineal y el bucle de renderizado `requestAnimationFrame` en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T012 [US1] Conectar el canvas Three.js con los atributos de datos de colecciones SSG pre-renderizadas en `frontend/src/components/public/DropGallery.astro`, retirando el import y renderizado legacy de `ProductCard.astro`

**Checkpoint**: User Story 1 completada y funcional como primer incremento verificable.

---

## Phase 4: User Story 2 - Representación visual auténtica y aleatoria por colección (Priority: P1)

**Goal**: Garantizar que cada posición del pasillo exhiba una pieza real representativa de cada colección de ZAVEN, optimizada en Cloudinary, estable en `sessionStorage` y cargada diferidamente según la proximidad de la cámara.

**Independent Test**: Navegar repetidamente por el pasillo en la misma pestaña y comprobar que la imagen elegida por colección no muta ni parpadea, conserva su relación de aspecto original (ajuste proporcional contenedor *aspect-fit* de 1.85m x 1.85m), y solo descarga texturas cuando la cámara está a $Z \le 8.0\text{m}$.

### Tests for User Story 2 🧪
- [X] T013 [P] [US2] Pruebas unitarias para el algoritmo de ajuste proporcional contenedor (*aspect-fit* sobre plano de 1.85m x 1.85m), la estabilidad en `sessionStorage` y la generación de URLs de Cloudinary con `f_auto,q_auto:good,w_1024,h_1024,c_limit` en `frontend/src/tests/drop-gallery.test.ts`

### Implementation for User Story 2
- [X] T014 [P] [US2] Implementar el cargador de texturas de Cloudinary con transformaciones de compresión moderna (WebP/AVIF prioritario), tope de DPR a 2.0 y material neutro institucional de respaldo (#14120F con borde latón) ante timeout de 4.0s en `frontend/src/scripts/drop-gallery/textures.ts`
- [X] T015 [US2] Implementar la carga diferida espacial (*spatial lazy loading*) para solicitar texturas únicamente cuando la distancia longitudinal de cámara sea $\le 8.0\text{m}$ en el eje Z con búfer de precarga de 2 colecciones en `frontend/src/scripts/drop-gallery/textures.ts`
- [X] T016 [US2] Integrar los planos tridimensionales de las prendas representativas en las perchas del pasillo con mapeo UV proporcional en `frontend/src/scripts/drop-gallery/aisle.ts`

**Checkpoint**: User Stories 1 y 2 integradas; pasillo tridimensional con prendas reales optimizadas y persistencia estable.

---

## Phase 5: User Story 3 - Enfoque interactivo y ficha descriptiva de la colección (Priority: P1)

**Goal**: Permitir al usuario hacer clic o tocar una colección para enfocarla en el centro del pasillo ($X: 0.0, Y: 1.15, Z: -1.0$) en $< 400\text{ms}$, atenuar el fondo al 30% y desplegar una ficha informativa con enlace a `/colecciones/[slug]`, controles secuenciales y cierre coordinado.

**Independent Test**: Hacer clic sobre cualquier elemento del pasillo: la pieza se desplaza suavemente al centro, se atenúan las demás colecciones, se despliega la ficha informativa lateral/inferior, se bloquea el scroll y el botón principal conduce a `/colecciones/[slug]`.

### Tests for User Story 3 🧪
- [X] T017 [P] [US3] Pruebas unitarias para las transiciones de estado de la ficha informativa, curva de aceleración `cubic-bezier(0.16, 1, 0.3, 1)`, atenuación al 70% de opacidad y deshabilitación en extremos de controles secuenciales en `frontend/src/tests/drop-gallery.test.ts`

### Implementation for User Story 3
- [X] T018 [US3] Implementar la detección de puntero por trazado de rayos (*raycasting*) sobre los colisionadores de perchas y prendas en `frontend/src/scripts/drop-gallery/interaction.ts`
- [X] T019 [US3] Implementar la animación de enfoque tridimensional hacia coordenadas relativas $(0.0, 1.15, -1.0)$ y atenuación lumínica/opacidad al 0.3 en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T020 [US3] Construir la lógica de la ficha informativa modal, bloqueo de scroll corporal (*body scroll lock*), navegación secuencial acotada (botones 'Anterior' y 'Siguiente') y gestión de cierre por botón 'X', tecla `Escape`, clic exterior y gesto *swipe down* $\ge 40\text{px}$ en `frontend/src/scripts/drop-gallery/drawer.ts`
- [X] T021 [US3] Estructurar el markup HTML accesible de la ficha informativa flotante (escritorio ancho $\ge 1024\text{px}$) y panel inferior (*bottom sheet* móvil ancho $< 820\text{px}$) en `frontend/src/components/public/DropGallery.astro`

**Checkpoint**: User Stories 1, 2 y 3 completadas. Núcleo P1 del rediseño inmersivo 100% interactivo.

---

## Phase 6: User Story 4 - Navegación accesible, controles de teclado y soporte táctil (Priority: P2)

**Goal**: Brindar conformidad WCAG 2.1 AA garantizando marcadores laterales accesibles (`role="tablist"` / `role="tab"`), navegación integral por teclado, áreas de contacto táctil $\ge 44\text{px}$, directiva `touch-action: pan-y` y saltos instantáneos de 0ms para `prefers-reduced-motion`.

**Independent Test**: Recorrer la galería únicamente con teclado (`Tab`, flechas, `Enter`, `Escape`), verificar el contraste del anillo `:focus-visible` ($\ge 3:1$), la trampa de foco en la ficha modal y la supresión de interpolaciones graduales con `prefers-reduced-motion` activo.

### Tests for User Story 4 🧪
- [X] T022 [P] [US4] Pruebas unitarias para la navegación por teclado (`Tab`, flechas de dirección, `Enter`, `Escape`), anuncios en región viva accesible (`aria-live="polite"`) y conmutación a saltos de 0ms con `prefers-reduced-motion` en `frontend/src/tests/drop-gallery.test.ts`

### Implementation for User Story 4
- [X] T023 [US4] Implementar marcadores laterales interactivos con `role="tablist"` y `role="tab"`, etiquetas descriptivas, áreas de contacto mínimas de 44px x 44px y navegabilidad completa con flechas de dirección en `frontend/src/scripts/drop-gallery/interaction.ts`
- [X] T024 [US4] Implementar trampa de foco accesible, roles semánticos (`role="dialog"`, `aria-modal="true"`) y región viva (`aria-live="polite"`) para anuncios a lectores de pantalla en `frontend/src/scripts/drop-gallery/drawer.ts`
- [X] T025 [US4] Añadir detección de la media query `prefers-reduced-motion` para anular interpolaciones de cámara y ejecutar saltos directos instantáneos (duración 0ms) en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T026 [US4] Configurar directiva CSS `touch-action: pan-y`, detectores pasivos de gestos táctiles y anillo de foco visible (`:focus-visible` de 2px en `--accent` con offset de 4px) en `frontend/src/components/public/DropGallery.astro`

**Checkpoint**: Accesibilidad universal WCAG 2.1 AA y controles de asistencia plenamente operativos.

---

## Phase 7: User Story 5 - Resiliencia, fallback sin WebGL y rendimiento controlado (Priority: P2)

**Goal**: Implementar la suspensión de renderizado cuando la galería queda fuera del viewport o la pestaña pasa a segundo plano, destrucción limpia de recursos al desmontar la vista, degradación dinámica de FPS y cuadrícula editorial 2D accesible si WebGL no está disponible.

**Independent Test**: Deshabilitar WebGL en el navegador y comprobar la renderización inmediata de la cuadrícula alternativa accesible; verificar en DevTools que el consumo de CPU baja a $< 2\%$ al dejar de ver la galería o minimizar la pestaña y que se reactiva en $< 16\text{ms}$ al regresar.

### Tests for User Story 5 🧪
- [X] T027 [P] [US5] Pruebas unitarias para la detección de soporte WebGL, suspensión del bucle ante eventos de visibilidad (`visibilitychange`), degradación dinámica a DPR 1.0 si FPS $< 24$ por $> 2\text{s}$ y liberación total de recursos vía `dispose()` en `frontend/src/tests/drop-gallery.test.ts`

### Implementation for User Story 5
- [X] T028 [US5] Implementar el componente y cuadrícula editorial bidimensional accesible (1 columna móvil, 2 columnas tableta, 3 columnas escritorio) con tarjetas sobrias de colección (fondo `#14120F` y borde latón) en `frontend/src/scripts/drop-gallery/fallback.ts`, completamente desacopladas de `ProductCard.astro`
- [X] T029 [US5] Configurar `IntersectionObserver` (con margen `rootMargin: '50px'`) y escuchador de `visibilitychange` (`document.visibilityState === 'hidden'`) para suspender el bucle de animación y reactivarlo en $< 16\text{ms}$ sin parpadeos en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T030 [US5] Implementar la desconexión total de detectores de eventos sobre `window` y `document` (`scroll`, `resize`, `keydown`, `touch*`, `pointer*`) y destrucción limpia de geometrías, materiales, texturas y contexto WebGL para eventos `disconnectedCallback`, `astro:before-swap` y `pagehide` en `frontend/src/scripts/drop-gallery/engine.ts`
- [X] T031 [US5] Implementar el monitor de tasa de cuadros en tiempo real con degradación dinámica visual automática (DPR a 1.0 y desactivación de sombras secundarias ante caídas sostenidas $< 24\text{ FPS}$ por $> 2\text{s}$) y techo estricto de VRAM a 64MB en `frontend/src/scripts/drop-gallery/engine.ts`

**Checkpoint**: Resiliencia técnica completa, modo alternativo 2D y prevención garantizada de fugas de memoria.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Integración de scripts modulares, telemetría de interacción, verificación de Core Web Vitals y validación de escenarios de extremo a extremo.

- [X] T032 [P] Cablear el punto de entrada principal `frontend/src/scripts/drop-gallery/index.ts` e inicializar la experiencia en el ciclo de hidratación de `frontend/src/components/public/DropGallery.astro`
- [X] T033 [P] Conectar los eventos de telemetría de interacción (clics en perchas, selección de colección, apertura de ficha) con la capa `dataLayer` en `frontend/src/scripts/drop-gallery/interaction.ts`
- [X] T034 Ejecutar la validación completa de los 7 escenarios empíricos documentados en `specs/021-immersive-drop-gallery/quickstart.md`
- [X] T035 Ejecutar la suite completa de pruebas unitarias y de integración (`npm test` en `frontend/`) validando cero regresiones en los tests existentes y 100% de cobertura en la galería 3D

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T003)"] --> Foundational["Phase 2: Foundational (T004-T007)"]
    Foundational --> US1["Phase 3: User Story 1 - Recorrido 3D (T008-T012)"]
    Foundational --> US2["Phase 4: User Story 2 - Prendas y Texturas (T013-T016)"]
    US1 & US2 --> US3["Phase 5: User Story 3 - Enfoque y Ficha (T017-T021)"]
    US3 --> US4["Phase 6: User Story 4 - Accesibilidad WCAG (T022-T026)"]
    US3 --> US5["Phase 7: User Story 5 - Resiliencia y 2D Fallback (T027-T031)"]
    US4 & US5 --> Polish["Phase 8: Polish & Cross-Cutting (T032-T035)"]
```

### User Story Dependencies

- **User Story 1 (P1)**: Depende de Phase 2 (Foundational). Bloquea la escena visual base del pasillo.
- **User Story 2 (P1)**: Depende de Phase 2 (Foundational). Puede desarrollarse en paralelo con US1; se integra sobre los rieles de US1.
- **User Story 3 (P1)**: Depende de que US1 y US2 estén completadas para enfocar las piezas reales en el espacio 3D.
- **User Story 4 (P2)**: Depende de US3 para incorporar la navegación accesible sobre la escena y la ficha informativa.
- **User Story 5 (P2)**: Depende de US3 para gobernar el ciclo de vida, suspensión y el modo alternativo 2D de la galería.

---

## Parallel Opportunities

```bash
# Oportunidades paralelas en Setup (Fase 1):
Task T002: "Configurar soporte de resolución de módulos y tipos para Three.js en frontend/tsconfig.json"
Task T003: "Replicar y validar contratos de tipos e interfaces en frontend/src/scripts/drop-gallery/types.ts"

# Oportunidades paralelas en Foundational (Fase 2):
Task T004: "Crear el andamiaje inicial de la suite de pruebas unitarias en frontend/src/tests/drop-gallery.test.ts"
Task T006: "Implementar el almacén de estado reactivo y algoritmo de selección pseudoaleatoria en frontend/src/scripts/drop-gallery/state.ts"
Task T007: "Construir la estructura CSS del contenedor de recorrido en frontend/src/components/public/DropGallery.astro"

# Oportunidades paralelas entre User Stories (tras completar US1 y US2):
Desarrollador A: User Story 4 (Accesibilidad y Controles de Teclado - T022 a T026)
Desarrollador B: User Story 5 (Resiliencia, Suspensión y Fallback 2D - T027 a T031)
```

---

## Implementation Strategy

### MVP First (User Stories 1, 2 y 3)
1. Completar **Fase 1: Setup** (T001 a T003).
2. Completar **Fase 2: Foundational** (T004 a T007).
3. Implementar **Fase 3: User Story 1** (T008 a T012) -> Validar recorrido cinemático de cámara a 60 FPS.
4. Implementar **Fase 4: User Story 2** (T013 a T016) -> Validar selección determinista y carga espacial de texturas.
5. Implementar **Fase 5: User Story 3** (T017 a T021) -> Validar animación de enfoque y ficha informativa lateral.
6. **Validación MVP**: En este punto, el pasillo 3D es 100% operativo y comercialmente interactivo.

### Incremental Delivery (P2 & Polish)
7. Incorporar **Fase 6: User Story 4** (T022 a T026) -> Conformidad de accesibilidad universal WCAG 2.1 AA y reducción de movimiento.
8. Incorporar **Fase 7: User Story 5** (T027 a T031) -> Resiliencia, fallback 2D y ahorro de energía en reposo.
9. Ejecutar **Fase 8: Polish** (T032 a T035) -> Integración final, telemetría y suite completa de pruebas.

---

## Notes
- Cada tarea sigue estrictamente el formato de lista de verificación con ID secuencial (`T001` a `T035`), indicador paralelo opcional `[P]`, etiqueta de historia de usuario `[USx]` y ruta de archivo concreta.
- Las pruebas unitarias preceden a la implementación en cada fase de historia de usuario conforme a la disciplina Test-First (Constitución §II).
- Cero dependencias innecesarias añadidas; Three.js puro consumido de forma modular.
