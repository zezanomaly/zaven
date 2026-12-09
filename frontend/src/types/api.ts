export interface PublicationMissingRequirement {
  requirement: string;
  field: string;
  message: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: {
    missing?: PublicationMissingRequirement[];
    issues?: string[];
    [key: string]: unknown;
  };
}

export interface ApiResponseError {
  error: ApiErrorDetail;
  request_id: string;
}

export type AuditedTable = 
  | 'collections'
  | 'products'
  | 'product_variants'
  | 'inventory_movements'
  | 'size_charts'
  | 'size_chart_measurements'
  | 'media_assets'
  | 'product_media'
  | 'leads'
  | 'subscriptions'
  | 'colors'
  | 'storefront_settings'
  | 'storefront_pages'
  | 'orders'
  | 'email_campaigns'
  | 'brevo_sync_runs'
  | 'brevo_propagation_outbox';

export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE';

export interface ChangeLogEntry {
  id: number;
  table_name: AuditedTable;
  record_id: string;
  action: AuditAction;
  changed_columns?: string[] | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  actor: string;
  created_at: string;
}

export interface TableState {
  currentPage: number;
  pageSize: number;
  totalRecords: number;
  sortColumn: string | null;
  sortDirection: 'asc' | 'desc' | null;
  searchQuery: string;
  filterValues: Record<string, string>;
}
