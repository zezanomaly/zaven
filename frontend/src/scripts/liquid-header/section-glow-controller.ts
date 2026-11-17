/**
 * Controlador de Color por Sección (data-glow) y Adaptabilidad de Contraste
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md
 */

import { calculateRelativeLuminance } from './theme-controller';

export interface SectionGlowState {
  glowColorHex: string;
  darkenFactor: number; // 0.0 (fondo oscuro) a 0.75 (fondo muy claro para contraste >= 4.5:1)
  sectionId?: string;
  isLightSection?: boolean;
}

export interface SectionGlowControllerOptions {
  onGlowChange?: (state: SectionGlowState) => void;
}

export class SectionGlowController {
  private onGlowChange?: (state: SectionGlowState) => void;
  private currentGlowHex = '';
  private currentDarkenFactor = -1;
  private currentIsLightSection: boolean | null = null;
  private scrollListener: (() => void) | null = null;

  constructor(options: SectionGlowControllerOptions = {}) {
    this.onGlowChange = options.onGlowChange;
    this.init();
  }

  private init(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    this.scrollListener = () => {
      this.sampleActiveSection();
    };

    window.addEventListener('scroll', this.scrollListener, { passive: true });
    this.sampleActiveSection();
  }

  public forceSample(): void {
    this.sampleActiveSection(true);
  }

  public sampleActiveSection(force = false): void {
    if (typeof document === 'undefined') return;

    let hit: HTMLElement | null = null;
    const sampleY = 48; // Nivel de la cápsula fija en el viewport (16px margen + 32px mitad cápsula)
    const sampleYBottom = 72; // Borde inferior útil de la cápsula como respaldo cuando ninguna sección cubre sampleY

    // 1. Detección geométrica por viewport con getBoundingClientRect (fiel al prototipo de referencia)
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>('[data-glow], [data-bar], section, footer, main > *')
    );
    let bottomFallbackHit: HTMLElement | null = null;

    for (const el of candidates) {
      if (typeof el.getBoundingClientRect === 'function') {
        const r = el.getBoundingClientRect();
        if (!hit && r.top <= sampleY && r.bottom > sampleY) {
          hit = el;
        }
        if (r.top <= sampleYBottom && r.bottom > sampleYBottom && !bottomFallbackHit) {
          bottomFallbackHit = el;
        }
      }
    }

    if (!hit && bottomFallbackHit) {
      hit = bottomFallbackHit;
    }

    // 2. Fallback a elementFromPoint si getBoundingClientRect no detectó (p. ej. en JSDOM sin layout o mocks)
    if (!hit && typeof document.elementFromPoint === 'function') {
      const sampleX = window.innerWidth / 2;
      const hitEl = document.elementFromPoint(sampleX, sampleY);
      hit = (hitEl?.closest('[data-glow], [data-bar], section, main, header, footer') as HTMLElement) || null;
    }

    if (!hit) return;

    const dataGlow = hit.getAttribute('data-glow');
    const glowHex = dataGlow || '#DFFF00';

    // Determinar con precisión si la sección es clara u oscura
    const dataBar = hit.getAttribute('data-bar');
    let isLightSection = false;
    let bgLuminance = 0.05;

    if (dataBar === 'light' || hit.classList.contains('light') || hit.getAttribute('data-theme') === 'light') {
      isLightSection = true;
      bgLuminance = 0.75;
    } else if (dataBar === 'dark' || hit.classList.contains('dark') || hit.getAttribute('data-theme') === 'dark') {
      isLightSection = false;
      bgLuminance = 0.05;
    } else {
      // Sin atributo data-bar explícito: inspeccionar color de fondo computado real omitiendo transiciones CSS
      let sampledChannels: { r: number; g: number; b: number } | null = null;
      let currEl: HTMLElement | null = hit;

      const parseOpaqueBg = (bg: string): { r: number; g: number; b: number } | null => {
        if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') return null;
        if (bg.startsWith('color(srgb')) {
          const parts = bg.match(/[\d.]+/g);
          if (parts && parts.length >= 3) {
            const alpha = parts.length >= 4 ? parseFloat(parts[3]) : 1;
            if (alpha < 0.15) return null;
            return { r: parseFloat(parts[0]), g: parseFloat(parts[1]), b: parseFloat(parts[2]) };
          }
          return null;
        }
        const parts = bg.match(/[\d.]+/g);
        if (parts && parts.length >= 3) {
          const alpha = parts.length >= 4 ? parseFloat(parts[3]) : 1;
          if (alpha < 0.15) return null;
          return {
            r: parseFloat(parts[0]) / 255,
            g: parseFloat(parts[1]) / 255,
            b: parseFloat(parts[2]) / 255,
          };
        }
        return null;
      };

      if (typeof window.getComputedStyle === 'function') {
        while (currEl && currEl !== document.documentElement) {
          try {
            const prevTransition = currEl.style.transition;
            currEl.style.transition = 'none';
            void currEl.offsetHeight;
            const bg = window.getComputedStyle(currEl).backgroundColor;
            currEl.style.transition = prevTransition;
            const parsed = parseOpaqueBg(bg);
            if (parsed) {
              sampledChannels = parsed;
              break;
            }
          } catch {
            break;
          }
          currEl = currEl.parentElement;
        }
      }

      if (sampledChannels) {
        bgLuminance =
          0.2126 * sampledChannels.r + 0.7152 * sampledChannels.g + 0.0722 * sampledChannels.b;
        isLightSection = bgLuminance > 0.45;
      } else {
        // Fallback a tema del documento sólo si no hay fondo explícito detectable
        const isDocLight = document.documentElement.getAttribute('data-theme') === 'light';
        isLightSection = isDocLight;
        bgLuminance = isDocLight ? 0.75 : 0.05;
      }
    }

    const darkenFactor = isLightSection ? Math.max(0.35, Math.min(0.75, (bgLuminance - 0.3) * 1.5)) : 0.0;

    if (
      force ||
      glowHex !== this.currentGlowHex ||
      Math.abs(darkenFactor - this.currentDarkenFactor) > 0.05 ||
      isLightSection !== this.currentIsLightSection
    ) {
      this.currentGlowHex = glowHex;
      this.currentDarkenFactor = darkenFactor;
      this.currentIsLightSection = isLightSection;
      this.onGlowChange?.({
        glowColorHex: glowHex,
        darkenFactor,
        sectionId: hit.id,
        isLightSection,
      });
    }
  }

  public getState(): SectionGlowState {
    return {
      glowColorHex: this.currentGlowHex,
      darkenFactor: this.currentDarkenFactor >= 0 ? this.currentDarkenFactor : 0.0,
      isLightSection: this.currentIsLightSection ?? false,
    };
  }

  public destroy(): void {
    if (this.scrollListener && typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.scrollListener);
      this.scrollListener = null;
    }
  }
}
