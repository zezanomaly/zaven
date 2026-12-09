/**
 * Suite Adversarial (fast-check): Invariantes de payload de Corte / Fit y Técnica de Impresión Gráfica (038 / FR-020 / QG-7).
 *
 * Verifica en >= 2,000 iteraciones locales y >= 10,000 en CI por propiedad que:
 * 1. buildProductPatchPayload NUNCA emite fit_type_code: null ni print_technique_code: null junto a IDs válidos.
 * 2. Cuando los valores llegan undefined (omisión o catálogo no listo), NUNCA se emiten claves destructivas.
 * 3. La limpieza explícita (null) emite únicamente fit_type_id: null / print_technique_id: null sin *_code contradictorio.
 * 4. El seguimiento de CatalogLoadState mantiene aislamiento por slug sin contaminación de prototipos.
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  buildProductPatchPayload,
  getCatalogLoadState,
  setCatalogLoadState,
  resetCatalogLoadStates,
  type CatalogLoadState,
} from '../scripts/product-detail/state';

const NUM_RUNS = process.env.CI ? 10000 : 2000;

const BASE_VALUES = {
  title: 'Pieza Adversarial',
  priceCop: 120000,
  collectionId: 1,
  description: 'Descripción técnica válida',
};
const COLLECTIONS = [{ id: 1, slug: 'drop-01' }];

describe('Adversarial Product Fit & Print Payload Invariants (038 / FR-020 / QG-7)', () => {
  it('nunca emite fit_type_code ni print_technique_code contradictorios cuando existen IDs positivos válidos', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100000 }),
        fc.integer({ min: 1, max: 100000 }),
        fc.option(fc.string({ maxLength: 40 }), { nil: null }),
        fc.option(fc.string({ maxLength: 40 }), { nil: null }),
        (fitId, printId, arbitraryFitCode, arbitraryPrintCode) => {
          const { payload, error } = buildProductPatchPayload(
            {
              ...BASE_VALUES,
              fitTypeId: fitId,
              fitTypeCode: arbitraryFitCode,
              printTechniqueId: printId,
              printTechniqueCode: arbitraryPrintCode,
            },
            COLLECTIONS
          );
          expect(error).toBeUndefined();
          expect(payload.fit_type_id).toBe(fitId);
          expect(payload.print_technique_id).toBe(printId);
          expect(payload).not.toHaveProperty('fit_type_code');
          expect(payload).not.toHaveProperty('print_technique_code');
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  it('nunca emite claves fit_type_* ni print_technique_* cuando se omiten (undefined) o con códigos solo espacios', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(undefined, null, '', '   ', '\t\n '),
        fc.constantFrom(undefined, null, '', '   ', '\t\n '),
        (blankFitCode, blankPrintCode) => {
          const { payload, error } = buildProductPatchPayload(
            {
              ...BASE_VALUES,
              fitTypeId: undefined,
              fitTypeCode: blankFitCode,
              printTechniqueId: undefined,
              printTechniqueCode: blankPrintCode,
            },
            COLLECTIONS
          );
          expect(error).toBeUndefined();
          expect(payload).not.toHaveProperty('fit_type_id');
          expect(payload).not.toHaveProperty('fit_type_code');
          expect(payload).not.toHaveProperty('print_technique_id');
          expect(payload).not.toHaveProperty('print_technique_code');
        }
      ),
      { numRuns: NUM_RUNS }
    );
  });

  it('serializa limpieza explícita (null) sin adjuntar *_code y mantiene aislamiento por slug en CatalogLoadState', () => {
    const stateArb = fc.constantFrom<CatalogLoadState>('loading', 'success', 'empty', 'error');
    fc.assert(
      fc.property(stateArb, stateArb, (fitState, printState) => {
        resetCatalogLoadStates();
        setCatalogLoadState('fit-types', fitState);
        setCatalogLoadState('print-techniques', printState);

        expect(getCatalogLoadState('fit-types')).toBe(fitState);
        expect(getCatalogLoadState('print-techniques')).toBe(printState);

        const fitReady = getCatalogLoadState('fit-types') === 'success';
        const printReady = getCatalogLoadState('print-techniques') === 'success';

        const { payload, error } = buildProductPatchPayload(
          {
            ...BASE_VALUES,
            fitTypeId: fitReady ? null : undefined,
            printTechniqueId: printReady ? null : undefined,
          },
          COLLECTIONS
        );
        expect(error).toBeUndefined();

        if (fitReady) {
          expect(payload.fit_type_id).toBeNull();
        } else {
          expect(payload).not.toHaveProperty('fit_type_id');
        }
        if (printReady) {
          expect(payload.print_technique_id).toBeNull();
        } else {
          expect(payload).not.toHaveProperty('print_technique_id');
        }
        expect(payload).not.toHaveProperty('fit_type_code');
        expect(payload).not.toHaveProperty('print_technique_code');
      }),
      { numRuns: NUM_RUNS }
    );
  });
});
