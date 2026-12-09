/**
 * Lógica pura y controlador DOM accesible para "Únete al Acceso Prioritario".
 * Cumple FR-003, FR-004, FR-005, FR-006, FR-010, FR-012..FR-015 y Ley 1581 de 2012.
 */

import type { LeadAccepted, LeadErrorCategory, LeadIn, LeadPurpose } from '../types/storefront';
import { PublicLeadApiError, publicApi } from './public-api';

export type LeadFormState = 'idle' | 'loading' | 'success' | 'error';

export const LEAD_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const LEAD_EMAIL_MIN_LENGTH = 3;
export const LEAD_EMAIL_MAX_LENGTH = 254;
export const LEAD_SOURCE_PATTERN = /^[a-z0-9_]{1,60}$/;

/**
 * Catálogo cerrado e inmutable de mensajes literales en español (FR-003, FR-004, FR-005, FR-006).
 */
export const LEAD_MESSAGES = Object.freeze({
  SUCCESS:
    '¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada o carpeta de spam para completar tu acceso prioritario.',
  INVALID_EMAIL: 'Ingresa un correo electrónico válido.',
  MISSING_CONSENT: 'Debes aceptar la política de privacidad para suscribirte.',
  RATE_LIMITED: 'Demasiados intentos seguidos. Intenta nuevamente en unos segundos.',
  TEMPORARY_UNAVAILABLE:
    'No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos.',
} as const);

export interface BuildLeadPayloadInput {
  email: string;
  consent: boolean;
  source: string;
  collectionSlug?: string | null;
  fullName?: string | null;
  website?: string | null;
}

/**
 * Normaliza un correo electrónico eliminando espacios extremos y pasando a minúsculas (FR-003).
 */
export function normalizeLeadEmail(rawEmail: string): string {
  return String(rawEmail ?? '').trim().toLowerCase();
}

/**
 * Valida formato y longitud cuantificada de correo electrónico (3..254 caracteres, FR-003).
 */
export function validateLeadEmail(rawEmail: string): boolean {
  const email = normalizeLeadEmail(rawEmail);
  if (email.length < LEAD_EMAIL_MIN_LENGTH || email.length > LEAD_EMAIL_MAX_LENGTH) {
    return false;
  }
  return LEAD_EMAIL_PATTERN.test(email);
}

/**
 * Construye el payload alineado al contrato real de POST /v1/leads (`extra="forbid"`).
 * - Con `collectionSlug` no vacío => `purpose: 'launch_notification'` + `collection_slug`.
 * - Sin `collectionSlug` => `purpose: 'brand_news'` omitiendo `collection_slug`.
 */
export function buildLeadPayload(input: BuildLeadPayloadInput): LeadIn {
  const email = normalizeLeadEmail(input.email);
  const trimmedCollection =
    typeof input.collectionSlug === 'string' ? input.collectionSlug.trim() : '';
  const hasCollection = trimmedCollection.length > 0;
  const purpose: LeadPurpose = hasCollection ? 'launch_notification' : 'brand_news';
  const trimmedSource = String(input.source ?? '').trim() || 'storefront_footer';

  const payload: LeadIn = {
    email,
    consent: input.consent === true,
    purpose,
    source: trimmedSource,
  };

  if (hasCollection) {
    payload.collection_slug = trimmedCollection;
  }

  if (typeof input.fullName === 'string' && input.fullName.trim().length > 0) {
    payload.full_name = input.fullName.trim();
  }

  if (typeof input.website === 'string' && input.website.length > 0) {
    payload.website = input.website;
  }

  return payload;
}

/**
 * Traduce un error estructurado del servicio o fallo cliente al mensaje literal exacto en español.
 * - `RATE_LIMITED`: mensaje fijo sin interpolar `Retry-After` (FR-005).
 * - `VALIDATION_ERROR` de servidor (atributos no editables o desfase): mensaje seguro de FR-006 (FR-003 §5, FR-007).
 * - `TEMPORARY_UNAVAILABLE` o categoría desconocida / excepción arbitraria: mensaje de FR-006.
 */
export function resolveLeadFeedback(error: unknown): string {
  let category: LeadErrorCategory = 'TEMPORARY_UNAVAILABLE';

  if (error instanceof PublicLeadApiError) {
    category = error.category;
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'category' in error &&
    typeof (error as { category?: unknown }).category === 'string'
  ) {
    const rawCat = (error as { category: string }).category;
    if (
      rawCat === 'RATE_LIMITED' ||
      rawCat === 'VALIDATION_ERROR' ||
      rawCat === 'TEMPORARY_UNAVAILABLE'
    ) {
      category = rawCat;
    }
  }

  if (category === 'RATE_LIMITED') {
    return LEAD_MESSAGES.RATE_LIMITED;
  }

  return LEAD_MESSAGES.TEMPORARY_UNAVAILABLE;
}

function linkAriaDescribedBy(control: HTMLElement, feedbackId: string, active: boolean): void {
  if (!feedbackId) return;
  const existing = (control.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== feedbackId);
  if (active) {
    existing.push(feedbackId);
  }
  if (existing.length > 0) {
    control.setAttribute('aria-describedby', existing.join(' '));
  } else {
    control.removeAttribute('aria-describedby');
  }
}

function renderFeedbackNode(
  feedbackEl: HTMLElement,
  kind: 'success' | 'error',
  message: string
): void {
  feedbackEl.textContent = '';

  const iconSpan = document.createElement('span');
  iconSpan.className = 'feedback-icon';
  iconSpan.setAttribute('aria-hidden', 'true');
  iconSpan.textContent = kind === 'success' ? '✓' : '⚠';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;

  feedbackEl.append(iconSpan, textSpan);
  feedbackEl.className = `form-feedback ${kind}`;
  feedbackEl.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  feedbackEl.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
  feedbackEl.style.display = 'flex';
}

function clearFeedbackNode(feedbackEl: HTMLElement): void {
  feedbackEl.textContent = '';
  feedbackEl.className = 'form-feedback';
  feedbackEl.removeAttribute('role');
  feedbackEl.setAttribute('aria-live', 'polite');
  feedbackEl.style.display = 'none';
}

/**
 * Conecta la máquina de estados (`idle` | `loading` | `success` | `error`), validación cliente,
 * prevención de doble clic, aislamiento de fallos y accesibilidad WCAG 2.1 AA a un formulario DOM.
 */
export function attachLeadCaptureForm(
  form: HTMLFormElement,
  submitLead: (data: LeadIn) => Promise<LeadAccepted> = (data) => publicApi.registerLead(data)
): void {
  if (form.dataset.initialized === 'true') return;
  form.dataset.initialized = 'true';
  form.dataset.formState = 'idle';

  const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]');
  const honeypotInput = form.querySelector<HTMLInputElement>('input[name="website"]');
  const consentCheckbox = form.querySelector<HTMLInputElement>('input[name="consent"]');
  const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const feedbackEl = form.querySelector<HTMLElement>('[data-feedback]');
  const source = form.dataset.source || 'storefront_footer';
  const collectionSlug = form.dataset.collection || undefined;

  if (!emailInput || !consentCheckbox || !submitBtn || !feedbackEl) {
    return;
  }

  if (!feedbackEl.id) {
    feedbackEl.id = `lead-feedback-${Math.random().toString(36).slice(2, 9)}`;
  }
  const feedbackId = feedbackEl.id;

  emailInput.setAttribute('aria-invalid', 'false');
  consentCheckbox.setAttribute('aria-invalid', 'false');
  submitBtn.setAttribute('aria-busy', 'false');

  let inFlight = false;
  let activeValidationField: 'email' | 'consent' | null = null;

  const setState = (next: LeadFormState): void => {
    form.dataset.formState = next;
  };

  const clearValidationState = (field?: 'email' | 'consent'): void => {
    if (!field || field === 'email') {
      emailInput.setAttribute('aria-invalid', 'false');
      linkAriaDescribedBy(emailInput, feedbackId, false);
    }
    if (!field || field === 'consent') {
      consentCheckbox.setAttribute('aria-invalid', 'false');
      linkAriaDescribedBy(consentCheckbox, feedbackId, false);
    }
    if (!field || activeValidationField === field) {
      activeValidationField = null;
      clearFeedbackNode(feedbackEl);
      if (form.dataset.formState === 'error') {
        setState('idle');
      }
    }
  };

  emailInput.addEventListener('input', () => {
    clearValidationState('email');
  });

  consentCheckbox.addEventListener('change', () => {
    clearValidationState('consent');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (inFlight) return;

    // Limpiar aviso global o de validación previo al iniciar un nuevo intento (FR-012)
    clearValidationState();
    clearFeedbackNode(feedbackEl);

    if (!validateLeadEmail(emailInput.value)) {
      activeValidationField = 'email';
      emailInput.setAttribute('aria-invalid', 'true');
      linkAriaDescribedBy(emailInput, feedbackId, true);
      setState('error');
      renderFeedbackNode(feedbackEl, 'error', LEAD_MESSAGES.INVALID_EMAIL);
      emailInput.focus();
      return;
    }

    if (!consentCheckbox.checked) {
      activeValidationField = 'consent';
      consentCheckbox.setAttribute('aria-invalid', 'true');
      linkAriaDescribedBy(consentCheckbox, feedbackId, true);
      setState('error');
      renderFeedbackNode(feedbackEl, 'error', LEAD_MESSAGES.MISSING_CONSENT);
      consentCheckbox.focus();
      return;
    }

    const payload = buildLeadPayload({
      email: emailInput.value,
      consent: true,
      source,
      collectionSlug,
      website: honeypotInput?.value || '',
    });

    inFlight = true;
    setState('loading');
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    const btnText = submitBtn.querySelector<HTMLElement>('.btn-text');
    const btnSpinner = submitBtn.querySelector<HTMLElement>('.btn-spinner');
    if (btnText) btnText.style.display = 'none';
    if (btnSpinner) btnSpinner.style.display = 'inline';

    try {
      await submitLead(payload);
      setState('success');
      renderFeedbackNode(feedbackEl, 'success', LEAD_MESSAGES.SUCCESS);
      emailInput.value = '';
      consentCheckbox.checked = false;
      if (honeypotInput) honeypotInput.value = '';
      emailInput.setAttribute('aria-invalid', 'false');
      consentCheckbox.setAttribute('aria-invalid', 'false');
    } catch (err: unknown) {
      // Conservar correo y consentimiento; aislar fallo sin degradar navegación (FR-006, FR-012, FR-015)
      setState('error');
      renderFeedbackNode(feedbackEl, 'error', resolveLeadFeedback(err));
    } finally {
      inFlight = false;
      submitBtn.disabled = false;
      submitBtn.setAttribute('aria-busy', 'false');
      if (btnText) btnText.style.display = 'inline';
      if (btnSpinner) btnSpinner.style.display = 'none';
    }
  });
}
