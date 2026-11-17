/**
 * Gestor de ciclo de vida de aceleración de capas GPU (will-change).
 * Promoción dinámica con remoción obligatoria al finalizar transiciones (transitionend)
 * para prevenir saturación de VRAM y fugas de memoria de composición.
 * Feature: 026-immersive-scroll-header
 */

export class LayerManager {
  /**
   * Promueve un elemento a capa compuesta en GPU antes del inicio de una animación.
   */
  public static promote(el: HTMLElement, properties = 'transform, opacity'): void {
    if (!el) return;
    el.style.willChange = properties;
    el.classList.add('is-animating');
  }

  /**
   * Remueve la promoción de capa GPU devolviendo la propiedad a 'auto'.
   */
  public static demote(el: HTMLElement): void {
    if (!el) return;
    el.style.willChange = 'auto';
    el.classList.remove('is-animating');
  }

  /**
   * Promueve temporalmente un elemento y programa su remoción determinista al
   * dispararse el evento 'transitionend', con un temporizador de seguridad de respaldo.
   */
  public static promoteTemporarily(el: HTMLElement, fallbackTimeoutMs = 1200): void {
    if (!el) return;
    LayerManager.promote(el);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      LayerManager.demote(el);
      el.removeEventListener('transitionend', onTransitionEnd);
    };

    const onTransitionEnd = (e: TransitionEvent) => {
      // Garantizar que el evento corresponde al elemento auditado
      if (e.target === el) {
        cleanup();
      }
    };

    el.addEventListener('transitionend', onTransitionEnd, { passive: true });

    // Temporizador de seguridad para garantizar liberación incluso ante cancelaciones
    setTimeout(cleanup, fallbackTimeoutMs);
  }
}
