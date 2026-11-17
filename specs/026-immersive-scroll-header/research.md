# Research & Architectural Decisions: Experiencia de Scroll Inmersiva y Header Flotante

**Feature**: `026-immersive-scroll-header` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

---

## Decision 1: Sincronización de Scroll y Throttling mediante `requestAnimationFrame`

### Contexto
El Storefront de ZAVEN requiere responder al desplazamiento vertical del usuario para alternar el estado del Header (a los 50px), actualizar el parallax de la imagen del Hero (15%), los iconos de beneficios (5%), los números de paso (10%) y el trazado de la línea de progreso vertical en "Cómo funciona".

### Decisión
Implementar un despachador de eventos de scroll centralizado y reactivo con detectores pasivos (`{ passive: true }`) acoplado al bucle de refresco nativo del navegador mediante `window.requestAnimationFrame` (RAF).

```typescript
let ticking = false;
let lastScrollY = window.scrollY;

function onScroll() {
  lastScrollY = window.scrollY;
  if (!ticking) {
    window.requestAnimationFrame(() => {
      updateParallax(lastScrollY);
      updateHeaderState(lastScrollY);
      updateProgressLine(lastScrollY);
      ticking = false;
    });
    ticking = true;
  }
}

window.addEventListener('scroll', onScroll, { passive: true });
```

### Racional
1. **Presupuesto de 60 FPS (<16.6ms por frame)**: La bandera `ticking` garantiza que nunca se encolen múltiples cálculos dentro del mismo ciclo de refresco de pantalla, desacoplando la frecuencia de emisión del hardware del puntero del renderizado visual.
2. **Listeners Pasivos (`passive: true`)**: Informa al motor del navegador que el listener nunca llamará a `preventDefault()`, permitiendo que el hilo del compositor ejecute el desplazamiento inercial sin esperar al hilo principal (*zero-jank scrolling*).
3. **Cero dependencias**: No requiere librerías externas de suavizado (Lenis, Locomotive) ni añade peso al paquete de cliente.

### Alternativas Consideradas
- **CSS Scroll-Driven Animations (`animation-timeline: scroll()`)**: Descartado debido a que la compatibilidad en Safari y Firefox es incompleta o requiere flags experimentales en versiones estables.
- **Scroll listener tradicional con `setTimeout` o `debounce`**: Descartado porque introduce desfase perceptible (*lag*) y saltos visuales incongruentes con la tasa de refresco del monitor.
- **Librerías de scroll (GSAP ScrollTrigger / Lenis)**: Descartadas por la prohibición estricta de 0 kB en dependencias externas (FR-017, SC-005) y la regla KISS de la Constitución de ZAVEN.

---

## Decision 2: Mecanismo de Renderizado de la Línea de Progreso Vertical en HowItWorks

### Contexto
La sección "Cómo funciona" precisa conectar visualmente los tres pasos (01, 02, 03) mediante una línea vertical que se dibuja sincronizada al scroll y alcanza el 100% al entrar el paso 03 en el viewport.

### Decisión
Utilizar un pseudo-elemento CSS (`.how-grid::before` o `.progress-line-track::after`) anclado en el eje central de la cuadrícula, cuyo trazado se manipula exclusivamente mediante la propiedad de aceleración por GPU `transform: scaleY()` gobernada por una propiedad CSS reactiva (`--scroll-progress` de 0.0 a 1.0) con `transform-origin: top center`.

```css
.how-grid {
  position: relative;
}

.how-grid::before {
  content: '';
  position: absolute;
  top: 40px;
  bottom: 40px;
  left: 50%;
  width: 2px;
  background-color: var(--color-border-subtle);
  transform-origin: top center;
  transform: scaleY(var(--scroll-progress, 0));
  transition: transform 100ms linear;
  will-change: transform;
}
```

### Racional
1. **Rendimiento GPU Absoluto**: `transform: scaleY()` opera en la fase de composición de la GPU, sin provocar re-cálculo de estilos (*recalculate style*), ni re-maquetado (*layout/reflow*), ni repintado (*paint*), a diferencia de animar `height`.
2. **Cero Sobrecoste en el DOM**: Elimina la necesidad de inyectar nodos `<svg>` inline o divs anidados, manteniendo el marcado HTML semántico y limpio.
3. **Control Matemático Simple**: El cálculo de `--scroll-progress` se normaliza entre `[0, 1]` en función de la posición del contenedor respecto al viewport mediante `getBoundingClientRect()` calculado en el RAF.

### Alternativas Consideradas
- **`<svg>` inline con `stroke-dashoffset`**: Descartado porque requiere inyectar elementos vectoriales en el DOM, calcular longitudes con `getTotalLength()` y sincronizar eventos de redimensionamiento de ventana (*resize*) que inducen reflows costosos.
- **Animación de `height: 0% -> 100%`**: Descartado taxativamente porque animar la propiedad de dimensión geométrica `height` desencadena ciclos masivos de Layout Thrashing en cada frame de scroll.

---

## Decision 3: Ciclo de Vida y Limpieza de Promoción de Capas GPU (`will-change`)

### Contexto
El uso indiscriminado o permanente de `will-change` en múltiples elementos de la página puede provocar agotamiento de memoria VRAM en la GPU, creación excesiva de capas de composición (*layer explosion*) y degradación en dispositivos móviles.

### Decisión
Establecer una política estricta de ciclo de vida para `will-change: transform, opacity`:
1. **Activación Just-in-Time**: Se asigna la clase `.is-animating` (que porta `will-change: transform, opacity`) únicamente cuando el elemento entra en la zona de activación o en el momento previo al inicio de la transición.
2. **Remoción Determinista**: Se escucha el evento nativo `transitionend` en el elemento; una vez completada la animación, se retira la clase `.is-animating`, devolviendo la propiedad a `will-change: auto`.
3. **Gestión en Observadores**: En animaciones gobernadas por `IntersectionObserver` que operan una única vez, se desvincula el nodo (`observer.unobserve(target)`) y se remueve `will-change` tras la duración máxima estipulada (ej. `setTimeout` de seguridad o `transitionend`).

```typescript
function attachLayerCleanup(el: HTMLElement) {
  el.classList.add('is-animating');
  el.addEventListener(
    'transitionend',
    () => {
      el.classList.remove('is-animating');
    },
    { once: true }
  );
}
```

### Racional
1. **Estabilidad de Memoria**: Libera la memoria de texturas en GPU tan pronto los elementos alcanzan su estado de reposo definitivo.
2. **Cumplimiento Contractual**: Satisface el requisito no negociable de la especificación técnica (FR-017, CHK027).

### Alternativas Consideradas
- **`will-change` permanente en CSS**: Descartado por el riesgo de *layer explosion* que afecta negativamente el rendimiento de desplazamiento en navegadores móviles.
- **Sin `will-change`**: Descartado porque en pantallas de alta densidad (Retina) la promoción tardía a GPU durante el scroll puede ocasionar micro-tirones (*jank*) de 1 o 2 frames.

---

## Decision 4: Estrategia de Transición y Fallback de Transparencia del Header

### Contexto
El Header debe nacer transparente sobre el Hero (`scrollY = 0`) y adquirir un respaldo semitransparente al 85% de opacidad (`color-mix`) con borde inferior y sombra al cruzar `scrollY > 50px`, manteniendo contraste WCAG AA tanto en Dark Mode (`#111110`) como en Light Mode (`#F3EEE5`).

### Decisión
Utilizar la función CSS estándar `color-mix(in srgb, var(--color-canvas-base) 85%, transparent)` combinada con una regla en cascada `@supports` para proveer compatibilidad universal:

```css
.public-header.is-floating {
  position: sticky;
  top: 0;
  z-index: 50;
  background-color: transparent;
  border-bottom: 1px solid transparent;
  box-shadow: none;
  transition: background-color 250ms ease, border-color 250ms ease, box-shadow 250ms ease;
}

.public-header.is-floating.is-scrolled {
  /* Fallback para navegadores antiguos sin color-mix */
  background-color: var(--color-canvas-base);
  border-bottom: 1px solid var(--color-border-subtle);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}

@supports (background-color: color-mix(in srgb, red 50%, blue)) {
  .public-header.is-floating.is-scrolled {
    background-color: color-mix(in srgb, var(--color-canvas-base) 85%, transparent);
  }
}
```

### Racional
1. **Respeto a Tokens Semánticos**: Al alimentarse de `var(--color-canvas-base)`, reacciona instantáneamente a la conmutación de tema (`data-theme="dark"` / `data-theme="light"`) sin código JavaScript adicional.
2. **Legibilidad Garantizada**: En navegadores sin soporte, la degradación a fondo sólido 100% opaco antepone la legibilidad y el contraste WCAG AA sobre el efecto cosmético.
3. **Evita la trampa de `opacity` en el contenedor**: Modificar `opacity` en `.public-header` volvería translúcidos los enlaces de texto y el logotipo, reduciendo el contraste a niveles inadmisibles. `color-mix` solo altera la superficie de fondo.

### Alternativas Consideradas
- **`backdrop-filter: blur(8px)` permanente**: Descartado para el estado reposo porque introduce artefactos visuales sobre la imagen del Hero. En estado scrolled, el fondo al 85% aporta suficiente contraste sin el costo térmico de GPU del blur continuo.
- **Valores hexadecimales con canal alfa `#111110D9`**: Descartado porque rompe la centralización de tokens CSS y no conmuta limpiamente con el tema claro (`#F3EEE5`).

---

## Decision 5: Coordinación de Media Queries para Desconexión de Parallax

### Contexto
Los efectos de desplazamiento parallax (Hero al 15%, iconos al 5%, números al 10%) consumen ciclos de cálculo y pueden provocar mareo o degradación en dispositivos táctiles o móviles.

### Decisión
Desconectar los cálculos de parallax en JavaScript combinando dos barreras:
1. **Barrera en CSS**: Reglas `@media ((hover: none) and (pointer: coarse)), (max-width: 1023px)` que fuerzan `transform: none !important`.
2. **Barrera en JavaScript**: Evaluación de `window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)')`. Si no cumple, el listener de scroll desactiva completamente las funciones de cálculo de parallax.
3. **Accesibilidad Obligatoria**: Si `prefers-reduced-motion: reduce` está activo, se cortocircuita de inmediato todo bucle de transformación cinética (0ms, saltos directos a estado visible).

### Racional
- **Ahorro de batería y CPU**: En dispositivos móviles no se ejecuta una sola línea de cálculo de parallax durante el scroll.
- **Cumplimiento WCAG**: Pleno apego al criterio 2.3.3 de Animación desde Interacciones.

---

## Matriz de Decisiones Arquitectónicas

| Componente | Técnica Seleccionada | Beneficio Clave | Descarte Principal |
| :--- | :--- | :--- | :--- |
| **Scroll Engine** | RAF + Listeners pasivos | 60 FPS estables sin jank | Librerías externas (Lenis/GSAP) |
| **Header Transitions** | `color-mix()` 85% + `@supports` fallback | Respaldo semántico reactivo a temas | Hardcoding RGBA / Opacidad en contenedor |
| **Progress Line** | CSS Pseudo-elemento + `scaleY()` | 0 DOM overhead, aceleración GPU | SVG inline con `stroke-dashoffset` |
| **GPU Layers** | `will-change` temporal vía `transitionend` | Cero saturación de memoria VRAM | `will-change` permanente |
| **Parallax Engine** | Desktop-only gateado por `matchMedia` | Desactivación real en móvil y táctil | CSS-only sin apagar JS |
