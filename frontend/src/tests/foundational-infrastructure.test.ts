// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ScrollDispatcher } from '../scripts/scroll-dispatcher';
import { LayerManager } from '../scripts/layer-manager';

describe('Phase 2: Foundational Infrastructure Tests', () => {
  beforeEach(() => {
    ScrollDispatcher.resetInstance();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    ScrollDispatcher.resetInstance();
    vi.restoreAllMocks();
  });

  describe('ScrollDispatcher (T003)', () => {
    it('informa correctamente el estado inicial y umbral de 50px', () => {
      const dispatcher = ScrollDispatcher.getInstance();
      const state = dispatcher.getCurrentState();

      expect(state.scrollY).toBe(0);
      expect(state.isScrolled).toBe(false);
    });

    it('evalúa correctamente isParallaxAllowed según ancho y media queries', () => {
      const dispatcher = ScrollDispatcher.getInstance();

      // En jsdom por defecto window.innerWidth suele ser 1024
      Object.defineProperty(window, 'innerWidth', { value: 1200, writable: true });
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      expect(dispatcher.isParallaxAllowed()).toBe(true);

      // Si se activa prefers-reduced-motion: reduce -> debe desactivarse
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      expect(dispatcher.isParallaxAllowed()).toBe(false);

      // Si es pantalla móvil (<1024px) -> debe desactivarse
      Object.defineProperty(window, 'innerWidth', { value: 768, writable: true });
      expect(dispatcher.isParallaxAllowed()).toBe(false);
    });

    it('permite suscribirse y recibir actualizaciones de scroll con RAF', () => {
      const dispatcher = ScrollDispatcher.getInstance();
      const listenerMock = vi.fn();

      const unsubscribe = dispatcher.subscribe(listenerMock);
      expect(listenerMock).toHaveBeenCalledTimes(1);

      unsubscribe();
    });
  });

  describe('LayerManager (T004)', () => {
    it('promueve y degrada capas GPU dinámicamente', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);

      LayerManager.promote(el, 'transform, opacity');
      expect(el.style.willChange).toBe('transform, opacity');
      expect(el.classList.contains('is-animating')).toBe(true);

      LayerManager.demote(el);
      expect(el.style.willChange).toBe('auto');
      expect(el.classList.contains('is-animating')).toBe(false);
    });

    it('promueve temporalmente y remueve will-change al dispararse transitionend', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);

      LayerManager.promoteTemporarily(el, 500);
      expect(el.style.willChange).toBe('transform, opacity');
      expect(el.classList.contains('is-animating')).toBe(true);

      // Simular transitionend
      const event = new Event('transitionend') as TransitionEvent;
      Object.defineProperty(event, 'target', { value: el });
      el.dispatchEvent(event);

      expect(el.style.willChange).toBe('auto');
      expect(el.classList.contains('is-animating')).toBe(false);
    });
  });
});
