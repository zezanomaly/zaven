/**
 * Cliente HTTP tipado para el módulo administrativo de Email Marketing (Brevo).
 * Usa cookies HttpOnly (`credentials: 'include'`) y prohíbe caché (`cache: 'no-store'`).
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
import {
  demoCreateCampaign,
  demoGetCampaignDetail,
  demoGetCatalogs,
  demoGetContactsSyncRun,
  demoGetOperationalMetrics,
  demoListCampaigns,
  demoSendCampaignNow,
  demoStartContactsSync,
} from './marketing-demo';
import { SessionManager } from './session';

function resolveApiOrigin(): string {
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:8000';
  }
  return '';
}

export class MarketingApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message);
    this.name = 'MarketingApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function marketingRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const baseUrl = resolveApiOrigin();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (resp.status === 204) {
    return undefined as unknown as T;
  }

  const payload = await resp.json().catch(() => null);
  if (!resp.ok) {
    const errObj = payload?.error;
    const code =
      typeof errObj === 'object' && errObj?.code
        ? String(errObj.code)
        : typeof errObj === 'string'
          ? errObj
          : payload?.code
            ? String(payload.code)
            : `http_${resp.status}`;
    const message =
      typeof errObj === 'object' && errObj?.message
        ? String(errObj.message)
        : payload?.message
          ? String(payload.message)
          : `Error en solicitud de marketing (${resp.status}).`;
    const details = typeof errObj === 'object' ? errObj?.details ?? null : null;
    throw new MarketingApiError(resp.status, code, message, details);
  }

  return payload as T;
}

export async function getCatalogs(): Promise<MarketingCatalogs> {
  if (SessionManager.isDemoActive()) return demoGetCatalogs();
  return marketingRequest<MarketingCatalogs>('/admin/v1/marketing/catalogs', {
    method: 'GET',
  });
}

export async function listCampaigns(page = 1, pageSize = 20): Promise<CampaignPage> {
  if (SessionManager.isDemoActive()) return demoListCampaigns(page, pageSize);
  const qs = new URLSearchParams({
    page: String(Math.max(1, page)),
    page_size: String(Math.min(50, Math.max(1, pageSize))),
  });
  return marketingRequest<CampaignPage>(`/admin/v1/marketing/campaigns?${qs.toString()}`, {
    method: 'GET',
  });
}

export async function getCampaignDetail(publicId: string): Promise<CampaignDetail> {
  if (SessionManager.isDemoActive()) return demoGetCampaignDetail(publicId);
  return marketingRequest<CampaignDetail>(
    `/admin/v1/marketing/campaigns/${encodeURIComponent(publicId)}`,
    {
      method: 'GET',
    },
  );
}

export async function createCampaign(payload: CampaignCreateIn): Promise<CampaignCreateOut> {
  if (SessionManager.isDemoActive()) return demoCreateCampaign(payload);
  return marketingRequest<CampaignCreateOut>('/admin/v1/marketing/campaigns', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendCampaignNow(publicId: string): Promise<CampaignSummary> {
  if (SessionManager.isDemoActive()) return demoSendCampaignNow(publicId);
  return marketingRequest<CampaignSummary>(
    `/admin/v1/marketing/campaigns/${encodeURIComponent(publicId)}/send`,
    {
      method: 'POST',
    },
  );
}

export async function startContactsSync(payload: ContactsSyncIn): Promise<SyncRunOut> {
  if (SessionManager.isDemoActive()) return demoStartContactsSync(payload);
  return marketingRequest<SyncRunOut>('/admin/v1/marketing/contacts/sync', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getContactsSyncRun(syncRunId: string): Promise<SyncRunOut> {
  if (SessionManager.isDemoActive()) return demoGetContactsSyncRun(syncRunId);
  return marketingRequest<SyncRunOut>(
    `/admin/v1/marketing/contacts/sync/${encodeURIComponent(syncRunId)}`,
    {
      method: 'GET',
    },
  );
}

export async function getOperationalMetrics(): Promise<MarketingMetrics> {
  if (SessionManager.isDemoActive()) return demoGetOperationalMetrics();
  return marketingRequest<MarketingMetrics>('/admin/v1/marketing/metrics', {
    method: 'GET',
  });
}
