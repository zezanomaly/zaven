import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveMediaPublicUrl } from '../src/scripts/product-detail';

describe('T013 [US2]: Product Detail Media & Accessible Art Zoom Modal', () => {
  const pdpPath = path.resolve(__dirname, '../src/pages/productos/[slug].astro');
  const modalPath = path.resolve(__dirname, '../src/components/public/ArtZoomModal.astro');

  it('resolveMediaPublicUrl prioriza item.public_url y resuelve hacia Cloudinary sin localhost:8000 (FR-001, US2)', () => {
    // 1. Prioridad 1: item.public_url canónica existente
    const itemWithPublicUrl = {
      storage_key: 'zaven/products/distorsion_front',
      public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front',
    };
    expect(resolveMediaPublicUrl(itemWithPublicUrl)).toBe(
      'https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/products/distorsion_front'
    );

    // 2. Prioridad 2: clave relativa resuelta sin localhost:8000
    const relativeItem = {
      storage_key: 'zaven/products/distorsion_front',
    };
    const resolved = resolveMediaPublicUrl(relativeItem);
    expect(resolved).toContain('res.cloudinary.com');
    expect(resolved).not.toContain('localhost:8000');

    // 3. Respaldo para nulo o vacío
    expect(resolveMediaPublicUrl({ storage_key: null })).toBe('/assets/prototipo_zaven.jpeg');
    expect(resolveMediaPublicUrl({ storage_key: '' })).toBe('/assets/prototipo_zaven.jpeg');
  });

  it('ArtZoomModal.astro elimina "demo" y cuenta con atributos de accesibilidad WCAG (FR-001, US2 Escenario 3)', () => {
    expect(fs.existsSync(modalPath)).toBe(true);
    const content = fs.readFileSync(modalPath, 'utf-8');

    // Cero referencias a cloud name demo
    expect(content).not.toContain('res.cloudinary.com/demo');

    // Accesibilidad por teclado y semántica de diálogo
    expect(content).toContain('aria-modal="true"');
    expect(content).toContain('aria-haspopup="dialog"');
    expect(content).toContain("key === 'Escape'");
  });

  it('productos/[slug].astro consume URLs canónicas para portada y zoom (FR-001, FR-002, US2)', () => {
    expect(fs.existsSync(pdpPath)).toBe(true);
    const content = fs.readFileSync(pdpPath, 'utf-8');

    // Prioriza cover_public_url sobre storage_key local
    expect(content).toMatch(/product\.cover_public_url/);
    expect(content).toMatch(/printDetailMedia\.public_url/);
  });

  it('ArtZoomModal.astro incluye manejador de error defensivo en el visor de alta resolución (IMG-07)', () => {
    const content = fs.readFileSync(modalPath, 'utf-8');
    expect(content).toContain('id="zoom-high-res-img"');
    expect(content).toContain("this.onerror=null; this.src='/assets/prototipo_zaven.jpeg';");
  });

  it('VariantSelector.astro despacha eventos zaven:color-change y zaven:variant-changed (IMG-09)', () => {
    const vsPath = path.resolve(__dirname, '../src/components/public/VariantSelector.astro');
    expect(fs.existsSync(vsPath)).toBe(true);
    const content = fs.readFileSync(vsPath, 'utf-8');
    expect(content).toContain('zaven:color-change');
    expect(content).toContain('zaven:variant-changed');
  });

  it('productos/[slug].astro incluye tira de miniaturas interactiva y sincronización con zaven:color-change (IMG-08, IMG-09)', () => {
    const content = fs.readFileSync(pdpPath, 'utf-8');
    expect(content).toContain('gallery-thumbnails-strip');
    expect(content).toContain('gallery-thumb-btn');
    expect(content).toContain('zaven:color-change');
    expect(content).toContain('zaven:variant-changed');
  });
});
