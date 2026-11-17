/**
 * Shim raíz retrocompatible para módulo de detalle de producto de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './product-detail/init';

export { showToast } from '../lib/toast';

export {
  DEFAULT_CARE_INSTRUCTIONS_TEMPLATE,
  PRODUCT_CODE_PATTERN,
  abortActiveProductLoad,
  buildProductPatchPayload,
  formatAspectRatio,
  getActiveAbortController,
  getActiveColors,
  getCategories,
  getCurrentCode,
  getCurrentCollections,
  getCurrentProduct,
  getCurrentSizeCharts,
  getFabricCompositions,
  getFitTypes,
  getPrintTechniques,
  getUserClearedCareInstructions,
  init,
  initFormDatos,
  initFormMedia,
  initFormVariant,
  initQuickColorModal,
  initSizeChartActions,
  initTabs,
  loadProductData,
  populateDatosTab,
  populateMediaColorOptions,
  populatePickerSelectOptions,
  populateSizeChartTab,
  productDetailStore,
  renderColorSwatches,
  renderHeader,
  renderMediaTab,
  renderNotFoundState,
  renderServiceErrorState,
  renderSizeChartMeasurements,
  renderVariantsTab,
  resolveInitialCareInstructions,
  resolveMediaPublicUrl,
  resolveProductCode,
  selectColorInPicker,
  setActiveAbortController,
  setActiveColors,
  setCategories,
  setCurrentCode,
  setCurrentCollections,
  setCurrentProduct,
  setCurrentSizeCharts,
  setFabricCompositions,
  setFitTypes,
  setPrintTechniques,
  setUserClearedCareInstructions,
  showBannerAlert,
  updateSkuPreview,
  validateProductCode,
  validateSizeChartPayload,
} from './product-detail/index';

initViewLifecycle({
  pageId: 'product-detail-view',
  onReady: init,
});
