import { api } from '../../lib/api';
import { escapeHtml } from '../../lib/html';
import { showToast } from '../../lib/toast';
import {
  getCurrentProduct,
  setCurrentProduct,
  getCurrentCode,
  getActiveColors,
} from './state';
import {
  resolveMediaPublicUrl,
  formatAspectRatio,
  populateMediaColorOptions,
} from './picker';

function renderColorCoverageBanner(): void {
  const banner = document.getElementById('media-color-coverage-banner');
  const currentProduct = getCurrentProduct();
  if (!banner || !currentProduct) return;

  const activeVariants = (currentProduct.variants || []).filter((v: any) => v.is_active);
  const activeColors = Array.from(
    new Set(activeVariants.map((v: any) => (v.color_code || '').trim().toUpperCase()).filter(Boolean))
  );

  if (activeColors.length === 0) {
    banner.innerHTML = `
      <div style="padding: 0.75rem 1rem; border-radius: var(--radius-xs); border: 1px solid var(--color-border-subtle); background: var(--color-surface-sunken); margin-bottom: 1rem; font-size: 0.85rem; color: var(--color-text-secondary);">
        <strong>Estado de Portadas por Color (Criterio 8):</strong> Aún no hay variantes activas registradas en la pestaña <em>2. Variantes &amp; SKU</em>.
      </div>
    `;
    return;
  }

  const mediaList = currentProduct.media || [];
  const coveredColors = new Set(
    mediaList
      .filter((m: any) => m.is_cover ?? (m.role === 'cover'))
      .map((m: any) => (m.color_code || '').trim().toUpperCase())
      .filter(Boolean)
  );

  const allCovered = activeColors.every(col => coveredColors.has(col));
  const badgesHtml = activeColors.map(col => {
    const hasCover = coveredColors.has(col);
    if (hasCover) {
      return `<span class="badge badge-published" style="font-size: 0.78rem; padding: 4px 10px;">✓ Color ${escapeHtml(col)}: Portada activa</span>`;
    }
    return `<button type="button" class="badge badge-draft btn-pick-missing-color" data-color="${escapeHtml(col)}" style="cursor: pointer; border: 1px dashed var(--color-warning); font-size: 0.78rem; padding: 4px 10px;" title="Haz clic para seleccionar este color en el formulario de carga">✗ Color ${escapeHtml(col)}: Falta portada (clic para seleccionar)</button>`;
  }).join(' ');

  banner.innerHTML = `
    <div style="padding: 0.85rem 1rem; border-radius: var(--radius-xs); border: 1px solid ${allCovered ? 'var(--color-border-subtle)' : 'var(--color-warning)'}; background: var(--color-surface-sunken); margin-bottom: 1rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem;">
      <div style="font-size: 0.85rem; color: var(--color-text-primary);">
        <strong>Criterio 8 · Portada por Color Activo:</strong>
        <span style="color: var(--color-text-secondary); margin-left: 0.35rem;">
          ${allCovered ? 'Todos los colores con variante activa cuentan con portada.' : 'Cada color con variante activa requiere su propia imagen de portada.'}
        </span>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center;">
        ${badgesHtml}
      </div>
    </div>
  `;

  banner.querySelectorAll<HTMLButtonElement>('.btn-pick-missing-color').forEach(btn => {
    btn.addEventListener('click', () => {
      const col = btn.dataset.color || '';
      const mediaColor = document.getElementById('media-color') as HTMLSelectElement | null;
      if (mediaColor && col) {
        mediaColor.value = col;
        mediaColor.focus();
        showToast(`Color ${col} seleccionado para asociar fotografía de portada.`, 'info');
      }
    });
  });
}

export function renderMediaTab(): void {
  const container = document.getElementById('media-gallery-container');
  const currentProduct = getCurrentProduct();
  if (!container || !currentProduct) return;

  renderColorCoverageBanner();
  const mediaColor = document.getElementById('media-color') as HTMLSelectElement | null;
  if (mediaColor && getActiveColors().length > 0) {
    populateMediaColorOptions(mediaColor, getActiveColors(), mediaColor.value || undefined);
  }

  const currentCode = getCurrentCode();
  const mediaList = currentProduct.media || [];
  if (mediaList.length === 0) {
    container.innerHTML = `
      <div class="media-empty-state">
        <svg class="media-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
          <circle cx="9" cy="9" r="2"/>
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
        </svg>
        <h4 class="media-empty-title">Sin fotografías asociadas a esta prenda</h4>
        <p class="media-empty-desc">
          Para habilitar la publicación de la prenda en catálogo y vitrina (§FR-008), cada color debe tener al menos una imagen asignada como portada. Selecciona un color y carga tus archivos mediante el formulario inferior.
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = mediaList.map((item: any) => {
    const isCover = item.is_cover ?? (item.role === 'cover');
    const publicUrl = resolveMediaPublicUrl(item);
    const altText = item.alt_text || item.asset?.alt_text || (item.color_code ? `Color ${item.color_code}` : 'Fotografía de la prenda');
    const ratioBadge = formatAspectRatio(item.width_px, item.height_px);

    return `
    <div class="media-card ${isCover ? 'is-cover' : 'is-gallery'}" data-media-id="${item.id}" data-role="${isCover ? 'cover' : 'gallery'}">
      <div class="media-frame">
        <div class="media-skeleton" id="media-skel-${item.id}"></div>
        <div class="media-badges-overlay">
          ${isCover 
            ? '<span class="badge badge-cover">★ PORTADA</span>' 
            : '<span class="badge badge-gallery">GALERÍA</span>'
          }
          <span class="badge badge-color-tag">Color: ${escapeHtml(item.color_code || 'General')}</span>
        </div>
        <img 
          src="${escapeHtml(publicUrl)}" 
          alt="${escapeHtml(altText)}" 
          class="media-img"
          loading="eager"
          onload="this.classList.add('is-loaded'); document.getElementById('media-skel-${item.id}')?.classList.add('hidden');"
          onerror="if (!this.dataset.fallback) { this.dataset.fallback = '1'; this.src = '/assets/prototipo_zaven.jpeg'; } else { this.classList.add('hidden'); document.getElementById('media-skel-${item.id}')?.classList.add('hidden'); document.getElementById('media-err-${item.id}')?.classList.remove('hidden'); }"
        />
        <div id="media-err-${item.id}" class="media-error-placeholder hidden">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>Vista previa no disponible</span>
          <small style="font-size: 0.6875rem; color: var(--color-text-muted); opacity: 0.75;">${escapeHtml(item.storage_key || '')}</small>
        </div>
      </div>
      <div class="media-card-body">
        <div class="media-meta">
          <p class="media-alt-text" title="${escapeHtml(altText)}">
            <strong style="color: var(--color-text-primary);">Alt:</strong> ${escapeHtml(altText)}
          </p>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 2px;">
            ${item.width_px && item.height_px ? `
              <span class="media-dimensions-badge">${item.width_px} &times; ${item.height_px} px ${ratioBadge ? `(${ratioBadge})` : ''}</span>
            ` : '<span class="media-dimensions-badge">Original</span>'}
            <a href="${escapeHtml(publicUrl)}" target="_blank" rel="noopener noreferrer" class="media-view-orig-link" title="Abrir fotografía a escala original en nueva pestaña">
              Ver original ↗
            </a>
          </div>
        </div>
        <div class="media-card-actions">
          ${!isCover ? `
            <button type="button" class="btn btn-secondary btn-sm btn-set-cover" data-id="${item.id}" data-color="${escapeHtml(item.color_code || '')}" style="flex: 1;">
              Hacer Portada
            </button>
          ` : '<span class="cover-active-indicator">✓ Portada Activa</span>'}
          <button type="button" class="btn btn-secondary btn-sm btn-delete-media" data-id="${item.id}" style="color: var(--color-action-text, var(--color-action));">
            Eliminar
          </button>
        </div>
      </div>
    </div>
    `;
  }).join('');

  document.querySelectorAll('.btn-set-cover').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const mediaId = Number((e.currentTarget as HTMLElement).getAttribute('data-id'));
      const colorCode = (e.currentTarget as HTMLElement).getAttribute('data-color') || '';
      try {
        await api.setCoverImage(currentCode, mediaId, colorCode);
        showToast(`Portada actualizada para el color ${colorCode}`, 'success');
        const prod = await api.getProductByCode(currentCode);
        try {
          prod.media = await api.getProductMedia(currentCode);
        } catch {}
        try {
          prod.variants = await api.getVariants(currentCode);
        } catch {
          prod.variants = currentProduct.variants;
        }
        setCurrentProduct(prod);
        renderMediaTab();
      } catch (err: any) {
        const msg = err?.error?.message || err?.message || 'Error al establecer la portada.';
        showToast(msg, 'error');
      }
    });
  });

  document.querySelectorAll('.btn-delete-media').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const mediaId = Number((e.currentTarget as HTMLElement).getAttribute('data-id'));
      try {
        await api.deleteMedia(currentCode, mediaId);
        showToast('Imagen desvinculada de la pieza.', 'success');
        const prod = await api.getProductByCode(currentCode);
        try {
          prod.media = await api.getProductMedia(currentCode);
        } catch {}
        try {
          prod.variants = await api.getVariants(currentCode);
        } catch {
          prod.variants = currentProduct.variants;
        }
        setCurrentProduct(prod);
        renderMediaTab();
      } catch (err: any) {
        const msg = err?.error?.message || err?.message || 'Error al desvincular la imagen.';
        showToast(msg, 'error');
      }
    });
  });
}
