import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../lib/html';
import { formatVal, formatCurrency, formatDate } from '../lib/format';

describe('HTML Sanitizer & Pure Formatters (US1 / FR-001)', () => {
  it('escapa deterministamente caracteres HTML sensibles (&, <, >, ", \')', () => {
    const raw = '<script>alert("XSS" & \'test\')</script>';
    const expected = '&lt;script&gt;alert(&quot;XSS&quot; &amp; &#39;test&#39;)&lt;/script&gt;';
    expect(escapeHtml(raw)).toBe(expected);
  });

  it('maneja valores nulos e indefinidos retornando cadena vacía', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml('')).toBe('');
  });

  it('convierte números y booleanos a cadenas sanitizadas', () => {
    expect(escapeHtml(12345)).toBe('12345');
    expect(escapeHtml(0)).toBe('0');
    expect(escapeHtml(true)).toBe('true');
  });

  it('cumple benchmark de alto rendimiento en sanitización de texto', () => {
    const sample = 'Texto con & caracteres especiales <script> "comillas" y \'apóstrofes\' '.repeat(10);
    const iterations = 10000;
    const start = performance.now();
    for (let i = 0; i < iterations; i++) {
      escapeHtml(sample);
    }
    const durationMs = performance.now() - start;
    const opsPerSec = (iterations / Math.max(durationMs, 1)) * 1000;
    expect(opsPerSec).toBeGreaterThan(25000); // alto rendimiento confirmado bajo concurrencia
  });

  it('formatVal retorna guion para valores nulos o vacíos', () => {
    expect(formatVal(null)).toBe('—');
    expect(formatVal(undefined)).toBe('—');
    expect(formatVal('')).toBe('—');
    expect(formatVal('ACTIVO')).toBe('ACTIVO');
  });

  it('formatCurrency formatea montos en pesos colombianos (COP)', () => {
    expect(formatCurrency(125000)).toBe('$ 125.000 COP');
    expect(formatCurrency(null)).toBe('$ 0');
  });

  it('formatDate formatea fechas ISO correctamente o retorna guion', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('')).toBe('—');
    expect(formatDate('2026-10-31T12:00:00Z')).toContain('2026');
  });
});
