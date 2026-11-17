// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 4: Puesta a Tierra en Foco y Blindaje Honeypot (lead-capture-grounding.test.ts)', () => {
  const formPath = path.resolve(__dirname, '../components/public/LeadCaptureForm.astro');
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');

  it('declara reglas estrictas de puesta a tierra en :focus-within, .is-interaction-grounded y elevación de capa (FR-008, CHK027)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/\.stacking-section-card:focus-within/);
    expect(styles).toMatch(/:focus-within[^}]*transform:\s*none\s*!important/);
    expect(styles).toMatch(/:focus-within[^}]*transition:\s*none\s*!important/);
    expect(styles).toMatch(/:focus-within[^}]*animation:\s*none\s*!important/);
    expect(styles).toMatch(/z-index:\s*(40|var\(--z-stack-grounded-focus,\s*40\))\s*!important/);
  });

  it('declara dimensionamiento dinámico mediante dvh/svh para aislar el contenedor ante teclados virtuales (FR-009, CHK027)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/min-height:\s*100dvh/);
    expect(styles).toMatch(/min-height:\s*100svh/);
  });

  it('preserva estrictamente los atributos invariantes del campo honeypot anti-spam en LeadCaptureForm.astro (FR-006, CHK031)', () => {
    const formContent = fs.readFileSync(formPath, 'utf-8');

    expect(formContent).toContain('name="website"');
    expect(formContent).toContain('tabindex="-1"');
    expect(formContent).toContain('aria-hidden="true"');
    expect(formContent).toContain('autocomplete="off"');
    expect(formContent).toContain('class="honeypot-field"');
  });

  it('garantiza área táctil mínima de 44px en botón de envío e input del formulario (FR-011, SC-004)', () => {
    const formContent = fs.readFileSync(formPath, 'utf-8');

    expect(formContent).toMatch(/min-height:\s*(44px|var\(--min-touch-target)/);
  });
});
