import { api } from '../../lib/api';
import { escapeHtml } from '../../lib/html';
import { showToast } from '../../lib/toast';
import type { ProductVariant } from '../../types/catalog';
import {
  getCurrentProduct,
  setCurrentProduct,
  getCurrentCollections,
  getCurrentSizeCharts,
  getCurrentCode,
  getCategories,
  getFitTypes,
  getPrintTechniques,
  getFabricCompositions,
  resolveInitialCareInstructions,
  getUserClearedCareInstructions,
} from './state';
import { populateReferenceSelect } from './catalogs';
import { renderMediaTab } from './media';

export { renderMediaTab };

export function renderNotFoundState(code: string): void {
  const notFoundEl = document.getElementById('product-not-found');
  const serviceErrEl = document.getElementById('product-service-error');
  const tabsNavEl = document.querySelector('.tabs-nav');
  const tabContentsEl = document.querySelector('.tab-contents');
  const headerActionsEl = document.querySelector('.header-actions');

  if (tabsNavEl) tabsNavEl.classList.add('hidden');
  if (tabContentsEl) tabContentsEl.classList.add('hidden');
  if (headerActionsEl) headerActionsEl.classList.add('hidden');
  if (serviceErrEl) serviceErrEl.classList.add('hidden');

  if (notFoundEl) {
    notFoundEl.classList.remove('hidden');
    notFoundEl.innerHTML = `
      <div class="alert alert-danger" style="margin: 2rem 0; padding: 1.5rem; border-radius: var(--radius-sm); border: 1px solid var(--color-error); background: var(--color-error-bg);">
        <h3 style="margin-top: 0; color: var(--color-error); font-family: var(--font-family-headings);">Prenda no encontrada</h3>
        <p style="color: var(--color-text-primary);">La prenda con código <code>${escapeHtml(code)}</code> no fue encontrada en el catálogo.</p>
        <div style="margin-top: 1rem;">
          <a href="/admin/products" class="btn btn-secondary">&larr; Volver al Catálogo</a>
        </div>
      </div>
    `;
  }
}

export function renderServiceErrorState(code: string, _error: unknown, retryFn?: () => void): void {
  const errorEl = document.getElementById('product-service-error');
  const notFoundEl = document.getElementById('product-not-found');
  const tabsNavEl = document.querySelector('.tabs-nav');
  const tabContentsEl = document.querySelector('.tab-contents');
  const headerActionsEl = document.querySelector('.header-actions');

  if (tabsNavEl) tabsNavEl.classList.add('hidden');
  if (tabContentsEl) tabContentsEl.classList.add('hidden');
  if (headerActionsEl) headerActionsEl.classList.add('hidden');
  if (notFoundEl) notFoundEl.classList.add('hidden');

  if (errorEl) {
    errorEl.classList.remove('hidden');
    errorEl.innerHTML = `
      <div class="alert alert-warning" role="alert" style="margin: 2rem 0; padding: 1.5rem; border-radius: var(--radius-sm); border: 1px solid var(--color-warning); background: var(--color-warning-bg);">
        <h3 style="margin-top: 0; font-family: var(--font-family-headings); color: var(--color-warning);">Error de comunicación con el servicio</h3>
        <p style="color: var(--color-text-primary);">No fue posible recuperar los datos de la prenda con código <code>${escapeHtml(code)}</code> debido a una incidencia temporal de red o del servidor.</p>
        <div style="margin-top: 1rem; display: flex; gap: 0.75rem;">
          <button type="button" id="btn-retry-service" class="btn btn-primary">Reintentar consulta</button>
          <a href="/admin/products" class="btn btn-secondary">&larr; Volver al Catálogo</a>
        </div>
      </div>
    `;

    const retryBtn = document.getElementById('btn-retry-service');
    if (retryBtn && retryFn) {
      retryBtn.addEventListener('click', () => {
        errorEl.classList.add('hidden');
        if (tabsNavEl) tabsNavEl.classList.remove('hidden');
        if (tabContentsEl) tabContentsEl.classList.remove('hidden');
        if (headerActionsEl) headerActionsEl.classList.remove('hidden');
        retryFn();
      });
    }
  }
}

export function renderReadinessSummary(options?: {
  refreshFailed?: boolean;
  onRetryAudit?: () => void;
}): void {
  const currentProduct = getCurrentProduct();
  const readinessEl = document.getElementById('product-readiness-summary');
  const publishBtn = document.getElementById('btn-publish-flow') as HTMLAnchorElement | null;

  if (!currentProduct) return;

  const issues = Array.isArray((currentProduct as any).issues) ? ((currentProduct as any).issues as string[]) : [];
  const isPublishable = Boolean((currentProduct as any).is_publishable) && issues.length === 0;

  if (publishBtn) {
    publishBtn.setAttribute('aria-disabled', isPublishable ? 'false' : 'true');
    if (publishBtn.classList && typeof publishBtn.classList.toggle === 'function') {
      publishBtn.classList.toggle('is-publish-ready', isPublishable);
      publishBtn.classList.toggle('is-publish-blocked', !isPublishable);
    }
  }

  if (!readinessEl) return;

  if (options?.refreshFailed) {
    readinessEl.innerHTML = `
      <span>Datos generales guardados. No fue posible actualizar la auditoría en este instante.</span>
      <button type="button" id="btn-retry-audit" class="btn-inline-manage" style="margin-left: 0.5rem; min-height: var(--min-touch-target, 44px);">Reintentar auditoría</button>
    `;
    const retryAuditBtn = readinessEl.querySelector('#btn-retry-audit') as HTMLButtonElement | null;
    if (retryAuditBtn && options.onRetryAudit) {
      retryAuditBtn.addEventListener('click', (e) => {
        e.preventDefault();
        options.onRetryAudit?.();
      });
    }
    return;
  }

  if (isPublishable) {
    readinessEl.innerHTML = `<span class="badge badge-published">Lista para publicar · Auditoría aprobada</span>`;
  } else if (issues.length > 0) {
    const itemsText = issues.map((item) => escapeHtml(item)).join(' · ');
    readinessEl.innerHTML = `<span class="badge badge-draft">Pendiente de auditoría (${issues.length}): ${itemsText}</span>`;
  } else {
    readinessEl.innerHTML = '';
  }
}

export function renderHeader(): void {
  const currentProduct = getCurrentProduct();
  if (!currentProduct) return;

  const currentCollections = getCurrentCollections();
  const titleEl = document.getElementById('header-product-title');
  const codeEl = document.getElementById('header-product-code');
  const statusEl = document.getElementById('product-status-badge');
  const colEl = document.getElementById('product-collection-badge');
  const publishBtn = document.getElementById('btn-publish-flow') as HTMLAnchorElement | null;

  if (titleEl) titleEl.textContent = currentProduct.title;
  if (codeEl) codeEl.textContent = currentProduct.code;

  if (statusEl) {
    statusEl.textContent = currentProduct.status.toUpperCase();
    statusEl.className = `badge badge-${currentProduct.status}`;
  }

  const col = currentCollections.find(c =>
    (currentProduct?.collection_id !== undefined && currentProduct?.collection_id !== null && Number(c.id) === Number(currentProduct.collection_id)) ||
    Boolean((currentProduct as any)?.collection_slug && c.slug === (currentProduct as any).collection_slug)
  );
  if (colEl) {
    colEl.textContent = col
      ? (col.title || (col as any).name)
      : ((currentProduct as any)?.collection_slug || 'Sin colección');
  }

  if (publishBtn) {
    publishBtn.href = `/admin/products/publish?code=${currentProduct.code}`;
  }

  renderReadinessSummary();
}

export function populateDatosTab(): void {
  const currentProduct = getCurrentProduct();
  if (!currentProduct) return;

  const currentCollections = getCurrentCollections();
  const titleInput = document.getElementById('detail-title') as HTMLInputElement | null;
  const priceInput = document.getElementById('detail-price') as HTMLInputElement | null;
  const catSelect = document.getElementById('detail-category') as HTMLSelectElement | null;
  const colSelect = document.getElementById('detail-collection') as HTMLSelectElement | null;
  const descInput = document.getElementById('detail-description') as HTMLTextAreaElement | null;

  const fitSelect = document.getElementById('detail-fit-type') as HTMLSelectElement | null;
  const printSelect = document.getElementById('detail-print-technique') as HTMLSelectElement | null;
  const fabricSelect = document.getElementById('detail-fabric-composition') as HTMLSelectElement | null;
  const weightInput = document.getElementById('detail-fabric-weight') as HTMLInputElement | null;
  const careInput = document.getElementById('detail-care') as HTMLTextAreaElement | null;
  const verifiedCheck = document.getElementById('detail-specs-verified') as HTMLInputElement | null;
  const verifiedBadge = document.getElementById('detail-specs-verified-at');

  if (titleInput) titleInput.value = currentProduct.title;
  if (priceInput) priceInput.value = currentProduct.price_cop !== null && currentProduct.price_cop !== undefined ? String(currentProduct.price_cop) : '';
  if (descInput) descInput.value = currentProduct.description || '';

  const categories = getCategories();
  const fitTypes = getFitTypes();
  const printTechniques = getPrintTechniques();
  const fabricCompositions = getFabricCompositions();

  if (catSelect) {
    if (categories.length > 0) {
      populateReferenceSelect(
        catSelect,
        categories,
        currentProduct.category_id ?? currentProduct.category,
        '-- Seleccionar Categoría --'
      );
    } else if (currentProduct.category) {
      catSelect.value = currentProduct.category;
    }
  }

  if (colSelect) {
    const matchedCol = currentCollections.find(c =>
      (currentProduct?.collection_id !== undefined && currentProduct?.collection_id !== null && Number(c.id) === Number(currentProduct.collection_id)) ||
      Boolean((currentProduct as any)?.collection_slug && c.slug === (currentProduct as any).collection_slug)
    );
    const activeColId = matchedCol
      ? Number(matchedCol.id)
      : (currentProduct?.collection_id !== undefined && currentProduct?.collection_id !== null
        ? Number(currentProduct.collection_id)
        : null);
    colSelect.innerHTML = currentCollections.map(c => `
      <option value="${c.id}" ${activeColId !== null && Number(c.id) === activeColId ? 'selected' : ''}>
        ${escapeHtml(c.title || (c as any).name || '')}
      </option>
    `).join('');
    if (activeColId !== null && currentCollections.some(c => Number(c.id) === activeColId)) {
      colSelect.value = String(activeColId);
    }
  }

  if (fitSelect) {
    if (fitTypes.length > 0) {
      populateReferenceSelect(
        fitSelect,
        fitTypes,
        currentProduct.fit_type_id ?? currentProduct.fit_type_code,
        '-- Seleccionar Silueta --'
      );
    } else if (currentProduct.fit_type_code) {
      fitSelect.value = currentProduct.fit_type_code;
    }
  }

  if (printSelect) {
    if (printTechniques.length > 0) {
      populateReferenceSelect(
        printSelect,
        printTechniques,
        currentProduct.print_technique_id ?? currentProduct.print_technique_code,
        '-- Seleccionar Técnica --'
      );
    } else if (currentProduct.print_technique_code) {
      printSelect.value = currentProduct.print_technique_code;
    }
  }

  if (fabricSelect) {
    if (fabricCompositions.length > 0) {
      populateReferenceSelect(
        fabricSelect,
        fabricCompositions,
        currentProduct.fabric_composition_id ?? currentProduct.fabric_composition,
        '-- Seleccionar Composición --'
      );
    } else {
      fabricSelect.value = currentProduct.fabric_composition || '';
    }
  }

  if (weightInput) {
    weightInput.value = currentProduct.fabric_weight_gsm !== null && currentProduct.fabric_weight_gsm !== undefined ? String(currentProduct.fabric_weight_gsm) : '';
  }

  if (careInput) {
    const userCleared = getUserClearedCareInstructions();
    careInput.value = resolveInitialCareInstructions(currentProduct.care_instructions, userCleared);
  }

  if (verifiedCheck) {
    verifiedCheck.checked = Boolean(currentProduct.specs_verified_at);
  }
  if (verifiedBadge) {
    if (currentProduct.specs_verified_at) {
      const formattedDate = new Date(currentProduct.specs_verified_at).toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
      verifiedBadge.textContent = `✓ Certificada (${formattedDate})`;
      verifiedBadge.className = 'badge badge-published';
      verifiedBadge.style.display = 'inline-block';
    } else {
      verifiedBadge.textContent = 'Sin certificación';
      verifiedBadge.className = 'badge badge-draft';
      verifiedBadge.style.display = 'none';
    }
  }
}

export function renderVariantsTab(): void {
  const tbody = document.getElementById('variants-table-body');
  const currentProduct = getCurrentProduct();
  if (!tbody || !currentProduct) return;

  const currentCode = getCurrentCode();
  const variants = currentProduct.variants || [];
  if (variants.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-gris-300); padding: 24px;">
          No hay variantes registradas. Añade combinaciones de color y talla arriba.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = variants.map((v: ProductVariant) => `
    <tr>
      <td>
        <code style="color: var(--color-action-text, var(--color-naranja)); font-weight: 700;">${escapeHtml(v.sku)}</code>
      </td>
      <td>${escapeHtml(v.color_name || v.color_code)} (${escapeHtml(v.color_code)})</td>
      <td><strong>${escapeHtml(v.size_code)}</strong></td>
      <td>
        <span style="font-weight: 700; color: ${v.on_hand <= v.low_stock_threshold ? 'var(--color-action-text, var(--color-naranja))' : 'var(--color-marfil)'};">
          ${v.on_hand} un.
        </span>
      </td>
      <td>
        <span class="threshold-display">${v.low_stock_threshold} un.</span>
      </td>
      <td>
        <button
          type="button"
          class="btn-toggle-variant-active badge ${v.is_active ? 'badge-published' : 'badge-archived'}"
          data-sku="${escapeHtml(v.sku)}"
          data-active="${v.is_active ? 'true' : 'false'}"
          title="Haz clic para alternar estado activo/inactivo"
          style="cursor: pointer; border: none; font-size: 0.8rem; padding: 4px 8px;"
        >
          ${v.is_active ? 'Activa' : 'Inactiva'}
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-toggle-variant-active').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const target = e.currentTarget as HTMLButtonElement;
      const sku = target.dataset.sku;
      const currentActive = target.dataset.active === 'true';
      if (!sku) return;

      target.disabled = true;
      try {
        await api.patchVariant(sku, { is_active: !currentActive });
        showToast(`Variante ${sku} ${!currentActive ? 'activada' : 'desactivada'}.`, 'success');
        const prod = await api.getProductByCode(currentCode);
        try {
          prod.variants = await api.getVariants(currentCode);
        } catch {}
        if (!prod.media && currentProduct.media) {
          prod.media = currentProduct.media;
        }
        setCurrentProduct(prod);
        renderVariantsTab();
        renderMediaTab();
      } catch (err: any) {
        const msg = err?.error?.message || err?.message || 'Error al actualizar el estado de la variante.';
        showToast(msg, 'error');
        target.disabled = false;
      }
    });
  });
}

export function populateSizeChartTab(chartsFailed = false): void {
  const select = document.getElementById('select-size-chart') as HTMLSelectElement | null;
  const tabPane = document.getElementById('tab-pane-guia-tallas');
  if (!select) return;

  const currentProduct = getCurrentProduct();
  const currentSizeCharts = getCurrentSizeCharts();

  const existingWarning = document.getElementById('size-chart-warning');
  if (chartsFailed) {
    if (!existingWarning && tabPane) {
      const warnDiv = document.createElement('div');
      warnDiv.id = 'size-chart-warning';
      warnDiv.className = 'alert alert-warning';
      warnDiv.style.marginBottom = '1.25rem';
      warnDiv.innerHTML = '<span>⚠️ No fue posible consultar el catálogo de guías de tallas en este momento. Puede editar las demás especificaciones normalmente.</span>';
      tabPane.prepend(warnDiv);
    }
  } else if (existingWarning) {
    existingWarning.remove();
  }

  select.innerHTML = '<option value="">Selecciona plantilla...</option>' +
    currentSizeCharts.map(ch => `
      <option value="${ch.id}" ${ch.id === currentProduct?.size_chart_id ? 'selected' : ''}>
        ${escapeHtml(ch.name)}
      </option>
    `).join('');

  renderSizeChartMeasurements(currentProduct?.size_chart_id || undefined);

  select.addEventListener('change', () => {
    const chartId = select.value ? Number(select.value) : undefined;
    renderSizeChartMeasurements(chartId);
  });
}

export function renderSizeChartMeasurements(chartId?: number): void {
  const tbody = document.getElementById('size-chart-body');
  if (!tbody) return;

  if (!chartId) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--color-gris-300); padding: 24px;">
          Selecciona una plantilla para visualizar las medidas.
        </td>
      </tr>
    `;
    return;
  }

  const currentSizeCharts = getCurrentSizeCharts();
  const chart = currentSizeCharts.find(c => c.id === chartId);
  const measurements = chart?.measurements || [];

  if (measurements.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--color-gris-300); padding: 24px;">
          Esta plantilla no tiene medidas cargadas.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = measurements.map(m => `
    <tr>
      <td><strong>${escapeHtml(m.size_code)}</strong></td>
      <td>${m.width_cm ?? m.chest_cm ?? '-'} cm</td>
      <td>${m.length_cm ?? '-'} cm</td>
      <td>${m.sleeve_cm ? `${m.sleeve_cm} cm` : '-'}</td>
    </tr>
  `).join('');
}
