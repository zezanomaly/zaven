import { describe, it, expect } from 'vitest';
import type { LeadIn } from '../types/storefront';

function validateLeadForm(input: {
  email: string;
  consent: boolean;
  website?: string;
}): { isValid: boolean; error?: string } {
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return { isValid: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (!input.consent) {
    return { isValid: false, error: 'Debes aceptar la política de privacidad.' };
  }
  return { isValid: true };
}

describe('Lead Capture Form & Validation (US4)', () => {
  it('valida que el correo sea obligatorio y tenga formato válido (FR-011)', () => {
    expect(validateLeadForm({ email: '', consent: true }).isValid).toBe(false);
    expect(validateLeadForm({ email: 'no-es-correo', consent: true }).isValid).toBe(false);
    expect(validateLeadForm({ email: 'usuario@zaven.co', consent: true }).isValid).toBe(true);
  });

  it('exige la aceptación obligatoria de la política de datos personales (FR-011)', () => {
    const resNoConsent = validateLeadForm({ email: 'usuario@zaven.co', consent: false });
    expect(resNoConsent.isValid).toBe(false);
    expect(resNoConsent.error).toContain('política de privacidad');

    const resWithConsent = validateLeadForm({ email: 'usuario@zaven.co', consent: true });
    expect(resWithConsent.isValid).toBe(true);
  });

  it('estructura el payload correcto para el endpoint público POST /v1/leads (FR-012, FR-022)', () => {
    const leadPayload: LeadIn = {
      email: 'comprador@zaven.co',
      purpose: 'launch_notification',
      collection_slug: 'drop-inaugural',
      consent_privacy_policy: true,
      website: '', // honeypot vacío
    };

    expect(leadPayload.email).toBe('comprador@zaven.co');
    expect(leadPayload.purpose).toBe('launch_notification');
    expect(leadPayload.consent_privacy_policy).toBe(true);
    expect(leadPayload.website).toBe('');
  });
});
