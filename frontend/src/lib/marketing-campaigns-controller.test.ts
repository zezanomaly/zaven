import { describe, expect, it, vi } from 'vitest';
import type {
  CampaignCreateOut,
  CampaignSummary,
  MarketingCatalogs,
} from '../types/marketing';
import {
  MarketingCampaignsController,
  type MarketingApiPort,
} from './marketing-campaigns-controller';

function makeCatalogs(overrides: Partial<MarketingCatalogs> = {}): MarketingCatalogs {
  return {
    integration_status: 'ready',
    degraded_reason: null,
    default_list_id: 5,
    templates: [{ id: 101, name: 'Drop 01', subject: 'Lanzamiento', is_active: true }],
    lists: [
      { id: 5, name: 'Suscriptores ZAVEN', confirmed_subscribers: 120 },
      { id: 6, name: 'Lista Vacía', confirmed_subscribers: 0 },
    ],
    senders: [{ id: 7, name: 'ZAVEN Studio', email: 'hola@zaven.co', is_active: true }],
    collections: [{ slug: 'origen-2026', name: 'Origen 2026' }],
    ...overrides,
  };
}

function makeCampaign(overrides: Partial<CampaignSummary> = {}): CampaignSummary {
  return {
    public_id: '11111111-1111-4111-8111-111111111111',
    brevo_campaign_id: 9001,
    name: 'Campaña Drop 01',
    subject: 'Descubre el Drop 01',
    status: 'draft',
    template_id: 101,
    list_id: 5,
    sender_name: 'ZAVEN Studio',
    sender_email: 'hola@zaven.co',
    scheduled_at: null,
    recipients_count: 120,
    delivered_count: 0,
    unique_opens_count: 0,
    unique_clicks_count: 0,
    unsubscriptions_count: 0,
    failure_reason: null,
    created_by: 'google:mkt@zaven.co',
    dispatched_at: null,
    completed_at: null,
    last_reconciled_at: null,
    created_at: '2026-12-03T13:00:00Z',
    ...overrides,
  };
}

function createPort(overrides: Partial<MarketingApiPort> = {}): MarketingApiPort {
  return {
    getCatalogs: vi.fn().mockResolvedValue(makeCatalogs()),
    createCampaign: vi.fn().mockResolvedValue({
      campaign: makeCampaign(),
      partial_created: false,
      dispatch_error: null,
    } satisfies CampaignCreateOut),
    sendCampaignNow: vi.fn().mockResolvedValue(makeCampaign({ status: 'sending' })),
    ...overrides,
  };
}

describe('MarketingCampaignsController (US1 · T014)', () => {
  it('hidrata selectores dinámicos y preselecciona default_list_id', async () => {
    const port = createPort();
    const ctrl = new MarketingCampaignsController(port);

    await ctrl.loadCatalogs();
    const state = ctrl.getState();
    expect(state.catalogsStatus).toBe('ready');
    expect(state.catalogs?.templates).toHaveLength(1);
    expect(state.form.list_id).toBe(5);
    expect(state.form.template_id).toBe(101);
    expect(state.form.sender_id).toBe(7);
    expect(state.canSubmitCampaign).toBe(true);
  });

  it('muestra guía con enlace a docs/admin/brevo-campaigns.md y deshabilita envío si catálogos están vacíos', async () => {
    const port = createPort({
      getCatalogs: vi.fn().mockResolvedValue(
        makeCatalogs({ templates: [], lists: [], senders: [] }),
      ),
    });
    const ctrl = new MarketingCampaignsController(port);

    await ctrl.loadCatalogs();
    const state = ctrl.getState();
    expect(state.emptyCatalogGuideUrl).toContain('docs/admin/brevo-campaigns.md');
    expect(state.canSubmitCampaign).toBe(false);
  });

  it('expone banner de integración degradada cuando Brevo responde degraded', async () => {
    const port = createPort({
      getCatalogs: vi.fn().mockResolvedValue(
        makeCatalogs({
          integration_status: 'degraded',
          degraded_reason: 'Clave API de Brevo revocada o ausente.',
          templates: [],
          lists: [],
          senders: [],
        }),
      ),
    });
    const ctrl = new MarketingCampaignsController(port);

    await ctrl.loadCatalogs();
    const state = ctrl.getState();
    expect(state.isDegraded).toBe(true);
    expect(state.degradedReason).toContain('revocada');
    expect(state.canSubmitCampaign).toBe(false);
  });

  it('preserva los valores del formulario ante errores de validación sin borrar lo digitado', async () => {
    const port = createPort();
    const ctrl = new MarketingCampaignsController(port);
    await ctrl.loadCatalogs();

    ctrl.updateFormField('name', 'Ab');
    ctrl.updateFormField('subject', 'Asunto correcto');
    const result = await ctrl.submitCampaign('draft');

    expect(result).toBeNull();
    const state = ctrl.getState();
    expect(state.form.name).toBe('Ab');
    expect(state.form.subject).toBe('Asunto correcto');
    expect(state.fieldErrors.name).toBeTruthy();
    expect(port.createCampaign).not.toHaveBeenCalled();
  });

  it('bloquea envíos concurrentes en vuelo y permite guardar borrador y enviar ahora', async () => {
    let resolveCreate!: (val: CampaignCreateOut) => void;
    const pendingCreate = new Promise<CampaignCreateOut>((res) => {
      resolveCreate = res;
    });
    const port = createPort({
      createCampaign: vi.fn().mockReturnValue(pendingCreate),
    });
    const ctrl = new MarketingCampaignsController(port);
    await ctrl.loadCatalogs();

    ctrl.updateFormField('name', 'Campaña Drop 01');
    ctrl.updateFormField('subject', 'Descubre el Drop 01');

    const p1 = ctrl.submitCampaign('draft');
    expect(ctrl.getState().isSubmitting).toBe(true);
    const p2 = ctrl.submitCampaign('draft');
    expect(await p2).toBeNull();

    resolveCreate({
      campaign: makeCampaign(),
      partial_created: false,
      dispatch_error: null,
    });
    const created = await p1;
    expect(created?.campaign.status).toBe('draft');
    expect(ctrl.getState().isSubmitting).toBe(false);

    const sent = await ctrl.sendExistingDraft(created!.campaign.public_id);
    expect(sent?.status).toBe('sending');
    expect(port.sendCampaignNow).toHaveBeenCalledWith(created!.campaign.public_id);
  });

  it('activa CTA de recuperación "Enviar ahora" si "Crear y enviar" sufre fallo parcial', async () => {
    const draft = makeCampaign({ status: 'draft' });
    const port = createPort({
      createCampaign: vi.fn().mockResolvedValue({
        campaign: draft,
        partial_created: true,
        dispatch_error: 'Brevo no respondió al disparo inmediato; la campaña quedó en borrador.',
      } satisfies CampaignCreateOut),
    });
    const ctrl = new MarketingCampaignsController(port);
    await ctrl.loadCatalogs();

    ctrl.updateFormField('name', 'Campaña Fallo Parcial');
    ctrl.updateFormField('subject', 'Asunto recuperación');

    await ctrl.submitCampaign('send_now');
    const state = ctrl.getState();
    expect(state.partialRecoveryCampaign?.public_id).toBe(draft.public_id);
    expect(state.partialRecoveryMessage).toContain('borrador');

    const recovered = await ctrl.retryPartialSend();
    expect(recovered?.status).toBe('sending');
    expect(ctrl.getState().partialRecoveryCampaign).toBeNull();
  });

  it('valida finalidad launch_notification con collection_slug y soporta reanudación de sincronización (US2 · T026)', async () => {
    const startContactsSync = vi.fn().mockResolvedValue({
      sync_run_id: '22222222-2222-4222-8222-222222222222',
      list_id: 5,
      purpose: 'launch_notification',
      collection_slug: 'origen-2026',
      status: 'partial_failure',
      total_eligible: 1200,
      batches_completed: 1,
      batches_total: 2,
      contacts_synced: 1000,
      contacts_excluded: 50,
      contacts_failed: 200,
      duration_seconds: 1.5,
      error_summary: 'Fallo en lote 2',
      started_at: '2026-12-03T13:00:00Z',
      finished_at: '2026-12-03T13:00:02Z',
    });
    const getContactsSyncRun = vi.fn().mockResolvedValue({
      sync_run_id: '22222222-2222-4222-8222-222222222222',
      list_id: 5,
      purpose: 'launch_notification',
      collection_slug: 'origen-2026',
      status: 'completed',
      total_eligible: 1200,
      batches_completed: 2,
      batches_total: 2,
      contacts_synced: 1200,
      contacts_excluded: 50,
      contacts_failed: 0,
      duration_seconds: 2.1,
      error_summary: null,
      started_at: '2026-12-03T13:00:00Z',
      finished_at: '2026-12-03T13:00:03Z',
    });

    const port = createPort({ startContactsSync, getContactsSyncRun });
    const ctrl = new MarketingCampaignsController(port);
    await ctrl.loadCatalogs();

    // launch_notification sin collection_slug debe rechazarse en cliente sin llamar API
    const rejected = await ctrl.startSync({ list_id: 5, purpose: 'launch_notification', collection_slug: null });
    expect(rejected).toBeNull();
    expect(ctrl.getState().syncError).toContain('colección');
    expect(startContactsSync).not.toHaveBeenCalled();

    // Con collection_slug inicia y luego actualiza estado
    const started = await ctrl.startSync({
      list_id: 5,
      purpose: 'launch_notification',
      collection_slug: 'origen-2026',
    });
    expect(started?.status).toBe('partial_failure');
    const polled = await ctrl.refreshSyncRun(started!.sync_run_id);
    expect(polled?.status).toBe('completed');
    expect(polled?.contacts_synced).toBe(1200);
  });

  it('valida programación en America/Bogota (UTC-5) >= 5 minutos preservando el formulario y enviando offset -05:00 (US3 · T028)', async () => {
    const scheduledCamp = makeCampaign({
      status: 'scheduled',
      scheduled_at: '2026-12-04T15:00:00-05:00',
    });
    const createCampaign = vi.fn().mockResolvedValue({
      campaign: scheduledCamp,
      partial_created: false,
      dispatch_error: null,
    } satisfies CampaignCreateOut);
    const port = createPort({ createCampaign });
    const ctrl = new MarketingCampaignsController(port);
    await ctrl.loadCatalogs();

    ctrl.updateFormField('name', 'Lanzamiento Diferido');
    ctrl.updateFormField('subject', 'Programado hora Colombia');
    // Fecha en pasado -> rechazada preservando datos
    ctrl.updateFormField('scheduled_at_bogota', '2025-01-01T08:00');
    const rejected = await ctrl.submitCampaign('schedule');
    expect(rejected).toBeNull();
    expect(ctrl.getState().form.name).toBe('Lanzamiento Diferido');
    expect(ctrl.getState().fieldErrors.scheduled_at_bogota).toContain('5 minutos');
    expect(createCampaign).not.toHaveBeenCalled();

    // Fecha futura > 5 min en formato local Bogota -> serializa con -05:00
    const future = new Date(Date.now() + 30 * 60 * 1000);
    const bogotaParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(future);
    const getPart = (t: string) => bogotaParts.find((p) => p.type === t)?.value ?? '00';
    const localInput = `${getPart('year')}-${getPart('month')}-${getPart('day')}T${getPart('hour')}:${getPart('minute')}`;

    ctrl.updateFormField('scheduled_at_bogota', localInput);
    const created = await ctrl.submitCampaign('schedule');
    expect(created?.campaign.status).toBe('scheduled');
    expect(createCampaign).toHaveBeenCalledTimes(1);
    const sentPayload = createCampaign.mock.calls[0][0];
    expect(sentPayload.dispatch_mode).toBe('schedule');
    expect(sentPayload.scheduled_at).toMatch(/-05:00$/);
  });
});
