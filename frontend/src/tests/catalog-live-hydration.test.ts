// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { syncCatalogGridFromApi } from '../scripts/catalog/filter';
import type { ProductCardOut } from '../types/storefront';

describe('Catalog Live Hydration over SSG Cards', () => {
  let gridEl: HTMLElement;

  const baseAnubis: ProductCardOut = {
    slug: 'anubis-guardian',
    code: 'ANGR01',
    name: 'ANUBIS GUARDIAN',
    concept_summary: null,
    price_cop: 145000,
    collection_slug: 'ilustracion-ornamental',
    collection_name: 'ANOMALY GRAPHICS',
    fit_type_code: 'oversize',
    cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
    cover_public_url: 'https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b',
    cover_alt_text: 'Camiseta beige ZEZ de Anubis',
    availability_status: 'available',
    available_sizes: ['M'],
    colors: [{ code: 'BEIG', name: 'BEIGE', hex_code: '#F5F5DC' }],
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="catalog-products-grid" class="catalog-grid">
        <div
          class="catalog-product-item"
          data-product-slug="anubis-guardian"
          data-collection="ilustracion-ornamental"
          data-fit="oversize"
          data-sizes="M"
          data-price="145000"
        >
          <article class="product-card">
            <img src="/assets/prototipo_zaven.jpeg" alt="Placeholder antiguo" />
          </article>
        </div>
        <div
          class="catalog-product-item"
          data-product-slug="oculto-por-filtro"
          data-collection="otra-coleccion"
          data-fit="regular"
          data-sizes="S"
          data-price="120000"
        >
          <article class="product-card">
            <img src="/assets/prototipo_zaven.jpeg" alt="Oculto" />
          </article>
        </div>
      </div>
    `;
    gridEl = document.getElementById('catalog-products-grid')!;
  });

  it('reemplaza la tarjeta SSG obsoleta con la portada real de la API, inserta piezas nuevas y oculta las no coincidentes', () => {
    const newPiece: ProductCardOut = {
      ...baseAnubis,
      slug: 'zen-warrior',
      code: 'ANGR02',
      name: 'ZEN WARRIOR',
      cover_public_url: 'https://api.zez-anomaly.com/media/zaven/27bde6a6a3c9439dae9a86c96fa869d2',
      cover_alt_text: 'Camiseta Zen Warrior',
    };

    const visibleCount = syncCatalogGridFromApi(gridEl, [baseAnubis, newPiece]);
    expect(visibleCount).toBe(2);

    const anubisCard = gridEl.querySelector('[data-product-slug="anubis-guardian"]') as HTMLElement;
    expect(anubisCard).not.toBeNull();
    const anubisImg = anubisCard.querySelector('img') as HTMLImageElement;
    expect(anubisImg.getAttribute('src')).toBe(
      'https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b'
    );
    expect(anubisCard.style.display).toBe('');

    const zenCard = gridEl.querySelector('[data-product-slug="zen-warrior"]') as HTMLElement;
    expect(zenCard).not.toBeNull();
    expect(zenCard.querySelector('img')?.getAttribute('src')).toBe(
      'https://api.zez-anomaly.com/media/zaven/27bde6a6a3c9439dae9a86c96fa869d2'
    );

    const hiddenCard = gridEl.querySelector('[data-product-slug="oculto-por-filtro"]') as HTMLElement;
    expect(hiddenCard.style.display).toBe('none');

    // Segunda llamada idéntica debe conservar exactamente la misma referencia de nodo DOM (sin parpadeo)
    const secondCount = syncCatalogGridFromApi(gridEl, [baseAnubis, newPiece]);
    expect(secondCount).toBe(2);
    expect(gridEl.querySelector('[data-product-slug="anubis-guardian"]')).toBe(anubisCard);
  });
});
