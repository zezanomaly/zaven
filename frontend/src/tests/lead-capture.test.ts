// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  LEAD_MESSAGES,
  normalizeLeadEmail,
  validateLeadEmail,
  buildLeadPayload,
  resolveLeadFeedback,
  attachLeadCaptureForm,
} from '../lib/lead-capture';
import {
  PublicLeadApiError,
  mapLeadErrorCategory,
  publicApi,
} from '../lib/public-api';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('Feature 037 - US1: Construcción de Payload y Flujo Exitoso de Captación', () => {
  it('normaliza el correo eliminando espacios extremos y convirtiendo a minúsculas', () => {
    expect(normalizeLeadEmail('  Ana.Prueba@Example.COM  ')).toBe('ana.prueba@example.com');
  });

  it('valida correos válidos y rechaza vacíos, espacios internos o longitud > 254', () => {
    expect(validateLeadEmail('ana@example.com')).toBe(true);
    expect(validateLeadEmail('  ANA@EXAMPLE.COM  ')).toBe(true);
    expect(validateLeadEmail('')).toBe(false);
    expect(validateLeadEmail('no-es-correo')).toBe(false);
    expect(validateLeadEmail('con espacio@example.com')).toBe(false);
    expect(validateLeadEmail(`${'a'.repeat(245)}@example.com`)).toBe(false);
  });

  it('construye payload con consent: true y purpose brand_news sin collection_slug cuando no hay colección', () => {
    const payload = buildLeadPayload({
      email: '  Visitante@Zaven.CO  ',
      consent: true,
      source: 'home_final_cta',
    });

    expect(payload).toEqual({
      email: 'visitante@zaven.co',
      consent: true,
      purpose: 'brand_news',
      source: 'home_final_cta',
    });
    expect('consent_privacy_policy' in payload).toBe(false);
    expect('collection_slug' in payload).toBe(false);
  });

  it('construye payload con purpose launch_notification y collection_slug cuando se provee colección', () => {
    const payload = buildLeadPayload({
      email: 'drop@zaven.co',
      consent: true,
      source: 'upcoming_card',
      collectionSlug: 'drop-01',
    });

    expect(payload).toEqual({
      email: 'drop@zaven.co',
      consent: true,
      purpose: 'launch_notification',
      collection_slug: 'drop-01',
      source: 'upcoming_card',
    });
  });

  it('incluye website únicamente cuando el campo señuelo contiene datos', () => {
    const clean = buildLeadPayload({
      email: 'humano@zaven.co',
      consent: true,
      source: 'home_final_cta',
      website: '',
    });
    expect('website' in clean).toBe(false);

    const bot = buildLeadPayload({
      email: 'bot@zaven.co',
      consent: true,
      source: 'home_final_cta',
      website: 'https://spam.invalid',
    });
    expect(bot.website).toBe('https://spam.invalid');
  });

  it('expone el mensaje neutro invariante literal exacto de FR-004 congelado', () => {
    expect(Object.isFrozen(LEAD_MESSAGES)).toBe(true);
    expect(LEAD_MESSAGES.SUCCESS).toBe(
      '¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada o carpeta de spam para completar tu acceso prioritario.'
    );
  });
});

describe('Feature 037 - US2: Taxonomía Cerrada, Timeout 10s, 4 Estados y Accesibilidad WCAG 2.1 AA', () => {
  function mountLeadForm(collectionSlug = ''): HTMLFormElement {
    document.body.innerHTML = `
      <form class="lead-form" data-lead-form data-form-state="idle" data-source="home_final_cta" data-collection="${collectionSlug}" novalidate>
        <div class="honeypot-field" aria-hidden="true">
          <input type="text" name="website" tabindex="-1" autocomplete="off" />
        </div>
        <input type="email" id="lead-email" name="email" aria-invalid="false" required />
        <button type="submit" class="lead-submit-btn">
          <span class="btn-text">Unirme al Drop</span>
          <span class="btn-spinner" aria-hidden="true" style="display: none;">Enviando...</span>
        </button>
        <input type="checkbox" name="consent" aria-invalid="false" required />
        <div id="lead-feedback" class="form-feedback" data-feedback aria-live="polite" style="display: none;"></div>
      </form>
    `;
    return document.querySelector<HTMLFormElement>('[data-lead-form]')!;
  }

  it('mapea categorías cerradas y aplica fallback obligatorio a TEMPORARY_UNAVAILABLE ante desconocidos', () => {
    expect(mapLeadErrorCategory(429, { error: 'rate_limited', retry_after: 47 })).toBe('RATE_LIMITED');
    expect(mapLeadErrorCategory(429, { code: 'RATE_LIMITED' })).toBe('RATE_LIMITED');
    expect(mapLeadErrorCategory(422, { error: { code: 'VALIDATION_ERROR' } })).toBe('VALIDATION_ERROR');
    expect(mapLeadErrorCategory(404, { error: { code: 'collection_not_available' } })).toBe('VALIDATION_ERROR');
    expect(mapLeadErrorCategory(503, { error: { code: 'TEMPORARY_UNAVAILABLE' } })).toBe('TEMPORARY_UNAVAILABLE');
    expect(mapLeadErrorCategory(500, { error: { code: 'UNKNOWN_FUTURE_CODE' } })).toBe('TEMPORARY_UNAVAILABLE');
    expect(mapLeadErrorCategory(0, null)).toBe('TEMPORARY_UNAVAILABLE');
  });

  it('resuelve mensajes literales exactos sin interpolar Retry-After y oculta atributos no editables de servidor', () => {
    const rateLimitedMsg = resolveLeadFeedback(
      new PublicLeadApiError({ category: 'RATE_LIMITED', status: 429, retryAfterSeconds: 47 })
    );
    expect(rateLimitedMsg).toBe('Demasiados intentos seguidos. Intenta nuevamente en unos segundos.');
    expect(rateLimitedMsg).not.toContain('47');

    const serverValidationMsg = resolveLeadFeedback(
      new PublicLeadApiError({ category: 'VALIDATION_ERROR', status: 422 })
    );
    expect(serverValidationMsg).toBe(
      'No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos.'
    );

    const unavailableMsg = resolveLeadFeedback(new Error('unexpected failure'));
    expect(unavailableMsg).toBe(
      'No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos.'
    );
  });

  it('aplica timeout determinista de 10 segundos con AbortController en publicApi.registerLead', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    });

    const promise = publicApi.registerLead({
      email: 'lento@zaven.co',
      consent: true,
      purpose: 'brand_news',
      source: 'home_final_cta',
    });

    const caught = promise.catch((err) => err);
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await caught;
    expect(error).toBeInstanceOf(PublicLeadApiError);
    expect((error as PublicLeadApiError).category).toBe('TEMPORARY_UNAVAILABLE');
  });

  it('maneja fallo de red y respuesta malformada (no JSON) como TEMPORARY_UNAVAILABLE', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(
      publicApi.registerLead({
        email: 'offline@zaven.co',
        consent: true,
        purpose: 'brand_news',
        source: 'home_final_cta',
      })
    ).rejects.toMatchObject({ name: 'PublicLeadApiError', category: 'TEMPORARY_UNAVAILABLE' });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html>502 Bad Gateway</html>', { status: 202 })
    );
    await expect(
      publicApi.registerLead({
        email: 'corrupto@zaven.co',
        consent: true,
        purpose: 'brand_news',
        source: 'home_final_cta',
      })
    ).rejects.toMatchObject({ name: 'PublicLeadApiError', category: 'TEMPORARY_UNAVAILABLE' });
  });

  it('valida correo y consentimiento con mensajes literales, traslada foco y limpia aviso al editar', async () => {
    const form = mountLeadForm();
    const registerSpy = vi.fn();
    attachLeadCaptureForm(form, registerSpy);

    const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]')!;
    const consentInput = form.querySelector<HTMLInputElement>('input[name="consent"]')!;
    const feedbackEl = form.querySelector<HTMLDivElement>('[data-feedback]')!;

    // Correo inválido -> foco en email, role="alert", aria-live="assertive"
    emailInput.value = 'correo-invalido';
    consentInput.checked = true;
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    expect(registerSpy).not.toHaveBeenCalled();
    expect(form.dataset.formState).toBe('error');
    expect(feedbackEl.textContent).toContain('Ingresa un correo electrónico válido.');
    expect(feedbackEl.getAttribute('role')).toBe('alert');
    expect(feedbackEl.getAttribute('aria-live')).toBe('assertive');
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(emailInput);

    // Al editar el correo se limpia inmediatamente el aviso
    emailInput.value = 'valido@zaven.co';
    emailInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(feedbackEl.style.display).toBe('none');
    expect(emailInput.getAttribute('aria-invalid')).toBe('false');
    expect(form.dataset.formState).toBe('idle');

    // Consentimiento omitido -> foco en checkbox
    consentInput.checked = false;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(feedbackEl.textContent).toContain('Debes aceptar la política de privacidad para suscribirte.');
    expect(consentInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(consentInput);

    // Al marcar consentimiento se limpia el aviso
    consentInput.checked = true;
    consentInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(feedbackEl.style.display).toBe('none');
    expect(consentInput.getAttribute('aria-invalid')).toBe('false');
  });

  it('previene doble clic, transita idle -> loading -> success, limpia campos y anuncia con role=status', async () => {
    const form = mountLeadForm();
    let resolveReq!: (val: { status: 'received'; message: string }) => void;
    const registerSpy = vi.fn(
      () =>
        new Promise<{ status: 'received'; message: string }>((resolve) => {
          resolveReq = resolve;
        })
    );
    attachLeadCaptureForm(form, registerSpy);

    const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]')!;
    const consentInput = form.querySelector<HTMLInputElement>('input[name="consent"]')!;
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const feedbackEl = form.querySelector<HTMLDivElement>('[data-feedback]')!;

    emailInput.value = '  Usuario@Zaven.CO  ';
    consentInput.checked = true;

    // Doble submit inmediato
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    expect(registerSpy).toHaveBeenCalledTimes(1);
    expect(form.dataset.formState).toBe('loading');
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute('aria-busy')).toBe('true');

    resolveReq({ status: 'received', message: LEAD_MESSAGES.SUCCESS });
    await vi.waitFor(() => expect(form.dataset.formState).toBe('success'));

    expect(submitBtn.disabled).toBe(false);
    expect(submitBtn.getAttribute('aria-busy')).toBe('false');
    expect(emailInput.value).toBe('');
    expect(consentInput.checked).toBe(false);
    expect(feedbackEl.getAttribute('role')).toBe('status');
    expect(feedbackEl.getAttribute('aria-live')).toBe('polite');
    expect(feedbackEl.textContent).toContain(LEAD_MESSAGES.SUCCESS);
  });

  it('conserva correo y consentimiento ante error de servicio y reactiva controles para reintento', async () => {
    const form = mountLeadForm();
    const registerSpy = vi.fn().mockRejectedValueOnce(
      new PublicLeadApiError({ category: 'RATE_LIMITED', status: 429, retryAfterSeconds: 30 })
    );
    attachLeadCaptureForm(form, registerSpy);

    const emailInput = form.querySelector<HTMLInputElement>('input[name="email"]')!;
    const consentInput = form.querySelector<HTMLInputElement>('input[name="consent"]')!;
    const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const feedbackEl = form.querySelector<HTMLDivElement>('[data-feedback]')!;

    emailInput.value = 'conservado@zaven.co';
    consentInput.checked = true;

    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(form.dataset.formState).toBe('error'));

    expect(emailInput.value).toBe('conservado@zaven.co');
    expect(consentInput.checked).toBe(true);
    expect(submitBtn.disabled).toBe(false);
    expect(feedbackEl.getAttribute('role')).toBe('alert');
    expect(feedbackEl.getAttribute('aria-live')).toBe('assertive');
    expect(feedbackEl.textContent).toContain(
      'Demasiados intentos seguidos. Intenta nuevamente en unos segundos.'
    );
    expect(feedbackEl.textContent).not.toContain('30');
  });

  it('T038: PublicLeadApiError expone mensajes literales seguros en español por defecto sin códigos internos crudos', () => {
    const rateErr = new PublicLeadApiError({ status: 429, category: 'RATE_LIMITED', retryAfterSeconds: 45 });
    expect(rateErr.message).toBe(LEAD_MESSAGES.RATE_LIMITED);
    expect(rateErr.message).not.toContain('RATE_LIMITED');
    expect(rateErr.message).not.toContain('45');

    const valErr = new PublicLeadApiError({ status: 422, category: 'VALIDATION_ERROR' });
    expect(valErr.message).toBe(LEAD_MESSAGES.TEMPORARY_UNAVAILABLE);
    expect(valErr.message).not.toContain('VALIDATION_ERROR');

    const unavailErr = new PublicLeadApiError({ status: 503, category: 'TEMPORARY_UNAVAILABLE' });
    expect(unavailErr.message).toBe(LEAD_MESSAGES.TEMPORARY_UNAVAILABLE);
    expect(unavailErr.message).not.toContain('TEMPORARY_UNAVAILABLE');
  });

  it('T039: LeadCaptureForm.astro usa color --color-text-primary en alertas para garantizar contraste WCAG 2.1 AA >= 4.5:1 en claro y oscuro', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const astroSrc = fs.readFileSync(
      path.resolve(__dirname, '../components/public/LeadCaptureForm.astro'),
      'utf-8'
    );
    expect(astroSrc).toMatch(/\.form-feedback\.success\s*\{[^}]*color:\s*var\(--color-text-primary\)/);
    expect(astroSrc).toMatch(/\.form-feedback\.error\s*\{[^}]*color:\s*var\(--color-text-primary\)/);
    expect(astroSrc).toMatch(/\.form-feedback\.success\s+\.feedback-icon\s*\{[^}]*color:\s*var\(--color-success\)/);
    expect(astroSrc).toMatch(/\.form-feedback\.error\s+\.feedback-icon\s*\{[^}]*color:\s*var\(--color-error\)/);
  });
});

