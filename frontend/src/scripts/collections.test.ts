import { describe, it, expect } from 'vitest';
import { getStatusBadgeClass, getStatusLabel, renderCollectionRow } from './collections';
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

  it('renderCollectionRow should produce accessible table rows with badges and buttons', () => {
    const col: Collection = {
      id: 1,
      title: 'Drop 01 · Génesis',
      slug: 'genesis',
      status: 'published',
      description: 'Colección inaugural',
      launch_at: '2026-11-01T12:00:00Z',
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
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
});
