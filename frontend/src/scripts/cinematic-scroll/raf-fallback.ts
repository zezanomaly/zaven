/**
 * ZAVEN - Feature 027: Orquestador de Respaldo Nativo (rAF + IntersectionObserver)
 * Activo exclusivamente bajo la clase .has-js-scroll-timeline en navegadores sin View Timelines.
 * Conforme a FR-031, FR-020 y specs/027-cinematic-scroll-world/research.md
 */

import {
  calculateSceneProgress,
  calculateHeroCinematics,
  calculateTaglineWordState,
  calculateBenefitCardTransform,
  calculateHowItWorksStepState,
  calculateHowItWorksExit,
} from './timeline-calculator';
import type { SceneId } from '../../types/cinematic-scroll';
import { clampProgress, isReducedMotionPreferred } from '../../types/scroll-animations';

export type AnySceneId = SceneId | 'social-proof' | 'faq' | 'cta' | 'final-cta';

interface SceneBinding {
  readonly id: AnySceneId;
  readonly trackEl: HTMLElement;
  readonly stickyFrameEl: HTMLElement;
  isIntersecting: boolean;
}

let isRunning = false;
let rafId: number | null = null;
const registeredScenes: SceneBinding[] = [];
let observer: IntersectionObserver | null = null;

/**
 * Aplica los cálculos deterministas a la escena del Hero.
 */
function updateHeroScene(scene: SceneBinding, scrollY: number): void {
  const rect = scene.trackEl.getBoundingClientRect();
  const trackTopAbs = scrollY + rect.top;
  const travelPx = rect.height - window.innerHeight;

  const progress = calculateSceneProgress(scrollY, trackTopAbs, travelPx);
  const { opacity, scale } = calculateHeroCinematics(progress);

  const content = scene.stickyFrameEl.querySelector<HTMLElement>('.hero-cinematic-content');
  if (content) {
    content.style.opacity = opacity.toFixed(4);
    content.style.transform = `scale(${scale.toFixed(4)})`;
  }

  // Parallax imagen (15%) en escritorio con puntero fino
  const isDesktop = window.innerWidth >= 1024 && window.matchMedia('(pointer: fine)').matches;
  const image = scene.stickyFrameEl.querySelector<HTMLElement>('.hero-parallax-image');
  if (image && isDesktop) {
    const parallaxOffset = -(scrollY * 0.15);
    image.style.transform = `translate3d(0, ${parallaxOffset.toFixed(2)}px, 0)`;
  }
}

/**
 * Aplica los cálculos deterministas a la escena de Tagline Reveal.
 */
function updateTaglineScene(scene: SceneBinding, scrollY: number): void {
  const rect = scene.trackEl.getBoundingClientRect();
  const trackTopAbs = scrollY + rect.top;
  const travelPx = rect.height - window.innerHeight;

  const progress = calculateSceneProgress(scrollY, trackTopAbs, travelPx);
  const words = scene.stickyFrameEl.querySelectorAll<HTMLElement>('.reveal-word');
  const totalWords = words.length;

  words.forEach((word, index) => {
    const { opacity, translateY } = calculateTaglineWordState(index, totalWords, progress);
    word.style.opacity = opacity.toFixed(4);
    word.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
  });

  // Desvanecimiento suave de salida de la escena entre 85% y 100% (FR-005)
  const container = scene.stickyFrameEl.querySelector<HTMLElement>('.tagline-container');
  if (container) {
    if (progress > 0.85) {
      const tExit = (progress - 0.85) / 0.15;
      container.style.opacity = (1.0 - tExit).toFixed(4);
      container.style.transform = `scale(${(1.0 - 0.02 * tExit).toFixed(4)})`;
    } else {
      container.style.opacity = '1.0';
      container.style.transform = 'scale(1.0)';
    }
  }
}

/**
 * Aplica los cálculos deterministas a la escena de Beneficios (Carrusel Flotante en Profundidad).
 */
function updateBenefitsScene(scene: SceneBinding, scrollY: number): void {
  const rect = scene.trackEl.getBoundingClientRect();
  const trackTopAbs = scrollY + rect.top;
  const travelPx = rect.height - window.innerHeight;

  const progress = calculateSceneProgress(scrollY, trackTopAbs, travelPx);
  const isDesktop = window.innerWidth >= 1024 && window.matchMedia('(pointer: fine)').matches;

  const cards = scene.stickyFrameEl.querySelectorAll<HTMLElement>('.benefit-card-3d');
  const cardCount = Math.max(1, cards.length);
  const activeIndex = Math.min(cardCount - 1, Math.floor(progress * cardCount));

  cards.forEach((card, index) => {
    const { translateZ, rotateY, opacity } = calculateBenefitCardTransform(index, progress);
    card.style.opacity = opacity.toFixed(4);

    const isActive = index === activeIndex && progress > 0.02 && progress < 0.98;
    card.classList.toggle('is-card-active', isActive);

    if (isDesktop) {
      // Sensación de flotación al paso: elevación suave en la carta activa
      const floatY = isActive ? -6 : 0;
      card.style.transform = `perspective(1000px) translate3d(0, ${floatY}px, ${translateZ.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg)`;
    } else {
      card.style.transform = 'none';
    }
  });

  // Micro-parallax inverso en icon-boxes (5%)
  if (isDesktop) {
    const iconBoxes = scene.stickyFrameEl.querySelectorAll<HTMLElement>('.benefit-icon-box');
    iconBoxes.forEach((box) => {
      const boxOffset = (progress * 100 * 0.05);
      box.style.transform = `translate3d(0, ${boxOffset.toFixed(2)}px, 0)`;
    });
  }

  // Actualizar indicadores del carrusel flotante
  const dots = scene.stickyFrameEl.querySelectorAll<HTMLElement>('.carousel-indicator-dot');
  dots.forEach((dot, index) => {
    dot.classList.toggle('active', index === activeIndex);
  });
}

/**
 * Aplica los cálculos deterministas a la escena de Cómo Funciona.
 */
function updateHowItWorksScene(scene: SceneBinding, scrollY: number): void {
  const rect = scene.trackEl.getBoundingClientRect();
  const trackTopAbs = scrollY + rect.top;
  const travelPx = rect.height - window.innerHeight;

  const progress = calculateSceneProgress(scrollY, trackTopAbs, travelPx);

  // 1. Línea activa continua de 2px
  const activeLine = scene.stickyFrameEl.querySelector<HTMLElement>('.how-it-works-line-active');
  if (activeLine) {
    activeLine.style.height = `${(progress * 100).toFixed(2)}%`;
  }

  // 2. Tarjetas de paso (alternancia horizontal)
  const stepIndices: (1 | 2 | 3)[] = [1, 2, 3];
  stepIndices.forEach((stepNum) => {
    const stepEl = scene.stickyFrameEl.querySelector<HTMLElement>(`[data-step="${stepNum}"]`);
    if (!stepEl) return;

    const { opacity, translateX, isThresholdReached } = calculateHowItWorksStepState(stepNum, progress);
    stepEl.style.opacity = opacity.toFixed(4);
    stepEl.style.transform = `translate3d(${translateX.toFixed(2)}px, 0, 0)`;

    const badge = stepEl.querySelector<HTMLElement>('.step-number-badge');
    if (badge) {
      badge.style.transform = isThresholdReached ? 'scale(1.08)' : 'scale(1)';
      badge.style.borderColor = isThresholdReached ? 'var(--color-action)' : 'var(--color-border-divider)';
    }
  });

  // 3. Resplandor y salida final suave
  const { scale, opacity, isGlowing } = calculateHowItWorksExit(progress);
  const container = scene.stickyFrameEl.querySelector<HTMLElement>('.how-it-works-content');
  if (container) {
    container.style.opacity = opacity.toFixed(4);
    container.style.transform = `scale(${scale.toFixed(4)})`;
  }

  const glowCap = scene.stickyFrameEl.querySelector<HTMLElement>('.line-glow-cap');
  if (glowCap) {
    glowCap.style.opacity = isGlowing ? '0.85' : '0.0';
  }
}

/**
 * Aplica los cálculos deterministas de apilamiento escalonado (escala decreciente 0.95/0.90 y dimming)
 * para pistas con .stacking-card en navegadores bajo .has-js-scroll-timeline (Feature 030).
 */
export function updateStackingCardsTrack(trackEl: HTMLElement): boolean {
  const cards = Array.from(trackEl.querySelectorAll<HTMLElement>('.stacking-card'));
  if (cards.length === 0) return false;

  const isReduced = isReducedMotionPreferred();
  if (isReduced) {
    cards.forEach((card) => {
      card.style.transform = 'none';
      card.style.opacity = '1';
    });
    return true;
  }

  cards.forEach((card, index) => {
    if (card.matches(':focus-within') || card.classList.contains('is-interaction-grounded')) {
      card.style.transform = 'none';
      card.style.opacity = '1';
      return;
    }

    const nextCard = cards[index + 1];
    if (!nextCard) {
      card.style.transform = 'scale(1)';
      card.style.opacity = '1';
      return;
    }

    const nextRect = nextCard.getBoundingClientRect();
    const isMobile = window.innerWidth < 768;
    const headerHeight = isMobile ? 60 : 72;
    const offsetStep = isMobile ? 14 : 24;
    const stickyTop = headerHeight + (index * offsetStep);

    // Si la tarjeta siguiente se aproxima y empieza a superponerse
    const triggerDistance = 120;
    if (nextRect.top <= stickyTop + triggerDistance) {
      const overlap = clampProgress((stickyTop + triggerDistance - nextRect.top) / triggerDistance);
      const isBottomDeep = index < cards.length - 2;
      const targetScale = isBottomDeep ? 0.90 : 0.95;
      const scale = 1.0 - (1.0 - targetScale) * overlap;
      const opacity = 1.0 - (0.10 * overlap);
      card.style.transform = `scale(${scale.toFixed(4)})`;
      card.style.opacity = opacity.toFixed(4);
    } else {
      card.style.transform = 'scale(1)';
      card.style.opacity = '1';
    }
  });

  return true;
}

/**
 * Aplica los cálculos deterministas a la escena de Prueba Social (Horizontal Scroll Fallback).
 */
function updateSocialProofScene(scene: SceneBinding, scrollY: number): void {
  if (updateStackingCardsTrack(scene.trackEl)) return;

  const isMobile = window.innerWidth < 768 || window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const isReduced = isReducedMotionPreferred();
  const stage = scene.stickyFrameEl.querySelector<HTMLElement>('.social-proof-stage');
  if (!stage) return;

  if (isMobile || isReduced) {
    stage.style.transform = 'none';
    return;
  }

  const rect = scene.trackEl.getBoundingClientRect();
  const trackTopAbs = scrollY + rect.top;
  const travelPx = Math.max(1, rect.height - window.innerHeight);

  const rawProgress = (scrollY - trackTopAbs) / travelPx;
  const progress = clampProgress(rawProgress);

  const maxScrollX = Math.max(0, stage.scrollWidth - window.innerWidth);
  if (maxScrollX > 0 && !scene.trackEl.style.getPropertyValue('--scroll-distance')) {
    scene.trackEl.style.setProperty('--scroll-distance', `${maxScrollX}px`);
  }
  const translateX = -progress * maxScrollX;
  stage.style.transform = `translate3d(${translateX.toFixed(2)}px, 0, 0)`;
}

/**
 * Aplica los cálculos deterministas a la escena de FAQ (Staggered Reveal Fallback).
 */
function updateFaqScene(scene: SceneBinding): void {
  if (updateStackingCardsTrack(scene.trackEl)) return;

  const isReduced = isReducedMotionPreferred();
  const items = scene.trackEl.querySelectorAll<HTMLElement>('.faq-item');
  const vh = window.innerHeight;

  items.forEach((item) => {
    if (isReduced) {
      item.style.opacity = '1';
      item.style.transform = 'none';
      return;
    }

    const rect = item.getBoundingClientRect();
    const entryStart = vh * 0.90;
    const entryEnd = vh * 0.60;

    if (rect.top > entryStart) {
      item.style.opacity = '0';
      item.style.transform = 'translate3d(0, 16px, 0)';
      item.classList.remove('is-revealed');
    } else if (rect.top <= entryEnd) {
      item.style.opacity = '1';
      item.style.transform = 'translate3d(0, 0, 0)';
      item.classList.add('is-revealed');
    } else {
      const progress = clampProgress((entryStart - rect.top) / Math.max(1, entryStart - entryEnd));
      item.style.opacity = progress.toFixed(4);
      const translateY = (1 - progress) * 16;
      item.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
      item.classList.toggle('is-revealed', progress > 0.5);
    }
  });
}

/**
 * Aplica los cálculos deterministas a la escena del CTA (Magnetic Scale y Lead Form Fallback).
 */
function updateCtaScene(scene: SceneBinding): void {
  if (updateStackingCardsTrack(scene.trackEl)) return;

  const isReduced = isReducedMotionPreferred();
  const vh = window.innerHeight;

  // 1. Magnetic Card Scale
  const card = scene.trackEl.querySelector<HTMLElement>('.final-cta-card');
  if (card) {
    if (isReduced || card.matches(':focus-within') || card.classList.contains('is-interaction-grounded')) {
      card.style.transform = 'none';
      card.style.opacity = '1';
    } else {
      const rect = card.getBoundingClientRect();
      const start = vh * 0.75;
      const end = vh * 0.45;
      const progress = clampProgress((start - rect.top) / Math.max(1, start - end));

      const scale = 0.96 + (0.04 * progress);
      const opacity = 0.80 + (0.20 * progress);
      card.style.transform = `scale(${scale.toFixed(4)})`;
      card.style.opacity = opacity.toFixed(4);
    }
  }

  // 2. Arrow micro-impulse en el botón primario
  const arrow = scene.trackEl.querySelector<HTMLElement>('#final-primary-cta .cta-arrow-icon');
  if (arrow && !isReduced) {
    const rect = arrow.getBoundingClientRect();
    const start = vh * 0.65;
    const end = vh * 0.35;
    if (rect.top <= start && rect.top >= end) {
      const progress = clampProgress((start - rect.top) / Math.max(1, start - end));
      const bounceY = Math.sin(progress * Math.PI) * 3;
      arrow.style.transform = `translate3d(0, ${bounceY.toFixed(2)}px, 0)`;
    } else {
      arrow.style.transform = 'translate3d(0, 0, 0)';
    }
  }

  // 3. Lead Capture Form Entrance
  const leadSection = scene.trackEl.querySelector<HTMLElement>('.lead-capture-wrapper');
  if (leadSection) {
    if (isReduced || leadSection.matches(':focus-within') || leadSection.classList.contains('is-interaction-grounded')) {
      leadSection.style.transform = 'none';
      leadSection.style.opacity = '1';
    } else {
      const rect = leadSection.getBoundingClientRect();
      const entryStart = vh * 0.95;
      const entryEnd = vh * 0.70;
      const progress = clampProgress((entryStart - rect.top) / Math.max(1, entryStart - entryEnd));
      leadSection.style.opacity = progress.toFixed(4);
      const translateY = (1 - progress) * 16;
      leadSection.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
    }
  }
}

/**
 * Bucle maestro síncrono ejecutado en requestAnimationFrame.
 */
function onTick(): void {
  if (!isRunning) return;

  const scrollY = window.scrollY;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 1000;

  for (const scene of registeredScenes) {
    const rect = scene.trackEl.getBoundingClientRect();
    const isVisible = rect.bottom >= -100 && rect.top <= vh + 100;
    if (!isVisible && !scene.isIntersecting) continue;

    switch (scene.id) {
      case 'hero-cinematic':
        updateHeroScene(scene, scrollY);
        break;
      case 'tagline-reveal':
        updateTaglineScene(scene, scrollY);
        break;
      case 'beneficios-showcase':
        updateBenefitsScene(scene, scrollY);
        break;
      case 'como-funciona-showcase':
        updateHowItWorksScene(scene, scrollY);
        break;
      case 'social-proof':
        updateSocialProofScene(scene, scrollY);
        break;
      case 'faq':
        updateFaqScene(scene);
        break;
      case 'cta':
      case 'final-cta':
        updateCtaScene(scene);
        break;
    }
  }

  rafId = requestAnimationFrame(onTick);
}

/**
 * Registra una escena para sincronización por rAF cuando intersecta el viewport.
 */
export function registerSceneForRaf(id: AnySceneId, trackEl: HTMLElement, stickyFrameEl?: HTMLElement): void {
  const frame = stickyFrameEl || trackEl;
  const rect = trackEl.getBoundingClientRect();
  const vh = typeof window !== 'undefined' ? window.innerHeight : 1000;
  const initialIntersecting = rect.bottom >= -100 && rect.top <= vh + 100;

  const binding: SceneBinding = {
    id,
    trackEl,
    stickyFrameEl: frame,
    isIntersecting: initialIntersecting,
  };
  registeredScenes.push(binding);

  if (!observer && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const found = registeredScenes.find((s) => s.trackEl === entry.target);
        if (found) {
          found.isIntersecting = entry.isIntersecting;
        }
      });
    }, { rootMargin: '100px 0px 100px 0px' });
  }

  observer?.observe(trackEl);
}

/**
 * Inicia el despachador de animación rAF nativo.
 */
export function startRafOrchestrator(): void {
  if (isRunning) return;
  isRunning = true;
  rafId = requestAnimationFrame(onTick);
}

/**
 * Detiene el despachador de animación rAF nativo.
 */
export function stopRafOrchestrator(): void {
  isRunning = false;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

/**
 * Desconecta el observador y limpia las referencias.
 */
export function destroyRafOrchestrator(): void {
  stopRafOrchestrator();
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  registeredScenes.length = 0;
}
