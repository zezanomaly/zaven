import { describe, it, expect } from 'vitest';
import type { ProductCardOut } from '../types/storefront';
import { renderProductCardHtml, resolveColorHex } from '../scripts/catalog/filter';
import fs from 'node:fs';
import path from 'node:path';

describe('Variant Colors Display & Deduplication (FR / Colecciones)', () => {
  const realApiProductWithMultipleColors: ProductCardOut = {
    slug: 'distorsion',
    code: 'DIST',
    name: 'DISTORSIÓN OVERSIZE TEST',
    concept_summary: 'Formas, perspectivas y límites visuales.',
    price_cop: 125000,
    collection_slug: 'muestra-en-vivo',
    collection_name: 'MUESTRA · colección en vivo',
    fit_type_code: 'oversize',
    availability_status: 'available',
    available_sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { code: 'MAR', name: 'Marfil', hex_code: '#F3EEE5' },
      { code: 'NEG', name: 'Negro', hex_code: '#111110' },
    ],
  };

  const productSingleColor: ProductCardOut = {
    slug: 'instinto',
    code: 'INST',
    name: 'INSTINTO',
    concept_summary: 'Energía y movimiento.',
    price_cop: 109900,
    collection_slug: 'muestra-en-vivo',
    collection_name: 'MUESTRA · colección en vivo',
    fit_type_code: 'oversize',
    availability_status: 'available',
    available_sizes: ['S', 'M'],
    colors: [
      { code: 'NEG', name: 'Negro', hex_code: '#111110' },
    ],
  };

  const productWithDuplicateVariants: ProductCardOut = {
    slug: 'prueba-duplicados',
    code: 'DUP',
    name: 'PIEZA CON TALLES DEL MISMO COLOR',
    price_cop: 120000,
    collection_slug: 'muestra-en-vivo',
    collection_name: 'MUESTRA · colección en vivo',
    fit_type_code: 'regular',
    availability_status: 'available',
    available_sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { code: 'NEG', name: 'Negro', hex_code: '#111110' },
      { code: 'NEG', name: 'Negro', hex_code: '#111110' },
      { code: 'MAR', name: 'Marfil', hex_code: '#F3EEE5' },
      { code: 'NEG', name: 'Negro', hex_code: '#111110' },
    ],
  };

  const productWithoutColors: ProductCardOut = {
    slug: 'sin-color',
    code: 'SCL',
    name: 'PIEZA SIN INFORMACIÓN CROMÁTICA',
    price_cop: 99000,
    collection_slug: 'muestra-en-vivo',
    collection_name: 'MUESTRA · colección en vivo',
    availability_status: 'available',
    available_sizes: ['M'],
    colors: [],
  };

  it('resuelve correctamente códigos HEX reales desde hex_code o hex', () => {
    expect(resolveColorHex({ code: 'MAR', name: 'Marfil', hex_code: '#F3EEE5' })).toBe('#F3EEE5');
    expect(resolveColorHex({ code: 'NEG', name: 'Negro', hex: '#111110' })).toBe('#111110');
    expect(resolveColorHex({ code: 'ROJ', name: 'Rojo', hex_code: 'ff0000' })).toBe('#ff0000');
  });

  it('rechaza y no inventa colores ante entradas nulas, vacías o inválidas', () => {
    expect(resolveColorHex({ code: 'INV', name: 'Inválido', hex_code: '' })).toBeUndefined();
    expect(resolveColorHex({ code: 'INV', name: 'Inválido', hex_code: 'invalid-color' })).toBeUndefined();
    expect(resolveColorHex({ code: 'INV', name: 'Inválido' })).toBeUndefined();
  });

  it('renderiza swatches de color con background-color exacto para payload real de FastAPI', () => {
    const html = renderProductCardHtml(realApiProductWithMultipleColors);

    expect(html).toContain('class="color-dots"');
    expect(html).toContain('style="background-color: #F3EEE5;"');
    expect(html).toContain('style="background-color: #111110;"');
    expect(html).toContain('title="Marfil"');
    expect(html).toContain('title="Negro"');
    expect(html).not.toContain('background-color: undefined');
  });

  it('gestiona correctamente piezas con un solo color disponible', () => {
    const html = renderProductCardHtml(productSingleColor);

    expect(html).toContain('class="color-dots"');
    expect(html).toContain('style="background-color: #111110;"');
    expect(html).toContain('title="Negro"');
    // Exactamente 1 punto de color
    const dotMatches = html.match(/class="color-dot"/g);
    expect(dotMatches?.length).toBe(1);
  });

  it('deduplica colores cuando múltiples variantes comparten el mismo color', () => {
    const html = renderProductCardHtml(productWithDuplicateVariants);

    const dotMatches = html.match(/class="color-dot"/g);
    expect(dotMatches?.length).toBe(2);
    expect(html).toContain('style="background-color: #111110;"');
    expect(html).toContain('style="background-color: #F3EEE5;"');
  });

  it('no renderiza contenedor .color-dots si la prenda no posee variantes de color', () => {
    const html = renderProductCardHtml(productWithoutColors);

    expect(html).not.toContain('class="color-dots"');
    expect(html).not.toContain('class="color-dot"');
  });

  it('verifica que ProductCard.astro contiene la resolución de hex_code y deduplicación defensiva', () => {
    const cardPath = path.resolve(__dirname, '../components/public/ProductCard.astro');
    const content = fs.readFileSync(cardPath, 'utf-8');

    expect(content).toContain('hex_code');
    expect(content).not.toContain('style={`background-color: ${color.hex};`}');
  });

  it('verifica que VariantSelector.astro soporta hex_code en los swatches de producto', () => {
    const selectorPath = path.resolve(__dirname, '../components/public/VariantSelector.astro');
    const content = fs.readFileSync(selectorPath, 'utf-8');

    expect(content).toContain('hex_code');
    expect(content).not.toContain('style={`background-color: ${color.hex};`}');
  });
});

