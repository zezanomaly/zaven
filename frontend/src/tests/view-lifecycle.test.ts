import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { debounce, initViewLifecycle } from '../lib/lifecycle';

describe('View Lifecycle Orchestrator & Debounce (US2 / FR-003, FR-008)', () => {
  let originalDocument: any;
  let originalWindow: any;

  beforeEach(() => {
    vi.useFakeTimers();
    originalDocument = (globalThis as any).document;
    originalWindow = (globalThis as any).window;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalDocument !== undefined) {
      Object.defineProperty(globalThis, 'document', {
        value: originalDocument,
        writable: true,
        configurable: true,
      });
    } else {
      delete (globalThis as any).document;
    }

    if (originalWindow !== undefined) {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        writable: true,
        configurable: true,
      });
    } else {
      delete (globalThis as any).window;
    }
  });

  describe('debounce utility', () => {
    it('agrupa múltiples invocaciones consecutivas ejecutando solo la última con el delay configurado (250ms)', () => {
      const mockFn = vi.fn();
      const debouncedFn = debounce(mockFn, 250);

      debouncedFn('llamada 1');
      debouncedFn('llamada 2');
      debouncedFn('llamada 3');

      expect(mockFn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(249);
      expect(mockFn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('llamada 3');
    });

    it('utiliza 250ms de espera por defecto si no se especifica el parámetro de delay', () => {
      const mockFn = vi.fn();
      const debouncedFn = debounce(mockFn);

      debouncedFn(42);
      vi.advanceTimersByTime(200);
      expect(mockFn).not.toHaveBeenCalled();

      vi.advanceTimersByTime(50);
      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith(42);
    });
  });

  describe('initViewLifecycle orchestrator', () => {
    it('degrada de manera segura sin lanzar excepciones cuando document no está definido (entorno SSR)', () => {
      delete (globalThis as any).document;
      const onReady = vi.fn();

      expect(() => {
        initViewLifecycle({
          pageId: 'ssr-page',
          onReady,
        });
      }).not.toThrow();

      expect(onReady).not.toHaveBeenCalled();
    });

    it('ejecuta onReady asíncronamente cuando el documento ya está listo (readyState === "complete")', async () => {
      const onReady = vi.fn();
      const docMock = {
        readyState: 'complete',
        addEventListener: vi.fn(),
        querySelector: vi.fn(),
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });

      initViewLifecycle({
        pageId: 'complete-page',
        onReady,
      });

      expect(onReady).not.toHaveBeenCalled();

      // Avanzar temporizadores para el setTimeout(..., 0)
      vi.advanceTimersByTime(1);
      await Promise.resolve();

      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('registra evento DOMContentLoaded con { once: true } cuando document.readyState es "loading"', async () => {
      const onReady = vi.fn();
      let domContentLoadedListener: any = null;

      const docMock = {
        readyState: 'loading',
        addEventListener: vi.fn((event: string, handler: any) => {
          if (event === 'DOMContentLoaded') {
            domContentLoadedListener = handler;
          }
        }),
        querySelector: vi.fn(),
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });

      initViewLifecycle({
        pageId: 'loading-page',
        onReady,
      });

      expect(docMock.addEventListener).toHaveBeenCalledWith('DOMContentLoaded', expect.any(Function), { once: true });
      expect(onReady).not.toHaveBeenCalled();

      // Disparar el listener de DOMContentLoaded
      expect(domContentLoadedListener).toBeTypeOf('function');
      domContentLoadedListener();
      await Promise.resolve();

      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('captura graciosamente errores lanzados en onReady sin propagar excepciones no controladas', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const errorMock = new Error('Fallo simulado en bootstrap');
      const onReady = vi.fn(() => {
        throw errorMock;
      });

      const docMock = {
        readyState: 'complete',
        addEventListener: vi.fn(),
        querySelector: vi.fn(),
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });

      expect(() => {
        initViewLifecycle({
          pageId: 'failing-page',
          onReady,
        });
        vi.advanceTimersByTime(1);
      }).not.toThrow();

      await Promise.resolve();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('[Lifecycle:failing-page]'),
        errorMock
      );

      consoleErrorSpy.mockRestore();
    });

    it('registra cleanup hook en beforeunload cuando se provee la función cleanup', () => {
      const cleanupMock = vi.fn();
      let beforeUnloadHandler: any = null;

      const winMock = {
        addEventListener: vi.fn((event: string, handler: any) => {
          if (event === 'beforeunload') {
            beforeUnloadHandler = handler;
          }
        }),
      };

      const docMock = {
        readyState: 'complete',
        addEventListener: vi.fn(),
        querySelector: vi.fn(),
      };

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });

      Object.defineProperty(globalThis, 'window', {
        value: winMock,
        writable: true,
        configurable: true,
      });

      initViewLifecycle({
        pageId: 'cleanup-page',
        onReady: vi.fn(),
        cleanup: cleanupMock,
      });

      expect(winMock.addEventListener).toHaveBeenCalledWith('beforeunload', expect.any(Function), { once: true });
      expect(cleanupMock).not.toHaveBeenCalled();

      // Simular evento beforeunload
      beforeUnloadHandler();
      expect(cleanupMock).toHaveBeenCalledTimes(1);
    });
  });
});
