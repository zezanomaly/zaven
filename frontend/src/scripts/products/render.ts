import { escapeHtml } from '../../lib/html';
import type { Product, ProductStatus } from '../../types/catalog';
import { getAllCollections } from './state';

export const ALLOWED_IMAGE_MIME = ['image/webp', 'image/avif', 'image/jpeg', 'image/png', 'image/svg+xml'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateProductImage(file?: File): { valid: boolean; error?: string } {
  if (!file) return { valid: true };
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    return {
      valid: false,
      error: `El archivo ${file.name} tiene un formato no admitido. Formatos permitidos: WebP, AVIF, JPEG, PNG, SVG.`
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `El archivo ${file.name} supera el tamaño máximo permitido de 10 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
    };
  }
  return { valid: true };
}

export function renderProductThumbnail(coverImageUrl: string | null | undefined, title: string): string {
  const cleanUrl = coverImageUrl?.trim();
  if (cleanUrl) {
    return `<img class="product-thumb-img" src="${escapeHtml(cleanUrl)}" alt="${escapeHtml(title)}" width="44" height="44" style="width: 44px; height: 44px; object-fit: cover; border-radius: 4px; border: 1px solid var(--color-border-subtle); display: block;" loading="lazy" decoding="async" />`;
  }
  return `
    <div style="width: 44px; height: 44px; border-radius: 4px; background: var(--color-surface-sunken); border: 1px solid var(--color-border-subtle); display: flex; align-items: center; justify-content: center; color: var(--color-text-muted);" title="${escapeHtml(title)}">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width: 20px; height: 20px;">
        <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
        <circle cx="9" cy="9" r="2"/>
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
      </svg>
    </div>
  `;
}

const currencyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0
});

export function getStatusLabel(status: ProductStatus): string {
  switch (status) {
    case 'draft': return 'Borrador';
    case 'published': return 'Publicado';
    case 'archived': return 'Archivado';
    default: return status;
  }
}

export function renderProductRow(product: Product): string {
  const allCollections = getAllCollections();
  const col = allCollections.find(c =>
    (product.collection_id !== undefined && product.collection_id !== null && Number(c.id) === Number(product.collection_id)) ||
    Boolean((product as any).collection_slug && c.slug === (product as any).collection_slug)
  );
  const colName = col ? (col.title || (col as any).name) : ((product as any).collection_slug || 'Sin colección');
  const categoryName = product.category || (product as any).category_code || 'General';
  const priceFormatted = currencyFormatter.format(product.price_cop ?? 0);

  return `
    <tr>
      <td style="width: 50px; vertical-align: middle;">
        ${renderProductThumbnail(product.cover_image_url, product.title || (product as any).name)}
      </td>
      <td>
        <a href="/admin/products/detail?code=${encodeURIComponent(product.code)}" style="color: var(--color-marfil); font-weight: 700; text-decoration: underline; font-family: monospace;">
          ${escapeHtml(product.code)}
        </a>
      </td>
      <td>
        <div style="font-weight: 700; color: var(--color-marfil);">${escapeHtml(product.title || (product as any).name)}</div>
        <div style="font-size: 0.75rem; color: var(--color-gris-400);">${escapeHtml(product.description || '')}</div>
      </td>
      <td>
        <span style="font-size: 0.8125rem; color: var(--color-gris-200);">${escapeHtml(colName)}</span>
      </td>
      <td>
        <span style="font-size: 0.8125rem;">${escapeHtml(categoryName)}</span>
      </td>
      <td style="font-weight: 700; color: var(--color-marfil);">
        ${priceFormatted}
      </td>
      <td>
        <span class="badge badge-${product.status}">${getStatusLabel(product.status)}</span>
      </td>
      <td style="text-align: right; white-space: nowrap;">
        <a href="/admin/products/detail?code=${encodeURIComponent(product.code)}" class="btn btn-secondary btn-sm" style="margin-right: 6px; text-decoration: none; display: inline-block;" data-tooltip="Ver y editar ficha técnica completa de la prenda">
          Ficha Técnica
        </a>
        ${product.status === 'draft' ? `
          <a href="/admin/products/publish?code=${encodeURIComponent(product.code)}" class="btn btn-primary btn-sm" style="text-decoration: none; display: inline-block;" data-tooltip="Revisar checklist y publicar prenda">
            Auditar
          </a>
        ` : ''}
      </td>
    </tr>
  `;
}

export function populateCollectionDropdowns(): void {
  const allCollections = getAllCollections();
  const filterSelect = document.getElementById('filter-collection') as HTMLSelectElement | null;
  const newProductSelect = document.getElementById('new-product-collection') as HTMLSelectElement | null;

  if (filterSelect) {
    const currentVal = filterSelect.value;
    filterSelect.innerHTML = '<option value="">Todas las colecciones</option>' +
      allCollections.map(c => `<option value="${c.slug || c.id}">${escapeHtml(c.title || (c as any).name)}</option>`).join('');
    filterSelect.value = currentVal;
  }

  if (newProductSelect) {
    newProductSelect.innerHTML = '<option value="">Selecciona una colección...</option>' +
      allCollections.map(c => `<option value="${c.slug || c.id}">${escapeHtml(c.title || (c as any).name)}</option>`).join('');
  }
}

export function renderTable(products: Product[]): void {
  const tableBody = document.getElementById('products-table-body');
  if (!tableBody) return;

  if (products.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: var(--color-gris-300); padding: 32px;">
          No se encontraron prendas con los criterios de búsqueda seleccionados.
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = products.map(renderProductRow).join('');
}
