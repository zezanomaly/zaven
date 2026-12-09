/**
 * Controlador de estado y validaciones de UI para el módulo de Campañas de Email Marketing (Brevo).
 * Desacoplado del DOM para verificación determinista con Vitest y enlazable a campaigns.astro.
 */
import type {
  CampaignCreateIn,
  CampaignCreateOut,
  CampaignSummary,
  ContactsSyncIn,
  DispatchMode,
  MarketingCatalogs,
  SyncPurpose,
  SyncRunOut,
} from '../types/marketing';
import { MarketingApiError } from './marketing-api';

export const BREVO_CAMPAIGNS_GUIDE_URL = '/docs/admin/brevo-campaigns.md';

export interface MarketingApiPort {
  getCatalogs: () => Promise<MarketingCatalogs>;
  createCampaign: (payload: CampaignCreateIn) => Promise<CampaignCreateOut>;
  sendCampaignNow: (publicId: string) => Promise<CampaignSummary>;
  startContactsSync?: (payload: ContactsSyncIn) => Promise<SyncRunOut>;
  getContactsSyncRun?: (syncRunId: string) => Promise<SyncRunOut>;
}

export interface CampaignFormState {
  name: string;
  subject: string;
  template_id: number | null;
  list_id: number | null;
  sender_id: number | null;
  dispatch_mode: DispatchMode;
  scheduled_at_bogota: string;
}

export interface MarketingCampaignsState {
  catalogsStatus: 'idle' | 'loading' | 'ready' | 'error';
  catalogs: MarketingCatalogs | null;
  catalogsError: string | null;
  isDegraded: boolean;
  degradedReason: string | null;
  emptyCatalogGuideUrl: string | null;
  emptyCatalogMessage: string | null;
  canSubmitCampaign: boolean;
  form: CampaignFormState;
  fieldErrors: Partial<Record<keyof CampaignFormState, string>>;
  formError: string | null;
  isSubmitting: boolean;
  inFlightSendIds: string[];
  partialRecoveryCampaign: CampaignSummary | null;
  partialRecoveryMessage: string | null;
  campaigns: CampaignSummary[];
  announcement: string;
  syncRun: SyncRunOut | null;
  syncError: string | null;
  isSyncing: boolean;
}

const CTRL_RE = /[\x00-\x1f\x7f]/;
const BOGOTA_LOCAL_DT_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
export const MIN_SCHEDULE_MARGIN_MS = 5 * 60 * 1000;

/**
 * Convierte un valor YYYY-MM-DDTHH:mm ingresado en hora oficial de Colombia (America/Bogota, UTC-5)
 * a ISO-8601 con offset explícito `-05:00` y epochMs (MWG: coordinate-global-events).
 * Utiliza Temporal.ZonedDateTime cuando está disponible en runtime y fallback explícito -05:00.
 */
export function parseBogotaScheduleInput(
  localValue: string,
): { iso: string; epochMs: number } | null {
  const trimmed = localValue.trim();
  const match = BOGOTA_LOCAL_DT_RE.exec(trimmed);
  if (!match) return null;
  const [, year, month, day, hour, minute, sec = '00'] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:${sec}-05:00`;

  const maybeTemporal = (globalThis as unknown as {
    Temporal?: {
      ZonedDateTime?: {
        from?: (value: string) => { epochMilliseconds: number };
      };
    };
  }).Temporal;

  if (maybeTemporal?.ZonedDateTime?.from) {
    try {
      const zdt = maybeTemporal.ZonedDateTime.from(`${iso}[America/Bogota]`);
      return { iso, epochMs: zdt.epochMilliseconds };
    } catch {
      return null;
    }
  }

  const parsedMs = Date.parse(iso);
  if (Number.isNaN(parsedMs)) return null;
  return { iso, epochMs: parsedMs };
}

export function formatBogotaTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)} (UTC-5)`;
}

function makeIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
  return `zvn_cmp_${rand}`.slice(0, 64);
}

export class MarketingCampaignsController {
  private port: MarketingApiPort;
  private listeners = new Set<(state: MarketingCampaignsState) => void>();
  private state: MarketingCampaignsState = {
    catalogsStatus: 'idle',
    catalogs: null,
    catalogsError: null,
    isDegraded: false,
    degradedReason: null,
    emptyCatalogGuideUrl: null,
    emptyCatalogMessage: null,
    canSubmitCampaign: false,
    form: {
      name: '',
      subject: '',
      template_id: null,
      list_id: null,
      sender_id: null,
      dispatch_mode: 'draft',
      scheduled_at_bogota: '',
    },
    fieldErrors: {},
    formError: null,
    isSubmitting: false,
    inFlightSendIds: [],
    partialRecoveryCampaign: null,
    partialRecoveryMessage: null,
    campaigns: [],
    announcement: '',
    syncRun: null,
    syncError: null,
    isSyncing: false,
  };

  constructor(port: MarketingApiPort) {
    this.port = port;
  }

  subscribe(listener: (state: MarketingCampaignsState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): MarketingCampaignsState {
    return {
      ...this.state,
      form: { ...this.state.form },
      fieldErrors: { ...this.state.fieldErrors },
      inFlightSendIds: [...this.state.inFlightSendIds],
      campaigns: [...this.state.campaigns],
    };
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private recomputeAvailability(): void {
    const cat = this.state.catalogs;
    if (!cat) {
      this.state.isDegraded = false;
      this.state.degradedReason = null;
      this.state.emptyCatalogGuideUrl = null;
      this.state.emptyCatalogMessage = null;
      this.state.canSubmitCampaign = false;
      return;
    }

    if (cat.integration_status === 'degraded') {
      this.state.isDegraded = true;
      this.state.degradedReason =
        cat.degraded_reason || 'Integración con Brevo degradada temporalmente.';
      this.state.emptyCatalogGuideUrl = BREVO_CAMPAIGNS_GUIDE_URL;
      this.state.emptyCatalogMessage = null;
      this.state.canSubmitCampaign = false;
      return;
    }

    this.state.isDegraded = false;
    this.state.degradedReason = null;

    const missing: string[] = [];
    if (cat.templates.length === 0) missing.push('plantillas activas');
    if (cat.lists.length === 0) missing.push('listas de destinatarios');
    if (cat.senders.length === 0) missing.push('remitentes verificados');

    if (missing.length > 0) {
      this.state.emptyCatalogGuideUrl = BREVO_CAMPAIGNS_GUIDE_URL;
      this.state.emptyCatalogMessage = `Faltan recursos activos en Brevo (${missing.join(', ')}). Consulta la guía operativa antes de crear una campaña.`;
      this.state.canSubmitCampaign = false;
      return;
    }

    this.state.emptyCatalogGuideUrl = null;
    this.state.emptyCatalogMessage = null;
    this.state.canSubmitCampaign = true;
  }

  async loadCatalogs(): Promise<MarketingCatalogs | null> {
    this.state.catalogsStatus = 'loading';
    this.state.catalogsError = null;
    this.emit();

    try {
      const catalogs = await this.port.getCatalogs();
      this.state.catalogs = catalogs;
      this.state.catalogsStatus = 'ready';

      const defaultList =
        catalogs.default_list_id &&
        catalogs.lists.some((l) => l.id === catalogs.default_list_id)
          ? catalogs.default_list_id
          : (catalogs.lists[0]?.id ?? null);

      this.state.form.list_id = this.state.form.list_id ?? defaultList;
      this.state.form.template_id =
        this.state.form.template_id ?? catalogs.templates[0]?.id ?? null;
      this.state.form.sender_id =
        this.state.form.sender_id ?? catalogs.senders[0]?.id ?? null;

      this.recomputeAvailability();
      this.emit();
      return catalogs;
    } catch (err) {
      this.state.catalogsStatus = 'error';
      this.state.catalogsError =
        err instanceof Error ? err.message : 'No fue posible cargar catálogos de Brevo.';
      this.recomputeAvailability();
      this.emit();
      return null;
    }
  }

  updateFormField<K extends keyof CampaignFormState>(field: K, value: CampaignFormState[K]): void {
    this.state.form[field] = value;
    if (this.state.fieldErrors[field]) {
      delete this.state.fieldErrors[field];
    }
    this.state.formError = null;
    this.emit();
  }

  validateForm(mode: DispatchMode): boolean {
    const errors: Partial<Record<keyof CampaignFormState, string>> = {};
    const name = this.state.form.name.trim();
    const subject = this.state.form.subject.trim();

    if (name.length < 3 || name.length > 120 || CTRL_RE.test(name)) {
      errors.name = 'El nombre interno debe tener entre 3 y 120 caracteres válidos.';
    }
    if (
      subject.length < 3 ||
      subject.length > 150 ||
      subject.includes('\r') ||
      subject.includes('\n') ||
      CTRL_RE.test(subject)
    ) {
      errors.subject = 'El asunto debe tener entre 3 y 150 caracteres sin saltos de línea.';
    }
    if (!this.state.form.template_id) {
      errors.template_id = 'Selecciona una plantilla activa de Brevo.';
    }
    if (!this.state.form.list_id) {
      errors.list_id = 'Selecciona una lista de destinatarios.';
    } else if (this.state.catalogs) {
      const selectedList = this.state.catalogs.lists.find((l) => l.id === this.state.form.list_id);
      if (selectedList && selectedList.confirmed_subscribers < 1) {
        errors.list_id = 'La lista seleccionada no tiene suscriptores confirmados.';
      }
    }
    if (!this.state.form.sender_id) {
      errors.sender_id = 'Selecciona un remitente verificado.';
    }
    if (mode === 'schedule') {
      const parsed = parseBogotaScheduleInput(this.state.form.scheduled_at_bogota);
      if (!parsed) {
        errors.scheduled_at_bogota =
          'Indica una fecha y hora válida en horario oficial de Colombia (UTC-5).';
      } else if (parsed.epochMs - Date.now() < MIN_SCHEDULE_MARGIN_MS) {
        errors.scheduled_at_bogota =
          'La fecha programada debe tener al menos 5 minutos de anticipación en hora de Colombia (UTC-5).';
      }
    }

    this.state.fieldErrors = errors;
    this.emit();
    return Object.keys(errors).length === 0;
  }

  async submitCampaign(mode: DispatchMode): Promise<CampaignCreateOut | null> {
    if (this.state.isSubmitting || !this.state.canSubmitCampaign) {
      return null;
    }
    this.state.form.dispatch_mode = mode;
    if (!this.validateForm(mode)) {
      return null;
    }

    this.state.isSubmitting = true;
    this.state.formError = null;
    this.state.partialRecoveryCampaign = null;
    this.state.partialRecoveryMessage = null;
    this.emit();

    try {
      const scheduledIso =
        mode === 'schedule'
          ? (parseBogotaScheduleInput(this.state.form.scheduled_at_bogota)?.iso ?? null)
          : null;

      const payload: CampaignCreateIn = {
        name: this.state.form.name.trim(),
        subject: this.state.form.subject.trim(),
        template_id: Number(this.state.form.template_id),
        list_id: Number(this.state.form.list_id),
        sender_id: Number(this.state.form.sender_id),
        dispatch_mode: mode,
        scheduled_at: scheduledIso,
        idempotency_key: makeIdempotencyKey(),
      };

      const res = await this.port.createCampaign(payload);
      this.upsertCampaign(res.campaign);

      if (res.partial_created) {
        this.state.partialRecoveryCampaign = res.campaign;
        this.state.partialRecoveryMessage =
          res.dispatch_error ||
          'La campaña quedó guardada en borrador; puede enviarla ahora desde el botón de recuperación.';
        this.state.announcement = this.state.partialRecoveryMessage;
      } else {
        this.state.form.name = '';
        this.state.form.subject = '';
        this.state.announcement =
          mode === 'draft'
            ? `Borrador "${res.campaign.name}" guardado correctamente.`
            : `Campaña "${res.campaign.name}" procesada correctamente.`;
      }
      return res;
    } catch (err) {
      this.state.formError =
        err instanceof MarketingApiError || err instanceof Error
          ? err.message
          : 'No fue posible crear la campaña.';
      return null;
    } finally {
      this.state.isSubmitting = false;
      this.emit();
    }
  }

  async sendExistingDraft(publicId: string): Promise<CampaignSummary | null> {
    if (this.state.inFlightSendIds.includes(publicId)) {
      return null;
    }
    this.state.inFlightSendIds = [...this.state.inFlightSendIds, publicId];
    this.state.formError = null;
    this.emit();

    try {
      const updated = await this.port.sendCampaignNow(publicId);
      this.upsertCampaign(updated);
      if (this.state.partialRecoveryCampaign?.public_id === publicId) {
        this.state.partialRecoveryCampaign = null;
        this.state.partialRecoveryMessage = null;
      }
      this.state.announcement = `Envío inmediato iniciado para "${updated.name}".`;
      return updated;
    } catch (err) {
      this.state.formError =
        err instanceof MarketingApiError || err instanceof Error
          ? err.message
          : 'No fue posible disparar el envío inmediato.';
      return null;
    } finally {
      this.state.inFlightSendIds = this.state.inFlightSendIds.filter((id) => id !== publicId);
      this.emit();
    }
  }

  async retryPartialSend(): Promise<CampaignSummary | null> {
    const target = this.state.partialRecoveryCampaign;
    if (!target) {
      return null;
    }
    return this.sendExistingDraft(target.public_id);
  }

  async startSync(input: {
    list_id: number | null;
    purpose: SyncPurpose;
    collection_slug?: string | null;
    resume_from_run_id?: string | null;
  }): Promise<SyncRunOut | null> {
    if (!this.port.startContactsSync || this.state.isSyncing) {
      return null;
    }
    if (!input.list_id) {
      this.state.syncError = 'Selecciona una lista destino en Brevo.';
      this.emit();
      return null;
    }
    if (input.purpose === 'launch_notification' && !input.collection_slug) {
      this.state.syncError = 'Selecciona una colección publicada para la finalidad de lanzamiento.';
      this.emit();
      return null;
    }

    this.state.isSyncing = true;
    this.state.syncError = null;
    this.emit();

    try {
      const payload: ContactsSyncIn = {
        list_id: input.list_id,
        purpose: input.purpose,
        collection_slug: input.purpose === 'launch_notification' ? (input.collection_slug ?? null) : null,
        resume_from_run_id: input.resume_from_run_id ?? null,
      };
      const run = await this.port.startContactsSync(payload);
      this.state.syncRun = run;
      this.state.announcement = `Sincronización iniciada (${run.total_eligible} elegibles).`;
      return run;
    } catch (err) {
      this.state.syncError =
        err instanceof MarketingApiError || err instanceof Error
          ? err.message
          : 'No fue posible iniciar la sincronización de contactos.';
      return null;
    } finally {
      this.state.isSyncing = false;
      this.emit();
    }
  }

  async refreshSyncRun(syncRunId: string): Promise<SyncRunOut | null> {
    if (!this.port.getContactsSyncRun) return null;
    try {
      const run = await this.port.getContactsSyncRun(syncRunId);
      this.state.syncRun = run;
      if (run.status === 'completed') {
        this.state.announcement = `Sincronización completada: ${run.contacts_synced} contactos sincronizados.`;
      } else if (run.status === 'partial_failure') {
        this.state.announcement = `Sincronización con fallo parcial: ${run.contacts_synced} sincronizados, ${run.contacts_failed} pendientes.`;
      }
      this.emit();
      return run;
    } catch (err) {
      this.state.syncError =
        err instanceof Error ? err.message : 'Error al consultar progreso de sincronización.';
      this.emit();
      return null;
    }
  }

  private upsertCampaign(campaign: CampaignSummary): void {
    const idx = this.state.campaigns.findIndex((c) => c.public_id === campaign.public_id);
    if (idx >= 0) {
      this.state.campaigns[idx] = campaign;
    } else {
      this.state.campaigns = [campaign, ...this.state.campaigns];
    }
  }
}
