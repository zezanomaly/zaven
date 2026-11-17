import { describe, it, expect } from 'vitest';
import { buildProductPatchPayload } from './state';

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
