/**
 * Shim raíz retrocompatible para módulo de publicación de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './publish/init';

export { showToast } from '../lib/toast';

export {
  evaluateRequirements,
  getCurrentCode,
  getCurrentCollections,
  getCurrentMedia,
  getCurrentProduct,
  getCurrentSizeCharts,
  getCurrentVariants,
  hideInlineError,
  init,
  loadData,
  publishStore,
  renderMissingAlert,
  renderSummary,
  resolveAuditCode,
  setCurrentCode,
  setCurrentCollections,
  setCurrentMedia,
  setCurrentProduct,
  setCurrentSizeCharts,
  setCurrentVariants,
  showInlineError,
  updateRequirementCard,
} from './publish/index';

initViewLifecycle({
  pageId: 'product-publish-checklist',
  onReady: init,
});
