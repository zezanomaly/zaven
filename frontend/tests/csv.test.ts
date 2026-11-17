import { describe, it, expect } from 'vitest';
import { sanitizeCsvCell, generateLaunchListCsv } from '../src/lib/csv';
import type { LaunchListRow } from '../src/types/leads';

describe('Sanitización CSV y Anti-Inyección de Fórmulas (T036 / US7)', () => {
  it('neutraliza caracteres que disparan ejecución de fórmulas anteponiendo apóstrofe (§FR-013, CWE-1236)', () => {
    expect(sanitizeCsvCell('=cmd|calc!A0')).toBe("'=cmd|calc!A0");
    expect(sanitizeCsvCell('+1+2')).toBe("'+1+2");
    expect(sanitizeCsvCell('-5+10')).toBe("'-5+10");
    expect(sanitizeCsvCell('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
    expect(sanitizeCsvCell('\tmalicious')).toBe("'\tmalicious");
  });

  it('escapa comillas dobles y comas envolviendo en comillas', () => {
    expect(sanitizeCsvCell('Restrepo, Camila')).toBe('"Restrepo, Camila"');
    expect(sanitizeCsvCell('Dijo: "Hola"')).toBe('"Dijo: ""Hola"""');
    // Si además tiene fórmula y comillas, se protege contra fórmula y se escapa por RFC 4180
    expect(sanitizeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
  });

  it('preserva cadenas seguras sin alteraciones innecesarias', () => {
    expect(sanitizeCsvCell('camila@zaven.co')).toBe('camila@zaven.co');
    expect(sanitizeCsvCell('550e8400-e29b-41d4-a716-446655440001')).toBe('550e8400-e29b-41d4-a716-446655440001');
    expect(sanitizeCsvCell(null)).toBe('');
    expect(sanitizeCsvCell(undefined)).toBe('');
  });

  it('genera CSV con las 5 cabeceras ordenadas exactas exigidas', () => {
    const rows: LaunchListRow[] = [
      {
        public_id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'camila@example.com',
        full_name: 'Camila Restrepo',
        consent_given_at: '2026-10-20T14:32:00Z',
        consent_policy_version: 'v1.0'
      },
      {
        public_id: '550e8400-e29b-41d4-a716-446655440004',
        email: 'attacker@example.com',
        full_name: "=cmd|'/C calc'!A0",
        consent_given_at: '2026-10-23T11:20:00Z',
        consent_policy_version: 'v1.0'
      }
    ];

    const csv = generateLaunchListCsv(rows);
    const lines = csv.split(/\r?\n/);

    expect(lines[0]).toBe('public_id,email,full_name,consent_given_at,consent_policy_version');
    expect(lines[1]).toContain('550e8400-e29b-41d4-a716-446655440001,camila@example.com,Camila Restrepo');
    // Payload malicioso neutralizado
    expect(lines[2]).toContain("'=cmd|'/C calc'!A0");
  });
});
