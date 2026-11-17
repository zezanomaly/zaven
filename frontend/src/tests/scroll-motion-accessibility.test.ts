// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 4: Desconexión Accesible y Modo Estático (scroll-motion-accessibility.test.ts)', () => {
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');
  const tokensPath = path.resolve(__dirname, '../styles/tokens/_aliases.css');

  it('declara neutralización estática completa bajo prefers-reduced-motion: reduce en tarjetas de sección (FR-010, SC-004)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/);
    expect(styles).toMatch(/\.conversion-sections-stack\s*\{[^}]*height:\s*auto\s*!important/);
    expect(styles).toMatch(/\.stacking-section-card[^}]*position:\s*relative\s*!important/);
    expect(styles).toMatch(/\.stacking-section-card[^}]*top:\s*auto\s*!important/);
    expect(styles).toMatch(/\.stacking-section-card[^}]*margin-bottom:\s*32px\s*!important/);
    expect(styles).toMatch(/animation:\s*none\s*!important/);
    expect(styles).toMatch(/transform:\s*none\s*!important/);
    expect(styles).toMatch(/opacity:\s*1\s*!important/);
  });

  it('declara el token de área táctil mínima de 44px (--min-touch-target) accesible en tokens (FR-011, SC-004)', () => {
    const tokens = fs.readFileSync(tokensPath, 'utf-8');

    expect(tokens).toMatch(/--min-touch-target:\s*44px;/);
  });

  it('garantiza contorno de foco accesible outline 2px con guarda perimetral en todas las tarjetas de sección (FR-011, SC-004)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/\.stacking-section-card\s*\*:focus-visible/);
    expect(styles).toMatch(/outline:\s*2px\s*solid\s*var\(--color-focus\)/);
    expect(styles).toMatch(/outline-offset:\s*2px/);
  });
});
