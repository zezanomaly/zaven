# Research & Architectural Decisions: Stacking Cards Scroll Animation

**Feature**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Domain**: Motion UX, Frontend Architecture, CSS Scroll-Driven Animations & WCAG 2.1 AA  
**Status**: Approved (Phase 0 Output)

---

## 1. Contexto y Objetivos Técnicos

El objetivo es implementar el patrón interactivo **Stacking Cards (Scroll Down to See the Effect)** en las 4 secciones clave del storefront de ZAVEN:
- **Prueba Social**: 4 tarjetas (1 presentación institucional de métricas + 3 testimonios verificados).
- **Preguntas Frecuentes (FAQ)**: 4 tarjetas temáticas apilables con 2 preguntas desplegables cada una.
- **CTA y CTA Final**: Secuencia continua de 2 tarjetas (1 de llamado al catálogo + 1 de captación VIP con formulario).

Todo bajo las restricciones inquebrantables de la Constitución de ZAVEN: **0 kB de librerías externas añadidas**, rendimiento nativo sostenido a 60 FPS en GPU, cumplimiento riguroso de WCAG 2.1 AA, resiliencia móvil y cero regresión en la suite de pruebas del proyecto.

---

## 2. Decisiones de Arquitectura e Investigación

### Decisión 1: Mecanismo de Apilamiento de Tarjetas (CSS Sticky Natural + CSS View Timeline vs. Script JS Pesado)

- **Decisión**: Utilizar una arquitectura híbrida de CSS nativo basada en **posicionamiento `position: sticky` con desfase superior progresivo (`top: calc(var(--header-height, 72px) + (var(--card-index) * var(--stack-offset-step, 24px)))`)** combinado con **CSS Scroll-Driven Animations (`view-timeline-name` y `animation-timeline`)** para la interpolación fluida de escala decreciente (`1.0` a `0.95` y piso en `0.90`), atenuación de luminosidad del 10% y sombra proyectada difusa de 16px.
- **Razón**: 
  1. `position: sticky` resuelve el anclaje físico y la jerarquía de apilamiento en el motor de renderizado del navegador sin costo en el hilo principal (*main thread*), garantizando 60 FPS continuos.
  2. Al delegar la escala y la atenuación a `animation-timeline: view()`, las transformaciones se ejecutan enteramente en la GPU (hilo del compositor), eliminando el *jank*.
  3. Para navegadores sin soporte nativo de CSS Scroll-Driven Animations (Safari anterior a v18, Firefox default), el posicionamiento sticky garantiza que el apilamiento y los bordes fanned funcionen de forma impecable como fallback sin requerir JS adicional, complementado por el despachador rAF existente en `cinematic-scroll` para modular escala.
- **Alternativas Evaluadas y Rechazadas**:
  - *Librería externa (GSAP ScrollTrigger o Framer Motion)*: Rechazada por violar el Principio III de la Constitución (añadiría entre 40 kB y 80 kB innecesarios a la carga del bundle cliente).
  - *Listener unthrottled de scroll en JS (`window.addEventListener('scroll')`)*: Rechazado por provocar caídas severas de cuadros por segundo en dispositivos móviles e invalidar el presupuesto de INP.

---

### Decisión 2: Geometría de Pista y Liberación de Scroll (Stacking Track Dimensioning)

- **Decisión**: Cada sección se encapsula en una pista de apilamiento (`.stacking-track`) cuya altura total se calcula matemáticamente en función del número de tarjetas ($N$) de la sección:
  $$\text{Height} = \text{calc}(100\text{vh} + (N - 1) \times \text{var}(--stack-travel-distance, 40\text{vh}))$$
- **Razón**:
  1. Permite un recorrido de scroll proporcional a la cantidad de capas a apilar (para 4 tarjetas en Prueba Social: $100\text{vh} + 3 \times 40\text{vh} = 220\text{vh}$; para 2 tarjetas en CTA: $100\text{vh} + 1 \times 50\text{vh} = 150\text{vh}$).
  2. Garantiza que cuando la última tarjeta alcanza su posición superior anclada, la pista se agota exactamente al llegar al borde inferior del contenedor, permitiendo que toda la pila continúe su recorrido natural hacia arriba y dé paso limpio a la siguiente sección sin bloqueos (*scroll-jacking*) ni saltos.
- **Alternativas Evaluadas y Rechazadas**:
  - *Altura fija arbitraria (e.g. 300vh para todas las secciones)*: Rechazada porque causa tiempos muertos de scroll en secciones de 2 tarjetas (CTA) o apelotona el movimiento en secciones de 4 tarjetas.

---

### Decisión 3: Adaptación Móvil y Viewport Dinámico (< 768px y Táctil)

- **Decisión**:
  1. Reducción proporcional del desfase acumulativo (*fanned offset*): en escritorio se emplea `--stack-offset-step: 24px`, mientras que en móviles (< 768px) se comprime a `--stack-offset-step: 14px` para no saturar la altura visible de la pantalla.
  2. Implementación obligatoria de unidades de altura dinámica (`min-height: 100dvh` / `100svh`) en las tarjetas y contenedores finales, impidiendo que la aparición del teclado virtual de iOS/Android desplace bruscamente la pila.
  3. Desconexión instantánea de movimiento (`:focus-within { transform: none !important; }`) ante cualquier interacción con inputs o controles.
- **Razón**: Resuelve de raíz los dos mayores problemas de UX en móvil: el agotamiento de área útil de lectura en pantallas pequeñas y la inestabilidad de layout al teclear en formularios.
- **Alternativas Evaluadas y Rechazadas**:
  - *Desactivar el apilamiento en móvil y convertir a scroll horizontal manual*: Rechazado porque el usuario solicitó expresamente la experiencia Stacking Cards en todas las resoluciones conservando la identidad del diseño.

---

### Decisión 4: Accesibilidad Universal (WCAG 2.1 AA) y Modo Estático

- **Decisión**:
  1. Bajo `@media (prefers-reduced-motion: reduce)`, todas las tarjetas anulan sus declaraciones `position: sticky`, `transform` y `animation`, presentando un flujo estático vertical tradicional (`position: relative; top: auto; transform: none; opacity: 1; margin-bottom: 24px;`).
  2. Garantía de ratio de contraste estricto mínimo de `4.5:1` (texto normal) y `3.0:1` (texto grande) sobre las cabeceras expuestas de ~24px de las tarjetas previas mediante el uso de tokens semánticos con contraste garantizado.
  3. Anillos de foco visibles (`outline: 2px solid var(--color-focus)`) con guarda perimetral de al menos 4px para impedir recortes por `overflow` o `contain: paint`.
  4. Navegación por teclado (Tab / Shift+Tab): cuando una tarjeta recibe foco, el selector `:focus-within` eleva automáticamente su `z-index` temporalmente para que el usuario siempre visualice el elemento enfocado.
- **Razón**: Asegura el 100% de cumplimiento de WCAG 2.1 AA sin excepciones.

---

### Decisión 5: Sincronización Determinista a 0ms en Enlaces Profundos (#hash)

- **Decisión**: Reutilizar y afinar la rutina `anchor-sync.ts` en el ciclo de vida de la página. Cuando la URL incluye un hash (`#drop-activo`, `#faq`, `#final-cta-showcase`) o el usuario recarga la página con scroll previo:
  1. Se inyecta temporalmente la clase `html.is-instant-scroll-sync`.
  2. Se fuerzan `animation-duration: 0.001ms !important; transition-duration: 0.001ms !important;`.
  3. Se calculan las posiciones estáticas de las tarjetas sticky inmediatamente.
  4. Se retira la clase en el siguiente frame (`requestAnimationFrame`).
- **Razón**: Elimina los parpadeos visuales (*flash of animated content*) y evita que tarjetas intermedias queden flotando o deformadas al aterrizar por deep-link.

---

## 3. Matriz de Compatibilidad Cross-Browser

| Característica Técnica | Chrome / Edge 115+ | Safari 16-17 | Safari 18+ | Firefox 115+ | Estrategia Fallback |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `position: sticky` con offsets | Nativo | Nativo | Nativo | Nativo | N/A (100% compatible) |
| CSS `animation-timeline: view()` | Nativo GPU | Fallback rAF | Nativo GPU | Fallback rAF | Degradación fluida con `raf-fallback.ts` |
| Unidades dinámicas `dvh`/`svh` | Nativo | Nativo | Nativo | Nativo | Fallback previo en `vh` |
| `prefers-reduced-motion` | Nativo | Nativo | Nativo | Nativo | N/A (100% compatible) |
| `:focus-within` grounding | Nativo | Nativo | Nativo | Nativo | N/A (100% compatible) |

---

## 4. Conclusiones y Próximos Pasos

Todas las decisiones de investigación satisfacen los 30 criterios del checklist [stacking-cards.md](./checklists/stacking-cards.md) y se alinean con la Constitución de ZAVEN. Se procede a la Fase 1: Data Model, Contratos formales y Quickstart de validación.
