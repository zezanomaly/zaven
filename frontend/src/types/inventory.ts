export type MovementReason =
  | 'initial_stock'
  | 'restock'
  | 'adjustment'
  | 'write_off'
  | 'cart_confirm'
  | 'cart_cancel';

export interface InventoryLevel {
  variant_id: number;
  sku: string;
  on_hand: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  product_title?: string;
  product_name?: string;
  product_code?: string;
  collection_slug?: string;
  color_code?: string;
  size_code?: string;
  is_active?: boolean;
  availability_status?: 'available' | 'low_stock' | 'sold_out';
  last_movement_at?: string | null;
}

export interface InventoryMovement {
  id: number;
  variant_id: number;
  sku: string;
  quantity_delta: number;
  reason: MovementReason;
  notes: string | null;
  reference?: string | null;
  created_by: string;
  created_at: string;
}

export interface MovementCreateInput {
  variant_id: number;
  sku?: string;
  quantity_delta: number;
  reason: MovementReason;
  notes?: string;
  reference?: string;
}
