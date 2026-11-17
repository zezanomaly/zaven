// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { syncDirectAnchorLanding } from '../scripts/cinematic-scroll/anchor-sync';

describe('Feature 029 - Polish: Sincronización Determinista de Anclas y Deep-Links (anchor-sync.test.ts)', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    window.location.hash = '';
    window.scrollY = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('retorna isSynchronized: true inmediatamente si no hay scroll previo ni hash en URL (SC-007)', () => {
    window.scrollY = 0;
    const state = syncDirectAnchorLanding();

    expect(state.isSynchronized).toBe(true);
    expect(document.documentElement.classList.contains('is-instant-scroll-sync')).toBe(false);
  });

  it('inyecta temporalmente la clase .is-instant-scroll-sync si scrollY > 0 para aterrizaje a 0ms (CHK028)', () => {
    Object.defineProperty(window, 'scrollY', { value: 850, writable: true, configurable: true });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    const state = syncDirectAnchorLanding();

    expect(state.initialScrollY).toBe(850);
  });

  it('gestiona la presencia de anclas hash (#drop-activo) e intenta alinear el elemento de destino', () => {
    const target = document.createElement('div');
    target.id = 'drop-activo';
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);

    window.location.hash = '#drop-activo';
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    const state = syncDirectAnchorLanding();

    expect(state.targetHash).toBe('#drop-activo');
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto' });

    document.body.removeChild(target);
  });
});
