export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'cancelled';

export type DispatchMode = 'draft' | 'send_now' | 'schedule';

export type SyncPurpose = 'brand_news' | 'launch_notification';

export type SyncRunStatus = 'running' | 'completed' | 'partial_failure' | 'failed';

export type IntegrationStatus = 'ready' | 'degraded';

export interface BrevoTemplateOut {
  readonly id: number;
  readonly name: string;
  readonly subject: string;
  readonly is_active: boolean;
}

export interface BrevoListOut {
  readonly id: number;
  readonly name: string;
  readonly confirmed_subscribers: number;
}

export interface BrevoSenderOut {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly is_active: boolean;
}

export interface CollectionOptionOut {
  readonly slug: string;
  readonly name: string;
}

export interface MarketingCatalogsOut {
  readonly integration_status: IntegrationStatus;
  readonly degraded_reason?: string | null;
  readonly default_list_id: number | null;
  readonly templates: readonly BrevoTemplateOut[];
  readonly lists: readonly BrevoListOut[];
  readonly senders: readonly BrevoSenderOut[];
  readonly collections: readonly CollectionOptionOut[];
}

export interface CampaignCreateIn {
  readonly name: string;
  readonly subject: string;
  readonly template_id: number;
  readonly list_id: number;
  readonly sender_id: number;
  readonly dispatch_mode: DispatchMode;
  readonly scheduled_at?: string | null;
  readonly idempotency_key?: string | null;
}

export interface CampaignSummaryOut {
  readonly public_id: string;
  readonly brevo_campaign_id: number;
  readonly name: string;
  readonly subject: string;
  readonly status: CampaignStatus;
  readonly template_id: number;
  readonly list_id: number;
  readonly sender_name: string;
  readonly sender_email: string;
  readonly scheduled_at: string | null;
  readonly recipients_count: number;
  readonly delivered_count: number;
  readonly unique_opens_count: number;
  readonly unique_clicks_count: number;
  readonly unsubscriptions_count: number;
  readonly failure_reason: string | null;
  readonly created_by: string;
  readonly dispatched_at: string | null;
  readonly completed_at: string | null;
  readonly last_reconciled_at: string | null;
  readonly created_at: string;
}

export interface CampaignCreateOut {
  readonly campaign: CampaignSummaryOut;
  readonly partial_created: boolean;
  readonly dispatch_error: string | null;
}

export interface CampaignBenchmarksOut {
  readonly delivery_meets_target: boolean;
  readonly open_meets_target: boolean;
  readonly click_meets_target: boolean;
  readonly unsubscribe_within_target: boolean;
}

export interface CampaignMetricsDetailOut {
  readonly sent: number;
  readonly delivered: number;
  readonly delivery_rate_pct: number;
  readonly unique_opens: number;
  readonly open_rate_pct: number;
  readonly unique_clicks: number;
  readonly click_rate_pct: number;
  readonly unsubscriptions: number;
  readonly unsubscribe_rate_pct: number;
  readonly total_bounces: number;
  readonly hard_bounces: number;
  readonly soft_bounces: number;
  readonly benchmarks: CampaignBenchmarksOut;
}

export interface CampaignDetailOut extends CampaignSummaryOut {
  readonly metrics: CampaignMetricsDetailOut;
}

export interface CampaignPageOut {
  readonly items: readonly CampaignSummaryOut[];
  readonly total: number;
  readonly page: number;
  readonly page_size: number;
}

export interface ContactsSyncIn {
  readonly list_id: number;
  readonly purpose?: SyncPurpose;
  readonly collection_slug?: string | null;
  readonly resume_from_run_id?: string | null;
}

export interface SyncRunOut {
  readonly sync_run_id: string;
  readonly list_id: number;
  readonly purpose: SyncPurpose;
  readonly collection_slug: string | null;
  readonly status: SyncRunStatus;
  readonly total_eligible: number;
  readonly batches_completed: number;
  readonly batches_total: number;
  readonly contacts_synced: number;
  readonly contacts_excluded: number;
  readonly contacts_failed: number;
  readonly duration_seconds: number | null;
  readonly error_summary: string | null;
  readonly started_at: string;
  readonly finished_at: string | null;
}

export interface MarketingMetricsOut {
  readonly campaign_operations: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly webhook_events: Readonly<Record<string, number>>;
  readonly recent_sync_runs: readonly SyncRunOut[];
}


export type MarketingCatalogs = MarketingCatalogsOut;
export type CampaignSummary = CampaignSummaryOut;
export type CampaignBenchmarks = CampaignBenchmarksOut;
export type CampaignMetricsDetail = CampaignMetricsDetailOut;
export type CampaignDetail = CampaignDetailOut;
export type CampaignPage = CampaignPageOut;
export type MarketingMetrics = MarketingMetricsOut;
