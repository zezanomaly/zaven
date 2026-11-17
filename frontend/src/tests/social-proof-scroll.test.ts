// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 1: Tarjeta de Sección Prueba Social en Macro Stacking (social-proof-scroll.test.ts)', () => {
  const componentPath = path.resolve(__dirname, '../components/public/SocialProofSection.astro');
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('declara la sección completa como la primera tarjeta apilable (index 0) en SocialProofSection.astro (FR-001, FR-004)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    expect(content).toContain('id="social-proof-showcase"');
    expect(content).toMatch(/class="[^"]*stacking-section-card[^"]*"/);
    expect(content).toContain('data-section-stack-index="0"');
    expect(content).toContain('aria-labelledby="proof-heading"');
  });

  it('presenta unificadamente las métricas institucionales y los 3 testimonios en su diseño orgánico (FR-004)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Métricas institucionales unificadas
    expect(content).toContain('100');
    expect(content).toContain('Piezas numeradas por drop');
    expect(content).toContain('240g');
    expect(content).toContain('4.9/5');

    // Testimonios de creativos en layout de sección
    expect(content).toContain('Mateo Cifuentes');
    expect(content).toContain('Director Creativo');
    expect(content).toContain('Juliana Vargas');
    expect(content).toContain('Diseñadora Gráfica');
    expect(content).toContain('Daniel Restrepo');
    expect(content).toContain('Arquitecto y Coleccionista');
    expect(content).toContain('rating-stars');
    expect(content).toContain('aria-label="Calificación 5 de 5 estrellas"');
  });

  it('declara las reglas de tarjeta de sección sticky y z-index escalonado en scroll-animations.css (FR-002, FR-007)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toContain('.stacking-section-card');
    expect(styles).toMatch(/position:\s*sticky/);
    expect(styles).toMatch(/top:\s*calc\(var\(--header-height,\s*72px\)\s*\+\s*\(var\(--section-stack-index,\s*0\)\s*\*\s*var\(--stack-offset-step,\s*24px\)\)\)/);
    expect(styles).toMatch(/z-index:\s*calc\(var\(--z-stack-base,\s*10\)\s*\+\s*var\(--section-stack-index,\s*0\)\)/);
  });

  it('declara tokens de escala decreciente (0.95 / 0.90), atenuación lumínica y sombra difusa para la pila (FR-003)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/--stack-scale-subjacent:\s*0\.95/);
    expect(styles).toMatch(/--stack-scale-floor:\s*0\.90/);
    expect(styles).toMatch(/--stack-dimming-opacity:\s*0\.90/);
    expect(styles).toMatch(/--stack-shadow-blur:\s*16px/);
  });

  it('implementa un carrusel horizontal accesible con flechas prev/next para evitar el desbordamiento de las tarjetas', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Estructura del carrusel con controles de flechas
    expect(content).toContain('data-testimonials-carousel');
    expect(content).toContain('id="proof-carousel-prev"');
    expect(content).toContain('id="proof-carousel-next"');
    expect(content).toContain('id="testimonials-track"');

    // Accesibilidad y áreas táctiles mínimas (≥ 44px)
    expect(content).toMatch(/aria-label="[^"]*testimonio anterior[^"]*"/i);
    expect(content).toMatch(/aria-label="[^"]*siguiente testimonio[^"]*"/i);
    expect(content).toMatch(/min-height:\s*(44px|var\(--min-touch-target)/);

    // Desplazamiento horizontal snap y ocultamiento de barra tosca
    expect(content).toMatch(/scroll-snap-type:\s*x\s+mandatory/);
    expect(content).toMatch(/overflow-x:\s*auto/);

    // Soporte interactivo y respeto a prefers-reduced-motion
    expect(content).toContain('scrollBy');
    expect(content).toContain('prefers-reduced-motion');
  });
});
