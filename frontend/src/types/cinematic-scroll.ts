/**
 * ZAVEN - Feature 027: Experiencia Cinemática de Scroll "Pantalla Estática, Mundo en Movimiento"
 * Modelos de datos, interfaces TypeScript y contratos de estado cliente.
 * Fuente: specs/027-cinematic-scroll-world/data-model.md
 */

export type SceneId = 
  | 'hero-cinematic' 
  | 'tagline-reveal' 
  | 'beneficios-showcase' 
  | 'como-funciona-showcase';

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
  readonly stepIntervalDvh: 30; // 120dvh / 4 tarjetas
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

export type ScenePhaseConfig =
  | HeroPhaseConfig
  | TaglinePhaseConfig
  | BenefitsPhaseConfig
  | HowItWorksPhaseConfig;

export interface CinematicSceneConfig {
  /** Identificador único e ID de anclaje DOM */
  readonly id: SceneId;
  /** Título semántico del acto para accesibilidad */
  readonly ariaLabel: string;
  /** Capa de apilamiento estratificada según FR-028 (Layer 1: 10 a 13) */
  readonly zIndex: 10 | 11 | 12 | 13;
  /** Altura visible del marco anclado (siempre 100dvh en FR-017) */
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

export interface ActiveStepState {
  readonly stepIndex: 1 | 2 | 3;
  readonly progress: number; // 0.0 a 1.0 dentro del rango de revelación
  readonly isActive: boolean;
  readonly pulseScale: number; // 1.0 a 1.08
  readonly horizontalOffsetPx: number; // -40 a 0 (pasos 1, 3) ó 40 a 0 (paso 2)
  readonly opacity: number; // 0.0 a 1.0
}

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

export interface ResponsiveProfile {
  readonly isMobile: boolean; // < 768px
  readonly isTablet: boolean; // 768px - 1023px
  readonly isDesktop: boolean; // >= 1024px
  readonly isCoarsePointer: boolean; // (hover: none) and (pointer: coarse)
  readonly isReducedMotion: boolean; // prefers-reduced-motion: reduce
}
