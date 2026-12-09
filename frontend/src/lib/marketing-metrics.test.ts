import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_STATUS_META,
  computeSafeRatePct,
  evaluateKpiBenchmarks,
  formatPercentageEsCo,
  getCampaignMetricsSummary,
} from './marketing-metrics';

const NUM_RUNS = process.env.CI ? 10000 : 2000;

describe('marketing-metrics (US4 · T032)', () => {
  it('formatea 0,00% cuando el denominador es 0 sin NaN ni Infinity', () => {
    expect(computeSafeRatePct(0, 0)).toBe(0);
    expect(computeSafeRatePct(50, 0)).toBe(0);
    expect(formatPercentageEsCo(0)).toBe('0,00%');
    expect(formatPercentageEsCo(98.5)).toBe('98,50%');
    expect(formatPercentageEsCo(25.335)).toBe('25,34%');
  });

  it('invariantes fast-check sobre tasas a 2 decimales, rebotes y semáforos KPI', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        fc.integer({ min: 0, max: 10_000 }),
        (sent, delivered, opens, clicks, unsubs, hardB, softB) => {
          const summary = getCampaignMetricsSummary({
            sent,
            delivered,
            unique_opens: opens,
            unique_clicks: clicks,
            unsubscriptions: unsubs,
            hard_bounces: hardB,
            soft_bounces: softB,
          });

          expect(Number.isFinite(summary.delivery_rate_pct)).toBe(true);
          expect(Number.isFinite(summary.open_rate_pct)).toBe(true);
          expect(Number.isFinite(summary.click_rate_pct)).toBe(true);
          expect(Number.isFinite(summary.unsubscribe_rate_pct)).toBe(true);
          expect(summary.total_bounces).toBe(hardB + softB);

          if (delivered === 0) {
            expect(summary.open_rate_pct).toBe(0);
            expect(summary.click_rate_pct).toBe(0);
            expect(summary.unsubscribe_rate_pct).toBe(0);
          }

          const bench = evaluateKpiBenchmarks(summary);
          expect(bench.delivery_meets_target).toBe(summary.delivery_rate_pct >= 98);
          expect(bench.open_meets_target).toBe(summary.open_rate_pct >= 25);
          expect(bench.click_meets_target).toBe(summary.click_rate_pct >= 3);
          expect(bench.unsubscribe_within_target).toBe(summary.unsubscribe_rate_pct < 0.5);
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });

  it('expone metadatos en español para los 6 estados canónicos y clases campaign-badge--* (T046)', () => {
    const keys = Object.keys(CAMPAIGN_STATUS_META).sort();
    expect(keys).toEqual(['cancelled', 'draft', 'failed', 'scheduled', 'sending', 'sent']);
    expect(CAMPAIGN_STATUS_META.draft.label).toBe('Borrador');
    expect(CAMPAIGN_STATUS_META.scheduled.label).toBe('Programada');
    expect(CAMPAIGN_STATUS_META.sending.label).toBe('Enviando');
    expect(CAMPAIGN_STATUS_META.sent.label).toBe('Enviado');
    expect(CAMPAIGN_STATUS_META.failed.label).toBe('Fallida');
    expect(CAMPAIGN_STATUS_META.cancelled.label).toBe('Cancelada');
    for (const [status, meta] of Object.entries(CAMPAIGN_STATUS_META)) {
      expect(meta.badgeClass).toBe(`campaign-badge--${status}`);
    }
  });

  it('alinea campañas.astro con las 8 columnas responsivas, campaign-badge y semáforos KPI de marketing.css (T046)', () => {
    const pagePath = resolve(__dirname, '../pages/admin/marketing/campaigns.astro');
    const astro = readFileSync(pagePath, 'utf-8');
    expect(astro).toContain('marketing-table-wrapper');
    expect(astro).toContain('marketing-kpi-status--ok');
    expect(astro).toContain('marketing-kpi-status--warn');
    expect(astro).toContain('campaign-badge');
    for (const col of ['Campaña', 'Fecha', 'Estado', 'Entregas', 'Aperturas', 'Clics', 'Bajas', 'Acciones']) {
      expect(astro).toContain(`<th scope="col">${col}</th>`);
    }
  });

  it('cumple reglas de diseño accesibles en marketing.css (44x44px, focus-visible, prefers-reduced-motion, sin gradientes)', () => {
    const cssPath = resolve(__dirname, '../styles/components/marketing.css');
    const css = readFileSync(cssPath, 'utf-8');
    expect(css).toMatch(/min-height:\s*(?:var\([^,]+,\s*)?44px/);
    expect(css).toMatch(/min-width:\s*(?:var\([^,]+,\s*)?44px/);
    expect(css).toContain(':focus-visible');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('overscroll-behavior: contain');
    expect(css).not.toMatch(/linear-gradient|radial-gradient|conic-gradient/i);
  });

  it('refresca la tabla paginada y el resumen operativo tras crear/programar/enviar y sincronizar (T051)', () => {
    const pagePath = resolve(__dirname, '../pages/admin/marketing/campaigns.astro');
    const astro = readFileSync(pagePath, 'utf-8');
    expect(astro).toContain('async function refreshAfterMutation');
    expect(astro).toMatch(/saveDraftBtn\?\.addEventListener\([\s\S]*?refreshAfterMutation/);
    expect(astro).toMatch(/scheduleBtn\?\.addEventListener\([\s\S]*?refreshAfterMutation/);
    expect(astro).toMatch(/createAndSendBtn\?\.addEventListener\([\s\S]*?refreshAfterMutation/);
    expect(astro).toMatch(/retryPartialBtn\?\.addEventListener\([\s\S]*?refreshAfterMutation/);
    expect(astro).toMatch(/run\.status !== 'running'[\s\S]*?loadOperationalSummary/);
  });

  it('alinea docs/admin/brevo-campaigns.md y marketing-demo.ts con etiquetas canónicas y alcance (T052)', () => {
    const guidePath = resolve(__dirname, '../../../docs/admin/brevo-campaigns.md');
    const guide = readFileSync(guidePath, 'utf-8');
    expect(guide).toContain('**Fallida (`failed`)**');
    expect(guide).not.toContain('**Fallido (`failed`)**');
    expect(guide).not.toContain('editable/despachable');

    const demoPath = resolve(__dirname, './marketing-demo.ts');
    const demo = readFileSync(demoPath, 'utf-8');
    expect(demo).toContain('Fallida · Prueba Remitente Anterior');
    expect(demo).not.toContain('Fallido ·');
  });
});
