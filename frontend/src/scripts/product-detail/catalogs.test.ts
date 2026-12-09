import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  populateReferenceSelect,
  renderCatalogStatus,
} from './catalogs';
import type { ReferenceItem } from '../../types/catalog';

describe('Gestión Dinámica de Catálogos (US3 / T025)', () => {
  const sampleItems: ReferenceItem[] = [
    { id: 1, code: 'regular', name: 'Regular', is_active: true },
    { id: 2, code: 'oversize', name: 'Oversize', is_active: true },
    { id: 3, code: 'vintage_fit', name: 'Vintage Fit', is_active: false },
  ];

  let selectMock: any;
  let feedbackMock: any;
  let classes: Set<string>;

  beforeEach(() => {
    selectMock = {
      innerHTML: '',
      disabled: false,
    };
    classes = new Set<string>(['hidden']);
    feedbackMock = {
      className: 'hidden',
      innerHTML: '',
      textContent: '',
      setAttribute: vi.fn(),
      removeAttribute: vi.fn(),
      classList: {
        add: vi.fn((c: string) => classes.add(c)),
        remove: vi.fn((c: string) => classes.delete(c)),
        contains: vi.fn((c: string) => classes.has(c)),
      },
      querySelector: vi.fn(() => null),
    };
  });

  describe('populateReferenceSelect', () => {
    it('puebla las opciones activas con ID como value y name como texto', () => {
      populateReferenceSelect(selectMock, sampleItems, 2, '-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toContain('value=""');
      expect(selectMock.innerHTML).toContain('-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toContain('value="1"');
      expect(selectMock.innerHTML).toContain('Regular');
      expect(selectMock.innerHTML).toContain('value="2" selected');
      expect(selectMock.innerHTML).toContain('Oversize');
    });

    it('marca una opción inactiva como deshabilitada si no está seleccionada por la pieza', () => {
      populateReferenceSelect(selectMock, sampleItems, 1, '-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toContain('value="3" disabled');
      expect(selectMock.innerHTML).toContain('Vintage Fit [Inactivo]');
    });

    it('conserva y selecciona la opción inactiva si coincide con la relación histórica de la pieza', () => {
      populateReferenceSelect(selectMock, sampleItems, 3, '-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toContain('value="3" selected');
      expect(selectMock.innerHTML).not.toContain('value="3" disabled');
      expect(selectMock.innerHTML).toContain('Vintage Fit [Inactivo]');
    });

    it('soporta selección por código canónico alfanumérico además de ID numérico', () => {
      populateReferenceSelect(selectMock, sampleItems, 'oversize', '-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toContain('value="2" selected');
    });

    it('maneja catálogo vacío mostrando opción informativa sin romper el select', () => {
      populateReferenceSelect(selectMock, [], null, '-- Seleccionar Silueta --');
      expect(selectMock.innerHTML).toBe('<option value="">-- Seleccionar Silueta --</option>');
    });
  });

  describe('renderCatalogStatus (Estados de Interfaz ZAVEN)', () => {
    it('maneja estado loading deshabilitando el select y mostrando indicador', () => {
      renderCatalogStatus(selectMock, feedbackMock, 'loading');
      expect(selectMock.disabled).toBe(true);
      expect(feedbackMock.classList.remove).toHaveBeenCalledWith('hidden');
      expect(feedbackMock.innerHTML).toContain('Cargando');
    });

    it('maneja estado success habilitando el select y ocultando indicador', () => {
      renderCatalogStatus(selectMock, feedbackMock, 'success');
      expect(selectMock.disabled).toBe(false);
      expect(feedbackMock.className).toContain('hidden');
    });

    it('maneja estado empty deshabilitando el select para evitar sobrescritura destructiva e indicando ausencia de opciones (038 / T027 / FR-016)', () => {
      renderCatalogStatus(selectMock, feedbackMock, 'empty');
      expect(selectMock.disabled).toBe(true);
      expect(feedbackMock.classList.remove).toHaveBeenCalledWith('hidden');
      expect(feedbackMock.textContent).toContain('No hay opciones');
      expect(feedbackMock.setAttribute).toHaveBeenCalledWith('role', 'status');
      expect(feedbackMock.setAttribute).toHaveBeenCalledWith('aria-live', 'polite');
    });

    it('maneja estado error mostrando banner con role=alert, mensaje y botón de reintento funcional (038 / T027 / FR-014)', () => {
      const clickListener = vi.fn();
      const mockButton = {
        addEventListener: vi.fn((evt: string, cb: any) => {
          if (evt === 'click') clickListener.mockImplementation(cb);
        }),
      };
      feedbackMock.querySelector.mockReturnValue(mockButton);

      const onRetry = vi.fn();
      renderCatalogStatus(selectMock, feedbackMock, 'error', 'Error al consultar catálogo', onRetry);
      expect(selectMock.disabled).toBe(true);
      expect(feedbackMock.classList.remove).toHaveBeenCalledWith('hidden');
      expect(feedbackMock.innerHTML).toContain('Error al consultar catálogo');
      expect(feedbackMock.setAttribute).toHaveBeenCalledWith('role', 'alert');

      // Disparar click en botón reintentar
      const fakeEvent = { preventDefault: vi.fn() };
      clickListener(fakeEvent);
      expect(onRetry).toHaveBeenCalledTimes(1);
    });
  });
});
