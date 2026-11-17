/**
 * ZAVEN - Feature 027: Orquestador Principal de Ciclo de Vida Cinemático
 * Gestiona la restauración de scroll manual, inicialización bifásica y listeners de telemetría.
 * Conforme a FR-001, FR-020, FR-022, FR-031 y specs/027-cinematic-scroll-world/plan.md
 */

import { initEngineDetector, checkViewTimelineSupport } from './engine-detector';
import { registerSceneForRaf, startRafOrchestrator } from './raf-fallback';
import { trackHeroCtaClick, trackScrollDepth } from './telemetry';
import { setupKeyboardFocusAssistance, setupFormInteractionGrounding } from './focus-manager';
import { initAnchorSync, syncDirectAnchorLanding } from './anchor-sync';
import type { SceneId } from '../../types/cinematic-scroll';

export {
  initEngineDetector,
  checkViewTimelineSupport,
  initAnchorSync,
  syncDirectAnchorLanding,
  setupKeyboardFocusAssistance,
  setupFormInteractionGrounding,
};

let isInitialized = false;

/**
 * Inicializa la experiencia cinemática de scroll en la portada principal (/).
 */
export function initCinematicScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isInitialized) return;
  isInitialized = true;

  // 1. Fijar scroll restoration manual para re-sincronización determinista ante F5 o deep links
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  // 2. Detección bifásica del motor (si no se ejecutó en <head>)
  initEngineDetector();

  // 3. Vincular telemetría del botón primario del Hero (FR-022)
  const heroCta = document.querySelector<HTMLAnchorElement>('[data-track-cta="hero"]');
  if (heroCta) {
    heroCta.addEventListener('click', () => {
      trackHeroCtaClick();
    });
  }

  // 4. Registrar listeners pasivos de telemetría de scroll
  let depthTicking = false;
  window.addEventListener('scroll', () => {
    if (!depthTicking) {
      window.requestAnimationFrame(() => {
        const scrollY = window.scrollY;
        const docHeight = document.documentElement.scrollHeight;
        const winHeight = window.innerHeight;
        trackScrollDepth(scrollY, docHeight, winHeight);
        depthTicking = false;
      });
      depthTicking = true;
    }
  }, { passive: true });

  // 5. Asistencia de foco por teclado en escenas ancladas (WCAG 2.1 AA / FR-017)
  setupKeyboardFocusAssistance();

  // 5.1. Puesta a tierra para formularios interactivos (Feature 029, FR-007)
  const groundingContainers = document.querySelectorAll<HTMLElement>('[data-grounding-container="true"], .final-cta-card');
  groundingContainers.forEach((container) => {
    setupFormInteractionGrounding(container);
  });

  // 5.2. Sincronización inmediata de aterrizaje por anclas o recargas con hash (Feature 029, CHK028)
  initAnchorSync();

  // 6. Si la preferencia es reduced-motion, no activar orquestadores cinemáticos
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isReducedMotion) {
    return;
  }

  // 7. Registrar las escenas cinemáticas en el orquestador determinista por rAF
  const sceneIds: SceneId[] = [
    'hero-cinematic',
    'tagline-reveal',
    'beneficios-showcase',
    'como-funciona-showcase',
  ];

  sceneIds.forEach((id) => {
    const trackEl = document.getElementById(id);
    const stickyFrameEl = trackEl?.querySelector<HTMLElement>('.cinematic-sticky-frame');
    if (trackEl && stickyFrameEl) {
      registerSceneForRaf(id, trackEl, stickyFrameEl);
    }
  });

  // 7.1. Registrar escenas adicionales de Feature 029 si no cuentan con View Timeline nativo
  const hasViewTimeline = checkViewTimelineSupport();
  if (!hasViewTimeline) {
    const socialProofEl = document.getElementById('social-proof-showcase');
    const socialProofSticky = socialProofEl?.querySelector<HTMLElement>('.social-proof-sticky-frame');
    if (socialProofEl && socialProofSticky) {
      registerSceneForRaf('social-proof', socialProofEl, socialProofSticky);
    }

    const faqEl = document.getElementById('faq-showcase');
    if (faqEl) {
      registerSceneForRaf('faq', faqEl);
    }

    const ctaEl = document.getElementById('final-cta-showcase');
    if (ctaEl) {
      registerSceneForRaf('cta', ctaEl);
    }
  }

  startRafOrchestrator();
}

// Inicialización automática al cargar el DOM en cliente
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initCinematicScroll());
  } else {
    initCinematicScroll();
  }
}
