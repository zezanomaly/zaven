/**
 * Tipos TypeScript para el CMS de páginas institucionales, comerciales y legales
 * del Storefront ZAVEN / ZEZ Anomaly (034-storefront-pages-cms).
 */

export type StorefrontPageKey =
  | 'nosotros'
  | 'contacto'
  | 'preguntas_frecuentes'
  | 'politica_de_privacidad'
  | 'terminos_y_condiciones';

export type PageEditorialStatus =
  | 'published'
  | 'local_unsaved'
  | 'pending_draft';

export interface PageSeoMetadata {
  title: string;
  description: string;
}

// ============================================================================
// 1. Nosotros (/nosotros)
// ============================================================================

export interface AboutHeroSection {
  tag?: string | null;
  title: string;
  lead: string;
}

export interface AboutFeatureCard {
  metric: string;
  label: string;
  description: string;
}

export interface AboutStorySection {
  title: string;
  paragraphs: string[];
  feature_card: AboutFeatureCard;
}

export interface AboutEthicsPillar {
  id: string;
  title: string;
  description: string;
}

export interface AboutEthicsSection {
  tag?: string | null;
  title: string;
  subtitle?: string | null;
  pillars: AboutEthicsPillar[];
}

export interface AboutManifestoSection {
  quote: string;
  author: string;
}

export interface AboutCtaButton {
  label: string;
  destination: string;
}

export interface AboutOptionalCtaButton {
  label?: string | null;
  destination?: string | null;
}

export interface AboutCtaSection {
  title: string;
  description: string;
  primary_button: AboutCtaButton;
  secondary_button?: AboutOptionalCtaButton | null;
}

export interface AboutPagePayload {
  seo: PageSeoMetadata;
  hero: AboutHeroSection;
  story: AboutStorySection;
  ethics: AboutEthicsSection;
  manifesto: AboutManifestoSection;
  cta: AboutCtaSection;
}

// ============================================================================
// 2. Contacto (/contacto)
// ============================================================================

export interface ContactHeaderSection {
  tag?: string | null;
  title: string;
  lead: string;
}

export interface ContactWhatsAppSection {
  badge?: string | null;
  title: string;
  description: string;
  phone_label: string;
  phone_display: string;
  phone_e164?: string | null;
  schedule_label: string;
  schedule_value: string;
  response_time_label?: string | null;
  response_time_value?: string | null;
  prefilled_message: string;
  button_label: string;
}

export interface ContactSecondaryChannel {
  id: string;
  title: string;
  description: string;
  email_label: string;
  email: string;
  response_time_label?: string | null;
  response_time_value?: string | null;
  shortcut_label?: string | null;
  shortcut_destination?: string | null;
}

export interface ContactInfoCard {
  visible: boolean;
  title?: string | null;
  text?: string | null;
}

export interface ContactPagePayload {
  seo: PageSeoMetadata;
  header: ContactHeaderSection;
  whatsapp: ContactWhatsAppSection;
  secondary_channels: ContactSecondaryChannel[];
  info_card: ContactInfoCard;
}

// ============================================================================
// 3. Preguntas Frecuentes (/preguntas-frecuentes)
// ============================================================================

export interface FaqHeaderSection {
  tag?: string | null;
  title: string;
  lead: string;
}

export interface FaqPageItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqCategory {
  id: string;
  name: string;
  anchor_id?: string | null;
  items: FaqPageItem[];
}

export interface FaqCtaSection {
  title: string;
  description: string;
  button_label: string;
  whatsapp_message: string;
}

export interface FaqPagePayload {
  seo: PageSeoMetadata;
  header: FaqHeaderSection;
  categories: FaqCategory[];
  cta: FaqCtaSection;
}

// ============================================================================
// 4 y 5. Política de Privacidad & Términos y Condiciones (+ #retracto)
// ============================================================================

export interface LegalHeaderSection {
  tag?: string | null;
  title: string;
  last_updated_date: string; // ISO YYYY-MM-DD
  legal_note?: string | null;
}

export interface LegalListItem {
  id: string;
  label?: string | null;
  content: string;
}

export interface LegalSection {
  id: string;
  title: string;
  anchor_id?: string | null;
  is_protected: boolean;
  paragraphs: string[];
  items: LegalListItem[];
}

export interface LegalPagePayload {
  seo: PageSeoMetadata;
  header: LegalHeaderSection;
  sections: LegalSection[];
}

export interface StorefrontPagePayloadMap {
  nosotros: AboutPagePayload;
  contacto: ContactPagePayload;
  preguntas_frecuentes: FaqPagePayload;
  politica_de_privacidad: LegalPagePayload;
  terminos_y_condiciones: LegalPagePayload;
}

export type AnyStorefrontPagePayload = StorefrontPagePayloadMap[StorefrontPageKey];

// ============================================================================
// Contratos de Respuesta API (Admin y Público)
// ============================================================================

export interface StorefrontPageOut<K extends StorefrontPageKey = StorefrontPageKey> {
  page_key: K;
  draft_payload: StorefrontPagePayloadMap[K];
  published_payload: StorefrontPagePayloadMap[K];
  has_pending_draft: boolean;
  revision_id: string;
  published_at: string | null;
  published_by: string | null;
  updated_at: string;
  updated_by: string;
}

export interface StorefrontPagesResponse {
  pages: {
    [K in StorefrontPageKey]: StorefrontPageOut<K>;
  };
  has_any_pending_draft: boolean;
}

export interface PagePreflightCheckItem {
  page_key: StorefrontPageKey;
  rule_id: string;
  title: string;
  description: string;
  passed: boolean;
  error_message: string | null;
}

export interface PageDiffItem {
  page_key: StorefrontPageKey;
  changed_fields: string[];
  has_changes: boolean;
}

export interface StorefrontPagesPreflightAuditOut {
  can_publish: boolean;
  total_requirements: number;
  passed_requirements: number;
  pages_with_changes: StorefrontPageKey[];
  checklist: PagePreflightCheckItem[];
  diffs: PageDiffItem[];
}

export interface PublicStorefrontPageOut<K extends StorefrontPageKey = StorefrontPageKey> {
  page_key: K;
  content: StorefrontPagePayloadMap[K];
  official_whatsapp_phone: string;
  updated_at: string;
}

export interface PublicStorefrontPagesOut {
  pages: StorefrontPagePayloadMap;
  official_whatsapp_phone: string;
  updated_at: string;
}
