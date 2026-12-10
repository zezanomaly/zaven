import { escapeHtml } from '../../lib/html';
import {
  getActiveSection,
  getWorkingDraft,
  storefrontStore,
} from './state';
import type {
  StorefrontSectionKey,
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
  MediaRef,
} from '../../types/storefront';

export function renderStorefrontModule(): void {
  const activeSection = getActiveSection();
  renderSectionTabs(activeSection);
  renderActiveSectionForm(activeSection);
  updateStatusBadges();
}

export function renderSectionTabs(active: StorefrontSectionKey): void {
  const tabs = document.querySelectorAll<HTMLButtonElement>('[data-storefront-tab]');
  tabs.forEach(tab => {
    const key = tab.getAttribute('data-storefront-tab');
    if (key === active) {
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
    } else {
      tab.classList.remove('active');
      tab.setAttribute('aria-selected', 'false');
    }
  });
}

export function updateStatusBadges(): void {
  const state = storefrontStore.getState();
  const globalBadge = document.getElementById('storefront-global-badge');
  if (globalBadge) {
    if (state.hasAnyPendingDraft || state.hasUnsavedChanges) {
      globalBadge.textContent = 'Cambios sin publicar';
      globalBadge.className = 'badge badge-warning';
    } else {
      globalBadge.textContent = 'Publicado';
      globalBadge.className = 'badge badge-success';
    }
  }
}

export function renderActiveSectionForm(active: StorefrontSectionKey): void {
  const containers = document.querySelectorAll<HTMLElement>('[data-section-panel]');
  containers.forEach(c => {
    const key = c.getAttribute('data-section-panel');
    if (key === active) {
      c.classList.remove('hidden');
    } else {
      c.classList.add('hidden');
    }
  });

  switch (active) {
    case 'branding':
      renderBrandingEditor();
      break;
    case 'seo':
      renderSeoEditor();
      break;
    case 'hero':
      renderHeroEditor();
      break;
    case 'tagline':
      renderTaglineEditor();
      break;
    case 'benefits':
      renderBenefitsEditor();
      break;
    case 'how_it_works':
      renderHowItWorksEditor();
      break;
    case 'drop_gallery':
      renderDropGalleryEditor();
      break;
    case 'social_proof':
      renderSocialProofEditor();
      break;
    case 'faq':
      renderFaqEditor();
      break;
    case 'final_cta':
      renderFinalCtaEditor();
      break;
  }
}

// ============================================================================
// 1. Identidad de Marca y Logotipos (Branding)
// ============================================================================

export function renderBrandingEditor(): void {
  const container = document.getElementById('branding-editor-container');
  if (!container) return;

  const draft = getWorkingDraft<BrandingSectionPayload>('branding');
  if (!draft) return;

  container.innerHTML = `
    <div class="branding-cards-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem;">
      <!-- Header Institucional -->
      <div class="branding-card admin-subcard" style="border: 1px solid var(--color-border); border-radius: 8px; padding: 1.25rem;">
        <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem; font-weight: 600;">Header Institucional</h4>
        <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 1rem;">
          Dimensiones recomendadas: máx 180×48 px. SVG / PNG / WebP.
        </p>

        <div style="display: flex; flex-direction: column; gap: 1rem;">
          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Versión Dark (Superficie Asfalto #171717)</label>
            <div class="contrast-box-asfalto">
              <img src="${escapeHtml(draft.header_logo_dark.public_url || draft.header_logo_dark.url || '/assets/isologo-negativo.svg')}" alt="${escapeHtml(draft.header_logo_dark.alt_text)}" style="max-height: 44px; max-width: 170px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-negativo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-header-dark" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-header-dark').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-header-dark">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-header-dark" value="${escapeHtml(draft.header_logo_dark.alt_text)}" placeholder="Texto alt accesible..." style="margin-top: 0.5rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Versión Light (Superficie Marfil #F1ECE4)</label>
            <div class="contrast-box-marfil">
              <img src="${escapeHtml(draft.header_logo_light.public_url || draft.header_logo_light.url || '/assets/isologo-positivo.svg')}" alt="${escapeHtml(draft.header_logo_light.alt_text)}" style="max-height: 44px; max-width: 170px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-positivo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-header-light" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-header-light').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-header-light">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-header-light" value="${escapeHtml(draft.header_logo_light.alt_text)}" placeholder="Texto alt accesible..." style="margin-top: 0.5rem;" />
          </div>
        </div>
      </div>

      <!-- Header Flotante / Cápsula -->
      <div class="branding-card admin-subcard" style="border: 1px solid var(--color-border); border-radius: 8px; padding: 1.25rem;">
        <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem; font-weight: 600;">Header Flotante (Cápsula Inmersiva)</h4>
        <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 1rem;">
          Isologo compacto. Dimensiones recomendadas: máx 32×32 px.
        </p>

        <div style="display: flex; flex-direction: column; gap: 1rem;">
          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Isologo Dark (Superficie Asfalto #171717)</label>
            <div class="contrast-box-asfalto">
              <img src="${escapeHtml(draft.floating_logo_dark.public_url || draft.floating_logo_dark.url || '/assets/isologo-negativo.svg')}" alt="${escapeHtml(draft.floating_logo_dark.alt_text)}" style="max-height: 28px; max-width: 28px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-negativo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-floating-dark" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-floating-dark').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-floating-dark">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-floating-dark" value="${escapeHtml(draft.floating_logo_dark.alt_text)}" placeholder="Texto alt..." style="margin-top: 0.5rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Isologo Light (Superficie Marfil #F1ECE4)</label>
            <div class="contrast-box-marfil">
              <img src="${escapeHtml(draft.floating_logo_light.public_url || draft.floating_logo_light.url || '/assets/isologo-positivo.svg')}" alt="${escapeHtml(draft.floating_logo_light.alt_text)}" style="max-height: 28px; max-width: 28px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-positivo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-floating-light" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-floating-light').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-floating-light">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-floating-light" value="${escapeHtml(draft.floating_logo_light.alt_text)}" placeholder="Texto alt..." style="margin-top: 0.5rem;" />
          </div>
        </div>
      </div>

      <!-- Footer Corporativo -->
      <div class="branding-card admin-subcard" style="border: 1px solid var(--color-border); border-radius: 8px; padding: 1.25rem;">
        <h4 style="margin: 0 0 0.5rem 0; font-size: 1rem; font-weight: 600;">Footer Corporativo</h4>
        <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin-bottom: 1rem;">
          Dimensiones recomendadas: máx 180×48 px.
        </p>

        <div style="display: flex; flex-direction: column; gap: 1rem;">
          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Footer Dark (Superficie Asfalto #171717)</label>
            <div class="contrast-box-asfalto">
              <img src="${escapeHtml(draft.footer_logo_dark.public_url || draft.footer_logo_dark.url || '/assets/isologo-negativo.svg')}" alt="${escapeHtml(draft.footer_logo_dark.alt_text)}" style="max-height: 38px; max-width: 160px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-negativo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-footer-dark" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-footer-dark').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-footer-dark">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-footer-dark" value="${escapeHtml(draft.footer_logo_dark.alt_text)}" placeholder="Texto alt..." style="margin-top: 0.5rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem;">Footer Light (Superficie Marfil #F1ECE4)</label>
            <div class="contrast-box-marfil">
              <img src="${escapeHtml(draft.footer_logo_light.public_url || draft.footer_logo_light.url || '/assets/isologo-positivo.svg')}" alt="${escapeHtml(draft.footer_logo_light.alt_text)}" style="max-height: 38px; max-width: 160px; object-fit: contain;" onerror="this.onerror=null;this.src='/assets/isologo-positivo.svg';" />
            </div>
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
              <input type="file" id="upload-footer-light" accept="image/svg+xml,image/png,image/webp" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-footer-light').click()">Reemplazar</button>
              <button type="button" class="btn btn-text btn-sm" id="btn-reset-footer-light">Restaurar defecto</button>
            </div>
            <input type="text" class="form-input form-input-sm" id="alt-footer-light" value="${escapeHtml(draft.footer_logo_light.alt_text)}" placeholder="Texto alt..." style="margin-top: 0.5rem;" />
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 1b. Metadatos para Buscadores (SEO)
// ============================================================================

export function renderSeoCharacterCounterHtml(length: number, maxLength: number): string {
  const ratio = maxLength > 0 ? length / maxLength : 0;
  let cls = 'field-counter';
  let suffix = '';
  if (length > maxLength) {
    cls += ' counter-over';
    suffix = ' · Excede el límite';
  } else if (ratio >= 0.9) {
    cls += ' counter-warning';
    suffix = ' · Cerca del límite (≥90%)';
  }
  return `<span class="${cls}" data-char-counter data-max="${maxLength}">${length} / ${maxLength}${suffix}</span>`;
}

export function updateSeoFieldCounter(input: HTMLInputElement): void {
  const max = Number.parseInt(input.dataset.max || input.getAttribute('maxlength') || '0', 10);
  if (!max) return;
  const group = input.closest('.field-group');
  const counterEl = group?.querySelector<HTMLElement>('[data-char-counter]');
  if (!counterEl) return;

  const len = input.value.length;
  const ratio = len / max;
  counterEl.className = 'field-counter';
  let suffix = '';
  if (len > max) {
    counterEl.classList.add('counter-over');
    suffix = ' · Excede el límite';
  } else if (ratio >= 0.9) {
    counterEl.classList.add('counter-warning');
    suffix = ' · Cerca del límite (≥90%)';
  }
  counterEl.textContent = `${len} / ${max}${suffix}`;
}

export function renderSeoEditor(): void {
  const container = document.getElementById('seo-editor-container');
  if (!container) return;

  const draft = getWorkingDraft<SeoSectionPayload>('seo');
  if (!draft) return;

  const title = draft.title ?? '';
  const description = draft.description ?? '';

  container.innerHTML = `
    <fieldset class="storefront-seo-fieldset">
      <div class="storefront-seo-fieldset-header">
        <h3 class="storefront-seo-fieldset-title">Metadatos para Buscadores (SEO)</h3>
      </div>
      <div class="storefront-seo-row-2">
        <div class="field-group">
          <div class="field-label-row">
            <label for="storefront-seo-title" class="form-label">Título SEO *</label>
            ${renderSeoCharacterCounterHtml(title.length, 100)}
          </div>
          <input
            type="text"
            id="storefront-seo-title"
            class="form-input"
            value="${escapeHtml(title)}"
            maxlength="100"
            data-max="100"
            required
            placeholder="ZAVEN · Moda Urbana Ilustrada y Camisetas de Autor en Colombia"
          />
          <small class="field-helper">Se aplica al título principal de la portada (&lt;title&gt;), OpenGraph y Twitter Card.</small>
        </div>
        <div class="field-group">
          <div class="field-label-row">
            <label for="storefront-seo-desc" class="form-label">Descripción SEO *</label>
            ${renderSeoCharacterCounterHtml(description.length, 220)}
          </div>
          <input
            type="text"
            id="storefront-seo-desc"
            class="form-input"
            value="${escapeHtml(description)}"
            maxlength="220"
            data-max="220"
            required
            placeholder="Descripción breve optimizada para buscadores y redes sociales (máx. 220 caracteres)."
          />
          <small class="field-helper">Se refleja en meta description, OpenGraph, Twitter Card y Schema.org WebSite.</small>
        </div>
      </div>
    </fieldset>
  `;
}

// ============================================================================
// Selector Modular de Fondos por Tema (Light / Dark)
// ============================================================================

export function renderThemeBackgroundSelectors(
  sectionKey: string,
  lightBg?: MediaRef | string | null,
  darkBg?: MediaRef | string | null
): string {
  const lightBgUrl = typeof lightBg === 'string' ? lightBg : (lightBg?.url || lightBg?.public_url || '');
  const lightBgAlt = (typeof lightBg === 'object' && lightBg !== null) ? (lightBg.alt_text || '') : '';

  const darkBgUrl = typeof darkBg === 'string' ? darkBg : (darkBg?.url || darkBg?.public_url || '');
  const darkBgAlt = (typeof darkBg === 'object' && darkBg !== null) ? (darkBg.alt_text || '') : '';

  return `
    <!-- Fondo Tema Claro (Light) -->
    <div style="grid-column: span 2; border-top: 1px solid var(--color-border); padding-top: 1rem;" data-theme-bg-group="${sectionKey}-light">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
        <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Imagen de Fondo · Tema Claro (Light Mode)</h5>
        <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Recomendado: 1920×1080 px · WebP / AVIF (máx. 10 MB)</span>
      </div>
      <div style="display: flex; gap: 1.5rem; align-items: flex-start; flex-wrap: wrap;">
        <div style="width: 220px; height: 124px; background: #F1ECE4; border: 1px solid #DCD6CD; border-radius: 6px; overflow: hidden; position: relative;" id="${sectionKey}-bg-light-preview-box">
          <div id="${sectionKey}-bg-light-preview" style="width: 100%; height: 100%; ${lightBgUrl ? `background-image: url('${escapeHtml(lightBgUrl)}');` : ''} background-size: cover; background-position: center;"></div>
          ${lightBgUrl ? `<img src="${escapeHtml(lightBgUrl)}" alt="" style="display: none;" onerror="const p = document.getElementById('${sectionKey}-bg-light-preview'); if(p) { p.style.opacity = '0.35'; p.title = 'Fallo al cargar imagen remota'; }" />` : ''}
        </div>
        <div style="flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 0.5rem;">
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <input type="file" id="upload-${sectionKey}-bg-light" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display: none;" />
            <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-${sectionKey}-bg-light').click()">
              Subir Imagen Light
            </button>
            <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-${sectionKey}-bg-light">
              Restablecer / Quitar Fondo
            </button>
          </div>
          <label class="form-label" for="${sectionKey}-bg-light-url">URL del fondo claro:</label>
          <input type="text" id="${sectionKey}-bg-light-url" class="form-input form-input-sm" value="${escapeHtml(lightBgUrl)}" placeholder="https://res.cloudinary.com/.../imagen_light.webp" />
          <label class="form-label" for="${sectionKey}-bg-light-alt" style="margin-top: 0.25rem;">Texto alternativo / decorativo</label>
          <input type="text" id="${sectionKey}-bg-light-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(lightBgAlt)}" placeholder="Fondo decorativo modo claro" />
        </div>
      </div>
    </div>

    <!-- Fondo Tema Oscuro (Dark) -->
    <div style="grid-column: span 2; border-top: 1px solid var(--color-border); padding-top: 1rem;" data-theme-bg-group="${sectionKey}-dark">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
        <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Imagen de Fondo · Tema Oscuro (Dark Mode)</h5>
        <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Recomendado: 1920×1080 px · WebP / AVIF (máx. 10 MB)</span>
      </div>
      <div style="display: flex; gap: 1.5rem; align-items: flex-start; flex-wrap: wrap;">
        <div style="width: 220px; height: 124px; background: #171717; border: 1px solid #333333; border-radius: 6px; overflow: hidden; position: relative;" id="${sectionKey}-bg-dark-preview-box">
          <div id="${sectionKey}-bg-dark-preview" style="width: 100%; height: 100%; ${darkBgUrl ? `background-image: url('${escapeHtml(darkBgUrl)}');` : ''} background-size: cover; background-position: center;"></div>
          ${darkBgUrl ? `<img src="${escapeHtml(darkBgUrl)}" alt="" style="display: none;" onerror="const p = document.getElementById('${sectionKey}-bg-dark-preview'); if(p) { p.style.opacity = '0.35'; p.title = 'Fallo al cargar imagen remota'; }" />` : ''}
        </div>
        <div style="flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 0.5rem;">
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <input type="file" id="upload-${sectionKey}-bg-dark" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display: none;" />
            <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-${sectionKey}-bg-dark').click()">
              Subir Imagen Dark
            </button>
            <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-${sectionKey}-bg-dark">
              Restablecer / Quitar Fondo
            </button>
          </div>
          <label class="form-label" for="${sectionKey}-bg-dark-url">URL del fondo oscuro:</label>
          <input type="text" id="${sectionKey}-bg-dark-url" class="form-input form-input-sm" value="${escapeHtml(darkBgUrl)}" placeholder="https://res.cloudinary.com/.../imagen_dark.webp" />
          <label class="form-label" for="${sectionKey}-bg-dark-alt" style="margin-top: 0.25rem;">Texto alternativo / decorativo</label>
          <input type="text" id="${sectionKey}-bg-dark-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(darkBgAlt)}" placeholder="Fondo decorativo modo oscuro" />
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 2. Sección Hero
// ============================================================================

export function renderHeroEditor(): void {
  const container = document.getElementById('hero-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<HeroSectionPayload>('hero');
  if (!draft) return;

  const defaultLight = '/images/hero/hero-bg-default-light.webp';
  const defaultDark = '/images/hero/hero-bg-default-dark.webp';

  const lightBg = draft.background_image_light;
  const lightBgUrl = typeof lightBg === 'string' ? lightBg : (lightBg?.url || lightBg?.public_url || defaultLight);
  const lightBgAlt = (typeof lightBg === 'object' && lightBg !== null) ? (lightBg.alt_text || '') : '';

  const darkBg = draft.background_image_dark;
  const darkBgUrl = typeof darkBg === 'string' ? darkBg : (darkBg?.url || darkBg?.public_url || defaultDark);
  const darkBgAlt = (typeof darkBg === 'object' && darkBg !== null) ? (darkBg.alt_text || '') : '';

  const canonicalCover = draft.cover_image;
  const canonicalCoverUrl = canonicalCover?.public_url || canonicalCover?.url || '/assets/prototipo_zaven.jpeg';
  const canonicalCoverAlt = canonicalCover?.alt_text || 'Portada Hero';

  const coverLight = draft.cover_image_light;
  const coverLightUrl = typeof coverLight === 'string' ? coverLight : (coverLight?.url || coverLight?.public_url || canonicalCoverUrl);
  const coverLightAlt = (typeof coverLight === 'object' && coverLight !== null) ? (coverLight.alt_text || '') : canonicalCoverAlt;

  const coverDark = draft.cover_image_dark;
  const coverDarkUrl = typeof coverDark === 'string' ? coverDark : (coverDark?.url || coverDark?.public_url || canonicalCoverUrl);
  const coverDarkAlt = (typeof coverDark === 'object' && coverDark !== null) ? (coverDark.alt_text || '') : canonicalCoverAlt;

  container.innerHTML = `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
      <div>
        <label class="form-label" for="hero-badge">Insignia superior / Badge (máx 40 caracteres)</label>
        <input type="text" id="hero-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge)}" />
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.badge.length}/40</span>
      </div>

      <div>
        <label class="form-label" for="hero-title">Título Principal H1 (máx 100 caracteres)</label>
        <input type="text" id="hero-title" class="form-input" maxlength="100" value="${escapeHtml(draft.title)}" />
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.title.length}/100</span>
      </div>

      <div style="grid-column: span 2;">
        <label class="form-label" for="hero-lead">Bajada / Lead Editorial (máx 250 caracteres)</label>
        <textarea id="hero-lead" class="form-input" maxlength="250" rows="3">${escapeHtml(draft.lead)}</textarea>
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.lead.length}/250</span>
      </div>

      <div>
        <label class="form-label" for="hero-cta-text">Texto Botón de Acción CTA (máx 35 caracteres)</label>
        <input type="text" id="hero-cta-text" class="form-input" maxlength="35" value="${escapeHtml(draft.cta_text)}" />
      </div>

      <div>
        <label class="form-label" for="hero-proof-strip">Franja de Respaldo / Proof Strip (máx 60 caracteres)</label>
        <input type="text" id="hero-proof-strip" class="form-input" maxlength="60" value="${escapeHtml(draft.proof_strip_text)}" />
      </div>

      <div style="grid-column: span 2; border-top: 1px solid var(--color-border); padding-top: 1rem;">
        <h5 style="margin: 0 0 0.5rem 0;">Imagen de Portada (Relación 4:5 · 540×675 px)</h5>
        <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin: 0 0 1rem 0;">
          Configura de forma independiente la imagen de portada editorial para tema claro y tema oscuro. Si una variante no se especifica, hereda la portada canónica.
        </p>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
          <!-- Portada Modo Claro (Light) -->
          <div style="padding: 1rem; border: 1px solid var(--color-border); border-radius: 6px; background: rgba(255, 255, 255, 0.02);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <strong style="font-size: 0.875rem;">Portada · Tema Claro (Light)</strong>
              <span style="font-size: 0.75rem; color: var(--color-text-secondary);">4:5 (540×675 px)</span>
            </div>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
              <div style="width: 110px; height: 138px; background: #F1ECE4; border: 1px solid #DCD6CD; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" id="hero-cover-light-preview-box">
                <img id="hero-cover-light-preview" src="${escapeHtml(coverLightUrl)}" alt="${escapeHtml(coverLightAlt)}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null;this.src='/assets/prototipo_zaven.jpeg';" />
              </div>
              <div style="flex: 1; display: flex; flex-direction: column; gap: 0.5rem;">
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                  <input type="file" id="upload-hero-cover-light" accept="image/jpeg,image/png,image/webp,image/avif" style="display: none;" />
                  <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-hero-cover-light').click()">
                    Subir Portada Light
                  </button>
                  <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-hero-cover-light">
                    Restablecer
                  </button>
                </div>
                <label class="form-label" for="hero-cover-light-url">URL de la imagen clara:</label>
                <input type="text" id="hero-cover-light-url" class="form-input form-input-sm" value="${escapeHtml(typeof coverLight === 'string' ? coverLight : (coverLight?.url || coverLight?.public_url || ''))}" placeholder="${escapeHtml(canonicalCoverUrl)}" />
                <label class="form-label" for="hero-cover-light-alt" style="margin-top: 0.25rem;">Texto alternativo accesible</label>
                <input type="text" id="hero-cover-light-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(coverLightAlt)}" placeholder="Describe la imagen modo claro..." />
              </div>
            </div>
          </div>

          <!-- Portada Modo Oscuro (Dark) -->
          <div style="padding: 1rem; border: 1px solid var(--color-border); border-radius: 6px; background: rgba(0, 0, 0, 0.2);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <strong style="font-size: 0.875rem;">Portada · Tema Oscuro (Dark)</strong>
              <span style="font-size: 0.75rem; color: var(--color-text-secondary);">4:5 (540×675 px)</span>
            </div>
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
              <div style="width: 110px; height: 138px; background: #171717; border: 1px solid #333; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; flex-shrink: 0;" id="hero-cover-dark-preview-box">
                <img id="hero-cover-dark-preview" src="${escapeHtml(coverDarkUrl)}" alt="${escapeHtml(coverDarkAlt)}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null;this.src='/assets/prototipo_zaven.jpeg';" />
              </div>
              <div style="flex: 1; display: flex; flex-direction: column; gap: 0.5rem;">
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                  <input type="file" id="upload-hero-cover-dark" accept="image/jpeg,image/png,image/webp,image/avif" style="display: none;" />
                  <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-hero-cover-dark').click()">
                    Subir Portada Dark
                  </button>
                  <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-hero-cover-dark">
                    Restablecer
                  </button>
                </div>
                <label class="form-label" for="hero-cover-dark-url">URL de la imagen oscura:</label>
                <input type="text" id="hero-cover-dark-url" class="form-input form-input-sm" value="${escapeHtml(typeof coverDark === 'string' ? coverDark : (coverDark?.url || coverDark?.public_url || ''))}" placeholder="${escapeHtml(canonicalCoverUrl)}" />
                <label class="form-label" for="hero-cover-dark-alt" style="margin-top: 0.25rem;">Texto alternativo accesible</label>
                <input type="text" id="hero-cover-dark-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(coverDarkAlt)}" placeholder="Describe la imagen modo oscuro..." />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Fondo Tema Claro (Light) -->
      <div style="grid-column: span 2; border-top: 1px solid var(--color-border); padding-top: 1rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
          <h5 style="margin: 0;">Imagen de Fondo · Tema Claro (Light Mode)</h5>
          <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Recomendado: 1920×1080 px · WebP / AVIF (máx. 10 MB)</span>
        </div>
        <div style="display: flex; gap: 1.5rem; align-items: flex-start; flex-wrap: wrap;">
          <div style="width: 220px; height: 124px; background: #F1ECE4; border: 1px solid #DCD6CD; border-radius: 6px; overflow: hidden; position: relative;">
            <div style="width: 100%; height: 100%; background-image: ${lightBgUrl && lightBgUrl !== defaultLight ? `url('${escapeHtml(lightBgUrl)}'), ` : ''}url('${escapeHtml(defaultLight)}'); background-size: cover; background-position: center;"></div>
          </div>
          <div style="flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <input type="file" id="upload-hero-bg-light" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-hero-bg-light').click()">
                Subir Imagen Light
              </button>
              <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-hero-bg-light">
                Restablecer por Defecto
              </button>
            </div>
            <label class="form-label" for="hero-bg-light-url">URL del fondo claro:</label>
            <input type="text" id="hero-bg-light-url" class="form-input form-input-sm" value="${escapeHtml(lightBgUrl)}" placeholder="/images/hero/hero-bg-default-light.webp" />
            <label class="form-label" for="hero-bg-light-alt" style="margin-top: 0.25rem;">Texto alternativo / decorativo</label>
            <input type="text" id="hero-bg-light-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(lightBgAlt)}" placeholder="Fondo decorativo modo claro" />
          </div>
        </div>
      </div>

      <!-- Fondo Tema Oscuro (Dark) -->
      <div style="grid-column: span 2; border-top: 1px solid var(--color-border); padding-top: 1rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
          <h5 style="margin: 0;">Imagen de Fondo · Tema Oscuro (Dark Mode)</h5>
          <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Recomendado: 1920×1080 px · WebP / AVIF (máx. 10 MB)</span>
        </div>
        <div style="display: flex; gap: 1.5rem; align-items: flex-start; flex-wrap: wrap;">
          <div style="width: 220px; height: 124px; background: #171717; border: 1px solid #333333; border-radius: 6px; overflow: hidden; position: relative;">
            <div style="width: 100%; height: 100%; background-image: ${darkBgUrl && darkBgUrl !== defaultDark ? `url('${escapeHtml(darkBgUrl)}'), ` : ''}url('${escapeHtml(defaultDark)}'); background-size: cover; background-position: center;"></div>
          </div>
          <div style="flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <input type="file" id="upload-hero-bg-dark" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display: none;" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('upload-hero-bg-dark').click()">
                Subir Imagen Dark
              </button>
              <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-hero-bg-dark">
                Restablecer por Defecto
              </button>
            </div>
            <label class="form-label" for="hero-bg-dark-url">URL del fondo oscuro:</label>
            <input type="text" id="hero-bg-dark-url" class="form-input form-input-sm" value="${escapeHtml(darkBgUrl)}" placeholder="/images/hero/hero-bg-default-dark.webp" />
            <label class="form-label" for="hero-bg-dark-alt" style="margin-top: 0.25rem;">Texto alternativo / decorativo</label>
            <input type="text" id="hero-bg-dark-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(darkBgAlt)}" placeholder="Fondo decorativo modo oscuro" />
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 3. Sección Tagline Reveal
// ============================================================================

export function renderTaglineEditor(): void {
  const container = document.getElementById('tagline-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<TaglineSectionPayload>('tagline');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.25rem;">
      <div>
        <label class="form-label" for="tagline-label">Etiqueta de Manifiesto (máx 40 caracteres)</label>
        <input type="text" id="tagline-label" class="form-input" maxlength="40" value="${escapeHtml(draft.label)}" />
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.label.length}/40</span>
      </div>

      <div>
        <label class="form-label" for="tagline-quote">Frase Completa de Postura (máx 180 caracteres)</label>
        <textarea id="tagline-quote" class="form-input" maxlength="180" rows="3">${escapeHtml(draft.quote)}</textarea>
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.quote.length}/180</span>
        <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin-top: 0.25rem;">
          Esta frase será descompuesta dinámicamente en palabras individuales para la animación cinemática de scroll.
        </p>
      </div>

      ${renderThemeBackgroundSelectors('tagline', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}

export function renderBenefitsEditor(): void {
  const container = document.getElementById('benefits-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<BenefitsSectionPayload>('benefits');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.25rem;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
        <div>
          <label class="form-label" for="benefits-title">Título Sección H2 (máx 80 caracteres)</label>
          <input type="text" id="benefits-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
          <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.title.length}/80</span>
        </div>
        <div>
          <label class="form-label" for="benefits-badge">Insignia Opcional (máx 40 caracteres)</label>
          <input type="text" id="benefits-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge || '')}" />
          <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${(draft.badge || '').length}/40</span>
        </div>
      </div>
      <div>
        <label class="form-label" for="benefits-subtitle">Subtítulo (máx 200 caracteres)</label>
        <textarea id="benefits-subtitle" class="form-input" maxlength="200" rows="2">${escapeHtml(draft.subtitle || '')}</textarea>
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${(draft.subtitle || '').length}/200</span>
      </div>

      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Tarjetas de Beneficio (${draft.items.length}/4)</h5>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-benefit" ${draft.items.length >= 4 ? 'disabled' : ''}>
            + Agregar Tarjeta
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 1rem;" id="benefits-cards-list">
          ${draft.items.map((item, idx) => `
            <div class="cms-card-item" style="background: rgba(255,255,255,0.03); border: 1px solid var(--color-border); border-radius: 8px; padding: 1rem;" data-benefit-index="${idx}">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                <span style="font-weight: 600; font-size: 0.85rem; color: var(--color-action);">Tarjeta 0${idx + 1}</span>
                <button type="button" class="btn btn-danger btn-sm btn-delete-benefit" data-index="${idx}" ${draft.items.length <= 1 ? 'disabled' : ''} style="padding: 2px 8px; font-size: 0.75rem;">
                  Eliminar
                </button>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 0.75rem;">
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Título (máx 50)</label>
                  <input type="text" class="form-input form-input-sm benefit-input-title" data-index="${idx}" maxlength="50" value="${escapeHtml(item.title)}" />
                </div>
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Icono SVG (opcional)</label>
                  <input type="text" class="form-input form-input-sm benefit-input-icon" data-index="${idx}" placeholder="<svg... o dejar vacío" value="${escapeHtml(item.icon_svg || '')}" style="font-family: monospace; font-size: 0.75rem;" />
                </div>
              </div>
              <div>
                <label class="form-label" style="font-size: 0.75rem;">Descripción (máx 180)</label>
                <textarea class="form-input form-input-sm benefit-input-desc" data-index="${idx}" maxlength="180" rows="2">${escapeHtml(item.description)}</textarea>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      ${renderThemeBackgroundSelectors('benefits', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}

export function renderHowItWorksEditor(): void {
  const container = document.getElementById('how_it_works-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<HowItWorksSectionPayload>('how_it_works');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.25rem;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
        <div>
          <label class="form-label" for="how-title">Título Sección H2 (máx 80 caracteres)</label>
          <input type="text" id="how-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
          <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${draft.title.length}/80</span>
        </div>
        <div>
          <label class="form-label" for="how-badge">Insignia Opcional (máx 40 caracteres)</label>
          <input type="text" id="how-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge || '')}" />
          <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${(draft.badge || '').length}/40</span>
        </div>
      </div>
      <div>
        <label class="form-label" for="how-subtitle">Subtítulo (máx 200 caracteres)</label>
        <textarea id="how-subtitle" class="form-input" maxlength="200" rows="2">${escapeHtml(draft.subtitle || '')}</textarea>
        <span class="char-counter" style="font-size: 0.75rem; color: var(--color-text-secondary);">${(draft.subtitle || '').length}/200</span>
      </div>

      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <h5 style="margin: 0 0 1rem 0; font-size: 0.95rem; font-weight: 600;">Tres Pasos Secuenciales (Estructura Fija '01', '02', '03')</h5>
        <div style="display: flex; flex-direction: column; gap: 1rem;">
          ${draft.steps.map((step, idx) => `
            <div class="cms-card-item" style="background: rgba(255,255,255,0.03); border: 1px solid var(--color-border); border-radius: 8px; padding: 1rem;">
              <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem;">
                <span style="font-weight: 700; font-size: 1rem; color: var(--color-action); font-family: monospace;">Paso ${['01', '02', '03'][idx]}</span>
              </div>
              <div style="margin-bottom: 0.75rem;">
                <label class="form-label" style="font-size: 0.75rem;">Título del Paso (máx 50)</label>
                <input type="text" class="form-input form-input-sm how-step-title" data-index="${idx}" maxlength="50" value="${escapeHtml(step.title)}" />
              </div>
              <div>
                <label class="form-label" style="font-size: 0.75rem;">Descripción del Paso (máx 180)</label>
                <textarea class="form-input form-input-sm how-step-desc" data-index="${idx}" maxlength="180" rows="2">${escapeHtml(step.description)}</textarea>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      ${renderThemeBackgroundSelectors('how_it_works', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}

export function renderDropGalleryEditor(): void {
  const container = document.getElementById('drop_gallery-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<DropGallerySectionPayload>('drop_gallery');
  if (!draft) return;

  const endWallMode = draft.end_wall_mode === 'image' ? 'image' : 'text';
  const endWallTitle =
    draft.end_wall_title !== undefined && draft.end_wall_title !== null
      ? draft.end_wall_title
      : 'ZAVEN';
  const endWallSubtitle =
    draft.end_wall_subtitle !== undefined && draft.end_wall_subtitle !== null
      ? draft.end_wall_subtitle
      : 'FIN DEL PASILLO · EXPLORA LAS COLECCIONES';
  const rawImg = draft.end_wall_image;
  const endWallImageUrl =
    typeof rawImg === 'string'
      ? rawImg
      : rawImg && typeof rawImg === 'object'
        ? rawImg.public_url || rawImg.url || ''
        : '';
  const endWallImageAlt =
    rawImg && typeof rawImg === 'object' && rawImg.alt_text
      ? rawImg.alt_text
      : 'Mural final del pasillo 3D';

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.5rem;">
      <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin: 0;">
        Personaliza los textos editoriales y el mural del fondo del pasillo 3D. Las prendas colgadas se sincronizan de forma autónoma con las colecciones activas.
      </p>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
        <div>
          <label class="form-label" for="gallery-eyebrow">Insignia / Eyebrow (máx 40 caracteres)</label>
          <input type="text" id="gallery-eyebrow" class="form-input" maxlength="40" value="${escapeHtml(draft.eyebrow || '')}" />
        </div>
        <div>
          <label class="form-label" for="gallery-title">Título del Pasillo H2 (máx 80 caracteres)</label>
          <input type="text" id="gallery-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
        </div>
        <div>
          <label class="form-label" for="gallery-mouse">Guía para ratón/escritorio (máx 40 caracteres)</label>
          <input type="text" id="gallery-mouse" class="form-input" maxlength="40" value="${escapeHtml(draft.mouse_hint)}" />
        </div>
        <div>
          <label class="form-label" for="gallery-touch">Guía para pantallas táctiles (máx 40 caracteres)</label>
          <input type="text" id="gallery-touch" class="form-input" maxlength="40" value="${escapeHtml(draft.touch_hint)}" />
        </div>
        <div>
          <label class="form-label" for="gallery-tag">Texto de Acción en Etiqueta Flotante (máx 20 caracteres)</label>
          <input type="text" id="gallery-tag" class="form-input" maxlength="20" value="${escapeHtml(draft.tag_action_text || 'Ver')}" />
        </div>
      </div>

      <!-- Mural al Final del Pasillo 3D (Texto o Imagen) -->
      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem; display: flex; flex-direction: column; gap: 1rem;">
        <div>
          <h5 style="margin: 0 0 0.25rem 0; font-size: 0.95rem; font-weight: 600;">Mural al Final del Pasillo (3D)</h5>
          <p style="font-size: 0.8125rem; color: var(--color-text-secondary); margin: 0;">
            Elige si al fondo del pasillo 3D se muestra un letrero tipográfico (texto) o una imagen/logotipo personalizado (proporción recomendada 2:1, fondo transparente o PNG/WebP).
          </p>
        </div>

        <fieldset style="border: 1px solid var(--color-border); border-radius: 6px; padding: 0.75rem 1rem; margin: 0;">
          <legend style="font-size: 0.8125rem; font-weight: 600; padding: 0 0.4rem;">Tipo de contenido al final del pasillo</legend>
          <div style="display: flex; gap: 1.5rem; flex-wrap: wrap; padding-top: 0.25rem;">
            <div style="display: inline-flex; align-items: center; gap: 0.5rem;">
              <input type="radio" id="gallery-end-wall-mode-text" name="gallery-end-wall-mode" value="text" ${endWallMode === 'text' ? 'checked' : ''} />
              <label for="gallery-end-wall-mode-text" style="cursor: pointer; font-size: 0.875rem;">Texto editorial</label>
            </div>
            <div style="display: inline-flex; align-items: center; gap: 0.5rem;">
              <input type="radio" id="gallery-end-wall-mode-image" name="gallery-end-wall-mode" value="image" ${endWallMode === 'image' ? 'checked' : ''} />
              <label for="gallery-end-wall-mode-image" style="cursor: pointer; font-size: 0.875rem;">Imagen / Logotipo</label>
            </div>
          </div>
        </fieldset>

        <div id="gallery-end-wall-text-fields" style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; ${endWallMode === 'image' ? 'opacity: 0.75;' : ''}">
          <div>
            <label class="form-label" for="gallery-end-wall-title">Texto Principal del Mural (máx 40 caracteres)</label>
            <input type="text" id="gallery-end-wall-title" class="form-input" maxlength="40" value="${escapeHtml(endWallTitle)}" placeholder="Ej: ZEZ ANOMALY" />
          </div>
          <div>
            <label class="form-label" for="gallery-end-wall-subtitle">Subtítulo del Mural (opcional, máx 80 caracteres)</label>
            <input type="text" id="gallery-end-wall-subtitle" class="form-input" maxlength="80" value="${escapeHtml(endWallSubtitle)}" placeholder="Ej: FIN DEL PASILLO · EXPLORA LAS COLECCIONES" />
          </div>
        </div>

        <div id="gallery-end-wall-image-fields" style="padding: 1rem; border: 1px solid var(--color-border); border-radius: 6px; background: rgba(0, 0, 0, 0.2);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
            <strong style="font-size: 0.875rem;">Imagen / Logotipo de Fondo del Pasillo</strong>
            <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Formato 2:1 (1024×512 px recomendado)</span>
          </div>
          <div style="display: flex; gap: 1rem; align-items: flex-start; flex-wrap: wrap;">
            <div style="width: 220px; height: 110px; background: #12100E; border: 1px solid #333; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; flex-shrink: 0; padding: 8px;">
              ${endWallImageUrl
                ? `<img id="gallery-end-wall-image-preview" src="${escapeHtml(endWallImageUrl)}" alt="${escapeHtml(endWallImageAlt)}" style="max-width: 100%; max-height: 100%; object-fit: contain;" />`
                : `<span id="gallery-end-wall-image-placeholder" style="font-size: 0.75rem; color: #8c8578; text-align: center;">Sin imagen configurada (se usará texto)</span>`
              }
            </div>
            <div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 0.5rem;">
              <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <input type="file" id="upload-gallery-end-wall-image" accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml" style="display: none;" />
                <button type="button" class="btn btn-secondary btn-sm" id="btn-upload-gallery-end-wall-image">
                  Subir Imagen del Mural
                </button>
                <button type="button" class="btn btn-outline-danger btn-sm" id="btn-clear-gallery-end-wall-image">
                  Quitar Imagen
                </button>
              </div>
              <label class="form-label" for="gallery-end-wall-image-url">URL de la imagen del mural:</label>
              <input type="text" id="gallery-end-wall-image-url" class="form-input form-input-sm" value="${escapeHtml(endWallImageUrl)}" placeholder="https://api.zez-anomaly.com/media/zaven/..." />
              <label class="form-label" for="gallery-end-wall-image-alt">Texto alternativo accesible (alt):</label>
              <input type="text" id="gallery-end-wall-image-alt" class="form-input form-input-sm" maxlength="150" value="${escapeHtml(endWallImageAlt)}" placeholder="Describe la imagen o logotipo..." />
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderSocialProofEditor(): void {
  const container = document.getElementById('social_proof-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<SocialProofSectionPayload>('social_proof');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.5rem;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
        <div>
          <label class="form-label" for="social-title">Título Sección H2 (máx 80)</label>
          <input type="text" id="social-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
        </div>
        <div>
          <label class="form-label" for="social-badge">Insignia Opcional (máx 40)</label>
          <input type="text" id="social-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge || '')}" />
        </div>
      </div>
      <div>
        <label class="form-label" for="social-subtitle">Subtítulo (máx 200)</label>
        <textarea id="social-subtitle" class="form-input" maxlength="200" rows="2">${escapeHtml(draft.subtitle || '')}</textarea>
      </div>

      <!-- Métricas estadísticas -->
      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
          <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Métricas Numéricas (${draft.stats.length}/4)</h5>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-stat" ${draft.stats.length >= 4 ? 'disabled' : ''}>
            + Agregar Métrica
          </button>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          ${draft.stats.map((s, idx) => `
            <div style="display: grid; grid-template-columns: 120px 1fr auto; gap: 0.75rem; align-items: center; background: rgba(255,255,255,0.02); padding: 0.5rem 0.75rem; border: 1px solid var(--color-border); border-radius: 6px;">
              <input type="text" class="form-input form-input-sm sp-stat-val" data-index="${idx}" maxlength="15" value="${escapeHtml(s.value)}" placeholder="Ej: 240g" />
              <input type="text" class="form-input form-input-sm sp-stat-lbl" data-index="${idx}" maxlength="60" value="${escapeHtml(s.label)}" placeholder="Etiqueta..." />
              <button type="button" class="btn btn-danger btn-sm btn-del-stat" data-index="${idx}" ${draft.stats.length <= 1 ? 'disabled' : ''} style="padding: 2px 8px; font-size: 0.75rem;">×</button>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Testimonios con Reordenamiento Posicional -->
      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
          <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Testimonios (${draft.testimonials.length})</h5>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-testimonial">
            + Agregar Testimonio
          </button>
        </div>
        <div style="display: flex; flex-direction: column; gap: 1rem;">
          ${draft.testimonials.map((t, idx) => `
            <div class="cms-card-item" style="background: rgba(255,255,255,0.03); border: 1px solid var(--color-border); border-radius: 8px; padding: 1rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                <span style="font-weight: 600; font-size: 0.85rem; color: var(--color-action);">Posición ${t.position || idx + 1}</span>
                <div style="display: flex; gap: 0.25rem;">
                  <button type="button" class="btn btn-secondary btn-sm btn-up-test" data-index="${idx}" ${idx === 0 ? 'disabled' : ''} title="Subir">↑</button>
                  <button type="button" class="btn btn-secondary btn-sm btn-down-test" data-index="${idx}" ${idx === draft.testimonials.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
                  <button type="button" class="btn btn-danger btn-sm btn-del-test" data-index="${idx}" ${draft.testimonials.length <= 1 ? 'disabled' : ''}>Eliminar</button>
                </div>
              </div>
              <div style="margin-bottom: 0.75rem;">
                <label class="form-label" style="font-size: 0.75rem;">Cita / Testimonio (máx 300)</label>
                <textarea class="form-input form-input-sm test-input-quote" data-index="${idx}" maxlength="300" rows="2">${escapeHtml(t.quote)}</textarea>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 0.5rem;">
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Autor (máx 60)</label>
                  <input type="text" class="form-input form-input-sm test-input-author" data-index="${idx}" maxlength="60" value="${escapeHtml(t.author)}" />
                </div>
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Rol (máx 60)</label>
                  <input type="text" class="form-input form-input-sm test-input-role" data-index="${idx}" maxlength="60" value="${escapeHtml(t.role || '')}" />
                </div>
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Ciudad (máx 40)</label>
                  <input type="text" class="form-input form-input-sm test-input-city" data-index="${idx}" maxlength="40" value="${escapeHtml(t.city || '')}" />
                </div>
                <div>
                  <label class="form-label" style="font-size: 0.75rem;">Prenda (máx 60)</label>
                  <input type="text" class="form-input form-input-sm test-input-item" data-index="${idx}" maxlength="60" value="${escapeHtml(t.item || '')}" />
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      ${renderThemeBackgroundSelectors('social_proof', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}

export function renderFaqEditor(): void {
  const container = document.getElementById('faq-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<FaqSectionPayload>('faq');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.5rem;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
        <div>
          <label class="form-label" for="faq-title">Título Sección H2 (máx 80)</label>
          <input type="text" id="faq-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
        </div>
        <div>
          <label class="form-label" for="faq-badge">Insignia Opcional (máx 40)</label>
          <input type="text" id="faq-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge || '')}" />
        </div>
      </div>
      <div>
        <label class="form-label" for="faq-subtitle">Subtítulo (máx 200)</label>
        <textarea id="faq-subtitle" class="form-input" maxlength="200" rows="2">${escapeHtml(draft.subtitle || '')}</textarea>
      </div>

      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
          <h5 style="margin: 0; font-size: 0.95rem; font-weight: 600;">Preguntas y Respuestas (${draft.items.length})</h5>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-faq">
            + Agregar Pregunta
          </button>
        </div>
        <div style="display: flex; flex-direction: column; gap: 1rem;">
          ${draft.items.map((item, idx) => `
            <div class="cms-card-item" style="background: rgba(255,255,255,0.03); border: 1px solid var(--color-border); border-radius: 8px; padding: 1rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
                <span style="font-weight: 600; font-size: 0.85rem; color: var(--color-action);">Posición ${item.position || idx + 1}</span>
                <div style="display: flex; gap: 0.25rem;">
                  <button type="button" class="btn btn-secondary btn-sm btn-up-faq" data-index="${idx}" ${idx === 0 ? 'disabled' : ''} title="Subir">↑</button>
                  <button type="button" class="btn btn-secondary btn-sm btn-down-faq" data-index="${idx}" ${idx === draft.items.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
                  <button type="button" class="btn btn-danger btn-sm btn-del-faq" data-index="${idx}" ${draft.items.length <= 1 ? 'disabled' : ''}>Eliminar</button>
                </div>
              </div>
              <div style="margin-bottom: 0.75rem;">
                <label class="form-label" style="font-size: 0.75rem;">Pregunta (máx 150)</label>
                <input type="text" class="form-input form-input-sm faq-input-q" data-index="${idx}" maxlength="150" value="${escapeHtml(item.question)}" />
              </div>
              <div>
                <label class="form-label" style="font-size: 0.75rem;">Respuesta (máx 500)</label>
                <textarea class="form-input form-input-sm faq-input-a" data-index="${idx}" maxlength="500" rows="3">${escapeHtml(item.answer)}</textarea>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      ${renderThemeBackgroundSelectors('faq', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}

export function renderFinalCtaEditor(): void {
  const container = document.getElementById('final_cta-editor-container');
  if (!container) return;
  const draft = getWorkingDraft<FinalCtaSectionPayload>('final_cta');
  if (!draft) return;

  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 1.25rem;">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
        <div>
          <label class="form-label" for="cta-title">Título Principal H2 (máx 80 caracteres)</label>
          <input type="text" id="cta-title" class="form-input" maxlength="80" value="${escapeHtml(draft.title)}" />
        </div>
        <div>
          <label class="form-label" for="cta-badge">Insignia Opcional (máx 40 caracteres)</label>
          <input type="text" id="cta-badge" class="form-input" maxlength="40" value="${escapeHtml(draft.badge || '')}" />
        </div>
        <div style="grid-column: span 2;">
          <label class="form-label" for="cta-desc">Descripción (máx 250 caracteres)</label>
          <textarea id="cta-desc" class="form-input" maxlength="250" rows="3">${escapeHtml(draft.description)}</textarea>
        </div>
        <div>
          <label class="form-label" for="cta-btn-text">Texto Botón de Acción (máx 35 caracteres)</label>
          <input type="text" id="cta-btn-text" class="form-input" maxlength="35" value="${escapeHtml(draft.cta_text)}" />
        </div>
        <div>
          <label class="form-label" for="cta-dest">Destino / Ancla (máx 100 caracteres)</label>
          <input type="text" id="cta-dest" class="form-input" maxlength="100" value="${escapeHtml(draft.cta_destination)}" />
        </div>
        <div style="grid-column: span 2;">
          <label class="form-label" for="cta-divider">Texto Divisor (máx 60 caracteres)</label>
          <input type="text" id="cta-divider" class="form-input" maxlength="60" value="${escapeHtml(draft.divider_text || '')}" />
        </div>
      </div>

      <div style="border-top: 1px solid var(--color-border); padding-top: 1.25rem;">
        <h5 style="margin: 0 0 1rem 0; font-size: 0.95rem; font-weight: 600;">Formulario de Captación de Interesados</h5>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
          <div>
            <label class="form-label" for="lead-title">Título Formulario (máx 60 caracteres)</label>
            <input type="text" id="lead-title" class="form-input" maxlength="60" value="${escapeHtml(draft.lead_form.title)}" />
          </div>
          <div>
            <label class="form-label" for="lead-btn-text">Texto Botón del Formulario (máx 35 caracteres)</label>
            <input type="text" id="lead-btn-text" class="form-input" maxlength="35" value="${escapeHtml(draft.lead_form.button_text || 'Unirme al Drop')}" placeholder="Unirme al Drop" />
          </div>
          <div style="grid-column: span 2;">
            <label class="form-label" for="lead-desc">Descripción Formulario (máx 200 caracteres)</label>
            <input type="text" id="lead-desc" class="form-input" maxlength="200" value="${escapeHtml(draft.lead_form.description)}" />
          </div>
        </div>
      </div>

      ${renderThemeBackgroundSelectors('final_cta', draft.background_image_light, draft.background_image_dark)}
    </div>
  `;
}
