/**
 * Gestor de Estratos y Soberanía de Eventos de Puntero
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (FR-009, FR-014, SC-006)
 */

export interface LayerControllerOptions {
  capsuleElement: HTMLElement;
  interactiveLayer: HTMLElement;
  onFreeSurfaceClick?: (x: number, y: number) => void;
  onPointerMove?: (x: number, y: number, vx: number, vy: number) => void;
  onPointerLeave?: () => void;
  onPointerHoldStart?: (x: number, y: number) => void;
  onPointerHoldEnd?: () => void;
}

export class LayerController {
  private capsuleEl: HTMLElement;
  private interactiveEl: HTMLElement;
  private options: LayerControllerOptions;
  private lastX = 0;
  private lastY = 0;
  private lastTime = 0;
  private holdTimer: number | null = null;
  private isPointerDown = false;
  private cleanupFns: Array<() => void> = [];

  constructor(options: LayerControllerOptions) {
    this.options = options;
    this.capsuleEl = options.capsuleElement;
    this.interactiveEl = options.interactiveLayer;
    this.init();
  }

  private init() {
    // Interceptar clics sobre el cuerpo de la cápsula para impedir fugas hacia capas subyacentes
    const handleCapsuleClick = (e: MouseEvent) => {
      // Si el objetivo es un enlace o botón del Estrato 3, permitir ejecución nativa prioritaria (0ms delay)
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, input, select, textarea, [role="button"]')) {
        return;
      }

      // El clic fue en la superficie libre del cristal -> dispara impulso radial
      e.stopPropagation();
      const rect = this.capsuleEl.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      this.options.onFreeSurfaceClick?.(clickX, clickY);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = this.capsuleEl.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;
      const now = performance.now();
      const dt = Math.max(1, now - this.lastTime);

      const vx = ((currentX - this.lastX) / dt) * 1000;
      const vy = ((currentY - this.lastY) / dt) * 1000;

      this.lastX = currentX;
      this.lastY = currentY;
      this.lastTime = now;

      this.options.onPointerMove?.(currentX, currentY, vx, vy);
    };

    const handlePointerLeave = () => {
      this.clearHoldTimer();
      this.options.onPointerLeave?.();
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, input, select, textarea, [role="button"]')) {
        return;
      }

      this.isPointerDown = true;
      const rect = this.capsuleEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Disparar hold tras 250ms sostenidos
      this.holdTimer = window.setTimeout(() => {
        if (this.isPointerDown) {
          this.options.onPointerHoldStart?.(x, y);
        }
      }, 250);
    };

    const handlePointerUp = () => {
      this.clearHoldTimer();
      if (this.isPointerDown) {
        this.isPointerDown = false;
        this.options.onPointerHoldEnd?.();
      }
    };

    this.capsuleEl.addEventListener('click', handleCapsuleClick);
    this.capsuleEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    this.capsuleEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    this.capsuleEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    this.cleanupFns.push(() => {
      this.capsuleEl.removeEventListener('click', handleCapsuleClick);
      this.capsuleEl.removeEventListener('pointermove', handlePointerMove);
      this.capsuleEl.removeEventListener('pointerleave', handlePointerLeave);
      this.capsuleEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      this.clearHoldTimer();
    });
  }

  private clearHoldTimer() {
    if (this.holdTimer !== null) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
  }

  public destroy() {
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
  }
}
