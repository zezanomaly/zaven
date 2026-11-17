/**
 * Shim raíz retrocompatible para módulo de inventario de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { init } from './inventory/init';

export {
  applyVariantContextToModal,
  calculateProjectedStock,
  findLevelByIdentifier,
  formatReason,
  getActiveLevel,
  getAllLevels,
  getAllMovements,
  getLevelsController,
  getMovementsController,
  init,
  inventoryStore,
  loadInventory,
  openMovementModal,
  renderLevelRow,
  renderLevelsTable,
  renderMovementRow,
  renderMovementsTable,
  resolveInventoryErrorMessage,
  resolveProductTitle,
  setActiveLevel,
  setAllLevels,
  setAllMovements,
  setLevelsController,
  setMovementsController,
  updateProjectedStock,
  validateMovementInput,
} from './inventory/index';

initViewLifecycle({
  pageId: 'inventory-dashboard',
  onReady: init,
});
