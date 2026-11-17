/**
 * Tipos y contratos transversales para la refactorización modular de scripts en ZAVEN.
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  durationMs?: number;
  dismissible?: boolean;
}

export interface ViewLifecycleConfig {
  pageId: string;
  tableSelector?: string;
  searchInputSelector?: string;
  onReady: () => Promise<void> | void;
  cleanup?: () => void;
}

export interface IModuleStateStore<T> {
  getState(): Readonly<T>;
  setState(updater: Partial<T> | ((prevState: Readonly<T>) => Partial<T>)): void;
  subscribe(listener: (state: Readonly<T>) => void): () => void;
  resetState(): void;
}

export interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
  details?: Record<string, unknown> | null;
}

export interface CollectionItem {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  product_count: number;
  updated_at: string;
}

export interface ColorItem {
  id: number;
  name: string;
  hex: string;
  is_active: boolean;
}

export interface InventoryItem {
  sku: string;
  product_name: string;
  color_name: string;
  size: string;
  stock_quantity: number;
  low_stock_threshold: number;
}

export interface LeadItem {
  id: number;
  email: string;
  status: 'pending' | 'verified' | 'anonymized';
  created_at: string;
}

export interface ProductItem {
  code: string;
  name: string;
  category: string;
  base_price: number;
  is_published: boolean;
  total_variants: number;
}

export interface VariantItem {
  sku: string;
  color_code: string;
  color_name: string;
  size: string;
  price: number;
  stock: number;
}
