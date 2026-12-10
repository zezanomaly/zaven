/**
 * Hidratación en vivo y enlace idempotente para la sección
 * "Próximos Lanzamientos y Drops" en /colecciones.
 */

import { publicApi } from '../../lib/public-api';
import { escapeHtml } from '../../lib/html';
import { formatDate } from '../../lib/format';
import { resolveLeadFeedback } from '../../lib/lead-capture';
import type { CollectionOut } from '../../types/storefront';

export const UPCOMING_FALLBACK_IMAGE = '/assets/prototipo_zaven.jpeg';

/**
 * Resuelve la URL efectiva de portada para una colección próxima o en vivo,
 * descartando URLs de entorno sin Cloudinary activo y cayendo al respaldo institucional.
 */
export function resolveCollectionCoverUrl(
  collection: Pick<CollectionOut, 'cover_public_url' | 'cover_storage_key'>,
): string {
  const candidates = [collection.cover_public_url, collection.cover_storage_key];
  for (const candidate of candidates) {
    const clean = (candidate || '').trim();
    if (!clean) continue;
    if (clean.includes('res.cloudinary.com/zaven_cloudinary/')) continue;
    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/') || clean.startsWith('data:')) {
      return clean;
    }
  }
  return UPCOMING_FALLBACK_IMAGE;
}

/**
 * Renderiza el HTML de una tarjeta de próximo lanzamiento compatible con
 * los estilos globales de UpcomingCollectionCard.astro.
 */
export function renderUpcomingCardHtml(collection: CollectionOut): string {
  const coverUrl = resolveCollectionCoverUrl(collection);
  const altText = collection.cover_alt_text?.trim() || `Portada de la próxima colección ${collection.name}`;
  const formattedDate = collection.launch_at ? formatDate(collection.launch_at) : '';
  const dateLabel = formattedDate && formattedDate !== '—'
    ? `Lanzamiento estimado: ${formattedDate}`
    : 'Próximamente en 2026';
  const hpId = `hp-upcoming-${collection.slug}`;

  return `
    <article class="upcoming-card" data-collection-slug="${escapeHtml(collection.slug)}" aria-label="Próxima Colección: ${escapeHtml(collection.name)}">
      <div class="upcoming-media">
        <div class="cloudinary-image-box relative overflow-hidden aspect-video upcoming-img w-full h-full">
          <img
            src="${escapeHtml(coverUrl)}"
            alt="${escapeHtml(altText)}"
            width="600"
            height="375"
            loading="lazy"
            decoding="async"
            onerror="this.onerror=null; this.src='${UPCOMING_FALLBACK_IMAGE}';"
            class="w-full h-full object-cover object-center transition-opacity duration-300"
          />
        </div>
        <div class="media-overlay">
          <span class="upcoming-badge">Próximo Lanzamiento</span>
        </div>
      </div>

      <div class="upcoming-body">
        <div class="date-tag">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          ${escapeHtml(dateLabel)}
        </div>

        <h3 class="upcoming-title">${escapeHtml(collection.name)}</h3>
        <p class="upcoming-desc">${escapeHtml(collection.description || '')}</p>

        <form class="upcoming-lead-form" data-collection="${escapeHtml(collection.slug)}">
          <h4 class="form-title">Sé el primero en tenerla · Avísame al lanzar</h4>

          <div class="honeypot-field" aria-hidden="true" style="display: none !important;">
            <label for="${escapeHtml(hpId)}">No llenar este campo si eres humano:</label>
            <input
              type="text"
              id="${escapeHtml(hpId)}"
              name="website"
              tabindex="-1"
              autocomplete="off"
            />
          </div>

          <div class="form-input-row">
            <input
              type="email"
              name="email"
              required
              autocomplete="email"
              inputmode="email"
              enterkeyhint="send"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              placeholder="tu@correo.com"
              class="lead-input"
              aria-label="Correo electrónico para recibir aviso de lanzamiento"
            />
            <button type="submit" class="btn-subscribe">
              Avísame
            </button>
          </div>

          <label class="consent-checkbox-label">
            <input type="checkbox" name="consent" required class="consent-input" />
            <span class="consent-text">
              Acepto el tratamiento de mis datos personales según la <a href="/politica-de-privacidad" target="_blank">Política de Privacidad</a> (Ley 1581).
            </span>
          </label>

          <div class="form-feedback is-hidden" aria-live="polite"></div>
        </form>
      </div>
    </article>
  `.trim();
}

/**
 * Enlaza de forma idempotente los formularios "Avísame al lanzar" de tarjetas upcoming.
 */
export function bindUpcomingLeadForms(root: ParentNode = document): void {
  const forms = root.querySelectorAll<HTMLFormElement>('.upcoming-lead-form');

  forms.forEach((form) => {
    if (form.dataset.leadBound === 'true') return;
    form.dataset.leadBound = 'true';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const collectionSlug = form.dataset.collection;
      const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]');
      const hpInput = form.querySelector<HTMLInputElement>('input[name="website"]');
      const consentInput = form.querySelector<HTMLInputElement>('input[name="consent"]');
      const feedback = form.querySelector<HTMLElement>('.form-feedback');

      if (!emailInput || !consentInput) return;

      try {
        await publicApi.registerLead({
          email: emailInput.value.trim().toLowerCase(),
          purpose: 'launch_notification',
          collection_slug: collectionSlug,
          consent: consentInput.checked,
          website: hpInput?.value || undefined,
          source: 'upcoming_card',
        });

        if (feedback) {
          feedback.textContent =
            '✓ ¡Solicitud registrada! Revisa tu bandeja de entrada en las próximas 48 horas para validar tu suscripción.';
          feedback.classList.remove('is-hidden', 'is-error');
        }
        emailInput.disabled = true;
        consentInput.disabled = true;
        const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
      } catch (err: unknown) {
        if (feedback) {
          feedback.textContent = `⚠ ${resolveLeadFeedback(err)}`;
          feedback.classList.add('is-error');
          feedback.classList.remove('is-hidden');
        }
      }
    });
  });
}

/**
 * Hidrata en vivo la sección "Próximos Lanzamientos y Drops" a partir de /v1/collections.
 */
export function syncUpcomingSection(
  collections: CollectionOut[],
  root: Document | ParentNode = document,
): void {
  const sectionEl =
    'getElementById' in root
      ? root.getElementById('upcoming-section')
      : root.querySelector<HTMLElement>('#upcoming-section');
  const stackEl =
    'getElementById' in root
      ? root.getElementById('upcoming-cards-stack')
      : root.querySelector<HTMLElement>('#upcoming-cards-stack');

  if (!sectionEl || !stackEl) return;

  const upcomingCollections = (collections || []).filter((c) => c.launch_phase === 'upcoming');

  if (upcomingCollections.length === 0) {
    sectionEl.hidden = true;
    stackEl.innerHTML = '';
    return;
  }

  stackEl.innerHTML = upcomingCollections.map(renderUpcomingCardHtml).join('');
  sectionEl.hidden = false;
  bindUpcomingLeadForms(stackEl);
}
