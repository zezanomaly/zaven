import { escapeHtml } from '../../lib/html';
import type { Collection, CollectionDisplayStatus, CollectionStatus } from '../../types/catalog';

/** Determina si una colección publicada tiene fecha de lanzamiento futura (fase Próximo). */
export function isUpcomingCollection(
  col: { status: string; launch_at?: string | null },
  nowMs: number = Date.now(),
): boolean {
  if (col.status !== 'published' || !col.launch_at) return false;
  const launchMs = new Date(col.launch_at).getTime();
  return Number.isFinite(launchMs) && launchMs > nowMs;
}

/** Obtiene el estado efectivo de visualización ('upcoming' si está publicada a futuro). */
export function getEffectiveCollectionStatus(
  col: { status: CollectionStatus; launch_at?: string | null },
  nowMs: number = Date.now(),
): CollectionDisplayStatus {
  return isUpcomingCollection(col, nowMs) ? 'upcoming' : col.status;
}

/** Indica si el formulario debe mostrar la advertencia de exposición como Próximo. */
export function shouldShowUpcomingWarning(
  status: string,
  launchVal: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (status !== 'published') return false;
  const trimmed = launchVal?.trim();
  if (!trimmed) return false;
  const launchMs = new Date(trimmed).getTime();
  return Number.isFinite(launchMs) && launchMs > nowMs;
}

export function getStatusBadgeClass(status: CollectionDisplayStatus): string {
  switch (status) {
    case 'published':
      return 'badge-success';
    case 'upcoming':
    case 'draft':
      return 'badge-warning';
    case 'archived':
      return 'badge-neutral';
    default:
      return 'badge-neutral';
  }
}

export function getStatusLabel(status: CollectionDisplayStatus): string {
  switch (status) {
    case 'draft': return 'Borrador';
    case 'upcoming': return 'Próximo';
    case 'published': return 'Publicado';
    case 'archived': return 'Archivado';
    default: return status;
  }
}

export function renderCollectionRow(col: Collection): string {
  const effectiveStatus = getEffectiveCollectionStatus(col);
  const launchFormatted = col.launch_at
    ? new Date(col.launch_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
    : '<span style="color: var(--color-gris-500);">Sin fecha programada</span>';

  return `
    <tr>
      <td>
        <div style="font-weight: 700; color: var(--color-marfil);">${escapeHtml(col.title || (col as any).name)}</div>
        <div style="font-size: 0.75rem; color: var(--color-gris-400);">${escapeHtml(col.description || '')}</div>
      </td>
      <td>
        <code style="color: var(--color-marfil); background: var(--color-gris-800); padding: 2px 6px; border-radius: 3px;">
          ${escapeHtml(col.slug)}
        </code>
      </td>
      <td>
        <span class="badge ${getStatusBadgeClass(effectiveStatus)}">${getStatusLabel(effectiveStatus)}</span>
      </td>
      <td>${launchFormatted}</td>
      <td style="text-align: right;">
        <button type="button" class="btn btn-secondary btn-sm btn-edit-col" data-id="${col.id}" data-tooltip="Editar configuración del drop">
          Editar
        </button>
      </td>
    </tr>
  `;
}

export function renderTable(collections: Collection[]): void {
  const tableBody = document.getElementById('collections-table-body');
  if (!tableBody) return;

  if (collections.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          No hay colecciones registradas. Crea el primer drop con el botón superior.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = collections.map(renderCollectionRow).join('');
}

export function openCreateModal(): void {
  const modal = document.getElementById('modal-collection') as HTMLDialogElement | null;
  const form = document.getElementById('form-collection') as HTMLFormElement | null;
  const idInput = document.getElementById('collection-id') as HTMLInputElement | null;
  const slugInput = document.getElementById('collection-slug') as HTMLInputElement | null;
  const errorMsg = document.getElementById('modal-form-error');
  const warning = document.getElementById('upcoming-warning');

  if (form) form.reset();
  if (idInput) idInput.value = '';
  if (slugInput) slugInput.disabled = false;
  if (errorMsg) errorMsg.classList.add('hidden');
  if (warning) warning.classList.add('hidden');

  modal?.showModal();
}

export function openEditModal(col: Collection): void {
  const modal = document.getElementById('modal-collection') as HTMLDialogElement | null;
  const idInput = document.getElementById('collection-id') as HTMLInputElement | null;
  const titleInput = document.getElementById('collection-title') as HTMLInputElement | null;
  const slugInput = document.getElementById('collection-slug') as HTMLInputElement | null;
  const statusSelect = document.getElementById('collection-status') as HTMLSelectElement | null;
  const launchInput = document.getElementById('collection-launch-at') as HTMLInputElement | null;
  const descInput = document.getElementById('collection-description') as HTMLTextAreaElement | null;
  const errorMsg = document.getElementById('modal-form-error');
  const warning = document.getElementById('upcoming-warning');

  if (errorMsg) errorMsg.classList.add('hidden');

  if (idInput) idInput.value = String(col.id);
  if (titleInput) titleInput.value = col.title || (col as any).name || '';
  if (slugInput) {
    slugInput.value = col.slug;
    slugInput.disabled = true; // El slug es inmutable una vez creado
  }
  if (statusSelect) {
    statusSelect.value = col.status;
    warning?.classList.toggle('hidden', !isUpcomingCollection(col));
  }
  if (launchInput) {
    if (col.launch_at) {
      const d = new Date(col.launch_at);
      const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      launchInput.value = iso;
    } else {
      launchInput.value = '';
    }
  }
  if (descInput) descInput.value = col.description || '';

  modal?.showModal();
}
