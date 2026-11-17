/**
 * ZAVEN - Feature 030: Modelos y Tipos de Dominio para Stacking Cards Scroll Animation
 * Conforme a specs/030-stacking-cards-animation/data-model.md
 */

/**
 * Representa el contexto geométrico y de desplazamiento de una sección con efecto Stacking Cards.
 */
export interface StackingSectionContext {
  /** Identificador único de la sección de apilamiento */
  readonly sectionId: 'social-proof' | 'faq' | 'cta-stack';
  /** Elemento contenedor del track vertical en el DOM */
  readonly trackElement: HTMLElement;
  /** Cantidad total de tarjetas apilables en la sección */
  readonly cardCount: number;
  /** Altura total calculada de la pista en píxeles */
  readonly trackHeightPx: number;
  /** Distancia de avance de scroll por tarjeta (viewport relative) */
  readonly travelDistancePerCardPx: number;
  /** Índice de la tarjeta activa actualmente en primer plano (0 a cardCount - 1) */
  activeCardIndex: number;
  /** Indica si la sección se encuentra intersectando el viewport activo */
  isIntersecting: boolean;
}

/**
 * Modela la geometría, factores de escala y jerarquía de capas de cada tarjeta individual en la pila.
 */
export interface StackingCardConfig {
  /** Elemento DOM de la tarjeta apilable */
  readonly element: HTMLElement;
  /** Posición ordinal en la pila (0 = base/primera, N - 1 = cima/última) */
  readonly cardIndex: number;
  /** Offset superior fijado de anclaje sticky en píxeles */
  readonly stickyTopPx: number;
  /** Desfase visible acumulativo de cabecera expuesta (fanned offset) */
  readonly fannedOffsetPx: number;
  /** Factor de escala terminal cuando la tarjeta queda subyacente */
  readonly scaleFactors: {
    readonly active: 1.0;
    readonly immediateSubjacent: 0.95;
    readonly deepFloor: 0.90;
  };
  /** Atenuación lumínica y sombra aplicadas al quedar en fondo */
  readonly visualDepth: {
    readonly dimmingPercent: 10;
    readonly shadowBlurPx: 16;
    readonly minContrastRatioNormal: 4.5;
    readonly minContrastRatioLarge: 3.0;
  };
  /** Nivel de capa de apilamiento (z-index) relativo a la sección */
  readonly zIndex: number;
}

/**
 * Extensión especializada para las tarjetas de Preguntas Frecuentes con 2 acordeones c/u.
 */
export interface FaqThematicStackCard extends StackingCardConfig {
  /** Categoría temática de la tarjeta */
  readonly category:
    | 'exclusividad-tirajes'
    | 'compra-asistida-pagos'
    | 'despachos-tallas'
    | 'cuidados-garantias';
  /** Colección de identificadores de preguntas en la tarjeta (exactamente 2) */
  readonly faqIds: readonly [string, string];
  /** Estado de ajuste elástico y desbordamiento interno */
  hasActiveInternalScroll: boolean;
}

/**
 * Controla el congelamiento inmediato de movimiento ante interacciones de foco o edición.
 */
export interface InteractionGroundingState {
  /** Indica si la tarjeta activa está estabilizada en reposo absoluto */
  isGrounded: boolean;
  /** Elemento que posee el foco de entrada activo */
  activeElement: HTMLElement | null;
  /** Atributos inmutables del campo honeypot que deben conservarse */
  readonly honeypotInvariants: {
    readonly name: 'website';
    readonly ariaHidden: 'true';
    readonly tabIndex: -1;
    readonly autocomplete: 'off';
  };
}

/**
 * Consulta la preferencia del sistema operativo del usuario respecto a la reducción de movimiento.
 */
export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Utilidad pura de validación que asegura que el progreso normalizado se mantenga estrictamente entre 0.0 y 1.0.
 */
export function clampProgress(progress: number): number {
  if (Number.isNaN(progress)) return 0;
  return Math.max(0, Math.min(1, progress));
}

/**
 * ZAVEN - Feature 029: Modelos y Tipos de Dominio para Scroll-Driven Animations (Retrocompatibilidad)
 * Conforme a specs/029-scroll-driven-animations/data-model.md
 */

/**
 * Representa el contexto espacial y geométrico de una pista vinculada al scroll.
 */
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

/**
 * Estructura del componente de desplazamiento horizontal en Prueba Social.
 */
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

/**
 * Modela el estado y rangos de animación individual para elementos en cascada.
 */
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

/**
 * Modela el comportamiento magnético y micro-impulso del bloque CTA principal.
 */
export interface MagneticCtaElement {
  /** Contenedor de la tarjeta del CTA */
  readonly cardElement: HTMLElement;
  /** Botón primario de acción hacia drop activo */
  readonly buttonElement: HTMLElement;
  /** Icono o elemento de flecha animable */
  readonly arrowIconElement?: HTMLElement;
  /** Escala mínima en reposo (0.96) */
  readonly minScale: 0.96;
  /** Escala máxima en centro óptico (1.00) */
  readonly maxScale: 1.00;
  /** Rango de progreso de escala */
  readonly scaleRange: { readonly start: number; readonly end: number };
}

/**
 * Controla el ciclo de re-sincronización determinista cuando se navega a un ancla (#).
 */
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

