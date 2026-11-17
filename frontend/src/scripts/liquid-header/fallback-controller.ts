/**
 * Controlador de Fallback Estático Inmediato (< 50ms)
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (FR-012, SC-007)
 */

export interface FallbackControllerOptions {
  container: HTMLElement;
  canvas?: HTMLCanvasElement;
  onFallback?: (reason: string, durationMs: number) => void;
}

export class FallbackController {
  private container: HTMLElement;
  private canvas?: HTMLCanvasElement;
  private onFallback?: (reason: string, durationMs: number) => void;
  private fallbackActive = false;
  private boundContextLostListener: ((e: Event) => void) | null = null;

  constructor(options: FallbackControllerOptions) {
    this.container = options.container;
    this.canvas = options.canvas;
    this.onFallback = options.onFallback;

    if (this.canvas) {
      this.boundContextLostListener = (e: Event) => {
        e.preventDefault(); // Evitar error de contexto no capturado en consola
        this.triggerFallback('Contexto WebGL2 perdido por el hardware');
      };
      this.canvas.addEventListener('webglcontextlost', this.boundContextLostListener);
    }
  }

  public triggerFallback(reason: string): void {
    if (this.fallbackActive) return;

    const startTime = performance.now();
    this.fallbackActive = true;

    // Conmutación inmediata a cápsula estática de respaldo (85% opacidad, 30px blur)
    this.container.classList.remove('mode-fluid-active');
    this.container.classList.add('mode-fallback');

    if (this.canvas && this.canvas.parentElement) {
      this.canvas.style.display = 'none';
    }

    const durationMs = performance.now() - startTime;
    this.onFallback?.(reason, durationMs);
  }

  public isFallbackActive(): boolean {
    return this.fallbackActive;
  }

  public destroy(): void {
    if (this.canvas && this.boundContextLostListener) {
      this.canvas.removeEventListener('webglcontextlost', this.boundContextLostListener);
      this.boundContextLostListener = null;
    }
  }
}
