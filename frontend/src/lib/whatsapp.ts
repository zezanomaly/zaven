/**
 * Constructor del Deep-Link Canónico hacia WhatsApp Business.
 * Conforme a FR-006 y contracts/whatsapp-deeplink.md.
 */

export interface WhatsAppMessageParams {
  productName: string;
  sku: string;
  colorName: string;
  sizeCode: string;
  phone?: string;
}

// Número comercial predeterminado de ZAVEN en Colombia (formato E.164: 57 + 10 dígitos móviles iniciando en 3)
export const DEFAULT_ZAVEN_PHONE = '573009876543';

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
 * Genera el mensaje estructurado predeterminado para inicio de compra asistida.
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
 * Construye la URI canónica universal https://wa.me/57XXXXXXXXXX?text=... para una prenda
 */
export function buildWhatsAppLink(params: WhatsAppMessageParams): string {
  const phone = normalizePhone(params.phone);
  const rawMessage = buildWhatsAppMessage(params);
  const encodedMessage = encodeURIComponent(rawMessage);
  return `https://wa.me/${phone}?text=${encodedMessage}`;
}

/**
 * Construye la URI canónica general hacia WhatsApp para contacto institucional o soporte.
 */
export function buildGeneralWhatsAppLink(message?: string, phone?: string): string {
  const targetPhone = normalizePhone(phone);
  const defaultMsg = 'Hola equipo ZAVEN, deseo consultar información sobre sus productos.';
  const encodedMessage = encodeURIComponent(message || defaultMsg);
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
