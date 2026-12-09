import { api } from '../../lib/api';
import { escapeHtml } from '../../lib/html';
import { showToast } from '../../lib/toast';
import type { ReferenceCatalogSlug, ReferenceItem } from '../../types/catalog';
import {
  getCurrentProduct,
  setCurrentProduct,
  getCategories,
  setCategories,
  getFitTypes,
  setFitTypes,
  getPrintTechniques,
  setPrintTechniques,
  getFabricCompositions,
  setFabricCompositions,
} from './state';

export type CatalogUiState = 'loading' | 'success' | 'empty' | 'error';

export const CATALOG_META: Record<
  ReferenceCatalogSlug,
  {
    label: string;
    selectId: string;
    placeholder: string;
    getter: () => ReferenceItem[];
    setter: (items: ReferenceItem[]) => void;
    getSelectedFromProduct: (p: any) => number | string | null | undefined;
    setSelectedOnProduct: (p: any, item: ReferenceItem) => void;
  }
> = {
  'categories': {
    label: 'Categorías',
    selectId: 'detail-category',
    placeholder: '-- Seleccionar Categoría --',
    getter: getCategories,
    setter: setCategories,
    getSelectedFromProduct: (p) => p?.category_id ?? p?.category_code ?? p?.category,
    setSelectedOnProduct: (p, item) => {
      if (!p) return;
      p.category_id = item.id;
      p.category_code = item.code;
      p.category = item.name;
    },
  },
  'fit-types': {
    label: 'Cortes / Fit',
    selectId: 'detail-fit-type',
    placeholder: '-- Seleccionar Silueta --',
    getter: getFitTypes,
    setter: setFitTypes,
    getSelectedFromProduct: (p) => p?.fit_type_id ?? p?.fit_type_code,
    setSelectedOnProduct: (p, item) => {
      if (!p) return;
      p.fit_type_id = item.id;
      p.fit_type_code = item.code;
    },
  },
  'print-techniques': {
    label: 'Técnicas de Impresión Gráfica',
    selectId: 'detail-print-technique',
    placeholder: '-- Seleccionar Técnica --',
    getter: getPrintTechniques,
    setter: setPrintTechniques,
    getSelectedFromProduct: (p) => p?.print_technique_id ?? p?.print_technique_code,
    setSelectedOnProduct: (p, item) => {
      if (!p) return;
      p.print_technique_id = item.id;
      p.print_technique_code = item.code;
    },
  },
  'fabric-compositions': {
    label: 'Composiciones Textiles',
    selectId: 'detail-fabric-composition',
    placeholder: '-- Seleccionar Composición --',
    getter: getFabricCompositions,
    setter: setFabricCompositions,
    getSelectedFromProduct: (p) => p?.fabric_composition_id ?? p?.fabric_composition,
    setSelectedOnProduct: (p, item) => {
      if (!p) return;
      p.fabric_composition_id = item.id;
      p.fabric_composition = item.name;
    },
  },
};

export function generateReferenceCode(name: string): string {
  const clean = (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!clean) return '';
  const prefixed = /^[a-z]/.test(clean) ? clean : `cat_${clean}`;
  return prefixed.slice(0, 28);
}

export function populateReferenceSelect(
  selectEl: HTMLSelectElement | null,
  items: ReferenceItem[],
  selectedIdOrCode: number | string | null | undefined,
  placeholder: string
): void {
  if (!selectEl) return;

  const normalizedSelected = selectedIdOrCode !== null && selectedIdOrCode !== undefined
    ? String(selectedIdOrCode).trim().toLowerCase()
    : null;

  let html = `<option value="">${escapeHtml(placeholder)}</option>`;

  if (!items || items.length === 0) {
    selectEl.innerHTML = html;
    return;
  }

  let matchedValue: string | null = null;

  for (const item of items) {
    const isIdMatch = normalizedSelected !== null && String(item.id) === normalizedSelected;
    const isCodeMatch = normalizedSelected !== null && item.code.toLowerCase() === normalizedSelected;
    const isNameMatch = normalizedSelected !== null && item.name.trim().toLowerCase() === normalizedSelected;
    const isSelected = isIdMatch || isCodeMatch || isNameMatch;

    if (isSelected) {
      matchedValue = String(item.id);
    }

    if (item.is_active) {
      html += `<option value="${item.id}" ${isSelected ? 'selected' : ''}>${escapeHtml(item.name)}</option>`;
    } else {
      if (isSelected) {
        html += `<option value="${item.id}" selected>${escapeHtml(item.name)} [Inactivo]</option>`;
      } else {
        html += `<option value="${item.id}" disabled>${escapeHtml(item.name)} [Inactivo]</option>`;
      }
    }
  }

  selectEl.innerHTML = html;
  if (matchedValue !== null) {
    selectEl.value = matchedValue;
  }
}

export function renderCatalogStatus(
  selectEl: HTMLSelectElement | null,
  feedbackEl: HTMLElement | null,
  state: CatalogUiState,
  errorMessage?: string,
  onRetry?: () => void
): void {
  if (!selectEl) return;

  if (state === 'loading') {
    selectEl.disabled = true;
    if (feedbackEl) {
      feedbackEl.className = 'form-feedback info text-xs text-muted-foreground mt-1 flex items-center gap-1';
      feedbackEl.classList.remove('hidden');
      feedbackEl.setAttribute?.('role', 'status');
      feedbackEl.setAttribute?.('aria-live', 'polite');
      feedbackEl.innerHTML = `<span>⏳ Cargando opciones...</span>`;
    }
  } else if (state === 'success') {
    selectEl.disabled = false;
    if (feedbackEl) {
      feedbackEl.className = 'form-feedback hidden';
      feedbackEl.removeAttribute?.('role');
      if (typeof feedbackEl.replaceChildren === 'function') {
        feedbackEl.replaceChildren();
      } else {
        feedbackEl.innerHTML = '';
      }
    }
  } else if (state === 'empty') {
    selectEl.disabled = true;
    if (feedbackEl) {
      feedbackEl.className = 'form-feedback info text-xs text-muted-foreground mt-1';
      feedbackEl.classList.remove('hidden');
      feedbackEl.setAttribute?.('role', 'status');
      feedbackEl.setAttribute?.('aria-live', 'polite');
      feedbackEl.textContent = 'ℹ No hay opciones activas registradas en este catálogo.';
    }
  } else if (state === 'error') {
    selectEl.disabled = true;
    if (feedbackEl) {
      feedbackEl.className = 'form-feedback error text-xs text-destructive mt-1 flex items-center justify-between gap-2';
      feedbackEl.classList.remove('hidden');
      feedbackEl.setAttribute?.('role', 'alert');
      feedbackEl.setAttribute?.('aria-live', 'assertive');
      feedbackEl.innerHTML = `
        <span>⚠️ ${escapeHtml(errorMessage || 'Error al cargar catálogo.')}</span>
        <button type="button" class="btn-retry-catalog underline font-medium hover:text-foreground" style="min-height: var(--min-touch-target, 44px);">Reintentar</button>
      `;
      const retryBtn = feedbackEl.querySelector('.btn-retry-catalog');
      if (retryBtn && onRetry) {
        retryBtn.addEventListener('click', (e) => {
          e.preventDefault();
          onRetry();
        });
      }
    }
  }
}

let activeModalCatalog: ReferenceCatalogSlug = 'categories';

function syncSelectWithCatalog(slug: ReferenceCatalogSlug, forceSelectId?: number): void {
  const meta = CATALOG_META[slug];
  const selectEl = document.getElementById(meta.selectId) as HTMLSelectElement | null;
  if (!selectEl) return;

  const currentVal = forceSelectId !== undefined
    ? forceSelectId
    : (selectEl.value || meta.getSelectedFromProduct(getCurrentProduct()));
  const items = meta.getter();
  populateReferenceSelect(selectEl, items, currentVal, meta.placeholder);
}

function renderCatalogModalRows(slug: ReferenceCatalogSlug): void {
  const tbody = document.getElementById('ref-catalog-items-tbody');
  if (!tbody) return;
  const meta = CATALOG_META[slug];
  const items = meta.getter();

  if (!items || items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; padding: 1.25rem; color: var(--color-text-muted);">
          No hay registros en este catálogo. Añade el primero arriba.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = items.map(item => `
    <tr data-item-id="${item.id}">
      <td style="font-family: var(--font-family-mono); font-size: 0.78rem; color: var(--color-text-secondary);">
        <code>${escapeHtml(item.code)}</code>
      </td>
      <td>
        <input
          type="text"
          class="form-input ref-item-name-input"
          data-id="${item.id}"
          value="${escapeHtml(item.name)}"
          maxlength="80"
          style="padding: 0.35rem 0.5rem; font-size: 0.85rem;"
        />
      </td>
      <td>
        <button
          type="button"
          class="btn-toggle-ref-active badge ${item.is_active ? 'badge-published' : 'badge-archived'}"
          data-id="${item.id}"
          data-active="${item.is_active ? 'true' : 'false'}"
          style="cursor: pointer; border: none; font-size: 0.75rem; padding: 4px 8px;"
          title="Haz clic para activar o desactivar esta opción"
        >
          ${item.is_active ? 'Activo' : 'Inactivo'}
        </button>
      </td>
      <td style="text-align: right; white-space: nowrap;">
        <button
          type="button"
          class="btn btn-secondary btn-sm btn-save-ref-name"
          data-id="${item.id}"
          style="padding: 0.3rem 0.65rem; font-size: 0.78rem;"
        >
          Guardar nombre
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll<HTMLButtonElement>('.btn-save-ref-name').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const input = tbody.querySelector<HTMLInputElement>(`.ref-item-name-input[data-id="${id}"]`);
      const newName = (input?.value || '').trim();
      if (!newName) {
        showToast('El nombre no puede estar vacío.', 'warning');
        return;
      }
      btn.disabled = true;
      try {
        await api.patchReferenceItem(slug, id, { name: newName });
        const refreshed = await api.getReferenceCatalog(slug);
        meta.setter(refreshed);
        syncSelectWithCatalog(slug);
        renderCatalogModalRows(slug);
        showToast(`Opción "${newName}" actualizada en ${meta.label}.`, 'success');
      } catch (err: any) {
        const msg = err?.error?.message || err?.message || 'Error al actualizar el nombre.';
        showToast(msg, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  tbody.querySelectorAll<HTMLButtonElement>('.btn-toggle-ref-active').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const isActive = btn.dataset.active === 'true';
      btn.disabled = true;
      try {
        await api.patchReferenceItem(slug, id, { is_active: !isActive });
        const refreshed = await api.getReferenceCatalog(slug);
        meta.setter(refreshed);
        syncSelectWithCatalog(slug);
        renderCatalogModalRows(slug);
        showToast(`Estado actualizado a ${!isActive ? 'Activo' : 'Inactivo'}.`, 'success');
      } catch (err: any) {
        const msg = err?.error?.message || err?.message || 'Error al cambiar el estado.';
        showToast(msg, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });
}

export async function openReferenceCatalogModal(slug: ReferenceCatalogSlug): Promise<void> {
  activeModalCatalog = slug;
  const modal = document.getElementById('modal-reference-catalog') as HTMLDialogElement | null;
  const titleEl = document.getElementById('modal-ref-catalog-title');
  const errEl = document.getElementById('modal-ref-catalog-error');
  const nameInput = document.getElementById('ref-catalog-new-name') as HTMLInputElement | null;
  const codeInput = document.getElementById('ref-catalog-new-code') as HTMLInputElement | null;

  if (errEl) errEl.classList.add('hidden');
  if (nameInput) nameInput.value = '';
  if (codeInput) {
    codeInput.value = '';
    delete codeInput.dataset.manualEdit;
  }

  const meta = CATALOG_META[slug];
  if (titleEl) {
    titleEl.textContent = `Administrar Catálogo: ${meta.label}`;
  }

  document.querySelectorAll<HTMLButtonElement>('.ref-catalog-tab-btn').forEach(btn => {
    const match = btn.dataset.catalogTab === slug;
    btn.classList.toggle('active', match);
  });

  if (modal && typeof modal.showModal === 'function' && !modal.open) {
    modal.showModal();
  }

  try {
    const fresh = await api.getReferenceCatalog(slug);
    meta.setter(fresh);
    syncSelectWithCatalog(slug);
  } catch {
    // Usa elementos en caché si falla la red
  }
  renderCatalogModalRows(slug);
}

export function initReferenceCatalogModal(): void {
  const modal = document.getElementById('modal-reference-catalog') as HTMLDialogElement | null;
  if (!modal) return;

  document.querySelectorAll<HTMLButtonElement>('[data-manage-catalog]').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.manageCatalog as ReferenceCatalogSlug | undefined;
      if (slug && CATALOG_META[slug]) {
        openReferenceCatalogModal(slug);
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.ref-catalog-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.catalogTab as ReferenceCatalogSlug | undefined;
      if (slug && CATALOG_META[slug]) {
        openReferenceCatalogModal(slug);
      }
    });
  });

  document.getElementById('btn-close-ref-catalog-modal')?.addEventListener('click', () => {
    modal.close();
  });

  const nameInput = document.getElementById('ref-catalog-new-name') as HTMLInputElement | null;
  const codeInput = document.getElementById('ref-catalog-new-code') as HTMLInputElement | null;
  const formNew = document.getElementById('form-create-ref-catalog-item') as HTMLFormElement | null;
  const errEl = document.getElementById('modal-ref-catalog-error');

  codeInput?.addEventListener('input', () => {
    if (codeInput.value.trim()) {
      codeInput.dataset.manualEdit = 'true';
    } else {
      delete codeInput.dataset.manualEdit;
    }
  });

  nameInput?.addEventListener('input', () => {
    if (codeInput && !codeInput.dataset.manualEdit) {
      codeInput.value = generateReferenceCode(nameInput.value);
    }
  });

  formNew?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errEl) errEl.classList.add('hidden');

    const meta = CATALOG_META[activeModalCatalog];
    const cleanName = (nameInput?.value || '').trim();
    const cleanCode = ((codeInput?.value || '').trim().toLowerCase() || generateReferenceCode(cleanName));

    const showErr = (msg: string) => {
      if (errEl) {
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
      } else {
        showToast(msg, 'warning');
      }
    };

    if (!cleanName) {
      return showErr('El nombre comercial es obligatorio.');
    }
    if (!/^[a-z][a-z0-9_]{1,29}$/.test(cleanCode)) {
      return showErr('El código técnico debe iniciar con letra minúscula y contener entre 2 y 30 caracteres (letras, números o guión bajo).');
    }

    const submitBtn = document.getElementById('btn-submit-ref-catalog') as HTMLButtonElement | null;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const created = await api.createReferenceItem(activeModalCatalog, {
        code: cleanCode,
        name: cleanName,
        is_active: true,
        ...(activeModalCatalog === 'categories' ? { sort_order: meta.getter().length + 1 } : {}),
      });
      const refreshed = await api.getReferenceCatalog(activeModalCatalog);
      meta.setter(refreshed);

      const curProd = getCurrentProduct();
      if (curProd) {
        meta.setSelectedOnProduct(curProd, created);
        setCurrentProduct(curProd);
      }

      syncSelectWithCatalog(activeModalCatalog, created.id);
      renderCatalogModalRows(activeModalCatalog);

      if (nameInput) nameInput.value = '';
      if (codeInput) {
        codeInput.value = '';
        delete codeInput.dataset.manualEdit;
      }
      showToast(`"${created.name}" añadido y seleccionado en ${meta.label}.`, 'success');
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Error al registrar la nueva opción.';
      showErr(msg);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
