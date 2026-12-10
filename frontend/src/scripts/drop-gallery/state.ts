/**
 * Gestor de estado reactivo y selección determinista para la Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-003, FR-004, FR-005, FR-007
 */

import type { GallerySessionStorageSchema } from './types';

export const STORAGE_KEY_GALLERY_SELECTION = 'zaven:drop_gallery_selection';

export function getGallerySessionState(): GallerySessionStorageSchema {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { version: 1, timestamp: Date.now(), selections: {} };
  }

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY_GALLERY_SELECTION);
    if (!raw) {
      return { version: 1, timestamp: Date.now(), selections: {} };
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.selections === 'object') {
      return parsed as GallerySessionStorageSchema;
    }
  } catch (e) {
    console.warn('[DropGallery] Error reading sessionStorage:', e);
  }

  return { version: 1, timestamp: Date.now(), selections: {} };
}

export function saveGallerySessionState(state: GallerySessionStorageSchema): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;

  try {
    window.sessionStorage.setItem(STORAGE_KEY_GALLERY_SELECTION, JSON.stringify(state));
  } catch (e) {
    console.warn('[DropGallery] Error writing sessionStorage:', e);
  }
}

export interface CandidateProduct {
  slug: string;
  name: string;
  cover_url?: string | null;
  cover_public_url?: string | null;
  cover_storage_key?: string | null;
  price_cop?: number;
  available_sizes?: string[];
  colors?: Array<{ code: string; name: string; hex: string }>;
}

/**
 * Verifica si un valor es una URL multimedia utilizable en navegador (http://, https://, / o data:).
 * Rechaza cadenas vacías y claves crudas de almacenamiento (p. ej. "zaven/...").
 */
export function isUsableImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:')
  );
}

/**
 * Resuelve la URL de imagen utilizable de un producto priorizando medios reales
 * sobre URLs semilla ficticias (zaven_cloudinary).
 */
export function resolveProductImageUrl(product: CandidateProduct): string {
  const candidates = [product.cover_public_url, product.cover_url, product.cover_storage_key];

  for (const candidate of candidates) {
    if (isUsableImageUrl(candidate) && !candidate.includes('res.cloudinary.com/zaven_cloudinary/')) {
      return candidate.trim();
    }
  }

  for (const candidate of candidates) {
    if (isUsableImageUrl(candidate)) {
      return candidate.trim();
    }
  }

  return '';
}

export function hasValidImage(product: CandidateProduct): boolean {
  return resolveProductImageUrl(product).length > 0;
}

export function isRealMediaUrl(product: CandidateProduct): boolean {
  const url = resolveProductImageUrl(product);
  return url.length > 0 && !url.includes('res.cloudinary.com/zaven_cloudinary/');
}

/**
 * Selecciona pseudoaleatoriamente una prenda real con imagen válida por colección
 * y garantiza estabilidad del 100% durante la sesión de la pestaña mediante sessionStorage.
 */
export function selectRepresentativeItem<T extends CandidateProduct>(
  collectionSlug: string,
  products: T[]
): T | null {
  if (!products || products.length === 0) {
    return null;
  }

  const validProducts = products.filter(hasValidImage);
  if (validProducts.length === 0) {
    return null;
  }

  // Priorizar prendas con archivos multimedia reales frente a URLs semilla ficticias (zaven_cloudinary)
  const realMediaProducts = validProducts.filter(isRealMediaUrl);
  const candidatePool = realMediaProducts.length > 0 ? realMediaProducts : validProducts;

  const sessionState = getGallerySessionState();
  const existingSelectionSlug = sessionState.selections[collectionSlug];

  if (existingSelectionSlug) {
    const match = candidatePool.find((p) => p.slug === existingSelectionSlug);
    if (match) {
      return match;
    }
  }

  // Selección pseudoaleatoria dentro del pool prioritario si no existe previa o no es válida
  const randomIndex = Math.floor(Math.random() * candidatePool.length);
  const selected = candidatePool[randomIndex];

  sessionState.selections[collectionSlug] = selected.slug;
  sessionState.timestamp = Date.now();
  saveGallerySessionState(sessionState);

  return selected;
}
