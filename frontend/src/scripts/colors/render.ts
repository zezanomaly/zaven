import { escapeHtml } from '../../lib/html';
import type { Color } from '../../types/catalog';
import {
  getColorsList,
  setEditingColorCode,
} from './state';

export function getColorStatusBadgeClass(isActive: boolean): string {
  return isActive ? 'badge-success' : 'badge-neutral';
}

export function getColorStatusLabel(isActive: boolean): string {
  return isActive ? 'Activo' : 'Inactivo';
}

export function normalizeHex(hex: string): string {
  if (!hex) return '';
  let cleaned = hex.trim().toUpperCase();
  if (!cleaned.startsWith('#')) {
    cleaned = '#' + cleaned;
  }
  return cleaned;
}

export function validateColorInput(input: { code?: string; name?: string; hex_code?: string }): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (input.code !== undefined) {
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,4}$/.test(code)) {
      errors.code = 'El código debe tener entre 2 y 4 caracteres alfanuméricos en mayúsculas (ej. NEG, MAR).';
    }
  }

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name || name.length > 60) {
      errors.name = 'El nombre comercial es obligatorio y debe tener como máximo 60 caracteres.';
    }
  }

  if (input.hex_code !== undefined) {
    const hex = normalizeHex(input.hex_code);
    if (!/^#[0-9A-F]{6}$/.test(hex)) {
      errors.hex_code = 'El código hexadecimal debe tener el formato estándar #RRGGBB (ej. #111110).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

export function filterColors(colors: Color[], query: string, statusFilter: string): Color[] {
  let result = [...colors];

  const q = query.trim().toLowerCase();
  if (q) {
    result = result.filter(c =>
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.hex_code.toLowerCase().includes(q)
    );
  }

  if (statusFilter === 'active') {
    result = result.filter(c => c.is_active);
  } else if (statusFilter === 'inactive') {
    result = result.filter(c => !c.is_active);
  }

  return result.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function renderColorSwatch(hexCode: string, name: string): string {
  const safeHex = escapeHtml(hexCode);
  const safeName = escapeHtml(name);
  return `
    <div class="color-swatch-container" style="display: flex; align-items: center; gap: 8px;">
      <span class="color-swatch-circle" style="display: inline-block; width: 28px; height: 28px; border-radius: 50%; background-color: ${safeHex}; border: 1px solid var(--color-border-subtle); flex-shrink: 0;" title="${safeName} (${safeHex})" aria-hidden="true"></span>
      <span class="color-hex-label" style="font-family: var(--font-family-mono); font-size: 0.85rem; color: var(--color-text-muted);">${safeHex}</span>
    </div>
  `;
}

export function renderColorRow(color: Color): string {
  const badgeClass = getColorStatusBadgeClass(color.is_active);
  const badgeLabel = getColorStatusLabel(color.is_active);
  const toggleLabel = color.is_active ? 'Inactivar' : 'Activar';
  const toggleClass = color.is_active ? 'btn-subtle' : 'btn-success-subtle';

  return `
    <tr data-code="${escapeHtml(color.code)}">
      <td>
        <span style="font-family: var(--font-family-mono); font-weight: 700; color: var(--color-text-heading);">${escapeHtml(color.code)}</span>
      </td>
      <td>
        <span style="font-weight: 500;">${escapeHtml(color.name)}</span>
      </td>
      <td>
        ${renderColorSwatch(color.hex_code, color.name)}
      </td>
      <td>
        <span class="badge ${badgeClass}">${badgeLabel}</span>
      </td>
      <td style="text-align: right;">
        <div style="display: inline-flex; gap: 6px; align-items: center;">
          <button type="button" class="btn btn-sm ${toggleClass} btn-toggle-color" data-code="${escapeHtml(color.code)}" data-active="${color.is_active}" title="${toggleLabel} color">
            ${toggleLabel}
          </button>
          <button type="button" class="btn btn-sm btn-subtle btn-edit-color" data-code="${escapeHtml(color.code)}" data-name="${escapeHtml(color.name)}" data-hex="${escapeHtml(color.hex_code)}" title="Editar color">
            Editar
          </button>
          <button type="button" class="btn btn-sm btn-danger-subtle btn-delete-color" data-code="${escapeHtml(color.code)}" title="Eliminar color">
            Eliminar
          </button>
        </div>
      </td>
    </tr>
  `;
}

export function renderFilteredColors(): void {
  const tableBody = document.getElementById('colors-table-body');
  const emptyState = document.getElementById('colors-empty');
  const searchInput = document.getElementById('search-colors') as HTMLInputElement | null;
  const statusSelect = document.getElementById('filter-status') as HTMLSelectElement | null;

  if (!tableBody) return;

  const query = searchInput?.value || '';
  const status = statusSelect?.value || 'all';

  const filtered = filterColors(getColorsList(), query, status);

  if (filtered.length === 0) {
    if (typeof tableBody.replaceChildren === 'function') {
      tableBody.replaceChildren();
    } else {
      tableBody.innerHTML = '';
    }
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');
  tableBody.innerHTML = filtered.map(renderColorRow).join('');
}

export function openColorModal(color?: Color): void {
  const modal = document.getElementById('modal-color');
  const modalTitle = document.getElementById('modal-color-title');
  const codeInput = document.getElementById('input-color-code') as HTMLInputElement | null;
  const nameInput = document.getElementById('input-color-name') as HTMLInputElement | null;
  const hexInput = document.getElementById('input-color-hex') as HTMLInputElement | null;
  const pickerInput = document.getElementById('input-color-picker') as HTMLInputElement | null;
  const errorEl = document.getElementById('modal-color-error');

  if (!modal) return;

  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }

  if (color) {
    setEditingColorCode(color.code);
    if (modalTitle) modalTitle.textContent = `Editar Color · ${color.code}`;
    if (codeInput) {
      codeInput.value = color.code;
      codeInput.disabled = true;
    }
    if (nameInput) nameInput.value = color.name;
    if (hexInput) hexInput.value = color.hex_code;
    if (pickerInput) pickerInput.value = color.hex_code;
  } else {
    setEditingColorCode(null);
    if (modalTitle) modalTitle.textContent = 'Nuevo Color';
    if (codeInput) {
      codeInput.value = '';
      codeInput.disabled = false;
    }
    if (nameInput) nameInput.value = '';
    if (hexInput) hexInput.value = '#111110';
    if (pickerInput) pickerInput.value = '#111110';
  }

  if (modal instanceof HTMLDialogElement) {
    if (!modal.open) modal.showModal();
  } else {
    modal.classList.remove('hidden');
  }
}

export function closeColorModal(): void {
  const modal = document.getElementById('modal-color');
  if (modal instanceof HTMLDialogElement) {
    modal.close();
  } else if (modal) {
    modal.classList.add('hidden');
  }
  setEditingColorCode(null);
}
