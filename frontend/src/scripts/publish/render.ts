import { escapeHtml } from '../../lib/html';
import type { PublicationMissingRequirement } from '../../types/api';
import {
  getCurrentProduct,
  getCurrentCollections,
  getCurrentCode,
} from './state';

export function renderSummary(): void {
  const currentProduct = getCurrentProduct();
  if (!currentProduct) return;

  const currentCollections = getCurrentCollections();
  const titleEl = document.getElementById('pub-product-title');
  const codeEl = document.getElementById('pub-product-code');
  const colEl = document.getElementById('pub-product-collection');
  const priceEl = document.getElementById('pub-product-price');
  const statusEl = document.getElementById('pub-product-status');

  if (titleEl) titleEl.textContent = currentProduct.title;
  if (codeEl) codeEl.textContent = currentProduct.code;

  const col = currentCollections.find(c =>
    (currentProduct?.collection_id !== undefined && currentProduct?.collection_id !== null && Number(c.id) === Number(currentProduct.collection_id)) ||
    Boolean((currentProduct as any)?.collection_slug && c.slug === (currentProduct as any).collection_slug)
  );
  if (colEl) {
    colEl.textContent = col
      ? (col.title || (col as any).name)
      : ((currentProduct as any)?.collection_slug || 'Sin colección');
  }

  if (priceEl) {
    priceEl.textContent = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(currentProduct.price_cop || 0);
  }

  if (statusEl) {
    statusEl.textContent = currentProduct.status.toUpperCase();
    statusEl.className = `badge badge-${currentProduct.status}`;
  }
}

export function updateRequirementCard(elementId: string, passed: boolean, tabName: string, detailText?: string): void {
  if (typeof document === 'undefined') return;
  const card = document.getElementById(elementId);
  if (!card) return;

  const icon = card.querySelector('.req-icon');
  const desc = card.querySelector('.req-desc');
  const link = card.querySelector('.req-action-link') as HTMLAnchorElement | null;
  const currentCode = getCurrentCode();

  if (detailText && desc) {
    desc.textContent = detailText;
  }

  if (passed) {
    card.classList.remove('failed');
    card.classList.add('passed');
    if (icon) icon.textContent = '✓';
  } else {
    card.classList.remove('passed');
    card.classList.add('failed');
    if (icon) icon.textContent = '✗';
    if (link && currentCode) {
      link.href = `/admin/products/detail?code=${encodeURIComponent(currentCode)}#${tabName}`;
    }
  }
}

export function renderMissingAlert(missingList: PublicationMissingRequirement[]): void {
  const alertContainer = document.getElementById('alert-422-container');
  const ul = document.getElementById('alert-422-missing-list');
  if (!alertContainer || !ul) return;

  const currentCode = getCurrentCode();

  ul.innerHTML = missingList.map(item => {
    let tab = 'datos';
    const req = (item.requirement || '').toLowerCase();
    if (['variants', 'active_variant', 'no_active_variants'].includes(req)) tab = 'variantes';
    if (['images', 'cover_image', 'cover_image_missing', 'cover_image_missing_per_color'].includes(req)) tab = 'imagenes';
    if (['size_chart', 'size_chart_measurements', 'size_chart_missing', 'size_chart_missing_sizes'].includes(req)) tab = 'guia-tallas';

    return `
      <li class="missing-item">
        <span>&bull; ${escapeHtml(item.message)}</span>
        <a href="/admin/products/detail?code=${encodeURIComponent(currentCode)}#${tab}" class="missing-link">
          Resolver en sección &rarr;
        </a>
      </li>
    `;
  }).join('');

  alertContainer.classList.remove('hidden');
  alertContainer.scrollIntoView({ behavior: 'smooth' });
}
