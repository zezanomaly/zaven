/**
 * Shim raíz retrocompatible para módulo de productos de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './products/init';

export {
  ALLOWED_IMAGE_MIME,
  MAX_IMAGE_BYTES,
  applyFilters,
  bindThumbnailErrorFallback,
  getAllCollections,
  getAllProducts,
  getStatusLabel,
  getTableController,
  init,
  loadData,
  populateCollectionDropdowns,
  productsStore,
  renderProductRow,
  renderProductThumbnail,
  renderTable,
  setAllCollections,
  setAllProducts,
  setTableController,
  validateProductImage,
} from './products/index';

initViewLifecycle({
  pageId: 'products-catalog',
  onReady: init,
});
