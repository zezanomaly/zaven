// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderLeadRow } from './leads';
import type { LaunchListRow } from '../types/leads';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('leads scripts - row rendering and semantic badges', () => {
  it('renderLeadRow should render confirmed active lead with badge-success and anon button', () => {
    const lead: LaunchListRow = {
      public_id: 'usr_abc123456789012345',
      email: 'sofia.admin@zaven.co',
      full_name: 'Sofía Valenzuela',
      consent_given_at: '2026-10-25T14:30:00Z',
      consent_policy_version: 'v1.0',
    };

    const html = renderLeadRow(lead);
    expect(html).toContain('usr_abc12345678901');
    expect(html).toContain('sofia.admin@zaven.co');
    expect(html).toContain('Sofía Valenzuela');
    expect(html).toContain('badge-info');
    expect(html).toContain('v1.0');
    expect(html).toContain('badge-success');
    expect(html).toContain('Confirmado');
    expect(html).toContain('btn-anon-lead');
    expect(html).toContain('data-id="usr_abc123456789012345"');
  });

  it('renderLeadRow should render suprimido lead with badge-neutral and no anon button', () => {
    const anonymizedLead: LaunchListRow = {
      public_id: 'usr_xyz987654321098765',
      email: 's***@zaven.co',
      full_name: '[TITULAR SUPRIMIDO]',
      consent_given_at: '2026-10-20T10:00:00Z',
      consent_policy_version: 'v1.0',
    };

    const html = renderLeadRow(anonymizedLead);
    expect(html).toContain('[TITULAR SUPRIMIDO]');
    expect(html).toContain('badge-neutral');
    expect(html).toContain('Suprimido');
    expect(html).not.toContain('btn-anon-lead');
  });

  it('renderLeadRow should render pending lead with badge-warning, double opt-in guidance, and no admin confirm button', () => {
    const pendingLead: LaunchListRow = {
      public_id: 'usr_pend12345678901234',
      email: 'pendiente@zaven.co',
      full_name: 'Titular Pendiente',
      consent_given_at: '2026-12-07T02:48:12Z',
      consent_policy_version: 'politica-v1',
      status: 'pending',
    };

    const html = renderLeadRow(pendingLead);
    expect(html).toContain('badge-warning');
    expect(html).toContain('Pendiente');
    expect(html).toContain('48h');
    expect(html).toContain('pending-confirm-hint');
    expect(html).toContain('Confirma el titular');
    expect(html).toContain('btn-anon-lead');
    expect(html).not.toContain('btn-confirm-lead');
  });

  it('bootstrap de leads.ts registra init() en initViewLifecycle para que cambiar #select-lead-collection cargue el drop seleccionado', async () => {
    vi.resetModules();

    document.body.innerHTML = `
      <select id="select-lead-collection"></select>
      <select id="select-lead-status">
        <option value="active" selected>Confirmados</option>
        <option value="pending">Pendientes</option>
        <option value="all">Todos</option>
      </select>
      <span id="leads-count-label">Total Confirmados:</span>
      <input id="filter-search-leads" type="search" />
      <strong id="leads-count-display">0</strong>
      <div id="leads-error" class="hidden"></div>
      <div id="leads-pending-notice" class="hidden"></div>
      <div id="table-leads"><table><tbody id="leads-table-body"></tbody></table></div>
      <div id="leads-pagination"></div>
      <button id="btn-retry-leads" type="button"></button>
      <button id="btn-export-csv" type="button"></button>
      <dialog id="modal-anonymize"></dialog>
      <button id="btn-cancel-anonymize" type="button"></button>
      <button id="btn-confirm-anonymize" type="button"></button>
    `;

    const getCollectionsMock = vi.fn().mockResolvedValue([
      { id: 4, slug: 'test-resuelta-42703', name: 'Coleccion Titulo Actualizado', status: 'draft' },
      { id: 7, slug: 'coleccion-prueba', name: 'COLECCION PRUEBA', status: 'published' },
    ]);
    const getLaunchListMock = vi.fn().mockImplementation(async (slug: string, status = 'active') => {
      if (slug === 'coleccion-prueba' && status === 'active') {
        return [
          {
            public_id: '47c6b2b2-3cfd-44c2-86fc-9d7759886d0a',
            email: 'interesado@zaven.co',
            full_name: 'Interesado Prueba',
            consent_given_at: '2026-12-07T01:13:32Z',
            consent_policy_version: 'politica-v1',
            status: 'active',
          },
        ];
      }
      if (slug === '__brand_news__' && status === 'pending') {
        return [
          {
            public_id: '47c6b2b2-3cfd-44c2-86fc-9d7759886d0a',
            email: 'pendiente@zaven.co',
            full_name: null,
            consent_given_at: '2026-12-07T01:10:00Z',
            consent_policy_version: 'politica-v1',
            status: 'pending',
          },
        ];
      }
      return [];
    });

    vi.doMock('../lib/api', () => ({
      api: {
        getCollections: getCollectionsMock,
        getLaunchList: getLaunchListMock,
        anonymizeLead: vi.fn(),
      },
    }));

    await import('./leads');

    // Prioriza colección publicada por defecto sobre borrador
    await vi.waitFor(() => {
      expect(getCollectionsMock).toHaveBeenCalledTimes(1);
      expect(getLaunchListMock).toHaveBeenCalledWith('coleccion-prueba', 'active');
    });

    expect(document.getElementById('leads-count-display')?.textContent).toBe('1');
    expect(document.getElementById('leads-table-body')?.textContent).toContain('interesado@zaven.co');
    expect(document.getElementById('leads-pending-notice')?.classList.contains('hidden')).toBe(true);

    // Cambiar a Novedades Generales (__brand_news__) y estado Pendientes
    const selectCol = document.getElementById('select-lead-collection') as HTMLSelectElement;
    selectCol.value = '__brand_news__';
    selectCol.dispatchEvent(new Event('change', { bubbles: true }));

    const selectStatus = document.getElementById('select-lead-status') as HTMLSelectElement;
    selectStatus.value = 'pending';
    selectStatus.dispatchEvent(new Event('change', { bubbles: true }));

    await vi.waitFor(() => {
      expect(getLaunchListMock).toHaveBeenCalledWith('__brand_news__', 'pending');
    });

    expect(document.getElementById('leads-count-label')?.textContent).toBe('Total Pendientes:');
    expect(document.getElementById('leads-table-body')?.textContent).toContain('pendiente@zaven.co');
    expect(document.getElementById('leads-table-body')?.textContent).toContain('Pendiente');
    expect(document.getElementById('leads-pending-notice')?.classList.contains('hidden')).toBe(false);
  });
});
