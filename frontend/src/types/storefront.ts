/**
 * Tipos TypeScript del Storefront Público de ZAVEN.
 * Basados en el contrato OpenAPI 3.1.0 y las vistas seguras zaven.v_public_*.
 */

export type LaunchPhase = 'upcoming' | 'live';
export type FitTypeCode = 'regular' | 'oversize';
export type AvailabilityStatus = 'available' | 'low_stock' | 'sold_out';
export type VariantAvailability = 'in_stock' | 'out_of_stock';
export type LeadPurpose = 'launch_notification' | 'brand_news';
export type LeadErrorCategory = 'VALIDATION_ERROR' | 'RATE_LIMITED' | 'TEMPORARY_UNAVAILABLE';

export type MediaRole =
  | 'cover'
  | 'cover_desktop'
  | 'cover_mobile'
  | 'gallery'
  | 'fabric_detail'
  | 'print_detail'
  | 'fit_reference'
  | 'editorial';

export interface CollectionOut {
  slug: string;
  name: string;
  description: string;
  launch_at: string;
  launch_phase: LaunchPhase;
  cover_storage_key?: string | null;
  cover_public_url?: string | null;
  cover_alt_text?: string | null;
  cover_mobile_storage_key?: string | null;
  cover_mobile_public_url?: string | null;
  cover_mobile_alt_text?: string | null;
}

export interface ColorItem {
  code: string;
  name: string;
  hex_code?: string;
  hex?: string;
}

export interface ProductCardOut {
  slug: string;
  code: string;
  name: string;
  concept_summary?: string | null;
  price_cop: number;
  collection_slug: string;
  collection_name: string;
  fit_type_code?: FitTypeCode | string | null;
  cover_storage_key?: string | null;
  cover_public_url?: string | null;
  cover_alt_text?: string | null;
  availability_status: AvailabilityStatus;
  available_sizes: string[];
  colors: ColorItem[];
}

export interface VariantOut {
  sku: string;
  size_code: string;
  size_label: string;
  color_code: string;
  color_name: string;
  hex_code: string;
  availability_status: VariantAvailability;
}

export interface MediaOut {
  role: MediaRole;
  position: number;
  color_code?: string | null;
  storage_key: string;
  public_url: string;
  mime_type: string;
  width_px: number;
  height_px: number;
  alt_text?: string | null;
  is_decorative?: boolean;
}

export interface SizeRowOut {
  size_code: string;
  size_label: string;
  width_cm: number;
  length_cm: number;
}

export interface SizeChartOut {
  name: string;
  tolerance_cm: number;
  rows: SizeRowOut[];
}

export interface ProductDetailOut extends ProductCardOut {
  description: string;
  print_technique_code: string;
  print_technique_name: string;
  fit_type_name: string;
  print_placement?: string | null;
  fabric_composition: string;
  fabric_weight_gsm: number;
  care_instructions: string;
  variants: VariantOut[];
  media: MediaOut[];
  size_chart?: SizeChartOut | null;
}

export interface ProductFilters {
  q?: string;
  collection?: string;
  size?: string;
  fit?: FitTypeCode;
  min_price?: number;
  max_price?: number;
  only_available?: boolean;
}

export interface LeadIn {
  email: string;
  full_name?: string | null;
  purpose: LeadPurpose;
  collection_slug?: string | null;
  source: string;
  consent: boolean;
  website?: string | null;
}

export interface LeadAccepted {
  status: 'received';
  message: string;
}

export interface ConfirmIn {
  token: string;
}

export interface ConfirmOut {
  status: string;
  message: string;
}

export interface UnsubscribeIn {
  token: string;
}

export interface UnsubscribeOut {
  status: string;
  message: string;
}

// ============================================================================
// Tipos para Gestión de Contenido del Storefront (CMS)
// ============================================================================

export type StorefrontSectionKey =
  | 'branding'
  | 'seo'
  | 'hero'
  | 'tagline'
  | 'benefits'
  | 'how_it_works'
  | 'drop_gallery'
  | 'social_proof'
  | 'faq'
  | 'final_cta';

export interface SeoSectionPayload {
  title: string;
  description: string;
}

export interface LogoRef {
  media_asset_id?: number | null;
  public_url: string;
  alt_text: string;
}

export interface BrandingSectionPayload {
  header_logo_dark: LogoRef;
  header_logo_light: LogoRef;
  floating_logo_dark: LogoRef;
  floating_logo_light: LogoRef;
  footer_logo_dark: LogoRef;
  footer_logo_light: LogoRef;
}

export interface MediaRef {
  media_asset_id?: number | null;
  url: string;
  public_url?: string | null;
  alt_text?: string | null;
  is_decorative?: boolean;
}

export interface ImageRef {
  media_asset_id?: number | null;
  public_url?: string;
  url?: string;
  alt_text?: string | null;
  aspect_ratio?: string;
  is_decorative?: boolean;
}

export interface HeroSectionPayload {
  badge: string;
  title: string;
  lead: string;
  cta_text: string;
  cta_destination: string;
  proof_strip_text: string;
  cover_image: ImageRef;
  cover_image_light?: ImageRef | string | null;
  cover_image_dark?: ImageRef | string | null;
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

export interface HeroContent extends HeroSectionPayload {
  cover_image_light?: ImageRef | string | null;
  cover_image_dark?: ImageRef | string | null;
  background_image_light: string;
  background_image_dark: string;
}

export interface TaglineSectionPayload {
  label: string;
  quote: string;
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface BenefitItem {
  id: string;
  title: string;
  description: string;
  icon_svg?: string | null;
  icon_media_id?: number | null;
}

export interface BenefitsSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  items: BenefitItem[];
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface HowItWorksStep {
  number: string;
  title: string;
  description: string;
  icon_svg?: string | null;
  icon_media_id?: number | null;
}

export interface HowItWorksSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  steps: HowItWorksStep[];
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface DropGallerySectionPayload {
  eyebrow?: string | null;
  title: string;
  mouse_hint: string;
  touch_hint: string;
  tag_action_text: string;
  end_wall_mode?: 'text' | 'image' | null;
  end_wall_title?: string | null;
  end_wall_subtitle?: string | null;
  end_wall_image?: MediaRef | string | null;
}

export interface StatItem {
  value: string;
  label: string;
}

export interface TestimonialItem {
  id: string;
  position: number;
  quote: string;
  author: string;
  role?: string | null;
  city?: string | null;
  item?: string | null;
}

export interface SocialProofSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  stats: StatItem[];
  testimonials: TestimonialItem[];
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface FaqItem {
  id: string;
  position: number;
  question: string;
  answer: string;
}

export interface FaqSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  items: FaqItem[];
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface LeadFormPayload {
  title: string;
  description: string;
  button_text?: string | null;
}

export interface FinalCtaSectionPayload {
  badge?: string | null;
  title: string;
  description: string;
  cta_text: string;
  cta_destination: string;
  divider_text?: string | null;
  lead_form: LeadFormPayload;
  background_image_light?: MediaRef | string | null;
  background_image_dark?: MediaRef | string | null;
}

export interface StorefrontSectionSettings<T = unknown> {
  section_key: StorefrontSectionKey;
  draft_payload: T;
  published_payload: T;
  has_pending_draft: boolean;
  revision_id: string;
  published_at?: string | null;
  published_by?: string | null;
  updated_at: string;
  updated_by: string;
}

export interface PublicStorefrontContent {
  branding: BrandingSectionPayload;
  seo: SeoSectionPayload;
  hero: HeroSectionPayload;
  tagline: TaglineSectionPayload;
  benefits: BenefitsSectionPayload;
  how_it_works: HowItWorksSectionPayload;
  drop_gallery: DropGallerySectionPayload;
  social_proof: SocialProofSectionPayload;
  faq: FaqSectionPayload;
  final_cta: FinalCtaSectionPayload;
}

export interface StorefrontSettingsResponse {
  sections: Record<StorefrontSectionKey, StorefrontSectionSettings>;
  has_any_pending_draft: boolean;
}

export interface StorefrontDraftInput {
  draft_payload: Record<string, unknown>;
  expected_revision_id?: string;
}

export interface StorefrontPublishInput {
  section_key?: StorefrontSectionKey | null;
}

export interface StorefrontDiscardInput {
  section_key?: StorefrontSectionKey | null;
}

export interface PreflightCheckItem {
  section_key: string;
  rule_id: string;
  title: string;
  description: string;
  passed: boolean;
  error_message?: string | null;
}

export interface SectionDiffItem {
  section_key: string;
  changed_fields: string[];
  has_changes: boolean;
}

export interface StorefrontPreflightAuditResponse {
  can_publish: boolean;
  total_requirements: number;
  passed_requirements: number;
  sections_with_changes: string[];
  checklist: PreflightCheckItem[];
  diffs: SectionDiffItem[];
}
