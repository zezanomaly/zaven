/**
 * Controlador de la ficha informativa modal (Drawer / Info Panel) de Drop Gallery.
 * Feature Branch: 021-immersive-drop-gallery
 * Requerimientos: FR-010, FR-011, FR-012, FR-013, FR-014, FR-018
 * Equivalencia funcional con perchero-luxury.html adaptada a Colecciones ZAVEN.
 */

import { trackDrawerOpen, trackDrawerClose } from './interaction';
import { isUsableImageUrl, resolveProductImageUrl } from './state';
import { createNeutralSilhouetteDataUri } from './textures';
import type { CollectionOut, ProductCardOut } from '../../types/storefront';

export type CollectionWithProducts = CollectionOut & {
  products: ProductCardOut[];
  representativeProduct?: ProductCardOut | null;
  previewDataUrl?: string;
};

export interface DrawerCallbacks {
  onClose?: () => void;
  onSelectCollection?: (index: number) => void;
}

export function buildCollectionFilterUrl(collectionSlug: string): string {
  const cleanSlug = (collectionSlug || '').trim();
  if (!cleanSlug) return '/colecciones';
  return `/colecciones?collection=${encodeURIComponent(cleanSlug)}`;
}

export class DropGalleryDrawer {
  private drawerElement: HTMLElement | null = null;
  private panelInner: HTMLElement | null = null;
  private eyebrowElement: HTMLElement | null = null;
  private titleElement: HTMLElement | null = null;
  private coverImgElement: HTMLImageElement | null = null;
  private pieceBadgeElement: HTMLElement | null = null;
  private descElement: HTMLElement | null = null;
  private sizesElement: HTMLElement | null = null;
  private ctaElement: HTMLAnchorElement | null = null;
  private prevButton: HTMLButtonElement | null = null;
  private nextButton: HTMLButtonElement | null = null;
  private closeButton: HTMLButtonElement | null = null;
  private collMetaElement: HTMLElement | null = null;

  private collections: CollectionWithProducts[] = [];
  private currentIndex: number = -1;
  private isOpen: boolean = false;
  private callbacks: DrawerCallbacks;
  private selectedSize: string = 'M';

  constructor(callbacks: DrawerCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public init(collections: CollectionWithProducts[]): void {
    this.collections = collections;
    this.drawerElement = document.getElementById('drop-gallery-drawer') || document.getElementById('info');
    if (!this.drawerElement) return;

    this.panelInner = document.getElementById('infoInner') || (typeof this.drawerElement.querySelector === 'function' ? this.drawerElement.querySelector('.drawer-panel') : null);
    this.eyebrowElement = document.getElementById('drawer-eyebrow') || document.getElementById('iEyebrow');
    this.titleElement = document.getElementById('drawer-collection-title') || document.getElementById('iName');
    this.coverImgElement = document.getElementById('drawer-cover-img') as HTMLImageElement | null;
    this.pieceBadgeElement = document.getElementById('drawer-piece-badge');
    this.descElement = document.getElementById('drawer-collection-desc') || document.getElementById('iDesc');
    this.sizesElement = document.getElementById('drawer-sizes') || document.getElementById('iSizes');
    this.ctaElement = (document.getElementById('drawer-cta-btn') || document.getElementById('iLink')) as HTMLAnchorElement | null;
    this.prevButton = (document.getElementById('drawer-prev-btn') || document.getElementById('pagerPrev')) as HTMLButtonElement | null;
    this.nextButton = (document.getElementById('drawer-next-btn') || document.getElementById('pagerNext')) as HTMLButtonElement | null;
    this.closeButton = (document.getElementById('drawer-close-btn') || (typeof this.drawerElement.querySelector === 'function' ? this.drawerElement.querySelector('[data-close]') : null)) as HTMLButtonElement | null;
    this.collMetaElement = document.getElementById('iColl');

    this.attachEventListeners();
  }

  private attachEventListeners(): void {
    if (!this.drawerElement) return;

    this.closeButton?.addEventListener('click', () => this.close());

    this.prevButton?.addEventListener('click', () => this.navigate(-1));
    this.nextButton?.addEventListener('click', () => this.navigate(1));

    // Clic en el área de fondo fuera del panel modal (FR-013)
    this.drawerElement.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest && target.closest('[data-close]')) {
        this.close();
      } else if (target === this.drawerElement) {
        this.close();
      }
    });

    // Tecla Escape para cerrar (FR-013)
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'ArrowLeft') {
        this.navigate(-1);
      } else if (e.key === 'ArrowRight') {
        this.navigate(1);
      }
    });
  }

  public open(index: number, options: { focusInfo?: boolean } = {}): void {
    if (index < 0 || index >= this.collections.length || !this.drawerElement) return;

    const isSwap = this.isOpen && this.currentIndex !== index;
    this.currentIndex = index;
    this.isOpen = true;

    const col = this.collections[index];
    const repProd = col.representativeProduct;

    // Actualizar contenido de la ficha (sin visualización de precios)
    const prodCount = (col.products || []).length;
    if (this.eyebrowElement) {
      this.eyebrowElement.textContent = `Colección ZAVEN · 0${index + 1}`;
    }
    if (this.titleElement) {
      this.titleElement.textContent = col.name;
    }
    if (this.coverImgElement) {
      const fallbackSilhouetteUri = createNeutralSilhouetteDataUri(col.name);
      const candidateUrl =
        (repProd ? resolveProductImageUrl(repProd) : '') ||
        (isUsableImageUrl(col.cover_public_url) ? col.cover_public_url.trim() : '') ||
        '';
      const isFictionalUrl = !candidateUrl || candidateUrl.includes('res.cloudinary.com/zaven_cloudinary/');
      const resolvedUrl = col.previewDataUrl
        ? col.previewDataUrl
        : isFictionalUrl
          ? fallbackSilhouetteUri
          : candidateUrl;

      this.coverImgElement.onerror = () => {
        if (this.coverImgElement) {
          this.coverImgElement.onerror = null;
          this.coverImgElement.src = fallbackSilhouetteUri;
        }
      };
      this.coverImgElement.src = resolvedUrl;
      this.coverImgElement.alt = repProd?.cover_alt_text || col.cover_alt_text || `Imagen representativa de ${col.name}`;
    }
    if (this.pieceBadgeElement) {
      this.pieceBadgeElement.textContent = `${prodCount} ${prodCount === 1 ? 'Pieza' : 'Piezas'}`;
    }
    if (this.descElement) {
      this.descElement.textContent = col.description || 'Colección de autor ZAVEN';
    }

    // Selector de tallas accesible con aria-pressed
    if (this.sizesElement) {
      this.renderSizes(col);
    }

    // Enlace directo a la pantalla Colecciones con el filtro de la colección aplicado (FR-012)
    if (this.ctaElement) {
      const targetUrl = buildCollectionFilterUrl(col.slug);
      this.ctaElement.href = targetUrl;
      if (typeof this.ctaElement.setAttribute === 'function') {
        this.ctaElement.setAttribute('href', targetUrl);
        this.ctaElement.setAttribute('data-collection-slug', col.slug);
      }
      const ctaText = typeof this.ctaElement.querySelector === 'function' ? this.ctaElement.querySelector('span') : null;
      if (ctaText) {
        ctaText.textContent = `Ver colección ${col.name}`;
      }
    }

    // Información contextual de la pieza representativa
    if (this.collMetaElement) {
      const repLabel = repProd ? `Pieza representativa: ${repProd.name}` : `${prodCount} ${prodCount === 1 ? 'pieza' : 'piezas'}`;
      this.collMetaElement.textContent = `Colección ${index + 1} de ${this.collections.length} · ${repLabel}`;
    }

    // Actualizar estado del paginador
    if (this.prevButton) {
      this.prevButton.disabled = index === 0;
    }
    if (this.nextButton) {
      this.nextButton.disabled = index === this.collections.length - 1;
    }

    // Despliegue visual
    this.drawerElement.classList.remove('closed');
    this.drawerElement.classList.add('open', 'is-open');
    this.drawerElement.setAttribute('aria-hidden', 'false');
    (this.drawerElement as any).inert = false;

    // Animación suave de transición interna de contenido (equivalente al prototipo)
    if (isSwap && this.panelInner && 'animate' in this.panelInner) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduceMotion) {
        this.panelInner.animate(
          [
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' }
        );
      }
    }

    trackDrawerOpen(index, col.slug);

    // Notificar al lector de pantalla mediante región viva
    const liveRegion = document.getElementById('drop-gallery-live-region') || document.getElementById('liveRegion');
    if (liveRegion) {
      liveRegion.textContent = `Colección seleccionada: ${col.name}. ${col.description || ''}`;
    }

    if (options.focusInfo && this.ctaElement) {
      requestAnimationFrame(() => this.ctaElement?.focus({ preventScroll: true }));
    }
  }

  private renderSizes(col: CollectionWithProducts): void {
    const sizesEl = this.sizesElement;
    if (!sizesEl) return;
    if (typeof sizesEl.replaceChildren === 'function') {
      sizesEl.replaceChildren();
    } else {
      sizesEl.innerHTML = '';
    }

    const sizesSet = new Set<string>();
    (col.products || []).forEach((p) => {
      (p.available_sizes || []).forEach((s) => sizesSet.add(s));
    });
    const sizes = sizesSet.size > 0 ? Array.from(sizesSet) : ['S', 'M', 'L', 'XL'];

    sizes.forEach((sz) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'size';
      btn.textContent = sz;
      btn.setAttribute('aria-pressed', sz === this.selectedSize ? 'true' : 'false');
      btn.addEventListener('click', () => {
        this.selectedSize = sz;
        if (this.sizesElement) {
          Array.from(this.sizesElement.children).forEach((child) => {
            child.setAttribute('aria-pressed', child === btn ? 'true' : 'false');
          });
        }
      });
      sizesEl.appendChild(btn);
    });
  }

  public close(): void {
    if (!this.isOpen || !this.drawerElement) return;

    this.isOpen = false;
    this.currentIndex = -1;

    this.drawerElement.classList.remove('open', 'is-open');
    this.drawerElement.classList.add('closed');
    this.drawerElement.setAttribute('aria-hidden', 'true');

    setTimeout(() => {
      if (!this.isOpen && this.drawerElement) {
        (this.drawerElement as any).inert = true;
      }
    }, 600);

    trackDrawerClose();
    this.callbacks.onClose?.();
  }

  public navigate(direction: -1 | 1): void {
    if (!this.isOpen || this.currentIndex === -1) return;

    const newIndex = this.currentIndex + direction;
    if (newIndex >= 0 && newIndex < this.collections.length) {
      this.open(newIndex);
      this.callbacks.onSelectCollection?.(newIndex);
    }
  }

  public isDrawerOpen(): boolean {
    return this.isOpen;
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public setPreviewUrl(index: number, previewDataUrl: string): void {
    if (index < 0 || index >= this.collections.length || !previewDataUrl) return;
    this.collections[index].previewDataUrl = previewDataUrl;
    if (this.isOpen && this.currentIndex === index && this.coverImgElement) {
      this.coverImgElement.src = previewDataUrl;
    }
  }

  public getCtaHref(): string {
    return this.ctaElement?.href || '';
  }
}
