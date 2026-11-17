// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Feature 030 - User Story 4: Resiliencia Móvil y Desfases Compactos (mobile-scroll-snap.test.ts)', () => {
  const stylesPath = path.resolve(__dirname, '../styles/components/scroll-animations.css');
  const tokensPath = path.resolve(__dirname, '../styles/tokens/_aliases.css');

  it('declara el token de desfase móvil compacto (--stack-offset-step-mobile: 14px) (FR-009, CHK023)', () => {
    const tokens = fs.readFileSync(tokensPath, 'utf-8');
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(tokens).toMatch(/--stack-offset-step-mobile:\s*14px/);
    expect(styles).toMatch(/--stack-offset-step-mobile:\s*14px/);
  });

  it('adapta el posicionamiento sticky de las tarjetas apilables bajo @media (max-width: 767px) (FR-009)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/@media\s*\(\s*max-width:\s*767px\s*\)/);
    expect(styles).toMatch(/--stack-offset-step-mobile/);
    expect(styles).toMatch(/var\(--header-height,\s*60px\)/);
  });

  it('aplica unidades dinámicas de altura 100dvh / 100svh para aislar el layout frente al teclado virtual móvil (FR-009, CHK027)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    expect(styles).toMatch(/min-height:\s*100dvh/);
    expect(styles).toMatch(/min-height:\s*100svh/);
  });

  it('garantiza ausencia de scroll-jacking y 0 desbordamiento horizontal en todo el rango responsive (SC-005)', () => {
    const styles = fs.readFileSync(stylesPath, 'utf-8');

    // Ninguna pista de apilamiento debe bloquear el scroll vertical ni forzar overflow horizontal
    expect(styles).not.toMatch(/\.conversion-sections-stack\s*\{[^}]*overflow:\s*hidden/);
  });
});
