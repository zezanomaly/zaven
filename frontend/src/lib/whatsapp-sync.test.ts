/**
 * Pruebas unitarias para la sincronización global del número oficial de WhatsApp
 * hacia Contacto, Preguntas Frecuentes y VariantSelector (034-storefront-pages-cms · US2, SC-004).
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DEFAULT_ZAVEN_PHONE, normalizePhone } from './whatsapp';
import {
  getOfficialWhatsAppPhone,
  resetOfficialWhatsAppPhoneCache,
  setOfficialWhatsAppPhone,
  syncOfficialWhatsAppPhone,
  WHATSAPP_PHONE_UPDATED_EVENT,
} from './whatsapp-sync';
import { DemoStorage } from './demo-storage';
import { SessionManager } from './session';

describe('whatsapp-sync — Propagación global del número oficial de WhatsApp (US2 / SC-004)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    resetOfficialWhatsAppPhoneCache();
    vi.restoreAllMocks();
  });

  it('alinea DEFAULT_ZAVEN_PHONE a 573009876543 y rechaza fijos en normalizePhone', () => {
    expect(DEFAULT_ZAVEN_PHONE).toBe('573009876543');
    expect(normalizePhone('+57 315 555 0199')).toBe('573155550199');
    expect(normalizePhone('3155550199')).toBe('573155550199');
    // Número fijo (no inicia en 3) degrada de forma segura al respaldo oficial
    expect(normalizePhone('6011234567')).toBe('573009876543');
  });

  it('emite zaven:whatsapp-phone-updated cuando cambia el teléfono oficial', () => {
    const received: string[] = [];
    const listener = (ev: Event) => {
      received.push((ev as CustomEvent<{ phone: string }>).detail.phone);
    };
    window.addEventListener(WHATSAPP_PHONE_UPDATED_EVENT, listener);

    expect(getOfficialWhatsAppPhone()).toBe('573009876543');
    setOfficialWhatsAppPhone('+57 318 444 9988');
    expect(getOfficialWhatsAppPhone()).toBe('573184449988');
    expect(received).toEqual(['573184449988']);

    window.removeEventListener(WHATSAPP_PHONE_UPDATED_EVENT, listener);
  });

  it('sincroniza desde /v1/pages/contacto y degrada al respaldo oficial si falla la red', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          page_key: 'contacto',
          content: {},
          official_whatsapp_phone: '573221110099',
          updated_at: new Date().toISOString(),
        }),
      })
    );

    const synced = await syncOfficialWhatsAppPhone(true);
    expect(synced).toBe('573221110099');
    expect(getOfficialWhatsAppPhone()).toBe('573221110099');

    // Fallo de red conserva valor válido / fallback sin lanzar excepción
    resetOfficialWhatsAppPhoneCache();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const fallback = await syncOfficialWhatsAppPhone(true);
    expect(fallback).toBe('573009876543');
  });

  it('lee el teléfono publicado desde DemoStorage en Modo Demostración sin peticiones de red', async () => {
    SessionManager.setDemoSession();
    DemoStorage.initialize(true);
    const contact = DemoStorage.getStorefrontPage('contacto');
    const updatedDraft = JSON.parse(JSON.stringify(contact.draft_payload));
    updatedDraft.whatsapp.phone_display = '+57 319 777 8899';
    const saved = DemoStorage.saveStorefrontPageDraft('contacto', updatedDraft, contact.revision_id);
    DemoStorage.publishStorefrontPages({
      page_key: 'contacto',
      expected_revision_id: saved.revision_id,
    });

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const phone = await syncOfficialWhatsAppPhone(true);
    expect(phone).toBe('573197778899');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('T054: resincroniza el teléfono oficial al volver por historial bfcache (pageshow persisted=true)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          page_key: 'contacto',
          content: {},
          official_whatsapp_phone: '573101112233',
          updated_at: new Date().toISOString(),
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          page_key: 'contacto',
          content: {},
          official_whatsapp_phone: '573209998877',
          updated_at: new Date().toISOString(),
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await syncOfficialWhatsAppPhone(true);
    expect(getOfficialWhatsAppPhone()).toBe('573101112233');

    const received: string[] = [];
    const listener = (ev: Event) => {
      received.push((ev as CustomEvent<{ phone: string }>).detail.phone);
    };
    window.addEventListener(WHATSAPP_PHONE_UPDATED_EVENT, listener);

    const psEvent = new Event('pageshow') as PageTransitionEvent;
    Object.defineProperty(psEvent, 'persisted', { value: true });
    window.dispatchEvent(psEvent);

    await vi.waitFor(() => {
      expect(getOfficialWhatsAppPhone()).toBe('573209998877');
    });
    expect(received).toContain('573209998877');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    window.removeEventListener(WHATSAPP_PHONE_UPDATED_EVENT, listener);
  });
});
