/**
 * Resolución canónica de logotipos de branding (Light / Dark) compartida entre Astro SSR y el hidratador en cliente.
 * Garantiza paridad url/public_url y versionado determinista `?v=<media_asset_id>` en URLs `/media/`
 * para evadir entradas obsoletas en cachés de navegador sin romper cachés legítimas.
 */
import type { ImageRef, LogoRef, MediaRef } from '../types/storefront';

export function sanitizeBrandingUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return null;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return null;
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('blob:')) {
    return trimmed;
  }

  return null;
}

export function appendMediaAssetVersion(url: string, mediaAssetId?: number | null): string {
  if (
    typeof mediaAssetId === 'number' &&
    Number.isInteger(mediaAssetId) &&
    mediaAssetId > 0 &&
    url.includes('/media/') &&
    !url.includes('?')
  ) {
    return `${url}?v=${mediaAssetId}`;
  }
  return url;
}

export function resolveBrandingLogoUrl(
  raw: LogoRef | MediaRef | ImageRef | string | null | undefined,
  fallback: string
): string {
  if (!raw) return fallback;
  if (typeof raw === 'string') {
    return sanitizeBrandingUrl(raw) || fallback;
  }
  const candidate = (raw as LogoRef).public_url || (raw as LogoRef).url;
  const safe = sanitizeBrandingUrl(candidate);
  if (!safe) return fallback;
  const assetId = (raw as LogoRef).media_asset_id;
  return appendMediaAssetVersion(safe, typeof assetId === 'number' ? assetId : null);
}
