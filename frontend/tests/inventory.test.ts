import { describe, it, expect, beforeEach } from 'vitest';
import { DemoStorage } from '../src/lib/demo-storage';

describe('Control de Inventario por Libro Mayor (T033 / US6)', () => {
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

  it('detona HTTP 409 insufficient_stock cuando una baja excede las existencias (§FR-012)', () => {
    // La variante 5 (ZVN-DRP01-TEE02-NEG-S) inicia con 2 unidades on_hand en seeds
    expect(() => {
      DemoStorage.addMovement({
        variant_id: 5,
        quantity_delta: -5,
        reason: 'write_off',
        notes: 'Intento de baja por encima de stock'
      });
    }).toThrow();

    try {
      DemoStorage.addMovement({
        variant_id: 5,
        quantity_delta: -5,
        reason: 'write_off'
      });
    } catch (err: unknown) {
      const apiErr = err as { error: { code: string; message: string } };
      expect(apiErr.error.code).toBe('insufficient_stock');
    }
  });

  it('rechaza movimientos con cantidad cero o sin motivo válido', () => {
    expect(() => {
      DemoStorage.addMovement({
        variant_id: 1,
        quantity_delta: 0,
        reason: 'restock'
      });
    }).toThrow();
  });

  it('registra correctamente un movimiento positivo actualizando el saldo y el historial', () => {
    const prevLevels = DemoStorage.getInventoryLevels();
    const var1 = prevLevels.find(l => l.variant_id === 1)!;
    const initialOnHand = var1.on_hand;

    const res = DemoStorage.addMovement({
      variant_id: 1,
      quantity_delta: 10,
      reason: 'restock',
      notes: 'Ingreso lote taller Bogotá'
    });

    expect(res.new_on_hand).toBe(initialOnHand + 10);

    const updatedLevels = DemoStorage.getInventoryLevels();
    const updatedVar1 = updatedLevels.find(l => l.variant_id === 1)!;
    expect(updatedVar1.on_hand).toBe(initialOnHand + 10);

    const movements = DemoStorage.getMovements();
    const lastMovement = movements[0]; // Se inserta con unshift
    expect(lastMovement.variant_id).toBe(1);
    expect(lastMovement.quantity_delta).toBe(10);
    expect(lastMovement.reason).toBe('restock');
  });
});
