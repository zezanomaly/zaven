/**
 * Constructor del Deep-Link Canónico hacia WhatsApp Business.
 * Conforme a FR-004, FR-006, contracts/whatsapp-deeplink.md y
 * specs/035-shopping-cart-orders/contracts/whatsapp-order-deeplink.md.
 */

export interface WhatsAppMessageParams {
  productName: string;
  sku: string;
  colorName: string;
  sizeCode: string;
  phone?: string;
}

export interface ProductInquiryWhatsAppParams {
  productName: string;
  sku?: string;
  colorName?: string;
  sizeLabel?: string;
  phone?: string;
}

export interface OrderWhatsAppLineInput {
  quantity: number;
  productName: string;
  colorName: string;
  sizeLabel: string;
  subtotalCop: number;
}

export interface OrderWhatsAppLinkParams {
  orderCode: string;
  lines: readonly OrderWhatsAppLineInput[];
  totalCop: number;
  phone?: string;
}

// Número comercial predeterminado de ZAVEN en Colombia (formato E.164: 57 + 10 dígitos móviles iniciando en 3)
export const DEFAULT_ZAVEN_PHONE = '573009876543';
export const MAX_WHATSAPP_URL_LENGTH = 2000;

const TRUNCATION_STEPS = [40, 32, 24, 16, 12, 8] as const;

/**
 * Normaliza un número telefónico móvil colombiano al estándar canónico E.164 (573XXXXXXXXX).
 * Rechaza fijos o formatos inválidos degradando al respaldo oficial DEFAULT_ZAVEN_PHONE.
 */
export function normalizePhone(rawPhone?: string): string {
  if (!rawPhone) return DEFAULT_ZAVEN_PHONE;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('573') && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith('3') && digits.length === 10) {
    return `57${digits}`;
  }
  return DEFAULT_ZAVEN_PHONE;
}

/**
 * Formatea un monto entero en COP con puntos de miles y sin decimales (ej. 240000 -> "240.000").
 */
export function formatCopThousands(amountCop: number): string {
  if (!Number.isInteger(amountCop) || amountCop < 0) {
    throw new Error('El monto en COP debe ser un número entero no negativo.');
  }
  return String(amountCop).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Codificación porcentual estricta RFC 3986 (incluye !'()* además de encodeURIComponent).
 */
export function encodeRfc3986(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/**
 * Genera el mensaje estructurado predeterminado para inicio de compra asistida (legado / directo).
 */
export function buildWhatsAppMessage(params: {
  productName: string;
  sku: string;
  colorName: string;
  sizeCode: string;
}): string {
  return `Hola ZAVEN, quiero comprar la prenda ${params.productName} (SKU: ${params.sku}) en color ${params.colorName} y talla ${params.sizeCode}. ¿Tienen disponibilidad?`;
}

/**
 * Construye la URI canónica universal https://wa.me/57XXXXXXXXXX?text=... para una prenda.
 */
export function buildWhatsAppLink(params: WhatsAppMessageParams): string {
  const phone = normalizePhone(params.phone);
  const rawMessage = buildWhatsAppMessage(params);
  const encodedMessage = encodeRfc3986(rawMessage);
  return `https://wa.me/${phone}?text=${encodedMessage}`;
}

/**
 * Construye el enlace informativo secundario de consulta de dudas en PDP sin crear pedido (FR-001 / Q2).
 */
export function buildProductInquiryWhatsAppLink(params: ProductInquiryWhatsAppParams): string {
  const phone = normalizePhone(params.phone);
  const details: string[] = [];
  if (params.colorName) details.push(`color ${params.colorName}`);
  if (params.sizeLabel) details.push(`talla ${params.sizeLabel}`);
  if (params.sku) details.push(`SKU ${params.sku}`);
  const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
  const msg = `Hola equipo ZAVEN, tengo una duda sobre la prenda ${params.productName}${suffix}. ¿Me pueden asesorar?`;
  return `https://wa.me/${phone}?text=${encodeRfc3986(msg)}`;
}

function truncateText(text: string, maxLen?: number, ellipsis = '…'): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (maxLen === undefined || clean.length <= maxLen) return clean;
  if (maxLen <= ellipsis.length) return clean.slice(0, maxLen);
  return `${clean.slice(0, maxLen - ellipsis.length).trimEnd()}${ellipsis}`;
}

/**
 * Genera el mensaje canónico de 4 bloques para confirmar un pedido registrado (FR-004).
 */
export function buildOrderWhatsAppMessage(
  params: OrderWhatsAppLinkParams,
  maxProductNameLen?: number,
  options?: { compactPunctuation?: boolean; maxColorNameLen?: number }
): string {
  const compact = Boolean(options?.compactPunctuation);
  const ellipsis = compact ? '...' : '…';
  const dash = compact ? '-' : '—';
  const slash = compact ? '/' : ' / ';

  const renderedLines = params.lines.map((line, idx) => {
    const pname = truncateText(line.productName, maxProductNameLen, ellipsis);
    const color = truncateText(line.colorName, options?.maxColorNameLen, ellipsis);
    const size = line.sizeLabel.replace(/\s+/g, ' ').trim();
    const subtotalFmt = formatCopThousands(line.subtotalCop);
    return `${idx + 1}. ${line.quantity} x ${pname} (${color}${slash}${size}) ${dash} $${subtotalFmt} COP`;
  });

  return (
    `Hola ZAVEN, quiero confirmar mi pedido:\n` +
    `Referencia: ${params.orderCode}\n\n` +
    `${renderedLines.join('\n')}\n\n` +
    `Total del pedido: $${formatCopThousands(params.totalCop)} COP`
  );
}

/**
 * Construye la URI https://wa.me/{PHONE}?text={RFC3986} garantizando <= 2.000 caracteres.
 */
export function buildOrderWhatsAppLink(params: OrderWhatsAppLinkParams): string {
  const phone = normalizePhone(params.phone);
  const prefix = `https://wa.me/${phone}?text=`;

  const fullUrl = `${prefix}${encodeRfc3986(buildOrderWhatsAppMessage(params))}`;
  if (fullUrl.length <= MAX_WHATSAPP_URL_LENGTH) {
    return fullUrl;
  }

  for (const cap of TRUNCATION_STEPS) {
    const candidate = `${prefix}${encodeRfc3986(buildOrderWhatsAppMessage(params, cap))}`;
    if (candidate.length <= MAX_WHATSAPP_URL_LENGTH) {
      return candidate;
    }
  }

  for (const cap of [24, 16, 10, 6, 4]) {
    const candidate = `${prefix}${encodeRfc3986(
      buildOrderWhatsAppMessage(params, cap, { compactPunctuation: true })
    )}`;
    if (candidate.length <= MAX_WHATSAPP_URL_LENGTH) {
      return candidate;
    }
  }

  for (const colorCap of [20, 14, 10, 6]) {
    const candidate = `${prefix}${encodeRfc3986(
      buildOrderWhatsAppMessage(params, 6, { compactPunctuation: true, maxColorNameLen: colorCap })
    )}`;
    if (candidate.length <= MAX_WHATSAPP_URL_LENGTH) {
      return candidate;
    }
  }

  return `${prefix}${encodeRfc3986(
    buildOrderWhatsAppMessage(params, 4, { compactPunctuation: true, maxColorNameLen: 6 })
  )}`;
}

/**
 * Construye la URI canónica general hacia WhatsApp para contacto institucional o soporte.
 */
export function buildGeneralWhatsAppLink(message?: string, phone?: string): string {
  const targetPhone = normalizePhone(phone);
  const defaultMsg = 'Hola equipo ZAVEN, deseo consultar información sobre sus productos.';
  const encodedMessage = encodeRfc3986(message || defaultMsg);
  return `https://wa.me/${targetPhone}?text=${encodedMessage}`;
}

/**
 * Parsea y sincroniza variantes desde la URL (query string).
 */
export function parseVariantParams(searchString: string): { color?: string; talla?: string } {
  const params = new URLSearchParams(searchString);
  const color = params.get('color') || undefined;
  const talla = params.get('talla') || undefined;
  return { color, talla };
}

/**
 * Construye la query string para history.replaceState.
 */
export function buildVariantQuery(colorCode?: string, sizeCode?: string): string {
  const params = new URLSearchParams();
  if (colorCode) params.set('color', colorCode);
  if (sizeCode) params.set('talla', sizeCode);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
