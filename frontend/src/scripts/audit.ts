/**
 * Shim raíz retrocompatible para módulo de auditoría de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './audit/init';

export {
  applyFilters,
  auditStore,
  getActionBadgeClass,
  getAllEntries,
  getAuditController,
  init,
  loadAuditLog,
  openDetailModal,
  renderAuditRow,
  renderDiffContent,
  renderTable,
  setAllEntries,
  setAuditController,
} from './audit/index';

initViewLifecycle({
  pageId: 'audit-log',
  onReady: init,
});
