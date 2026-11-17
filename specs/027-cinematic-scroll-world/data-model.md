# Data Model & Architecture Specification: Cinematic Scroll World

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Completed  
**Layer**: Frontend TypeScript Entities, State Machines & Invariants

---

## 1. Domain Entities & TypeScript Interfaces

Las siguientes interfaces en TypeScript modelan el dominio de la experiencia interactiva cinematográfica en `frontend/src/types/cinematic-scroll.ts`.

### 1.1. `CinematicSceneConfig`

Define los parámetros inmutables de configuración, anclaje y recorrido para cada acto cinematográfico.

```typescript
export type SceneId = 
  | 'hero-cinematic' 
  | 'tagline-reveal' 
  | 'beneficios-showcase' 
  | 'como-funciona-showcase';

export interface CinematicSceneConfig {
  /** Identificador único e ID de anclaje DOM */
  readonly id: SceneId;
  /** Título semántico del acto para accesibilidad */
  readonly ariaLabel: string;
  /** Capa de apilamiento estratificada según FR-028 (Layer 1: 10 a 13) */
  readonly zIndex: 10 | 11 | 12 | 13;
  /** Altura visible del marco anclado (siempre '100dvh' en FR-017) */
  readonly visibleHeightDvh: 100;
  /** Recorrido de desplazamiento normativo en dvh */
  readonly travelDistanceDvh: 40 | 100 | 120 | 110;
  /** Altura total calculada del track: visibleHeight + travelDistance */
  readonly totalTrackDvh: 140 | 200 | 220 | 210;
  /** Umbral de activación en scrollY relativo al documento en dvh */
  readonly startScrollYOffsetDvh: number;
  /** Parámetros específicos de fases internas de animación */
  readonly phases: ScenePhaseConfig;
}

export type ScenePhaseConfig =
  | HeroPhaseConfig
  | TaglinePhaseConfig
  | BenefitsPhaseConfig
  | HowItWorksPhaseConfig;

export interface HeroPhaseConfig {
  readonly type: 'hero';
  readonly restRange: readonly [0.0, 0.25];
  readonly exitRange: readonly [0.25, 1.00];
  readonly targetScale: 0.92;
  readonly parallaxRate: 0.15;
}

export interface TaglinePhaseConfig {
  readonly type: 'tagline';
  readonly revealRange: readonly [0.0, 0.70];
  readonly readingComfortRange: readonly [0.70, 0.85];
  readonly exitRange: readonly [0.85, 1.00];
  readonly targetScale: 0.98;
  readonly baseWordOpacity: 0.28;
}

export interface BenefitsPhaseConfig {
  readonly type: 'benefits';
  readonly cardCount: 4;
  readonly stepIntervalDvh: 30; // 120 / 4
  readonly perspectivePx: 1000;
  readonly initialTranslateZPx: -150;
  readonly initialRotateYDeg: 5;
  readonly iconParallaxRate: 1.05;
}

export interface HowItWorksPhaseConfig {
  readonly type: 'how-it-works';
  readonly stepCount: 3;
  readonly lineWidthPx: 2;
  readonly stepThresholds: readonly [0.20, 0.50, 0.80];
  readonly stepRevealRanges: readonly [
    readonly [0.15, 0.35],
    readonly [0.45, 0.65],
    readonly [0.75, 0.90]
  ];
  readonly glowRange: readonly [0.90, 1.00];
  readonly exitRange: readonly [0.90, 1.00];
  readonly targetScale: 0.98;
}
```

---

### 1.2. `ScrollTimelineState`

Representa el estado reactivo e instantáneo del motor de scroll en el cliente.

```typescript
export interface ScrollTimelineState {
  /** Posición vertical instantánea de scroll en píxeles */
  readonly scrollY: number;
  /** Altura actual del viewport en píxeles (dinámica) */
  readonly viewportHeight: number;
  /** Dirección del desplazamiento */
  readonly direction: 'down' | 'up' | 'idle';
  /** Escena activa en foco primario de interacción */
  readonly activeSceneId: SceneId | 'document-flow';
  /** Mapa de progreso normalizado [0.0, 1.0] por cada escena */
  readonly sceneProgress: Readonly<Record<SceneId, number>>;
  /** Modo de motor de animación activo */
  readonly engineMode: 'css-timeline' | 'raf-fallback' | 'reduced-motion';
}
```

---

### 1.3. `LayerCompositionBudget`

Modela los límites de recursos de aceleración gráfica y GPU asignados para prevenir sobrecarga de texturas y layout thrashing.

```typescript
export interface LayerCompositionBudget {
  /** Máximo de capas activas compuestas en GPU en simultáneo (FR-018) */
  readonly maxCompositedGpuLayers: 4;
  /** Propiedades permitidas para aceleración por hardware */
  readonly allowedAnimatedProperties: readonly ['transform', 'opacity'];
  /** Presupuesto de tiempo por fotograma en escritorio (SC-001) */
  readonly maxFrameBudgetDesktopMs: 16.6;
  /** Presupuesto de tiempo por fotograma en móvil (SC-001) */
  readonly maxFrameBudgetMobileMs: 8.0;
  /** Límite superior de interacción INP */
  readonly maxInpMs: 100;
  /** Límite superior de acumulación de cambio de diseño CLS */
  readonly maxCls: 0.02;
}
```

---

### 1.4. `ActiveStepState`

Modela el estado del plano secuencia de "Cómo funciona" (Acto IV).

```typescript
export interface ActiveStepState {
  readonly stepIndex: 1 | 2 | 3;
  readonly progress: number; // 0.0 a 1.0 dentro del rango de revelación
  readonly isActive: boolean;
  readonly pulseScale: number; // 1.0 a 1.08
  readonly horizontalOffsetPx: number; // -40 a 0 (pasos 1, 3) ó 40 a 0 (paso 2)
  readonly opacity: number; // 0.0 a 1.0
}
```

---

### 1.5. `TelemetryPayload` & Analytical Events

Esquema inmutable de eventos de telemetría asíncrona (`FR-022`).

```typescript
export type TelemetryEvent =
  | {
      readonly event: 'cta_click';
      readonly cta_text: 'EXPLORAR PIEZAS';
      readonly cta_target: '#drop-activo';
      readonly section: 'hero';
      readonly timestamp: string; // ISO 8601
    }
  | {
      readonly event: 'scroll_depth';
      readonly depth_milestone: 25 | 50 | 75 | 100;
      readonly active_scene: SceneId | 'document-flow';
      readonly timestamp: string; // ISO 8601
    };
```

---

## 2. State Machines & Lifecycle Diagrams

### 2.1. Escenas Cinematográficas: Orquestación Secuencial

```mermaid
stateDiagram-v2
    [*] --> HeroActive: scrollY = 0
    HeroActive --> TaglineActive: scrollY >= 40dvh (Hero desanclado)
    TaglineActive --> HeroActive: scrollY < 40dvh (Reverso simétrico)
    TaglineActive --> BeneficiosActive: scrollY >= 140dvh (Tagline desanclado)
    BeneficiosActive --> TaglineActive: scrollY < 140dvh (Reverso simétrico)
    BeneficiosActive --> ComoFuncionaActive: scrollY >= 260dvh (Beneficios desanclado)
    ComoFuncionaActive --> BeneficiosActive: scrollY < 260dvh (Reverso simétrico)
    ComoFuncionaActive --> DocumentFlow: scrollY >= 370dvh (#drop-activo alcanzado)
    DocumentFlow --> ComoFuncionaActive: scrollY < 370dvh (Re-anclaje)
```

---

### 2.2. Header: Transición de Estados Cromáticos y de Elevación

```mermaid
stateDiagram-v2
    [*] --> TransparentHeader: scrollY <= 50px
    TransparentHeader --> ScrolledHeader: scrollY > 50px
    ScrolledHeader --> TransparentHeader: scrollY <= 50px (Reverso)
    
    state TransparentHeader {
        Layer: Layer_2 (z-index 40)
        Background: Transparent
        Border: None
        BackdropFilter: None
    }
    
    state ScrolledHeader {
        Layer: Layer_3 (z-index 45)
        Background: color-mix(85% canvas, transparent)
        Border: 1px var(--color-border-subtle)
        BackdropFilter: blur(12px)
        Shadow: 0 4px 20px -2px elevation
        ContrastRatio: ">= 4.5:1"
    }
```

---

### 2.3. Menú Móvil: Aislamiento con `inert` sin `overflow: hidden`

```mermaid
stateDiagram-v2
    [*] --> Closed: aria-expanded = false
    Closed --> Opening: Click en toggle / tap
    Opening --> Open: Transición 250ms completada
    Open --> Closing: Click en cerrar / click en backdrop
    Closing --> Closed: Transición 200ms completada

    state Open {
        DrawerLayer: Layer_6 (z-index 60, opaco)
        BackdropLayer: Layer_5 (z-index 55, touch-action none)
        BackgroundScenes: pointer-events none & inert = "true"
        RootScroll: Native intact (no overflow hidden)
    }
```

---

## 3. Mathematical Validation Rules & Invariants

Toda función de interpolación y cálculo de progreso DEBE obedecer estrictamente las siguientes reglas matemáticas en tiempo de compilación y ejecución:

### 3.1. Invariante de Determinismo (Path Independence)
Para todo $scrollY \in [0, \infty)$:
$$f(scrollY, t_1) = f(scrollY, t_2) \quad \forall t_1, t_2$$
El estado visual es una función pura de $scrollY$ e invariante ante la aceleración o el tiempo transcurrido.

### 3.2. Función Canónica de Clamping
```typescript
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

### 3.3. Cálculo de Progreso de Escena
```typescript
export function calculateSceneProgress(
  scrollY: number,
  startOffsetPx: number,
  travelDistancePx: number
): number {
  if (travelDistancePx <= 0) return 0;
  return clamp((scrollY - startOffsetPx) / travelDistancePx, 0.0, 1.0);
}
```

### 3.4. Regla de Desvanecimiento y Escala en Salida de "Cómo Funciona"
Para $progress \in [0.90, 1.00]$:
$$t_{out} = \text{clamp}\left(\frac{progress - 0.90}{0.10}, 0.0, 1.0\right)$$
$$\text{scale} = 1.0 - (0.02 \times t_{out}) \quad (\text{rango: } 1.0 \to 0.98)$$
$$\text{opacity} = 1.0 - t_{out} \quad (\text{rango: } 1.0 \to 0.0)$$

### 3.5. Presupuesto de GPU
$$\text{activeLayers}(\text{scene}) \le 4$$
Cualquier escena que requiera más de 4 capas aceleradas en GPU viola la compuerta de rendimiento y debe fusionar elementos o utilizar renderizado en capa padre.
