import { describe, it, expect } from 'vitest';
import { deriveSku, isValidSku } from '../src/lib/sku';

describe('SKU Derivation and Immutability (T025 / US4)', () => {
  it('genera SKU con formato ZVN-{PIEZA}-{COLOR}-{TALLA} en mayúsculas (§FR-007)', () => {
    const sku = deriveSku('DRP01-TEE01', 'neg', 'm');
    expect(sku).toBe('ZVN-DRP01-TEE01-NEG-M');
    expect(isValidSku(sku)).toBe(true);
  });

  it('soporta códigos variados normalizando espacios y minúsculas', () => {
    const sku = deriveSku('  drp02-hd01  ', ' mar ', ' xl ');
    expect(sku).toBe('ZVN-DRP02-HD01-MAR-XL');
    expect(isValidSku(sku)).toBe(true);
  });

  it('lanza error si falta algún componente del SKU', () => {
    expect(() => deriveSku('', 'NEG', 'S')).toThrow();
    expect(() => deriveSku('DRP01-TEE01', '', 'S')).toThrow();
    expect(() => deriveSku('DRP01-TEE01', 'NEG', '')).toThrow();
  });

  it('valida correctamente SKUs canónicos e inválidos', () => {
    expect(isValidSku('ZVN-DRP01-TEE01-NEG-S')).toBe(true);
    expect(isValidSku('ZVN-DRP02-HD01-MAR-XL')).toBe(true);
    expect(isValidSku('zvn-drp01-tee01-neg-s')).toBe(false);
    expect(isValidSku('DRP01-TEE01-NEG-S')).toBe(false);
    expect(isValidSku('ZVN-DRP01')).toBe(false);
  });
});
