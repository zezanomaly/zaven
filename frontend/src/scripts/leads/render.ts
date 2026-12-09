import { escapeHtml } from '../../lib/html';
import type { LaunchListRow } from '../../types/leads';
import {
  getCurrentCollections,
  setSelectedLeadToAnon,
} from './state';

export function renderLeadRow(lead: LaunchListRow): string {
  const isAnonymized = lead.full_name === '[TITULAR SUPRIMIDO]';
  const isPending = !isAnonymized && lead.status === 'pending';
  const dateFormatted = new Date(lead.consent_given_at).toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const statusBadgeClass = isAnonymized
    ? 'badge-neutral'
    : isPending
      ? 'badge-warning'
      : 'badge-success';
  const statusLabel = isAnonymized ? 'Suprimido' : isPending ? 'Pendiente' : 'Confirmado';
  const pendingBadgeTooltip = isPending
    ? ' data-tooltip="Esperando confirmación del titular vía enlace de correo (48h · Ley 1581)" title="Esperando confirmación del titular vía enlace de correo (48h · Ley 1581)"'
    : '';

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
          <span class="badge ${statusBadgeClass}"${pendingBadgeTooltip}>${statusLabel}</span>
        </div>
      </td>
      <td style="text-align: right;">
        ${isAnonymized ? `
          <span style="font-size: 0.75rem; color: var(--color-gris-500); font-weight: 700;">Suprimido</span>
        ` : `
          <div class="lead-actions-cell">
            ${isPending ? `
              <span class="pending-confirm-hint" data-tooltip="Por Ley 1581, solo el titular puede confirmar desde el enlace enviado a su correo (vigencia 48h)" title="Por Ley 1581, solo el titular puede confirmar desde el enlace enviado a su correo (vigencia 48h)">
                Confirma el titular
              </span>
            ` : ''}
            <button type="button" class="btn btn-secondary btn-sm btn-anon-lead" data-id="${lead.public_id}" style="color: var(--color-action-text, var(--color-naranja));" data-tooltip="Ejercer derecho de supresión legal (Ley 1581)">
              Anonimizar
            </button>
          </div>
        `}
      </td>
    </tr>
  `;
}

export const BRAND_NEWS_SLUG = '__brand_news__';

export function populateCollectionSelect(): void {
  const select = document.getElementById('select-lead-collection') as HTMLSelectElement | null;
  if (!select) return;

  const collectionOptions = getCurrentCollections().map(col => `
    <option value="${col.slug}">
      ${escapeHtml(col.title || (col as any).name)} (${col.status.toUpperCase()})
    </option>
  `).join('');

  const brandNewsOption = `
    <option value="${BRAND_NEWS_SLUG}">
      Acceso Prioritario · Novedades Generales (BRAND NEWS)
    </option>
  `;

  select.innerHTML = collectionOptions + brandNewsOption;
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
