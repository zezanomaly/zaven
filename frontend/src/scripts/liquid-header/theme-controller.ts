/**
 * Controlador Cromático de Temas y Verificador de Contraste WCAG 2.1 AA
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (FR-011, SC-006)
 */

import type { StorefrontTheme, FluidThemePalette } from '../../types/liquid-header';

/**
 * Convierte un código hexadecimal a componentes RGB [0-255]
 */
function hexToRgb(hex: string): [number, number, number] {
  const cleanHex = hex.replace('#', '');
  const bigint = parseInt(cleanHex, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return [r, g, b];
}

/**
 * Calcula la luminancia relativa conforme a las directrices WCAG 2.1
 */
export function calculateRelativeLuminance(hexColor: string): number {
  const [r255, g255, b255] = hexToRgb(hexColor);
  const transformChannel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  const r = transformChannel(r255);
  const g = transformChannel(g255);
  const b = transformChannel(b255);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calcula el ratio de contraste entre dos colores (L1 + 0.05) / (L2 + 0.05)
 */
export function calculateContrastRatio(color1Hex: string, color2Hex: string): number {
  const lum1 = calculateRelativeLuminance(color1Hex);
  const lum2 = calculateRelativeLuminance(color2Hex);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

export const THEME_PALETTES: Record<StorefrontTheme, FluidThemePalette> = {
  dark: {
    theme: 'dark',
    baseColorHex: '#DFFF00', // Radioactive Green ZAVEN
    emissionColorHex: '#F0EDE4', // Bone White
    minContrastRatio: 4.5,
  },
  light: {
    theme: 'light',
    baseColorHex: '#292929', // Graphite
    emissionColorHex: '#DFFF00', // Radioactive Green
    minContrastRatio: 4.5,
  },
};

export interface ThemeControllerOptions {
  onThemeChange?: (theme: StorefrontTheme) => void;
}

export class ThemeController {
  private currentTheme: StorefrontTheme = 'dark';
  private onThemeChange?: (theme: StorefrontTheme) => void;
  private observer: MutationObserver | null = null;

  constructor(options: ThemeControllerOptions = {}) {
    this.onThemeChange = options.onThemeChange;
    this.syncTheme();
    this.initObserver();
  }

  private initObserver(): void {
    if (typeof document === 'undefined') return;

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.attributeName === 'data-theme') {
          this.syncTheme();
        }
      }
    });

    this.observer.observe(document.documentElement, { attributes: true });
  }

  public syncTheme(): void {
    if (typeof document === 'undefined') return;

    const themeAttr = document.documentElement.getAttribute('data-theme');
    const newTheme: StorefrontTheme = themeAttr === 'light' ? 'light' : 'dark';

    if (newTheme !== this.currentTheme) {
      this.currentTheme = newTheme;
      this.onThemeChange?.(newTheme);
    }
  }

  public getCurrentTheme(): StorefrontTheme {
    return this.currentTheme;
  }

  public getPaletteForTheme(theme: StorefrontTheme): FluidThemePalette {
    return THEME_PALETTES[theme];
  }

  public destroy(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }
}
