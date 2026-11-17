import { api } from '../../lib/api';
import { TableController } from '../../lib/table-controller';
import type { ChangeLogEntry } from '../../types/api';
import {
  getAllEntries,
  setAllEntries,
  getAuditController,
  setAuditController,
} from './state';
import {
  renderAuditRow,
  renderTable,
  openDetailModal,
} from './render';

export async function loadAuditLog(): Promise<void> {
  const errorBanner = document.getElementById('audit-error');
  if (errorBanner) errorBanner.classList.add('hidden');
  const auditController = getAuditController();
  auditController?.setLoading(true);

  try {
    const entries = await api.getAuditLog();
    setAllEntries(entries);
    if (auditController) {
      auditController.setData(entries);
    } else {
      applyFilters();
    }
  } catch (err) {
    if (errorBanner) errorBanner.classList.remove('hidden');
    if (auditController) {
      auditController.setError('Error al consultar la bitácora de auditoría.');
    } else {
      const tbody = document.getElementById('audit-table-body');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
              Error al consultar la bitácora de auditoría.
            </td>
          </tr>
        `;
      }
    }
  }
}

export function applyFilters(): void {
  const auditController = getAuditController();
  if (auditController) {
    auditController.render();
    return;
  }

  const tableVal = (document.getElementById('filter-table') as HTMLSelectElement | null)?.value;
  const actionVal = (document.getElementById('filter-action') as HTMLSelectElement | null)?.value;
  const actorQuery = (document.getElementById('filter-actor') as HTMLInputElement | null)?.value.toLowerCase().trim() || '';

  const filtered = getAllEntries().filter(entry => {
    if (tableVal && entry.table_name !== tableVal) return false;
    if (actionVal && entry.action !== actionVal) return false;
    if (actorQuery && !entry.actor.toLowerCase().includes(actorQuery)) return false;
    return true;
  });

  renderTable(filtered);
}

export function init(): void {
  const tableEl = document.querySelector<HTMLTableElement>('#table-audit table, .admin-data-table');
  const tbodyEl = document.getElementById('audit-table-body') as HTMLTableSectionElement | null;
  const paginationEl = document.getElementById('audit-pagination');
  const filterTable = document.getElementById('filter-table') as HTMLSelectElement | null;
  const filterAction = document.getElementById('filter-action') as HTMLSelectElement | null;
  const filterActor = document.getElementById('filter-actor') as HTMLInputElement | null;

  const controller = new TableController<ChangeLogEntry>({
    tableElement: tableEl,
    tbodyElement: tbodyEl,
    paginationContainer: paginationEl,
    searchInput: filterActor,
    filterSelectors: {
      table: filterTable,
      action: filterAction,
    },
    sortableColumns: {
      date: (a, b, dir) => {
        const res = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return dir === 'asc' ? res : -res;
      },
      table: (a, b, dir) => {
        const res = a.table_name.localeCompare(b.table_name);
        return dir === 'asc' ? res : -res;
      },
      action: (a, b, dir) => {
        const res = a.action.localeCompare(b.action);
        return dir === 'asc' ? res : -res;
      },
      actor: (a, b, dir) => {
        const res = (a.actor || '').localeCompare(b.actor || '');
        return dir === 'asc' ? res : -res;
      },
    },
    searchPredicate: (entry, query) =>
      Boolean(entry.actor && entry.actor.toLowerCase().includes(query.toLowerCase())),
    filterPredicate: (entry, filters) => {
      if (filters.table && entry.table_name !== filters.table) return false;
      if (filters.action && entry.action !== filters.action) return false;
      return true;
    },
    rowRenderer: renderAuditRow,
    onRetry: loadAuditLog,
    syncWithUrl: true,
  });

  setAuditController(controller);
  loadAuditLog();

  document.getElementById('btn-retry-audit')?.addEventListener('click', loadAuditLog);

  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest('.btn-view-diff') as HTMLElement | null;
    if (btn) {
      const id = Number(btn.getAttribute('data-id'));
      const entry = getAllEntries().find(it => it.id === id);
      if (entry) openDetailModal(entry);
    }
  });

  document.getElementById('btn-close-audit-modal')?.addEventListener('click', () => {
    (document.getElementById('modal-audit-detail') as HTMLDialogElement | null)?.close();
  });
}
