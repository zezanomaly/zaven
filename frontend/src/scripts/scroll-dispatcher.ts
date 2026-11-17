/**
 * Despachador de eventos de scroll centralizado gobernado por requestAnimationFrame
 * y detectores pasivos ({ passive: true }) para rendimiento a 60 FPS sin jank.
 * Feature: 026-immersive-scroll-header
 */

import type { ScrollNavigationState, ScrollDirection } from '../types/scroll-header';

export type ScrollSubscriber = (state: ScrollNavigationState) => void;

export class ScrollDispatcher {
  private static instance: ScrollDispatcher | null = null;
  private subscribers: Set<ScrollSubscriber> = new Set();
  private ticking = false;
  private lastScrollY = 0;
  private previousScrollY = 0;
  private boundOnScroll: (() => void) | null = null;
  private isListening = false;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.lastScrollY = window.scrollY;
      this.previousScrollY = window.scrollY;
    }
  }

  public static getInstance(): ScrollDispatcher {
    if (!ScrollDispatcher.instance) {
      ScrollDispatcher.instance = new ScrollDispatcher();
    }
    return ScrollDispatcher.instance;
  }

  public static resetInstance(): void {
    if (ScrollDispatcher.instance) {
      ScrollDispatcher.instance.destroy();
      ScrollDispatcher.instance = null;
    }
  }

  /**
   * Evalúa si las condiciones de hardware y accesibilidad permiten parallax:
   * Debe ser escritorio (>= 1024px), puntero fino (mouse/trackpad) y sin reducción de movimiento.
   */
  public isParallaxAllowed(): boolean {
    if (typeof window === 'undefined') return false;

    // 1. Respeto estricto a prefers-reduced-motion
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }

    // 2. Ancho mínimo de escritorio
    if (window.innerWidth < 1024) {
      return false;
    }

    // 3. Puntero táctil o grueso desactivan parallax
    if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
      return false;
    }

    return true;
  }

  /**
   * Suscribe un listener de scroll. Inicia la escucha pasiva si es el primer suscriptor.
   */
  public subscribe(fn: ScrollSubscriber): () => void {
    this.subscribers.add(fn);

    // Notificación inmediata del estado actual
    fn(this.getCurrentState());

    if (!this.isListening && typeof window !== 'undefined') {
      this.startListening();
    }

    return () => {
      this.subscribers.delete(fn);
      if (this.subscribers.size === 0) {
        this.stopListening();
      }
    };
  }

  public getCurrentState(): ScrollNavigationState {
    const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    let direction: ScrollDirection = 'idle';
    if (scrollY > this.previousScrollY) direction = 'down';
    else if (scrollY < this.previousScrollY) direction = 'up';

    const maxScroll = typeof document !== 'undefined'
      ? Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      : 1;

    return {
      scrollY,
      previousScrollY: this.previousScrollY,
      direction,
      isScrolled: scrollY > 50,
      scrollRatio: Math.min(1.0, Math.max(0.0, scrollY / maxScroll)),
    };
  }

  private startListening(): void {
    if (typeof window === 'undefined') return;
    this.boundOnScroll = () => this.handleScroll();
    window.addEventListener('scroll', this.boundOnScroll, { passive: true });
    this.isListening = true;
  }

  private stopListening(): void {
    if (typeof window === 'undefined' || !this.boundOnScroll) return;
    window.removeEventListener('scroll', this.boundOnScroll);
    this.boundOnScroll = null;
    this.isListening = false;
  }

  private handleScroll(): void {
    if (!this.ticking && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        this.previousScrollY = this.lastScrollY;
        this.lastScrollY = window.scrollY;

        const state = this.getCurrentState();
        this.subscribers.forEach((fn) => {
          try {
            fn(state);
          } catch (err) {
            console.error('[ScrollDispatcher] Error en suscriptor:', err);
          }
        });

        this.ticking = false;
      });
      this.ticking = true;
    }
  }

  public destroy(): void {
    this.stopListening();
    this.subscribers.clear();
    this.ticking = false;
  }
}
