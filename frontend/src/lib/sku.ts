/**
 * Deriva el SKU inmutable de una variante de producto.
 * Patrón exigido: ZVN-{PIEZA}-{COLOR}-{TALLA} en mayúsculas (§FR-007).
 */
export function deriveSku(productCode: string, colorCode: string, sizeCode: string): string {
  const cleanProduct = (productCode || '').trim().toUpperCase();
  const cleanColor = (colorCode || '').trim().toUpperCase();
  const cleanSize = (sizeCode || '').trim().toUpperCase();

  if (!cleanProduct || !cleanColor || !cleanSize) {
    throw new Error('Todos los componentes del SKU (producto, color y talla) son obligatorios.');
  }

  return `ZVN-${cleanProduct}-${cleanColor}-${cleanSize}`;
}

/**
 * Valida si un SKU cumple con el formato canónico de ZAVEN.
 */
export function isValidSku(sku: string): boolean {
  const regex = /^ZVN-[A-Z0-9_-]+-[A-Z0-9]+-[A-Z0-9]+$/;
  return regex.test(sku);
}
