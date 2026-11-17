/**
 * Contratos públicos estables requeridos por la suite de 187 pruebas automatizadas de Vitest.
 * Estos símbolos deben preservarse obligatoriamente a través de los shims en frontend/src/scripts/<modulo>.ts.
 */

import type {
  AuditEntry,
  CollectionItem,
  ColorItem,
  InventoryItem,
  LeadItem,
  ProductItem,
  VariantItem
} from '../data-model';

// 1. Audit Module (audit.ts)
export interface IAuditPublicContract {
  renderAuditRow(entry: AuditEntry): string;
  formatDate(dateStr: string): string;
  initAudit(): void;
}

// 2. Collections Module (collections.ts)
export interface ICollectionsPublicContract {
  renderCollectionRow(item: CollectionItem): string;
  initCollections(): void;
}

// 3. Colors Module (colors.ts)
export interface IColorsPublicContract {
  renderColorRow(color: ColorItem): string;
  validateHexColor(hex: string): boolean;
  initColors(): void;
}

// 4. Inventory Module (inventory.ts)
export interface IInventoryPublicContract {
  renderInventoryRow(item: InventoryItem): string;
  calculateStockTotals(movements: Array<{ quantity: number; movement_type: string }>): {
    inbound: number;
    outbound: number;
    balance: number;
  };
  initInventory(): void;
}

// 5. Leads Module (leads.ts)
export interface ILeadsPublicContract {
  renderLeadRow(lead: LeadItem): string;
  initLeads(): void;
}

// 6. Products Module (products.ts)
export interface IProductsPublicContract {
  renderProductRow(prod: ProductItem): string;
  validateProductCode(code: string): boolean;
  initProducts(): void;
}

// 7. Product Detail Module (product-detail.ts)
export interface IProductDetailPublicContract {
  loadProductData(code: string, signal?: AbortSignal): Promise<unknown>;
  renderVariantRow(variant: VariantItem): string;
  validateVariant(data: unknown): boolean;
  initProductDetail(): void;
  cleanupProductDetail(): void;
}

// 8. Publish Module (publish.ts)
export interface IPublishPublicContract {
  renderPublishRow(item: unknown): string;
  initPublish(): void;
}
