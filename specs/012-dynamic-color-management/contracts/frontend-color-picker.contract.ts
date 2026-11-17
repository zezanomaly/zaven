/**
 * Contrato de Interfaz Frontend para la Gestión de Colores y Color Picker
 * Feature: 012-dynamic-color-management
 */

import type { Color, ColorCreateInput, ColorPatchInput } from '../../../../frontend/src/types/catalog';

/**
 * 1. Contrato del Cliente API (`frontend/src/lib/api.ts`)
 */
export interface IAdminColorApiClient {
  /**
   * Obtiene la lista de colores registrados en el catálogo.
   * @param options Filtro opcional por vigencia (is_active: true | false).
   */
  getColors(options?: { is_active?: boolean }): Promise<Color[]>;

  /**
   * Registra un nuevo color en el catálogo administrativo.
   */
  createColor(input: ColorCreateInput): Promise<Color>;

  /**
   * Actualiza parcialmente el nombre, código HEX o estado de vigencia de un color.
   */
  updateColor(code: string, updates: ColorPatchInput): Promise<Color>;

  /**
   * Elimina físicamente un color sin dependencias.
   * Lanza ApiError con code "color_has_dependencies" (HTTP 409) si existen variantes asociadas.
   */
  deleteColor(code: string): Promise<void>;
}

/**
 * 2. Contrato de Emulación Offline en Modo Demostración (`frontend/src/lib/demo-storage.ts`)
 */
export interface IDemoColorStorage {
  getColors(options?: { is_active?: boolean }): Color[];
  createColor(input: ColorCreateInput): Color;
  updateColor(code: string, updates: ColorPatchInput): Color;
  deleteColor(code: string): void;
  resetColors(): void;
}

/**
 * 3. Propiedades del Componente Visual ColorPicker (`ColorPicker.astro`)
 */
export interface ColorPickerProps {
  /** ID del elemento de formulario contenedor para accesibilidad */
  id?: string;
  /** Nombre del campo en el formulario */
  name?: string;
  /** Código de color inicialmente seleccionado */
  selectedCode?: string | null;
  /** Si el campo es obligatorio */
  required?: boolean;
  /** Permite deshabilitar la interacción */
  disabled?: boolean;
  /** Habilita el modal de creación rápida in situ (+ Nuevo Color) */
  allowQuickCreate?: boolean;
}

/**
 * 4. Eventos e Interacciones del ColorPicker en el Cliente
 */
export interface ColorChangeEventDetail {
  colorCode: string;
  colorName: string;
  hexCode: string;
  color: Color;
}

export type ColorChangeEvent = CustomEvent<ColorChangeEventDetail>;

/**
 * 5. Requisitos de Estilo y Accesibilidad (WCAG 2.1 AA)
 */
export const COLOR_PICKER_A11Y_CONTRACT = {
  /** Área táctil mínima obligatoria por swatch */
  minTouchTarget: '44px',
  /** Clase CSS de realce accesible por teclado */
  focusVisibleClass: 'focus-visible',
  /** Borde delimitador para swatches que coincidan con fondo */
  swatchBorder: '1px solid var(--color-border-subtle)',
  /** Hover interactivo */
  hoverOutline: '2px solid var(--color-action)',
  /** Opacidad de swatch deshabilitado */
  disabledOpacity: 0.4
} as const;
