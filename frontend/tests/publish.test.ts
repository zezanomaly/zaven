import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';
import {
  evaluateRequirements,
  resolveAuditCode,
  loadData,
} from '../src/scripts/publish';
import { api } from '../src/lib/api';
import type { Product, SizeChart } from '../src/types/catalog';

describe('Publicación Asistida y Captura 422 (T030 / US5)', () => {
  const storageMock: Storage = (() => {
    let store: Record<string, string> = {};
    return {
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v.toString(); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { store = {}; }
    };
  })();

  beforeEach(() => {
    storageMock.clear();
    Object.defineProperty(globalThis, 'window', {
      value: { sessionStorage: storageMock },
      writable: true,
      configurable: true
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: storageMock,
      writable: true,
      configurable: true
    });
    DemoStorage.reset();
  });

  it('detona HTTP 422 publication_requirements_not_met en prenda incompleta DRP02-HD01 (§FR-009)', () => {
    // El producto DRP02-HD01 no tiene imágenes ni guía de tallas
    expect(() => {
      DemoStorage.publishProduct('DRP02-HD01');
    }).toThrow();

    try {
      DemoStorage.publishProduct('DRP02-HD01');
    } catch (err: unknown) {
      const apiErr = err as { error: { code: string; details: { missing: Array<{ requirement: string; message: string }> } } };
      expect(apiErr.error.code).toBe('publication_requirements_not_met');
      expect(Array.isArray(apiErr.error.details.missing)).toBe(true);
      expect(apiErr.error.details.missing.length).toBeGreaterThanOrEqual(1);

      // Debe incluir que faltan portadas y guía de tallas
      const reqNames = apiErr.error.details.missing.map(m => m.requirement);
      expect(reqNames).toContain('cover_image');
      expect(reqNames).toContain('size_chart_measurements');
    }
  });

  it('permite publicar prenda que cumple todos los requisitos', () => {
    // Tomamos producto DRP01-TEE01 (que ya tiene casi todo en los seeds)
    const product = DemoStorage.getProduct('DRP01-TEE01');
    expect(product).toBeDefined();

    const published = DemoStorage.publishProduct('DRP01-TEE01');
    expect(published.status).toBe('published');
  });

  describe('Erradicación de window.alert y Manejo Controlado (T015 / FR-008, SC-003)', () => {
    let alertSpy: any;
    let domElements: Record<string, any>;

    beforeEach(() => {
      alertSpy = vi.fn();
      domElements = {
        'publish-empty-state': { classList: { remove: vi.fn(), add: vi.fn() } },
        'publish-service-error': { classList: { remove: vi.fn(), add: vi.fn() }, scrollIntoView: vi.fn() },
        'publish-error-msg': { textContent: '' },
        'link-back-product': { href: '' },
        'pub-product-title': { textContent: '' },
        'pub-product-code': { textContent: '' },
        'pub-product-collection': { textContent: '' },
        'pub-product-price': { textContent: '' },
        'pub-product-status': { textContent: '', className: '' },
        'checklist-progress-counter': { textContent: '' },
      };

      const docMock = {
        getElementById: vi.fn((id: string) => domElements[id] || null),
        querySelector: vi.fn((sel: string) => {
          if (sel === '.product-summary-card') return { classList: { add: vi.fn(), remove: vi.fn() } };
          if (sel === '.checklist-section') return { classList: { add: vi.fn(), remove: vi.fn() } };
          if (sel === '.publish-action-bar') return { classList: { add: vi.fn(), remove: vi.fn() } };
          return null;
        }),
      };

      Object.defineProperty(globalThis, 'window', {
        value: {
          location: { search: '', pathname: '/admin/products/publish' },
          alert: alertSpy,
        },
        writable: true,
        configurable: true,
      });

      Object.defineProperty(globalThis, 'document', {
        value: docMock,
        writable: true,
        configurable: true,
      });
    });

    it('resuelve el código normalizado a mayúsculas y trims', () => {
      expect(resolveAuditCode('?code=pru')).toBe('PRU');
      expect(resolveAuditCode('?code=  pru  ')).toBe('PRU');
      expect(resolveAuditCode('')).toBeNull();
      expect(resolveAuditCode('?other=1')).toBeNull();
    });

    it('presenta empty state sin invocar window.alert si no se provee parámetro de código', async () => {
      window.location.search = '';

      await loadData();

      expect(alertSpy).not.toHaveBeenCalled();
      expect(domElements['publish-empty-state'].classList.remove).toHaveBeenCalledWith('hidden');
      expect(domElements['link-back-product'].href).toBe('/admin/products');
    });

    it('muestra banner de error integrado sin alert() si falla la consulta del producto', async () => {
      window.location.search = '?code=PRU';
      vi.spyOn(api, 'getProductByCode').mockRejectedValue({ error: { code: 'http_500', message: 'Error interno' } });
      vi.spyOn(api, 'getCollections').mockResolvedValue([]);
      vi.spyOn(api, 'getSizeCharts').mockResolvedValue([]);

      await loadData();

      expect(alertSpy).not.toHaveBeenCalled();
      expect(domElements['publish-service-error'].classList.remove).toHaveBeenCalledWith('hidden');
    });
  });

  describe('Evaluación Reactiva de los 9 Requisitos de Publicación (T016 / FR-009, SC-004)', () => {
    const baseProduct: Product = {
      id: 1,
      code: 'TEST',
      slug: 'test',
      title: 'Prenda Test',
      description: 'Desc',
      collection_id: 1,
      price_cop: 99000,
      status: 'draft',
      fit_type_id: 1,
      print_technique_id: 1,
      fabric_composition: '100% Algodón',
      fabric_weight_gsm: 240,
      care_instructions: 'Lavar en frío',
      specs_verified_at: '2026-10-30T10:00:00Z',
      size_chart_id: 1,
      created_at: '',
      updated_at: '',
      variants: [
        {
          id: 1,
          product_id: 1,
          sku: 'ZVN-TEST-NG-M',
          color_code: 'NG',
          color_name: 'Negro',
          size_code: 'M',
          is_active: true,
          on_hand: 5,
          low_stock_threshold: 2,
        },
      ],
      media: [
        {
          id: 1,
          product_id: 1,
          media_asset_id: 1,
          color_code: 'NG',
          is_cover: true,
          sort_order: 1,
          asset: {
            id: 1,
            storage_key: 'test.webp',
            mime_type: 'image/webp',
            width: 800,
            height: 1000,
            checksum_sha256: 'abc',
            alt_text: 'Portada',
            is_decorative: false,
            public_url: 'https://cdn.test/test.webp',
          },
        },
      ],
    };

    const baseCharts: SizeChart[] = [
      {
        id: 1,
        code: '1',
        name: 'Guía Test',
        description: null,
        measurements: [
          { size_code: 'M', width_cm: 52, length_cm: 70 },
        ],
      },
    ];

    it('evalúa como 9/9 cumplidos cuando la prenda satisface todas las condiciones', () => {
      const result = evaluateRequirements(baseProduct, baseCharts);
      expect(result.passedCount).toBe(9);
      expect(result.passPrice).toBe(true);
      expect(result.passFit).toBe(true);
      expect(result.passPrint).toBe(true);
      expect(result.passFabric).toBe(true);
      expect(result.passCare).toBe(true);
      expect(result.passVerified).toBe(true);
      expect(result.passVariants).toBe(true);
      expect(result.passCover).toBe(true);
      expect(result.passSizeChart).toBe(true);
    });

    it('evalúa individualmente cada una de las 9 reglas cuando falta un requisito', () => {
      // 1. Precio <= 0
      expect(evaluateRequirements({ ...baseProduct, price_cop: 0 }, baseCharts).passPrice).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, price_cop: null }, baseCharts).passPrice).toBe(false);

      // 2. Sin corte
      expect(evaluateRequirements({ ...baseProduct, fit_type_id: null }, baseCharts).passFit).toBe(false);

      // 3. Sin técnica
      expect(evaluateRequirements({ ...baseProduct, print_technique_id: null }, baseCharts).passPrint).toBe(false);

      // 4. Sin composición
      expect(evaluateRequirements({ ...baseProduct, fabric_composition: '   ' }, baseCharts).passFabric).toBe(false);

      // 5. Sin instrucciones de cuidado
      expect(evaluateRequirements({ ...baseProduct, care_instructions: '' }, baseCharts).passCare).toBe(false);

      // 6. Sin verificación humana
      expect(evaluateRequirements({ ...baseProduct, specs_verified_at: null }, baseCharts).passVerified).toBe(false);

      // 7. Sin variantes activas
      expect(evaluateRequirements({ ...baseProduct, variants: [] }, baseCharts).passVariants).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, variants: [{ ...baseProduct.variants![0], is_active: false }] }, baseCharts).passVariants).toBe(false);

      // 8. Sin portada
      expect(evaluateRequirements({ ...baseProduct, media: [] }, baseCharts).passCover).toBe(false);
      expect(evaluateRequirements({ ...baseProduct, media: [{ ...baseProduct.media![0], is_cover: false }] }, baseCharts).passCover).toBe(false);

      // 9. Sin guía o medidas faltantes para talla activa
      expect(evaluateRequirements({ ...baseProduct, size_chart_id: null }, baseCharts).passSizeChart).toBe(false);
      expect(evaluateRequirements(baseProduct, [{ id: 1, code: '1', name: 'Sin medidas', description: null, measurements: [] }]).passSizeChart).toBe(false);
    });
  });
});
