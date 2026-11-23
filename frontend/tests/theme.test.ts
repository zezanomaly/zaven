/**
 * Pruebas unitarias para el módulo de gestión de temas ZAVEN (theme.ts)
 * Especificación: specs/004-admin-theme-system/contracts/theme-api.md
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  THEME_ATTRIBUTE,
  THEME_CHANGE_EVENT,
  getStoredTheme,
  getSystemTheme,
  resolveInitialTheme,
  getCurrentTheme,
  applyTheme,
  toggleTheme,
  initThemeSync
} from '../src/lib/theme';

describe('ZAVEN Theme Manager (theme.ts)', () => {
  let mockStorage: Record<string, string> = {};
  let storageThrowError = false;
  let documentAttributes: Record<string, string> = {};
  let buttonsInDom: Array<{ attributes: Record<string, string>; setAttribute: (k: string, v: string) => void; getAttribute: (k: string) => string | null }> = [];
  let windowListeners: Record<string, Array<(e: any) => void>> = {};

  beforeEach(() => {
    mockStorage = {};
    storageThrowError = false;
    documentAttributes = {};
    buttonsInDom = [];
    windowListeners = {};

    // Mock seguro de localStorage
    const storageMock = {
      getItem: vi.fn((key: string) => {
        if (storageThrowError) {
          throw new Error('SecurityError: The operation is insecure.');
        }
        return mockStorage[key] ?? null;
      }),
      setItem: vi.fn((key: string, value: string) => {
        if (storageThrowError) {
          throw new Error('SecurityError: The operation is insecure.');
        }
        mockStorage[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        if (storageThrowError) {
          throw new Error('SecurityError: The operation is insecure.');
        }
        delete mockStorage[key];
      }),
      clear: vi.fn(() => {
        mockStorage = {};
      }),
      length: 0,
      key: vi.fn(() => null)
    };

    const docMock = {
      documentElement: {
        getAttribute: vi.fn((attr: string) => documentAttributes[attr] ?? null),
        setAttribute: vi.fn((attr: string, val: string) => {
          documentAttributes[attr] = val;
        }),
        removeAttribute: vi.fn((attr: string) => {
          delete documentAttributes[attr];
        }),
        style: {
          colorScheme: ''
        }
      },
      querySelectorAll: vi.fn((selector: string) => {
        if (selector === '.theme-toggle-btn') {
          return buttonsInDom;
        }
        return [];
      })
    };

    const windowMock = {
      localStorage: storageMock,
      matchMedia: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      })),
      addEventListener: vi.fn((event: string, handler: (e: any) => void) => {
        if (!windowListeners[event]) {
          windowListeners[event] = [];
        }
        windowListeners[event].push(handler);
      }),
      removeEventListener: vi.fn((event: string, handler: (e: any) => void) => {
        if (windowListeners[event]) {
          windowListeners[event] = windowListeners[event].filter((h) => h !== handler);
        }
      }),
      dispatchEvent: vi.fn((event: any) => {
        const handlers = windowListeners[event.type] || [];
        handlers.forEach((h) => h(event));
        return true;
      })
    };

    Object.defineProperty(globalThis, 'document', {
      value: docMock,
      writable: true,
      configurable: true
    });

    Object.defineProperty(globalThis, 'window', {
      value: windowMock,
      writable: true,
      configurable: true
    });

    if (typeof globalThis.CustomEvent === 'undefined') {
      class MockCustomEvent {
        type: string;
        detail: any;
        constructor(type: string, params: { detail?: any } = {}) {
          this.type = type;
          this.detail = params.detail;
        }
      }
      Object.defineProperty(globalThis, 'CustomEvent', {
        value: MockCustomEvent,
        writable: true,
        configurable: true
      });
    }

    if (typeof globalThis.StorageEvent === 'undefined') {
      class MockStorageEvent {
        type: string;
        key: string | null;
        newValue: string | null;
        constructor(type: string, init?: { key?: string; newValue?: string }) {
          this.type = type;
          this.key = init?.key ?? null;
          this.newValue = init?.newValue ?? null;
        }
      }
      Object.defineProperty(globalThis, 'StorageEvent', {
        value: MockStorageEvent,
        writable: true,
        configurable: true
      });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Constantes del Contrato', () => {
    it('debe exponer las claves y atributos canónicos especificados', () => {
      expect(THEME_STORAGE_KEY).toBe('zaven_theme');
      expect(THEME_ATTRIBUTE).toBe('data-theme');
      expect(THEME_CHANGE_EVENT).toBe('zaven:theme-change');
    });
  });

  describe('getStoredTheme()', () => {
    it('debe retornar "dark" o "light" si existe un valor válido en localStorage', () => {
      mockStorage['zaven_theme'] = 'dark';
      expect(getStoredTheme()).toBe('dark');

      mockStorage['zaven_theme'] = 'light';
      expect(getStoredTheme()).toBe('light');
    });

    it('debe retornar null si no existe valor o si el valor almacenado es inválido', () => {
      expect(getStoredTheme()).toBeNull();

      mockStorage['zaven_theme'] = 'invalid_theme';
      expect(getStoredTheme()).toBeNull();

      mockStorage['zaven_theme'] = '';
      expect(getStoredTheme()).toBeNull();
    });

    it('debe manejar SecurityError (modo incógnito estricto) de forma segura retornando null sin arrojar excepciones', () => {
      storageThrowError = true;
      expect(() => getStoredTheme()).not.toThrow();
      expect(getStoredTheme()).toBeNull();
    });
  });

  describe('getSystemTheme()', () => {
    it('debe retornar "light" cuando matchMedia indica preferencia light', () => {
      const customMatchMedia = vi.fn((query: string) => ({
        matches: query.includes('prefers-color-scheme: light'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      }));

      window.matchMedia = customMatchMedia;
      vi.stubGlobal('matchMedia', customMatchMedia);

      expect(getSystemTheme()).toBe('light');
    });

    it('debe retornar "dark" cuando el sistema prefiere oscuro o matchMedia falla', () => {
      expect(getSystemTheme()).toBe('dark');
    });
  });

  describe('resolveInitialTheme()', () => {
    it('debe priorizar el tema guardado en localStorage sobre la preferencia del sistema', () => {
      mockStorage['zaven_theme'] = 'light';
      // Sistema configurado en oscuro
      expect(resolveInitialTheme()).toBe('light');
    });

    it('debe iniciar siempre en "dark" cuando no hay tema guardado, incluso si el sistema operativo prefiere modo claro', () => {
      const customMatchMedia = vi.fn((query: string) => ({
        matches: query.includes('prefers-color-scheme: light'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      }));

      window.matchMedia = customMatchMedia;
      vi.stubGlobal('matchMedia', customMatchMedia);

      expect(resolveInitialTheme()).toBe('dark');
    });

    it('debe retornar "dark" institucional como tema inicial predeterminado sin selección previa', () => {
      expect(resolveInitialTheme()).toBe('dark');
    });
  });

  describe('applyTheme()', () => {
    it('debe actualizar el atributo data-theme y color-scheme en el documento', () => {
      applyTheme('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(document.documentElement.style.colorScheme).toBe('light');
      expect(mockStorage['zaven_theme']).toBe('light');
    });

    it('no debe escribir en localStorage si persist es false', () => {
      applyTheme('light', false);
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(mockStorage['zaven_theme']).toBeUndefined();
    });

    it('debe actualizar accesibilidad (aria-label y title) en botones .theme-toggle-btn en el DOM', () => {
      const btnMock = {
        attributes: { 'aria-label': 'inicial', 'title': 'inicial' } as Record<string, string>,
        setAttribute: vi.fn((k: string, v: string) => {
          btnMock.attributes[k] = v;
        }),
        getAttribute: vi.fn((k: string) => btnMock.attributes[k] ?? null)
      };
      buttonsInDom.push(btnMock);

      applyTheme('dark');
      expect(btnMock.getAttribute('aria-label')).toBe('Cambiar a modo claro');
      expect(btnMock.getAttribute('title')).toBe('Cambiar a modo claro');

      applyTheme('light');
      expect(btnMock.getAttribute('aria-label')).toBe('Cambiar a modo oscuro');
      expect(btnMock.getAttribute('title')).toBe('Cambiar a modo oscuro');
    });

    it('debe despachar el evento personalizado zaven:theme-change', () => {
      const listener = vi.fn();
      window.addEventListener(THEME_CHANGE_EVENT, listener);

      applyTheme('light');
      expect(listener).toHaveBeenCalled();

      window.removeEventListener(THEME_CHANGE_EVENT, listener);
    });

    it('debe tolerar fallos de escritura en localStorage sin romper la ejecución', () => {
      storageThrowError = true;
      expect(() => applyTheme('light')).not.toThrow();
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    });
  });

  describe('getCurrentTheme() y toggleTheme()', () => {
    it('getCurrentTheme debe retornar el tema activo del documento', () => {
      document.documentElement.setAttribute('data-theme', 'light');
      expect(getCurrentTheme()).toBe('light');

      document.documentElement.setAttribute('data-theme', 'dark');
      expect(getCurrentTheme()).toBe('dark');

      document.documentElement.removeAttribute('data-theme');
      expect(getCurrentTheme()).toBe('dark');
    });

    it('toggleTheme debe conmutar de dark a light y viceversa de manera idempotente', () => {
      applyTheme('dark');
      const next1 = toggleTheme();
      expect(next1).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(mockStorage['zaven_theme']).toBe('light');

      const next2 = toggleTheme();
      expect(next2).toBe('dark');
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(mockStorage['zaven_theme']).toBe('dark');
    });
  });

  describe('initThemeSync()', () => {
    it('debe sincronizar el tema reactivamente cuando se recibe un evento storage en otra pestaña', () => {
      applyTheme('dark');
      const cleanup = initThemeSync();

      // Simular evento storage disparado por otra pestaña
      const event = new StorageEvent('storage', {
        key: 'zaven_theme',
        newValue: 'light'
      });
      window.dispatchEvent(event);

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      cleanup();
    });

    it('debe ignorar eventos storage con claves distintas o valores inválidos', () => {
      applyTheme('dark');
      const cleanup = initThemeSync();

      const event = new StorageEvent('storage', {
        key: 'otra_clave',
        newValue: 'light'
      });
      window.dispatchEvent(event);
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

      const invalidEvent = new StorageEvent('storage', {
        key: 'zaven_theme',
        newValue: 'invalid_value'
      });
      window.dispatchEvent(invalidEvent);
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

      cleanup();
    });
  });
});
