/**
 * Pruebas unitarias y property-based (fast-check) del almacén reactivo del carrito (T013).
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import {
  CART_STORAGE_KEY,
  LAST_ORDER_STORAGE_KEY,
  MAX_CART_LINES,
  MAX_UNITS_PER_LINE,
  addItem,
  applyServerValidation,
  cartStore,
  clearCart,
  getCartSummary,
  getLastOrderRecovery,
  initCartMultiTabSync,
  removeItem,
  resetCartForTests,
  saveLastOrderRecovery,
  updateQuantity,
  validateCartStatePayload,
} from '../lib/cart-store';
import type { CartItem } from '../types/orders';

const NUM_RUNS = process.env.CI ? 10000 : 2000;

function makeItem(index: number, overrides: Partial<CartItem> = {}): CartItem {
  const suffix = String(index).padStart(2, '0');
  return {
    sku: `ZVN-DRP${suffix}-NEG-M`,
    product_slug: `prenda-${suffix}`,
    product_name: `Camiseta Edición ${suffix}`,
    color_code: 'NEG',
    color_name: 'Negro Asfalto',
    size_code: 'M',
    size_label: 'M',
    cover_url: `/media/prenda-${suffix}.webp`,
    cover_alt: `Frente prenda ${suffix}`,
    unit_price_cop: 120000,
    quantity: 1,
    ...overrides,
  };
}

describe('Cart Store - Persistencia, Límites, Esquema Cerrado y Multi-Pestaña (US1 / T013)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCartForTests();
  });

  it('agrega artículos, consolida el mismo SKU hasta el tope de 10 unidades y persiste en zaven:cart:v1', () => {
    const res1 = addItem(makeItem(1, { quantity: 3 }));
    expect(res1.ok).toBe(true);
    expect(getCartSummary().totalUnits).toBe(3);
    expect(getCartSummary().totalCop).toBe(360000);

    const res2 = addItem(makeItem(1, { quantity: 9 }));
    expect(res2.ok).toBe(true);
    expect(res2.cappedAtMaxUnits).toBe(true);
    expect(cartStore.getState().items).toHaveLength(1);
    expect(cartStore.getState().items[0].quantity).toBe(MAX_UNITS_PER_LINE);
    expect(getCartSummary().totalCop).toBe(1200000);

    const raw = localStorage.getItem(CART_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('on_hand');
    expect(raw).not.toContain('variant_id');
  });

  it('impone el tope máximo de 20 líneas distintas sin corromper las líneas existentes', () => {
    for (let i = 1; i <= MAX_CART_LINES; i++) {
      const r = addItem(makeItem(i));
      expect(r.ok).toBe(true);
    }
    expect(cartStore.getState().items).toHaveLength(MAX_CART_LINES);

    const overflow = addItem(makeItem(21));
    expect(overflow.ok).toBe(false);
    expect(overflow.reason).toBe('MAX_LINES_EXCEEDED');
    expect(cartStore.getState().items).toHaveLength(MAX_CART_LINES);
  });

  it('actualiza cantidades dentro de 1..10, elimina líneas y vacía el carrito regenerando checkout_attempt_key', () => {
    addItem(makeItem(1, { quantity: 2, unit_price_cop: 115000 }));
    addItem(makeItem(2, { quantity: 1, unit_price_cop: 130000 }));
    const prevKey = cartStore.getState().checkout_attempt_key;

    expect(updateQuantity('ZVN-DRP01-NEG-M', 5).ok).toBe(true);
    expect(getCartSummary().totalCop).toBe(5 * 115000 + 130000);

    // Tope superior 10 y rechazo de enteros <= 0 o decimales
    expect(updateQuantity('ZVN-DRP01-NEG-M', 99).cappedAtMaxUnits).toBe(true);
    expect(cartStore.getState().items[0].quantity).toBe(10);
    expect(updateQuantity('ZVN-DRP01-NEG-M', 0).ok).toBe(false);
    expect(updateQuantity('ZVN-DRP01-NEG-M', 2.5).ok).toBe(false);

    removeItem('ZVN-DRP01-NEG-M');
    expect(cartStore.getState().items).toHaveLength(1);
    expect(cartStore.getState().items[0].sku).toBe('ZVN-DRP02-NEG-M');

    clearCart();
    expect(cartStore.getState().items).toHaveLength(0);
    expect(cartStore.getState().checkout_attempt_key).not.toBe(prevKey);
  });

  it('rechaza contaminación de prototipo, claves desconocidas, IDs numéricos y JSON corrupto en localStorage', () => {
    const pollutedJson =
      '{"schema_version":1,"checkout_attempt_key":"valid_attempt_key_12345","updated_at":"2026-11-25T00:00:00.000Z","__proto__":{"polluted":true},"items":[]}';
    expect(validateCartStatePayload(JSON.parse(pollutedJson))).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const extraKeyPayload = {
      schema_version: 1,
      checkout_attempt_key: 'valid_attempt_key_12345',
      updated_at: '2026-11-25T00:00:00.000Z',
      items: [{ ...makeItem(1), on_hand: 10, variant_id: 99 }],
    };
    expect(validateCartStatePayload(extraKeyPayload)).toBeNull();

    localStorage.setItem(CART_STORAGE_KEY, '{json-corrupto-truncado');
    resetCartForTests();
    expect(cartStore.getState().items).toEqual([]);
  });

  it('sincroniza reactivamente cambios desde otra pestaña mediante el evento storage', () => {
    const cleanup = initCartMultiTabSync();
    const externalState = {
      schema_version: 1,
      checkout_attempt_key: 'tab2_attempt_key_abcdef123456',
      updated_at: '2026-11-25T10:00:00.000Z',
      items: [makeItem(7, { quantity: 4, unit_price_cop: 125000 })],
    };
    const serialized = JSON.stringify(externalState);
    localStorage.setItem(CART_STORAGE_KEY, serialized);

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: CART_STORAGE_KEY,
        newValue: serialized,
      })
    );

    expect(cartStore.getState().items).toHaveLength(1);
    expect(cartStore.getState().items[0].sku).toBe('ZVN-DRP07-NEG-M');
    expect(getCartSummary().totalUnits).toBe(4);
    expect(getCartSummary().totalCop).toBe(500000);
    cleanup();
  });

  it('persiste recuperación post-recarga en sessionStorage y la limpia al agregar un nuevo artículo', () => {
    saveLastOrderRecovery({
      schema_version: 1,
      order_code: 'ZVN-7K4M9P2X',
      total_cop: 240000,
      whatsapp_url: 'https://wa.me/573009876543?text=Hola',
      created_at: '2026-11-25T10:00:00.000Z',
      items: [
        {
          sku: 'ZVN-DRP01-NEG-M',
          product_name: 'Camiseta Edición 01',
          color_name: 'Negro Asfalto',
          size_label: 'M',
          quantity: 2,
          unit_price_cop: 120000,
          subtotal_cop: 240000,
        },
      ],
    });
    expect(sessionStorage.getItem(LAST_ORDER_STORAGE_KEY)).toBeTruthy();
    expect(getLastOrderRecovery()?.order_code).toBe('ZVN-7K4M9P2X');

    addItem(makeItem(2, { quantity: 1 }));
    expect(getLastOrderRecovery()).toBeNull();
  });

  it('actualiza precios visibles al recibir validación autoritativa del servidor (applyServerValidation)', () => {
    addItem(makeItem(1, { quantity: 2, unit_price_cop: 110000 }));
    applyServerValidation({
      valid_for_checkout: false,
      has_price_changes: true,
      has_unavailable_items: false,
      authoritative_total_cop: 250000,
      items: [
        {
          sku: 'ZVN-DRP01-NEG-M',
          product_slug: 'prenda-01',
          product_name: 'Camiseta Edición 01',
          color_name: 'Negro Asfalto',
          size_label: 'M',
          is_published: true,
          availability_status: 'available',
          can_fulfill_requested_quantity: true,
          current_unit_price_cop: 125000,
          subtotal_cop: 250000,
          price_changed: true,
        },
      ],
    });
    expect(cartStore.getState().items[0].unit_price_cop).toBe(125000);
    expect(getCartSummary().totalCop).toBe(250000);
  });

  it('invariantes property-based (fast-check): aritmética entera COP exacta, cotas 1..10 y <=20 líneas', () => {
    const opArb = fc.oneof(
      fc.record({
        kind: fc.constant('add' as const),
        idx: fc.integer({ min: 1, max: 25 }),
        qty: fc.integer({ min: 1, max: 15 }),
        price: fc.integer({ min: 50000, max: 500000 }),
      }),
      fc.record({
        kind: fc.constant('update' as const),
        idx: fc.integer({ min: 1, max: 25 }),
        qty: fc.integer({ min: -2, max: 15 }),
      }),
      fc.record({
        kind: fc.constant('remove' as const),
        idx: fc.integer({ min: 1, max: 25 }),
      })
    );

    fc.assert(
      fc.property(fc.array(opArb, { minLength: 1, maxLength: 30 }), (ops) => {
        resetCartForTests();
        for (const op of ops) {
          if (op.kind === 'add') {
            addItem(makeItem(op.idx, { quantity: op.qty, unit_price_cop: op.price }));
          } else if (op.kind === 'update') {
            const sku = `ZVN-DRP${String(op.idx).padStart(2, '0')}-NEG-M`;
            updateQuantity(sku, op.qty);
          } else {
            const sku = `ZVN-DRP${String(op.idx).padStart(2, '0')}-NEG-M`;
            removeItem(sku);
          }
        }

        const state = cartStore.getState();
        const summary = getCartSummary();

        expect(state.items.length).toBeLessThanOrEqual(MAX_CART_LINES);
        const skus = new Set(state.items.map((i) => i.sku));
        expect(skus.size).toBe(state.items.length);

        let manualTotal = 0;
        let manualUnits = 0;
        for (const item of state.items) {
          expect(Number.isInteger(item.quantity)).toBe(true);
          expect(item.quantity).toBeGreaterThanOrEqual(1);
          expect(item.quantity).toBeLessThanOrEqual(MAX_UNITS_PER_LINE);
          expect(Number.isInteger(item.unit_price_cop)).toBe(true);
          expect(item.unit_price_cop).toBeGreaterThan(0);
          const lineSub = item.quantity * item.unit_price_cop;
          expect(Number.isSafeInteger(lineSub)).toBe(true);
          manualTotal += lineSub;
          manualUnits += item.quantity;
        }
        expect(summary.totalCop).toBe(manualTotal);
        expect(summary.totalUnits).toBe(manualUnits);
      }),
      { numRuns: NUM_RUNS }
    );
  });
});
