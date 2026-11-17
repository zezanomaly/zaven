/**
 * Utilitarios de formateo monetario, numérico y de fechas para ZAVEN.
 * Cumple con FR-010: Exclusividad de precios en pesos colombianos (COP).
 */

/**
 * Formatea un valor numérico a moneda colombiana estándar (COP).
 * Ejemplo: 125000 -> "$ 125.000 COP" o "$ 125.000"
 */
export function formatCOP(amount: number | string | null | undefined, includeCurrency = true): string {
  if (amount == null) {
    return '$ 0';
  }

  const num = typeof amount === 'number' ? amount : parseFloat(String(amount));
  if (isNaN(num)) {
    return '$ 0';
  }

  // Formateador con separadores de miles de punto (.) estándar en Colombia
  const formattedNumber = Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return includeCurrency ? `$ ${formattedNumber} COP` : `$ ${formattedNumber}`;
}

/**
 * Alias estándar para formatCOP con divisa incluida.
 */
export function formatCurrency(amount: number | string | null | undefined): string {
  return formatCOP(amount, true);
}

/**
 * Formatea una fecha ISO a español latinoamericano.
 * Ejemplo: "2026-11-15T00:00:00Z" -> "15 de noviembre de 2026"
 */
export function formatDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return String(isoString);

  return date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formatea un valor genérico para renderizado seguro en tablas.
 * Retorna '—' si es null, undefined o cadena vacía.
 */
export function formatVal(value: unknown): string {
  if (value == null || value === '') {
    return '—';
  }
  return String(value);
}
