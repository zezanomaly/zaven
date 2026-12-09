/**
 * Shim raíz retrocompatible para módulo de colecciones de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './collections/init';

export {
  collectionsStore,
  getCurrentCollections,
  getEffectiveCollectionStatus,
  getStatusBadgeClass,
  getStatusLabel,
  getTableController,
  init,
  isUpcomingCollection,
  loadCollections,
  openCreateModal,
  openEditModal,
  renderCollectionRow,
  renderTable,
  setCurrentCollections,
  setTableController,
  shouldShowUpcomingWarning,
} from './collections/index';

initViewLifecycle({
  pageId: 'collections-catalog',
  onReady: init,
});
