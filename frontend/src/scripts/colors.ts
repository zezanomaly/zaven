/**
 * Shim raíz retrocompatible para módulo de colores de ZAVEN.
 * Re-exporta símbolos públicos mediante exportaciones nombradas para tree-shaking óptimo.
 */

import { initViewLifecycle } from '../lib/lifecycle';
import { initColorsPage } from './colors/init';

export {
  closeColorModal,
  colorsStore,
  filterColors,
  getColorStatusBadgeClass,
  getColorStatusLabel,
  getColorsList,
  getEditingColorCode,
  handleDeleteColor,
  handleSaveColor,
  handleToggleColorStatus,
  initColorsPage,
  loadColors,
  normalizeHex,
  openColorModal,
  renderColorRow,
  renderColorSwatch,
  renderFilteredColors,
  setColorsList,
  setEditingColorCode,
  validateColorInput,
} from './colors/index';

initViewLifecycle({
  pageId: 'colors-catalog',
  onReady: initColorsPage,
});
