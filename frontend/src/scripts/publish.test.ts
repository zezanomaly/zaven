import { describe, it, expect, beforeEach, vi } from 'vitest';
import { evaluateRequirements } from './publish/init';
import {
  setCurrentProduct,
  setCurrentSizeCharts,
  setCurrentVariants,
  setCurrentMedia,
  setCurrentCode,
} from './publish/state';
import type { Product, SizeChart, ProductVariant, ProductMediaDetail } from '../types/catalog';

describe('Auditoría Integral de Piezas - Los 9 Criterios (US3, US4, US5, US6)', () => {
  let domElements: Record<string, any>;

  const baseProduct: Product = {
    id: 10,
    code: 'AUD01',
    slug: 'aud-01',
    title: 'Camiseta de Auditoría',
    description: 'Prenda de prueba para checklist',
    collection_id: 1,
    price_cop: 120000,
    status: 'draft',
    fit_type_id: 1,
    fit_type_code: 'oversize',
    print_technique_id: 1,
    print_technique_code: 'screen_print',
    fabric_composition: '100% Algodón Peinado',
    fabric_weight_gsm: 240,
    care_instructions: 'Lavar en frío al revés',
    specs_verified_at: '2026-11-01T12:00:00Z',
    size_chart_id: 1,
    created_at: '',
    updated_at: '',
  };

  const baseVariants: ProductVariant[] = [
    {
      id: 1,
      product_id: 10,
      sku: 'ZVN-AUD01-NEG-M',
      color_code: 'NEG',
      color_name: 'Negro',
      size_code: 'M',
      is_active: true,
      on_hand: 10,
      low_stock_threshold: 3,
    },
    {
      id: 2,
      product_id: 10,
      sku: 'ZVN-AUD01-BLA-L',
      color_code: 'BLA',
      color_name: 'Blanco',
      size_code: 'L',
      is_active: true,
      on_hand: 5,
      low_stock_threshold: 2,
    },
  ];

  const baseMedia: ProductMediaDetail[] = [
    {
      id: 101,
      product_id: 10,
      media_asset_id: 1,
      color_code: 'NEG',
      role: 'cover',
      is_cover: true,
    },
    {
      id: 102,
      product_id: 10,
      media_asset_id: 2,
      color_code: 'BLA',
      role: 'cover',
      is_cover: true,
    },
  ];

  const baseCharts: SizeChart[] = [
    {
      id: 1,
      code: '1',
      name: 'Guía Urbana',
      measurements: [
        { size_code: 'M', width_cm: 54, length_cm: 72 },
        { size_code: 'L', width_cm: 58, length_cm: 75 },
      ],
    },
  ];

  beforeEach(() => {
    domElements = {
      'chk-req-price': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-fit': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-print': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-fabric': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-care': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-verified': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-variants': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-cover': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'chk-req-sizechart': { classList: { add: vi.fn(), remove: vi.fn() }, querySelector: vi.fn(() => ({ textContent: '' })) },
      'checklist-progress-counter': { textContent: '' },
      'btn-submit-publish': { disabled: true },
    };

    const docMock = {
      getElementById: vi.fn((id: string) => domElements[id] || null),
      querySelector: vi.fn(() => null),
    };

    Object.defineProperty(globalThis, 'document', {
      value: docMock,
      writable: true,
      configurable: true,
    });

    setCurrentCode('AUD01');
    setCurrentProduct(baseProduct);
    setCurrentSizeCharts(baseCharts);
    setCurrentVariants(baseVariants);
    setCurrentMedia(baseMedia);
  });

  // --- User Story 3: Criterio 7 (Variantes Activas con SKU Canónico) ---
  describe('User Story 3: Criterio 7 (Variantes Activas con SKU Canónico) [T018]', () => {
    it('aprueba Criterio 7 cuando hay al menos una variante activa con SKU canónico válido', () => {
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, baseMedia);
      expect(res.passVariants).toBe(true);
    });

    it('rechaza Criterio 7 cuando no hay variantes o todas están inactivas', () => {
      const noVariants = evaluateRequirements(baseProduct, baseCharts, [], baseMedia);
      expect(noVariants.passVariants).toBe(false);

      const inactiveVariants = baseVariants.map(v => ({ ...v, is_active: false }));
      const resInactive = evaluateRequirements(baseProduct, baseCharts, inactiveVariants, baseMedia);
      expect(resInactive.passVariants).toBe(false);
    });

    it('rechaza Criterio 7 cuando las variantes activas poseen SKU malformado que no cumple la regex canónica', () => {
      const badSkuVariants: ProductVariant[] = [
        {
          ...baseVariants[0],
          sku: 'SKU-INVALIDO-123',
        },
      ];
      const res = evaluateRequirements(baseProduct, baseCharts, badSkuVariants, baseMedia);
      expect(res.passVariants).toBe(false);
    });
  });

  // --- User Story 4 / US2: Criterio 8 (Imagen de Portada por Cada Color Activo) [T017] ---
  describe('User Story 2: Criterio 8 (Portada por Cada Color Activo) [T017]', () => {
    it('aprueba Criterio 8 cuando el 100% de los colores de las variantes activas tienen portada asignada', () => {
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, baseMedia);
      expect(res.passCover).toBe(true);
    });

    it('aprueba Criterio 8 en prenda monocolor si su único color activo tiene portada', () => {
      const monoVariants: ProductVariant[] = [baseVariants[0]]; // Solo NEG
      const monoMedia: ProductMediaDetail[] = [baseMedia[0]]; // Portada NEG
      const res = evaluateRequirements(baseProduct, baseCharts, monoVariants, monoMedia);
      expect(res.passCover).toBe(true);
    });

    it('rechaza Criterio 8 si al menos un color activo carece de imagen de portada', () => {
      // Solo color NEG tiene portada; BLA carece de portada
      const partialMedia: ProductMediaDetail[] = [
        { id: 101, product_id: 10, media_asset_id: 1, color_code: 'NEG', role: 'cover', is_cover: true },
        { id: 102, product_id: 10, media_asset_id: 2, color_code: 'BLA', role: 'gallery', is_cover: false },
      ];
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, partialMedia);
      expect(res.passCover).toBe(false);
    });

    it('rechaza Criterio 8 en prenda multicolor si falta portada para alguno de los colores activos', () => {
      const triVariants: ProductVariant[] = [
        ...baseVariants,
        { id: 3, product_id: 10, sku: 'ZVN-AUD01-MAR-S', color_code: 'MAR', color_name: 'Marfil', size_code: 'S', is_active: true, on_hand: 5, low_stock_threshold: 2 },
      ];
      // Solo NEG y BLA tienen portada; falta MAR
      const res = evaluateRequirements(baseProduct, baseCharts, triVariants, baseMedia);
      expect(res.passCover).toBe(false);
    });

    it('aprueba Criterio 8 si un color carece de portada pero todas sus variantes están inactivas', () => {
      const mixedVariants: ProductVariant[] = [
        baseVariants[0], // NEG activo
        { ...baseVariants[1], is_active: false }, // BLA inactivo
      ];
      const negMediaOnly: ProductMediaDetail[] = [baseMedia[0]]; // Solo portada NEG
      const res = evaluateRequirements(baseProduct, baseCharts, mixedVariants, negMediaOnly);
      expect(res.passCover).toBe(true);
    });

    it('rechaza Criterio 8 si existen imágenes complementarias (print_detail, fabric_detail) pero ninguna portada', () => {
      const detailMediaOnly: ProductMediaDetail[] = [
        { id: 101, product_id: 10, media_asset_id: 1, color_code: 'NEG', role: 'print_detail', is_cover: false },
        { id: 102, product_id: 10, media_asset_id: 2, color_code: 'BLA', role: 'fabric_detail', is_cover: false },
      ];
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, detailMediaOnly);
      expect(res.passCover).toBe(false);
    });

    it('rechaza Criterio 8 si existe una portada genérica sin color pero la prenda tiene colores específicos', () => {
      const genericCoverOnly: ProductMediaDetail[] = [
        { id: 101, product_id: 10, media_asset_id: 1, color_code: null, role: 'cover', is_cover: true },
      ];
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, genericCoverOnly);
      expect(res.passCover).toBe(false);
    });

    it('rechaza Criterio 8 si no hay variantes activas', () => {
      const noActiveVariants = baseVariants.map(v => ({ ...v, is_active: false }));
      const res = evaluateRequirements(baseProduct, baseCharts, noActiveVariants, baseMedia);
      expect(res.passCover).toBe(false);
    });
  });

  // --- User Story 5: Criterio 9 (Guía de Tallas Completa para Tallas Activas) ---
  describe('User Story 5: Criterio 9 (Guía de Tallas Completa) [T024]', () => {
    it('aprueba Criterio 9 cuando la guía vinculada incluye medidas (ancho y largo > 0) para todas las tallas activas', () => {
      const res = evaluateRequirements(baseProduct, baseCharts, baseVariants, baseMedia);
      expect(res.passSizeChart).toBe(true);
    });

    it('rechaza Criterio 9 si la prenda no tiene size_chart_id asociado', () => {
      const noChartProd = { ...baseProduct, size_chart_id: null };
      const res = evaluateRequirements(noChartProd, baseCharts, baseVariants, baseMedia);
      expect(res.passSizeChart).toBe(false);
    });

    it('rechaza Criterio 9 si falta alguna talla activa en las medidas de la guía vinculada', () => {
      // Falta la talla L de baseVariants (M y L)
      const incompleteCharts: SizeChart[] = [
        {
          id: 1,
          code: '1',
          name: 'Guía Incompleta',
          measurements: [
            { size_code: 'M', width_cm: 54, length_cm: 72 },
          ],
        },
      ];
      const res = evaluateRequirements(baseProduct, incompleteCharts, baseVariants, baseMedia);
      expect(res.passSizeChart).toBe(false);
    });

    it('rechaza Criterio 9 si las medidas de una talla activa tienen valor 0 o nulo', () => {
      const zeroMeasurements: SizeChart[] = [
        {
          id: 1,
          code: '1',
          name: 'Guía con Ceros',
          measurements: [
            { size_code: 'M', width_cm: 54, length_cm: 72 },
            { size_code: 'L', width_cm: 0, length_cm: 75 },
          ],
        },
      ];
      const res = evaluateRequirements(baseProduct, zeroMeasurements, baseVariants, baseMedia);
      expect(res.passSizeChart).toBe(false);
    });
  });

  // --- User Story 6: Criterios 1 a 5, Contador Reactivo y Botón de Publicación ---
  describe('User Story 6: Sincronización, Contador y Restricciones [T026]', () => {
    it('evalúa Criterio 1 exigiendo price_cop >= 1000 entero en COP', () => {
      expect(evaluateRequirements({ ...baseProduct, price_cop: 999 }, baseCharts, baseVariants, baseMedia).passPrice).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, price_cop: 120000.5 }, baseCharts, baseVariants, baseMedia).passPrice).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, price_cop: 1000 }, baseCharts, baseVariants, baseMedia).passPrice).toBe(true);
    });

    it('evalúa Criterio 4 exigiendo composición textil y gramaje reglamentario 1..1000 g/m2', () => {
      expect(evaluateRequirements({ ...baseProduct, fabric_composition: '' }, baseCharts, baseVariants, baseMedia).passFabric).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, fabric_weight_gsm: 0 }, baseCharts, baseVariants, baseMedia).passFabric).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, fabric_weight_gsm: 1001 }, baseCharts, baseVariants, baseMedia).passFabric).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, fabric_weight_gsm: 240 }, baseCharts, baseVariants, baseMedia).passFabric).toBe(true);
    });

    it('calcula 9 / 9 Cumplidos y habilita el botón de publicación exclusivamente al alcanzar 9', () => {
      const fullRes = evaluateRequirements(baseProduct, baseCharts, baseVariants, baseMedia);
      expect(fullRes.passedCount).toBe(9);
      expect(domElements['checklist-progress-counter'].textContent).toBe('9 / 9 Cumplidos');
      expect(domElements['btn-submit-publish'].disabled).toBe(false);

      // Si falta 1 criterio (ej. sin verificación), pasa a 8 / 9 y botón disabled
      const unverified = { ...baseProduct, specs_verified_at: null };
      const partialRes = evaluateRequirements(unverified, baseCharts, baseVariants, baseMedia);
      expect(partialRes.passedCount).toBe(8);
      expect(domElements['checklist-progress-counter'].textContent).toBe('8 / 9 Cumplidos');
      expect(domElements['btn-submit-publish'].disabled).toBe(true);
    });
  });
});
