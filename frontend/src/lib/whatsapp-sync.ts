/**
 * Sincronización global del número oficial de WhatsApp publicado en Contacto
 * hacia Contacto, Preguntas Frecuentes y compra asistida en fichas de producto
 * (034-storefront-pages-cms · FR-005, SC-004, Clarificación #2).
 */
import { DEFAULT_ZAVEN_PHONE, normalizePhone } from './whatsapp';
import { SessionManager } from './session';
import { DemoStorage } from './demo-storage';

export const WHATSAPP_PHONE_UPDATED_EVENT = 'zaven:whatsapp-phone-updated';
export const PAGES_PUBLISHED_STORAGE_KEY = 'zaven:pages:published_at';
const DEMO_PAGES_STORAGE_KEY = 'zaven:demo:storefront_pages';

let cachedOfficialPhone: string = DEFAULT_ZAVEN_PHONE;
let hasSyncedOnce = false;
let inFlightSync: Promise<string> | null = null;
let storageListenerBound = false;

function resolvePublicPagesContactUrl(): string {
  const envUrl =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_API_URL) ||
    (typeof globalThis !== 'undefined' && (globalThis as any).process?.env?.PUBLIC_API_URL);
  if (envUrl) {
    return `${String(envUrl).replace(/\/$/, '')}/v1/pages/contacto`;
  }
  if (typeof window !== 'undefined') {
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    return isLocal ? 'http://localhost:8000/v1/pages/contacto' : '/v1/pages/contacto';
  }
  return 'http://localhost:8000/v1/pages/contacto';
}

export function resetOfficialWhatsAppPhoneCache(): void {
  cachedOfficialPhone = DEFAULT_ZAVEN_PHONE;
  hasSyncedOnce = false;
  inFlightSync = null;
}

export function getOfficialWhatsAppPhone(): string {
  return cachedOfficialPhone;
}

export function setOfficialWhatsAppPhone(rawPhone?: string | null): string {
  const normalized = normalizePhone(rawPhone || undefined);
  const changed = normalized !== cachedOfficialPhone;
  cachedOfficialPhone = normalized;
  hasSyncedOnce = true;

  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ phone: string }>(WHATSAPP_PHONE_UPDATED_EVENT, {
        detail: { phone: normalized },
      })
    );
  }
  return normalized;
}

function bindStorageListenerOnce(): void {
  if (storageListenerBound || typeof window === 'undefined') return;
  storageListenerBound = true;
  window.addEventListener('storage', (ev: StorageEvent) => {
    if (ev.key === PAGES_PUBLISHED_STORAGE_KEY || ev.key === DEMO_PAGES_STORAGE_KEY) {
      void syncOfficialWhatsAppPhone(true);
    }
  });
  window.addEventListener('pageshow', (ev: PageTransitionEvent) => {
    if (ev.persisted) {
      void syncOfficialWhatsAppPhone(true);
    }
  });
}

/**
 * Consulta y sincroniza el número oficial de WhatsApp publicado desde DemoStorage o /v1/pages/contacto.
 * Degrada silenciosamente a DEFAULT_ZAVEN_PHONE ante fallos de red o timeout.
 */
export async function syncOfficialWhatsAppPhone(force = false): Promise<string> {
  bindStorageListenerOnce();

  if (typeof window !== 'undefined' && SessionManager.isDemoActive()) {
    try {
      const demo = DemoStorage.getPublicStorefrontPage('contacto');
      return setOfficialWhatsAppPhone(demo.official_whatsapp_phone);
    } catch {
      return setOfficialWhatsAppPhone(DEFAULT_ZAVEN_PHONE);
    }
  }

  if (!force && hasSyncedOnce) {
    return cachedOfficialPhone;
  }
  if (inFlightSync) {
    return inFlightSync;
  }

  const url = `${resolvePublicPagesContactUrl()}?t=${Date.now()}`;
  inFlightSync = (async () => {
    try {
      const signal =
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(8000)
          : undefined;
      const res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        return cachedOfficialPhone;
      }
      const data = await res.json();
      const phone =
        data?.official_whatsapp_phone ||
        data?.content?.whatsapp?.phone_e164 ||
        data?.content?.whatsapp?.phone_display;
      return setOfficialWhatsAppPhone(phone);
    } catch {
      return cachedOfficialPhone;
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}
