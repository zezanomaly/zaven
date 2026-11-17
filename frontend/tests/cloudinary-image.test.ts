import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('T008 [US1]: CloudinaryImage Component and ProductCard Integration', () => {
  const componentPath = path.resolve(__dirname, '../src/components/common/CloudinaryImage.astro');
  const productCardPath = path.resolve(__dirname, '../src/components/public/ProductCard.astro');

  it('CloudinaryImage.astro existe y define la interfaz Props requerida (FR-004, FR-006, FR-007)', () => {
    expect(fs.existsSync(componentPath)).toBe(true);
    const content = fs.readFileSync(componentPath, 'utf-8');

    // Props y tipado
    expect(content).toContain('src: string | null | undefined');
    expect(content).toContain('alt: string');
    expect(content).toContain('aspectRatio?:');
    expect(content).toContain('priority?:');

    // Manejo de carga diferida (FR-006)
    expect(content).toContain('loading="lazy"');
    expect(content).toContain('decoding="async"');

    // Resiliencia y fallback institucional ante error o nulo (FR-007, US3)
    expect(content).toContain('/assets/prototipo_zaven.jpeg');
    expect(content).toContain('this.onerror=null;');

    // Proporciones de aspecto (FR-004)
    expect(content).toContain('aspect-[4/5]');
    expect(content).toContain('aspect-square');
  });

  it('ProductCard.astro elimina el cloud name hardcodeado "demo" y consume CloudinaryImage (FR-001, FR-004)', () => {
    expect(fs.existsSync(productCardPath)).toBe(true);
    const content = fs.readFileSync(productCardPath, 'utf-8');

    // Nunca debe contener el cloud name 'demo'
    expect(content).not.toContain('res.cloudinary.com/demo');

    // Debe importar y renderizar CloudinaryImage
    expect(content).toMatch(/import\s+CloudinaryImage\s+from/);
    expect(content).toContain('<CloudinaryImage');
  });

  it('CloudinaryImage.astro no contiene operadores ternarios duplicados o líneas sueltas con "?"', () => {
    const content = fs.readFileSync(componentPath, 'utf-8');
    const lines = content.split('\n');
    const questionMarkLines = lines.filter((l) => l.trim().startsWith('?'));
    // Exactamente 2 líneas válidas: una para transforms y otra para srcsetString (nunca 3 por duplicación)
    expect(questionMarkLines.length).toBe(2);
  });
});
