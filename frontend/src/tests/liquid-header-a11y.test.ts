// @vitest-environment jsdom
import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setupMatchMediaMock, setupWebGL2Mock } from './helpers/liquid-header-test-utils';
import { initLiquidHeader } from '../scripts/liquid-header/index';

describe('Feature 028 - User Story 3: Modo Respetuoso de Accesibilidad y Eficiencia', () => {
  let container: HTMLElement;
  let slot: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="liquid-capsule-container" class="liquid-capsule-container">
        <div class="liquid-capsule-canvas-slot" data-liquid-canvas-slot="capsule"></div>
        <div class="liquid-capsule-refraction"></div>
        <div class="liquid-capsule-interactive-layer">
          <a href="/" class="brand-link">ZAVEN</a>
        </div>
      </div>
    `;
    container = document.getElementById('liquid-capsule-container')!;
    slot = container.querySelector('[data-liquid-canvas-slot="capsule"]')!;
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('activa modo respetuoso y NO monta Three.js canvas cuando prefers-reduced-motion: reduce está activo (FR-010, SC-004)', () => {
    setupMatchMediaMock({
      '(prefers-reduced-motion: reduce)': true,
      '(max-width: 767px)': false,
      '(pointer: coarse)': false,
    });

    const runtime = initLiquidHeader();

    expect(runtime).not.toBeNull();
    expect(container.classList.contains('mode-respectful')).toBe(true);
    expect(slot.querySelector('canvas')).toBeNull();
    expect(runtime?.fluidEngine).toBeNull();

    runtime?.destroy();
  });

  it('en dispositivos móviles habilita interacción táctil con el dedo y monta canvas si WebGL2 está disponible', () => {
    const cleanupWebGL = setupWebGL2Mock(true);
    setupMatchMediaMock({
      '(prefers-reduced-motion: reduce)': false,
      '(max-width: 767px)': true,
      '(pointer: coarse)': true,
    });

    const runtime = initLiquidHeader();

    expect(runtime).not.toBeNull();
    expect(container.classList.contains('mode-fluid-active')).toBe(true);
    expect(slot.querySelector('canvas')).not.toBeNull();
    expect(runtime?.fluidEngine).not.toBeNull();

    cleanupWebGL();
    runtime?.destroy();
  });

  it('pausa el render loop cuando la pestaña pasa a segundo plano (document.visibilityState === hidden) (SC-004)', () => {
    const cleanupWebGL = setupWebGL2Mock(true);
    setupMatchMediaMock({
      '(prefers-reduced-motion: reduce)': false,
      '(max-width: 767px)': false,
      '(pointer: coarse)': false,
    });

    const runtime = initLiquidHeader();

    if (runtime?.fluidEngine) {
      const pauseSpy = vi.spyOn(runtime.fluidEngine, 'pause');
      const resumeSpy = vi.spyOn(runtime.fluidEngine, 'resume');

      // Simular ocultar pestaña
      Object.defineProperty(document, 'visibilityState', {
        value: 'hidden',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(pauseSpy).toHaveBeenCalled();

      // Simular volver a la pestaña
      Object.defineProperty(document, 'visibilityState', {
        value: 'visible',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(resumeSpy).toHaveBeenCalled();
    }

    cleanupWebGL();
    runtime?.destroy();
  });

  it('garantiza tokens de sustrato sólido (--capsule-solid-bg) y opacidad de --tint en modos claro, oscuro y fallback/respetuoso', () => {
    const cssPath = path.resolve(__dirname, '../styles/components/liquid-header.css');
    const capsuleAstroPath = path.resolve(__dirname, '../components/public/LiquidHeaderCapsule.astro');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');
    const capsuleAstroContent = fs.readFileSync(capsuleAstroPath, 'utf-8');

    const lightBlockMatch = cssContent.match(/\.liquid-capsule-container\[data-theme='light'\]\s*\{([^}]*)\}/);
    const darkBlockMatch = cssContent.match(/\.liquid-capsule-container\[data-theme='dark'\][\s\S]*?\{([^}]*)\}/);

    expect(lightBlockMatch).not.toBeNull();
    expect(darkBlockMatch).not.toBeNull();

    const lightBlock = lightBlockMatch![1];
    const darkBlock = darkBlockMatch![1];

    const extractAlpha = (block: string, token: string): number | null => {
      const m = block.match(new RegExp(`${token}:\\s*rgba\\([^,]+,[^,]+,[^,]+,\\s*([\\d.]+)\\)`));
      return m ? parseFloat(m[1]) : null;
    };

    expect(extractAlpha(lightBlock, '--tint')).toBeGreaterThanOrEqual(0.8);
    expect(extractAlpha(darkBlock, '--tint')).toBeGreaterThanOrEqual(0.72);
    expect(extractAlpha(lightBlock, '--capsule-solid-bg')).toBeGreaterThanOrEqual(0.85);
    expect(extractAlpha(darkBlock, '--capsule-solid-bg')).toBeGreaterThanOrEqual(0.85);

    const respectfulMatch = cssContent.match(/\.liquid-capsule-container\.mode-respectful[\s\S]*?\{([^}]*)\}/);
    expect(respectfulMatch).not.toBeNull();
    expect(respectfulMatch![1]).toContain('var(--capsule-solid-bg');

    const reducedMotionMatch = cssContent.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\.liquid-capsule-container\s*\{([^}]*)\}/);
    expect(reducedMotionMatch).not.toBeNull();
    expect(reducedMotionMatch![1]).toContain('var(--capsule-solid-bg');

    expect(capsuleAstroContent).toContain(".liquid-capsule-container[data-theme='light']");
    expect(capsuleAstroContent).toContain(".liquid-capsule-container[data-theme='dark']");

    const brandLinkBlock = capsuleAstroContent.match(/\.brand-link\s*\{([^}]*)\}/)?.[1] ?? '';
    const brandWordmarkBlock = capsuleAstroContent.match(/\.brand-wordmark\s*\{([^}]*)\}/)?.[1] ?? '';
    const capsuleNavLinkBlock = capsuleAstroContent.match(/\.capsule-nav\s+\.nav-link\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(brandLinkBlock).toMatch(/transition:\s*none/);
    expect(brandWordmarkBlock).toMatch(/transition:\s*none/);
    expect(capsuleNavLinkBlock).toMatch(/transition:\s*none/);
  });
});
