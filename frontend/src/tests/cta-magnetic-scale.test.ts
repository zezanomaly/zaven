// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 3: Tarjeta de Sección CTA y CTA Final en Macro Stacking (cta-magnetic-scale.test.ts)', () => {
  const componentPath = path.resolve(__dirname, '../components/public/FinalCtaSection.astro');
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('declara la sección completa como la tercera tarjeta apilable (index 2) en FinalCtaSection.astro (FR-001, FR-006)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    expect(content).toContain('id="final-cta-showcase"');
    expect(content).toMatch(/class="[^"]*stacking-section-card[^"]*"/);
    expect(content).toContain('data-section-stack-index="2"');
    expect(content).toContain('aria-labelledby="final-cta-heading"');
  });

  it('declara la llamada a la acción hacia #drop-activo y el formulario LeadCapture con data-grounding-container (FR-006, FR-008)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    expect(content).toContain('id="final-primary-cta"');
    expect(content).toContain('href="#drop-activo"');
    expect(content).toContain('cta-arrow-icon');
    expect(content).toContain('El arte gráfico no espera a nadie');
    expect(content).toContain('data-grounding-container="true"');
    expect(content).toContain('LeadCaptureForm');
  });

  it('declara reglas CSS de puesta a tierra (:focus-within) y elevación de z-index a 40 para la tarjeta de formulario (FR-008, CHK027)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/\.stacking-section-card:focus-within/);
    expect(styles).toMatch(/transform:\s*none\s*!important/);
    expect(styles).toMatch(/z-index:\s*(40|var\(--z-stack-grounded-focus,\s*40\))\s*!important/);
  });

  it('declara dimensionamiento dinámico con 100dvh / 100svh para aislar el layout frente al teclado virtual (FR-009)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/min-height:\s*100dvh/);
    expect(styles).toMatch(/min-height:\s*100svh/);
  });
});
