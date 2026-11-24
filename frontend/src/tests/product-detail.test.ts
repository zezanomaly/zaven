import { describe, it, expect } from 'vitest';
import {
  buildWhatsAppLink,
  buildWhatsAppMessage,
  normalizePhone,
  parseVariantParams,
  buildVariantQuery,
  DEFAULT_ZAVEN_PHONE,
} from '../lib/whatsapp';
import { generateProductSchema } from '../lib/seo';
import type { ProductDetailOut, VariantOut } from '../types/storefront';

describe('Product Detail - WhatsApp y Variantes (US2)', () => {
  it('normaliza el número comercial a formato E.164 Colombia 57 sin símbolos (FR-006a)', () => {
    expect(DEFAULT_ZAVEN_PHONE).toBe('573009876543');
    expect(normalizePhone('+57 (300) 987-6543')).toBe('573009876543');
    expect(normalizePhone('3009876543')).toBe('573009876543');
    expect(normalizePhone('')).toBe(DEFAULT_ZAVEN_PHONE);
  });

  it('genera el mensaje preestructurado exacto con todas las variables requeridas (FR-006b)', () => {
    const message = buildWhatsAppMessage({
      productName: 'Camiseta Tótem',
      sku: 'ZAV-TOT-BLK-M',
      colorName: 'Negro Asfalto',
      sizeCode: 'M',
    });

    expect(message).toBe(
      'Hola ZAVEN, quiero comprar la prenda Camiseta Tótem (SKU: ZAV-TOT-BLK-M) en color Negro Asfalto y talla M. ¿Tienen disponibilidad?'
    );
  });

  it('construye la URI canónica universal wa.me con codificación UTF-8 (FR-006)', () => {
    const link = buildWhatsAppLink({
      productName: 'Camiseta Tótem',
      sku: 'ZAV-TOT-BLK-M',
      colorName: 'Negro Asfalto',
      sizeCode: 'M',
      phone: '3009876543',
    });

    expect(link.startsWith('https://wa.me/573009876543?text=')).toBe(true);
    expect(link).toContain(encodeURIComponent('Camiseta Tótem'));
    expect(link).toContain(encodeURIComponent('ZAV-TOT-BLK-M'));
    expect(link).toContain(encodeURIComponent('¿Tienen disponibilidad?'));
  });

  it('parsea y construye correctamente los parámetros de variantes en la URL (FR-020)', () => {
    const qs = buildVariantQuery('negro-asfalto', 'L');
    expect(qs).toBe('?color=negro-asfalto&talla=L');

    const parsed = parseVariantParams(qs);
    expect(parsed.color).toBe('negro-asfalto');
    expect(parsed.talla).toBe('L');
  });

  it('genera el marcado Schema.org JSON-LD con ItemAvailability dinámico (FR-017b)', () => {
    const mockProduct: ProductDetailOut = {
      slug: 'camiseta-totem',
      code: 'ZAV-001',
      name: 'Camiseta Tótem',
      concept_summary: 'Ilustración mística de autor en serigrafía',
      description: 'Descripción completa',
      price_cop: 125000,
      collection_slug: 'drop-inaugural',
      collection_name: 'Drop Inaugural · Raíces',
      fit_type_code: 'oversize',
      fit_type_name: 'Oversize Fit',
      print_technique_code: 'serigrafia',
      print_technique_name: 'Serigrafía',
      fabric_composition: '100% Algodón Peinado',
      fabric_weight_gsm: 240,
      care_instructions: 'Lavar con agua fría',
      availability_status: 'available',
      available_sizes: ['M'],
      colors: [{ code: 'negro', name: 'Negro', hex: '#111110' }],
      variants: [],
      media: [],
    };

    const variantInStock: VariantOut = {
      sku: 'ZAV-TOT-BLK-M',
      size_code: 'M',
      size_label: 'M',
      color_code: 'negro',
      color_name: 'Negro',
      hex_code: '#111110',
      availability_status: 'in_stock',
    };

    const schemaInStock = generateProductSchema(mockProduct, variantInStock) as any;
    expect(schemaInStock['@type']).toBe('Product');
    expect(schemaInStock.name).toBe('Camiseta Tótem');
    expect(schemaInStock.offers.price).toBe(125000);
    expect(schemaInStock.offers.priceCurrency).toBe('COP');
    expect(schemaInStock.offers.availability).toBe('https://schema.org/InStock');

    const variantOutOfStock: VariantOut = {
      ...variantInStock,
      availability_status: 'out_of_stock',
    };
    const schemaOutOfStock = generateProductSchema(mockProduct, variantOutOfStock) as any;
    expect(schemaOutOfStock.offers.availability).toBe('https://schema.org/OutOfStock');
  });
});
