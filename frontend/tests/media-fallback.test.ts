import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('T018 [US3]: Media Fallback Resilience & Null-Asset Safety', () => {
  const componentPath = path.resolve(__dirname, '../src/components/common/CloudinaryImage.astro');
  const fallbackAssetPath = path.resolve(__dirname, '../public/assets/prototipo_zaven.jpeg');

  it('el activo institucional de respaldo existe en el directorio público (FR-007, SC-003)', () => {
    expect(fs.existsSync(fallbackAssetPath)).toBe(true);
    const stats = fs.statSync(fallbackAssetPath);
    expect(stats.size).toBeGreaterThan(0);
  });

  it('CloudinaryImage.astro implementa manejo defensivo ante activos nulos o indefinidos (FR-007, US3 Escenario 1)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Manejo de nulo / indefinido retornando FALLBACK_IMAGE
    expect(content).toContain('const FALLBACK_IMAGE = \'/assets/prototipo_zaven.jpeg\';');
    expect(content).toMatch(/if\s*\(!source\s*\|\|\s*!source\.trim\(\)\)\s*\{\s*return\s+FALLBACK_IMAGE;\s*\}/);
  });

  it('CloudinaryImage.astro implementa onerror con advertencia de observabilidad no bloqueante (FR-007, US3 Escenario 2)', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Manejador de evento onerror
    expect(content).toContain('this.onerror=null;');
    expect(content).toContain("this.src='${FALLBACK_IMAGE}';");
    expect(content).toContain('console.warn(');
    expect(content).toContain('data-original-src');
  });

  it('PublicLayout.astro incluye localhost:8000 en img-src de Content-Security-Policy para desarrollo local', () => {
    const layoutPath = path.resolve(__dirname, '../src/layouts/PublicLayout.astro');
    const content = fs.readFileSync(layoutPath, 'utf-8');
    expect(content).toContain('Content-Security-Policy');
    expect(content).toContain('localhost:8000');
  });
});
