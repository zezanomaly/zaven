/**
 * ZAVEN - Feature 027 & Feature 029: Detección Técnica Bifásica de Scroll & View Timelines
 * Conforme a FR-031 (Feature 027) y FR-009 (Feature 029, specs/029-scroll-driven-animations/spec.md)
 */

/**
 * Evalúa si el navegador soporta CSS Scroll-driven Animations (scroll()) de forma nativa.
 */
export function checkScrollTimelineSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.CSS &&
      typeof window.CSS.supports === 'function' &&
      (window.CSS.supports('animation-timeline', 'scroll()') ||
       window.CSS.supports('animation-timeline: scroll()'))
    );
  } catch {
    return false;
  }
}

/**
 * Evalúa si el navegador soporta CSS View Timelines (view()) de forma nativa (FR-009, CHK010).
 */
export function checkViewTimelineSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.CSS &&
      typeof window.CSS.supports === 'function' &&
      (window.CSS.supports('animation-timeline', 'view()') ||
       window.CSS.supports('animation-timeline: view()'))
    );
  } catch {
    return false;
  }
}

/**
 * Inyecta sincrónicamente las clases .has-css-scroll-timeline, .has-css-view-timeline
 * o .has-js-scroll-timeline en el elemento raíz <html> para orquestar la activación de estilos o respaldo JS.
 */
export function initEngineDetector(): 'css-timeline' | 'raf-fallback' {
  if (typeof document === 'undefined') return 'raf-fallback';

  const hasScrollTimeline = checkScrollTimelineSupport();
  const hasViewTimeline = checkViewTimelineSupport();
  const root = document.documentElement;

  if (hasViewTimeline) {
    root.classList.add('has-css-view-timeline');
  } else {
    root.classList.remove('has-css-view-timeline');
  }

  if (hasScrollTimeline) {
    root.classList.add('has-css-scroll-timeline');
    root.classList.remove('has-js-scroll-timeline');
    return 'css-timeline';
  } else {
    root.classList.add('has-js-scroll-timeline');
    root.classList.remove('has-css-scroll-timeline');
    return 'raf-fallback';
  }
}
