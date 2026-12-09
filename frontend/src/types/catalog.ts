export type CollectionStatus = 'draft' | 'published' | 'archived';
export type CollectionDisplayStatus = CollectionStatus | 'upcoming';

export interface Collection {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: CollectionStatus;
  launch_at: string | null;
  cover_media_id?: number | null;
  cover_mobile_media_id?: number | null;
  cover_image_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionCreateInput {
  slug: string;
  title: string;
  description?: string;
  status: CollectionStatus;
  launch_at?: string | null;
  cover_media_id?: number | null;
  cover_mobile_media_id?: number | null;
}

export type ProductStatus = 'draft' | 'published' | 'archived';

export interface Product {
  id: number;
  code: string;
  slug: string;
  title: string;
  description: string | null;
  collection_id: number;
  price_cop: number | null;
  status: ProductStatus;
  fit_type_id: number | null;
  fit_type_code?: string | null;
  print_technique_id: number | null;
  print_technique_code?: string | null;
  print_placement?: string | null;
  fabric_composition: string | null;
  fabric_weight_gsm?: number | null;
  care_instructions: string | null;
  specs_verified_at: string | null;
  size_chart_id: number | null;
  category?: string | null;
  category_id?: number | null;
  fabric_composition_id?: number | null;
  cover_image_url?: string | null;
  media_count?: number;
  is_publishable?: boolean;
  issues?: string[];
  created_at: string;
  updated_at: string;
  variants?: ProductVariant[];
  media?: ProductMediaDetail[];
}

export type ProductSummary = Product;

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  color_code: string;
  color_name: string;
  size_code: string;
  is_active: boolean;
  on_hand: number;
  low_stock_threshold: number;
}

export interface MediaAsset {
  id: number;
  storage_key: string;
  mime_type: string;
  width: number;
  height: number;
  checksum_sha256: string;
  alt_text: string | null;
  is_decorative: boolean;
  public_url: string;
}

export interface MediaUploadOut {
  id: number;
  storage_key: string;
  public_url: string;
  mime_type: string;
  width_px: number;
  height_px: number;
  byte_size: number;
  checksum_sha256: string;
  alt_text?: string | null;
  is_decorative?: boolean;
  created_at?: string;
}

export interface ProductMediaDetail {
  id: number;
  product_id?: number;
  media_asset_id: number;
  color_code: string | null;
  is_cover?: boolean;
  role?: string;
  storage_key?: string;
  alt_text?: string | null;
  public_url?: string | null;
  mime_type?: string | null;
  width_px?: number | null;
  height_px?: number | null;
  sort_order?: number;
  position?: number;
  asset?: MediaAsset;
}

export interface SizeChartMeasurement {
  id?: number;
  chart_id?: number;
  size_code: string;
  measurement_name?: string;
  value_cm?: number;
  tolerance_cm?: number;
  width_cm?: number;
  chest_cm?: number;
  length_cm?: number;
  sleeve_cm?: number;
}

export interface MeasurementInput {
  size_code: string;
  width_cm: number;
  length_cm: number;
}

export interface SizeChartCreateInput {
  name: string;
  tolerance_cm?: number | null;
  notes?: string | null;
  measurements: MeasurementInput[];
}

export interface SizeChart {
  id: number;
  code?: string;
  name: string;
  tolerance_cm?: number | null;
  notes?: string | null;
  description?: string | null;
  measurements?: SizeChartMeasurement[];
}

export interface Color {
  code: string;
  name: string;
  hex_code: string;
  is_active: boolean;
}

export interface ColorCreateInput {
  code: string;
  name: string;
  hex_code: string;
}

export interface ColorPatchInput {
  name?: string;
  hex_code?: string;
  is_active?: boolean;
}

export interface ColorPickerState {
  colors: Color[];
  selectedColorCode: string | null;
  status: 'idle' | 'loading' | 'success' | 'empty' | 'error';
  errorMessage: string | null;
}

export interface FitType {
  code: string;
  name: string;
}

export interface PrintTechnique {
  code: string;
  name: string;
}

export interface SizeRef {
  code: string;
  label: string;
  sort_order: number;
}

export interface ReferenceData {
  sizes: SizeRef[];
  colors: Color[];
  fit_types: FitType[];
  print_techniques: PrintTechnique[];
}

export type ReferenceCatalogSlug = 'categories' | 'fit-types' | 'print-techniques' | 'fabric-compositions';

export interface ReferenceItem {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  sort_order?: number | null;
  updated_at?: string;
}

export interface ReferenceItemCreateInput {
  code: string;
  name: string;
  is_active?: boolean;
  sort_order?: number | null;
}

export interface ReferenceItemPatchInput {
  name?: string;
  is_active?: boolean;
  sort_order?: number | null;
}

