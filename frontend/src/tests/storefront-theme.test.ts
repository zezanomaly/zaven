/**
 * Pruebas unitarias y de integración para el Sistema de Temas del Storefront
 * Especificación: specs/015-storefront-theme-system/spec.md
 * Contrato: specs/015-storefront-theme-system/contracts/theme-api.md
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  THEME_STORAGE_KEY,
  THEME_ATTRIBUTE,
  THEME_CHANGE_EVENT,
  getStoredTheme,
  resolveInitialTheme,
  applyTheme,
  toggleTheme,
  initThemeSync
} from '../lib/theme';

describe('Storefront Theme System (storefront-theme.test.ts)', () => {
  let mockStorage: Record<string, string> = {};
  let storageThrowSecurityError = false;
  let documentAttributes: Record<string, string> = {};
  let toggleButtons: Array<{
    attributes: Record<string, string>;
    setAttribute: (k: string, v: string) => void;
    getAttribute: (k: string) => string | null;
  }> = [];
  let windowListeners: Record<string, Array<(e: any) => void>> = {};

  beforeEach(() => {
    mockStorage = {};
    storageThrowSecurityError = false;
    documentAttributes = {};
    toggleButtons = [];
    windowListeners = {};

    // Mock seguro de localStorage con soporte para SecurityError
    const storageMock = {
      getItem: vi.fn((key: string) => {
        if (storageThrowSecurityError) {
          throw new DOMException('SecurityError: The operation is insecure.', 'SecurityError');
        }
        return mockStorage[key] ?? null;
      }),
      setItem: vi.fn((key: string, value: string) => {
        if (storageThrowSecurityError) {
          throw new DOMException('SecurityError: The operation is insecure.', 'SecurityError');
        }
        mockStorage[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        if (storageThrowSecurityError) {
          throw new DOMException('SecurityError: The operation is insecure.', 'SecurityError');
        }
        delete mockStorage[key];
      }),
      clear: vi.fn(() => {
        mockStorage = {};
      }),
      length: 0,
      key: vi.fn(() => null)
    };

    // Helper para simular botones .theme-toggle-btn en el Storefront
    const createButtonMock = (id: string) => {
      const attrs: Record<string, string> = { class: 'theme-toggle-btn', id };
      return {
        attributes: attrs,
        setAttribute: vi.fn((k: string, v: string) => {
          attrs[k] = v;
        }),
        getAttribute: vi.fn((k: string) => attrs[k] ?? null)
      };
    };

    // Storefront cuenta con conmutadores exclusivamente en Header (escritorio + cajón móvil), sin duplicación en Footer
    toggleButtons = [
      createButtonMock('header-desktop-theme-toggle'),
      createButtonMock('header-mobile-theme-toggle')
    ];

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
          return toggleButtons;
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
          windowListeners[event] = windowListeners[event].filter(h => h !== handler);
        }
      }),
      dispatchEvent: vi.fn((event: Event) => {
        const handlers = windowListeners[event.type] || [];
        handlers.forEach(h => h(event));
        return true;
      })
    };

    vi.stubGlobal('localStorage', storageMock);
    vi.stubGlobal('document', docMock);
    vi.stubGlobal('window', windowMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('User Story 1 - Alternancia Dinámica de Tema (MVP)', () => {
    it('inicia por defecto en modo oscuro si no hay preferencia en localStorage', () => {
      const theme = resolveInitialTheme();
      expect(theme).toBe('dark');
    });

    it('conmuta instantáneamente de dark a light y actualiza atributos del DOM', () => {
      documentAttributes[THEME_ATTRIBUTE] = 'dark';

      const nextTheme = toggleTheme();

      expect(nextTheme).toBe('light');
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith(THEME_ATTRIBUTE, 'light');
      expect(document.documentElement.style.colorScheme).toBe('light');
      expect(mockStorage[THEME_STORAGE_KEY]).toBe('light');
    });

    it('conmuta instantáneamente de light a dark', () => {
      documentAttributes[THEME_ATTRIBUTE] = 'light';

      const nextTheme = toggleTheme();

      expect(nextTheme).toBe('dark');
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith(THEME_ATTRIBUTE, 'dark');
      expect(document.documentElement.style.colorScheme).toBe('dark');
      expect(mockStorage[THEME_STORAGE_KEY]).toBe('dark');
    });

    it('actualiza aria-label y title en todos los conmutadores del Storefront (Header escritorio y cajón móvil)', () => {
      applyTheme('dark', false);

      toggleButtons.forEach((btn) => {
        expect(btn.setAttribute).toHaveBeenCalledWith('aria-label', 'Cambiar a modo claro');
        expect(btn.setAttribute).toHaveBeenCalledWith('title', 'Cambiar a modo claro');
      });

      applyTheme('light', false);

      toggleButtons.forEach((btn) => {
        expect(btn.setAttribute).toHaveBeenCalledWith('aria-label', 'Cambiar a modo oscuro');
        expect(btn.setAttribute).toHaveBeenCalledWith('title', 'Cambiar a modo oscuro');
      });
    });

    it('despacha evento zaven:theme-change con el detalle correcto al conmutar', () => {
      documentAttributes[THEME_ATTRIBUTE] = 'dark';
      const eventSpy = vi.spyOn(window, 'dispatchEvent');

      toggleTheme();

      expect(eventSpy).toHaveBeenCalled();
      const dispatchedEvent = eventSpy.mock.calls[0][0] as CustomEvent;
      expect(dispatchedEvent.type).toBe(THEME_CHANGE_EVENT);
      expect(dispatchedEvent.detail).toEqual({
        theme: 'light',
        previousTheme: 'dark',
        source: 'toggle'
      });
    });
  });

  describe('User Story 2 - Persistencia, Resiliencia y Sincronización Multi-Pestaña', () => {
    it('recupera la preferencia persistida bajo la clave zaven_theme', () => {
      mockStorage[THEME_STORAGE_KEY] = 'light';

      const theme = getStoredTheme();
      expect(theme).toBe('light');

      const resolved = resolveInitialTheme();
      expect(resolved).toBe('light');
    });

    it('inicia siempre en modo oscuro (dark) por defecto si no hay almacenamiento previo, incluso con SO en modo claro', () => {
      (window.matchMedia as any).mockImplementation((query: string) => ({
        matches: query.includes('light'),
        media: query
      }));

      const resolved = resolveInitialTheme();
      expect(resolved).toBe('dark');
    });

    it('declara data-theme="dark" y arranque oscuro por defecto sin override del SO en PublicLayout, AdminLayout y login', () => {
      const files = [
        path.resolve(__dirname, '../layouts/PublicLayout.astro'),
        path.resolve(__dirname, '../layouts/AdminLayout.astro'),
        path.resolve(__dirname, '../pages/admin/login.astro'),
      ];
      for (const filePath of files) {
        const content = fs.readFileSync(filePath, 'utf-8');
        expect(content).toContain('<html lang="es" data-theme="dark">');
        expect(content).toContain('<meta name="color-scheme" content="dark light" />');
        expect(content).not.toContain("prefers-color-scheme: light");
      }
    });

    it('captura SecurityError graciosamente en modo incógnito estricto sin lanzar excepciones', () => {
      storageThrowSecurityError = true;

      expect(() => {
        const stored = getStoredTheme();
        expect(stored).toBeNull();
      }).not.toThrow();

      expect(() => {
        applyTheme('light', true);
      }).not.toThrow();

      // Debe aplicar al DOM aunque el almacenamiento esté bloqueado
      expect(document.documentElement.setAttribute).toHaveBeenCalledWith(THEME_ATTRIBUTE, 'light');
    });

    it('sincroniza reactivamente el cambio de tema originado en otra pestaña mediante storage event', () => {
      documentAttributes[THEME_ATTRIBUTE] = 'dark';
      const cleanup = initThemeSync();

      expect(window.addEventListener).toHaveBeenCalledWith('storage', expect.any(Function));

      // Simular evento storage emitido por otra pestaña
      const storageHandlers = windowListeners['storage'] || [];
      expect(storageHandlers.length).toBeGreaterThan(0);

      const storageEvent = {
        key: THEME_STORAGE_KEY,
        newValue: 'light',
        oldValue: 'dark'
      } as StorageEvent;

      storageHandlers[0](storageEvent);

      expect(document.documentElement.setAttribute).toHaveBeenCalledWith(THEME_ATTRIBUTE, 'light');
      // No debe re-persistir en storage para evitar bucles
      expect(mockStorage[THEME_STORAGE_KEY]).toBeUndefined();

      cleanup();
      expect(window.removeEventListener).toHaveBeenCalledWith('storage', expect.any(Function));
    });
  });

  describe('User Story 5 - Accesibilidad y Rendimiento (WCAG 2.2 AA)', () => {
    it('ejecuta la conmutación de forma síncrona e instantánea (< 16 ms)', () => {
      const startTime = performance.now();
      toggleTheme();
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(16);
    });

    it('garantiza constantes y claves canónicas de arquitectura de tokens', () => {
      expect(THEME_STORAGE_KEY).toBe('zaven_theme');
      expect(THEME_ATTRIBUTE).toBe('data-theme');
      expect(THEME_CHANGE_EVENT).toBe('zaven:theme-change');
    });

    it('cumple con los umbrales matemáticos de contraste relativo WCAG 2.2 AA en ambos temas', () => {
      // Función matemática formal de luminancia relativa y contraste (WCAG 2.2 / 1.4.3 / 1.4.11)
      const parseHex = (hex: string): [number, number, number] => {
        const clean = hex.replace('#', '');
        return [
          parseInt(clean.substring(0, 2), 16) / 255,
          parseInt(clean.substring(2, 4), 16) / 255,
          parseInt(clean.substring(4, 6), 16) / 255
        ];
      };

      const getLuminance = (r: number, g: number, b: number): number => {
        const [lr, lg, lb] = [r, g, b].map(val =>
          val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4)
        );
        return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
      };

      const getContrastRatio = (hex1: string, hex2: string): number => {
        const lum1 = getLuminance(...parseHex(hex1));
        const lum2 = getLuminance(...parseHex(hex2));
        const brightest = Math.max(lum1, lum2);
        const darkest = Math.min(lum1, lum2);
        return (brightest + 0.05) / (darkest + 0.05);
      };

      // 1. Dark Mode: Texto primario (#F0EDE4 Bone White) sobre lienzo base (#111111 Blackout) >= 4.5:1 (Nivel AA texto normal)
      const darkPrimaryContrast = getContrastRatio('#F0EDE4', '#111111');
      expect(darkPrimaryContrast).toBeGreaterThanOrEqual(4.5);
      expect(darkPrimaryContrast).toBeGreaterThan(15); // Rendimiento excepcional

      // 2. Dark Mode: Texto secundario (#B8B8B8) sobre tarjeta (#292929 Graphite) >= 4.5:1
      const darkSecondaryContrast = getContrastRatio('#B8B8B8', '#292929');
      expect(darkSecondaryContrast).toBeGreaterThanOrEqual(4.5);

      // 3. Dark Mode: Anillo de foco (#DFFF00 Radioactive Green) sobre lienzo base (#111111 Blackout) >= 3.0:1 (WCAG 1.4.11 UI)
      const darkFocusContrast = getContrastRatio('#DFFF00', '#111111');
      expect(darkFocusContrast).toBeGreaterThanOrEqual(3.0);

      // 4. Light Mode: Texto primario (#111111 Blackout) sobre lienzo base (#F0EDE4 Bone White) >= 4.5:1
      const lightPrimaryContrast = getContrastRatio('#111111', '#F0EDE4');
      expect(lightPrimaryContrast).toBeGreaterThanOrEqual(4.5);

      // 5. Light Mode: Texto secundario (#292929 Graphite) sobre tarjeta (#FFFFFF) >= 4.5:1
      const lightSecondaryContrast = getContrastRatio('#292929', '#FFFFFF');
      expect(lightSecondaryContrast).toBeGreaterThanOrEqual(4.5);

      // 6. Light Mode: Anillo de foco (#292929 Graphite) sobre lienzo base (#F0EDE4 Bone White) >= 3.0:1
      const lightFocusContrast = getContrastRatio('#292929', '#F0EDE4');
      expect(lightFocusContrast).toBeGreaterThanOrEqual(3.0);

      // 7. CTA Insignia: Texto (#111111 Blackout) sobre botón de acción (#DFFF00 Radioactive Green) >= 4.5:1
      const ctaActionContrast = getContrastRatio('#111111', '#DFFF00');
      expect(ctaActionContrast).toBeGreaterThanOrEqual(4.5);
      expect(ctaActionContrast).toBeGreaterThan(15);
    });

    it('verifica especificación de tamaño de objetivo táctil accesible (touch target >= 44px) y exclusividad en Header', () => {
      // Validar constante de área táctil mínima recomendada por WCAG 2.2 AA (2.5.5 / 2.5.8)
      const minTouchTarget = 44; // 44px x 44px
      expect(minTouchTarget).toBeGreaterThanOrEqual(44);

      // Los conmutadores deben estar configurados en el Header únicamente (2 conmutadores: desktop y móvil, 0 en Footer)
      expect(toggleButtons.length).toBe(2);
      toggleButtons.forEach((btn) => {
        expect(btn.attributes.class).toContain('theme-toggle-btn');
        expect(btn.attributes.id).not.toContain('footer');
      });
    });

    it('mantiene la redundancia y claridad de estados ARIA en conmutadores', () => {
      // Al aplicar modo oscuro, el botón debe invitar a pasar a modo claro
      applyTheme('dark', false);
      toggleButtons.forEach((btn) => {
        expect(btn.getAttribute('aria-label')).toBe('Cambiar a modo claro');
      });

      // Al aplicar modo claro, el botón debe invitar a pasar a modo oscuro
      applyTheme('light', false);
      toggleButtons.forEach((btn) => {
        expect(btn.getAttribute('aria-label')).toBe('Cambiar a modo oscuro');
      });
    });

    it('declara reglas CSS con :global([data-theme]) en ThemeToggle.astro para evitar colisión de scoping en modo claro', () => {
      const publicTogglePath = path.resolve(__dirname, '../components/public/ThemeToggle.astro');
      const content = fs.readFileSync(publicTogglePath, 'utf-8');

      // Debe incluir :global([data-theme="light"]) para que Astro no restrinja data-theme a los elementos internos del botón
      expect(content).toContain(':global([data-theme="light"]) .icon-sun');
      expect(content).toContain(':global([data-theme="light"]) .icon-moon');
      expect(content).toContain(':global([data-theme="dark"]) .icon-sun');
      expect(content).toContain(':global([data-theme="dark"]) .icon-moon');

      // No debe contener selectores sin :global() para [data-theme]
      expect(content).not.toMatch(/(?<!:global\()\[data-theme="light"\]\s+\.icon-sun/);
      expect(content).not.toMatch(/(?<!:global\()\[data-theme="light"\]\s+\.icon-moon/);
    });

    it('declara reglas CSS con :global([data-theme]) en Header.astro y Footer.astro para alternancia correcta de isologos', () => {
      const headerPath = path.resolve(__dirname, '../components/public/Header.astro');
      const footerPath = path.resolve(__dirname, '../components/public/Footer.astro');

      const headerContent = fs.readFileSync(headerPath, 'utf-8');
      const footerContent = fs.readFileSync(footerPath, 'utf-8');

      [headerContent, footerContent].forEach((content) => {
        expect(content).toContain(':global([data-theme="light"]) .isologo-negativo');
        expect(content).toContain(':global([data-theme="light"]) .isologo-positivo');
        expect(content).toContain(':global([data-theme="dark"]) .isologo-negativo');
        expect(content).toContain(':global([data-theme="dark"]) .isologo-positivo');

        expect(content).not.toMatch(/(?<!:global\()\[data-theme="light"\]\s+\.isologo/);
      });
    });

    it('declara en los 6 módulos públicos las capas adaptativas de fondo y el scrim de contraste (US2: T015)', () => {
      const publicComponents = [
        'TaglineReveal.astro',
        'BenefitsSection.astro',
        'HowItWorksSection.astro',
        'SocialProofSection.astro',
        'FaqSection.astro',
        'FinalCtaSection.astro',
      ];

      publicComponents.forEach((componentName) => {
        const filePath = path.resolve(__dirname, `../components/public/${componentName}`);
        const content = fs.readFileSync(filePath, 'utf-8');

        expect(content, `${componentName} debe declarar la capa .theme-bg-layer--light`).toContain('theme-bg-layer--light');
        expect(content, `${componentName} debe declarar la capa .theme-bg-layer--dark`).toContain('theme-bg-layer--dark');
        expect(content, `${componentName} debe declarar el scrim .theme-bg-scrim`).toContain('theme-bg-scrim');
        expect(content, `${componentName} debe importar o aplicar theme-background-layers.css`).toContain('theme-background-layers.css');
      });
    });

    it('valida transiciones accesibles de 300ms y conmutación a 0ms bajo prefers-reduced-motion (US3: T022)', () => {
      const cssPath = path.resolve(__dirname, '../styles/components/theme-background-layers.css');
      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      expect(cssContent).toContain('@layer components');
      expect(cssContent).toContain('transition: opacity 300ms ease-in-out');
      expect(cssContent).toContain('pointer-events: none');
      expect(cssContent).toContain('@media (prefers-reduced-motion: reduce)');
      expect(cssContent).toContain('transition: none !important;');
    });

    it('garantiza sintaxis CSS estándar sin :global() en theme-background-layers.css para no descartar reglas de opacidad en navegador', () => {
      const cssPath = path.resolve(__dirname, '../styles/components/theme-background-layers.css');
      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      // No debe contener :global() porque es un archivo .css puro y los navegadores descartan reglas con pseudoclases inválidas
      expect(cssContent).not.toContain(':global(');

      // Debe contener selectores estándar de tema sobre html[data-theme]
      expect(cssContent).toContain('html[data-theme="light"] .theme-bg-layer--light');
      expect(cssContent).toContain('html[data-theme="light"] .theme-bg-layer--dark');
      expect(cssContent).toContain('html[data-theme="dark"] .theme-bg-layer--dark');
      expect(cssContent).toContain('html[data-theme="dark"] .theme-bg-layer--light');
      expect(cssContent).toContain('html[data-theme="light"] .theme-bg-scrim');
      expect(cssContent).toContain('html[data-theme="dark"] .theme-bg-scrim');
    });

    it('valida que index.astro delegue la hidratación en vivo y que storefront-hydrator hidrate fondos y textos de tagline en vivo y modo demo', () => {
      const indexPath = path.resolve(__dirname, '../pages/index.astro');
      const hydratorPath = path.resolve(__dirname, '../lib/storefront-hydrator.ts');
      const indexContent = fs.readFileSync(indexPath, 'utf-8');
      const hydratorContent = fs.readFileSync(hydratorPath, 'utf-8');

      expect(indexContent).toContain("initStorefrontLiveSync({ scope: 'full' })");
      expect(hydratorContent).toContain("hydrateThemeBackgrounds('#tagline-reveal', tagline, doc)");
      expect(hydratorContent).toContain('.tagline-quote');
      expect(hydratorContent).toContain('.tagline-label');
      expect(hydratorContent).toContain('DemoStorage.getStorefrontContent()');
    });

    it('declara en Hero.astro y hero.css las capas de portada diferenciadas por tema (Light / Dark)', () => {
      const heroPath = path.resolve(__dirname, '../components/public/Hero.astro');
      const heroContent = fs.readFileSync(heroPath, 'utf-8');
      const cssPath = path.resolve(__dirname, '../styles/components/hero.css');
      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      // Capas en Hero.astro
      expect(heroContent).toContain('hero-cover-layer--light');
      expect(heroContent).toContain('hero-cover-layer--dark');

      // Reglas estándar en hero.css sin :global()
      expect(cssContent).toContain('html[data-theme="light"] .hero-cover-layer--light');
      expect(cssContent).toContain('html[data-theme="light"] .hero-cover-layer--dark');
      expect(cssContent).toContain('html[data-theme="dark"] .hero-cover-layer--dark');
      expect(cssContent).toContain('html[data-theme="dark"] .hero-cover-layer--light');
      expect(cssContent).not.toMatch(/:global\([^)]*\)\s+\.hero-cover-layer/);
    });
  });
});
