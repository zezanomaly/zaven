/**
 * Shim raíz retrocompatible para módulo de leads de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { initLeadsPage } from './leads/init';

export {
  getCurrentCollections,
  getCurrentLeads,
  getCurrentSlug,
  getSelectedLeadToAnon,
  getTableController,
  init,
  initLeadsPage,
  leadsStore,
  loadLeadsForSlug,
  openAnonymizeModal,
  populateCollectionSelect,
  renderLeadRow,
  renderTable,
  setCurrentCollections,
  setCurrentLeads,
  setCurrentSlug,
  setSelectedLeadToAnon,
  setTableController,
} from './leads/index';

initViewLifecycle({
  pageId: 'leads-dashboard',
  onReady: initLeadsPage,
});
