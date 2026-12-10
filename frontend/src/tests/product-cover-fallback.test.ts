import { describe, it, expect } from 'vitest';
import {
  PRODUCT_FALLBACK_IMAGE,
  renderProductCardHtml,
  resolveProductCoverUrl,
} from '../scripts/catalog/filter';
import {
  UPCOMING_FALLBACK_IMAGE,
  resolveCollectionCoverUrl,
} from '../scripts/catalog/upcoming';
import type { ProductCardOut } from '../types/storefront';

describe('Product & Collection Cover Fallback Resilience', () => {
  const baseProduct: ProductCardOut = {
    slug: 'anubis-guardian',
    code: 'ANGR01',
    name: 'ANUBIS GUARDIAN',
    concept_summary: null,
    price_cop: 145000,
    collection_slug: 'ilustracion-ornamental',
    collection_name: 'ANOMALY GRAPHICS',
    fit_type_code: 'oversize',
    availability_status: 'available',
    available_sizes: ['M'],
    colors: [{ code: 'BEIG', name: 'BEIGE', hex_code: '#F5F5DC' }],
  };

  it('resolveProductCoverUrl rechaza claves crudas zaven/... y URLs zaven_cloudinary cuando cover_public_url es null', () => {
    expect(
      resolveProductCoverUrl({
        cover_public_url: null,
        cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
      })
    ).toBe(PRODUCT_FALLBACK_IMAGE);

    expect(
      resolveProductCoverUrl({
        cover_public_url: 'https://res.cloudinary.com/zaven_cloudinary/image/upload/f_auto,q_auto/zaven/a6d6a18652fd41589087feb2f28fd32b',
        cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
      })
    ).toBe(PRODUCT_FALLBACK_IMAGE);

    expect(
      resolveProductCoverUrl({
        cover_public_url: 'https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b',
        cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
      })
    ).toBe('https://api.zez-anomaly.com/media/zaven/a6d6a18652fd41589087feb2f28fd32b');
  });

  it('renderProductCardHtml nunca emite src="zaven/..." cuando cover_public_url es null', () => {
    const html = renderProductCardHtml({
      ...baseProduct,
      cover_public_url: null,
      cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
    });

    expect(html).toContain(`src="${PRODUCT_FALLBACK_IMAGE}"`);
    expect(html).not.toContain('src="zaven/');
  });

  it('resolveCollectionCoverUrl rechaza claves crudas zaven/... cuando cover_public_url es null', () => {
    expect(
      resolveCollectionCoverUrl({
        cover_public_url: null,
        cover_storage_key: 'zaven/a6d6a18652fd41589087feb2f28fd32b',
      })
    ).toBe(UPCOMING_FALLBACK_IMAGE);
  });
});
