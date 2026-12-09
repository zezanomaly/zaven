/**
 * Adaptador aislado de Modo Demostración para Email Marketing (Brevo · US5 T039).
 * Persiste exclusivamente en sessionStorage bajo el prefijo `zaven:demo:marketing:*`
 * y garantiza 0 llamadas de red externas.
 */
import type {
  CampaignCreateIn,
  CampaignCreateOut,
  CampaignDetail,
  CampaignPage,
  CampaignSummary,
  ContactsSyncIn,
  MarketingCatalogs,
  MarketingMetrics,
  SyncRunOut,
} from '../types/marketing';
import { getCampaignMetricsSummary } from './marketing-metrics';

export const MARKETING_DEMO_KEYS = {
  CAMPAIGNS: 'zaven:demo:marketing:campaigns',
  CATALOGS: 'zaven:demo:marketing:catalogs',
  SUBSCRIBERS: 'zaven:demo:marketing:subscribers',
  SYNC_RUNS: 'zaven:demo:marketing:sync_runs',
  METRICS: 'zaven:demo:marketing:metrics',
} as const;

interface DemoCampaignRecord extends CampaignSummary {
  sent_count: number;
  hard_bounces_count: number;
  soft_bounces_count: number;
}

interface DemoSubscriberRecord {
  email: string;
  full_name: string | null;
  purpose: 'brand_news' | 'launch_notification';
  collection_slug: string | null;
  status: 'active' | 'pending' | 'unsubscribed' | 'bounced';
  erased: boolean;
}

const MIN_SCHEDULE_MARGIN_MS = 5 * 60 * 1000;

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    return window.sessionStorage;
  }
  if (typeof sessionStorage !== 'undefined') {
    return sessionStorage;
  }
  return null;
}

function buildInitialCatalogs(): MarketingCatalogs {
  return {
    integration_status: 'ready',
    degraded_reason: null,
    default_list_id: 5,
    templates: [
      { id: 101, name: 'Drop ZAVEN · Lanzamiento', subject: 'Nuevo lanzamiento ZAVEN', is_active: true },
      { id: 102, name: 'Editorial Mensual ZAVEN', subject: 'Historias y telas de edición limitada', is_active: true },
      { id: 103, name: 'Acceso Anticipado VIP', subject: 'Acceso privado antes del drop', is_active: true },
    ],
    lists: [
      { id: 5, name: 'Comunidad ZAVEN (Confirmados)', confirmed_subscribers: 1240 },
      { id: 6, name: 'Lista Lanzamiento Origen 01', confirmed_subscribers: 380 },
    ],
    senders: [
      { id: 7, name: 'ZAVEN Studio', email: 'hola@zaven.co', is_active: true },
      { id: 8, name: 'ZAVEN Lanzamientos', email: 'drops@zaven.co', is_active: true },
    ],
    collections: [
      { slug: 'origen-01', name: 'Origen 01' },
      { slug: 'bruma-nocturna', name: 'Bruma Nocturna' },
    ],
  };
}

function buildInitialCampaigns(): DemoCampaignRecord[] {
  return [
    {
      public_id: 'd1000001-0000-4000-8000-000000000001',
      brevo_campaign_id: 8001,
      name: 'Borrador · Drop Cápsula Invierno',
      subject: 'Primer vistazo exclusivo a la cápsula de invierno',
      status: 'draft',
      template_id: 101,
      list_id: 5,
      sender_name: 'ZAVEN Studio',
      sender_email: 'hola@zaven.co',
      scheduled_at: null,
      recipients_count: 1240,
      sent_count: 0,
      delivered_count: 0,
      unique_opens_count: 0,
      unique_clicks_count: 0,
      unsubscriptions_count: 0,
      hard_bounces_count: 0,
      soft_bounces_count: 0,
      failure_reason: null,
      created_by: 'demo:operator',
      dispatched_at: null,
      completed_at: null,
      last_reconciled_at: '2026-12-03T12:00:00Z',
      created_at: '2026-12-03T12:00:00Z',
    },
    {
      public_id: 'd1000002-0000-4000-8000-000000000002',
      brevo_campaign_id: 8002,
      name: 'Programada · Apertura Origen 01',
      subject: 'Mañana a las 9:00 a. m. abre Origen 01',
      status: 'scheduled',
      template_id: 103,
      list_id: 6,
      sender_name: 'ZAVEN Lanzamientos',
      sender_email: 'drops@zaven.co',
      scheduled_at: '2026-12-10T14:00:00Z',
      recipients_count: 380,
      sent_count: 0,
      delivered_count: 0,
      unique_opens_count: 0,
      unique_clicks_count: 0,
      unsubscriptions_count: 0,
      hard_bounces_count: 0,
      soft_bounces_count: 0,
      failure_reason: null,
      created_by: 'demo:operator',
      dispatched_at: null,
      completed_at: null,
      last_reconciled_at: '2026-12-03T11:30:00Z',
      created_at: '2026-12-03T11:30:00Z',
    },
    {
      public_id: 'd1000003-0000-4000-8000-000000000003',
      brevo_campaign_id: 8003,
      name: 'Enviando · Editorial Noviembre',
      subject: 'Detrás del algodón pesado de 280 gsm',
      status: 'sending',
      template_id: 102,
      list_id: 5,
      sender_name: 'ZAVEN Studio',
      sender_email: 'hola@zaven.co',
      scheduled_at: null,
      recipients_count: 1240,
      sent_count: 620,
      delivered_count: 612,
      unique_opens_count: 140,
      unique_clicks_count: 24,
      unsubscriptions_count: 1,
      hard_bounces_count: 2,
      soft_bounces_count: 6,
      failure_reason: null,
      created_by: 'demo:operator',
      dispatched_at: '2026-12-03T10:45:00Z',
      completed_at: null,
      last_reconciled_at: '2026-12-03T11:00:00Z',
      created_at: '2026-12-03T10:40:00Z',
    },
    {
      public_id: 'd1000004-0000-4000-8000-000000000004',
      brevo_campaign_id: 8004,
      name: 'Enviado · Drop Bruma Nocturna',
      subject: 'Ya disponible: Bruma Nocturna en edición numerada',
      status: 'sent',
      template_id: 101,
      list_id: 5,
      sender_name: 'ZAVEN Studio',
      sender_email: 'hola@zaven.co',
      scheduled_at: null,
      recipients_count: 1200,
      sent_count: 1200,
      delivered_count: 1188,
      unique_opens_count: 372,
      unique_clicks_count: 64,
      unsubscriptions_count: 3,
      hard_bounces_count: 4,
      soft_bounces_count: 8,
      failure_reason: null,
      created_by: 'demo:operator',
      dispatched_at: '2026-11-28T15:00:00Z',
      completed_at: '2026-11-28T15:12:00Z',
      last_reconciled_at: '2026-12-03T10:00:00Z',
      created_at: '2026-11-28T14:30:00Z',
    },
    {
      public_id: 'd1000005-0000-4000-8000-000000000005',
      brevo_campaign_id: 8005,
      name: 'Fallida · Prueba Remitente Anterior',
      subject: 'Campaña suspendida por verificación de dominio',
      status: 'failed',
      template_id: 102,
      list_id: 5,
      sender_name: 'ZAVEN Studio',
      sender_email: 'hola@zaven.co',
      scheduled_at: null,
      recipients_count: 300,
      sent_count: 0,
      delivered_count: 0,
      unique_opens_count: 0,
      unique_clicks_count: 0,
      unsubscriptions_count: 0,
      hard_bounces_count: 0,
      soft_bounces_count: 0,
      failure_reason: 'Campaña suspendida en Brevo por límite temporal de cuenta.',
      created_by: 'demo:operator',
      dispatched_at: '2026-11-20T16:00:00Z',
      completed_at: null,
      last_reconciled_at: '2026-11-20T16:05:00Z',
      created_at: '2026-11-20T15:50:00Z',
    },
    {
      public_id: 'd1000006-0000-4000-8000-000000000006',
      brevo_campaign_id: 8006,
      name: 'Cancelada · Aviso Pre-lanzamiento Duplicado',
      subject: 'Aviso cancelado antes del despacho',
      status: 'cancelled',
      template_id: 103,
      list_id: 6,
      sender_name: 'ZAVEN Lanzamientos',
      sender_email: 'drops@zaven.co',
      scheduled_at: '2026-11-15T14:00:00Z',
      recipients_count: 380,
      sent_count: 0,
      delivered_count: 0,
      unique_opens_count: 0,
      unique_clicks_count: 0,
      unsubscriptions_count: 0,
      hard_bounces_count: 0,
      soft_bounces_count: 0,
      failure_reason: null,
      created_by: 'demo:operator',
      dispatched_at: null,
      completed_at: null,
      last_reconciled_at: '2026-11-15T13:00:00Z',
      created_at: '2026-11-14T18:00:00Z',
    },
  ];
}

function buildInitialSubscribers(): DemoSubscriberRecord[] {
  return [
    { email: 'sofia.demo@zaven.test', full_name: 'Sofía Martínez', purpose: 'brand_news', collection_slug: null, status: 'active', erased: false },
    { email: 'mateo.demo@zaven.test', full_name: null, purpose: 'brand_news', collection_slug: null, status: 'active', erased: false },
    { email: 'valeria.demo@zaven.test', full_name: 'Valeria Gómez', purpose: 'launch_notification', collection_slug: 'origen-01', status: 'active', erased: false },
    { email: 'pendiente.demo@zaven.test', full_name: 'Pendiente', purpose: 'brand_news', collection_slug: null, status: 'pending', erased: false },
    { email: 'baja.demo@zaven.test', full_name: 'Baja', purpose: 'brand_news', collection_slug: null, status: 'unsubscribed', erased: false },
    { email: 'rebote.demo@zaven.test', full_name: 'Rebote', purpose: 'brand_news', collection_slug: null, status: 'bounced', erased: false },
  ];
}

function buildInitialMetrics(): MarketingMetrics {
  return {
    campaign_operations: {
      campaign_create: { succeeded: 6 },
      campaign_send: { succeeded: 2 },
      campaign_schedule: { succeeded: 1 },
    },
    webhook_events: {
      webhook_unsubscribed: 3,
      webhook_bounced: 1,
    },
    recent_sync_runs: [],
  };
}

function ensureInitialized(): void {
  const storage = getStorage();
  if (!storage) return;
  if (!storage.getItem(MARKETING_DEMO_KEYS.CATALOGS)) {
    storage.setItem(MARKETING_DEMO_KEYS.CATALOGS, JSON.stringify(buildInitialCatalogs()));
  }
  if (!storage.getItem(MARKETING_DEMO_KEYS.CAMPAIGNS)) {
    storage.setItem(MARKETING_DEMO_KEYS.CAMPAIGNS, JSON.stringify(buildInitialCampaigns()));
  }
  if (!storage.getItem(MARKETING_DEMO_KEYS.SUBSCRIBERS)) {
    storage.setItem(MARKETING_DEMO_KEYS.SUBSCRIBERS, JSON.stringify(buildInitialSubscribers()));
  }
  if (!storage.getItem(MARKETING_DEMO_KEYS.SYNC_RUNS)) {
    storage.setItem(MARKETING_DEMO_KEYS.SYNC_RUNS, JSON.stringify([]));
  }
  if (!storage.getItem(MARKETING_DEMO_KEYS.METRICS)) {
    storage.setItem(MARKETING_DEMO_KEYS.METRICS, JSON.stringify(buildInitialMetrics()));
  }
}

function readJson<T>(key: string, fallback: T): T {
  ensureInitialized();
  const storage = getStorage();
  if (!storage) return fallback;
  const raw = storage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(key, JSON.stringify(value));
}

export function resetMarketingDemoStorage(): void {
  const storage = getStorage();
  if (!storage) return;
  for (const key of Object.values(MARKETING_DEMO_KEYS)) {
    storage.removeItem(key);
  }
  ensureInitialized();
}

export function demoGetCatalogs(): MarketingCatalogs {
  return readJson<MarketingCatalogs>(MARKETING_DEMO_KEYS.CATALOGS, buildInitialCatalogs());
}

export function demoListCampaigns(page = 1, pageSize = 20): CampaignPage {
  const safePage = Math.max(1, Math.trunc(page));
  const safeSize = Math.min(50, Math.max(1, Math.trunc(pageSize)));
  const all = readJson<DemoCampaignRecord[]>(MARKETING_DEMO_KEYS.CAMPAIGNS, buildInitialCampaigns());
  const start = (safePage - 1) * safeSize;
  return {
    items: all.slice(start, start + safeSize),
    total: all.length,
    page: safePage,
    page_size: safeSize,
  };
}

export function demoGetCampaignDetail(publicId: string): CampaignDetail {
  const all = readJson<DemoCampaignRecord[]>(MARKETING_DEMO_KEYS.CAMPAIGNS, buildInitialCampaigns());
  const found = all.find((c) => c.public_id === publicId);
  if (!found) {
    throw new Error('Campaña no encontrada en Modo Demostración.');
  }
  const metrics = getCampaignMetricsSummary({
    sent: found.sent_count,
    delivered: found.delivered_count,
    unique_opens: found.unique_opens_count,
    unique_clicks: found.unique_clicks_count,
    unsubscriptions: found.unsubscriptions_count,
    hard_bounces: found.hard_bounces_count,
    soft_bounces: found.soft_bounces_count,
  });
  return { ...found, metrics };
}

export function demoCreateCampaign(payload: CampaignCreateIn): CampaignCreateOut {
  const catalogs = demoGetCatalogs();
  const tpl = catalogs.templates.find((t) => t.id === payload.template_id && t.is_active);
  if (!tpl) throw new Error('La plantilla seleccionada no está activa.');
  const lst = catalogs.lists.find((l) => l.id === payload.list_id);
  if (!lst || lst.confirmed_subscribers < 1) throw new Error('La lista destinataria no tiene suscriptores confirmados.');
  const sender = catalogs.senders.find((s) => s.id === payload.sender_id && s.is_active);
  if (!sender) throw new Error('El remitente seleccionado no está verificado.');

  if (payload.dispatch_mode === 'schedule') {
    const ts = payload.scheduled_at ? Date.parse(payload.scheduled_at) : Number.NaN;
    if (Number.isNaN(ts) || ts - Date.now() < MIN_SCHEDULE_MARGIN_MS) {
      throw new Error('La fecha programada debe tener al menos 5 minutos de anticipación en hora de Colombia (UTC-5).');
    }
  }

  const all = readJson<DemoCampaignRecord[]>(MARKETING_DEMO_KEYS.CAMPAIGNS, buildInitialCampaigns());
  const nowIso = new Date().toISOString();
  const status =
    payload.dispatch_mode === 'schedule'
      ? 'scheduled'
      : payload.dispatch_mode === 'send_now'
        ? 'sending'
        : 'draft';

  const record: DemoCampaignRecord = {
    public_id: `d1${Date.now().toString(16).padStart(6, '0')}-0000-4000-8000-000000000001`,
    brevo_campaign_id: 8100 + all.length + 1,
    name: payload.name.trim(),
    subject: payload.subject.trim(),
    status,
    template_id: tpl.id,
    list_id: lst.id,
    sender_name: sender.name,
    sender_email: sender.email,
    scheduled_at: payload.dispatch_mode === 'schedule' ? (payload.scheduled_at ?? null) : null,
    recipients_count: lst.confirmed_subscribers,
    sent_count: 0,
    delivered_count: 0,
    unique_opens_count: 0,
    unique_clicks_count: 0,
    unsubscriptions_count: 0,
    hard_bounces_count: 0,
    soft_bounces_count: 0,
    failure_reason: null,
    created_by: 'demo:operator',
    dispatched_at: status === 'sending' ? nowIso : null,
    completed_at: null,
    last_reconciled_at: nowIso,
    created_at: nowIso,
  };

  writeJson(MARKETING_DEMO_KEYS.CAMPAIGNS, [record, ...all]);
  return { campaign: record, partial_created: false, dispatch_error: null };
}

export function demoSendCampaignNow(publicId: string): CampaignSummary {
  const all = readJson<DemoCampaignRecord[]>(MARKETING_DEMO_KEYS.CAMPAIGNS, buildInitialCampaigns());
  const idx = all.findIndex((c) => c.public_id === publicId);
  if (idx < 0) throw new Error('Campaña no encontrada en Modo Demostración.');
  if (all[idx].status !== 'draft') {
    throw new Error('La campaña ya no se encuentra en estado Borrador (HTTP 409).');
  }
  const nowIso = new Date().toISOString();
  all[idx] = {
    ...all[idx],
    status: 'sending',
    dispatched_at: nowIso,
    last_reconciled_at: nowIso,
  };
  writeJson(MARKETING_DEMO_KEYS.CAMPAIGNS, all);
  return all[idx];
}

export function demoStartContactsSync(payload: ContactsSyncIn): SyncRunOut {
  const purpose = payload.purpose ?? 'brand_news';
  const subs = readJson<DemoSubscriberRecord[]>(MARKETING_DEMO_KEYS.SUBSCRIBERS, buildInitialSubscribers());
  const eligible = subs.filter(
    (s) =>
      !s.erased &&
      s.status === 'active' &&
      s.purpose === purpose &&
      (purpose === 'brand_news' || s.collection_slug === payload.collection_slug),
  );
  const nowIso = new Date().toISOString();
  const run: SyncRunOut = {
    sync_run_id: `s1${Date.now().toString(16).padStart(6, '0')}-0000-4000-8000-000000000001`,
    list_id: payload.list_id,
    purpose,
    collection_slug: purpose === 'launch_notification' ? (payload.collection_slug ?? null) : null,
    status: 'completed',
    total_eligible: eligible.length,
    batches_completed: eligible.length > 0 ? 1 : 0,
    batches_total: eligible.length > 0 ? 1 : 0,
    contacts_synced: eligible.length,
    contacts_excluded: Math.max(0, subs.length - eligible.length),
    contacts_failed: 0,
    duration_seconds: 0.42,
    error_summary: null,
    started_at: nowIso,
    finished_at: nowIso,
  };
  const runs = readJson<SyncRunOut[]>(MARKETING_DEMO_KEYS.SYNC_RUNS, []);
  writeJson(MARKETING_DEMO_KEYS.SYNC_RUNS, [run, ...runs].slice(0, 10));
  return run;
}

export function demoGetContactsSyncRun(syncRunId: string): SyncRunOut {
  const runs = readJson<SyncRunOut[]>(MARKETING_DEMO_KEYS.SYNC_RUNS, []);
  const found = runs.find((r) => r.sync_run_id === syncRunId);
  if (!found) throw new Error('Corrida de sincronización demo no encontrada.');
  return found;
}

export function demoGetOperationalMetrics(): MarketingMetrics {
  const base = readJson<MarketingMetrics>(MARKETING_DEMO_KEYS.METRICS, buildInitialMetrics());
  const runs = readJson<SyncRunOut[]>(MARKETING_DEMO_KEYS.SYNC_RUNS, []);
  return {
    ...base,
    recent_sync_runs: runs,
  };
}
