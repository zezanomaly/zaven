import { describe, it, expect } from 'vitest';
import { maskEmail, maskName, maskToken, maskSensitiveRecord } from '../src/lib/masking';

describe('Enmascaramiento Semántico en Bitácora de Auditoría (T039 / US8)', () => {
  it('enmascara correos electrónicos preservando el dominio y primera letra (§FR-015)', () => {
    expect(maskEmail('camila.restrepo@example.com')).toBe('c***@example.com');
    expect(maskEmail('operador@zaven.co')).toBe('o***@zaven.co');
    expect(maskEmail('a@zaven.co')).toBe('a***@zaven.co');
  });

  it('enmascara nombres de personas mostrando primer nombre e inicial del segundo con asteriscos', () => {
    expect(maskName('Camila Restrepo')).toBe('Camila R.***');
    expect(maskName('Mateo Londoño Gómez')).toBe('Mateo L.***');
    expect(maskName('Valeria')).toBe('V***');
  });

  it('enmascara tokens a un máximo de 6 caracteres visibles seguidos de elipsis', () => {
    expect(maskToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9')).toBe('eyJhbG...');
    expect(maskToken('12345')).toBe('***');
  });

  it('enmascara recursivamente campos confidenciales en objetos JSON de cambios', () => {
    const rawChange = {
      user_id: 10,
      email: 'juan.perez@dominio.com',
      full_name: 'Juan Perez',
      access_token: 'secret_jwt_bearer_token_xyz',
      action: 'UPDATE'
    };

    const masked = maskSensitiveRecord(rawChange);

    expect(masked).toBeDefined();
    expect(masked?.email).toBe('j***@dominio.com');
    expect(masked?.full_name).toBe('Juan P.***');
    expect(masked?.access_token).toBe('secret...');
    expect(masked?.action).toBe('UPDATE');
    expect(masked?.user_id).toBe(10);
  });
});
