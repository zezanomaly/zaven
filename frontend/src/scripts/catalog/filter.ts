/**
 * Controlador de filtrado reactivo, sincronización de URL y consulta relacional
 * para la pantalla Colecciones del Storefront ZAVEN.
 */

import { publicApi } from '../../lib/public-api';
import { escapeHtml } from '../../lib/html';
import { formatCOP } from '../../lib/format';
import { syncUpcomingSection } from './upcoming';
import type { CollectionOut, ProductCardOut, FitTypeCode } from '../../types/storefront';

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface CatalogFilterState {
  collection: string;
  fit: string;
  size: string;
  minPrice?: number;
  maxPrice?: number;
}

/**
 * Valida si un identificador de colección cumple el formato canónico de slug en PostgreSQL.
 */
export function isValidCollectionSlug(slug: string): boolean {
  if (!slug || typeof slug !== 'string') return false;
  const clean = slug.trim();
  return clean.length > 0 && clean.length <= 80 && SLUG_PATTERN.test(clean);
}

/**
 * Extrae el estado inicial de los filtros desde los parámetros de consulta de la URL.
 * Soporta tanto la convención canónica (?collection=, ?fit=, ?size=) como alias en español (?coleccion=, ?corte=, ?talla=).
 */
export function parseCatalogUrlParams(searchString: string): CatalogFilterState {
  const params = new URLSearchParams(searchString || '');
  const rawCollection = params.get('collection') ?? params.get('coleccion') ?? '';
  const rawFit = params.get('fit') ?? params.get('corte') ?? '';
  const rawSize = params.get('size') ?? params.get('talla') ?? '';

  return {
    collection: rawCollection.trim(),
    fit: rawFit.trim(),
    size: rawSize.trim(),
  };
}

/**
 * Construye la query string canónica para sincronizar la URL mediante history.replaceState.
 */
export function buildCatalogUrlQuery(filters: Partial<CatalogFilterState>): string {
  const params = new URLSearchParams();
  if (filters.collection && filters.collection.trim()) {
    params.set('collection', filters.collection.trim());
  }
  if (filters.fit && filters.fit.trim()) {
    params.set('fit', filters.fit.trim());
  }
  if (filters.size && filters.size.trim()) {
    params.set('size', filters.size.trim());
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export interface FilterableProductItem {
  slug: string;
  collection_slug: string;
  fit_type_code: string;
  available_sizes: string[];
  price_cop?: number;
}

/**
 * Filtra un arreglo de piezas utilizando la relación real collection_slug, fit_type_code,
 * available_sizes y rango de precios.
 * Si el slug de colección recibido no existe en validCollectionSlugs (cuando se provee),
 * retorna un arreglo vacío garantizando integridad de datos.
 */
export function filterProductItems<T extends FilterableProductItem>(
  products: T[],
  filters: Partial<CatalogFilterState>,
  validCollectionSlugs?: Set<string> | string[]
): T[] {
  const targetCollection = (filters.collection || '').trim();
  const targetFit = (filters.fit || '').trim();
  const targetSize = (filters.size || '').trim();

  if (targetCollection) {
    if (!isValidCollectionSlug(targetCollection)) {
      return [];
    }
    if (validCollectionSlugs) {
      const slugSet = Array.isArray(validCollectionSlugs)
        ? new Set(validCollectionSlugs)
        : validCollectionSlugs;
      if (!slugSet.has(targetCollection)) {
        return [];
      }
    }
  }

  return (products || []).filter((p) => {
    if (targetCollection && p.collection_slug !== targetCollection) {
      return false;
    }
    if (targetFit && p.fit_type_code !== targetFit) {
      return false;
    }
    if (targetSize && !(p.available_sizes || []).includes(targetSize)) {
      return false;
    }
    if (filters.minPrice != null && (p.price_cop ?? 0) < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice != null && (p.price_cop ?? 0) > filters.maxPrice) {
      return false;
    }
    return true;
  });
}

/**
 * Sincroniza las opciones del selector <select id="filter-collection"> con las colecciones
 * en vivo obtenidas desde PostgreSQL / FastAPI.
 */
export function syncCollectionSelectOptions(
  selectEl: HTMLSelectElement,
  collections: CollectionOut[],
  selectedSlug: string
): { isKnownCollection: boolean; liveSlugs: Set<string> } {
  const liveCollections = (collections || []).filter(
    (c) => c.launch_phase === 'live' || !c.launch_phase
  );
  const liveSlugs = new Set<string>(liveCollections.map((c) => c.slug));

  if (typeof selectEl.replaceChildren === 'function') {
    selectEl.replaceChildren();
  } else {
    selectEl.innerHTML = '';
  }

  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'Todas las colecciones';
  selectEl.appendChild(defaultOpt);

  liveCollections.forEach((col) => {
    const opt = document.createElement('option');
    opt.value = col.slug;
    opt.textContent = col.name;
    selectEl.appendChild(opt);
  });

  const cleanSelected = (selectedSlug || '').trim();
  if (!cleanSelected) {
    selectEl.value = '';
    return { isKnownCollection: true, liveSlugs };
  }

  if (liveSlugs.has(cleanSelected)) {
    selectEl.value = cleanSelected;
    return { isKnownCollection: true, liveSlugs };
  }

  // Si la URL trae un slug que no corresponde a una colección existente,
  // agregamos una opción temporal para reflejar el filtro inválido y mostrar 0 resultados
  const unknownOpt = document.createElement('option');
  unknownOpt.value = cleanSelected;
  unknownOpt.textContent = `Colección no disponible (${cleanSelected})`;
  unknownOpt.setAttribute('data-invalid-collection', 'true');
  selectEl.appendChild(unknownOpt);
  selectEl.value = cleanSelected;

  return { isKnownCollection: false, liveSlugs };
}

/**
 * Normaliza y valida de manera segura la representación cromática de una variante.
 * Rechaza cualquier valor que no sea un código hexadecimal seguro (#RGB, #RRGGBB o #RRGGBBAA),
 * evitando inyecciones CSS o interpretaciones no válidas.
 */
export function resolveColorHex(color: { hex_code?: string; hex?: string }): string | undefined {
  if (!color) return undefined;
  const raw = (color.hex_code || color.hex || '').trim();
  if (/^#?[0-9a-fA-F]{3,8}$/.test(raw)) {
    return raw.startsWith('#') ? raw : `#${raw}`;
  }
  return undefined;
}

export const PRODUCT_FALLBACK_IMAGE = '/assets/prototipo_zaven.jpeg';

/**
 * Resuelve de manera segura la URL de portada de una prenda para renderizado en cliente.
 * Descarta claves crudas sin prefijo ('zaven/...') y URLs ficticias de zaven_cloudinary.
 */
export function resolveProductCoverUrl(
  product: Pick<ProductCardOut, 'cover_public_url' | 'cover_storage_key'>
): string {
  const candidates = [product.cover_public_url, product.cover_storage_key];
  for (const candidate of candidates) {
    const clean = (candidate || '').trim();
    if (!clean) continue;
    if (clean.includes('res.cloudinary.com/zaven_cloudinary/')) continue;
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/') || clean.startsWith('data:')) {
      return clean;
    }
  }
  return PRODUCT_FALLBACK_IMAGE;
}

/**
 * Construye una firma determinista para detectar cambios de portada, metadatos, precio o variantes.
 */
function buildProductHydrationSignature(prod: ProductCardOut): string {
  const cover = resolveProductCoverUrl(prod);
  const sizes = (prod.available_sizes || []).join(',');
  const colors = (prod.colors || [])
    .map((c) => `${c.code}:${c.hex_code || c.hex || ''}`)
    .join(',');
  return [
    cover,
    prod.cover_alt_text || '',
    prod.name,
    prod.concept_summary || '',
    String(prod.price_cop),
    prod.collection_slug,
    prod.collection_name,
    prod.fit_type_code || '',
    prod.availability_status,
    sizes,
    colors,
  ].join('|');
}

/**
 * Sincroniza el grid del catálogo con los datos frescos de la API,
 * actualizando tarjetas SSG obsoletas cuando cambia su firma e insertando piezas nuevas.
 */
export function syncCatalogGridFromApi(gridEl: HTMLElement, apiProducts: ProductCardOut[]): number {
  const list = apiProducts || [];
  const matchedSlugs = new Set<string>(list.map((p) => p.slug));

  const existingBySlug = new Map<string, HTMLElement>();
  gridEl.querySelectorAll<HTMLElement>('.catalog-product-item').forEach((el) => {
    const s = el.dataset.productSlug;
    if (s) existingBySlug.set(s, el);
  });

  list.forEach((prod) => {
    const hydratedSig = buildProductHydrationSignature(prod);
    const existingEl = existingBySlug.get(prod.slug);

    if (!existingEl) {
      const tempContainer = document.createElement('div');
      tempContainer.innerHTML = renderProductCardHtml(prod);
      const newCard = tempContainer.firstElementChild as HTMLElement | null;
      if (newCard) {
        newCard.dataset.hydratedSig = hydratedSig;
        gridEl.appendChild(newCard);
        existingBySlug.set(prod.slug, newCard);
      }
      return;
    }

    if (existingEl.dataset.hydratedSig !== hydratedSig) {
      const tempContainer = document.createElement('div');
      tempContainer.innerHTML = renderProductCardHtml(prod);
      const updatedCard = tempContainer.firstElementChild as HTMLElement | null;
      if (updatedCard) {
        updatedCard.dataset.hydratedSig = hydratedSig;
        existingEl.replaceWith(updatedCard);
        existingBySlug.set(prod.slug, updatedCard);
      }
    }
  });

  let visibleCount = 0;
  gridEl.querySelectorAll<HTMLElement>('.catalog-product-item').forEach((card) => {
    const slug = card.dataset.productSlug || '';
    if (matchedSlugs.has(slug)) {
      card.style.display = '';
      visibleCount++;
    } else {
      card.style.display = 'none';
    }
  });

  return visibleCount;
}

/**
 * Renderiza el marcado HTML de una tarjeta de producto para hidratación dinámica desde la API.
 */
export function renderProductCardHtml(product: ProductCardOut): string {
  const isSoldOut = product.availability_status === 'sold_out';
  const isLowStock = product.availability_status === 'low_stock';
  const coverUrl = resolveProductCoverUrl(product);
  const altText = product.cover_alt_text || `Camiseta de autor ${product.name}`;
  const sizesCsv = (product.available_sizes || []).join(',');

  const statusBadgeHtml = isSoldOut
    ? '<span class="badge badge-sold-out">Agotado</span>'
    : isLowStock
      ? '<span class="badge badge-low-stock">Últimas unidades</span>'
      : '';
  const cutBadgeHtml =
    product.fit_type_code === 'oversize'
      ? '<span class="badge badge-cut">Oversize</span>'
      : '';

  // Deduplicación defensiva de variantes de color (FR / Criterio 7)
  const uniqueColors = (product.colors || []).filter(
    (color: any, index: number, self: any[]) =>
      color && color.code && self.findIndex((c: any) => c.code === color.code) === index
  );

  const colorsHtml =
    uniqueColors.length > 0
      ? `<div class="color-dots" aria-label="Colores disponibles">
          ${uniqueColors
            .map((color: any) => {
              const hex = resolveColorHex(color);
              const styleAttr = hex ? ` style="background-color: ${escapeHtml(hex)};"` : '';
              return `<span class="color-dot"${styleAttr} title="${escapeHtml(color.name)}" aria-label="Color ${escapeHtml(color.name)}"></span>`;
            })
            .join('')}
        </div>`
      : '';

  return `
    <div
      class="catalog-product-item"
      data-product-slug="${escapeHtml(product.slug)}"
      data-collection="${escapeHtml(product.collection_slug)}"
      data-fit="${escapeHtml(product.fit_type_code || '')}"
      data-sizes="${escapeHtml(sizesCsv)}"
      data-price="${escapeHtml(String(product.price_cop))}"
    >
      <article class="product-card" aria-label="Prenda: ${escapeHtml(product.name)}">
        <a href="/productos/${encodeURIComponent(product.slug)}" class="card-link" aria-label="Ver ficha de ${escapeHtml(product.name)}">
          <div class="card-media-wrapper">
            <div class="relative overflow-hidden aspect-4/5 card-img">
              <img
                src="${escapeHtml(coverUrl)}"
                alt="${escapeHtml(altText)}"
                width="400"
                height="500"
                loading="lazy"
                decoding="async"
                onerror="this.onerror=null; this.src='/assets/prototipo_zaven.jpeg';"
                class="w-full h-full object-cover object-center transition-opacity duration-300"
              />
            </div>
            <div class="card-badges">
              ${statusBadgeHtml}
              ${cutBadgeHtml}
            </div>
          </div>
          <div class="card-body">
            <div class="card-meta">
              <span class="card-collection">${escapeHtml(product.collection_name)}</span>
            </div>
            <h2 class="card-title">${escapeHtml(product.name)}</h2>
            <p class="card-summary">${escapeHtml(product.concept_summary || '')}</p>
            <div class="card-footer">
              <span class="card-price">${escapeHtml(formatCOP(product.price_cop))}</span>
              ${colorsHtml}
            </div>
          </div>
        </a>
      </article>
    </div>
  `.trim();
}

/**
 * Inicializa la barra de filtros en la pantalla Colecciones (/colecciones).
 */
export async function initCatalogFilters(): Promise<void> {
  const collectionSelect = document.getElementById('filter-collection') as HTMLSelectElement | null;
  const fitSelect = document.getElementById('filter-fit') as HTMLSelectElement | null;
  const sizeSelect = document.getElementById('filter-size') as HTMLSelectElement | null;
  const resetBtn = document.getElementById('btn-reset-filters') as HTMLButtonElement | null;
  const counterEl = document.getElementById('filter-results-count');
  const emptyStateEl = document.getElementById('catalog-empty-state');
  const gridEl = document.getElementById('catalog-products-grid');

  if (!collectionSelect || !fitSelect || !sizeSelect || !resetBtn || !gridEl) return;

  // Evitar doble enlace de eventos en navegaciones SPA
  if (collectionSelect.dataset.initialized === 'true') return;
  collectionSelect.dataset.initialized = 'true';

  // Recolectar slugs inicialmente presentes en el selector SSR
  let knownLiveSlugs = new Set<string>(
    Array.from(collectionSelect.options)
      .map((o) => o.value.trim())
      .filter((v) => v.length > 0)
  );

  // 1. Leer estado inicial desde la URL (?collection=..., ?fit=..., ?size=...)
  const initialParams = parseCatalogUrlParams(window.location.search);

  if (initialParams.fit) {
    fitSelect.value = initialParams.fit;
  }
  if (initialParams.size) {
    sizeSelect.value = initialParams.size;
  }
  if (initialParams.collection) {
    if (knownLiveSlugs.has(initialParams.collection)) {
      collectionSelect.value = initialParams.collection;
    } else {
      const tempOpt = document.createElement('option');
      tempOpt.value = initialParams.collection;
      tempOpt.textContent = `Colección (${initialParams.collection})`;
      tempOpt.setAttribute('data-invalid-collection', 'true');
      collectionSelect.appendChild(tempOpt);
      collectionSelect.value = initialParams.collection;
    }
  }

  function removeTemporaryInvalidOption() {
    if (!collectionSelect) return;
    const invalidOpt = collectionSelect.querySelector('option[data-invalid-collection="true"]');
    if (invalidOpt && collectionSelect.value !== invalidOpt.getAttribute('value')) {
      invalidOpt.remove();
    }
  }

  function syncUrlState(state: CatalogFilterState) {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const query = buildCatalogUrlQuery(state);
    const newUrl = `${window.location.pathname}${query}`;
    window.history.replaceState(state, '', newUrl);
  }

  function updateVisibilityAndCounter(visibleCount: number) {
    if (counterEl) {
      counterEl.textContent = String(visibleCount);
    }
    if (emptyStateEl) {
      emptyStateEl.style.display = visibleCount === 0 ? 'block' : 'none';
    }
  }

  function applyDomFallbackFilter(state: CatalogFilterState) {
    if (!gridEl) return;
    const cards = gridEl.querySelectorAll<HTMLElement>('.catalog-product-item');

    const isCollectionValid =
      !state.collection ||
      (isValidCollectionSlug(state.collection) && knownLiveSlugs.has(state.collection));

    let visibleCount = 0;
    cards.forEach((card) => {
      if (!isCollectionValid) {
        card.style.display = 'none';
        return;
      }

      const cardCollection = card.dataset.collection || '';
      const cardFit = card.dataset.fit || '';
      const cardSizes = (card.dataset.sizes || '').split(',').filter(Boolean);

      const matchesCollection = !state.collection || cardCollection === state.collection;
      const matchesFit = !state.fit || cardFit === state.fit;
      const matchesSize = !state.size || cardSizes.includes(state.size);

      if (matchesCollection && matchesFit && matchesSize) {
        card.style.display = '';
        visibleCount++;
      } else {
        card.style.display = 'none';
      }
    });

    updateVisibilityAndCounter(visibleCount);
  }

  async function applyFilters() {
    if (!collectionSelect || !fitSelect || !sizeSelect || !gridEl) return;

    removeTemporaryInvalidOption();

    const state: CatalogFilterState = {
      collection: collectionSelect.value.trim(),
      fit: fitSelect.value.trim(),
      size: sizeSelect.value.trim(),
    };

    syncUrlState(state);

    // Si el slug de colección es sintácticamente inválido o no existe en las colecciones activas
    if (state.collection && (!isValidCollectionSlug(state.collection) || !knownLiveSlugs.has(state.collection))) {
      const cards = gridEl.querySelectorAll<HTMLElement>('.catalog-product-item');
      cards.forEach((c) => {
        c.style.display = 'none';
      });
      updateVisibilityAndCounter(0);
      return;
    }

    // Aplicar filtrado inmediato en DOM para respuesta instantánea y luego sincronizar con PostgreSQL
    applyDomFallbackFilter(state);

    try {
      const apiProducts = await publicApi.getProducts({
        collection: state.collection || undefined,
        fit: (state.fit as FitTypeCode) || undefined,
        size: state.size || undefined,
      });

      const visibleCount = syncCatalogGridFromApi(gridEl, apiProducts || []);
      updateVisibilityAndCounter(visibleCount);
    } catch {
      // Si la API no está disponible (modo estático offline), mantener el resultado del filtrado DOM
      applyDomFallbackFilter(state);
    }
  }

  // Vincular eventos de interacción
  collectionSelect.addEventListener('change', () => {
    void applyFilters();
  });
  fitSelect.addEventListener('change', () => {
    void applyFilters();
  });
  sizeSelect.addEventListener('change', () => {
    void applyFilters();
  });

  resetBtn.addEventListener('click', () => {
    collectionSelect.value = '';
    fitSelect.value = '';
    sizeSelect.value = '';
    removeTemporaryInvalidOption();
    void applyFilters();
  });

  // Aplicar filtrado inicial inmediato sobre el DOM pre-renderizado
  applyDomFallbackFilter({
    collection: collectionSelect.value.trim(),
    fit: fitSelect.value.trim(),
    size: sizeSelect.value.trim(),
  });

  // Sincronizar dinámicamente colecciones desde PostgreSQL (/v1/collections) y aplicar filtro real
  try {
    const remoteCollections = await publicApi.getCollections();
    if (Array.isArray(remoteCollections)) {
      syncUpcomingSection(remoteCollections);
      if (remoteCollections.length > 0) {
        const currentSelected = collectionSelect.value.trim();
        const { liveSlugs } = syncCollectionSelectOptions(
          collectionSelect,
          remoteCollections,
          currentSelected
        );
        knownLiveSlugs = liveSlugs;
      }
    }
  } catch {
    // Conservar colecciones renderizadas en servidor si falla la red
  }

  await applyFilters();
}
