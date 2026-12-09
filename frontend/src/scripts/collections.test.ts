import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  getEffectiveCollectionStatus,
  getStatusBadgeClass,
  getStatusLabel,
  isUpcomingCollection,
  renderCollectionRow,
  shouldShowUpcomingWarning,
} from './collections';
import type { Collection } from '../types/catalog';

describe('collections scripts - semantic badges and row rendering', () => {
  it('getStatusBadgeClass should return standardized semantic WCAG AA badge classes', () => {
    expect(getStatusBadgeClass('published')).toBe('badge-success');
    expect(getStatusBadgeClass('upcoming')).toBe('badge-warning');
    expect(getStatusBadgeClass('draft')).toBe('badge-warning');
    expect(getStatusBadgeClass('archived')).toBe('badge-neutral');
  });

  it('getStatusLabel should return localized Spanish labels', () => {
    expect(getStatusLabel('draft')).toBe('Borrador');
    expect(getStatusLabel('upcoming')).toBe('Próximo');
    expect(getStatusLabel('published')).toBe('Publicado');
    expect(getStatusLabel('archived')).toBe('Archivado');
  });

  it('renderCollectionRow should produce accessible table rows for live published collections', () => {
    const col: Collection = {
      id: 1,
      title: 'Drop 01 · Génesis',
      slug: 'genesis',
      status: 'published',
      description: 'Colección inaugural',
      launch_at: '2020-11-01T12:00:00Z',
      created_at: '2020-10-01T00:00:00Z',
      updated_at: '2020-10-01T00:00:00Z',
    };

    const html = renderCollectionRow(col);
    expect(html).toContain('Drop 01 · Génesis');
    expect(html).toContain('genesis');
    expect(html).toContain('badge-success');
    expect(html).toContain('Publicado');
    expect(html).toContain('data-id="1"');
    expect(html).toContain('btn-edit-col');
    expect(html).toContain('data-tooltip');
  });

  it('renderCollectionRow should render published collections with future launch_at as Próximo', () => {
    const futureIso = new Date(Date.now() + 7 * 86400000).toISOString();
    const col: Collection = {
      id: 2,
      title: 'Drop 02 · Anomalía',
      slug: 'anomalia',
      status: 'published',
      description: 'Teaser próximo',
      launch_at: futureIso,
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    };

    const html = renderCollectionRow(col);
    expect(html).toContain('badge-warning');
    expect(html).toContain('Próximo');
  });
});

describe('collections lifecycle helpers & modal contract', () => {
  const nowMs = Date.parse('2026-12-08T12:00:00Z');

  it('isUpcomingCollection y getEffectiveCollectionStatus derivan Próximo solo si status=published y launch_at es futura', () => {
    expect(
      isUpcomingCollection({ status: 'published', launch_at: '2026-12-09T12:00:00Z' }, nowMs),
    ).toBe(true);
    expect(
      getEffectiveCollectionStatus({ status: 'published', launch_at: '2026-12-09T12:00:00Z' }, nowMs),
    ).toBe('upcoming');

    expect(
      isUpcomingCollection({ status: 'published', launch_at: '2026-12-07T12:00:00Z' }, nowMs),
    ).toBe(false);
    expect(
      getEffectiveCollectionStatus({ status: 'published', launch_at: '2026-12-07T12:00:00Z' }, nowMs),
    ).toBe('published');

    expect(isUpcomingCollection({ status: 'published', launch_at: null }, nowMs)).toBe(false);
    expect(
      getEffectiveCollectionStatus({ status: 'draft', launch_at: '2026-12-09T12:00:00Z' }, nowMs),
    ).toBe('draft');
    expect(
      getEffectiveCollectionStatus({ status: 'archived', launch_at: '2026-12-09T12:00:00Z' }, nowMs),
    ).toBe('archived');
  });

  it('shouldShowUpcomingWarning valida estado published y fecha futura en el formulario', () => {
    expect(shouldShowUpcomingWarning('published', '2026-12-09T20:20', nowMs)).toBe(true);
    expect(shouldShowUpcomingWarning('published', '2026-12-07T20:20', nowMs)).toBe(false);
    expect(shouldShowUpcomingWarning('published', '', nowMs)).toBe(false);
    expect(shouldShowUpcomingWarning('draft', '2026-12-09T20:20', nowMs)).toBe(false);
    expect(shouldShowUpcomingWarning('archived', '2026-12-09T20:20', nowMs)).toBe(false);
  });

  it('el modal de colecciones solo envía estados válidos del backend y usa AdminAlert para #upcoming-warning', () => {
    const astroPath = path.resolve(__dirname, '../pages/admin/collections/index.astro');
    const source = fs.readFileSync(astroPath, 'utf-8');

    const statusSelectMatch = source.match(
      /<select[^>]*id="collection-status"[^>]*>([\s\S]*?)<\/select>/,
    );
    expect(statusSelectMatch).not.toBeNull();
    const statusOptions = statusSelectMatch?.[1] || '';
    expect(statusOptions).toContain('value="draft"');
    expect(statusOptions).toContain('value="published"');
    expect(statusOptions).toContain('value="archived"');
    expect(statusOptions).not.toContain('value="upcoming"');

    expect(source).toContain('<AdminAlert');
    expect(source).toContain('id="upcoming-warning"');
    expect(source).not.toContain('id="upcoming-warning" class="banner banner-warning');

    // Controles de portada en el modal de colecciones
    expect(source).toContain('id="collection-cover-file"');
    expect(source).toContain('id="collection-cover-media-id"');
    expect(source).toContain('id="collection-cover-preview"');
    expect(source).toContain('id="btn-clear-collection-cover"');
  });

  it('renderCollectionRow renderiza miniatura cuando existe cover_image_url y placeholder seguro cuando falta', () => {
    const withCover: Collection = {
      id: 10,
      title: 'Anomaly Graphics',
      slug: 'ilustracion-ornamental',
      status: 'published',
      description: 'Teaser',
      launch_at: '2026-12-10T01:20:00Z',
      cover_media_id: 5,
      cover_image_url: 'https://res.cloudinary.com/demo/image/upload/anomaly.webp',
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };

    const htmlWithCover = renderCollectionRow(withCover);
    expect(htmlWithCover).toContain('collection-thumb-img');
    expect(htmlWithCover).toContain('https://res.cloudinary.com/demo/image/upload/anomaly.webp');

    const withoutCover: Collection = { ...withCover, id: 11, cover_media_id: null, cover_image_url: null };
    const htmlWithoutCover = renderCollectionRow(withoutCover);
    expect(htmlWithoutCover).toContain('collection-thumb-placeholder');
    expect(htmlWithoutCover).not.toContain('collection-thumb-img');
  });
});
