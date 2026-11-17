/**
 * Shim raíz retrocompatible para módulo de colecciones de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './collections/init';

export {
  collectionsStore,
  getCurrentCollections,
  getStatusBadgeClass,
  getStatusLabel,
  getTableController,
  init,
  loadCollections,
  openCreateModal,
  openEditModal,
  renderCollectionRow,
  renderTable,
  setCurrentCollections,
  setTableController,
} from './collections/index';

initViewLifecycle({
  pageId: 'collections-catalog',
  onReady: init,
});
