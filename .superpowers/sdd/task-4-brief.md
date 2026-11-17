# Task 4: Clonación Profunda y Manejo de QuotaExceededError en demo-storage.ts (ACT-004 & ACT-005)

## Files:
- Modify: `frontend/src/lib/demo-storage.ts`
- Test: `frontend/tests/demo-storage-immutability.test.ts` (create)

## Requirements:
1. In `frontend/src/lib/demo-storage.ts`:
   - In `getItem<T>(key: string, fallback: T): T`:
     Parse JSON and return a deep clone with `typeof structuredClone === 'function' ? (structuredClone(parsed) as T) : (parsed as T)`.
   - In `setItem<T>(key: string, value: T): void`:
     Deep clone `value` before saving.
     Wrap `sessionStorage.setItem` in try/catch capturing `QuotaExceededError` (e.g. `(e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) || (typeof e === 'object' && e !== null && 'name' in e && (e as { name: string }).name === 'QuotaExceededError')`) with graceful degradation (console.warn, no throw/crash).
   - In-place mutation elimination: Replace in-place mutations on storage arrays across `demo-storage.ts`:
     - Line 92 (`logs.unshift(entry)`): `this.setItem(KEYS.AUDIT, [entry, ...logs]);`
     - Line 135 (`collections.push(newCol)`): `this.setItem(KEYS.COLLECTIONS, [...collections, newCol]);`
     - Line 159 (`collections[idx] = updated`): `this.setItem(KEYS.COLLECTIONS, collections.map((c, i) => i === idx ? updated : c));`
     - Line 217 (`prods.unshift(newProd)`): `this.setItem(KEYS.PRODUCTS, [newProd, ...prods]);`
     - Line 335 (`variants.push(newVar)`): `this.setItem(KEYS.VARIANTS, [...variants, newVar]);`
     - Line 340 (`levels.push(newLevel)`): `this.setItem(KEYS.INVENTORY_LEVELS, [...levels, newLevel]);`
     - Line 413 (`allMedia.push(newMedia)`): `this.setItem(KEYS.MEDIA, [...allMedia, newMedia]);`
     - Line 494 (`movements.unshift(newMovement)`): `this.setItem(KEYS.MOVEMENTS, [newMovement, ...movements]);`
     - Line 609 (`colors.push(newColor)`): `this.setItem(KEYS.COLORS, [...colors, newColor]);`
     - Line 699 (`colors.splice(idx, 1)`): `const removed = colors[idx]; this.setItem(KEYS.COLORS, colors.filter((_, i) => i !== idx));`

## TDD Steps:
1. Create `frontend/tests/demo-storage-immutability.test.ts`:
```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

describe('DemoStorage Immutability & Resilience', () => {
  beforeEach(() => {
    sessionStorage.clear();
    DemoStorage.reset();
  });

  it('retorna copias profundas sin referencias compartidas', () => {
    const col1 = DemoStorage.getCollections()[0];
    col1.title = 'Título Mutado Directamente';

    const col2 = DemoStorage.getCollections()[0];
    expect(col2.title).not.toBe('Título Mutado Directamente');
  });

  it('no muta arreglos in-place al crear colecciones', () => {
    const initial = DemoStorage.getCollections();
    const count = initial.length;

    DemoStorage.createCollection({
      slug: `test-col-${Date.now()}`,
      title: 'Nueva Colección Inmutable',
      status: 'draft'
    });

    expect(initial.length).toBe(count);
    expect(DemoStorage.getCollections().length).toBe(count + 1);
  });

  it('captura QuotaExceededError sin lanzar excepciones no controladas', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      const err = new DOMException('Storage quota exceeded', 'QuotaExceededError');
      throw err;
    });

    expect(() => {
      DemoStorage.createCollection({
        slug: `quota-col-${Date.now()}`,
        title: 'Colección Cuota',
        status: 'draft'
      });
    }).not.toThrow();

    setItemSpy.mockRestore();
  });
});
```
2. Verify RED test:
`npx vitest run frontend/tests/demo-storage-immutability.test.ts`
3. Apply changes in `frontend/src/lib/demo-storage.ts`.
4. Verify GREEN test:
`npx vitest run frontend/tests/demo-storage-immutability.test.ts`
`npm test --prefix frontend -- --run` (all tests pass)
5. Do NOT execute git commit or git push. Leave changes in working tree.
