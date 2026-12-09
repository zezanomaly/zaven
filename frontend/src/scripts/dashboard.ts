import { api } from '../lib/api';
import { isUpcomingCollection } from './collections/render';
import type { Collection, Product } from '../types/catalog';
import type { InventoryLevel } from '../types/inventory';

async function loadDashboard(): Promise<void> {
  const errorBanner = document.getElementById('dashboard-error');
  if (errorBanner) errorBanner.classList.add('hidden');

  try {
    // 1. Cargar colecciones, productos e inventario crítico en paralelo
    const [collections, products, lowStock] = await Promise.all([
      api.getCollections(),
      api.getProducts(),
      api.getLowStock()
    ]);

    // 2. Métrica: Piezas publicadas
    const publishedCount = products.filter(p => p.status === 'published').length;
    updateMetric('metric-published-products', publishedCount.toString());

    // 3. Métrica y Widget: Próximo drop
    const upcomingCollection = collections
      .filter(c => isUpcomingCollection(c))
      .sort((a, b) => new Date(a.launch_at!).getTime() - new Date(b.launch_at!).getTime())[0];
    renderUpcomingDrop(upcomingCollection);

    // 4. Métrica: Variantes bajo stock crítico
    updateMetric('metric-critical-stock', lowStock.length.toString());

    // 5. Métrica: Interesados
    let totalLeads = 0;
    try {
      const dropSlug = upcomingCollection ? upcomingCollection.slug : (collections[0]?.slug || '');
      if (dropSlug) {
        const leads = await api.getLaunchList(dropSlug);
        totalLeads = leads.length;
      }
    } catch {
      totalLeads = 0;
    }
    updateMetric('metric-leads-count', totalLeads.toString());

    // 6. Lista de borradores y barra de avance de requisitos
    const draftProducts = products.filter(p => p.status === 'draft');
    renderDraftProducts(draftProducts);

    // 7. Lista de alertas de stock
    renderCriticalStock(lowStock);

  } catch (err) {
    if (errorBanner) errorBanner.classList.remove('hidden');
  }
}

function updateMetric(cardId: string, value: string): void {
  const card = document.getElementById(cardId);
  if (!card) return;
  const valueElem = card.querySelector('.metric-value');
  if (valueElem) {
    valueElem.textContent = value;
  }
}

function renderUpcomingDrop(col?: Collection): void {
  const container = document.getElementById('upcoming-drop-content');
  const metricDrop = document.getElementById('metric-days-to-drop');

  if (!col) {
    if (metricDrop) {
      const val = metricDrop.querySelector('.metric-value');
      if (val) val.textContent = '--';
      const sub = metricDrop.querySelector('.metric-subtext');
      if (sub) sub.textContent = 'Sin drop programado';
    }
    if (container) {
      container.innerHTML = `
        <p class="empty-text">No hay colecciones programadas como próximo lanzamiento. Publica una colección con fecha futura en <a href="/admin/collections" style="color: var(--color-action-text, var(--color-naranja)); text-decoration: underline; text-decoration-color: var(--color-action);">Colecciones</a>.</p>
      `;
    }
    return;
  }

  let daysText = '--';
  let formattedDate = 'Fecha pendiente';

  if (col.launch_at) {
    const launchDate = new Date(col.launch_at);
    formattedDate = launchDate.toLocaleDateString('es-CO', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const diffMs = launchDate.getTime() - Date.now();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    daysText = diffDays > 0 ? `${diffDays}d` : (diffDays === 0 ? 'Hoy' : 'Finalizado');
  }

  if (metricDrop) {
    const val = metricDrop.querySelector('.metric-value');
    if (val) val.textContent = daysText;
    const sub = metricDrop.querySelector('.metric-subtext');
    if (sub) sub.textContent = col.title || (col as any).name || '';
  }

  if (container) {
    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 8px;">
        <h3 style="font-size: 1.125rem; font-weight: 700; margin: 0; color: var(--color-marfil);">${escapeHtml(col.title || (col as any).name)}</h3>
        <p style="font-size: 0.8125rem; color: var(--color-gris-300); margin: 0;">${escapeHtml(col.description || 'Sin descripción')}</p>
        <div style="font-size: 0.75rem; background-color: var(--primitive-graphite); color: var(--color-action); font-weight: 700; margin-top: 4px; padding: 3px 8px; border-radius: 3px; width: fit-content;">
          Lanzamiento: ${formattedDate}
        </div>
      </div>
    `;
  }
}

function renderDraftProducts(drafts: Product[]): void {
  const container = document.getElementById('draft-products-container');
  if (!container) return;

  if (drafts.length === 0) {
    container.innerHTML = `
      <p class="empty-text">No hay piezas en borrador. Todas las prendas registradas están publicadas o archivadas.</p>
    `;
    return;
  }

  const itemsHtml = drafts.map(product => {
    // Cálculo estimado de requisitos cumplidos
    let score = 0;
    if (product.title) score++;
    if (product.description) score++;
    if (product.price_cop && product.price_cop > 0) score++;
    if (product.category) score++;
    if (product.collection_id) score++;
    if (product.variants && product.variants.length > 0) score++;
    if (product.media && product.media.some(m => m.is_cover)) score++;
    if (product.media && product.media.every(m => !!m.asset?.alt_text)) score++;
    if (product.size_chart_id) score++;

    const percent = Math.min(100, Math.round((score / 9) * 100));

    return `
      <div class="draft-item" style="padding: 12px 0; border-bottom: 1px solid var(--color-border-subtle); display: flex; flex-direction: column; gap: 6px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline;">
          <span style="font-size: 0.875rem; font-weight: 700; color: var(--color-marfil);">
            ${escapeHtml(product.title || (product as any).name)} <span style="font-size: 0.75rem; color: var(--color-gris-400);">(${escapeHtml(product.code)})</span>
          </span>
          <span style="font-size: 0.75rem; font-weight: 700; color: ${percent === 100 ? 'var(--color-exito)' : 'var(--color-action-text, var(--color-naranja))'};">
            ${score}/9 requisitos (${percent}%)
          </span>
        </div>
        <div style="background-color: var(--primitive-graphite); height: 6px; border-radius: 3px; overflow: hidden;">
          <div style="background-color: ${percent === 100 ? 'var(--color-exito)' : 'var(--color-naranja)'}; width: ${percent}%; height: 100%;"></div>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px;">
          <a href="/admin/products/detail?code=${encodeURIComponent(product.code)}" style="font-size: 0.75rem; color: var(--color-marfil); text-decoration: underline;">Editar Ficha</a>
          <a href="/admin/products/publish?code=${product.code}" style="font-size: 0.75rem; color: var(--color-action-text, var(--color-naranja)); font-weight: 700; text-decoration: underline; text-decoration-color: var(--color-action); text-decoration-thickness: 2px;">Auditar Publicación &rarr;</a>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = itemsHtml;
}

function renderCriticalStock(lowStock: InventoryLevel[]): void {
  const container = document.getElementById('critical-stock-container');
  if (!container) return;

  if (lowStock.length === 0) {
    container.innerHTML = `
      <p class="empty-text">Inventario estable. Ninguna variante activa se encuentra actualmente por debajo de su umbral crítico.</p>
    `;
    return;
  }

  const listHtml = lowStock.slice(0, 6).map(item => `
    <div style="padding: 10px 0; border-bottom: 1px solid var(--color-border-subtle); display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div style="font-size: 0.8125rem; font-weight: 700; color: var(--color-marfil); font-family: monospace;">
          ${escapeHtml(item.sku)}
        </div>
        <div style="font-size: 0.75rem; color: var(--color-gris-300);">
          ${escapeHtml(item.product_title || '')} · ${escapeHtml(item.color_code || '')} / ${escapeHtml(item.size_code || '')}
        </div>
      </div>
      <div style="text-align: right;">
        <span style="font-size: 0.875rem; font-weight: 700; background-color: var(--primitive-graphite); color: var(--color-action); padding: 2px 6px; border-radius: 3px;">${item.on_hand}</span>
        <span style="font-size: 0.75rem; color: var(--color-gris-400);"> / umbral ${item.low_stock_threshold}</span>
      </div>
    </div>
  `).join('');

  container.innerHTML = listHtml;
}

function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return String(str).replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}

function init(): void {
  loadDashboard();

  document.getElementById('btn-refresh-dashboard')?.addEventListener('click', () => {
    loadDashboard();
  });

  document.getElementById('btn-retry-dashboard')?.addEventListener('click', () => {
    loadDashboard();
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
