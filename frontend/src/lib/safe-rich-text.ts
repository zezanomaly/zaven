/**
 * Parser lineal O(n), renderizador DOM seguro (cero innerHTML) y renderizador SSR escapado
 * para la gramática cerrada de formato enriquecido del CMS de páginas del Storefront
 * (034-storefront-pages-cms · FR-012 / Constitución ZAVEN Principio IV).
 *
 * Modos:
 * - 'plain': texto literal puro.
 * - 'bold_only': únicamente **negrita** (párrafos de Nosotros).
 * - 'legal': **negrita**, `notación técnica` y [texto visible](destino seguro).
 */
import { escapeHtml } from './html';

export type RichTextMode = 'plain' | 'bold_only' | 'legal';

export type RichTextToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; href: string };

export const RESERVED_ANCHOR_IDS: ReadonlySet<string> = new Set([
  'top',
  'window',
  'document',
  'location',
  'self',
  'parent',
  'frames',
  'history',
  'navigator',
  'main-content',
  'header',
  'footer',
  'constructor',
  'prototype',
  '__proto__',
  'tostring',
  'valueof',
]);

const ANCHOR_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const CONTROL_OR_SPACE_REGEX = /[\x00-\x20\x7f]/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const SPANISH_MONTHS: readonly string[] = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function validateEmail254(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > 254 ||
    CONTROL_OR_SPACE_REGEX.test(trimmed) ||
    trimmed.includes('..') ||
    !EMAIL_REGEX.test(trimmed)
  ) {
    return false;
  }
  const domain = trimmed.slice(trimmed.lastIndexOf('@') + 1);
  const tld = domain.slice(domain.lastIndexOf('.') + 1);
  return tld.length >= 2 && /^[A-Za-z]+$/.test(tld);
}

/**
 * Valida que un destino de enlace pertenezca estrictamente al conjunto permitido:
 * `/ruta` (rechazando `//`), `#ancla`, `https://dominio` o `mailto:correo`.
 */
export function validateSafeLinkDestination(raw: string, maxLength = 200): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength || CONTROL_OR_SPACE_REGEX.test(trimmed)) {
    return false;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
      return false;
    }
    return true;
  }

  if (trimmed.startsWith('#')) {
    const fragment = trimmed.slice(1);
    return fragment.length >= 1 && fragment.length <= 50 && ANCHOR_REGEX.test(fragment);
  }

  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
    } catch {
      return false;
    }
  }

  if (trimmed.startsWith('mailto:')) {
    const email = trimmed.slice('mailto:'.length);
    return validateEmail254(email);
  }

  return false;
}

/**
 * Valida un identificador de ancla (2..50 chars, `a-z0-9` y guiones simples,
 * excluyendo la lista cerrada de 17 anclas reservadas).
 */
export function validateAnchorId(raw: string | null | undefined): boolean {
  if (raw == null) return false;
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 50) return false;
  if (RESERVED_ANCHOR_IDS.has(trimmed.toLowerCase())) return false;
  return ANCHOR_REGEX.test(trimmed);
}

/**
 * Formatea una fecha calendario ISO `YYYY-MM-DD` a español legible ("30 de octubre de 2026")
 * usando desestructuración entera determinista sin crear `new Date(iso)` en hora local.
 */
export function formatLegalDateEs(isoDate: string): string {
  if (typeof isoDate !== 'string') return '';
  const trimmed = isoDate.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) return trimmed;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return trimmed;
  }

  // Verificar validez real del calendario en UTC puro (rechaza 2026-02-30)
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return trimmed;
  }

  return `${day} de ${SPANISH_MONTHS[month - 1]} de ${year}`;
}

/**
 * Analizador léxico lineal O(n) sin backtracking de expresiones regulares (inmune a ReDoS).
 */
export function parseSafeRichText(input: string, mode: RichTextMode = 'plain'): RichTextToken[] {
  if (typeof input !== 'string' || input.length === 0) {
    return [];
  }
  if (mode === 'plain') {
    return [{ type: 'text', text: input }];
  }

  const tokens: RichTextToken[] = [];
  let plainBuf = '';
  let i = 0;
  const n = input.length;

  const flushPlain = (): void => {
    if (plainBuf.length > 0) {
      tokens.push({ type: 'text', text: plainBuf });
      plainBuf = '';
    }
  };

  while (i < n) {
    const ch = input[i];

    // 1. Negrita: **texto**
    if (ch === '*' && i + 1 < n && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end !== -1) {
        const inner = input.slice(i + 2, end);
        if (inner.length > 0 && !inner.includes('*')) {
          flushPlain();
          tokens.push({ type: 'bold', text: inner });
          i = end + 2;
          continue;
        }
      }
      plainBuf += '*';
      i += 1;
      continue;
    }

    // 2. Notación técnica: `código` (solo modo legal)
    if (mode === 'legal' && ch === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) {
        const inner = input.slice(i + 1, end);
        if (inner.length > 0) {
          flushPlain();
          tokens.push({ type: 'code', text: inner });
          i = end + 1;
          continue;
        }
      }
      plainBuf += ch;
      i += 1;
      continue;
    }

    // 3. Enlace seguro: [texto visible](destino) (solo modo legal)
    if (mode === 'legal' && ch === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket !== -1 && closeBracket + 1 < n && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawDest = input.slice(closeBracket + 2, closeParen);
          const dest = rawDest.trim();
          if (label.length > 0 && !label.includes('[') && validateSafeLinkDestination(dest)) {
            flushPlain();
            tokens.push({ type: 'link', text: label, href: dest });
            i = closeParen + 1;
            continue;
          }
          // Defensa en profundidad: degradar deterministamente enlaces inválidos a texto literal
          plainBuf += input.slice(i, closeParen + 1);
          i = closeParen + 1;
          continue;
        }
      }
      plainBuf += ch;
      i += 1;
      continue;
    }

    plainBuf += ch;
    i += 1;
  }

  flushPlain();
  return tokens;
}

/**
 * Construye un DocumentFragment usando exclusivamente createTextNode / createElement (cero innerHTML).
 */
export function renderSafeRichTextToFragment(
  input: string,
  mode: RichTextMode = 'plain',
  doc: Document = document
): DocumentFragment {
  const fragment = doc.createDocumentFragment();
  const tokens = parseSafeRichText(input, mode);

  for (const token of tokens) {
    if (token.type === 'text') {
      fragment.appendChild(doc.createTextNode(token.text));
      continue;
    }
    if (token.type === 'bold') {
      const strong = doc.createElement('strong');
      strong.textContent = token.text;
      fragment.appendChild(strong);
      continue;
    }
    if (token.type === 'code') {
      const code = doc.createElement('code');
      code.textContent = token.text;
      fragment.appendChild(code);
      continue;
    }
    if (token.type === 'link' && validateSafeLinkDestination(token.href)) {
      const anchor = doc.createElement('a');
      anchor.setAttribute('href', token.href);
      if (token.href.startsWith('https://')) {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
      }
      anchor.textContent = token.text;
      fragment.appendChild(anchor);
    }
  }

  return fragment;
}

/**
 * Renderizador SSR estrictamente escapado para compilación SSG de Astro.
 */
export function renderSafeRichTextToHtml(input: string, mode: RichTextMode = 'plain'): string {
  const tokens = parseSafeRichText(input, mode);
  let html = '';

  for (const token of tokens) {
    if (token.type === 'text') {
      html += escapeHtml(token.text);
    } else if (token.type === 'bold') {
      html += `<strong>${escapeHtml(token.text)}</strong>`;
    } else if (token.type === 'code') {
      html += `<code>${escapeHtml(token.text)}</code>`;
    } else if (token.type === 'link' && validateSafeLinkDestination(token.href)) {
      const safeHref = escapeHtml(token.href);
      const safeText = escapeHtml(token.text);
      const extAttrs = token.href.startsWith('https://')
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      html += `<a href="${safeHref}"${extAttrs}>${safeText}</a>`;
    }
  }

  return html;
}
