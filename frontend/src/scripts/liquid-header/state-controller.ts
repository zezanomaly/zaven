/**
 * Controlador de Estado de Desplazamiento, Interpolación Cúbica y Máquina de Estados Orbe-Lente
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (FR-001, FR-002, FR-003, FR-013, SC-001, SC-003)
 */

import type { HeaderScrollState, HeaderStage, OrbDisplayMode } from '../../types/liquid-header';

export type OrbExpandReason = 'scroll-up' | 'hover' | 'focus' | 'touch' | 'keyboard';

/**
 * Calcula el progreso normalizado (0.0 a 1.0) entre el umbral de inicio (50px) y consolidación (300px)
 */
export function calculateScrollProgress(scrollY: number): number {
  if (scrollY <= 50) {
    return 0;
  }
  if (scrollY >= 300) {
    return 1;
  }
  return (scrollY - 50) / 250;
}

/**
 * Función de interpolación cúbica suave (Smoothstep: 3t^2 - 2t^3)
 */
export function smoothstepCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Calcula de forma pura e inmutable el estado completo del header a partir de scrollY
 */
export function computeHeaderScrollState(scrollY: number): HeaderScrollState {
  const progress = calculateScrollProgress(scrollY);
  const eased = smoothstepCubic(progress);

  let stage: HeaderStage = 'floating';
  if (scrollY >= 300) {
    stage = 'capsule';
  } else if (scrollY > 50) {
    stage = 'condensing';
  }

  // Escala transiciona de 1.00 a 0.85
  const scale = 1.0 - 0.15 * eased;
  // Opacidad transiciona de 0.00 a 1.00
  const capsuleOpacity = eased;

  return {
    scrollY,
    progress,
    stage,
    scale,
    capsuleOpacity,
    isReversible: true,
  };
}

export interface ScrollStateControllerOptions {
  headerElement: HTMLElement;
  capsuleElement: HTMLElement;
  onStateChange?: (state: HeaderScrollState) => void;
  onMenuToggle?: (isOpen: boolean) => void;
}

export class ScrollStateController {
  private headerEl: HTMLElement;
  private capsuleEl: HTMLElement;
  private currentState: HeaderScrollState;
  private onStateChange?: (state: HeaderScrollState) => void;
  private onMenuToggle?: (isOpen: boolean) => void;
  private isListening = false;
  private rafId: number | null = null;
  private scrollListener: (() => void) | null = null;

  // Máquina de estados Orbe-Lente
  private lastScrollY = 0;
  private direction: 'up' | 'down' | 'idle' = 'idle';
  private orbMode: OrbDisplayMode = 'resting';
  private isHovered = false;
  private isFocused = false;
  private isMenuOpen = false;
  private hoverLeaveTimer: ReturnType<typeof setTimeout> | null = null;
  private bounceTimer: ReturnType<typeof setTimeout> | null = null;
  private focusOutTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTouchPointerDownMs = 0;

  // Handlers de interacción de accesibilidad, hover y foco
  private boundPointerDown: ((e: PointerEvent) => void) | null = null;
  private boundTouchStart: (() => void) | null = null;
  private boundPointerEnter: ((e: PointerEvent) => void) | null = null;
  private boundPointerLeave: ((e: PointerEvent) => void) | null = null;
  private boundFocusIn: (() => void) | null = null;
  private boundFocusOut: ((e: FocusEvent) => void) | null = null;

  constructor(options: ScrollStateControllerOptions) {
    this.headerEl = options.headerElement;
    this.capsuleEl = options.capsuleElement;
    this.onStateChange = options.onStateChange;
    this.onMenuToggle = options.onMenuToggle;
    this.currentState = {
      ...computeHeaderScrollState(0),
      orbMode: 'resting',
      direction: 'idle',
      isMenuOpen: false,
    };
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    this.lastScrollY = window.scrollY || 0;

    this.scrollListener = () => {
      if (this.rafId !== null) return;
      this.rafId = window.requestAnimationFrame(() => {
        this.updateScroll(window.scrollY);
        this.rafId = null;
      });
    };

    window.addEventListener('scroll', this.scrollListener, { passive: true });
    this.isListening = true;

    this.attachInteractionListeners();
    this.updateScroll(window.scrollY);
  }

  private attachInteractionListeners(): void {
    if (!this.capsuleEl) return;

    const isMouseLikeHover = (e: PointerEvent): boolean => {
      if (e.pointerType === 'touch') return false;
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') return true;
      // Fallback para eventos sintéticos en pruebas sin pointerType explícito
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const coarseOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
        return !coarseOnly;
      }
      return true;
    };

    this.boundPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        this.lastTouchPointerDownMs = Date.now();
      }
    };

    this.boundTouchStart = () => {
      this.lastTouchPointerDownMs = Date.now();
    };

    this.boundPointerEnter = (e: PointerEvent) => {
      if (!isMouseLikeHover(e)) return;
      if (this.hoverLeaveTimer) {
        clearTimeout(this.hoverLeaveTimer);
        this.hoverLeaveTimer = null;
      }
      this.isHovered = true;
      if (this.orbMode === 'orb') {
        this.expandOrb('hover');
      }
    };

    this.boundPointerLeave = (e: PointerEvent) => {
      if (!isMouseLikeHover(e)) return;
      this.isHovered = false;
      if (this.hoverLeaveTimer) {
        clearTimeout(this.hoverLeaveTimer);
      }
      this.hoverLeaveTimer = setTimeout(() => {
        this.hoverLeaveTimer = null;
        if (!this.isHovered && !this.isFocused && !this.isMenuOpen && this.currentState.scrollY > 50) {
          this.collapseToOrb();
        }
      }, 220);
    };

    this.boundFocusIn = () => {
      if (this.focusOutTimer) {
        clearTimeout(this.focusOutTimer);
        this.focusOutTimer = null;
      }
      this.isFocused = true;
      const fromRecentTouch = Date.now() - this.lastTouchPointerDownMs < 450;
      if (!fromRecentTouch && this.orbMode === 'orb') {
        this.expandOrb('focus');
      }
    };

    this.boundFocusOut = (e: FocusEvent) => {
      const nextTarget = e.relatedTarget as Node | null;
      if (nextTarget && this.capsuleEl.contains(nextTarget)) {
        return;
      }
      if (this.focusOutTimer) {
        clearTimeout(this.focusOutTimer);
      }
      this.focusOutTimer = setTimeout(() => {
        this.focusOutTimer = null;
        const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        if (activeEl && this.capsuleEl.contains(activeEl)) {
          return;
        }
        this.isFocused = false;
        if (
          !this.isHovered &&
          !this.isMenuOpen &&
          this.currentState.scrollY > 50 &&
          this.direction === 'down'
        ) {
          this.collapseToOrb();
        }
      }, 0);
    };

    this.capsuleEl.addEventListener('pointerdown', this.boundPointerDown, { passive: true });
    this.capsuleEl.addEventListener('touchstart', this.boundTouchStart, { passive: true });
    this.capsuleEl.addEventListener('pointerenter', this.boundPointerEnter);
    this.capsuleEl.addEventListener('pointerleave', this.boundPointerLeave);
    this.capsuleEl.addEventListener('focusin', this.boundFocusIn);
    this.capsuleEl.addEventListener('focusout', this.boundFocusOut);
  }

  public updateScroll(scrollY: number): void {
    const newState = computeHeaderScrollState(scrollY);
    const delta = scrollY - this.lastScrollY;
    this.lastScrollY = scrollY;

    if (scrollY <= 50) {
      this.orbMode = 'resting';
      this.direction = 'idle';
      if (this.isMenuOpen) {
        this.setMenuOpen(false);
      }
      this.clearBounceTimer();
      this.capsuleEl.classList.remove('is-visible', 'is-orb', 'is-orb-expanded', 'is-bouncing');
      this.capsuleEl.setAttribute('data-orb-state', 'resting');
      this.capsuleEl.style.setProperty('--orb-progress', '0');
    } else {
      // Visibilidad progresiva de la cápsula
      if (newState.stage === 'capsule' || (newState.stage === 'condensing' && newState.progress > 0.4)) {
        this.capsuleEl.classList.add('is-visible');
      } else {
        this.capsuleEl.classList.remove('is-visible');
      }

      const eased = smoothstepCubic(newState.progress);
      this.capsuleEl.style.setProperty('--orb-progress', eased.toFixed(4));

      // Detección direccional con histéresis
      if (delta <= -6) {
        this.direction = 'up';
        this.expandOrb('scroll-up');
      } else if (delta >= 4 || this.orbMode === 'resting') {
        this.direction = 'down';
        if (!this.isHovered && !this.isFocused && !this.isMenuOpen) {
          this.collapseToOrb();
        }
      }
    }

    if (this.capsuleEl && newState.stage === 'condensing') {
      this.capsuleEl.style.opacity = `${newState.capsuleOpacity}`;
    } else if (this.capsuleEl && newState.stage === 'capsule') {
      this.capsuleEl.style.opacity = '1';
    } else if (this.capsuleEl && newState.stage === 'floating') {
      this.capsuleEl.style.opacity = '0';
    }

    this.currentState = {
      ...newState,
      orbMode: this.orbMode,
      direction: this.direction,
      isMenuOpen: this.isMenuOpen,
    };

    this.onStateChange?.(this.currentState);
  }

  public expandOrb(reason: OrbExpandReason = 'touch'): void {
    if (!this.capsuleEl) return;
    const wasOrb = this.orbMode === 'orb' || this.orbMode === 'resting';

    this.orbMode = 'expanded';
    this.capsuleEl.classList.remove('is-orb');
    this.capsuleEl.classList.add('is-orb-expanded');
    this.capsuleEl.setAttribute('data-orb-state', 'expanded');

    if (wasOrb || reason === 'touch') {
      this.triggerElasticBounce();
    }

    this.currentState = {
      ...this.currentState,
      orbMode: this.orbMode,
      direction: this.direction,
      isMenuOpen: this.isMenuOpen,
    };
  }

  public collapseToOrb(): void {
    if (!this.capsuleEl) return;
    if (this.isMenuOpen) {
      this.setMenuOpen(false);
    }

    this.clearBounceTimer();
    this.orbMode = 'orb';
    this.capsuleEl.classList.remove('is-orb-expanded', 'is-bouncing');
    this.capsuleEl.classList.add('is-orb');
    this.capsuleEl.setAttribute('data-orb-state', 'orb');
    this.syncOrbTriggerAria(false);

    this.currentState = {
      ...this.currentState,
      orbMode: this.orbMode,
      direction: this.direction,
      isMenuOpen: false,
    };
  }

  public toggleOrbTouch(): void {
    if (this.orbMode === 'orb' || this.orbMode === 'resting') {
      this.expandOrb('touch');
      this.setMenuOpen(true);
      return;
    }

    if (!this.isMenuOpen) {
      this.setMenuOpen(true);
    } else {
      this.setMenuOpen(false);
      this.collapseToOrb();
    }
  }

  public toggleMenu(): void {
    this.setMenuOpen(!this.isMenuOpen);
  }

  public setMenuOpen(open: boolean): void {
    if (!this.capsuleEl) return;

    if (open && this.orbMode === 'orb') {
      this.expandOrb('touch');
    }

    this.isMenuOpen = open;
    this.capsuleEl.classList.toggle('has-capsule-menu-open', open);

    const capsuleNav = this.capsuleEl.querySelector<HTMLElement>('.capsule-nav');
    if (capsuleNav) {
      capsuleNav.classList.toggle('is-open', open);
    }

    this.syncOrbTriggerAria(open);

    this.currentState = {
      ...this.currentState,
      orbMode: this.orbMode,
      direction: this.direction,
      isMenuOpen: this.isMenuOpen,
    };

    this.onMenuToggle?.(open);
  }

  public isMenuExpanded(): boolean {
    return this.isMenuOpen;
  }

  public getOrbMode(): OrbDisplayMode {
    return this.orbMode;
  }

  private triggerElasticBounce(): void {
    this.clearBounceTimer();
    this.capsuleEl.classList.remove('is-bouncing');
    void this.capsuleEl.offsetWidth;
    this.capsuleEl.classList.add('is-bouncing');
    this.bounceTimer = setTimeout(() => {
      this.capsuleEl.classList.remove('is-bouncing');
      this.bounceTimer = null;
    }, 550);
  }

  private clearBounceTimer(): void {
    if (this.bounceTimer) {
      clearTimeout(this.bounceTimer);
      this.bounceTimer = null;
    }
  }

  private syncOrbTriggerAria(open: boolean): void {
    const label = open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación';
    const menuBtn = this.capsuleEl.querySelector<HTMLElement>('#capsule-menu-toggle');
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', label);
    }

    const orbTriggers = this.capsuleEl.querySelectorAll<HTMLElement>(
      '.orb-toggle-btn, #capsule-brand-link, [data-orb-trigger="true"]'
    );
    orbTriggers.forEach((trigger) => {
      trigger.setAttribute('aria-expanded', String(open));
    });
  }

  public getState(): HeaderScrollState {
    return this.currentState;
  }

  public destroy(): void {
    if (this.isListening && this.scrollListener) {
      window.removeEventListener('scroll', this.scrollListener);
      this.isListening = false;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.hoverLeaveTimer) {
      clearTimeout(this.hoverLeaveTimer);
      this.hoverLeaveTimer = null;
    }
    if (this.focusOutTimer) {
      clearTimeout(this.focusOutTimer);
      this.focusOutTimer = null;
    }
    this.clearBounceTimer();

    if (this.capsuleEl) {
      if (this.boundPointerDown) {
        this.capsuleEl.removeEventListener('pointerdown', this.boundPointerDown);
      }
      if (this.boundTouchStart) {
        this.capsuleEl.removeEventListener('touchstart', this.boundTouchStart);
      }
      if (this.boundPointerEnter) {
        this.capsuleEl.removeEventListener('pointerenter', this.boundPointerEnter);
      }
      if (this.boundPointerLeave) {
        this.capsuleEl.removeEventListener('pointerleave', this.boundPointerLeave);
      }
      if (this.boundFocusIn) {
        this.capsuleEl.removeEventListener('focusin', this.boundFocusIn);
      }
      if (this.boundFocusOut) {
        this.capsuleEl.removeEventListener('focusout', this.boundFocusOut);
      }
    }
  }
}
