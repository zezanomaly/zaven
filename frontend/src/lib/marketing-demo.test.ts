import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MARKETING_DEMO_KEYS,
  demoCreateCampaign,
  demoGetCampaignDetail,
  demoGetCatalogs,
  demoGetOperationalMetrics,
  demoListCampaigns,
  demoSendCampaignNow,
  demoStartContactsSync,
  resetMarketingDemoStorage,
} from './marketing-demo';

function installMemorySessionStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'window', {
    value: { sessionStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

describe('marketing-demo (US5 · T037)', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = installMemorySessionStorage();
    vi.restoreAllMocks();
  });

  it('inicializa semillas deterministas (6 estados, 3 plantillas, 2 listas, 2 remitentes) aisladas en zaven:demo:marketing:* con 0 fetch', () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const catalogs = demoGetCatalogs();
    expect(catalogs.integration_status).toBe('ready');
    expect(catalogs.templates).toHaveLength(3);
    expect(catalogs.lists).toHaveLength(2);
    expect(catalogs.senders).toHaveLength(2);

    const page = demoListCampaigns(1, 20);
    expect(page.total).toBe(6);
    const statuses = new Set(page.items.map((c) => c.status));
    expect(statuses).toEqual(new Set(['draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled']));

    // Verificar existencia de campaña con 0 entregas y tasas 0.00%
    const zeroDelivery = page.items.find((c) => c.delivered_count === 0);
    expect(zeroDelivery).toBeTruthy();
    const detail = demoGetCampaignDetail(zeroDelivery!.public_id);
    expect(detail.metrics.open_rate_pct).toBe(0);
    expect(detail.metrics.click_rate_pct).toBe(0);

    // Todas las claves creadas están bajo zaven:demo:marketing:*
    for (const k of store.keys()) {
      expect(k.startsWith('zaven:demo:marketing:')).toBe(true);
    }
    expect(store.has(MARKETING_DEMO_KEYS.CAMPAIGNS)).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('simula regla UTC-5 +5min, bloqueo 409 en doble envío, sync por finalidad y reset limpio', () => {
    // 1. Programación < 5 min rechazada
    expect(() =>
      demoCreateCampaign({
        name: 'Programada corta',
        subject: 'Menos de 5 min',
        template_id: 101,
        list_id: 5,
        sender_id: 7,
        dispatch_mode: 'schedule',
        scheduled_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    ).toThrow(/5 minutos/i);

    // 2. Crear borrador y enviarlo dos veces -> segundo lanza error 409
    const created = demoCreateCampaign({
      name: 'Demo Borrador Nuevo',
      subject: 'Asunto Demo Nuevo',
      template_id: 101,
      list_id: 5,
      sender_id: 7,
      dispatch_mode: 'draft',
    });
    expect(created.campaign.status).toBe('draft');
    const sent = demoSendCampaignNow(created.campaign.public_id);
    expect(sent.status).toBe('sending');
    expect(() => demoSendCampaignNow(created.campaign.public_id)).toThrow(/borrador/i);

    // 3. Sincronización filtrada por finalidad
    const syncBrand = demoStartContactsSync({ list_id: 5, purpose: 'brand_news' });
    expect(syncBrand.status).toBe('completed');
    expect(syncBrand.contacts_synced).toBeGreaterThan(0);

    const ops = demoGetOperationalMetrics();
    expect(ops.recent_sync_runs.length).toBeGreaterThanOrEqual(1);

    // 4. Reset restablece las 6 campañas semilla exactas
    resetMarketingDemoStorage();
    expect(demoListCampaigns(1, 20).total).toBe(6);
  });

  it('invariante fast-check: paginación demo nunca rompe límites ni orden', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 1, max: 50 }),
        (page, pageSize) => {
          const res = demoListCampaigns(page, pageSize);
          expect(res.page).toBe(page);
          expect(res.page_size).toBe(pageSize);
          expect(res.items.length).toBeLessThanOrEqual(pageSize);
          expect(res.total).toBeGreaterThanOrEqual(6);
        },
      ),
      { numRuns: 200 },
    );
  });
});
