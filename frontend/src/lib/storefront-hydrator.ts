/**
 * Motor de hidratación en tiempo real del Storefront público ZAVEN.
 *
 * Garantiza que cualquier modificación publicada en /admin/storefront (todas las 9 secciones)
 * se refleje de forma determinista e inmediata en el Storefront público estático (SSG),
 * preservando el alcance CSS de Astro (data-astro-cid-*), eliminando vectores XSS y
 * sincronizando pestañas abiertas sin requerir recompilación ni recarga forzada.
 */
import { SessionManager } from './session';
import { DemoStorage } from './demo-storage';
import { appendMediaAssetVersion, sanitizeBrandingUrl } from './branding-logo';
import type {
  BrandingSectionPayload,
  SeoSectionPayload,
  HeroSectionPayload,
  TaglineSectionPayload,
  BenefitsSectionPayload,
  HowItWorksSectionPayload,
  DropGallerySectionPayload,
  SocialProofSectionPayload,
  FaqSectionPayload,
  FinalCtaSectionPayload,
  PublicStorefrontContent,
  ImageRef,
  MediaRef,
  LogoRef,
} from '../types/storefront';

export const STOREFRONT_PUBLISHED_SIGNAL_KEY = 'zaven:storefront:published_at';
export const STOREFRONT_HYDRATED_EVENT = 'zaven:storefront-hydrated';

const DEFAULT_HERO_BG_LIGHT = '/images/hero/hero-bg-default-light.webp';
const DEFAULT_HERO_BG_DARK = '/images/hero/hero-bg-default-dark.webp';
const CTA_ARROW_GLYPH_RE = /[→←↑↓↗↘↙↖➜➔➝➞➡]/;

const DEFAULT_BENEFIT_ICON_SVGS: readonly string[] = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224,72a8,8,0,0,0-8,8,40,40,0,0,1-40,40H80a40,40,0,0,1-40-40,8,8,0,0,0-16,0,56.06,56.06,0,0,0,48.65,55.43,88.16,88.16,0,0,0,47.35,52.28V208H104a8,8,0,0,0,0,16h48a8,8,0,0,0,0-16H136V187.71a88.16,88.16,0,0,0,47.35-52.28A56.06,56.06,0,0,0,232,80,8,8,0,0,0,224,72ZM128,176a72.08,72.08,0,0,1-72-72,8,8,0,0,1,16,0,56.06,56.06,0,0,0,56,56,8,8,0,0,1,0,16Z"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,176H48V48H208V208ZM160,88a8,8,0,0,1-8,8H104a8,8,0,0,1,0-16h48A8,8,0,0,1,160,88Zm0,40a8,8,0,0,1-8,8H104a8,8,0,0,1,0-16h48A8,8,0,0,1,160,128Zm0,40a8,8,0,0,1-8,8H104a8,8,0,0,1,0-16h48A8,8,0,0,1,160,168Z"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm45.66-109.66a8,8,0,0,1,0,11.32l-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,156.69l50.34-50.35A8,8,0,0,1,173.66,106.34Z"/></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,24A104,104,0,0,0,36.18,176.88L24.83,219.07a16,16,0,0,0,19.34,19.34l42.19-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6-1l-34.79,9.35,9.35-34.79a8,8,0,0,0-1-6A88,88,0,1,1,128,216Z"/></svg>',
];

const STAR_SVG_PATH =
  'M234.5,114.38l-45.1,39.36,13.51,58.6a16,16,0,0,1-23.84,17.34l-51.11-31-51,31a16,16,0,0,1-23.84-17.34l13.49-58.54L21.5,114.38a16,16,0,0,1,9.11-28.06l59.46-5.15,23.21-55.36a15.95,15.95,0,0,1,29.44,0h0L166,81.17l59.44,5.15a16,16,0,0,1,9.11,28.06Z';

const FAQ_CHEVRON_SVG_PATH =
  'M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'xmlns',
  'viewbox',
  'width',
  'height',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'fill-rule',
  'clip-rule',
  'opacity',
  'aria-hidden',
  'class',
]);

const SVG_ATTR_CANONICAL_CASE: Record<string, string> = {
  viewbox: 'viewBox',
};

let inFlightFetch: Promise<Partial<PublicStorefrontContent> | null> | null = null;
let cachedContent: Partial<PublicStorefrontContent> | null = null;
let liveSyncRegistered = false;
let liveSyncScope: 'branding' | 'full' = 'branding';

export function resetHydrationCache(): void {
  inFlightFetch = null;
  cachedContent = null;
  liveSyncRegistered = false;
  liveSyncScope = 'branding';
}

export function notifyStorefrontPublished(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STOREFRONT_PUBLISHED_SIGNAL_KEY, String(Date.now()));
  } catch {
    // Ignorar restricciones de cuota o modo privado
  }
}

export function resolveStorefrontApiUrl(hostnameOverride?: string): string {
  const envUrl =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.PUBLIC_API_URL) ||
    (typeof globalThis !== 'undefined' && (globalThis as any).process?.env?.PUBLIC_API_URL);

  if (typeof envUrl === 'string' && envUrl.trim() && !hostnameOverride) {
    return `${envUrl.trim().replace(/\/$/, '')}/v1/storefront`;
  }

  const host =
    hostnameOverride ??
    (typeof window !== 'undefined' && window.location ? window.location.hostname : '');

  if (host === 'localhost' || host === '127.0.0.1') {
    return 'http://localhost:8000/v1/storefront';
  }
  return '/v1/storefront';
}

function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/[\r\n\0]/.test(trimmed)) return null;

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

function sanitizeHref(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return null;

  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return trimmed;
  }

  return null;
}

function resolveMediaUrl(raw: MediaRef | ImageRef | LogoRef | string | null | undefined): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') return sanitizeImageUrl(raw);
  if (typeof raw === 'object') {
    const candidate = (raw as ImageRef).public_url || (raw as ImageRef).url;
    return sanitizeImageUrl(candidate);
  }
  return null;
}

function resolveMediaAlt(raw: MediaRef | ImageRef | LogoRef | string | null | undefined): string | null {
  if (raw && typeof raw === 'object' && typeof raw.alt_text === 'string' && raw.alt_text.trim()) {
    return raw.alt_text.trim();
  }
  return null;
}

function toCssUrl(safeUrl: string): string {
  const escaped = safeUrl.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `url('${escaped}')`;
}

function getAstroScopeAttr(el: Element | null): string | null {
  if (!el) return null;
  for (let i = 0; i < el.attributes.length; i++) {
    const attrName = el.attributes[i].name;
    if (attrName.startsWith('data-astro-cid-')) {
      return attrName;
    }
  }
  return null;
}

function stampAstroScope(rootEl: Element, scopeAttr: string | null): void {
  if (!scopeAttr) return;
  rootEl.setAttribute(scopeAttr, '');
  const descendants = rootEl.querySelectorAll('*');
  descendants.forEach((child) => {
    child.setAttribute(scopeAttr, '');
  });
}

function cloneSafeSvgTree(source: Element, doc: Document): Element | null {
  const tag = source.tagName.toLowerCase();
  if (!ALLOWED_SVG_TAGS.has(tag)) return null;

  const cleanEl = doc.createElementNS(SVG_NS, tag);

  for (let i = 0; i < source.attributes.length; i++) {
    const attr = source.attributes[i];
    const lowerName = attr.name.toLowerCase();
    if (lowerName.startsWith('on') || !ALLOWED_SVG_ATTRS.has(lowerName)) continue;
    const val = attr.value.trim();
    if (/javascript:|vbscript:|data:/i.test(val)) continue;
    const canonicalName = SVG_ATTR_CANONICAL_CASE[lowerName] || lowerName;
    cleanEl.setAttribute(canonicalName, val);
  }

  for (let i = 0; i < source.children.length; i++) {
    const childClean = cloneSafeSvgTree(source.children[i], doc);
    if (childClean) {
      cleanEl.appendChild(childClean);
    }
  }

  return cleanEl;
}

/**
 * Sanitiza un icono SVG editorial eliminando scripts, manejadores on*, foreignObject y URLs inseguras.
 * Retorna un SVGSVGElement limpio listo para insertarse mediante replaceChildren().
 */
export function sanitizeSvgIcon(rawSvg: string | null | undefined, doc: Document = document): SVGSVGElement | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const trimmed = rawSvg.trim();
  if (!trimmed || !trimmed.toLowerCase().includes('<svg')) return null;

  try {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(trimmed, 'text/html');
    const svgSource = parsed.querySelector('svg');
    if (!svgSource) return null;

    const cleanSvg = cloneSafeSvgTree(svgSource, doc);
    if (!cleanSvg || cleanSvg.tagName.toLowerCase() !== 'svg') return null;

    if (!cleanSvg.hasAttribute('width')) cleanSvg.setAttribute('width', '24');
    if (!cleanSvg.hasAttribute('height')) cleanSvg.setAttribute('height', '24');
    cleanSvg.setAttribute('aria-hidden', 'true');
    return cleanSvg as SVGSVGElement;
  } catch {
    return null;
  }
}

function resolveBrandingUrl(raw: LogoRef | MediaRef | ImageRef | string | null | undefined): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') return sanitizeBrandingUrl(raw);
  if (typeof raw === 'object') {
    const candidate = (raw as LogoRef).public_url || (raw as LogoRef).url;
    const safe = sanitizeBrandingUrl(candidate);
    if (!safe) return null;
    const assetId = (raw as LogoRef).media_asset_id;
    return appendMediaAssetVersion(safe, typeof assetId === 'number' ? assetId : null);
  }
  return null;
}

function bindBrandingImageFallback(img: HTMLImageElement | null, defaultFallback: string): void {
  if (!img) return;
  const fallbackSrc = img.dataset.fallbackSrc || defaultFallback;
  img.dataset.fallbackSrc = fallbackSrc;
  if (img.dataset.fallbackBound === '1') return;
  img.dataset.fallbackBound = '1';
  img.addEventListener('error', () => {
    const targetFallback = img.dataset.fallbackSrc || defaultFallback;
    if (!targetFallback || img.dataset.fallbackApplied === '1') return;
    if (img.getAttribute('src') === targetFallback) return;
    img.dataset.fallbackApplied = '1';
    img.setAttribute('src', targetFallback);
  });
}

function bindAllBrandingFallbacks(doc: Document): void {
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#brand-wordmark-title .brand-isologo.isologo-negativo'), '/assets/isologo-negativo.svg');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#brand-wordmark-title .brand-isologo.isologo-positivo'), '/assets/isologo-positivo.svg');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#capsule-brand-link .brand-isologo.isologo-negativo'), '/assets/isologo-negativo.svg');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#capsule-brand-link .brand-isologo.isologo-positivo'), '/assets/isologo-positivo.svg');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#capsule-brand-link .orb-brand-logo.orb-logo-dark'), '/assets/ZEZ_LOGO_DARK.png');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('#capsule-brand-link .orb-brand-logo.orb-logo-light'), '/assets/ZEZ_LOGO_LIGHT.png');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('.public-footer .footer-brand .brand-isologo.isologo-negativo'), '/assets/isologo-negativo.svg');
  bindBrandingImageFallback(doc.querySelector<HTMLImageElement>('.public-footer .footer-brand .brand-isologo.isologo-positivo'), '/assets/isologo-positivo.svg');
}

function updateImageElement(
  img: HTMLImageElement | null,
  url: string | null,
  alt?: string | null
): void {
  if (!img || !url) return;
  img.removeAttribute('srcset');
  img.removeAttribute('sizes');
  delete img.dataset.fallbackApplied;
  img.src = url;
  img.dataset.originalSrc = url;
  if (alt) {
    img.alt = alt;
  }
}

function upsertOptionalTextElement(
  container: Element | null,
  selector: string,
  tagName: keyof HTMLElementTagNameMap,
  className: string,
  text: string | null | undefined,
  position: 'prepend' | 'append' | { before: Element | null },
  scopeAttr: string | null,
  doc: Document
): void {
  if (!container) return;
  const existing = container.querySelector<HTMLElement>(selector);
  const cleanText = typeof text === 'string' ? text.trim() : '';

  if (!cleanText) {
    if (existing) existing.remove();
    return;
  }

  if (existing) {
    existing.textContent = cleanText;
    return;
  }

  const created = doc.createElement(tagName);
  created.className = className;
  created.textContent = cleanText;
  stampAstroScope(created, scopeAttr);

  if (position === 'prepend') {
    container.prepend(created);
  } else if (position === 'append') {
    container.appendChild(created);
  } else if (position.before && position.before.parentElement === container) {
    container.insertBefore(created, position.before);
  } else {
    container.appendChild(created);
  }
}

function hydrateThemeBackgrounds(
  sectionSelector: string,
  sectionPayload: { background_image_light?: MediaRef | string | null; background_image_dark?: MediaRef | string | null } | null | undefined,
  doc: Document
): void {
  if (!sectionPayload) return;
  const container = doc.querySelector(sectionSelector);
  if (!container) return;

  const lightLayer = container.querySelector<HTMLElement>('.theme-bg-layer--light');
  const darkLayer = container.querySelector<HTMLElement>('.theme-bg-layer--dark');
  const lightUrl = resolveMediaUrl(sectionPayload.background_image_light);
  const darkUrl = resolveMediaUrl(sectionPayload.background_image_dark);

  if (lightLayer) {
    lightLayer.style.backgroundImage = lightUrl ? toCssUrl(lightUrl) : '';
  }
  if (darkLayer) {
    darkLayer.style.backgroundImage = darkUrl ? toCssUrl(darkUrl) : '';
  }
}

/**
 * 1. Hidrata los 6 logotipos institucionales (Header principal, Cápsula Flotante y Footer).
 * Aplicable tanto en la portada (/) como en cualquier página secundaria bajo PublicLayout.
 */
export function applyBrandingContent(
  branding: BrandingSectionPayload | null | undefined,
  doc: Document = document
): void {
  if (!branding) return;

  bindAllBrandingFallbacks(doc);

  // Header principal
  const headerBrand = doc.getElementById('brand-wordmark-title');
  if (headerBrand) {
    updateImageElement(
      headerBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-negativo'),
      resolveBrandingUrl(branding.header_logo_dark),
      resolveMediaAlt(branding.header_logo_dark)
    );
    updateImageElement(
      headerBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-positivo'),
      resolveBrandingUrl(branding.header_logo_light),
      resolveMediaAlt(branding.header_logo_light)
    );
  }

  // Header flotante (Cápsula Líquida: estado expandido + orbe compacto sincronizado con CMS o restauración por defecto)
  const capsuleBrand = doc.getElementById('capsule-brand-link');
  if (capsuleBrand) {
    const floatingDarkUrl = resolveBrandingUrl(branding.floating_logo_dark);
    const floatingDarkAlt = resolveMediaAlt(branding.floating_logo_dark);
    const floatingLightUrl = resolveBrandingUrl(branding.floating_logo_light);
    const floatingLightAlt = resolveMediaAlt(branding.floating_logo_light);

    updateImageElement(
      capsuleBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-negativo'),
      floatingDarkUrl,
      floatingDarkAlt
    );
    updateImageElement(
      capsuleBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-positivo'),
      floatingLightUrl,
      floatingLightAlt
    );

    const orbDarkImg = capsuleBrand.querySelector<HTMLImageElement>('.orb-brand-logo.orb-logo-dark');
    if (floatingDarkUrl) {
      const targetOrbDark = floatingDarkUrl.endsWith('/assets/isologo-negativo.svg')
        ? '/assets/ZEZ_LOGO_DARK.png'
        : floatingDarkUrl;
      updateImageElement(orbDarkImg, targetOrbDark, '');
    }

    const orbLightImg = capsuleBrand.querySelector<HTMLImageElement>('.orb-brand-logo.orb-logo-light');
    if (floatingLightUrl) {
      const targetOrbLight = floatingLightUrl.endsWith('/assets/isologo-positivo.svg')
        ? '/assets/ZEZ_LOGO_LIGHT.png'
        : floatingLightUrl;
      updateImageElement(orbLightImg, targetOrbLight, '');
    }
  }

  // Footer corporativo
  const footerBrand = doc.querySelector('.public-footer .footer-brand');
  if (footerBrand) {
    updateImageElement(
      footerBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-negativo'),
      resolveBrandingUrl(branding.footer_logo_dark),
      resolveMediaAlt(branding.footer_logo_dark)
    );
    updateImageElement(
      footerBrand.querySelector<HTMLImageElement>('.brand-isologo.isologo-positivo'),
      resolveBrandingUrl(branding.footer_logo_light),
      resolveMediaAlt(branding.footer_logo_light)
    );
  }
}

/**
 * 1b. Hidrata los Metadatos para Buscadores (SEO) exclusivamente en la portada (scope: 'full').
 */
export function applySeoContent(
  seo: SeoSectionPayload | null | undefined,
  doc: Document = document
): void {
  if (!seo) return;

  const cleanTitle = typeof seo.title === 'string' ? seo.title.trim() : '';
  const cleanDesc = typeof seo.description === 'string' ? seo.description.trim() : '';

  if (cleanTitle) {
    doc.title = `${cleanTitle} · ZAVEN`;
    const ogTitle = doc.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', cleanTitle);
    const twTitle = doc.querySelector<HTMLMetaElement>('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute('content', cleanTitle);
  }

  if (cleanDesc) {
    const metaDesc = doc.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', cleanDesc);
    const ogDesc = doc.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', cleanDesc);
    const twDesc = doc.querySelector<HTMLMetaElement>('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute('content', cleanDesc);

    const ldScripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
    ldScripts.forEach((script) => {
      try {
        const data = JSON.parse(script.textContent || '{}');
        if (Array.isArray(data['@graph'])) {
          const websiteNode = data['@graph'].find((n: any) => n && n['@type'] === 'WebSite');
          if (websiteNode) {
            websiteNode.description = cleanDesc;
            script.textContent = JSON.stringify(data);
          }
        }
      } catch {
        // Ignorar JSON-LD no parseable
      }
    });
  }
}

/**
 * 2. Hidrata la sección Hero (textos, CTA, proof strip, portadas Light/Dark y fondos en cascada).
 */
function applyHeroContent(hero: HeroSectionPayload | null | undefined, doc: Document): void {
  if (!hero) return;

  const lightLayer = doc.querySelector<HTMLElement>('.hero__bg-layer--light');
  const darkLayer = doc.querySelector<HTMLElement>('.hero__bg-layer--dark');
  const lightBgUrl = resolveMediaUrl(hero.background_image_light) || DEFAULT_HERO_BG_LIGHT;
  const darkBgUrl = resolveMediaUrl(hero.background_image_dark) || DEFAULT_HERO_BG_DARK;

  if (lightLayer) {
    lightLayer.style.backgroundImage =
      lightBgUrl !== DEFAULT_HERO_BG_LIGHT
        ? `${toCssUrl(lightBgUrl)}, ${toCssUrl(DEFAULT_HERO_BG_LIGHT)}`
        : toCssUrl(DEFAULT_HERO_BG_LIGHT);
  }
  if (darkLayer) {
    darkLayer.style.backgroundImage =
      darkBgUrl !== DEFAULT_HERO_BG_DARK
        ? `${toCssUrl(darkBgUrl)}, ${toCssUrl(DEFAULT_HERO_BG_DARK)}`
        : toCssUrl(DEFAULT_HERO_BG_DARK);
  }

  const badgeEl = doc.querySelector<HTMLElement>('#hero-cinematic .hero-badge');
  if (badgeEl && hero.badge) badgeEl.textContent = hero.badge;

  const titleEl = doc.getElementById('hero-title');
  if (titleEl && hero.title) titleEl.textContent = hero.title;

  const leadEl = doc.querySelector<HTMLElement>('#hero-cinematic .hero-lead');
  if (leadEl && hero.lead) leadEl.textContent = hero.lead;

  const ctaBtn = doc.getElementById('hero-cta-btn');
  if (ctaBtn) {
    // Limpieza defensiva de textos duplicados heredados (.visually-hidden) en HTML estático antiguo
    ctaBtn.querySelectorAll('.visually-hidden').forEach((node) => node.remove());
    const safeDest = sanitizeHref(hero.cta_destination);
    if (safeDest) ctaBtn.setAttribute('href', safeDest);
    if (hero.cta_text) {
      const ctaSpan = ctaBtn.querySelector<HTMLElement>('span:not(.visually-hidden)');
      if (ctaSpan) ctaSpan.textContent = hero.cta_text;
      ctaBtn.setAttribute('aria-label', hero.cta_text);
      const heroIcon = ctaBtn.querySelector<SVGElement>('.hero-icon');
      if (heroIcon) {
        heroIcon.toggleAttribute('hidden', CTA_ARROW_GLYPH_RE.test(hero.cta_text));
      }
    }
  }

  const proofTextEl = doc.querySelector<HTMLElement>('#hero-cinematic .hero-proof-strip .proof-text');
  if (proofTextEl && hero.proof_strip_text) {
    proofTextEl.textContent = hero.proof_strip_text;
  }

  const canonicalCoverUrl = resolveMediaUrl(hero.cover_image);
  const canonicalCoverAlt = resolveMediaAlt(hero.cover_image);

  const lightCoverUrl = resolveMediaUrl(hero.cover_image_light) || canonicalCoverUrl;
  const lightCoverAlt = resolveMediaAlt(hero.cover_image_light) || canonicalCoverAlt;
  const darkCoverUrl = resolveMediaUrl(hero.cover_image_dark) || canonicalCoverUrl;
  const darkCoverAlt = resolveMediaAlt(hero.cover_image_dark) || canonicalCoverAlt;

  updateImageElement(
    doc.querySelector<HTMLImageElement>('.hero-cover-layer--light img'),
    lightCoverUrl,
    lightCoverAlt
  );
  updateImageElement(
    doc.querySelector<HTMLImageElement>('.hero-cover-layer--dark img'),
    darkCoverUrl,
    darkCoverAlt
  );
}

/**
 * 3. Hidrata Tagline Reveal (etiqueta, frase descompuesta por palabra sin XSS y fondos temáticos).
 */
function applyTaglineContent(tagline: TaglineSectionPayload | null | undefined, doc: Document): void {
  if (!tagline) return;
  hydrateThemeBackgrounds('#tagline-reveal', tagline, doc);

  const section = doc.getElementById('tagline-reveal');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section) || getAstroScopeAttr(section.querySelector('.tagline-quote'));

  const labelEl = section.querySelector<HTMLElement>('.tagline-label');
  if (labelEl && tagline.label) {
    labelEl.textContent = tagline.label;
  }

  if (tagline.quote) {
    const hiddenEl = section.querySelector<HTMLElement>('.visually-hidden');
    if (hiddenEl) hiddenEl.textContent = tagline.quote;

    const quoteEl = section.querySelector<HTMLElement>('.tagline-quote');
    if (quoteEl) {
      const words = tagline.quote.trim().split(/\s+/).filter(Boolean);
      const wordNodes = words.map((word, index) => {
        const span = doc.createElement('span');
        span.className = 'reveal-word';
        span.dataset.wordIndex = String(index);
        span.style.setProperty('--word-index', String(index));
        span.style.setProperty('--total-words', String(words.length));
        span.textContent = `${word}\u00A0`;
        stampAstroScope(span, scopeAttr);
        return span;
      });
      quoteEl.replaceChildren(...wordNodes);
    }
  }
}

/**
 * 4. Hidrata Beneficios (encabezados, 1..4 tarjetas con iconos SVG sanitizados, indicadores y fondos).
 */
function applyBenefitsContent(benefits: BenefitsSectionPayload | null | undefined, doc: Document): void {
  if (!benefits) return;
  hydrateThemeBackgrounds('#beneficios-showcase', benefits, doc);

  const section = doc.getElementById('beneficios-showcase');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section) || getAstroScopeAttr(doc.getElementById('benefits-grid'));

  const header = section.querySelector('.benefits-header');
  const heading = doc.getElementById('benefits-heading');
  if (heading && benefits.title) heading.textContent = benefits.title;

  if (benefits.badge !== undefined) {
    upsertOptionalTextElement(header, '.benefits-badge', 'span', 'benefits-badge', benefits.badge, 'prepend', scopeAttr, doc);
  }
  if (benefits.subtitle !== undefined) {
    upsertOptionalTextElement(header, '.benefits-subtitle', 'p', 'benefits-subtitle', benefits.subtitle, 'append', scopeAttr, doc);
  }

  if (Array.isArray(benefits.items) && benefits.items.length > 0) {
    const grid = doc.getElementById('benefits-grid');
    if (grid) {
      const cardNodes = benefits.items.slice(0, 4).map((item, idx) => {
        const article = doc.createElement('article');
        article.className = 'benefit-card benefit-card-3d benefit-card-interactive';
        article.dataset.cardIndex = String(idx);

        const iconBox = doc.createElement('div');
        iconBox.className = 'benefit-icon-box';
        const customSvg = sanitizeSvgIcon(item.icon_svg, doc);
        const fallbackSvg = sanitizeSvgIcon(DEFAULT_BENEFIT_ICON_SVGS[idx % DEFAULT_BENEFIT_ICON_SVGS.length], doc);
        const iconNode = customSvg || fallbackSvg;
        if (iconNode) {
          iconBox.replaceChildren(iconNode);
        }

        const titleEl = doc.createElement('h3');
        titleEl.className = 'benefit-card-title';
        titleEl.textContent = item.title;

        const descEl = doc.createElement('p');
        descEl.className = 'benefit-card-desc';
        descEl.textContent = item.description;

        article.append(iconBox, titleEl, descEl);
        stampAstroScope(article, scopeAttr);
        return article;
      });
      grid.replaceChildren(...cardNodes);
    }

    const indicators = section.querySelector('.benefits-carousel-indicators');
    if (indicators) {
      const count = Math.min(4, benefits.items.length);
      const dots = Array.from({ length: count }, (_, idx) => {
        const dot = doc.createElement('span');
        dot.className = `carousel-indicator-dot${idx === 0 ? ' active' : ''}`;
        dot.dataset.dotIndex = String(idx);
        stampAstroScope(dot, scopeAttr);
        return dot;
      });
      indicators.replaceChildren(...dots);
    }
  }
}

/**
 * 5. Hidrata Cómo Funciona (encabezados, los 3 pasos fijos 01..03 in-place y fondos temáticos).
 */
function applyHowItWorksContent(howItWorks: HowItWorksSectionPayload | null | undefined, doc: Document): void {
  if (!howItWorks) return;
  hydrateThemeBackgrounds('#como-funciona-showcase', howItWorks, doc);

  const section = doc.getElementById('como-funciona-showcase');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section);

  const header = section.querySelector('.how-header');
  const heading = doc.getElementById('how-heading');
  if (heading && howItWorks.title) heading.textContent = howItWorks.title;

  if (howItWorks.badge !== undefined) {
    upsertOptionalTextElement(header, '.how-badge', 'span', 'how-badge', howItWorks.badge, 'prepend', scopeAttr, doc);
  }
  if (howItWorks.subtitle !== undefined) {
    upsertOptionalTextElement(header, '.how-subtitle', 'p', 'how-subtitle', howItWorks.subtitle, 'append', scopeAttr, doc);
  }

  if (Array.isArray(howItWorks.steps) && howItWorks.steps.length === 3) {
    const fixedNumbers = ['01', '02', '03'];
    howItWorks.steps.forEach((step, idx) => {
      const stepEl = doc.getElementById(`step-${idx + 1}`) || section.querySelector(`[data-step="${idx + 1}"]`);
      if (!stepEl) return;
      const numEl = stepEl.querySelector<HTMLElement>('.step-number-badge');
      const titleEl = stepEl.querySelector<HTMLElement>('.step-card-title');
      const descEl = stepEl.querySelector<HTMLElement>('.step-card-desc');
      if (numEl) numEl.textContent = fixedNumbers[idx];
      if (titleEl && step.title) titleEl.textContent = step.title;
      if (descEl && step.description) descEl.textContent = step.description;
    });
  }
}

/**
 * 6. Hidrata los textos editoriales del pasillo Drop Gallery 3D sin acoplar la geometría WebGL.
 */
function applyDropGalleryContent(dropGallery: DropGallerySectionPayload | null | undefined, doc: Document): void {
  if (!dropGallery) return;
  const section = doc.getElementById('drop-activo');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section);

  const titlesWrap = section.querySelector('.aisle__titles');
  const titleEl = doc.getElementById('aisle-title');
  if (titleEl && dropGallery.title) {
    titleEl.textContent = dropGallery.title;
  }

  if (titlesWrap && dropGallery.eyebrow !== undefined) {
    const cleanEyebrow = typeof dropGallery.eyebrow === 'string' ? dropGallery.eyebrow.trim() : '';
    const existingEyebrow = titlesWrap.querySelector<HTMLElement>('.eyebrow');
    if (!cleanEyebrow) {
      if (existingEyebrow) existingEyebrow.remove();
    } else {
      const eyebrowEl = existingEyebrow || doc.createElement('p');
      eyebrowEl.className = 'eyebrow';
      const dot = doc.createElement('span');
      dot.className = 'pulse-dot';
      dot.setAttribute('aria-hidden', 'true');
      eyebrowEl.replaceChildren(dot, doc.createTextNode(cleanEyebrow));
      stampAstroScope(eyebrowEl, scopeAttr);
      if (!existingEyebrow) {
        titlesWrap.prepend(eyebrowEl);
      }
    }
  }

  const mouseHintEl = section.querySelector<HTMLElement>('#hint .mouse');
  if (mouseHintEl && dropGallery.mouse_hint) {
    mouseHintEl.textContent = dropGallery.mouse_hint;
  }

  const touchHintEl = section.querySelector<HTMLElement>('#hint .touch');
  if (touchHintEl && dropGallery.touch_hint) {
    touchHintEl.textContent = dropGallery.touch_hint;
  }

  const tagEl = doc.getElementById('tag');
  const tagCtaEl = tagEl?.querySelector<HTMLElement>('.tag__cta');
  if (tagEl && dropGallery.tag_action_text) {
    tagEl.dataset.tagActionText = dropGallery.tag_action_text;
    if (tagCtaEl) {
      tagCtaEl.textContent = dropGallery.tag_action_text;
    }
  }

  // Sincronización del mural al final del pasillo 3D (modo texto o imagen)
  const endWallMode = dropGallery.end_wall_mode === 'image' ? 'image' : 'text';
  const endWallTitle =
    dropGallery.end_wall_title !== undefined && dropGallery.end_wall_title !== null
      ? dropGallery.end_wall_title
      : 'ZAVEN';
  const endWallSubtitle =
    dropGallery.end_wall_subtitle !== undefined && dropGallery.end_wall_subtitle !== null
      ? dropGallery.end_wall_subtitle
      : 'FIN DEL PASILLO · EXPLORA LAS COLECCIONES';
  const endWallImageUrl = resolveMediaUrl(dropGallery.end_wall_image) || '';

  section.dataset.endWallMode = endWallMode;
  section.dataset.endWallTitle = endWallTitle;
  section.dataset.endWallSubtitle = endWallSubtitle;
  section.dataset.endWallImageUrl = endWallImageUrl;
}

/**
 * 7. Hidrata Prueba Social (métricas, testimonios ordenados por position, paginación y fondos).
 */
function applySocialProofContent(socialProof: SocialProofSectionPayload | null | undefined, doc: Document): void {
  if (!socialProof) return;
  hydrateThemeBackgrounds('#social-proof-showcase', socialProof, doc);

  const section = doc.getElementById('social-proof-showcase');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section) || getAstroScopeAttr(doc.getElementById('testimonials-track'));

  const header = section.querySelector('.proof-header');
  const heading = doc.getElementById('proof-heading');
  if (heading && socialProof.title) heading.textContent = socialProof.title;

  if (socialProof.badge !== undefined) {
    upsertOptionalTextElement(header, '.proof-badge', 'span', 'proof-badge', socialProof.badge, 'prepend', scopeAttr, doc);
  }
  if (socialProof.subtitle !== undefined) {
    upsertOptionalTextElement(header, '.proof-subtitle', 'p', 'proof-subtitle', socialProof.subtitle, 'append', scopeAttr, doc);
  }

  if (Array.isArray(socialProof.stats) && socialProof.stats.length > 0) {
    const statsBar = section.querySelector('.stats-bar');
    if (statsBar) {
      const statNodes = socialProof.stats.slice(0, 4).map((stat) => {
        const item = doc.createElement('div');
        item.className = 'stat-item';

        const val = doc.createElement('span');
        val.className = 'stat-value';
        val.textContent = stat.value;

        const lbl = doc.createElement('span');
        lbl.className = 'stat-label';
        lbl.textContent = stat.label;

        item.append(val, lbl);
        stampAstroScope(item, scopeAttr);
        return item;
      });
      statsBar.replaceChildren(...statNodes);
    }
  }

  if (Array.isArray(socialProof.testimonials) && socialProof.testimonials.length > 0) {
    const ordered = socialProof.testimonials.toSorted((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const track = doc.getElementById('testimonials-track');

    if (track) {
      const slideNodes = ordered.map((t, idx) => {
        const article = doc.createElement('article');
        article.className = 'testimonial-card';
        article.dataset.carouselSlide = String(idx);
        article.setAttribute('aria-roledescription', 'diapositiva');
        article.setAttribute('aria-label', `Testimonio ${idx + 1} de ${ordered.length}`);

        const stars = doc.createElement('div');
        stars.className = 'rating-stars';
        stars.setAttribute('aria-label', 'Calificación 5 de 5 estrellas');
        for (let i = 0; i < 5; i++) {
          const svg = doc.createElementNS(SVG_NS, 'svg');
          svg.setAttribute('class', 'star-icon');
          svg.setAttribute('xmlns', SVG_NS);
          svg.setAttribute('width', '16');
          svg.setAttribute('height', '16');
          svg.setAttribute('viewBox', '0 0 256 256');
          svg.setAttribute('fill', 'currentColor');
          svg.setAttribute('aria-hidden', 'true');
          const p = doc.createElementNS(SVG_NS, 'path');
          p.setAttribute('d', STAR_SVG_PATH);
          svg.appendChild(p);
          stars.appendChild(svg);
        }

        const quoteEl = doc.createElement('p');
        quoteEl.className = 'testimonial-quote';
        quoteEl.textContent = `"${t.quote}"`;

        const meta = doc.createElement('div');
        meta.className = 'author-meta';

        const nameEl = doc.createElement('span');
        nameEl.className = 'author-name';
        nameEl.textContent = t.author;
        meta.appendChild(nameEl);

        const detailParts = [t.role, t.city].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        if (detailParts.length > 0) {
          const detailsEl = doc.createElement('span');
          detailsEl.className = 'author-details';
          detailsEl.textContent = detailParts.join(' · ');
          meta.appendChild(detailsEl);
        }

        if (t.item && t.item.trim()) {
          const itemEl = doc.createElement('span');
          itemEl.className = 'author-item';
          itemEl.textContent = t.item.trim();
          meta.appendChild(itemEl);
        }

        article.append(stars, quoteEl, meta);
        stampAstroScope(article, scopeAttr);
        return article;
      });
      track.replaceChildren(...slideNodes);
    }

    const pagination = section.querySelector('.carousel-pagination');
    if (pagination) {
      const dots = ordered.map((_, idx) => {
        const dot = doc.createElement('span');
        dot.className = `carousel-dot${idx === 0 ? ' is-active' : ''}`;
        dot.dataset.carouselDot = String(idx);
        stampAstroScope(dot, scopeAttr);
        return dot;
      });
      pagination.replaceChildren(...dots);
    }
  }
}

/**
 * 8. Hidrata FAQ (acordeones ordenados por position, JSON-LD Schema.org FAQPage y fondos temáticos).
 */
function applyFaqContent(faq: FaqSectionPayload | null | undefined, doc: Document): void {
  if (!faq) return;
  hydrateThemeBackgrounds('#faq-showcase', faq, doc);

  const section = doc.getElementById('faq-showcase');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section) || getAstroScopeAttr(section.querySelector('.faq-accordion-list'));

  const header = section.querySelector('.faq-header');
  const heading = doc.getElementById('faq-heading');
  if (heading && faq.title) heading.textContent = faq.title;

  if (faq.badge !== undefined) {
    upsertOptionalTextElement(header, '.faq-badge', 'span', 'faq-badge', faq.badge, 'prepend', scopeAttr, doc);
  }
  if (faq.subtitle !== undefined) {
    upsertOptionalTextElement(header, '.faq-subtitle', 'p', 'faq-subtitle', faq.subtitle, 'append', scopeAttr, doc);
  }

  if (Array.isArray(faq.items) && faq.items.length > 0) {
    const ordered = faq.items.toSorted((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const list = section.querySelector('.faq-accordion-list');

    if (list) {
      const itemNodes = ordered.map((item) => {
        const details = doc.createElement('details');
        details.className = 'faq-item';
        if (item.id) details.id = item.id;
        details.dataset.revealItem = 'faq';

        const summary = doc.createElement('summary');
        summary.className = 'faq-summary';

        const qSpan = doc.createElement('span');
        qSpan.className = 'faq-question-text';
        qSpan.textContent = item.question;

        const chevronSpan = doc.createElement('span');
        chevronSpan.className = 'faq-chevron';
        chevronSpan.setAttribute('aria-hidden', 'true');
        const svg = doc.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('xmlns', SVG_NS);
        svg.setAttribute('width', '20');
        svg.setAttribute('height', '20');
        svg.setAttribute('viewBox', '0 0 256 256');
        svg.setAttribute('fill', 'currentColor');
        const path = doc.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', FAQ_CHEVRON_SVG_PATH);
        svg.appendChild(path);
        chevronSpan.appendChild(svg);

        summary.append(qSpan, chevronSpan);

        const answerWrap = doc.createElement('div');
        answerWrap.className = 'faq-answer';
        const answerP = doc.createElement('p');
        answerP.className = 'faq-answer-text';
        answerP.textContent = item.answer;
        answerWrap.appendChild(answerP);

        details.append(summary, answerWrap);
        stampAstroScope(details, scopeAttr);
        return details;
      });
      list.replaceChildren(...itemNodes);
    }

    // Sincronizar Schema.org JSON-LD FAQPage
    const ldScripts = doc.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]');
    ldScripts.forEach((script) => {
      try {
        const data = JSON.parse(script.textContent || '{}');
        if (Array.isArray(data['@graph'])) {
          const faqNode = data['@graph'].find((n: any) => n && n['@type'] === 'FAQPage');
          if (faqNode) {
            faqNode.mainEntity = ordered.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer,
              },
            }));
            script.textContent = JSON.stringify(data);
          }
        }
      } catch {
        // Ignorar JSON-LD no parseable
      }
    });
  }
}

/**
 * 9. Hidrata CTA Final (textos, botón primario, divisor, formulario de leads y fondos temáticos).
 */
function applyFinalCtaContent(finalCta: FinalCtaSectionPayload | null | undefined, doc: Document): void {
  if (!finalCta) return;
  hydrateThemeBackgrounds('#final-cta-showcase', finalCta, doc);

  const section = doc.getElementById('final-cta-showcase') || doc.querySelector('.final-cta-section-card');
  if (!section) return;
  const scopeAttr = getAstroScopeAttr(section);

  const contentWrap = section.querySelector('.final-cta-content');
  const heading = doc.getElementById('final-cta-heading');
  if (heading && finalCta.title) heading.textContent = finalCta.title;

  if (finalCta.badge !== undefined) {
    upsertOptionalTextElement(contentWrap, '.final-cta-badge', 'span', 'final-cta-badge', finalCta.badge, 'prepend', scopeAttr, doc);
  }

  const descEl = section.querySelector<HTMLElement>('.final-cta-desc');
  if (descEl && finalCta.description) descEl.textContent = finalCta.description;

  const ctaBtn = doc.getElementById('final-primary-cta');
  if (ctaBtn) {
    ctaBtn.querySelectorAll('.visually-hidden').forEach((node) => node.remove());
    const safeDest = sanitizeHref(finalCta.cta_destination);
    if (safeDest) ctaBtn.setAttribute('href', safeDest);
    if (finalCta.cta_text) {
      const span = ctaBtn.querySelector<HTMLElement>('span:not(.visually-hidden)');
      if (span) span.textContent = finalCta.cta_text;
      ctaBtn.setAttribute('aria-label', finalCta.cta_text);
      const arrowIcon = ctaBtn.querySelector<SVGElement>('.cta-arrow-icon, .final-icon');
      if (arrowIcon) {
        arrowIcon.toggleAttribute('hidden', CTA_ARROW_GLYPH_RE.test(finalCta.cta_text));
      }
    }
  }

  if (contentWrap && finalCta.divider_text !== undefined) {
    const cleanDivider = typeof finalCta.divider_text === 'string' ? finalCta.divider_text.trim() : '';
    const existingDivider = contentWrap.querySelector<HTMLElement>('.final-divider');
    if (!cleanDivider) {
      if (existingDivider) existingDivider.remove();
    } else if (existingDivider) {
      const textEl = existingDivider.querySelector<HTMLElement>('.divider-text');
      if (textEl) textEl.textContent = cleanDivider;
    } else {
      const dividerDiv = doc.createElement('div');
      dividerDiv.className = 'final-divider';
      const span = doc.createElement('span');
      span.className = 'divider-text';
      span.textContent = cleanDivider;
      dividerDiv.appendChild(span);
      stampAstroScope(dividerDiv, scopeAttr);
      const leadWrapper = contentWrap.querySelector('.lead-form-wrapper');
      if (leadWrapper) {
        contentWrap.insertBefore(dividerDiv, leadWrapper);
      } else {
        contentWrap.appendChild(dividerDiv);
      }
    }
  }

  if (finalCta.lead_form) {
    const leadWrapper = section.querySelector('.lead-form-wrapper');
    const leadTitle = leadWrapper?.querySelector<HTMLElement>('.lead-title');
    const leadDesc = leadWrapper?.querySelector<HTMLElement>('.lead-description');
    const leadBtnText = leadWrapper?.querySelector<HTMLElement>('.lead-submit-btn .btn-text');
    if (leadTitle && finalCta.lead_form.title) leadTitle.textContent = finalCta.lead_form.title;
    if (leadDesc && finalCta.lead_form.description) leadDesc.textContent = finalCta.lead_form.description;
    if (leadBtnText && typeof finalCta.lead_form.button_text === 'string' && finalCta.lead_form.button_text.trim()) {
      leadBtnText.textContent = finalCta.lead_form.button_text.trim();
    }
  }
}

/**
 * Aplica de manera determinista el payload publicado completo sobre el DOM del Storefront.
 */
export function applyStorefrontContent(
  content: Partial<PublicStorefrontContent> | null | undefined,
  doc: Document = document
): void {
  if (!content) return;

  applyBrandingContent(content.branding, doc);
  applySeoContent(content.seo, doc);
  applyHeroContent(content.hero, doc);
  applyTaglineContent(content.tagline, doc);
  applyBenefitsContent(content.benefits, doc);
  applyHowItWorksContent(content.how_it_works, doc);
  applyDropGalleryContent(content.drop_gallery, doc);
  applySocialProofContent(content.social_proof, doc);
  applyFaqContent(content.faq, doc);
  applyFinalCtaContent(content.final_cta, doc);

  doc.dispatchEvent(
    new CustomEvent(STOREFRONT_HYDRATED_EVENT, {
      detail: { content },
      bubbles: true,
    })
  );
}

/**
 * Obtiene el contenido publicado actual desde DemoStorage (si el modo demo está activo)
 * o desde GET /v1/storefront con cache-busting (sin caché del navegador ni de CDN).
 * Deduplica llamadas simultáneas en la misma carga de página.
 */
export async function fetchLiveStorefrontContent(options: { force?: boolean } = {}): Promise<Partial<PublicStorefrontContent> | null> {
  if (typeof window === 'undefined') return null;

  if (SessionManager.isDemoActive()) {
    const demoContent = DemoStorage.getStorefrontContent();
    cachedContent = demoContent;
    return demoContent;
  }

  if (!options.force && cachedContent) {
    return cachedContent;
  }

  if (!options.force && inFlightFetch) {
    return inFlightFetch;
  }

  const baseUrl = resolveStorefrontApiUrl();
  const requestUrl = `${baseUrl}?t=${Date.now()}`;
  const fetchInit: RequestInit = {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  };
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    fetchInit.signal = AbortSignal.timeout(8000);
  }

  const reqPromise = fetch(requestUrl, fetchInit)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as Partial<PublicStorefrontContent>;
      cachedContent = data;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlightFetch = null;
    });

  inFlightFetch = reqPromise;
  return reqPromise;
}

export async function hydrateStorefront(
  options: { scope?: 'branding' | 'full'; force?: boolean; doc?: Document } = {}
): Promise<Partial<PublicStorefrontContent> | null> {
  const scope = options.scope || 'full';
  const doc = options.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;

  const liveContent = await fetchLiveStorefrontContent({ force: options.force });
  if (!liveContent) return null;

  if (scope === 'branding') {
    applyBrandingContent(liveContent.branding, doc);
  } else {
    applyStorefrontContent(liveContent, doc);
  }

  return liveContent;
}

/**
 * Inicia la hidratación dinámica y suscribe sincronización multi-pestaña (storage)
 * y restauración desde bfcache (pageshow) para reflejar publicaciones al instante.
 */
export function initStorefrontLiveSync(options: { scope?: 'branding' | 'full' } = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const requestedScope = options.scope || 'full';
  if (requestedScope === 'full') {
    liveSyncScope = 'full';
  }

  const run = (force = false) => {
    void hydrateStorefront({ scope: liveSyncScope, force });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      bindAllBrandingFallbacks(document);
      run(false);
    }, { once: true });
  } else {
    bindAllBrandingFallbacks(document);
    run(false);
  }

  if (!liveSyncRegistered) {
    liveSyncRegistered = true;

    // Sincronización instantánea entre pestaña de Admin y pestaña de Storefront
    window.addEventListener('storage', (event: StorageEvent) => {
      if (
        event.key === STOREFRONT_PUBLISHED_SIGNAL_KEY ||
        event.key === 'zaven:demo:storefront_settings'
      ) {
        run(true);
      }
    });

    // Evitar contenido obsoleto al volver mediante historial del navegador (bfcache)
    window.addEventListener('pageshow', (event: PageTransitionEvent) => {
      if (event.persisted) {
        run(true);
      }
    });
  }
}
