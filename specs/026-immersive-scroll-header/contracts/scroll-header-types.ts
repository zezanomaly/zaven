/**
 * Contratos de tipos TypeScript para la experiencia de scroll inmersiva y header flotante.
 * Feature: 026-immersive-scroll-header
 */

export type ThemeMode = 'dark' | 'light';

export type ScrollDirection = 'up' | 'down' | 'idle';

export interface HeaderConfig {
  /** Umbral de scroll en píxeles para pasar a scrolled (por defecto 50) */
  thresholdPx: number;
  /** Duración de la transición de color/sombra en ms (por defecto 250) */
  transitionDurationMs: number;
  /** Función de aceleración (por defecto 'ease') */
  timingFunction: string;
  /** Opacidad del fondo en estado scrolled (por defecto 0.85) */
  scrolledOpacity: number;
}

export interface ParallaxElementConfig {
  /** Selector CSS del elemento */
  selector: string;
  /** Multiplicador de velocidad de scroll (ej. 0.15 para 15%) */
  factor: number;
  /** Ancho mínimo de pantalla para habilitar el efecto */
  minWidthPx: number;
  /** Requiere puntero fino (mouse/trackpad) */
  requireFinePointer: boolean;
}

export interface SectionObserverConfig {
  rootMargin: string;
  threshold: number | number[];
  once: boolean;
  onIntersect?: (entry: IntersectionObserverEntry) => void;
}

export interface HeroStaggerConfig {
  itemSelector: string;
  staggerDelayMs: number;
  durationMs: number;
  easingCurve: string;
}

export interface BenefitsStaggerConfig {
  cardSelector: string;
  baseDelayMs: number;
  rootMargin: string;
  threshold: number;
}

export interface HowItWorksAnimationConfig {
  gridSelector: string;
  oddCardSelector: string;
  evenCardSelector: string;
  progressProperty: string;
  rootMargin: string;
}
