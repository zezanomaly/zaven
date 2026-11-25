/**
 * Almacén reactivo, inmutable y sincronizado entre pestañas del Carrito de Compras
 * (035-shopping-cart-orders · T015).
 *
 * Garantías de Seguridad e Integridad:
 * - Validación de esquema cerrado contra contaminación de prototipo (__proto__, constructor, prototype)
 *   y rechazo de cualquier propiedad ajena (nunca almacena on_hand ni IDs numéricos internos).
 * - Cotas duras en cliente: 1..10 unidades enteras por variante, máximo 20 líneas distintas.
 * - Aritmética entera exacta en pesos colombianos (COP).
 * - Sincronización en vivo entre pestañas mediante evento 'storage' sobre 'zaven:cart:v1'.
 * - Recuperación post-checkout en sessionStorage ('zaven:last_order:v1') limpiada al agregar un nuevo ítem.
 */

import { createStateStore } from './state-store';
import type {
  CartItem,
  CartValidateOut,
  LastOrderRecovery,
  LastOrderRecoveryLine,
  ShoppingCartState,
} from '../types/orders';

export const CART_STORAGE_KEY = 'zaven:cart:v1';
export const LAST_ORDER_STORAGE_KEY = 'zaven:last_order:v1';
export const CART_OPEN_EVENT = 'zaven:cart:open';
export const MAX_CART_LINES = 20;
export const MAX_UNITS_PER_LINE = 10;

const ALLOWED_ROOT_KEYS = new Set([
  'schema_version',
  'checkout_attempt_key',
  'updated_at',
  'items',
]);

const ALLOWED_ITEM_KEYS = new Set([
  'sku',
  'product_slug',
  'product_name',
  'color_code',
  'color_name',
  'size_code',
  'size_label',
  'cover_url',
  'cover_alt',
  'unit_price_cop',
  'quantity',
]);

const ALLOWED_RECOVERY_KEYS = new Set([
  'schema_version',
  'order_code',
  'total_cop',
  'whatsapp_url',
  'created_at',
  'items',
]);

const ALLOWED_RECOVERY_LINE_KEYS = new Set([
  'sku',
  'product_name',
  'color_name',
  'size_label',
  'quantity',
  'unit_price_cop',
  'subtotal_cop',
]);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SKU_SAFE_RE = /^ZVN-[A-Z0-9-]{2,24}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$/;
const ATTEMPT_KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;
const ORDER_CODE_RE = /^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export interface CartMutationResult {
  readonly ok: boolean;
  readonly cappedAtMaxUnits: boolean;
  readonly reason?: 'MAX_LINES_EXCEEDED' | 'INVALID_ITEM' | 'INVALID_QUANTITY' | 'NOT_FOUND';
}

export interface CartSummary {
  readonly lineCount: number;
  readonly totalUnits: number;
  readonly totalCop: number;
}

export function generateCheckoutAttemptKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const randomPart = Array.from({ length: 24 }, () =>
    Math.floor(Math.random() * 36).toString(36)
  ).join('');
  return `zvn_chk_${randomPart}`;
}

function hasOnlyAllowedOwnKeys(obj: unknown, allowed: ReadonlySet<string>): obj is Record<string, unknown> {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return false;
  }
  if (Object.getPrototypeOf(obj) !== Object.prototype) {
    return false;
  }
  const ownKeys = Object.getOwnPropertyNames(obj);
  if (ownKeys.length !== allowed.size) {
    return false;
  }
  for (const key of ownKeys) {
    if (FORBIDDEN_KEYS.has(key) || !allowed.has(key)) {
      return false;
    }
  }
  return true;
}

function isNonEmptySafeString(value: unknown, maxLen: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

export function validateCartItemPayload(raw: unknown): CartItem | null {
  if (!hasOnlyAllowedOwnKeys(raw, ALLOWED_ITEM_KEYS)) {
    return null;
  }

  const sku = typeof raw.sku === 'string' ? raw.sku.trim() : '';
  if (!SKU_SAFE_RE.test(sku)) return null;
  if (!isNonEmptySafeString(raw.product_slug, 120)) return null;
  if (!isNonEmptySafeString(raw.product_name, 160)) return null;
  if (!isNonEmptySafeString(raw.color_code, 16)) return null;
  if (!isNonEmptySafeString(raw.color_name, 80)) return null;
  if (!isNonEmptySafeString(raw.size_code, 16)) return null;
  if (!isNonEmptySafeString(raw.size_label, 30)) return null;
  if (typeof raw.cover_url !== 'string' || raw.cover_url.length > 2048) return null;
  if (typeof raw.cover_alt !== 'string' || raw.cover_alt.length > 300) return null;

  const price = raw.unit_price_cop;
  const qty = raw.quantity;
  if (typeof price !== 'number' || !Number.isSafeInteger(price) || price < 1) return null;
  if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > MAX_UNITS_PER_LINE) return null;

  return Object.freeze({
    sku,
    product_slug: raw.product_slug.trim(),
    product_name: raw.product_name.trim(),
    color_code: raw.color_code.trim(),
    color_name: raw.color_name.trim(),
    size_code: raw.size_code.trim(),
    size_label: raw.size_label.trim(),
    cover_url: raw.cover_url.trim(),
    cover_alt: raw.cover_alt.trim(),
    unit_price_cop: price,
    quantity: qty,
  });
}

export function validateCartStatePayload(raw: unknown): ShoppingCartState | null {
  if (!hasOnlyAllowedOwnKeys(raw, ALLOWED_ROOT_KEYS)) {
    return null;
  }
  if (raw.schema_version !== 1) return null;
  if (typeof raw.checkout_attempt_key !== 'string' || !ATTEMPT_KEY_RE.test(raw.checkout_attempt_key)) {
    return null;
  }
  if (!isNonEmptySafeString(raw.updated_at, 64)) return null;
  if (!Array.isArray(raw.items) || raw.items.length > MAX_CART_LINES) return null;

  const seenSkus = new Set<string>();
  const validItems: CartItem[] = [];
  for (const rawItem of raw.items) {
    const item = validateCartItemPayload(rawItem);
    if (!item || seenSkus.has(item.sku)) {
      return null;
    }
    seenSkus.add(item.sku);
    validItems.push(item);
  }

  return Object.freeze({
    schema_version: 1,
    checkout_attempt_key: raw.checkout_attempt_key,
    updated_at: raw.updated_at,
    items: Object.freeze(validItems),
  });
}

function createEmptyCartState(): ShoppingCartState {
  return Object.freeze({
    schema_version: 1,
    checkout_attempt_key: generateCheckoutAttemptKey(),
    updated_at: new Date().toISOString(),
    items: Object.freeze([]),
  });
}

function readPersistedCartState(): ShoppingCartState {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return createEmptyCartState();
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return createEmptyCartState();
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = validateCartStatePayload(parsed);
    if (!validated) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      return createEmptyCartState();
    }
    return validated;
  } catch {
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Modo privado estricto o almacenamiento bloqueado: degradación en memoria
    }
    return createEmptyCartState();
  }
}

function writePersistedCartState(state: ShoppingCartState): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Degradación graciosa en memoria si localStorage lanza QuotaExceededError o SecurityError
  }
}

export const cartStore = createStateStore<ShoppingCartState>(readPersistedCartState());

function commitState(nextItems: readonly CartItem[], rotateAttemptKey = true): ShoppingCartState {
  const current = cartStore.getState();
  const nextState: ShoppingCartState = Object.freeze({
    schema_version: 1,
    checkout_attempt_key: rotateAttemptKey ? generateCheckoutAttemptKey() : current.checkout_attempt_key,
    updated_at: new Date().toISOString(),
    items: Object.freeze([...nextItems]),
  });
  cartStore.setState(nextState);
  writePersistedCartState(nextState);
  return nextState;
}

export function clearLastOrderRecovery(): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') return;
  try {
    window.sessionStorage.removeItem(LAST_ORDER_STORAGE_KEY);
  } catch {
    // Ignorar fallo de sessionStorage restringido
  }
}

export function saveLastOrderRecovery(recovery: LastOrderRecovery): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') return;
  try {
    window.sessionStorage.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(recovery));
  } catch {
    // Ignorar fallo de cuota en sessionStorage
  }
}

export function getLastOrderRecovery(): LastOrderRecovery | null {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_ORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!hasOnlyAllowedOwnKeys(parsed, ALLOWED_RECOVERY_KEYS)) return null;
    if (parsed.schema_version !== 1) return null;
    if (typeof parsed.order_code !== 'string' || !ORDER_CODE_RE.test(parsed.order_code)) return null;
    if (typeof parsed.total_cop !== 'number' || !Number.isSafeInteger(parsed.total_cop) || parsed.total_cop < 1) {
      return null;
    }
    if (
      typeof parsed.whatsapp_url !== 'string' ||
      !parsed.whatsapp_url.startsWith('https://wa.me/') ||
      parsed.whatsapp_url.length > 2000
    ) {
      return null;
    }
    if (!isNonEmptySafeString(parsed.created_at, 64)) return null;
    if (!Array.isArray(parsed.items) || parsed.items.length < 1 || parsed.items.length > MAX_CART_LINES) {
      return null;
    }

    const lines: LastOrderRecoveryLine[] = [];
    for (const rawLine of parsed.items) {
      if (!hasOnlyAllowedOwnKeys(rawLine, ALLOWED_RECOVERY_LINE_KEYS)) return null;
      if (typeof rawLine.sku !== 'string' || !SKU_SAFE_RE.test(rawLine.sku)) return null;
      if (!isNonEmptySafeString(rawLine.product_name, 160)) return null;
      if (!isNonEmptySafeString(rawLine.color_name, 80)) return null;
      if (!isNonEmptySafeString(rawLine.size_label, 30)) return null;
      if (
        typeof rawLine.quantity !== 'number' ||
        !Number.isInteger(rawLine.quantity) ||
        rawLine.quantity < 1 ||
        rawLine.quantity > MAX_UNITS_PER_LINE
      ) {
        return null;
      }
      if (typeof rawLine.unit_price_cop !== 'number' || !Number.isSafeInteger(rawLine.unit_price_cop) || rawLine.unit_price_cop < 1) {
        return null;
      }
      if (
        typeof rawLine.subtotal_cop !== 'number' ||
        rawLine.subtotal_cop !== rawLine.quantity * rawLine.unit_price_cop
      ) {
        return null;
      }
      lines.push(
        Object.freeze({
          sku: rawLine.sku,
          product_name: rawLine.product_name,
          color_name: rawLine.color_name,
          size_label: rawLine.size_label,
          quantity: rawLine.quantity,
          unit_price_cop: rawLine.unit_price_cop,
          subtotal_cop: rawLine.subtotal_cop,
        })
      );
    }

    return Object.freeze({
      schema_version: 1,
      order_code: parsed.order_code,
      total_cop: parsed.total_cop,
      whatsapp_url: parsed.whatsapp_url,
      created_at: parsed.created_at,
      items: Object.freeze(lines),
    });
  } catch {
    return null;
  }
}

export function addItem(candidate: CartItem): CartMutationResult {
  if (typeof candidate.quantity !== 'number' || !Number.isInteger(candidate.quantity) || candidate.quantity < 1) {
    return { ok: false, cappedAtMaxUnits: false, reason: 'INVALID_QUANTITY' };
  }
  const clampedInitialQty = Math.min(MAX_UNITS_PER_LINE, candidate.quantity);
  const sanitized = validateCartItemPayload({
    sku: candidate.sku,
    product_slug: candidate.product_slug,
    product_name: candidate.product_name,
    color_code: candidate.color_code,
    color_name: candidate.color_name,
    size_code: candidate.size_code,
    size_label: candidate.size_label,
    cover_url: candidate.cover_url,
    cover_alt: candidate.cover_alt,
    unit_price_cop: candidate.unit_price_cop,
    quantity: clampedInitialQty,
  });

  if (!sanitized) {
    return { ok: false, cappedAtMaxUnits: false, reason: 'INVALID_ITEM' };
  }

  const state = cartStore.getState();
  const existingIdx = state.items.findIndex((i) => i.sku === sanitized.sku);

  if (existingIdx === -1 && state.items.length >= MAX_CART_LINES) {
    return { ok: false, cappedAtMaxUnits: false, reason: 'MAX_LINES_EXCEEDED' };
  }

  clearLastOrderRecovery();

  if (existingIdx !== -1) {
    const existing = state.items[existingIdx];
    const requestedSum = existing.quantity + candidate.quantity;
    const nextQty = Math.min(MAX_UNITS_PER_LINE, requestedSum);
    const updatedItem: CartItem = Object.freeze({
      ...existing,
      product_name: sanitized.product_name,
      color_name: sanitized.color_name,
      size_label: sanitized.size_label,
      cover_url: sanitized.cover_url || existing.cover_url,
      cover_alt: sanitized.cover_alt || existing.cover_alt,
      unit_price_cop: sanitized.unit_price_cop,
      quantity: nextQty,
    });
    const nextItems = state.items.map((it, i) => (i === existingIdx ? updatedItem : it));
    commitState(nextItems, true);
    return { ok: true, cappedAtMaxUnits: requestedSum > MAX_UNITS_PER_LINE };
  }

  commitState([...state.items, sanitized], true);
  return { ok: true, cappedAtMaxUnits: candidate.quantity > MAX_UNITS_PER_LINE };
}

export function updateQuantity(sku: string, quantity: number): CartMutationResult {
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, cappedAtMaxUnits: false, reason: 'INVALID_QUANTITY' };
  }
  const state = cartStore.getState();
  const idx = state.items.findIndex((i) => i.sku === sku);
  if (idx === -1) {
    return { ok: false, cappedAtMaxUnits: false, reason: 'NOT_FOUND' };
  }

  const capped = quantity > MAX_UNITS_PER_LINE;
  const nextQty = Math.min(MAX_UNITS_PER_LINE, quantity);
  const nextItems = state.items.map((it, i) =>
    i === idx ? Object.freeze({ ...it, quantity: nextQty }) : it
  );
  commitState(nextItems, true);
  return { ok: true, cappedAtMaxUnits: capped };
}

export function removeItem(sku: string): boolean {
  const state = cartStore.getState();
  const nextItems = state.items.filter((i) => i.sku !== sku);
  if (nextItems.length === state.items.length) {
    return false;
  }
  commitState(nextItems, true);
  return true;
}

export function clearCart(): void {
  commitState([], true);
}

export function rotateCheckoutAttemptKey(): string {
  const next = commitState(cartStore.getState().items, true);
  return next.checkout_attempt_key;
}

export function getCartSummary(state: ShoppingCartState = cartStore.getState()): CartSummary {
  let totalUnits = 0;
  let totalCop = 0;
  for (const item of state.items) {
    totalUnits += item.quantity;
    totalCop += item.quantity * item.unit_price_cop;
  }
  return {
    lineCount: state.items.length,
    totalUnits,
    totalCop,
  };
}

export function applyServerValidation(validation: CartValidateOut): void {
  const state = cartStore.getState();
  const bySku = new Map(validation.items.map((v) => [v.sku, v]));
  let changed = false;

  const nextItems = state.items.map((item) => {
    const serverLine = bySku.get(item.sku);
    if (
      serverLine &&
      serverLine.current_unit_price_cop !== null &&
      Number.isSafeInteger(serverLine.current_unit_price_cop) &&
      serverLine.current_unit_price_cop >= 1 &&
      serverLine.current_unit_price_cop !== item.unit_price_cop
    ) {
      changed = true;
      return Object.freeze({
        ...item,
        unit_price_cop: serverLine.current_unit_price_cop,
      });
    }
    return item;
  });

  if (changed) {
    // Mantiene la clave de intento o la rota para permitir confirmar explícitamente el precio nuevo
    commitState(nextItems, true);
  }
}

export function initCartMultiTabSync(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== CART_STORAGE_KEY) return;
    if (!event.newValue) {
      cartStore.setState(createEmptyCartState());
      return;
    }
    try {
      const parsed: unknown = JSON.parse(event.newValue);
      const validated = validateCartStatePayload(parsed);
      if (validated) {
        cartStore.setState(validated);
      }
    } catch {
      // Ignora escrituras externas corruptas sin derribar la sesión activa
    }
  };

  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
  };
}

export function requestOpenCartDrawer(triggerElement?: HTMLElement | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(CART_OPEN_EVENT, {
      detail: { trigger: triggerElement ?? null },
    })
  );
}

export function resetCartForTests(): void {
  const fresh = readPersistedCartState();
  cartStore.setState(fresh);
}
