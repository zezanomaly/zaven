import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import type { ColorCreateInput, ColorPatchInput } from '../../types/catalog';
import type { ApiResponseError } from '../../types/api';
import {
  getColorsList,
  setColorsList,
  getEditingColorCode,
} from './state';
import {
  normalizeHex,
  validateColorInput,
  renderFilteredColors,
  openColorModal,
  closeColorModal,
} from './render';

export async function loadColors(): Promise<void> {
  const loadingState = document.getElementById('colors-loading');
  const emptyState = document.getElementById('colors-empty');

  if (loadingState) loadingState.classList.remove('hidden');
  if (emptyState) emptyState.classList.add('hidden');

  try {
    const colors = await api.getColors();
    setColorsList(colors);
    renderFilteredColors();
  } catch (err: unknown) {
    console.error('Error al cargar colores:', err);
    showToast('No fue posible cargar el catálogo de colores.', true);
  } finally {
    if (loadingState) loadingState.classList.add('hidden');
  }
}

export async function handleSaveColor(e: Event): Promise<void> {
  e.preventDefault();
  const codeInput = document.getElementById('input-color-code') as HTMLInputElement | null;
  const nameInput = document.getElementById('input-color-name') as HTMLInputElement | null;
  const hexInput = document.getElementById('input-color-hex') as HTMLInputElement | null;
  const errorEl = document.getElementById('modal-color-error');
  const submitBtn = document.getElementById('btn-save-color') as HTMLButtonElement | null;

  const code = (codeInput?.value || '').trim().toUpperCase();
  const name = (nameInput?.value || '').trim();
  const hex = normalizeHex(hexInput?.value || '');
  const editingColorCode = getEditingColorCode();

  const validation = validateColorInput({
    code: editingColorCode ? undefined : code,
    name,
    hex_code: hex
  });

  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0];
    if (errorEl) {
      errorEl.textContent = firstErr;
      errorEl.classList.remove('hidden');
    }
    return;
  }

  if (submitBtn) submitBtn.disabled = true;

  try {
    if (editingColorCode) {
      const updates: ColorPatchInput = {
        name,
        hex_code: hex
      };
      await api.updateColor(editingColorCode, updates);
      showToast(`Color ${editingColorCode} actualizado exitosamente.`);
    } else {
      const payload: ColorCreateInput = {
        code,
        name,
        hex_code: hex
      };
      await api.createColor(payload);
      showToast(`Color ${code} creado exitosamente.`);
    }

    closeColorModal();
    await loadColors();
  } catch (err: unknown) {
    const apiErr = err as ApiResponseError;
    const msg = apiErr?.error?.message || 'Error al guardar el color.';
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

export async function handleToggleColorStatus(code: string, currentStatus: boolean): Promise<void> {
  try {
    const updated = await api.updateColor(code, { is_active: !currentStatus });
    const actionWord = updated.is_active ? 'activado' : 'inactivado';
    showToast(`Color ${code} ${actionWord} exitosamente.`);
    await loadColors();
  } catch (err: unknown) {
    const apiErr = err as ApiResponseError;
    showToast(apiErr?.error?.message || 'No se pudo cambiar el estado del color.', true);
  }
}

export async function handleDeleteColor(code: string): Promise<void> {
  const confirmed = window.confirm(`¿Estás seguro de que deseas eliminar permanentemente el color ${code}? Esta acción es irreversible.`);
  if (!confirmed) return;

  try {
    await api.deleteColor(code);
    showToast(`Color ${code} eliminado permanentemente.`);
    await loadColors();
  } catch (err: unknown) {
    const apiErr = err as ApiResponseError;
    if (apiErr?.error?.code === 'color_has_dependencies') {
      showToast('No se puede eliminar el color porque está vinculado a variantes o imágenes existentes. Inactívelo en su lugar.', true);
    } else {
      showToast(apiErr?.error?.message || 'No fue posible eliminar el color.', true);
    }
  }
}

export function initColorsPage(): void {
  const searchInput = document.getElementById('search-colors');
  const statusSelect = document.getElementById('filter-status');
  const btnNew = document.getElementById('btn-new-color');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnCancelModal = document.getElementById('btn-cancel-modal');
  const formColor = document.getElementById('form-color');
  const tableBody = document.getElementById('colors-table-body');
  const hexInput = document.getElementById('input-color-hex') as HTMLInputElement | null;
  const pickerInput = document.getElementById('input-color-picker') as HTMLInputElement | null;

  if (searchInput) {
    searchInput.addEventListener('input', () => renderFilteredColors());
  }

  if (statusSelect) {
    statusSelect.addEventListener('change', () => renderFilteredColors());
  }

  if (btnNew) {
    btnNew.addEventListener('click', () => openColorModal());
  }

  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', () => closeColorModal());
  }

  if (btnCancelModal) {
    btnCancelModal.addEventListener('click', () => closeColorModal());
  }

  if (formColor) {
    formColor.addEventListener('submit', handleSaveColor);
  }

  // Sincronizar input color picker y input text hex
  if (hexInput && pickerInput) {
    hexInput.addEventListener('input', () => {
      const val = normalizeHex(hexInput.value);
      if (/^#[0-9A-F]{6}$/.test(val)) {
        pickerInput.value = val;
      }
    });

    pickerInput.addEventListener('input', () => {
      hexInput.value = pickerInput.value.toUpperCase();
    });
  }

  // Delegación de eventos en la tabla
  if (tableBody) {
    tableBody.addEventListener('click', async (e: Event) => {
      const target = (e.target as HTMLElement).closest('button');
      if (!target) return;

      const code = target.dataset.code;
      if (!code) return;

      if (target.classList.contains('btn-toggle-color')) {
        const active = target.dataset.active === 'true';
        await handleToggleColorStatus(code, active);
      } else if (target.classList.contains('btn-edit-color')) {
        const color = getColorsList().find(c => c.code === code);
        if (color) openColorModal(color);
      } else if (target.classList.contains('btn-delete-color')) {
        await handleDeleteColor(code);
      }
    });
  }

  void loadColors();
}
