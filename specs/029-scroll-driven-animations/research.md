# Research & Architectural Decisions: Scroll-Driven Animations

**Feature Branch**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Spec**: [spec.md](./spec.md)

---

## 1. Contexto y Objetivos Técnicos

El objetivo de esta feature es enriquecer la experiencia de desplazamiento en las cuatro secciones finales del Storefront de ZAVEN:
1. **Prueba Social** (`SocialProofSection.astro`)
2. **FAQ** (`FaqSection.astro`)
3. **CTA** (bloque superior de `FinalCtaSection.astro`)
4. **CTA Final** (bloque inferior de captación de leads en `FinalCtaSection.astro`)

Todas las decisiones respetan la Constitución de ZAVEN v1.3.0, el presupuesto de **cero dependencias externas añadidas (0 kB adicionales en `package.json`)**, compatibilidad cruzada universal, estabilidad de diseño (**CLS = 0**) y estándares de accesibilidad **WCAG 2.1 AA**.

---

## 2. Decisiones Arquitectónicas y Tecnológicas

### Decisión 1: Arquitectura de Desplazamiento Horizontal con CSS View Timeline (Prueba Social)

- **Decisión**: Implementar la sección de Prueba Social mediante una pista vertical (`.social-proof-track`) y un marco fijado (`.social-proof-sticky-frame`, `position: sticky; top: 0; height: 100vh; overflow: hidden; contain: paint; z-index: 10`). La traslación horizontal de la tira deslizable (`.social-proof-stage`) se gobierna mediante CSS Scroll-Driven Animations nativas:
  ```css
  .social-proof-track {
    height: calc(100vh + var(--scroll-distance, 150vh));
    view-timeline-name: --social-proof-timeline;
    view-timeline-axis: block;
  }
  .social-proof-stage {
    display: flex;
    width: max-content;
    will-change: transform;
    animation: social-proof-horizontal linear both;
    animation-timeline: --social-proof-timeline;
    animation-range: contain 0% contain 100%;
  }
  @keyframes social-proof-horizontal {
    from { transform: translate3d(0, 0, 0); }
    to { transform: translate3d(calc(-100% + 100vw), 0, 0); }
  }
  ```
- **Razón técnica**: Al ejecutarse en el compositor gráfico de la GPU, la animación de scroll opera a 60 fps estables sin consumir ciclos en el hilo principal de JavaScript. El uso de `animation-range: contain 0% contain 100%` garantiza que el recorrido horizontal inicia cuando el contenedor entra por completo y culmina exactamente antes de abandonar la fijación sticky.
- **Alternativas evaluadas y descartadas**:
  - *Sincronización manual mediante eventos `scroll` y manipulación de `element.scrollLeft`*: Descartada por provocar contención en el hilo principal y jank en scroll continuo.
  - *Librería GSAP con ScrollTrigger*: Descartada por violar la restricción constitucional de 0 kB en dependencias externas añadidas.

---

### Decisión 2: Prevención de Scroll-Jacking y Alternativa Táctil Móvil (< 768px)

- **Decisión**: En pantallas con ancho `< 768px` o dispositivos táctiles (`@media (hover: none) and (pointer: coarse)`), el marco sticky se desactiva (`position: relative; height: auto; overflow: visible;`) y la tira horizontal conmuta a un **carrusel táctil con scroll-snap nativo**:
  ```css
  @media (max-width: 767px), ((hover: none) and (pointer: coarse)) {
    .social-proof-track {
      height: auto !important;
    }
    .social-proof-sticky-frame {
      position: relative !important;
      height: auto !important;
      overflow: visible !important;
    }
    .social-proof-stage {
      display: flex;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
      padding-bottom: 16px;
      animation: none !important;
      transform: none !important;
    }
    .testimonial-card, .stat-item-card {
      scroll-snap-align: start;
      flex-shrink: 0;
    }
  }
  ```
- **Razón técnica**: El scroll vertical es el gesto primario y fundamental en smartphones. Obligar al usuario móvil a avanzar horizontalmente mediante scroll vertical genera confusión, bloqueo de navegación ("scroll trap") y rechazo de usabilidad. El carrusel con snap nativo respeta la ergonomía táctil móvil mientras mantiene la riqueza editorial.
- **Alternativas evaluadas y descartadas**:
  - *Fijación sticky forzada en móvil*: Descartada por generar trampas de scroll donde el usuario queda bloqueado intentando salir de la sección.
  - *Colapso vertical plano de todas las tarjetas*: Descartada por generar un bloque de texto excesivamente largo que fatiga al usuario antes de llegar a las preguntas frecuentes.

---

### Decisión 3: Revelado Escalonado en FAQ con Preservación Semántica de `<details>`

- **Decisión**: Cada uno de los 8 acordeones `<details class="faq-item">` declara su propia línea de tiempo de visualización (`view-timeline`) con un rango de activación acotado:
  ```css
  @supports (animation-timeline: view()) {
    .faq-item {
      view-timeline-name: --faq-item-timeline;
      view-timeline-axis: block;
      animation: faq-reveal linear both;
      animation-timeline: --faq-item-timeline;
      animation-range: entry 10% entry 40%;
    }
  }
  @keyframes faq-reveal {
    from {
      opacity: 0;
      transform: translate3d(0, 16px, 0);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
  }
  ```
- **Razón técnica**: Limitar las propiedades animadas estrictamente a `transform` y `opacity` previene cualquier recálculo de diseño o repintado costoso. La animación no toca la altura del acordeón; la apertura y cierre nativos de `<details>` operan con independencia y mantienen el 100% de la accesibilidad por teclado (`Enter`, `Espacio`, `aria-expanded`).
- **Alternativas evaluadas y descartadas**:
  - *Animar la apertura del acordeón vinculada al scroll*: Descartada por interferir con el control voluntario del usuario para leer la respuesta.
  - *Animación de altura (`max-height` o `height: auto`)*: Descartada por inducir reflow masivo y penalizar severamente el CLS.

---

### Decisión 4: Focalización Magnética y Escala en el CTA Principal

- **Decisión**: La tarjeta `.final-cta-card` interpola suavemente su escala desde `0.96` hasta `1.0` y su opacidad de `0.8` a `1.0` en el rango `cover 25% cover 55%`. Concomitantemente, el icono de flecha del botón primario `#final-primary-cta` realiza una micro-traslación de `translateY(3px)` sincronizada en el centro del viewport (`cover 35% cover 65%`).
- **Razón técnica**: Guía la mirada hacia el botón de acción directa hacia el catálogo (`#drop-activo`) en el momento culminante del scroll, transmitiendo exclusividad y urgencia sin resultar intrusivo.
- **Alternativas evaluadas y descartadas**:
  - *Banners flotantes superpuestos o popups temporizados*: Descartados por infringir las buenas prácticas de UX y saturar la interfaz.
  - *Animación continua infinita tipo "bounce"*: Descartada por causar fatiga visual y violar el principio de diseño sobrio de ZAVEN.

---

### Decisión 5: Estabilidad Interactiva en CTA Final / Lead Capture

- **Decisión**: La entrada del formulario se realiza mediante elevación en horizonte suave (`opacity: 0 -> 1`, `translateY(16px) -> 0`). En el instante en que cualquier control del formulario (`input`, `checkbox`, `button`) recibe foco (`:focus-within`), se aplica:
  ```css
  .final-cta-card:focus-within,
  .lead-form:focus-within {
    transform: none !important;
    transition: none !important;
  }
  ```
  Adicionalmente, se emplean unidades de viewport dinámicas (`dvh`/`svh`) para aislar el contenedor del redimensionamiento reactivo provocado por el teclado virtual móvil. El campo señuelo honeypot (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`) se mantiene inalterado y totalmente invisible.
- **Razón técnica**: Escribir un correo electrónico en un dispositivo móvil con un teclado en pantalla mientras el contenedor experimenta oscilaciones espaciales genera rechazo y errores de digitación. La estabilidad estática en foco es una exigencia crítica de conversión y accesibilidad.
- **Alternativas evaluadas y descartadas**:
  - *Mantener transformaciones activas durante el foco*: Descartada por provocar vibración visual al pulsar teclas en smartphones.
  - *Eliminar el honeypot en favor de validación puramente visual*: Descartada por violar el Principio IV de la Constitución (defensa anti-spam).

---

### Decisión 6: Detección Técnica en Runtime y Respaldo Bifásico (rAF)

- **Decisión**: Extender la función `initEngineDetector()` en `frontend/src/scripts/cinematic-scroll/engine-detector.ts` para verificar soporte nativo de View Timelines mediante:
  ```typescript
  export function checkViewTimelineSupport(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(
        window.CSS &&
        typeof window.CSS.supports === 'function' &&
        window.CSS.supports('animation-timeline', 'view()')
      );
    } catch {
      return false;
    }
  }
  ```
  Inyectar `.has-css-view-timeline` o enlazar al orquestador determinista `raf-fallback.ts` cuando el navegador carezca de soporte (Firefox default, Safari anterior a v18).
- **Razón técnica**: Garantiza que el 100% de los usuarios puedan acceder y operar todo el contenido, sin importar el motor de renderizado de su navegador.

---

### Decisión 7: Aterrizaje Directo por Anclas (#) y Deep-Links

- **Decisión**: Implementar una rutina síncrona en el ciclo de arranque (`DOMContentLoaded` y `window.onload`) que verifique si `window.location.hash` o `window.scrollY > 0` están presentes. Si es así, se ejecuta una pasada de cálculo forzado con transiciones fijadas a `0ms`:
  ```typescript
  export function syncDirectAnchorLanding(): void {
    if (window.scrollY > 0 || window.location.hash) {
      document.documentElement.classList.add('is-instant-scroll-sync');
      // Recalcular posiciones estáticas inmediatas
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('is-instant-scroll-sync');
      });
    }
  }
  ```
- **Razón técnica**: Resuelve el defecto donde los usuarios que ingresan con un enlace directo a `#drop-activo` o `#faq` encontraban elementos con transformaciones congeladas en el frame inicial (0% de progreso).
