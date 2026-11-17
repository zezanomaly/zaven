import { escapeHtml } from '../../lib/html';
import type { LaunchListRow } from '../../types/leads';
import {
  getCurrentCollections,
  setSelectedLeadToAnon,
} from './state';

export function renderLeadRow(lead: LaunchListRow): string {
  const isAnonymized = lead.full_name === '[TITULAR SUPRIMIDO]';
  const dateFormatted = new Date(lead.consent_given_at).toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  return `
    <tr>
      <td>
        <code style="font-family: monospace; font-size: 0.75rem; color: var(--color-gris-400);">
          ${escapeHtml(lead.public_id.substring(0, 18))}...
        </code>
      </td>
      <td>
        <span style="font-weight: ${isAnonymized ? 'normal' : '700'}; color: ${isAnonymized ? 'var(--color-gris-400)' : 'var(--color-marfil)'};">
          ${escapeHtml(lead.email)}
        </span>
      </td>
      <td>
        <span style="color: ${isAnonymized ? 'var(--color-gris-400)' : 'var(--color-marfil)'};">
          ${escapeHtml(lead.full_name || '—')}
        </span>
      </td>
      <td style="font-size: 0.8125rem; color: var(--color-gris-300);">${dateFormatted}</td>
      <td>
        <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
          <span class="badge badge-info">${escapeHtml(lead.consent_policy_version)}</span>
          <span class="badge ${isAnonymized ? 'badge-neutral' : 'badge-success'}">${isAnonymized ? 'Suprimido' : 'Confirmado'}</span>
        </div>
      </td>
      <td style="text-align: right;">
        ${isAnonymized ? `
          <span style="font-size: 0.75rem; color: var(--color-gris-500); font-weight: 700;">Suprimido</span>
        ` : `
          <button type="button" class="btn btn-secondary btn-sm btn-anon-lead" data-id="${lead.public_id}" style="color: var(--color-action-text, var(--color-naranja));" data-tooltip="Ejercer derecho de supresión legal (Ley 1581)">
            Anonimizar
          </button>
        `}
      </td>
    </tr>
  `;
}

export function populateCollectionSelect(): void {
  const select = document.getElementById('select-lead-collection') as HTMLSelectElement | null;
  if (!select) return;

  select.innerHTML = getCurrentCollections().map(col => `
    <option value="${col.slug}">
      ${escapeHtml(col.title || (col as any).name)} (${col.status.toUpperCase()})
    </option>
  `).join('');
}

export function renderTable(leads: LaunchListRow[]): void {
  const tbody = document.getElementById('leads-table-body');
  if (!tbody) return;

  if (leads.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          No hay suscriptores registrados para esta colección.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = leads.map(renderLeadRow).join('');
}

export function openAnonymizeModal(lead: LaunchListRow): void {
  setSelectedLeadToAnon(lead);
  const modal = document.getElementById('modal-anonymize') as HTMLDialogElement | null;

  const idEl = document.getElementById('anon-public-id');
  const nameEl = document.getElementById('anon-full-name');
  const emailEl = document.getElementById('anon-email');

  if (idEl) idEl.textContent = lead.public_id;
  if (nameEl) nameEl.textContent = lead.full_name || 'Sin nombre';
  if (emailEl) emailEl.textContent = lead.email;

  modal?.showModal();
}
