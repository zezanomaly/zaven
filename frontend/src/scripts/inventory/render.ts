import { escapeHtml } from '../../lib/html';
import type { InventoryLevel, InventoryMovement, MovementReason } from '../../types/inventory';
import {
  getAllLevels,
  getActiveLevel,
  setActiveLevel,
} from './state';

export function formatReason(reason: MovementReason): string {
  switch (reason) {
    case 'initial_stock': return 'Inventario Inicial';
    case 'restock': return 'Reabastecimiento Taller';
    case 'adjustment': return 'Ajuste Físico';
    case 'write_off': return 'Baja / Merma';
    case 'cart_confirm': return 'Confirmación Pedido';
    case 'cart_cancel': return 'Reintegro Cancelación';
    default: return reason;
  }
}

export function resolveProductTitle(level: Partial<InventoryLevel>): string {
  return level.product_title || level.product_name || 'Prenda';
}

export function renderLevelRow(level: InventoryLevel): string {
  let badgeClass = 'badge-success';
  let badgeLabel = 'Normal';
  if (level.on_hand === 0) {
    badgeClass = 'badge-danger';
    badgeLabel = 'Agotado';
  } else if (level.on_hand <= level.low_stock_threshold) {
    badgeClass = 'badge-warning';
    badgeLabel = 'Stock Crítico';
  }

  const isCritical = level.on_hand <= level.low_stock_threshold;
  const title = resolveProductTitle(level);
  const variantIdAttr = level.variant_id !== undefined && level.variant_id !== null ? String(level.variant_id) : '';

  return `
    <tr>
      <td>
        <code style="font-weight: 700; color: ${isCritical ? 'var(--color-action-text, var(--color-naranja))' : 'var(--color-marfil)'}; font-family: monospace;">
          ${escapeHtml(level.sku)}
        </code>
      </td>
      <td>
        <div style="font-weight: 700; color: var(--color-marfil);">${escapeHtml(title)}</div>
      </td>
      <td>
        <span>${escapeHtml(level.color_code || '')} / <strong>${escapeHtml(level.size_code || '')}</strong></span>
      </td>
      <td>
        <span style="font-size: 1rem; font-weight: 700; color: ${isCritical ? 'var(--color-action-text, var(--color-naranja))' : 'var(--color-marfil)'};">
          ${level.on_hand} un.
        </span>
      </td>
      <td>${level.low_stock_threshold} un.</td>
      <td>
        <span class="badge ${badgeClass}">
          ${badgeLabel}
        </span>
      </td>
      <td style="text-align: right;">
        <button type="button" class="btn btn-secondary btn-sm btn-open-mov" data-variant-id="${escapeHtml(variantIdAttr)}" data-sku="${escapeHtml(level.sku)}" data-tooltip="Registrar ajuste de inventario para esta variante">
          + Movimiento
        </button>
      </td>
    </tr>
  `;
}

export function renderMovementRow(m: InventoryMovement): string {
  const dateFormatted = new Date(m.created_at).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
  const isPositive = m.quantity_delta > 0;
  const sign = isPositive ? '+' : '';

  return `
    <tr>
      <td style="color: var(--color-gris-300); font-size: 0.8125rem;">${dateFormatted}</td>
      <td>
        <code style="font-family: monospace; color: var(--color-marfil);">${escapeHtml(m.sku)}</code>
      </td>
      <td>
        <span style="font-size: 0.8125rem;">${formatReason(m.reason)}</span>
      </td>
      <td style="font-weight: 700; color: ${isPositive ? 'var(--color-exito)' : 'var(--color-action-text, var(--color-naranja))'};">
        ${sign}${m.quantity_delta} un.
      </td>
      <td style="font-size: 0.8125rem; color: var(--color-gris-300);">${escapeHtml(m.created_by)}</td>
      <td style="font-size: 0.8125rem; color: var(--color-gris-200);">${escapeHtml(m.notes || '—')}</td>
    </tr>
  `;
}

export function renderLevelsTable(levels: InventoryLevel[]): void {
  const tbody = document.getElementById('inventory-levels-body');
  if (!tbody) return;

  if (levels.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          No se encontraron variantes de inventario registradas.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = levels.map(renderLevelRow).join('');
}

export function renderMovementsTable(movements: InventoryMovement[]): void {
  const tbody = document.getElementById('inventory-movements-body');
  if (!tbody) return;

  if (movements.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          El libro mayor no registra movimientos aún.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = movements.map(renderMovementRow).join('');
}

export function calculateProjectedStock(currentStock: number, delta: number): number {
  return currentStock + delta;
}

export function validateMovementInput(
  delta: number,
  currentStock: number,
  reason: string
): { valid: boolean; error?: string } {
  if (!delta || delta === 0 || Number.isNaN(delta)) {
    return { valid: false, error: 'La variación de unidades no puede ser igual a 0.' };
  }
  if (calculateProjectedStock(currentStock, delta) < 0) {
    return {
      valid: false,
      error: 'Rechazado: La baja solicitada excede las existencias físicas en bodega.'
    };
  }
  if (!reason || !reason.trim()) {
    return { valid: false, error: 'Debe seleccionar un motivo contable justificado.' };
  }
  if ((reason === 'initial_stock' || reason === 'restock') && delta < 0) {
    return { valid: false, error: 'El motivo seleccionado exige una variación positiva (ingreso).' };
  }
  if (reason === 'write_off' && delta > 0) {
    return { valid: false, error: 'El motivo de baja o merma exige una variación negativa (salida).' };
  }
  return { valid: true };
}

export function updateProjectedStock(delta: number): void {
  const projectedEl = document.getElementById('mov-projected-stock');
  if (!projectedEl) return;

  const activeLevel = getActiveLevel();
  if (!activeLevel) {
    projectedEl.textContent = '-- un.';
    projectedEl.classList.remove('positive', 'negative');
    return;
  }

  const current = activeLevel.on_hand;
  const projected = calculateProjectedStock(current, delta);

  projectedEl.classList.remove('positive', 'negative');

  if (projected < 0) {
    projectedEl.classList.add('negative');
    projectedEl.textContent = `${projected} un. (¡Stock insuficiente!)`;
  } else {
    projectedEl.classList.add('positive');
    projectedEl.textContent = `${projected} un.`;
  }
}

export function applyVariantContextToModal(level: InventoryLevel | null): void {
  const variantIdInput = document.getElementById('mov-variant-id') as HTMLInputElement | null;
  const skuEl = document.getElementById('mov-sku-display');
  const titleEl = document.getElementById('mov-title-display');
  const stockEl = document.getElementById('mov-current-stock-display');
  const errorMsg = document.getElementById('modal-movement-error');
  const deltaInput = document.getElementById('mov-delta') as HTMLInputElement | null;

  if (level) {
    setActiveLevel(level);
    if (variantIdInput) {
      variantIdInput.value = level.variant_id !== undefined && level.variant_id !== null ? String(level.variant_id) : '';
    }
    if (skuEl) skuEl.textContent = level.sku;
    if (titleEl) {
      const title = resolveProductTitle(level);
      titleEl.textContent = `${title} (${level.color_code || '—'} / ${level.size_code || '—'})`;
    }
    if (stockEl) stockEl.textContent = `${level.on_hand} un.`;
    if (errorMsg) errorMsg.classList.add('hidden');
  } else {
    setActiveLevel(null);
    if (variantIdInput) variantIdInput.value = '';
    if (skuEl) skuEl.textContent = 'Selecciona una variante';
    if (titleEl) titleEl.textContent = '--';
    if (stockEl) stockEl.textContent = '-- un.';
  }

  const currentDelta = Number(deltaInput?.value) || 0;
  updateProjectedStock(currentDelta);
}

export function openMovementModal(level: InventoryLevel | null): void {
  const modal = document.getElementById('modal-movement') as HTMLDialogElement | null;
  const form = document.getElementById('form-movement') as HTMLFormElement | null;
  const errorMsg = document.getElementById('modal-movement-error');
  const variantSelectGroup = document.getElementById('mov-variant-select-group');
  const variantSelect = document.getElementById('mov-variant-select') as HTMLSelectElement | null;

  if (form) form.reset();
  if (errorMsg) {
    errorMsg.textContent = '';
    errorMsg.classList.add('hidden');
  }

  if (variantSelect) {
    const levelsToRender = [...getAllLevels()];
    if (level && !levelsToRender.some(l => l.variant_id === level.variant_id && l.sku === level.sku)) {
      levelsToRender.push(level);
    }
    variantSelect.innerHTML = '<option value="">Selecciona una variante...</option>' +
      levelsToRender
        .sort((a, b) => a.sku.localeCompare(b.sku))
        .map(l => {
          const val = l.variant_id !== undefined && l.variant_id !== null ? String(l.variant_id) : l.sku;
          const title = resolveProductTitle(l);
          const colorSize = [l.color_code, l.size_code].filter(Boolean).join(' / ');
          const suffix = colorSize ? ` [${escapeHtml(colorSize)}]` : '';
          return `<option value="${escapeHtml(val)}" data-sku="${escapeHtml(l.sku)}">${escapeHtml(l.sku)} - ${escapeHtml(title)}${suffix} (${l.on_hand} un.)</option>`;
        })
        .join('');
  }

  if (level) {
    if (variantSelectGroup) variantSelectGroup.classList.add('hidden');
    if (variantSelect) {
      variantSelect.value = level.variant_id !== undefined && level.variant_id !== null ? String(level.variant_id) : level.sku;
    }
    applyVariantContextToModal(level);
  } else {
    if (variantSelectGroup) variantSelectGroup.classList.remove('hidden');
    if (variantSelect) {
      variantSelect.value = '';
    }
    applyVariantContextToModal(null);
  }

  updateProjectedStock(0);
  modal?.showModal();
}
