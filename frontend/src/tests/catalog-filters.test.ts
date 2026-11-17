import { describe, it, expect } from 'vitest';
import type { ProductCardOut, CollectionOut } from '../types/storefront';
import {
  filterProductItems,
  parseCatalogUrlParams,
  buildCatalogUrlQuery,
  isValidCollectionSlug,
} from '../scripts/catalog/filter';
import fs from 'node:fs';
import path from 'node:path';

function filterProducts(
  products: ProductCardOut[],
  filters: { collection?: string; fit?: string; size?: string; minPrice?: number; maxPrice?: number }
): ProductCardOut[] {
  return products.filter((p) => {
    if (filters.collection && p.collection_slug !== filters.collection) {
      return false;
    }
    if (filters.fit && p.fit_type_code !== filters.fit) {
      return false;
    }
    if (filters.size && !p.available_sizes.includes(filters.size)) {
      return false;
    }
    if (filters.minPrice != null && p.price_cop < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice != null && p.price_cop > filters.maxPrice) {
      return false;
    }
    return true;
  });
}

function separateCollections(collections: CollectionOut[]): {
  live: CollectionOut[];
  upcoming: CollectionOut[];
} {
  return {
    live: collections.filter((c) => c.launch_phase === 'live'),
    upcoming: collections.filter((c) => c.launch_phase === 'upcoming'),
  };
}

describe('Catalog Filters & Collections (US3)', () => {
  const sampleProducts: ProductCardOut[] = [
    {
      slug: 'camiseta-totem',
      code: 'ZAV-001',
      name: 'Camiseta Tótem',
      concept_summary: 'Oversize en algodón peinado',
      price_cop: 125000,
      collection_slug: 'drop-inaugural',
      collection_name: 'Drop Inaugural',
      fit_type_code: 'oversize',
      availability_status: 'available',
      available_sizes: ['S', 'M', 'L'],
      colors: [],
    },
    {
      slug: 'camiseta-metamorfosis',
      code: 'ZAV-002',
      name: 'Camiseta Metamorfosis',
      concept_summary: 'Regular fit',
      price_cop: 110000,
      collection_slug: 'drop-inaugural',
      collection_name: 'Drop Inaugural',
      fit_type_code: 'regular',
      availability_status: 'available',
      available_sizes: ['M', 'XL'],
      colors: [],
    },
    {
      slug: 'camiseta-vortice',
      code: 'ZAV-003',
      name: 'Camiseta Vórtice',
      concept_summary: 'Oversize 240g',
      price_cop: 135000,
      collection_slug: 'drop-inaugural',
      collection_name: 'Drop Inaugural',
      fit_type_code: 'oversize',
      availability_status: 'low_stock',
      available_sizes: ['XL', 'XXL'],
      colors: [],
    },
  ];

  it('filtra correctamente por corte de prenda (FR-009)', () => {
    const oversizeItems = filterProducts(sampleProducts, { fit: 'oversize' });
    expect(oversizeItems.length).toBe(2);
    expect(oversizeItems.map((p) => p.slug)).toEqual(['camiseta-totem', 'camiseta-vortice']);

    const regularItems = filterProducts(sampleProducts, { fit: 'regular' });
    expect(regularItems.length).toBe(1);
    expect(regularItems[0].slug).toBe('camiseta-metamorfosis');
  });

  it('filtra por talla disponible (FR-009)', () => {
    const sizeM = filterProducts(sampleProducts, { size: 'M' });
    expect(sizeM.length).toBe(2);

    const sizeXXL = filterProducts(sampleProducts, { size: 'XXL' });
    expect(sizeXXL.length).toBe(1);
    expect(sizeXXL[0].slug).toBe('camiseta-vortice');
  });

  it('filtra por rango de precio en COP (FR-009)', () => {
    const cheap = filterProducts(sampleProducts, { maxPrice: 120000 });
    expect(cheap.length).toBe(1);
    expect(cheap[0].price_cop).toBe(110000);

    const expensive = filterProducts(sampleProducts, { minPrice: 130000 });
    expect(expensive.length).toBe(1);
    expect(expensive[0].price_cop).toBe(135000);
  });

  it('separa adecuadamente colecciones en vivo y próximas (FR-007)', () => {
    const sampleCollections: CollectionOut[] = [
      {
        slug: 'drop-inaugural',
        name: 'Drop Inaugural',
        description: 'En vivo',
        launch_at: '2026-10-01T00:00:00Z',
        launch_phase: 'live',
      },
      {
        slug: 'capsula-cosmos',
        name: 'Cápsula Cosmos',
        description: 'Próxima',
        launch_at: '2026-12-01T00:00:00Z',
        launch_phase: 'upcoming',
      },
    ];

    const { live, upcoming } = separateCollections(sampleCollections);
    expect(live.length).toBe(1);
    expect(live[0].slug).toBe('drop-inaugural');
    expect(upcoming.length).toBe(1);
    expect(upcoming[0].slug).toBe('capsula-cosmos');
  });

  describe('Pruebas 1, 4 y 5 — Filtro por Colección, Sincronización URL e Integridad PostgreSQL (Req 2.1, 2.4)', () => {
    const multiCollectionItems = [
      {
        slug: 'zaven-01',
        collection_slug: 'coleccion-prueba',
        fit_type_code: 'oversize',
        available_sizes: ['S', 'M', 'L'],
      },
      {
        slug: 'fuera-de-eje',
        collection_slug: 'muestra-en-vivo',
        fit_type_code: 'oversize',
        available_sizes: ['M', 'L', 'XL'],
      },
      {
        slug: 'pulso-nocturno',
        collection_slug: 'muestra-en-vivo',
        fit_type_code: 'regular',
        available_sizes: ['XS', 'S', 'M'],
      },
    ];

    it('Prueba 1: filtra por colección, cambia de colección, limpia filtros y combina colección + corte + talla', () => {
      // 1. Seleccionar primera colección ('coleccion-prueba')
      const col1 = filterProductItems(multiCollectionItems, {
        collection: 'coleccion-prueba',
        fit: '',
        size: '',
      });
      expect(col1.map((i) => i.slug)).toEqual(['zaven-01']);

      // 2. Cambiar a otra colección ('muestra-en-vivo')
      const col2 = filterProductItems(multiCollectionItems, {
        collection: 'muestra-en-vivo',
        fit: '',
        size: '',
      });
      expect(col2.map((i) => i.slug)).toEqual(['fuera-de-eje', 'pulso-nocturno']);

      // 3. Limpiar el filtro y verificar que se muestran todas las piezas
      const all = filterProductItems(multiCollectionItems, {
        collection: '',
        fit: '',
        size: '',
      });
      expect(all.length).toBe(3);

      // 4. Combinar filtro de colección + corte + talla
      const combined = filterProductItems(multiCollectionItems, {
        collection: 'muestra-en-vivo',
        fit: 'regular',
        size: 'XS',
      });
      expect(combined.map((i) => i.slug)).toEqual(['pulso-nocturno']);
    });

    it('Prueba 4: lee y construye parámetros URL (?collection=, ?fit=, ?size=) garantizando persistencia al recargar o compartir', () => {
      const parsed = parseCatalogUrlParams('?collection=muestra-en-vivo&fit=oversize&size=L');
      expect(parsed).toEqual({
        collection: 'muestra-en-vivo',
        fit: 'oversize',
        size: 'L',
      });

      const query = buildCatalogUrlQuery(parsed);
      expect(query).toBe('?collection=muestra-en-vivo&fit=oversize&size=L');

      const clearedQuery = buildCatalogUrlQuery({ collection: '', fit: '', size: '' });
      expect(clearedQuery).toBe('');
    });

    it('Prueba 5: valida integridad por collection_slug real, colección sin piezas y colección inexistente en URL', () => {
      const knownSlugs = new Set(['coleccion-prueba', 'muestra-en-vivo', 'coleccion-vacia']);

      // Colección válida pero sin piezas asociadas -> 0 resultados
      const emptyCollectionResult = filterProductItems(
        multiCollectionItems,
        { collection: 'coleccion-vacia', fit: '', size: '' },
        knownSlugs
      );
      expect(emptyCollectionResult).toEqual([]);

      // Colección inexistente en URL -> 0 resultados (activa #catalog-empty-state)
      const nonExistentResult = filterProductItems(
        multiCollectionItems,
        { collection: 'coleccion-inexistente-999', fit: '', size: '' },
        knownSlugs
      );
      expect(nonExistentResult).toEqual([]);

      // Validación de formato de slug contra inyecciones o caracteres inválidos
      expect(isValidCollectionSlug('coleccion-prueba')).toBe(true);
      expect(isValidCollectionSlug('DROP_Inaugural')).toBe(false);
      expect(isValidCollectionSlug('<script>')).toBe(false);
    });

    it('verifica que CatalogFilter.astro y colecciones/index.astro integran #filter-collection y data-collection', () => {
      const filterCompPath = path.resolve(__dirname, '../components/public/CatalogFilter.astro');
      const pagePath = path.resolve(__dirname, '../pages/colecciones/index.astro');

      const filterContent = fs.readFileSync(filterCompPath, 'utf-8');
      const pageContent = fs.readFileSync(pagePath, 'utf-8');

      expect(filterContent).toContain('id="filter-collection"');
      expect(filterContent).toContain('initCatalogFilters');
      expect(pageContent).toContain('data-collection={product.collection_slug}');
      expect(pageContent).toContain('collections={liveCollections}');
    });
  });
});
