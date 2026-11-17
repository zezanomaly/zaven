/**
 * Contratos de tipos TypeScript para la experiencia de scroll inmersiva y header flotante.
 * Feature: 026-immersive-scroll-header
 */

export type ThemeMode = 'dark' | 'light';

export type ScrollDirection = 'up' | 'down' | 'idle';

export interface ScrollNavigationState {
  scrollY: number;
  previousScrollY: number;
  direction: ScrollDirection;
  isScrolled: boolean;
  scrollRatio: number;
}

export interface HeaderConfig {
  thresholdPx: number;
  transitionDurationMs: number;
  timingFunction: string;
  scrolledOpacity: number;
}

export interface HeaderVisualState {
  mode: 'transparent' | 'scrolled';
  backgroundOpacity: number;
  hasBoxShadow: boolean;
  hasTextShadow: boolean;
  theme: ThemeMode;
  isMobileMenuOpen: boolean;
}

export interface ParallaxElementConfig {
  selector: string;
  factor: number;
  minWidthPx: number;
  requireFinePointer: boolean;
}

export interface SectionObserverConfig {
  rootMargin: string;
  threshold: number | number[];
  once: boolean;
  onIntersect?: (entry: IntersectionObserverEntry) => void;
}

export interface ProgressLineState {
  scaleY: number;
  gridTop: number;
  gridBottom: number;
  isCompleted: boolean;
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
