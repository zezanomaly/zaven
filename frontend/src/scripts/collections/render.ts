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

export function renderCollectionThumbnail(
  coverImageUrl: string | null | undefined,
  title: string,
): string {
  const cleanUrl = coverImageUrl?.trim();
  if (cleanUrl) {
    return `<img class="collection-thumb-img" src="${escapeHtml(cleanUrl)}" alt="${escapeHtml(title)}" width="40" height="40" loading="lazy" decoding="async" />`;
  }
  return `
    <div class="collection-thumb-placeholder" title="${escapeHtml(title)}">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
        <circle cx="9" cy="9" r="2"/>
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
      </svg>
    </div>
  `;
}

export function renderCollectionRow(col: Collection): string {
  const effectiveStatus = getEffectiveCollectionStatus(col);
  const title = col.title || (col as any).name || '';
  const launchFormatted = col.launch_at
    ? new Date(col.launch_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
    : '<span style="color: var(--color-gris-500);">Sin fecha programada</span>';

  return `
    <tr>
      <td>
        <div class="collection-title-cell">
          ${renderCollectionThumbnail(col.cover_image_url, title)}
          <div>
            <div style="font-weight: 700; color: var(--color-marfil);">${escapeHtml(title)}</div>
            <div style="font-size: 0.75rem; color: var(--color-gris-400);">${escapeHtml(col.description || '')}</div>
          </div>
        </div>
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

export function syncCollectionCoverPreview(
  coverUrl: string | null | undefined,
  coverMediaId: number | null | undefined,
  isExplicitCover: boolean = Boolean(coverMediaId),
): void {
  const wrap = document.getElementById('collection-cover-preview-wrap');
  const img = document.getElementById('collection-cover-preview') as HTMLImageElement | null;
  const statusEl = document.getElementById('collection-cover-status');
  const clearBtn = document.getElementById('btn-clear-collection-cover') as HTMLButtonElement | null;

  const cleanUrl = coverUrl?.trim() || '';
  if (!cleanUrl) {
    wrap?.classList.add('hidden');
    if (img) img.removeAttribute('src');
    return;
  }

  wrap?.classList.remove('hidden');
  if (img) img.src = cleanUrl;
  if (statusEl) {
    statusEl.textContent = isExplicitCover
      ? 'Portada dedicada configurada para esta colección.'
      : 'Usando la portada de la primera pieza publicada como respaldo automático.';
  }
  if (clearBtn) {
    clearBtn.hidden = !isExplicitCover;
  }
}

export function openCreateModal(): void {
  const modal = document.getElementById('modal-collection') as HTMLDialogElement | null;
  const form = document.getElementById('form-collection') as HTMLFormElement | null;
  const idInput = document.getElementById('collection-id') as HTMLInputElement | null;
  const slugInput = document.getElementById('collection-slug') as HTMLInputElement | null;
  const coverIdInput = document.getElementById('collection-cover-media-id') as HTMLInputElement | null;
  const coverFileInput = document.getElementById('collection-cover-file') as HTMLInputElement | null;
  const coverAltInput = document.getElementById('collection-cover-alt') as HTMLInputElement | null;
  const errorMsg = document.getElementById('modal-form-error');
  const warning = document.getElementById('upcoming-warning');

  if (form) {
    form.reset();
    form.dataset.coverCleared = 'false';
  }
  if (idInput) idInput.value = '';
  if (slugInput) slugInput.disabled = false;
  if (coverIdInput) coverIdInput.value = '';
  if (coverFileInput) coverFileInput.value = '';
  if (coverAltInput) coverAltInput.value = '';
  syncCollectionCoverPreview(null, null, false);
  if (errorMsg) errorMsg.classList.add('hidden');
  if (warning) warning.classList.add('hidden');

  modal?.showModal();
}

export function openEditModal(col: Collection): void {
  const modal = document.getElementById('modal-collection') as HTMLDialogElement | null;
  const form = document.getElementById('form-collection') as HTMLFormElement | null;
  const idInput = document.getElementById('collection-id') as HTMLInputElement | null;
  const titleInput = document.getElementById('collection-title') as HTMLInputElement | null;
  const slugInput = document.getElementById('collection-slug') as HTMLInputElement | null;
  const statusSelect = document.getElementById('collection-status') as HTMLSelectElement | null;
  const launchInput = document.getElementById('collection-launch-at') as HTMLInputElement | null;
  const descInput = document.getElementById('collection-description') as HTMLTextAreaElement | null;
  const coverIdInput = document.getElementById('collection-cover-media-id') as HTMLInputElement | null;
  const coverFileInput = document.getElementById('collection-cover-file') as HTMLInputElement | null;
  const coverAltInput = document.getElementById('collection-cover-alt') as HTMLInputElement | null;
  const errorMsg = document.getElementById('modal-form-error');
  const warning = document.getElementById('upcoming-warning');

  if (errorMsg) errorMsg.classList.add('hidden');
  if (form) form.dataset.coverCleared = 'false';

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
  if (coverIdInput) coverIdInput.value = col.cover_media_id != null ? String(col.cover_media_id) : '';
  if (coverFileInput) coverFileInput.value = '';
  if (coverAltInput) coverAltInput.value = '';
  syncCollectionCoverPreview(col.cover_image_url, col.cover_media_id, col.cover_media_id != null);

  modal?.showModal();
}
