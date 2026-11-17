/**
 * Utilidad pura de sanitización HTML anti-XSS para ZAVEN.
 * Codifica de forma determinista los caracteres &, <, >, ", '
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const ESCAPE_REGEX = /[&<>"']/g;

/**
 * Sanitiza una cadena o valor primitivo para su inserción segura en el DOM.
 * Retorna cadena vacía si la entrada es null o undefined.
 */
export function escapeHtml(input: unknown): string {
  if (input == null) {
    return '';
  }

  const str = typeof input === 'string' ? input : String(input);
  if (str.length === 0) {
    return '';
  }

  return str.replace(ESCAPE_REGEX, char => HTML_ESCAPE_MAP[char] || char);
}
