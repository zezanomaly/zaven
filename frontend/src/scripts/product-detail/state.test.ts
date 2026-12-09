import { describe, it, expect } from 'vitest';
import {
  buildProductPatchPayload,
  getCatalogLoadState,
  setCatalogLoadState,
  resetCatalogLoadStates,
} from './state';

describe('CatalogLoadState tracking (038 / T004)', () => {
  it('inicializa los catálogos de referencia en estado loading y permite transiciones explícitas por slug', () => {
    resetCatalogLoadStates();
    expect(getCatalogLoadState('fit-types')).toBe('loading');
    expect(getCatalogLoadState('print-techniques')).toBe('loading');

    setCatalogLoadState('fit-types', 'success');
    setCatalogLoadState('print-techniques', 'error');
    expect(getCatalogLoadState('fit-types')).toBe('success');
    expect(getCatalogLoadState('print-techniques')).toBe('error');

    setCatalogLoadState('print-techniques', 'empty');
    expect(getCatalogLoadState('print-techniques')).toBe('empty');
  });
});

describe('buildProductPatchPayload - Persistencia de Colección (US1 / FR-001)', () => {
  const baseValues = {
    title: 'Camiseta Muestra',
    priceCop: 85000,
    collectionId: 2,
    description: 'Descripción técnica de prueba',
  };

  it('debe incluir explícitamente collection_id como número entero en el payload', () => {
    const { payload, error } = buildProductPatchPayload(baseValues, [
      { id: 2, slug: 'origenes' },
    ]);
    expect(error).toBeUndefined();
    expect(payload.collection_id).toBe(2);
    expect(payload.collection_slug).toBe('origenes');
  });

  it('debe mantener collection_id aun cuando la lista de colecciones esté vacía', () => {
    const { payload, error } = buildProductPatchPayload(baseValues, []);
    expect(error).toBeUndefined();
    expect(payload.collection_id).toBe(2);
  });

  it('convierte strings numéricos de collectionId a número entero', () => {
    const valuesWithStringId = { ...baseValues, collectionId: '5' as any };
    const { payload, error } = buildProductPatchPayload(valuesWithStringId, [
      { id: 5, slug: 'drop-02' },
    ]);
    expect(error).toBeUndefined();
    expect(payload.collection_id).toBe(5);
    expect(typeof payload.collection_id).toBe('number');
  });
});

describe('buildProductPatchPayload - Higiene de Corte / Fit y Técnica de Impresión (038 / US1 / T010)', () => {
  const baseValues = {
    title: 'Camiseta Oversize',
    priceCop: 95000,
    collectionId: 1,
    description: 'Descripción técnica completa',
  };
  const cols = [{ id: 1, slug: 'drop-01' }];

  it('envía únicamente fit_type_id y print_technique_id sin adjuntar fit_type_code ni print_technique_code nulos', () => {
    const { payload, error } = buildProductPatchPayload(
      {
        ...baseValues,
        fitTypeId: 42,
        fitTypeCode: null,
        printTechniqueId: 7,
        printTechniqueCode: null,
      },
      cols
    );

    expect(error).toBeUndefined();
    expect(payload.fit_type_id).toBe(42);
    expect(payload).not.toHaveProperty('fit_type_code');
    expect(payload.print_technique_id).toBe(7);
    expect(payload).not.toHaveProperty('print_technique_code');
  });

  it('omite completamente fit_type_* y print_technique_* cuando llegan undefined (actualización parcial FR-007)', () => {
    const { payload, error } = buildProductPatchPayload(
      {
        ...baseValues,
        fitTypeId: undefined,
        fitTypeCode: undefined,
        printTechniqueId: undefined,
        printTechniqueCode: undefined,
      },
      cols
    );

    expect(error).toBeUndefined();
    expect(payload).not.toHaveProperty('fit_type_id');
    expect(payload).not.toHaveProperty('fit_type_code');
    expect(payload).not.toHaveProperty('print_technique_id');
    expect(payload).not.toHaveProperty('print_technique_code');
  });

  it('serializa limpieza explícita (null) únicamente en fit_type_id/print_technique_id sin adjuntar *_code (038 / US3 / T022)', () => {
    const { payload, error } = buildProductPatchPayload(
      {
        ...baseValues,
        fitTypeId: null,
        fitTypeCode: undefined,
        printTechniqueId: null,
        printTechniqueCode: undefined,
      },
      cols
    );

    expect(error).toBeUndefined();
    expect(payload.fit_type_id).toBeNull();
    expect(payload).not.toHaveProperty('fit_type_code');
    expect(payload.print_technique_id).toBeNull();
    expect(payload).not.toHaveProperty('print_technique_code');
  });

  it('soporta envío por código textual cuando fitTypeId/printTechniqueId son undefined (038 / US3 / T022)', () => {
    const { payload, error } = buildProductPatchPayload(
      {
        ...baseValues,
        fitTypeId: undefined,
        fitTypeCode: '  oversize  ',
        printTechniqueId: undefined,
        printTechniqueCode: '  screen_print ',
      },
      cols
    );

    expect(error).toBeUndefined();
    expect(payload).not.toHaveProperty('fit_type_id');
    expect(payload.fit_type_code).toBe('oversize');
    expect(payload).not.toHaveProperty('print_technique_id');
    expect(payload.print_technique_code).toBe('screen_print');
  });
});
