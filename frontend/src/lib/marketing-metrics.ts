/**
 * Utilidades puras de formateo de métricas, tasas seguras (0,00% ante divisor 0),
 * semáforos KPI y metadatos de los 6 estados canónicos de campañas (US4 · T034).
 */
import type {
  CampaignBenchmarks,
  CampaignMetricsDetail,
  CampaignStatus,
} from '../types/marketing';

export interface CampaignStatusMeta {
  label: string;
  badgeClass: string;
}

export const CAMPAIGN_STATUS_META: Record<CampaignStatus, CampaignStatusMeta> = {
  draft: { label: 'Borrador', badgeClass: 'campaign-badge--draft' },
  scheduled: { label: 'Programada', badgeClass: 'campaign-badge--scheduled' },
  sending: { label: 'Enviando', badgeClass: 'campaign-badge--sending' },
  sent: { label: 'Enviado', badgeClass: 'campaign-badge--sent' },
  failed: { label: 'Fallida', badgeClass: 'campaign-badge--failed' },
  cancelled: { label: 'Cancelada', badgeClass: 'campaign-badge--cancelled' },
};

export interface RawCampaignCounts {
  sent: number;
  delivered: number;
  unique_opens: number;
  unique_clicks: number;
  unsubscriptions: number;
  hard_bounces: number;
  soft_bounces: number;
}

export function computeSafeRatePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0 || numerator <= 0) {
    return 0;
  }
  const scaled = Math.round((numerator * 10000) / denominator) / 100;
  return Number.isFinite(scaled) ? scaled : 0;
}

export function formatPercentageEsCo(ratePct: number): string {
  const safe = Number.isFinite(ratePct) && ratePct >= 0 ? ratePct : 0;
  const fixed = safe.toFixed(2).replace('.', ',');
  return `${fixed}%`;
}

export function evaluateKpiBenchmarks(metrics: {
  delivery_rate_pct: number;
  open_rate_pct: number;
  click_rate_pct: number;
  unsubscribe_rate_pct: number;
}): CampaignBenchmarks {
  return {
    delivery_meets_target: metrics.delivery_rate_pct >= 98.0,
    open_meets_target: metrics.open_rate_pct >= 25.0,
    click_meets_target: metrics.click_rate_pct >= 3.0,
    unsubscribe_within_target: metrics.unsubscribe_rate_pct < 0.5,
  };
}

export function getCampaignMetricsSummary(counts: RawCampaignCounts): CampaignMetricsDetail {
  const sent = Math.max(0, Math.trunc(counts.sent));
  const delivered = Math.max(0, Math.trunc(counts.delivered));
  const unique_opens = Math.max(0, Math.trunc(counts.unique_opens));
  const unique_clicks = Math.max(0, Math.trunc(counts.unique_clicks));
  const unsubscriptions = Math.max(0, Math.trunc(counts.unsubscriptions));
  const hard_bounces = Math.max(0, Math.trunc(counts.hard_bounces));
  const soft_bounces = Math.max(0, Math.trunc(counts.soft_bounces));

  const delivery_rate_pct = computeSafeRatePct(delivered, sent);
  const open_rate_pct = computeSafeRatePct(unique_opens, delivered);
  const click_rate_pct = computeSafeRatePct(unique_clicks, delivered);
  const unsubscribe_rate_pct = computeSafeRatePct(unsubscriptions, delivered);

  return {
    sent,
    delivered,
    delivery_rate_pct,
    unique_opens,
    open_rate_pct,
    unique_clicks,
    click_rate_pct,
    unsubscriptions,
    unsubscribe_rate_pct,
    total_bounces: hard_bounces + soft_bounces,
    hard_bounces,
    soft_bounces,
    benchmarks: evaluateKpiBenchmarks({
      delivery_rate_pct,
      open_rate_pct,
      click_rate_pct,
      unsubscribe_rate_pct,
    }),
  };
}
