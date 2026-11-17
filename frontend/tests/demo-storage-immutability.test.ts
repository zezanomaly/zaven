import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

class MockStorage implements Storage {
  private store: Record<string, string> = {};
  get length() { return Object.keys(this.store).length; }
  key(i: number) { return Object.keys(this.store)[i] ?? null; }
  getItem(k: string) { return this.store[k] ?? null; }
  setItem(k: string, v: string) { this.store[k] = v.toString(); }
  removeItem(k: string) { delete this.store[k]; }
  clear() { this.store = {}; }
}

if (typeof globalThis.Storage === 'undefined') {
  (globalThis as any).Storage = MockStorage;
}

const mockStorage = new Storage();
if (typeof globalThis.sessionStorage === 'undefined') {
  (globalThis as any).sessionStorage = mockStorage;
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = { sessionStorage: mockStorage };
}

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
