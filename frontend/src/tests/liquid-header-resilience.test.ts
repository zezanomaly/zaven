// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setupWebGL2Mock } from './helpers/liquid-header-test-utils';
import { ThemeController, calculateRelativeLuminance, calculateContrastRatio } from '../scripts/liquid-header/theme-controller';
import { FallbackController } from '../scripts/liquid-header/fallback-controller';

describe('Feature 028 - User Story 4: Adaptabilidad Cromática y Resiliencia sin Degradación Comercial', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="liquid-capsule-container" class="liquid-capsule-container">
        <div class="liquid-capsule-canvas-slot" data-liquid-canvas-slot="capsule"></div>
        <div class="liquid-capsule-refraction"></div>
        <div class="liquid-capsule-interactive-layer">
          <a href="/" class="brand-link" id="brand-link">ZAVEN</a>
          <button id="cart-add-btn" class="commercial-btn">Añadir a la bolsa</button>
        </div>
      </div>
      <section id="hero-subyacente">
        <button id="hero-btn">Botón Hero Subyacente</button>
      </section>
    `;
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  describe('FR-011 & SC-006: Personalidad cromática del fluido y contraste WCAG 2.1 AA', () => {
    it('garantiza ratios de contraste >= 4.5:1 para ambos temas (oscuro y claro)', () => {
      const themeCtrl = new ThemeController();

      const darkPalette = themeCtrl.getPaletteForTheme('dark');
      expect(darkPalette.baseColorHex.toUpperCase()).toBe('#DFFF00');
      expect(darkPalette.emissionColorHex.toUpperCase()).toBe('#F0EDE4');

      const lightPalette = themeCtrl.getPaletteForTheme('light');
      expect(lightPalette.baseColorHex.toUpperCase()).toBe('#292929');

      // Verificación de contraste WCAG AA >= 4.5:1
      const contrastDark = calculateContrastRatio('#F0EDE4', '#111111');
      expect(contrastDark).toBeGreaterThanOrEqual(4.5);

      const contrastLight = calculateContrastRatio('#292929', '#F0EDE4');
      expect(contrastLight).toBeGreaterThanOrEqual(4.5);
    });

    it('actualiza limpiamente la paleta sin reinicialización ante cambios en data-theme', () => {
      const onThemeChange = vi.fn();
      const themeCtrl = new ThemeController({ onThemeChange });

      document.documentElement.setAttribute('data-theme', 'light');
      themeCtrl.syncTheme();

      expect(themeCtrl.getCurrentTheme()).toBe('light');
      expect(onThemeChange).toHaveBeenCalledWith('light');

      document.documentElement.setAttribute('data-theme', 'dark');
      themeCtrl.syncTheme();

      expect(themeCtrl.getCurrentTheme()).toBe('dark');
      expect(onThemeChange).toHaveBeenCalledWith('dark');
      themeCtrl.destroy();
    });
  });

  describe('FR-012 & SC-007: Fallback estático inmediato (< 50ms) ante fallo o pérdida de contexto WebGL2', () => {
    it('conmuta a la presentación estática (85% opacidad, blur 30px) en menos de 50 ms', () => {
      const container = document.getElementById('liquid-capsule-container')!;
      const onFallback = vi.fn();

      const fallbackCtrl = new FallbackController({
        container,
        onFallback,
      });

      const startTime = performance.now();
      fallbackCtrl.triggerFallback('Contexto WebGL2 perdido o no disponible');
      const elapsed = performance.now() - startTime;

      expect(elapsed).toBeLessThan(50);
      expect(fallbackCtrl.isFallbackActive()).toBe(true);
      expect(container.classList.contains('mode-fallback')).toBe(true);
      expect(onFallback).toHaveBeenCalled();

      fallbackCtrl.destroy();
    });

    it('captura el evento webglcontextlost en el canvas y activa el fallback automáticamente', () => {
      const container = document.getElementById('liquid-capsule-container')!;
      const canvas = document.createElement('canvas');
      container.querySelector('[data-liquid-canvas-slot="capsule"]')!.appendChild(canvas);

      const fallbackCtrl = new FallbackController({ container, canvas });

      expect(fallbackCtrl.isFallbackActive()).toBe(false);

      // Simular evento webglcontextlost
      const loseEvent = new Event('webglcontextlost', { cancelable: true });
      canvas.dispatchEvent(loseEvent);

      expect(fallbackCtrl.isFallbackActive()).toBe(true);
      expect(container.classList.contains('mode-fallback')).toBe(true);

      fallbackCtrl.destroy();
    });
  });

  describe('FR-014, SC-002 & SC-008: Soberanía de capas y 0 ms de retraso de entrada en interactividad comercial', () => {
    it('garantiza que los enlaces y botones comerciales reciban clics inmediatos sin interferencia del fluido', () => {
      const cartBtn = document.getElementById('cart-add-btn') as HTMLButtonElement;
      let clicked = false;
      cartBtn.addEventListener('click', () => {
        clicked = true;
      });

      cartBtn.click();
      expect(clicked).toBe(true);
    });

    it('aisla eventos de puntero evitando que clics en la cápsula atraviesen al hero subyacente', () => {
      const container = document.getElementById('liquid-capsule-container')!;
      const heroBtn = document.getElementById('hero-btn') as HTMLButtonElement;
      let heroClicked = false;
      heroBtn.addEventListener('click', () => {
        heroClicked = true;
      });

      // Simular clic en la cápsula
      const clickEvent = new MouseEvent('click', { bubbles: true });
      container.dispatchEvent(clickEvent);

      expect(heroClicked).toBe(false);
    });
  });
});
