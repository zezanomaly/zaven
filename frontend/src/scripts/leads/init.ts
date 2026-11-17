import { api } from '../../lib/api';
import { generateLaunchListCsv, downloadCsv } from '../../lib/csv';
import { TableController } from '../../lib/table-controller';
import { showToast } from '../../lib/toast';
import type { LaunchListRow } from '../../types/leads';
import {
  setCurrentCollections,
  getCurrentLeads,
  setCurrentLeads,
  getSelectedLeadToAnon,
  getCurrentSlug,
  setCurrentSlug,
  getTableController,
  setTableController,
} from './state';
import {
  renderLeadRow,
  populateCollectionSelect,
  renderTable,
  openAnonymizeModal,
} from './render';

export async function initLeadsPage(): Promise<void> {
  const errorBanner = document.getElementById('leads-error');
  if (errorBanner) errorBanner.classList.add('hidden');
  const tableController = getTableController();

  try {
    const collections = await api.getCollections();
    setCurrentCollections(collections);
    populateCollectionSelect();

    if (collections.length > 0) {
      const upcoming = collections.find(c => c.status === 'upcoming');
      const slug = upcoming ? upcoming.slug : collections[0].slug;
      setCurrentSlug(slug);
      const select = document.getElementById('select-lead-collection') as HTMLSelectElement | null;
      if (select) select.value = slug;

      await loadLeadsForSlug(slug);
    }
  } catch (err) {
    if (errorBanner) errorBanner.classList.remove('hidden');
    if (tableController) {
      tableController.setError('Error al sincronizar las colecciones.');
    }
  }
}

export async function loadLeadsForSlug(slug: string): Promise<void> {
  setCurrentSlug(slug);
  const tbody = document.getElementById('leads-table-body');
  const countDisplay = document.getElementById('leads-count-display');
  const tableController = getTableController();

  try {
    const leads = await api.getLaunchList(slug);
    setCurrentLeads(leads);
    if (countDisplay) countDisplay.textContent = String(leads.length);
    if (tableController) {
      tableController.setData(leads);
    } else {
      renderTable(leads);
    }
  } catch (err) {
    if (tableController) {
      tableController.setError('Error al consultar los interesados para este drop.');
    } else if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
            Error al consultar los interesados para este drop.
          </td>
        </tr>
      `;
    }
  }
}

export function init(): void {
  const tableEl = document.querySelector<HTMLTableElement>('#table-leads table, .admin-data-table');
  const tbodyEl = document.getElementById('leads-table-body') as HTMLTableSectionElement | null;
  const paginationEl = document.getElementById('leads-pagination');
  const searchInput = document.getElementById('filter-search-leads') as HTMLInputElement | null;

  const controller = new TableController<LaunchListRow>({
    tableElement: tableEl,
    tbodyElement: tbodyEl,
    paginationContainer: paginationEl,
    searchInput,
    sortableColumns: {
      id: (a, b, dir) => {
        const res = a.public_id.localeCompare(b.public_id);
        return dir === 'asc' ? res : -res;
      },
      email: (a, b, dir) => {
        const res = a.email.localeCompare(b.email);
        return dir === 'asc' ? res : -res;
      },
      name: (a, b, dir) => {
        const nameA = (a.full_name || '').toLowerCase();
        const nameB = (b.full_name || '').toLowerCase();
        const res = nameA.localeCompare(nameB);
        return dir === 'asc' ? res : -res;
      },
      date: (a, b, dir) => {
        const timeA = new Date(a.consent_given_at).getTime();
        const timeB = new Date(b.consent_given_at).getTime();
        const res = timeA - timeB;
        return dir === 'asc' ? res : -res;
      },
      policy: (a, b, dir) => {
        const res = a.consent_policy_version.localeCompare(b.consent_policy_version);
        return dir === 'asc' ? res : -res;
      },
    },
    searchPredicate: (lead, query) => {
      const q = query.toLowerCase();
      const email = lead.email.toLowerCase();
      const name = (lead.full_name || '').toLowerCase();
      const id = lead.public_id.toLowerCase();
      return email.includes(q) || name.includes(q) || id.includes(q);
    },
    rowRenderer: renderLeadRow,
    onRetry: () => {
      const slug = getCurrentSlug();
      if (slug) loadLeadsForSlug(slug);
    },
    syncWithUrl: true,
  });

  setTableController(controller);
  initLeadsPage();

  document.getElementById('select-lead-collection')?.addEventListener('change', (e) => {
    const slug = (e.target as HTMLSelectElement).value;
    if (slug) loadLeadsForSlug(slug);
  });

  document.getElementById('btn-retry-leads')?.addEventListener('click', () => {
    const slug = getCurrentSlug();
    if (slug) loadLeadsForSlug(slug);
  });

  // Delegación de eventos para anonimización
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.btn-anon-lead');
    if (!btn) return;
    const pubId = btn.getAttribute('data-id');
    const found = getCurrentLeads().find(l => l.public_id === pubId);
    if (found) openAnonymizeModal(found);
  });

  // Exportar a CSV sanitizado
  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    const currentLeads = getCurrentLeads();
    if (currentLeads.length === 0) {
      alert('No hay suscriptores para exportar en este drop.');
      return;
    }

    const csvContent = generateLaunchListCsv(currentLeads);
    const dateStr = new Date().toISOString().slice(0, 10);
    const slug = getCurrentSlug();
    const filename = `zaven-leads-${slug || 'drop'}-${dateStr}.csv`;

    downloadCsv(filename, csvContent);
    showToast(`Archivo ${filename} generado y descargado.`);
  });

  // Cancelar anonimización
  document.getElementById('btn-cancel-anonymize')?.addEventListener('click', () => {
    (document.getElementById('modal-anonymize') as HTMLDialogElement | null)?.close();
  });

  // Confirmar supresión definitiva
  document.getElementById('btn-confirm-anonymize')?.addEventListener('click', async () => {
    const selectedLeadToAnon = getSelectedLeadToAnon();
    if (!selectedLeadToAnon) return;

    try {
      await api.anonymizeLead(selectedLeadToAnon.public_id);
      (document.getElementById('modal-anonymize') as HTMLDialogElement | null)?.close();
      showToast('Titular anonimizado exitosamente conforme a la Ley 1581 de Habeas Data.');
      const slug = getCurrentSlug();
      if (slug) await loadLeadsForSlug(slug);
    } catch {
      alert('Error al ejecutar la anonimización.');
    }
  });
}
