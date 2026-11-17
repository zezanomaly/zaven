import { describe, it, expect } from 'vitest';
import {
  getColorStatusBadgeClass,
  getColorStatusLabel,
  normalizeHex,
  validateColorInput,
  filterColors,
  renderColorRow
} from './colors';
import type { Color } from '../types/catalog';

describe('Gestión de Colores - Helpers y Renderizado (/admin/colors) (US1)', () => {
  const sampleColors: Color[] = [
    { code: 'NEG', name: 'Asfalto Negro', hex_code: '#111110', is_active: true },
    { code: 'MAR', name: 'Marfil Natural', hex_code: '#F3EEE5', is_active: true },
    { code: 'GRI', name: 'Gris Concreto', hex_code: '#777770', is_active: false }
  ];

  describe('getColorStatusBadgeClass y getColorStatusLabel', () => {
    it('retorna badge-success y Activo para colores activos', () => {
      expect(getColorStatusBadgeClass(true)).toBe('badge-success');
      expect(getColorStatusLabel(true)).toBe('Activo');
    });

    it('retorna badge-neutral e Inactivo para colores inactivos', () => {
      expect(getColorStatusBadgeClass(false)).toBe('badge-neutral');
      expect(getColorStatusLabel(false)).toBe('Inactivo');
    });
  });

  describe('normalizeHex', () => {
    it('agrega # y convierte a mayúsculas', () => {
      expect(normalizeHex('f1ece4')).toBe('#F1ECE4');
      expect(normalizeHex('#f1ece4')).toBe('#F1ECE4');
      expect(normalizeHex('#9683A6')).toBe('#9683A6');
    });
  });

  describe('validateColorInput', () => {
    it('valida correctamente un color completo y válido', () => {
      const res = validateColorInput({ code: 'LAV', name: 'Lavanda Humo', hex_code: '#9683A6' });
      expect(res.valid).toBe(true);
      expect(Object.keys(res.errors)).toHaveLength(0);
    });

    it('falla si el código no cumple con la restricción alfanumérica de 2 a 4 caracteres', () => {
      const res = validateColorInput({ code: 'A', name: 'Azul', hex_code: '#112233' });
      expect(res.valid).toBe(false);
      expect(res.errors.code).toBeDefined();

      const res2 = validateColorInput({ code: 'TOOLONG', name: 'Azul', hex_code: '#112233' });
      expect(res2.valid).toBe(false);
      expect(res2.errors.code).toBeDefined();
    });

    it('falla si el hex no tiene formato hexadecimal válido', () => {
      const res = validateColorInput({ code: 'AZU', name: 'Azul', hex_code: '#ZZZZZZ' });
      expect(res.valid).toBe(false);
      expect(res.errors.hex_code).toBeDefined();
    });

    it('falla si el nombre está vacío', () => {
      const res = validateColorInput({ code: 'AZU', name: '   ', hex_code: '#112233' });
      expect(res.valid).toBe(false);
      expect(res.errors.name).toBeDefined();
    });
  });

  describe('filterColors', () => {
    it('filtra por término de búsqueda en código o nombre', () => {
      const res = filterColors(sampleColors, 'neg', 'all');
      expect(res).toHaveLength(1);
      expect(res[0].code).toBe('NEG');

      const resName = filterColors(sampleColors, 'marfil', 'all');
      expect(resName).toHaveLength(1);
      expect(resName[0].code).toBe('MAR');
    });

    it('filtra por estado activo / inactivo', () => {
      const active = filterColors(sampleColors, '', 'active');
      expect(active).toHaveLength(2);
      expect(active.every(c => c.is_active)).toBe(true);

      const inactive = filterColors(sampleColors, '', 'inactive');
      expect(inactive).toHaveLength(1);
      expect(inactive[0].code).toBe('GRI');
    });
  });

  describe('renderColorRow', () => {
    it('genera la fila HTML con swatch visual, datos y botones de acción', () => {
      const color = sampleColors[0];
      const html = renderColorRow(color);

      expect(html).toContain('NEG');
      expect(html).toContain('Asfalto Negro');
      expect(html).toContain('#111110');
      expect(html).toContain('badge-success');
      expect(html).toContain('Activo');
      expect(html).toContain('btn-toggle-color');
      expect(html).toContain('btn-edit-color');
      expect(html).toContain('btn-delete-color');
    });
  });
});
