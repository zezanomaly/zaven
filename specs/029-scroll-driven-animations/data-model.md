# Data Model & State Architecture: Scroll-Driven Animations

**Feature Branch**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Spec**: [spec.md](./spec.md)

---

## 1. Entidades de Dominio de Movimiento y Scroll

### 1.1. `ScrollTimelineContext`
Representa el contexto espacial y geométrico de una pista vinculada al scroll.

```typescript
export interface ScrollTimelineContext {
  /** Identificador único de la pista o escena */
  readonly sceneId: 'social-proof' | 'faq' | 'cta' | 'final-cta';
  /** Selector o elemento del DOM correspondiente a la pista externa */
  readonly trackElement: HTMLElement;
  /** Altura total calculada de la pista vertical en píxeles */
  readonly trackHeightPx: number;
  /** Distancia total de desplazamiento horizontal sobre el eje X en píxeles */
  readonly travelDistancePx: number;
  /** Posición de scroll superior absoluta (offset) respecto al documento */
  readonly topOffsetPx: number;
  /** Progreso normalizado de avance (0.0000 a 1.0000) */
  currentProgress: number;
  /** Indica si la sección está intersectando el viewport activo */
  isIntersecting: boolean;
}
```

**Reglas de Validación**:
- `currentProgress` DEBE acotarse estrictamente entre `0.0` y `1.0` mediante `Math.max(0, Math.min(1, progress))`.
- `trackHeightPx` DEBE ser `>= window.innerHeight`.
- Si `window.matchMedia('(prefers-reduced-motion: reduce)').matches` es `true`, `currentProgress` se fija en `1.0` y `travelDistancePx` se anula a `0`.

---

### 1.2. `HorizontalScrollTrack`
Define la estructura del componente de desplazamiento horizontal en Prueba Social.

```typescript
export interface HorizontalScrollTrack {
  /** Elemento contenedor vertical que define el espacio de scroll (track) */
  readonly track: HTMLElement;
  /** Marco fijado sticky que permanece anclado en top: 0 */
  readonly stickyFrame: HTMLElement;
  /** Escenario deslizable flex con width: max-content */
  readonly stage: HTMLElement;
  /** Colección de tarjetas de testimonios y métricas */
  readonly items: HTMLElement[];
  /** Capa de apilamiento asignada */
  readonly zIndex: 10;
  /** Variable CSS inyectada para el recorrido */
  readonly scrollDistanceVar: '--scroll-distance';
}
```

**Reglas de Comportamiento**:
- En desktop (`>= 768px` con puntero fino): `stage.style.transform = translate3d(calc(-100% + 100vw), 0, 0)` conducido por CSS `view-timeline` o cálculo rAF.
- En móvil (`< 768px` o táctil): `stickyFrame` se desacopla a `position: relative`, `stage` activa `overflow-x: auto` con `scroll-snap-type: x mandatory`, y `transform` se fija a `none`.

---

### 1.3. `StaggeredRevealItem`
Modela el estado y los rangos de animación individual para cada elemento en cascada (FAQ y CTA).

```typescript
export interface StaggeredRevealItem {
  /** Elemento DOM animable (<details.faq-item> o .final-cta-card) */
  readonly element: HTMLElement;
  /** Índice ordinal de secuenciación (0 a 7 en FAQ) */
  readonly index: number;
  /** Rango CSS de visualización */
  readonly animationRange: {
    readonly start: string; // ej. 'entry 10%' o 'cover 35%'
    readonly end: string;   // ej. 'entry 40%' o 'cover 65%'
  };
  /** Propiedades CSS permitidas */
  readonly allowedProperties: readonly ['opacity', 'transform'];
  /** Estado de apertura nativo (relevante para <details>) */
  isOpen?: boolean;
}
```

**Reglas de Validación**:
- Ningún `StaggeredRevealItem` puede alterar propiedades de geometría o layout (`height`, `width`, `margin`, `padding`, `top`, `left`).
- La interacción de teclado (`Enter`, `Espacio`) conmuta `isOpen` sin retrasos ni colisiones con la animación de entrada.

---

### 1.4. `AnchorLandingSyncState`
Controla el ciclo de re-sincronización determinista cuando se navega directamente a un ancla (#) o deep-link.

```typescript
export interface AnchorLandingSyncState {
  /** Fragmento de hash en URL (ej. '#drop-activo' o '#faq') */
  readonly targetHash: string | null;
  /** Posición de scroll inicial en el evento de carga */
  readonly initialScrollY: number;
  /** Bandera que indica si la sincronización forzada a 0ms ya se completó */
  isSynchronized: boolean;
  /** Estampa de tiempo del ciclo DOMContentLoaded */
  timestamp: string;
}
```

**Máquina de Estados de Sincronización de Ancla**:

```mermaid
stateDiagram-v2
    [*] --> PageLoad: DOMContentLoaded
    PageLoad --> CheckAnchor: ¿location.hash presente o scrollY > 0?
    CheckAnchor --> DirectSync: SÍ
    CheckAnchor --> NormalFlow: NO
    DirectSync --> ApplyInstantTransforms: Aplicar transformaciones a 0ms (is-instant-scroll-sync)
    ApplyInstantTransforms --> RemoveInstantClass: requestAnimationFrame -> Quitar clase temporal
    RemoveInstantClass --> NormalFlow: Estado sincronizado
    NormalFlow --> ActiveScroll: Usuario realiza scroll
```

---

## 2. Invariabilidad de Formularios y Seguridad Anti-Spam

El modelo de datos de interacción en `LeadCaptureForm.astro` garantiza:
1. **Inmunidad del Campo Honeypot**: El campo `<input name="website" tabindex="-1" autocomplete="off" />` se encuentra dentro de `<div class="honeypot-field" aria-hidden="true">` con `position: absolute; opacity: 0; pointer-events: none; width: 0; height: 0;`. Las animaciones de scroll NUNCA alteran estas propiedades.
2. **Desacoplamiento Estático en Foco**:
   ```typescript
   export function setupFormInteractionGrounding(formElement: HTMLElement): void {
     formElement.addEventListener('focusin', () => {
       formElement.classList.add('is-interaction-grounded');
     });
     formElement.addEventListener('focusout', () => {
       // Si no queda ningún control enfocado dentro del formulario
       if (!formElement.contains(document.activeElement)) {
         formElement.classList.remove('is-interaction-grounded');
       }
     });
   }
   ```
