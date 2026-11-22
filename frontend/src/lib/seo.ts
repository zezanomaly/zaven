/**
 * Utilitario generador de metadatos SEO, OpenGraph, Twitter Cards y Schema.org (JSON-LD)
 * conforme a FR-001 y FR-017 de ZAVEN.
 */

import type { ProductDetailOut, VariantOut } from '../types/storefront';

export interface SeoProps {
  title: string;
  description: string;
  canonicalUrl?: string;
  ogType?: 'website' | 'article' | 'product';
  image?: string;
  noindex?: boolean;
  twitterCard?: 'summary' | 'summary_large_image';
}

const DEFAULT_IMAGE = '/assets/isologo-negativo.svg';
const SITE_NAME = 'ZAVEN';
const DOMAIN = 'https://zez-anomaly.com';

export function getFullUrl(path = ''): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `${DOMAIN}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Retorna los metadatos de Twitter Card según el tipo de página (FR-017d):
 * - summary_large_image: fichas de producto, colecciones y portada.
 * - summary: páginas institucionales y soporte.
 */
export function resolveTwitterCardType(pathname: string): 'summary' | 'summary_large_image' {
  if (pathname === '/' || pathname.startsWith('/productos') || pathname.startsWith('/colecciones')) {
    return 'summary_large_image';
  }
  return 'summary';
}

/**
 * Genera el marcado Schema.org JSON-LD para una prenda (FR-017b).
 */
export function generateProductSchema(
  product: ProductDetailOut,
  selectedVariant?: VariantOut,
  url = ''
): Record<string, unknown> {
  let availability = 'https://schema.org/InStock';

  if (selectedVariant) {
    availability = selectedVariant.availability_status === 'in_stock'
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';
  } else if (product.availability_status === 'sold_out') {
    availability = 'https://schema.org/OutOfStock';
  }

  // Filtrar fotos canónicas de Cloudinary (FR-001, FR-010)
  const cloudName =
    (typeof process !== 'undefined' && process.env?.PUBLIC_CLOUDINARY_CLOUD_NAME) ||
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_CLOUDINARY_CLOUD_NAME) ||
    'zaven_cloudinary';

  const images = (product.media || [])
    .filter((m) => m.public_url || m.storage_key)
    .map((m) => {
      if (m.public_url) return m.public_url;
      const key = (m.storage_key || '').trim();
      if (key.startsWith('http://') || key.startsWith('https://')) return key;
      if (key.startsWith('/') || key.startsWith('data:')) return getFullUrl(key);
      const cleanKey = key.replace(/^\/+/, '');
      return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto/${cleanKey}`;
    });

  if (images.length === 0 && product.cover_public_url) {
    images.push(product.cover_public_url);
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.concept_summary || product.description,
    image: images.length > 0 ? images : [getFullUrl(DEFAULT_IMAGE)],
    sku: selectedVariant ? selectedVariant.sku : product.code,
    brand: {
      '@type': 'Brand',
      name: SITE_NAME,
    },
    offers: {
      '@type': 'Offer',
      url: getFullUrl(url || `/productos/${product.slug}`),
      priceCurrency: 'COP',
      price: product.price_cop,
      itemCondition: 'https://schema.org/NewCondition',
      availability,
      seller: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
    },
  };
}
