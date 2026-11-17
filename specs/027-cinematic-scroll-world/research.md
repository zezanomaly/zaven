# Technical Research: Experiencia Cinemática de Scroll "Pantalla Estática, Mundo en Movimiento"

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Completed  
**Scope**: Frontend Architecture (Astro 5 + TypeScript + Modern CSS)

---

## 1. Executive Summary & Problem Space

La tienda ZAVEN (`/`) requiere una experiencia inmersiva basada en el paradigma de **"Pantalla Estática, Mundo en Movimiento"**: 4 escenas narrativas clave (Hero, Tagline Reveal, Beneficios y Cómo funciona) se anclan sucesivamente en el viewport mediante desplazamiento vertical nativo mientras su contenido evoluciona cuadro a cuadro, para finalmente retornar al flujo estándar de documento en `#drop-activo`.

Para lograr esta visión sin comprometer los estrictos principios de la **Constitución de ZAVEN v1.3.0** (simplicidad, TDD, cero duplicación, accesibilidad WCAG 2.1 AA y cero vulnerabilidades), esta investigación resuelve las incógnitas técnicas críticas:
1. Sincronización bifásica nativa de animaciones sin dependencias externas (0 kB añadidos).
2. Arquitectura de anclaje `position: sticky` con unidades dinámicas `dvh` y restauración de scroll determinista.
3. Principio de *Path Independence* y reversibilidad matemática continua ($clamp$).
4. Aislamiento táctil e interactivo del menú móvil sin recurrir a `overflow: hidden` a nivel de raíz (`FR-020`).
5. Presupuesto estricto de GPU, contención de renderizado (`contain: paint`) y auditoría a 60 FPS en DevTools.
6. Telemetría asíncrona de impacto nulo en el hilo principal (`navigator.sendBeacon`).

---

## 2. Technical Decisions & Trade-off Analysis

### 2.1. Motor de Sincronización de Animaciones: Enfoque Bifásico Nativo

- **Decision**: Implementar una estrategia de detección técnica bifásica con dos capas de ejecución:
  1. *Capa Progresiva Moderna*: CSS Scroll-driven Animations (`animation-timeline: scroll()`) declaradas en bloques `@supports (animation-timeline: scroll())` y asociadas a la clase raíz `.has-css-scroll-timeline`.
  2. *Capa de Respaldo Nativo*: Orquestador en TypeScript modular utilizando `requestAnimationFrame` (rAF) con deduplicación por frame y activación mediante `IntersectionObserver` de baja latencia bajo la clase raíz `.has-js-scroll-timeline`.
  3. *Script de Detección Temprana*: Script síncrono en `<head>` (inmune a FOUC, < 200 bytes) que evalúa `window.CSS && CSS.supports('animation-timeline', 'scroll()')` e inyecta la clase correspondiente en `document.documentElement` antes del primer paint.
- **Rationale**:
  - CSS Scroll-driven Animations descargan completamente el cálculo del progreso de animación al hilo del compositor gráfico (*Compositor Thread*), garantizando 60 FPS sostenidos incluso bajo saturación temporal del hilo principal (satisfaciendo `SC-001` e `INP ≤ 100ms`).
  - El respaldo en `requestAnimationFrame` + `IntersectionObserver` garantiza paridad visual idéntica en Firefox y Safari legados sin cargar dependencias de terceros.
  - Al aislar las transformaciones de scroll a listeners que solo se activan cuando la escena intersecta el viewport (`IntersectionObserver`), el hilo principal registra 0 ms de actividad cuando las escenas están fuera de pantalla.
- **Alternatives Considered**:
  - *Librería externa GSAP + ScrollTrigger*: Descartada categóricamente. Implica añadir > 60 kB al bundle de producción, viola la restricción dura de 0 kB de dependencias añadidas (`SC-003`, `FR-019`) y el Principio Constitucional III (KISS/YAGNI).
  - *Librería Locomotive Scroll o Lenis*: Descartada categóricamente. Implica secuestro del scroll nativo (*scroll-jacking* o emulación de inercia virtual), violando la prohibición expresa de `FR-020` y degradando la accesibilidad en tecnologías de asistencia.
  - *Solo `requestAnimationFrame` global*: Descartado como solución única. Aunque funciona en todos los navegadores, desperdicia la aceleración por hardware nativa del compositor presente en Chromium y satura innecesariamente el hilo de scripts.

---

### 2.2. Arquitectura de Anclaje de Escenas y Unidades de Viewport

- **Decision**: Estructurar cada escena cinematográfica como un contenedor compuesto por dos elementos DOM coordinados:
  ```html
  <section id="escena-track" class="cinematic-track" style="height: calc(100dvh + [travel_dvh]);">
    <div class="cinematic-sticky-frame" style="position: sticky; top: 0; height: 100dvh; contain: paint;">
      <!-- Contenido animado de la escena -->
    </div>
  </section>
  ```
  - Unidades de Viewport Dinámicas:
    - Altura física visible del marco: fijada en `100dvh` con fallback a `100vh` en navegadores antiguos (`FR-017`).
    - Recorrido de desplazamiento normativo (`Scroll Travel Distance`):
      - Hero: `40dvh` (Track total = `140dvh`).
      - Tagline Reveal: `100dvh` (Track total = `200dvh`).
      - Beneficios: `120dvh` (Track total = `220dvh`).
      - Cómo funciona: `110dvh` (Track total = `210dvh`).
  - Restauración de Scroll: Configurar `history.scrollRestoration = 'manual'` durante la carga inicial en `frontend/src/scripts/cinematic-scroll/index.ts`, re-sincronizando el estado cinemático exacto en el primer ciclo de renderizado según `window.scrollY`.
- **Rationale**:
  - `100dvh` (Dynamic Viewport Height) absorbe de manera adaptativa la presencia, colapso o despliegue de las barras de navegación en navegadores móviles (iOS Safari, Android Chrome), eliminando saltos visuales (*layout shifts*) y garantizando `CLS ≤ 0.02`.
  - El contenedor exterior (`.cinematic-track`) proporciona el riel físico sobre el que discurre el desplazamiento nativo, mientras el marco interior (`.cinematic-sticky-frame`) permanece clavado a la pantalla (`position: sticky, top: 0`) sin requerir `position: fixed` manipulado por JS.
  - Al utilizar `history.scrollRestoration = 'manual'`, un usuario que recarga la página a mitad del documento no experimenta un salto ni un fotograma congelado: el orquestador lee inmediatamente la posición de scroll y proyecta los elementos en su coordenada determinista.
- **Alternatives Considered**:
  - *Posicionamiento `fixed` dinámico con JS*: Descartado. Requiere manipular estilos en línea (`top`, `position`) en el listener de scroll, provocando parpadeos (*jitter*), layout thrashing y rotura ante navegación por teclado.
  - *Uso de `100vh` tradicional*: Descartado. `100vh` en navegadores móviles modernos ignora el tamaño dinámico de la barra de direcciones, provocando que los botones inferiores queden ocultos o recortados al cargar la página.

---

### 2.3. Cinemática Determinista, Reversibilidad y Path Independence

- **Decision**: Modelar todo el comportamiento visual y espacial de las escenas mediante una función pura de interpolación sin estado mutable unidireccional (*Path Independence*):
  $$\text{scrollProgress} = \text{clamp}\left(\frac{\text{scrollY} - \text{sceneStartY}}{\text{sceneEndY} - \text{sceneStartY}}, 0.0, 1.0\right)$$
  Donde:
  $$\text{clamp}(x, \min, \max) = \max(\min, \min(x, \max))$$
  - Todas las propiedades derivadas (opacidad, escalamiento, traslación horizontal/vertical, rotación axial $Y$, y avance de la línea central de 2px) se calculan en función unívoca de $\text{scrollProgress}$.
  - Prohibición absoluta de variables de retención como `hasPlayed = true` o animaciones CSS CSS-keyframes de disparo único (`animation-fill-mode: forwards`) en las fases cinemáticas de scroll.
- **Rationale**:
  - Garantiza reversibilidad matemática simétrica: si el usuario sube el scroll (desplazamiento ascendente/reverso), los elementos desandan su trayectoria y opacidad exactamente por el mismo camino geométrico que recorrieron al descender.
  - Garantiza independencia de la velocidad: tanto un scroll milimétrico pausado como un movimiento rápido de trackpad (*fling*) producen exactamente el mismo cuadro visual para un `scrollY` dado, evitando elementos "a medio camino" o desfasados (`FR-027`).
- **Alternatives Considered**:
  - *Disparadores con clases CSS tipo `.is-visible`*: Descartados para las secuencias cinemáticas de scroll. Los disparadores binarios no permiten retroceder de manera continua y destruyen la sensación de "manivela analógica" del mundo en movimiento.

---

### 2.4. Aislamiento del Menú Móvil sin `overflow: hidden` en Raíz

- **Decision**: Para dar cumplimiento simultáneo a `FR-014` y `FR-020` (que prohíbe terminantemente aplicar `overflow: hidden` a `html` o `body`):
  1. El Cajón del Menú Móvil se monta en Layer 6 (`z-index: 60`) con fondo opaco sólido `var(--color-canvas-base)`.
  2. El Telón de Fondo (*backdrop overlay*) se monta en Layer 5 (`z-index: 55`) con las reglas CSS:
     ```css
     touch-action: none;
     overscroll-behavior: contain;
     ```
  3. Cuando el menú móvil cambia a estado abierto (`aria-expanded="true"`):
     - El script del menú inyecta temporalmente `pointer-events: none` y el atributo HTML estándar `inert="true"` en los contenedores de las 4 escenas cinemáticas subyacentes (`#hero-cinematic`, `#tagline-reveal`, `#beneficios-showcase`, `#como-funciona-showcase`).
     - Al cerrarse el menú (`aria-expanded="false"`), se remueve el atributo `inert` y se restablece `pointer-events: auto`.
- **Rationale**:
  - `inert` desactiva de forma nativa e integral la interacción del puntero, el foco por teclado y la accesibilidad para lectores de pantalla en los elementos de fondo, cumpliendo la especificación HTML5 estándar.
  - Al no aplicar `overflow: hidden` en `<html>` o `<body>`, la física de scroll del navegador jamás se resetea ni se produce el temido salto de barra de scroll (*layout shift* por desaparición del scrollbar nativo).
- **Alternatives Considered**:
  - *Bloqueo de scroll tradicional vía `document.body.style.overflow = 'hidden'`*: Rechazado tajantemente. Viola el requerimiento explícito `FR-020`, resetea la posición de scroll en ciertos navegadores móviles y altera la física del sistema.
  - *Event listeners con `e.preventDefault()` en `touchmove`*: Rechazado tajantemente. Viola `FR-020` e introduce severas penalizaciones de rendimiento en el hilo de scroll (*passive event listener violation*).

---

### 2.5. Estratificación Estricta de Capas (`z-index`) y Composición GPU

- **Decision**: Codificar la Matriz Normativa de Capas de Apilamiento de `FR-028` en tokens centralizados de CSS:
  - **Layer 0 (`z-index: 0`)**: Flujo de documento normal (`document flow`, `#drop-activo`, FAQ, Footer).
  - **Layer 1 (`z-index: 10` a `13`)**: Marcos sticky fijos de escenas (`#hero-cinematic` = 10, `#tagline-reveal` = 11, `#beneficios-showcase` = 12, `#como-funciona-showcase` = 13).
  - **Layer 2 (`z-index: 40`)**: Encabezado en estado transparente sobre Hero (`scrollY = 0`).
  - **Layer 3 (`z-index: 45`)**: Encabezado en estado scrolled (`scrollY > 50px`) con `backdrop-filter: blur(12px)`.
  - **Layer 4 (`z-index: 50`)**: Skip-Link accesible (`.skip-link`) enfocado por teclado.
  - **Layer 5 (`z-index: 55`)**: Backdrop del menú móvil (`touch-action: none`).
  - **Layer 6 (`z-index: 60`)**: Drawer del menú móvil.
  - Para la optimización de GPU:
    - Aplicar `contain: paint` en los marcos fijos `.cinematic-sticky-frame`.
    - Promover `will-change: transform, opacity` únicamente en los elementos en movimiento activo mientras intersectan la pantalla, liberándolos a `will-change: auto` al salir o reposar, limitando a un máximo de 4 las capas compuestas simultáneas en GPU.
- **Rationale**:
  - Erradica los valores arbitrarios de `z-index` (como `9999` o `1000`) previniendo colisiones visuales entre el modal de menú, el header flotante y las tarjetas con perspectiva tridimensional de Beneficios.
  - Mantener como máximo 4 capas activas en GPU previene sobrecarga de memoria de texturas VRAM y fugas térmicas en dispositivos de gama media/baja.
- **Alternatives Considered**:
  - *Dejar el apilamiento al orden natural del DOM*: Descartado. Provoca que el Header desaparezca detrás de las escenas sticky posteriores que tienen transformaciones 3D (`perspective` crea un nuevo stacking context).

---

### 2.6. Telemetría Asíncrona sin Impacto en el Hilo de Renderizado

- **Decision**: Implementar el transporte de eventos analíticos (`cta_click` y milestones de `scroll_depth` al 25%, 50%, 75%, 100%) mediante la API `navigator.sendBeacon`:
  ```typescript
  export function dispatchTelemetry(payload: TelemetryPayload): void {
    const data = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/api/v1/telemetry', data);
      return;
    }
    // Fallback no bloqueante
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(() => {
        fetch('/api/v1/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: data,
          keepalive: true,
        }).catch(() => {/* fail-silent */});
      });
      return;
    }
    // Fallback estándar
    fetch('/api/v1/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: data,
      keepalive: true,
    }).catch(() => {/* fail-silent */});
  }
  ```
- **Rationale**:
  - `navigator.sendBeacon` encola la petición directamente en el subsistema de red del navegador, ejecutándose de forma 100% asíncrona fuera del hilo de Javascript.
  - Garantiza **0 ms de bloqueo** en el hilo principal de renderizado (`SC-001`), evitando que la emisión de eventos de scroll genere micro-pausas (*jank* o *frame drops*).
- **Alternatives Considered**:
  - *Llamadas síncronas o `fetch` regular en el listener de scroll*: Rechazado terminantemente. Introduce contención de red y consumo de CPU en el bucle crítico de renderizado.

---

## 3. Best Practices & Reference Patterns

| Dominio | Patrón Adoptado | Regla Constitucional / Requisito |
|---|---|---|
| **Animación CSS** | `@supports (animation-timeline: scroll())` con view timelines progresivas. | `FR-031`, `SC-003`, Cero dependencias externas. |
| **Degradación JS** | `requestAnimationFrame` + `IntersectionObserver` con paso de tiempo $t$. | `FR-031`, Principio III (Simplicidad). |
| **Accesibilidad** | `prefers-reduced-motion: reduce` anula sticky a 0ms; `aria-hidden` en visual Tagline y texto completo en `.visually-hidden`. | `FR-015`, `FR-023`, `SC-004`, WCAG 2.1 AA. |
| **Responsive** | Matriz diferenciando viewport y puntero coarse (`pointer: coarse` anula 3D y micro-parallax). | `FR-016`, `FR-026`. |
| **Teclado / Foco** | Skip-link en Layer 4 a `#drop-activo`; `element.scrollIntoView({ block: 'center', behavior: 'smooth' })`. | `FR-029`, `SC-005`. |
| **Telemetría** | `navigator.sendBeacon` asíncrono con payload tipado y sin PII. | `FR-022`, `FR-032`, Principio IV. |

---

## 4. Conclusion & Next Steps

Todas las incógnitas y decisiones técnicas quedan resueltas y justificadas sin recurrir a ninguna dependencia de terceros, alineándose al 100% con la Constitución v1.3.0 y la especificación funcional aprobada. Se procede a la **Phase 1: Design & Contracts**.
