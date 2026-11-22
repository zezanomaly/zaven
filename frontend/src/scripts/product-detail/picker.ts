import { escapeHtml } from '../../lib/html';
import { deriveSku } from '../../lib/sku';
import { showToast } from '../../lib/toast';
import type { Color } from '../../types/catalog';
import { getCurrentCode, getCurrentProduct } from './state';

export function renderColorSwatches(
  container: HTMLElement,
  colors: Color[],
  selectedCode?: string | null
): void {
  if (!container) return;
  container.innerHTML = colors.map(color => {
    const isSelected = selectedCode ? color.code === selectedCode : false;
    return `
      <button
        type="button"
        role="radio"
        class="color-swatch-btn ${isSelected ? 'is-selected' : ''}"
        data-color-code="${escapeHtml(color.code)}"
        data-color-name="${escapeHtml(color.name)}"
        data-hex-code="${escapeHtml(color.hex_code)}"
        aria-label="${escapeHtml(color.name)} (${escapeHtml(color.hex_code)})"
        aria-checked="${isSelected}"
        style="--swatch-color: ${escapeHtml(color.hex_code)};"
      >
        <span class="swatch-circle" style="background-color: ${escapeHtml(color.hex_code)};"></span>
      </button>
    `;
  }).join('');
}

export function selectColorInPicker(
  pickerId: string,
  color: Color
): void {
  const input = document.getElementById(pickerId) as HTMLInputElement | null;
  const label = document.getElementById(`${pickerId}-selected-label`);
  const container = document.getElementById(`${pickerId}-swatches`);
  const select = document.getElementById(`${pickerId}-select`) as HTMLSelectElement | null;

  if (input) {
    input.value = color.code;
    input.dataset.colorName = color.name;
    input.dataset.hexCode = color.hex_code;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  if (select && select.value !== color.code) {
    select.value = color.code;
  }

  if (label) {
    label.textContent = `${color.code} · ${color.name} (${color.hex_code})`;
  }

  if (container) {
    const btns = container.querySelectorAll('.color-swatch-btn');
    btns.forEach(b => {
      const btnCode = b.getAttribute('data-color-code');
      if (btnCode === color.code) {
        b.classList.add('is-selected');
        b.setAttribute('aria-checked', 'true');
      } else {
        b.classList.remove('is-selected');
        b.setAttribute('aria-checked', 'false');
      }
    });
  }
}

export function populatePickerSelectOptions(
  selectEl: HTMLSelectElement | null,
  colors: Color[],
  selectedCode?: string
): void {
  if (!selectEl) return;
  if (colors.length === 0) {
    selectEl.innerHTML = '<option value="" disabled selected>No hay colores activos disponibles</option>';
    return;
  }
  selectEl.innerHTML = `
    <option value="" disabled ${!selectedCode ? 'selected' : ''}>Selecciona un color...</option>
    ${colors.map(c => `
      <option value="${escapeHtml(c.code)}" ${selectedCode === c.code ? 'selected' : ''}>
        ${escapeHtml(c.code)} - ${escapeHtml(c.name)} (${escapeHtml(c.hex_code)})
      </option>
    `).join('')}
  `;
}

export function populateMediaColorOptions(
  selectEl: HTMLSelectElement | null,
  colors: Color[],
  selectedCode?: string
): void {
  if (!selectEl) return;
  if (colors.length === 0) {
    selectEl.innerHTML = '<option value="" disabled selected>No hay colores activos disponibles</option>';
    return;
  }

  const currentProduct = getCurrentProduct();
  const activeVariants = (currentProduct?.variants || []).filter(v => v.is_active);
  const activeVarColors = new Set(activeVariants.map(v => (v.color_code || '').trim().toUpperCase()).filter(Boolean));
  const coveredColors = new Set(
    (currentProduct?.media || [])
      .filter((m: any) => m.is_cover || m.role === 'cover')
      .map((m: any) => (m.color_code || '').trim().toUpperCase())
      .filter(Boolean)
  );

  // Priorizar colores que tienen variante activa en la prenda (MWG: js/copying-array-methods)
  const sortedColors = colors.toSorted((a, b) => {
    const aHasVar = activeVarColors.has(a.code.toUpperCase()) ? 0 : 1;
    const bHasVar = activeVarColors.has(b.code.toUpperCase()) ? 0 : 1;
    if (aHasVar !== bHasVar) return aHasVar - bHasVar;
    return a.name.localeCompare(b.name);
  });

  // Si no se especificó un color seleccionado, preferir el primer color activo sin portada, o el primer color con variante activa
  let effectiveSelected = selectedCode;
  if (!effectiveSelected && activeVarColors.size > 0) {
    const missingCoverColor = sortedColors.find(
      c => activeVarColors.has(c.code.toUpperCase()) && !coveredColors.has(c.code.toUpperCase())
    );
    const firstVarColor = sortedColors.find(c => activeVarColors.has(c.code.toUpperCase()));
    effectiveSelected = missingCoverColor?.code || firstVarColor?.code;
  }

  selectEl.innerHTML = sortedColors.map(c => {
    const codeUpper = c.code.toUpperCase();
    const isVarColor = activeVarColors.has(codeUpper);
    const hasCover = coveredColors.has(codeUpper);
    const suffix = isVarColor
      ? (hasCover ? ' · ★ Variante activa (Con portada)' : ' · ★ Variante activa (Falta portada)')
      : '';
    return `
    <option value="${escapeHtml(c.code)}" ${effectiveSelected === c.code ? 'selected' : ''}>
      ${escapeHtml(c.code)} (${escapeHtml(c.name)})${escapeHtml(suffix)}
    </option>
  `;
  }).join('');

  if (effectiveSelected && sortedColors.some(c => c.code === effectiveSelected)) {
    selectEl.value = effectiveSelected;
  }
}

export function updateSkuPreview(): void {
  const colorInput = document.getElementById('var-color-code') as HTMLInputElement | HTMLSelectElement | null;
  const sizeSelect = document.getElementById('var-size-code') as HTMLSelectElement | null;
  const skuPreview = document.getElementById('var-derived-sku-preview') as HTMLInputElement | null;
  const currentCode = getCurrentCode();

  if (colorInput && sizeSelect && skuPreview && currentCode) {
    const colorVal = colorInput.value?.trim();
    const sizeVal = sizeSelect.value?.trim();
    if (!colorVal || !sizeVal) {
      skuPreview.value = '';
      return;
    }
    try {
      const derived = deriveSku(currentCode, colorVal, sizeVal);
      skuPreview.value = derived;
    } catch {
      skuPreview.value = 'SKU Inválido';
    }
  }
}

export function resolveMediaPublicUrl(item: { public_url?: string | null; storage_key?: string | null; asset?: { public_url?: string } | null }): string {
  if (item.public_url) return item.public_url;
  if (item.asset?.public_url) return item.asset.public_url;
  const key = (item.storage_key || '').trim();
  if (!key) return '/assets/prototipo_zaven.jpeg';
  if (key.startsWith('http://') || key.startsWith('https://') || key.startsWith('/') || key.startsWith('data:')) {
    return key;
  }
  const proc = typeof globalThis !== 'undefined' ? (globalThis as any).process : undefined;
  const cloudName = proc?.env?.PUBLIC_CLOUDINARY_CLOUD_NAME ||
                    (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_CLOUDINARY_CLOUD_NAME) ||
                    'zaven_cloudinary';
  const cleanKey = key.replace(/^\/+/, '');
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto/${cleanKey}`;
}

export function formatAspectRatio(w?: number | null, h?: number | null): string {
  if (!w || !h || w <= 0 || h <= 0) return '';
  const ratio = w / h;
  if (Math.abs(ratio - 1.0) < 0.04) return '1:1';
  if (Math.abs(ratio - 0.75) < 0.04) return '3:4';
  if (Math.abs(ratio - 0.8) < 0.04) return '4:5';
  if (Math.abs(ratio - 0.667) < 0.04) return '2:3';
  if (Math.abs(ratio - 1.333) < 0.04) return '4:3';
  if (Math.abs(ratio - 1.777) < 0.04) return '16:9';
  return `${w}:${h}`;
}

export function showBannerAlert(containerId: string, message: string, type: 'danger' | 'warning' | 'info' = 'danger', retryFn?: () => void): void {
  const container = document.getElementById(containerId);
  if (!container) {
    showToast(message, type === 'danger' ? 'error' : 'warning');
    return;
  }
  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="alert alert-${type}" role="${type === 'danger' ? 'alert' : 'status'}" style="margin: 1rem 0; padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--color-${type}); background: var(--color-${type}-bg);">
      <p style="margin: 0; color: var(--color-text-primary);">${escapeHtml(message)}</p>
      ${retryFn ? `<button type="button" class="btn btn-secondary btn-sm" style="margin-top: 0.5rem;" id="${containerId}-retry">Reintentar</button>` : ''}
    </div>
  `;
  if (retryFn) {
    const retryBtn = document.getElementById(`${containerId}-retry`);
    retryBtn?.addEventListener('click', () => {
      container.classList.add('hidden');
      retryFn();
    });
  }
}
