// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type {
  ScrollNavigationState,
  HeaderVisualState,
  ProgressLineState,
} from '../types/scroll-header';

describe('T002: Arnés de Pruebas Unitarias y Contratos de Scroll Header', () => {
  let originalRAF: typeof window.requestAnimationFrame;
  let originalCAF: typeof window.cancelAnimationFrame;
  let originalIO: typeof window.IntersectionObserver;

  beforeEach(() => {
    originalRAF = window.requestAnimationFrame;
    originalCAF = window.cancelAnimationFrame;
    originalIO = window.IntersectionObserver;
  });

  afterEach(() => {
    window.requestAnimationFrame = originalRAF;
    window.cancelAnimationFrame = originalCAF;
    window.IntersectionObserver = originalIO;
  });

  it('valida el contrato de ScrollNavigationState y su lógica de umbral a 50px', () => {
    const stateAtTop: ScrollNavigationState = {
      scrollY: 0,
      previousScrollY: 0,
      direction: 'idle',
      isScrolled: false,
      scrollRatio: 0.0,
    };
    expect(stateAtTop.scrollY).toBe(0);
    expect(stateAtTop.isScrolled).toBe(false);

    const stateScrolled: ScrollNavigationState = {
      scrollY: 51,
      previousScrollY: 0,
      direction: 'down',
      isScrolled: true,
      scrollRatio: 0.1,
    };
    expect(stateScrolled.scrollY).toBeGreaterThan(50);
    expect(stateScrolled.isScrolled).toBe(true);
  });

  it('valida el contrato de HeaderVisualState para modo transparente y modo scrolled', () => {
    const transparentState: HeaderVisualState = {
      mode: 'transparent',
      backgroundOpacity: 0.0,
      hasBoxShadow: false,
      hasTextShadow: false,
      theme: 'dark',
      isMobileMenuOpen: false,
    };
    expect(transparentState.mode).toBe('transparent');
    expect(transparentState.backgroundOpacity).toBe(0.0);

    const scrolledState: HeaderVisualState = {
      mode: 'scrolled',
      backgroundOpacity: 0.85,
      hasBoxShadow: true,
      hasTextShadow: true,
      theme: 'dark',
      isMobileMenuOpen: false,
    };
    expect(scrolledState.mode).toBe('scrolled');
    expect(scrolledState.backgroundOpacity).toBe(0.85);
    expect(scrolledState.hasBoxShadow).toBe(true);
    expect(scrolledState.hasTextShadow).toBe(true);
  });

  it('valida el contrato de ProgressLineState y su escala acotada [0, 1]', () => {
    const lineInitial: ProgressLineState = {
      scaleY: 0.0,
      gridTop: 800,
      gridBottom: 1600,
      isCompleted: false,
    };
    expect(lineInitial.scaleY).toBe(0.0);
    expect(lineInitial.isCompleted).toBe(false);

    const lineCompleted: ProgressLineState = {
      scaleY: 1.0,
      gridTop: 0,
      gridBottom: 800,
      isCompleted: true,
    };
    expect(lineCompleted.scaleY).toBe(1.0);
    expect(lineCompleted.isCompleted).toBe(true);
  });

  it('permite registrar e invocar mocks de requestAnimationFrame y IntersectionObserver de forma determinista', () => {
    const rafMock = vi.fn((cb: FrameRequestCallback) => {
      cb(16.6);
      return 1;
    });
    window.requestAnimationFrame = rafMock;

    let executed = false;
    window.requestAnimationFrame(() => {
      executed = true;
    });
    expect(rafMock).toHaveBeenCalledTimes(1);
    expect(executed).toBe(true);

    const observeMock = vi.fn();
    const unobserveMock = vi.fn();
    const disconnectMock = vi.fn();

    const ioMock = vi.fn().mockImplementation((_callback, _options) => ({
      observe: observeMock,
      unobserve: unobserveMock,
      disconnect: disconnectMock,
    }));
    window.IntersectionObserver = ioMock as any;

    const observer = new window.IntersectionObserver(() => {}, { threshold: 0.1 });
    const dummyElement = document.createElement('div');
    observer.observe(dummyElement);
    observer.unobserve(dummyElement);

    expect(observeMock).toHaveBeenCalledWith(dummyElement);
    expect(unobserveMock).toHaveBeenCalledWith(dummyElement);
  });
});
