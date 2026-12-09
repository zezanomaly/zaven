import { api } from '../../lib/api';
import { TableController } from '../../lib/table-controller';
import { showToast } from '../../lib/toast';
import type { Collection, CollectionStatus, CollectionCreateInput } from '../../types/catalog';
import {
  getCurrentCollections,
  setCurrentCollections,
  getTableController,
  setTableController,
} from './state';
import {
  getEffectiveCollectionStatus,
  renderCollectionRow,
  renderCollectionThumbnail,
  renderTable,
  openCreateModal,
  openEditModal,
  shouldShowUpcomingWarning,
  syncCollectionCoverPreview,
} from './render';

const ALLOWED_COLLECTION_COVER_MIMES = new Set(['image/webp', 'image/avif', 'image/jpeg', 'image/png']);
const MAX_COLLECTION_COVER_BYTES = 10 * 1024 * 1024;

function bindCollectionThumbFallback(tbodyEl: HTMLElement | null): void {
  if (!tbodyEl || tbodyEl.dataset.thumbFallbackBound === '1') return;
  tbodyEl.dataset.thumbFallbackBound = '1';
  tbodyEl.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement) || !target.classList.contains('collection-thumb-img')) {
        return;
      }
      const wrapper = document.createElement('div');
      wrapper.innerHTML = renderCollectionThumbnail(null, target.alt || '').trim();
      const placeholder = wrapper.firstElementChild;
      if (placeholder) {
        target.replaceWith(placeholder);
      }
    },
    true,
  );
}

export async function loadCollections(): Promise<void> {
  const errorBanner = document.getElementById('collections-error');
  if (errorBanner) errorBanner.classList.add('hidden');
  const tableController = getTableController();

  try {
    const collections = await api.getCollections();
    setCurrentCollections(collections);
    if (tableController) {
      tableController.setData(collections);
    } else {
      renderTable(collections);
    }
  } catch (err) {
    if (errorBanner) errorBanner.classList.remove('hidden');
    if (tableController) {
      tableController.setError('No se pudieron cargar las colecciones. Presiona Reintentar.');
    } else {
      const tableBody = document.getElementById('collections-table-body');
      if (tableBody) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align: center; color: var(--color-gris-400); padding: 24px;">
              No se pudieron cargar las colecciones. Presiona Reintentar.
            </td>
          </tr>
        `;
      }
    }
  }
}

export function init(): void {
  const tableEl = document.querySelector<HTMLTableElement>('#table-collections table, .admin-data-table');
  const tbodyEl = document.getElementById('collections-table-body') as HTMLTableSectionElement | null;
  const paginationEl = document.getElementById('collections-pagination');
  const searchInput = document.getElementById('filter-search') as HTMLInputElement | null;
  const statusSelect = document.getElementById('filter-status') as HTMLSelectElement | null;

  const controller = new TableController<Collection>({
    tableElement: tableEl,
    tbodyElement: tbodyEl,
    paginationContainer: paginationEl,
    searchInput,
    filterSelectors: {
      status: statusSelect,
    },
    sortableColumns: {
      title: (a, b, dir) => {
        const valA = (a.title || (a as any).name || '').toLowerCase();
        const valB = (b.title || (b as any).name || '').toLowerCase();
        const res = valA.localeCompare(valB);
        return dir === 'asc' ? res : -res;
      },
      slug: (a, b, dir) => {
        const res = a.slug.localeCompare(b.slug);
        return dir === 'asc' ? res : -res;
      },
      status: (a, b, dir) => {
        const res = getEffectiveCollectionStatus(a).localeCompare(getEffectiveCollectionStatus(b));
        return dir === 'asc' ? res : -res;
      },
      launch_at: (a, b, dir) => {
        const timeA = a.launch_at ? new Date(a.launch_at).getTime() : 0;
        const timeB = b.launch_at ? new Date(b.launch_at).getTime() : 0;
        const res = timeA - timeB;
        return dir === 'asc' ? res : -res;
      },
    },
    searchPredicate: (col, query) => {
      const q = query.toLowerCase();
      const title = (col.title || (col as any).name || '').toLowerCase();
      const slug = col.slug.toLowerCase();
      const desc = (col.description || '').toLowerCase();
      return title.includes(q) || slug.includes(q) || desc.includes(q);
    },
    filterPredicate: (col, filters) => {
      if (filters.status && getEffectiveCollectionStatus(col) !== filters.status) return false;
      return true;
    },
    rowRenderer: renderCollectionRow,
    onRetry: loadCollections,
    syncWithUrl: true,
  });

  setTableController(controller);
  bindCollectionThumbFallback(tbodyEl);
  loadCollections();

  document.getElementById('btn-open-create-modal')?.addEventListener('click', openCreateModal);

  document.getElementById('btn-cancel-collection')?.addEventListener('click', () => {
    (document.getElementById('modal-collection') as HTMLDialogElement | null)?.close();
  });

  document.getElementById('btn-retry-collections')?.addEventListener('click', loadCollections);

  // Delegación de eventos para botones de edición
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.btn-edit-col');
    if (!btn) return;
    const id = Number(btn.getAttribute('data-id'));
    const col = getCurrentCollections().find(c => c.id === id);
    if (col) openEditModal(col);
  });

  // Advertencia reactiva cuando 'published' tiene lanzamiento futuro (fase Próximo)
  const formStatusSelect = document.getElementById('collection-status') as HTMLSelectElement | null;
  const formLaunchInput = document.getElementById('collection-launch-at') as HTMLInputElement | null;
  const upcomingWarning = document.getElementById('upcoming-warning');
  const syncUpcomingWarning = (): void => {
    const show = shouldShowUpcomingWarning(formStatusSelect?.value || '', formLaunchInput?.value);
    upcomingWarning?.classList.toggle('hidden', !show);
  };
  formStatusSelect?.addEventListener('change', syncUpcomingWarning);
  formLaunchInput?.addEventListener('input', syncUpcomingWarning);
  formLaunchInput?.addEventListener('change', syncUpcomingWarning);

  // Manejo de carga y limpieza de portada de colección
  const form = document.getElementById('form-collection') as HTMLFormElement | null;
  const coverFileInput = document.getElementById('collection-cover-file') as HTMLInputElement | null;
  const coverIdInput = document.getElementById('collection-cover-media-id') as HTMLInputElement | null;
  const coverAltInput = document.getElementById('collection-cover-alt') as HTMLInputElement | null;
  const clearCoverBtn = document.getElementById('btn-clear-collection-cover') as HTMLButtonElement | null;
  const saveBtn = document.getElementById('btn-save-collection') as HTMLButtonElement | null;

  coverFileInput?.addEventListener('change', async () => {
    const file = coverFileInput.files?.[0];
    if (!file) return;
    const errorMsg = document.getElementById('modal-form-error');
    if (errorMsg) errorMsg.classList.add('hidden');

    if (!ALLOWED_COLLECTION_COVER_MIMES.has(file.type)) {
      if (errorMsg) {
        errorMsg.textContent = 'Formato de imagen no permitido. Usa WebP, AVIF, JPEG o PNG.';
        errorMsg.classList.remove('hidden');
      }
      coverFileInput.value = '';
      return;
    }

    if (file.size > MAX_COLLECTION_COVER_BYTES) {
      if (errorMsg) {
        errorMsg.textContent = 'La imagen supera el tamaño máximo permitido de 10 MB.';
        errorMsg.classList.remove('hidden');
      }
      coverFileInput.value = '';
      return;
    }

    const titleVal = (document.getElementById('collection-title') as HTMLInputElement | null)?.value.trim();
    const slugVal = (document.getElementById('collection-slug') as HTMLInputElement | null)?.value.trim();
    const altText = coverAltInput?.value.trim() || `Portada de colección ${titleVal || slugVal || 'ZAVEN'}`;

    if (saveBtn) saveBtn.disabled = true;
    try {
      const uploaded = await api.uploadMedia(file, altText, false);
      if (coverIdInput) coverIdInput.value = String(uploaded.id);
      if (form) form.dataset.coverCleared = 'false';
      syncCollectionCoverPreview(uploaded.public_url, uploaded.id, true);
      showToast('Portada cargada correctamente');
    } catch (err: unknown) {
      const apiErr = err as { error?: { message?: string } };
      if (errorMsg) {
        errorMsg.textContent = apiErr?.error?.message || 'No se pudo subir la imagen de portada.';
        errorMsg.classList.remove('hidden');
      }
      coverFileInput.value = '';
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  clearCoverBtn?.addEventListener('click', () => {
    if (coverIdInput) coverIdInput.value = '';
    if (coverFileInput) coverFileInput.value = '';
    if (form) form.dataset.coverCleared = 'true';
    syncCollectionCoverPreview(null, null, false);
  });

  // Manejo de envío de formulario
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('modal-form-error');
    if (errorMsg) errorMsg.classList.add('hidden');

    const idVal = (document.getElementById('collection-id') as HTMLInputElement)?.value;
    const title = (document.getElementById('collection-title') as HTMLInputElement)?.value.trim();
    const slug = (document.getElementById('collection-slug') as HTMLInputElement)?.value.trim();
    const status = (document.getElementById('collection-status') as HTMLSelectElement)?.value as CollectionStatus;
    const launchVal = (document.getElementById('collection-launch-at') as HTMLInputElement)?.value;
    const description = (document.getElementById('collection-description') as HTMLTextAreaElement)?.value.trim();
    const coverMediaIdRaw = coverIdInput?.value.trim() || '';
    const coverCleared = form.dataset.coverCleared === 'true';

    if (status === 'published' && !launchVal) {
      if (errorMsg) {
        errorMsg.textContent = 'La fecha y hora de lanzamiento es obligatoria para colecciones en estado Publicado.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    const payload: CollectionCreateInput = {
      title,
      slug,
      status,
      description: description || undefined,
      launch_at: launchVal ? new Date(launchVal).toISOString() : undefined
    };

    if (coverMediaIdRaw) {
      const parsedId = Number(coverMediaIdRaw);
      if (Number.isFinite(parsedId) && parsedId > 0) {
        payload.cover_media_id = parsedId;
      }
    } else if (idVal && coverCleared) {
      payload.cover_media_id = null;
    }

    try {
      if (idVal) {
        await api.updateCollection(Number(idVal), payload);
        showToast('Colección actualizada con éxito');
      } else {
        await api.createCollection(payload);
        showToast('Colección creada con éxito');
      }

      (document.getElementById('modal-collection') as HTMLDialogElement | null)?.close();
      await loadCollections();
    } catch (err: unknown) {
      const apiErr = err as {
        error?: {
          code?: string;
          message?: string;
          details?: Array<{ field?: string; message?: string }>;
        };
      };
      if (errorMsg) {
        if (apiErr?.error?.code === 'slug_taken') {
          errorMsg.textContent = 'El slug ingresado ya está en uso. Por favor elige otro identificador.';
        } else if (apiErr?.error?.code === 'launch_at_required') {
          errorMsg.textContent = 'Una colección publicada requiere fecha y hora de lanzamiento.';
        } else if (apiErr?.error?.code === 'validation_error' && apiErr.error.details?.length) {
          const first = apiErr.error.details[0];
          const detailText = first.field ? `${first.field}: ${first.message || ''}`.trim() : first.message;
          errorMsg.textContent = detailText
            ? `${apiErr.error.message || 'La solicitud no es válida.'} (${detailText})`
            : apiErr.error.message || 'La solicitud no es válida.';
        } else {
          errorMsg.textContent = apiErr?.error?.message || 'Ocurrió un error al guardar la colección.';
        }
        errorMsg.classList.remove('hidden');
      }
    }
  });
}
