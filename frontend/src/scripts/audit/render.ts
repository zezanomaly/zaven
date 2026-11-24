import { escapeHtml } from '../../lib/html';
import { formatVal } from '../../lib/format';
import { maskEmail, maskSensitiveRecord } from '../../lib/masking';
import type { ChangeLogEntry, AuditAction } from '../../types/api';

const TABLE_LABELS: Record<string, string> = {
  storefront_pages: 'Páginas del Storefront',
  storefront_settings: 'Contenido Storefront',
};

export function getAuditedTableLabel(tableName: string): string {
  return TABLE_LABELS[tableName] || tableName;
}

export function getActionBadgeClass(action: AuditAction): string {
  switch (action) {
    case 'INSERT': return 'badge-success';
    case 'UPDATE': return 'badge-warning';
    case 'DELETE': return 'badge-danger';
    default: return 'badge-neutral';
  }
}

export function renderAuditRow(entry: ChangeLogEntry): string {
  const rawDate = entry.created_at || (entry as any).last_change;
  const dateFormatted = rawDate ? new Date(rawDate).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'medium'
  }) : '—';

  const actorStr = entry.actor || 'sistema';
  const maskedActor = actorStr.includes('@') ? maskEmail(actorStr) : actorStr;
  const actionBadgeClass = getActionBadgeClass(entry.action);
  const recId = entry.record_id != null ? `#${entry.record_id}` : ((entry as any).changes ? `${(entry as any).changes} cambios` : '—');

  return `
    <tr>
      <td style="color: var(--color-gris-300); font-size: 0.8125rem;">${dateFormatted}</td>
      <td>
        <code style="background-color: var(--color-gris-800); padding: 2px 6px; border-radius: 3px; font-size: 0.75rem;" title="${escapeHtml(entry.table_name)}">
          ${escapeHtml(getAuditedTableLabel(entry.table_name))}
        </code>
      </td>
      <td>
        <span style="font-family: monospace; font-size: 0.75rem; color: var(--color-gris-400);">
          ${escapeHtml(recId)}
        </span>
      </td>
      <td>
        <span class="badge ${actionBadgeClass}">${entry.action}</span>
      </td>
      <td style="font-size: 0.8125rem; color: var(--color-marfil);">
        ${escapeHtml(maskedActor)}
      </td>
      <td style="text-align: right;">
        <button type="button" class="btn btn-secondary btn-sm btn-view-diff" data-id="${entry.id ?? ''}" data-tooltip="Comparar estado previo y nuevo del registro">
          Ver Diff
        </button>
      </td>
    </tr>
  `;
}

export function renderDiffContent(entry: ChangeLogEntry): string {
  const rawOld = entry.old_values || {};
  const rawNew = entry.new_values || {};

  if (entry.action === 'UPDATE') {
    const keys = new Set<string>([
      ...(entry.changed_columns || []),
      ...Object.keys(rawOld),
      ...Object.keys(rawNew)
    ]);

    const maskedOld = maskSensitiveRecord(entry.old_values) || {};
    const maskedNew = maskSensitiveRecord(entry.new_values) || {};

    const changedRows: Array<{ key: string; oldVal: any; newVal: any }> = [];
    keys.forEach(k => {
      const origOld = (rawOld as any)[k];
      const origNew = (rawNew as any)[k];
      const isChanged = (entry.changed_columns && entry.changed_columns.includes(k)) ||
                        JSON.stringify(origOld) !== JSON.stringify(origNew);
      if (isChanged) {
        changedRows.push({
          key: k,
          oldVal: (maskedOld as any)[k],
          newVal: (maskedNew as any)[k]
        });
      }
    });

    if (changedRows.length === 0) {
      return `<p class="diff-empty" style="padding: 1rem; color: var(--color-text-secondary); text-align: center;">Sin diferencias detectadas entre versiones.</p>`;
    }

    return `
      <table class="diff-table" style="width: 100%; border-collapse: collapse; margin-top: 1rem;">
        <thead>
          <tr style="border-bottom: 2px solid var(--color-border-divider); text-align: left;">
            <th style="padding: 0.5rem;">Atributo Modificado</th>
            <th style="padding: 0.5rem;">Valor Anterior</th>
            <th style="padding: 0.5rem;">Valor Posterior</th>
          </tr>
        </thead>
        <tbody>
          ${changedRows.map(r => `
            <tr style="border-bottom: 1px solid var(--color-border-subtle);">
              <td style="padding: 0.5rem;"><code>${escapeHtml(r.key)}</code></td>
              <td class="diff-removed" style="padding: 0.5rem; color: var(--color-error); background: var(--color-error-bg);">${escapeHtml(formatVal(r.oldVal))}</td>
              <td class="diff-added" style="padding: 0.5rem; color: var(--color-success); background: var(--color-success-bg);">${escapeHtml(formatVal(r.newVal))}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  if (entry.action === 'INSERT') {
    const data = maskSensitiveRecord(entry.new_values) || {};
    return `
      <div class="diff-insert" style="margin-top: 1rem;">
        <div class="diff-badge-indicator badge-success" style="display: inline-block; padding: 0.25rem 0.5rem; margin-bottom: 0.5rem; font-weight: bold; font-size: 0.75rem; border-radius: var(--radius-xs);">
          Registro Creado (INSERT)
        </div>
        <table class="diff-table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="border-bottom: 2px solid var(--color-border-divider); text-align: left;">
              <th style="padding: 0.5rem;">Campo</th>
              <th style="padding: 0.5rem;">Valor Asignado</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(data).map(([k, v]) => `
              <tr style="border-bottom: 1px solid var(--color-border-subtle);">
                <td style="padding: 0.5rem;"><code>${escapeHtml(k)}</code></td>
                <td class="diff-added" style="padding: 0.5rem; color: var(--color-success); background: var(--color-success-bg);">${escapeHtml(formatVal(v))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (entry.action === 'DELETE') {
    const data = maskSensitiveRecord(entry.old_values) || {};
    return `
      <div class="diff-delete" style="margin-top: 1rem;">
        <div class="diff-badge-indicator badge-danger" style="display: inline-block; padding: 0.25rem 0.5rem; margin-bottom: 0.5rem; font-weight: bold; font-size: 0.75rem; border-radius: var(--radius-xs);">
          Registro Suprimido (DELETE)
        </div>
        <table class="diff-table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="border-bottom: 2px solid var(--color-border-divider); text-align: left;">
              <th style="padding: 0.5rem;">Campo</th>
              <th style="padding: 0.5rem;">Valor Anterior</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(data).map(([k, v]) => `
              <tr style="border-bottom: 1px solid var(--color-border-subtle);">
                <td style="padding: 0.5rem;"><code>${escapeHtml(k)}</code></td>
                <td class="diff-removed" style="padding: 0.5rem; color: var(--color-error); background: var(--color-error-bg);">${escapeHtml(formatVal(v))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  return `<p>Tipo de operación desconocido.</p>`;
}

export function openDetailModal(entry: ChangeLogEntry): void {
  const modal = document.getElementById('modal-audit-detail') as HTMLDialogElement | null;

  const tableEl = document.getElementById('audit-modal-table');
  const idEl = document.getElementById('audit-modal-id');
  const actionEl = document.getElementById('audit-modal-action');
  const actorEl = document.getElementById('audit-modal-actor');
  const dateEl = document.getElementById('audit-modal-date');
  const diffContainer = document.getElementById('audit-modal-diff-container');

  if (tableEl) tableEl.textContent = getAuditedTableLabel(entry.table_name);
  if (idEl) idEl.textContent = String(entry.record_id);
  if (actionEl) {
    actionEl.textContent = entry.action;
    actionEl.className = `badge ${getActionBadgeClass(entry.action)}`;
  }
  if (actorEl) {
    actorEl.textContent = entry.actor.includes('@') ? maskEmail(entry.actor) : entry.actor;
  }
  if (dateEl) {
    dateEl.textContent = new Date(entry.created_at).toLocaleString('es-CO');
  }

  if (diffContainer) {
    diffContainer.innerHTML = renderDiffContent(entry);
  }

  modal?.showModal();
}

export function renderTable(entries: ChangeLogEntry[]): void {
  const tbody = document.getElementById('audit-table-body');
  if (!tbody) return;

  if (entries.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          No hay registros de auditoría que coincidan con los filtros aplicados.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = entries.map(renderAuditRow).join('');
}
