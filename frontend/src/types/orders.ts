/**
 * Contratos tipados inmutables de Carrito, Checkout por WhatsApp y Gestión de Pedidos
 * (035-shopping-cart-orders).
 *
 * Alineados 1:1 con:
 * - specs/035-shopping-cart-orders/data-model.md
 * - specs/035-shopping-cart-orders/contracts/public-checkout-api.yaml
 * - specs/035-shopping-cart-orders/contracts/admin-orders-api.yaml
 */

export type OrderStatus = 'pending' | 'confirmed' | 'paid' | 'fulfilled' | 'cancelled';

export type PaymentMethod = 'whatsapp' | 'stripe' | 'mercadopago';

export type PaymentStatus = 'pending' | 'paid' | 'failed';

export type PublicAvailabilityStatus = 'available' | 'low_stock' | 'sold_out';

export interface CartItem {
  readonly sku: string;
  readonly product_slug: string;
  readonly product_name: string;
  readonly color_code: string;
  readonly color_name: string;
  readonly size_code: string;
  readonly size_label: string;
  readonly cover_url: string;
  readonly cover_alt: string;
  readonly unit_price_cop: number;
  readonly quantity: number;
}

export interface ShoppingCartState {
  readonly schema_version: 1;
  readonly checkout_attempt_key: string;
  readonly updated_at: string;
  readonly items: readonly CartItem[];
}

export interface LastOrderRecoveryLine {
  readonly sku: string;
  readonly product_name: string;
  readonly color_name: string;
  readonly size_label: string;
  readonly quantity: number;
  readonly unit_price_cop: number;
  readonly subtotal_cop: number;
}

export interface LastOrderRecovery {
  readonly schema_version: 1;
  readonly order_code: string;
  readonly total_cop: number;
  readonly whatsapp_url: string;
  readonly created_at: string;
  readonly items: readonly LastOrderRecoveryLine[];
}

export interface CartLineIn {
  readonly sku: string;
  readonly quantity: number;
  readonly expected_unit_price_cop: number;
}

export interface ValidatedCartLineOut {
  readonly sku: string;
  readonly product_slug?: string | null;
  readonly product_name?: string | null;
  readonly color_name?: string | null;
  readonly size_label?: string | null;
  readonly is_published: boolean;
  readonly availability_status: PublicAvailabilityStatus;
  readonly can_fulfill_requested_quantity: boolean;
  readonly current_unit_price_cop: number | null;
  readonly subtotal_cop?: number | null;
  readonly price_changed: boolean;
}

export interface CartValidateOut {
  readonly valid_for_checkout: boolean;
  readonly has_price_changes: boolean;
  readonly has_unavailable_items: boolean;
  readonly items: readonly ValidatedCartLineOut[];
  readonly authoritative_total_cop: number;
}

export interface WhatsAppCheckoutIn {
  readonly checkout_idempotency_key: string;
  readonly confirm_price_change?: boolean;
  readonly website?: string | null;
  readonly items: readonly CartLineIn[];
}

export interface PublicOrderLineOut {
  readonly sku: string;
  readonly product_slug: string;
  readonly product_name: string;
  readonly color_name: string;
  readonly size_label: string;
  readonly quantity: number;
  readonly unit_price_cop: number;
  readonly subtotal_cop: number;
}

export interface WhatsAppCheckoutOut {
  readonly public_id: string;
  readonly order_code: string;
  readonly status: 'pending';
  readonly total_cop: number;
  readonly whatsapp_url: string;
  readonly created_at: string;
  readonly items: readonly PublicOrderLineOut[];
}

export interface AdminOrderSummaryOut {
  readonly public_id: string;
  readonly order_code: string;
  readonly status: OrderStatus;
  readonly payment_method: PaymentMethod;
  readonly payment_status: PaymentStatus;
  readonly paid_at: string | null;
  readonly total_cop: number;
  readonly item_count: number;
  readonly has_notes: boolean;
  readonly notes_redacted_at: string | null;
  readonly version: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface AdminOrderPageOut {
  readonly items: readonly AdminOrderSummaryOut[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
}

export interface AdminOrderItemOut {
  readonly line_number: number;
  readonly variant_id: number;
  readonly sku: string;
  readonly product_slug: string;
  readonly product_name: string;
  readonly color_code: string;
  readonly color_name: string;
  readonly size_code: string;
  readonly size_label: string;
  readonly quantity: number;
  readonly unit_price_cop: number;
  readonly subtotal_cop: number;
}

export interface AdminOrderMovementOut {
  readonly id: number;
  readonly sku: string;
  readonly quantity_delta: number;
  readonly reason: 'cart_confirm' | 'cart_cancel';
  readonly reference: string;
  readonly note?: string | null;
  readonly created_at: string;
  readonly created_by: string;
}

export interface AdminOrderAuditEntryOut {
  readonly id: number;
  readonly changed_at: string;
  readonly actor: string;
  readonly action: 'INSERT' | 'UPDATE';
  readonly changed_columns?: readonly string[] | null;
  readonly old_values?: Record<string, unknown> | null;
  readonly new_values?: Record<string, unknown> | null;
}

export interface AdminOrderDetailOut extends AdminOrderSummaryOut {
  readonly payment_intent_id?: string | null;
  readonly notes?: string | null;
  readonly items: readonly AdminOrderItemOut[];
  readonly movements: readonly AdminOrderMovementOut[];
  readonly audit_trail: readonly AdminOrderAuditEntryOut[];
}

export interface OrderConfirmIn {
  readonly expected_version: number;
  readonly notes?: string | null;
}

export interface OrderTransitionIn {
  readonly target_status: 'paid' | 'fulfilled' | 'cancelled';
  readonly expected_version: number;
  readonly payment_status?: PaymentStatus;
  readonly payment_intent_id?: string | null;
  readonly notes?: string | null;
}

export interface OrderNotesPatchIn {
  readonly expected_version: number;
  readonly notes: string | null;
}

export interface StockDeficitItem {
  readonly sku: string;
  readonly product_name: string;
  readonly color_name: string;
  readonly size_label: string;
  readonly requested_qty: number;
  readonly available_qty: number;
}

export interface OrderRedactNotesOut {
  readonly order_code: string;
  readonly redacted: boolean;
  readonly notes_redacted_at: string;
}
