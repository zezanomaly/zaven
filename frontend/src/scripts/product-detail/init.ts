import { api } from '../../lib/api';
import { showToast } from '../../lib/toast';
import type { Product, ReferenceCatalogSlug, ReferenceItem } from '../../types/catalog';
import {
  resolveProductCode,
  getActiveAbortController,
  setActiveAbortController,
  getCurrentProduct,
  setCurrentProduct,
  setCurrentCollections,
  setCurrentSizeCharts,
  getActiveColors,
  setActiveColors,
  setCurrentCode,
  setCategories,
  setFitTypes,
  setPrintTechniques,
  setFabricCompositions,
  setCatalogLoadState,
} from './state';
import { populateReferenceSelect, renderCatalogStatus, initReferenceCatalogModal } from './catalogs';
import {
  renderColorSwatches,
  selectColorInPicker,
  populatePickerSelectOptions,
  populateMediaColorOptions,
  updateSkuPreview,
} from './picker';
import {
  renderNotFoundState,
  renderServiceErrorState,
  renderHeader,
  populateDatosTab,
  renderVariantsTab,
  renderMediaTab,
  populateSizeChartTab,
} from './render';
import {
  initQuickColorModal,
  initFormDatos,
  initFormVariant,
  initFormMedia,
} from './forms';
import { initSizeChartActions } from './charts';

export function initTabs(): void {
  const tabButtons = document.querySelectorAll<HTMLButtonElement>('.tab-btn');
  const tabPanes = document.querySelectorAll<HTMLElement>('.tab-pane');

  function activateTab(tabKey: string): void {
    tabButtons.forEach(btn => {
      const match = btn.getAttribute('data-tab') === tabKey;
      btn.classList.toggle('active', match);
    });

    tabPanes.forEach(pane => {
      const match = pane.id === `tab-pane-${tabKey}`;
      pane.classList.toggle('active', match);
      pane.classList.toggle('hidden', !match);
    });
  }

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabKey = btn.getAttribute('data-tab');
      if (tabKey) {
        window.location.hash = `#${tabKey}`;
        activateTab(tabKey);
      }
    });
  });

  const hash = window.location.hash.replace('#', '');
  if (['datos', 'variantes', 'imagenes', 'guia-tallas'].includes(hash)) {
    activateTab(hash);
  }
}

export async function loadProductData(): Promise<void> {
  const prevCtrl = getActiveAbortController();
  if (prevCtrl) {
    prevCtrl.abort();
  }
  const ctrl = new AbortController();
  setActiveAbortController(ctrl);
  const { signal } = ctrl;

  const container = document.querySelector('.product-detail-page');
  const dataAttr = container?.getAttribute('data-product-code') || undefined;

  const resolved = resolveProductCode(undefined, undefined, dataAttr);
  if (!resolved) {
    renderNotFoundState(container?.getAttribute('data-product-code') || 'DESCONOCIDO');
    return;
  }
  setCurrentCode(resolved);
  const currentCode = resolved;

  const codeEl = document.getElementById('header-product-code');
  if (codeEl) codeEl.textContent = currentCode;

  const publishBtn = document.getElementById('btn-publish-flow') as HTMLAnchorElement | null;
  if (publishBtn) {
    publishBtn.href = `/admin/products/publish?code=${encodeURIComponent(currentCode)}`;
  }

  let product: Product | null = null;
  try {
    product = await api.getProductByCode(currentCode);
    if (signal.aborted) return;
  } catch (err: any) {
    if (signal.aborted || err?.name === 'AbortError') {
      return;
    }
    const code = err?.error?.code;
    if (code === 'http_404' || code === 'not_found') {
      renderNotFoundState(currentCode);
      return;
    }
    renderServiceErrorState(currentCode, err, () => loadProductData());
    return;
  }

  if (signal.aborted) return;

  if (!product) {
    renderNotFoundState(currentCode);
    return;
  }

  setCurrentProduct(product);

  async function loadCatalogWithStatus(
    slug: ReferenceCatalogSlug,
    selectId: string,
    feedbackId: string,
    placeholder: string,
    getSelected: (p: Product) => number | string | null | undefined,
    setter: (items: ReferenceItem[]) => void
  ): Promise<void> {
    const selectEl = document.getElementById(selectId) as HTMLSelectElement | null;
    const feedbackEl = document.getElementById(feedbackId);
    setCatalogLoadState(slug, 'loading');
    renderCatalogStatus(selectEl, feedbackEl, 'loading');

    try {
      const items = await api.getReferenceCatalog(slug);
      setter(items);
      const curProd = getCurrentProduct();
      const selectedVal = curProd ? getSelected(curProd) : null;
      const hasUsableOption = Boolean(
        items &&
        items.length > 0 &&
        (items.some(i => i.is_active) ||
          (selectedVal !== null &&
            selectedVal !== undefined &&
            items.some(i => String(i.id) === String(selectedVal) || i.code === String(selectedVal))))
      );
      if (!hasUsableOption) {
        setCatalogLoadState(slug, 'empty');
        renderCatalogStatus(selectEl, feedbackEl, 'empty');
      } else {
        setCatalogLoadState(slug, 'success');
        renderCatalogStatus(selectEl, feedbackEl, 'success');
      }
      populateReferenceSelect(selectEl, items, selectedVal, placeholder);
    } catch (err: any) {
      console.error(`Error cargando catálogo ${slug}:`, err);
      setCatalogLoadState(slug, 'error');
      renderCatalogStatus(
        selectEl,
        feedbackEl,
        'error',
        `Error al cargar ${slug}.`,
        () => {
          loadCatalogWithStatus(slug, selectId, feedbackId, placeholder, getSelected, setter);
        }
      );
    }
  }

  const [colsResult, chartsResult, colorsResult, variantsResult, mediaResult] = await Promise.allSettled([
    api.getCollections(),
    api.getSizeCharts(),
    api.getColors({ is_active: true }),
    api.getVariants(currentCode),
    api.getProductMedia(currentCode),
    loadCatalogWithStatus(
      'categories',
      'detail-category',
      'detail-category-feedback',
      '-- Seleccionar Categoría --',
      p => p.category_id ?? p.category,
      setCategories
    ),
    loadCatalogWithStatus(
      'fit-types',
      'detail-fit-type',
      'detail-fit-feedback',
      '-- Seleccionar Silueta --',
      p => p.fit_type_id ?? p.fit_type_code,
      setFitTypes
    ),
    loadCatalogWithStatus(
      'print-techniques',
      'detail-print-technique',
      'detail-print-feedback',
      '-- Seleccionar Técnica --',
      p => p.print_technique_id ?? p.print_technique_code,
      setPrintTechniques
    ),
    loadCatalogWithStatus(
      'fabric-compositions',
      'detail-fabric-composition',
      'detail-fabric-feedback',
      '-- Seleccionar Composición --',
      p => p.fabric_composition_id ?? p.fabric_composition,
      setFabricCompositions
    ),
  ]);

  if (signal.aborted) return;

  setCurrentCollections(colsResult.status === 'fulfilled' ? colsResult.value : []);
  setCurrentSizeCharts(chartsResult.status === 'fulfilled' ? chartsResult.value : []);
  if (variantsResult.status === 'fulfilled') {
    product.variants = variantsResult.value;
  }
  if (mediaResult.status === 'fulfilled') {
    product.media = mediaResult.value;
  }

  const skeleton = document.getElementById('var-color-code-skeleton');
  const swatches = document.getElementById('var-color-code-swatches');
  const mediaColor = document.getElementById('media-color') as HTMLSelectElement | null;

  if (colorsResult.status === 'fulfilled') {
    const activeColors = colorsResult.value;
    setActiveColors(activeColors);
    if (skeleton) skeleton.classList.add('hidden');
    const pickerSelect = document.getElementById('var-color-code-select') as HTMLSelectElement | null;
    populatePickerSelectOptions(pickerSelect, activeColors, activeColors[0]?.code);
    if (swatches) {
      swatches.classList.remove('hidden');
      renderColorSwatches(swatches, activeColors, activeColors[0]?.code);
      if (activeColors[0]) {
        selectColorInPicker('var-color-code', activeColors[0]);
      }
    }
    populateMediaColorOptions(mediaColor, activeColors);
  } else {
    console.warn('Fallo al cargar catálogo de colores:', colorsResult.reason);
    if (skeleton) {
      skeleton.innerHTML = `
        <div class="alert alert-warning" style="display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 8px 12px; font-size: 0.85rem;">
          <span>Catálogo de colores temporalmente inaccesible.</span>
          <button type="button" id="btn-retry-colors" class="btn btn-secondary btn-sm">Reintentar</button>
        </div>
      `;
      document.getElementById('btn-retry-colors')?.addEventListener('click', async () => {
        try {
          const retriedColors = await api.getColors({ is_active: true });
          setActiveColors(retriedColors);
          if (skeleton) skeleton.classList.add('hidden');
          const pSelect = document.getElementById('var-color-code-select') as HTMLSelectElement | null;
          populatePickerSelectOptions(pSelect, retriedColors, retriedColors[0]?.code);
          if (swatches) {
            swatches.classList.remove('hidden');
            renderColorSwatches(swatches, retriedColors, retriedColors[0]?.code);
            if (retriedColors[0]) selectColorInPicker('var-color-code', retriedColors[0]);
          }
          populateMediaColorOptions(mediaColor, retriedColors);
          updateSkuPreview();
        } catch {
          showToast('No fue posible recuperar los colores. Intente nuevamente.', 'error');
        }
      });
    }
  }

  renderHeader();
  populateDatosTab();
  renderVariantsTab();
  renderMediaTab();
  populateSizeChartTab(chartsResult.status === 'rejected');
  updateSkuPreview();
}

export function init(): void {
  document.querySelectorAll('dialog.color-picker-dialog').forEach(dialog => {
    if (dialog.parentElement && dialog.parentElement.tagName !== 'BODY') {
      document.body.appendChild(dialog);
    }
  });

  initTabs();
  loadProductData();

  document.getElementById('var-color-code')?.addEventListener('change', updateSkuPreview);
  document.getElementById('var-size-code')?.addEventListener('change', updateSkuPreview);

  const pickerSelect = document.getElementById('var-color-code-select') as HTMLSelectElement | null;
  pickerSelect?.addEventListener('change', () => {
    const code = pickerSelect.value;
    const activeColors = getActiveColors();
    const found = activeColors.find(c => c.code === code);
    if (found) {
      selectColorInPicker('var-color-code', found);
      updateSkuPreview();
    }
  });

  const swatchesContainer = document.getElementById('var-color-code-swatches');
  if (swatchesContainer) {
    swatchesContainer.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.color-swatch-btn') as HTMLElement | null;
      if (!btn) return;
      const code = btn.dataset.colorCode;
      const name = btn.dataset.colorName || code || '';
      const hex = btn.dataset.hexCode || '';
      if (code) {
        selectColorInPicker('var-color-code', { code, name, hex_code: hex, is_active: true });
        updateSkuPreview();
      }
    });
  }

  initQuickColorModal();
  initReferenceCatalogModal();
  initFormDatos();
  initFormVariant();
  initFormMedia();
  initSizeChartActions();
}
