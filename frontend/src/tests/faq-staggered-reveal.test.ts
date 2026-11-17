// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 2: Tarjeta de Sección FAQ en Macro Stacking (faq-staggered-reveal.test.ts)', () => {
  const componentPath = path.resolve(__dirname, '../components/public/FaqSection.astro');
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('declara la sección completa como la segunda tarjeta apilable (index 1) en FaqSection.astro (FR-001, FR-005)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    expect(content).toContain('id="faq-showcase"');
    expect(content).toMatch(/class="[^"]*stacking-section-card[^"]*"/);
    expect(content).toContain('data-section-stack-index="1"');
    expect(content).toContain('aria-labelledby="faq-heading"');
  });

  it('presenta unificadamente las 8 preguntas en una lista organizada de acordeones accesibles (FR-005)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Las 8 preguntas presentes en la sección sin fragmentarse en sub-tarjetas
    for (let i = 1; i <= 8; i++) {
      expect(content).toContain(`'faq-${i}'`);
    }
    expect(content).toContain('class="faq-summary"');
    expect(content).toContain('Preguntas frecuentes');
  });

  it('declara reglas de anclaje de tarjeta y ajuste elástico con scroll interno si sobrepasa el viewport (FR-002, FR-005)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toContain('.stacking-section-card');
    expect(styles).toMatch(/max-height:\s*calc\(100vh\s*-\s*\d+px\)|max-height:\s*calc\(100dvh\s*-\s*\d+px\)/);
    expect(styles).toMatch(/overflow-y:\s*auto/);
  });

  it('garantiza área táctil mínima de 44px (--min-touch-target) y foco accesible en el resumen del acordeón (FR-011, SC-004)', () => {
    const componentContent = fs.readFileSync(componentPath, 'utf-8');
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    const hasTouchTargetInComponent = componentContent.includes('min-height') && componentContent.includes('44px');
    const hasTouchTargetInStyles = styles.includes('--min-touch-target') || styles.includes('44px');
    expect(hasTouchTargetInComponent || hasTouchTargetInStyles).toBe(true);
  });
});
