import { api } from '../../lib/api';
import { TableController } from '../../lib/table-controller';
import { showToast } from '../../lib/toast';
import type { InventoryLevel, InventoryMovement, MovementReason } from '../../types/inventory';
import {
  getAllLevels,
  setAllLevels,
  setAllMovements,
  getActiveLevel,
  setActiveLevel,
  getLevelsController,
  setLevelsController,
  getMovementsController,
  setMovementsController,
} from './state';
import {
  renderLevelRow,
  renderMovementRow,
  renderLevelsTable,
  renderMovementsTable,
  validateMovementInput,
  updateProjectedStock,
  openMovementModal,
  applyVariantContextToModal,
  resolveProductTitle,
} from './render';

let initCleanups: Array<() => void> = [];

function normalizeLevelRecord(raw: InventoryLevel): InventoryLevel {
  const onHand = Number(raw.on_hand ?? 0);
  const threshold = Number(raw.low_stock_threshold ?? 0);
  const title = resolveProductTitle(raw);
  return {
    ...raw,
    variant_id: raw.variant_id !== undefined && raw.variant_id !== null ? Number(raw.variant_id) : 0,
    sku: String(raw.sku || ''),
    on_hand: onHand,
    low_stock_threshold: threshold,
    is_low_stock: typeof raw.is_low_stock === 'boolean'
      ? raw.is_low_stock
      : (raw.availability_status ? raw.availability_status !== 'available' : onHand <= threshold),
    product_title: title,
    product_name: raw.product_name || title,
    color_code: raw.color_code || '',
    size_code: raw.size_code || '',
  };
}

export function findLevelByIdentifier(
  rawId?: string | number | null,
  rawSku?: string | null
): InventoryLevel | undefined {
  const all = getAllLevels();
  const strId = rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
  const numId = strId !== '' ? Number(strId) : NaN;
  if (!Number.isNaN(numId) && numId > 0) {
    const byId = all.find(l => Number(l.variant_id) === numId);
    if (byId) return byId;
  }
  const cleanSku = (rawSku || strId).trim();
  if (cleanSku && Number.isNaN(numId)) {
    return all.find(l => l.sku === cleanSku);
  }
  if (rawSku && rawSku.trim()) {
    return all.find(l => l.sku === rawSku.trim());
  }
  return undefined;
}

export function resolveInventoryErrorMessage(err: unknown): string {
  const apiErr = err as { error?: { code?: string; message?: string } };
  const code = apiErr?.error?.code;
  if (code === 'busy' || code === 'http_503') {
    return 'Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes.';
  }
  return 'Error de red: no fue posible comunicarse con el servidor.';
}

export async function loadInventory(): Promise<void> {
  const errorBanner = document.getElementById('inventory-error');
  const retryBtn = document.getElementById('btn-retry-inventory') as HTMLButtonElement | null;
  const searchInput = document.getElementById('input-search-sku') as HTMLInputElement | null;
  const errorSpan = errorBanner?.querySelector('.alert-body span') || errorBanner?.querySelector('span');

  if (errorBanner) errorBanner.classList.add('hidden');
  if (retryBtn) {
    retryBtn.disabled = true;
    retryBtn.textContent = 'Sincronizando...';
  }

  const levelsController = getLevelsController();
  const movementsController = getMovementsController();
  levelsController?.setLoading(true);
  movementsController?.setLoading(true);

  try {
    const [rawLevels, movements] = await Promise.all([
      api.getInventoryLevels(),
      api.getMovements()
    ]);

    const levels = (rawLevels || []).map(normalizeLevelRecord);

    setAllLevels(levels);
    setAllMovements(movements);

    if (levelsController) {
      levelsController.setData(levels);
    } else {
      const filterQuery = searchInput?.value.toLowerCase().trim() || '';
      if (filterQuery) {
        const filtered = levels.filter(l => {
          const title = resolveProductTitle(l).toLowerCase();
          return l.sku.toLowerCase().includes(filterQuery) || title.includes(filterQuery);
        });
        renderLevelsTable(filtered);
      } else {
        renderLevelsTable(levels);
      }
    }

    if (movementsController) {
      movementsController.setData(movements);
    } else {
      renderMovementsTable(movements);
    }
  } catch (err: unknown) {
    const message = resolveInventoryErrorMessage(err);
    if (errorBanner) {
      if (errorSpan) {
        errorSpan.textContent = message;
      }
      errorBanner.classList.remove('hidden');
    }
    levelsController?.setError(message);
    movementsController?.setError(message);
  } finally {
    if (retryBtn) {
      retryBtn.disabled = false;
      retryBtn.textContent = 'Reintentar';
    }
  }
}

export function init(): void {
  initCleanups.forEach(fn => fn());
  initCleanups = [];
  getLevelsController()?.destroy();
  getMovementsController()?.destroy();

  const levelsTable = document.querySelector<HTMLTableElement>('#table-inventory-levels table, #table-inventory-levels .admin-data-table');
  const levelsTbody = document.getElementById('inventory-levels-body') as HTMLTableSectionElement | null;
  const levelsPagination = document.getElementById('inventory-levels-pagination');
  const searchInput = document.getElementById('input-search-sku') as HTMLInputElement | null;

  const levelsController = new TableController<InventoryLevel>({
    tableElement: levelsTable,
    tbodyElement: levelsTbody,
    paginationContainer: levelsPagination,
    searchInput,
    sortableColumns: {
      sku: (a, b, dir) => {
        const res = a.sku.localeCompare(b.sku);
        return dir === 'asc' ? res : -res;
      },
      stock: (a, b, dir) => {
        const res = a.on_hand - b.on_hand;
        return dir === 'asc' ? res : -res;
      },
    },
    searchPredicate: (l, q) => {
      const query = q.toLowerCase();
      const title = resolveProductTitle(l).toLowerCase();
      return l.sku.toLowerCase().includes(query) || title.includes(query);
    },
    rowRenderer: renderLevelRow,
    onRetry: loadInventory,
    syncWithUrl: true,
  });

  const movementsTable = document.querySelector<HTMLTableElement>('#table-inventory-movements table, #table-inventory-movements .admin-data-table');
  const movementsTbody = document.getElementById('inventory-movements-body') as HTMLTableSectionElement | null;
  const movementsPagination = document.getElementById('inventory-movements-pagination');

  const movementsController = new TableController<InventoryMovement>({
    tableElement: movementsTable,
    tbodyElement: movementsTbody,
    paginationContainer: movementsPagination,
    sortableColumns: {
      date: (a, b, dir) => {
        const res = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return dir === 'asc' ? res : -res;
      },
      sku: (a, b, dir) => {
        const res = a.sku.localeCompare(b.sku);
        return dir === 'asc' ? res : -res;
      },
      delta: (a, b, dir) => {
        const res = a.quantity_delta - b.quantity_delta;
        return dir === 'asc' ? res : -res;
      },
    },
    rowRenderer: renderMovementRow,
    onRetry: loadInventory,
  });

  setLevelsController(levelsController);
  setMovementsController(movementsController);

  loadInventory();

  const retryBtn = document.getElementById('btn-retry-inventory');
  if (retryBtn) {
    retryBtn.addEventListener('click', loadInventory);
    initCleanups.push(() => retryBtn.removeEventListener('click', loadInventory));
  }

  // Selector desplegable de variante en modal global
  const variantSelect = document.getElementById('mov-variant-select') as HTMLSelectElement | null;
  const onVariantSelectChange = (e: Event) => {
    const selectEl = e.target as HTMLSelectElement;
    const rawVal = selectEl.value;
    if (!rawVal) {
      applyVariantContextToModal(null);
      return;
    }
    const found = findLevelByIdentifier(rawVal);
    applyVariantContextToModal(found || null);
  };
  if (variantSelect) {
    variantSelect.addEventListener('change', onVariantSelectChange);
    initCleanups.push(() => variantSelect.removeEventListener('change', onVariantSelectChange));
  }

  // Delegación de eventos para apertura de modales (cabecera + filas)
  const onDocumentClick = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('#btn-open-create-movement')) {
      openMovementModal(null);
      return;
    }
    const rowBtn = target.closest('.btn-open-mov') as HTMLElement | null;
    if (rowBtn) {
      const varIdAttr = rowBtn.getAttribute('data-variant-id');
      const skuAttr = rowBtn.getAttribute('data-sku');
      const found = findLevelByIdentifier(varIdAttr, skuAttr);
      if (found) {
        openMovementModal(found);
      }
    }
  };
  document.addEventListener('click', onDocumentClick);
  initCleanups.push(() => document.removeEventListener('click', onDocumentClick));

  // Cálculo reactivo de saldo proyectado
  const deltaInput = document.getElementById('mov-delta');
  const onDeltaInput = (e: Event) => {
    const val = Number((e.target as HTMLInputElement).value) || 0;
    updateProjectedStock(val);
  };
  if (deltaInput) {
    deltaInput.addEventListener('input', onDeltaInput);
    initCleanups.push(() => deltaInput.removeEventListener('input', onDeltaInput));
  }

  const modal = document.getElementById('modal-movement') as HTMLDialogElement | null;
  const form = document.getElementById('form-movement') as HTMLFormElement | null;

  const resetModalState = () => {
    if (form) form.reset();
    const errorMsg = document.getElementById('modal-movement-error');
    if (errorMsg) {
      errorMsg.textContent = '';
      errorMsg.classList.add('hidden');
    }
    applyVariantContextToModal(null);
  };

  if (modal) {
    modal.addEventListener('close', resetModalState);
    initCleanups.push(() => modal.removeEventListener('close', resetModalState));
  }

  const cancelBtn = document.getElementById('btn-cancel-movement');
  const onCancelClick = () => {
    resetModalState();
    modal?.close();
  };
  if (cancelBtn) {
    cancelBtn.addEventListener('click', onCancelClick);
    initCleanups.push(() => cancelBtn.removeEventListener('click', onCancelClick));
  }

  // Envío del movimiento con protección contra doble clic y validación estricta de variante
  let isSubmitting = false;
  const onFormSubmit = async (e: Event) => {
    e.preventDefault();
    if (isSubmitting) return;

    const errorMsg = document.getElementById('modal-movement-error');
    if (errorMsg) {
      errorMsg.textContent = '';
      errorMsg.classList.add('hidden');
    }

    const variantIdInput = document.getElementById('mov-variant-id') as HTMLInputElement | null;
    const selectEl = document.getElementById('mov-variant-select') as HTMLSelectElement | null;
    const variantSelectGroup = document.getElementById('mov-variant-select-group');
    const isSelectVisible = variantSelectGroup && !variantSelectGroup.classList.contains('hidden');

    const rawVariantId = variantIdInput?.value?.trim() || (isSelectVisible ? selectEl?.value?.trim() : '') || '';
    if (!rawVariantId) {
      if (errorMsg) {
        errorMsg.textContent = 'Debes seleccionar una variante para registrar el movimiento.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    const targetLevel = findLevelByIdentifier(rawVariantId);
    const activeLevel = getActiveLevel();
    const allLevels = getAllLevels();
    const resolvedLevel = targetLevel || (
      allLevels.length === 0 && activeLevel && String(activeLevel.variant_id) === rawVariantId
        ? activeLevel
        : undefined
    );

    if (!resolvedLevel || !resolvedLevel.variant_id || Number(resolvedLevel.variant_id) <= 0) {
      if (errorMsg) {
        errorMsg.textContent = 'La variante seleccionada no existe en el catálogo.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    setActiveLevel(resolvedLevel);
    const variantId = Number(resolvedLevel.variant_id);
    const delta = Number((document.getElementById('mov-delta') as HTMLInputElement)?.value);
    const reason = ((document.getElementById('mov-reason') as HTMLSelectElement)?.value || '') as MovementReason;
    const notes = ((document.getElementById('mov-notes') as HTMLTextAreaElement)?.value || '').trim();

    const currentStock = resolvedLevel.on_hand;
    const validation = validateMovementInput(delta, currentStock, reason);
    if (!validation.valid) {
      if (errorMsg) {
        errorMsg.textContent = validation.error || 'Datos inválidos.';
        errorMsg.classList.remove('hidden');
      }
      return;
    }

    const submitBtn = document.getElementById('btn-submit-movement') as HTMLButtonElement | null;
    const cancelButton = document.getElementById('btn-cancel-movement') as HTMLButtonElement | null;
    isSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    if (cancelButton) cancelButton.disabled = true;

    try {
      await api.createMovement({
        variant_id: variantId,
        quantity_delta: delta,
        reason,
        notes: notes || undefined
      });

      resetModalState();
      modal?.close();
      showToast('Movimiento asentado correctamente en el libro mayor.');
      await loadInventory();
    } catch (err: unknown) {
      const apiErr = err as { error?: { code?: string; message?: string } };
      if (errorMsg) {
        if (apiErr?.error?.code === 'insufficient_stock') {
          errorMsg.textContent = 'Rechazado (HTTP 409): La baja solicitada excede las existencias físicas en bodega.';
        } else {
          errorMsg.textContent = apiErr?.error?.message || 'Error al asentar el movimiento.';
        }
        errorMsg.classList.remove('hidden');
      }
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
      if (cancelButton) cancelButton.disabled = false;
    }
  };

  if (form) {
    form.addEventListener('submit', onFormSubmit);
    initCleanups.push(() => form.removeEventListener('submit', onFormSubmit));
  }
}
