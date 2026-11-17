/**
 * ZAVEN - Feature 027: Despachador de Telemetría Asíncrona No Bloqueante
 * Conforme a FR-022, FR-032 y specs/027-cinematic-scroll-world/contracts/telemetry.contract.md
 */

import type { TelemetryEvent, SceneId } from '../../types/cinematic-scroll';

const reportedScrollMilestones = new Set<number>();

/**
 * Despacha un evento de telemetría sin bloquear el hilo principal (0 ms de contención de frame).
 */
export function dispatchTelemetryEvent(payload: TelemetryEvent): void {
  const url = '/api/v1/telemetry';
  const body = JSON.stringify(payload);

  // Intento 1: navigator.sendBeacon (Transporte nativo off-thread)
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      const success = navigator.sendBeacon(url, blob);
      if (success) return;
    } catch {
      // Continuar con fallback no bloqueante
    }
  }

  // Intento 2: fetch con keepalive ejecutado en requestIdleCallback
  const sendFetch = () => {
    try {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        mode: 'same-origin',
      }).catch(() => {
        // Fail-silent por diseño: no interrumpir la navegación ni lanzar alertas en consola
      });
    } catch {
      // Fail-silent
    }
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(sendFetch, { timeout: 2000 });
  } else {
    setTimeout(sendFetch, 0);
  }
}

/**
 * Registra el clic en el botón de acción primario del Hero (FR-022).
 */
export function trackHeroCtaClick(): void {
  dispatchTelemetryEvent({
    event: 'cta_click',
    cta_text: 'EXPLORAR PIEZAS',
    cta_target: '#drop-activo',
    section: 'hero',
    timestamp: new Date().toISOString(),
  });
}

/**
 * Evalúa y despacha hitos de profundidad de scroll (25%, 50%, 75%, 100%) una sola vez por carga.
 */
export function trackScrollDepth(scrollY: number, documentHeight: number, viewportHeight: number): void {
  const scrollableDistance = documentHeight - viewportHeight;
  if (scrollableDistance <= 0) return;

  const currentPercent = Math.min(100, Math.round((scrollY / scrollableDistance) * 100));
  const milestones: (25 | 50 | 75 | 100)[] = [25, 50, 75, 100];

  for (const milestone of milestones) {
    if (currentPercent >= milestone && !reportedScrollMilestones.has(milestone)) {
      reportedScrollMilestones.add(milestone);

      let activeScene: SceneId | 'document-flow' = 'hero-cinematic';
      if (milestone === 50) activeScene = 'beneficios-showcase';
      else if (milestone === 75) activeScene = 'como-funciona-showcase';
      else if (milestone === 100) activeScene = 'document-flow';

      dispatchTelemetryEvent({
        event: 'scroll_depth',
        depth_milestone: milestone,
        active_scene: activeScene,
        timestamp: new Date().toISOString(),
      });
    }
  }
}

/**
 * Reinicia los hitos reportados (para pruebas o navegación SPA).
 */
export function resetScrollMilestones(): void {
  reportedScrollMilestones.clear();
}
