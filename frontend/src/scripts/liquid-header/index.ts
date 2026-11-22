/**
 * Punto de Entrada y Orquestador del Header Líquido Interactivo
 * Feature: 028-interactive-liquid-header
 * Basado en la ingeniería inversa del prototipo "Header Liquid Glass v4 – Líquido viscoso.html"
 * y adaptado con rigor a la identidad de ZAVEN.
 */

import { evaluateDeviceAccessibilityProfile } from './device-detector';
import { FluidEngine } from './fluid-engine';
import { InteractionController } from './interaction-controller';
import { SectionGlowController, type SectionGlowState } from './section-glow-controller';
import { PerformanceTelemetryOrchestrator } from './telemetry';
import type { StorefrontTheme } from '../../types/liquid-header';

export interface LiquidHeaderRuntime {
  fluidEngine: FluidEngine | null;
  interactionController: InteractionController | null;
  sectionGlowController: SectionGlowController | null;
  telemetry: PerformanceTelemetryOrchestrator;
  destroy: () => void;
}

function createContrastObservers(
  capsuleContainer: HTMLElement,
  getEngine: () => FluidEngine | null
) {
  const applyCapsuleContrastState = (state: SectionGlowState) => {
    capsuleContainer.style.setProperty('--glow', state.glowColorHex);
    const nextCapsuleTheme = state.isLightSection || state.darkenFactor > 0.2 ? 'light' : 'dark';
    if (capsuleContainer.getAttribute('data-theme') !== nextCapsuleTheme) {
      capsuleContainer.setAttribute('data-theme', nextCapsuleTheme);
      // Reflow ligero para iniciar de inmediato la transición de contraste tipográfico en el frame actual
      void capsuleContainer.offsetWidth;
    }
    getEngine()?.setSectionGlow(state.glowColorHex, state.darkenFactor);
  };

  const sectionGlowController = new SectionGlowController({
    onGlowChange: applyCapsuleContrastState,
  });

  const getActiveTheme = (): StorefrontTheme => {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  };

  const themeObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && mutation.attributeName === 'data-theme') {
        const newTheme = getActiveTheme();
        const engine = getEngine();
        if (engine) {
          engine.setTheme(newTheme);
        }
        // Re-muestrear de inmediato la sección activa para sincronizar data-theme en 0ms
        sectionGlowController.sampleActiveSection(true);
      }
    }
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  return { sectionGlowController, themeObserver, getActiveTheme };
}

export function initLiquidHeader(): LiquidHeaderRuntime | null {
  if (typeof window === 'undefined') return null;

  const capsuleContainer = document.getElementById('liquid-capsule-container');
  if (!capsuleContainer) return null;

  const canvasSlot = capsuleContainer.querySelector<HTMLElement>('[data-liquid-canvas-slot="capsule"]');
  if (!canvasSlot) return null;

  const telemetry = new PerformanceTelemetryOrchestrator();
  const profile = evaluateDeviceAccessibilityProfile();

  // Detección de refracción óptica por lente squircle en Chromium
  try {
    const navAny = navigator as any;
    const isChromium = !!(navAny.userAgentData && navAny.userAgentData.brands?.some((b: any) => /Chromium/i.test(b.brand)));
    const refract = isChromium && !window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
    if (refract) {
      document.documentElement.classList.add('has-refraction');
    }
  } catch {
    // Entornos sin navigator.userAgentData
  }

  let activeFluidEngine: FluidEngine | null = null;
  const { sectionGlowController, themeObserver, getActiveTheme } = createContrastObservers(
    capsuleContainer,
    () => activeFluidEngine
  );

  // Si el perfil tiene prefers-reduced-motion activo, activar modo respetuoso sólido sin simulación
  if (profile.activeMode === 'respectful') {
    capsuleContainer.classList.add('mode-respectful');
    sectionGlowController.sampleActiveSection(true);
    return {
      fluidEngine: null,
      interactionController: null,
      sectionGlowController,
      telemetry,
      destroy: () => {
        themeObserver.disconnect();
        sectionGlowController.destroy();
        capsuleContainer.classList.remove('mode-respectful');
      },
    };
  }

  // Modo Fluido Activo: Montaje progresivo del canvas de fluido
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'glass-liquid';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvasSlot.appendChild(canvas);

  const fluidEngine = new FluidEngine();
  const success = fluidEngine.init(canvas);

  if (!success) {
    // Fallback inmediato (< 50ms) si no está disponible (FR-012)
    telemetry.recordFallback();
    capsuleContainer.classList.add('mode-fallback');
    if (typeof canvasSlot.replaceChildren === 'function') {
      canvasSlot.replaceChildren();
    } else {
      canvasSlot.innerHTML = '';
    }
    sectionGlowController.sampleActiveSection(true);
    return {
      fluidEngine: null,
      interactionController: null,
      sectionGlowController,
      telemetry,
      destroy: () => {
        themeObserver.disconnect();
        sectionGlowController.destroy();
        capsuleContainer.classList.remove('mode-fallback');
      },
    };
  }

  activeFluidEngine = fluidEngine;
  fluidEngine.setTheme(getActiveTheme());
  sectionGlowController.sampleActiveSection(true);
  capsuleContainer.classList.add('mode-fluid-active');

  // Observador de redimensionamiento responsivo con debounce para evitar recalcular geometría durante transiciones del Orbe-Lente
  let resizeObserver: ResizeObserver | null = null;
  let resizeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      if (
        capsuleContainer.classList.contains('is-orb') ||
        capsuleContainer.classList.contains('is-bouncing')
      ) {
        return;
      }
      for (const entry of entries) {
        const cr = entry.contentRect;
        if (cr.width > 0 && cr.height > 0) {
          if (resizeDebounceTimer !== null) {
            clearTimeout(resizeDebounceTimer);
          }
          const width = cr.width;
          const height = cr.height;
          resizeDebounceTimer = setTimeout(() => {
            resizeDebounceTimer = null;
            if (
              !capsuleContainer.classList.contains('is-orb') &&
              !capsuleContainer.classList.contains('is-bouncing')
            ) {
              fluidEngine.resize(width, height);
            }
          }, 120);
        }
      }
    });
    resizeObserver.observe(capsuleContainer);
  }

  // Inicializar controlador de interacciones hápticas (soporta cursor y toque táctil móvil)
  const interactionController = new InteractionController({
    container: capsuleContainer,
    canvas,
    onWakeUp: () => {
      fluidEngine.wakeUp();
    },
    onPointerAction: (type, data) => {
      telemetry.recordInputLatency(1.2);
      if (type === 'move') {
        capsuleContainer.style.setProperty('--sheen', '1');
        capsuleContainer.style.setProperty('--mx', `${data.x}px`);
        capsuleContainer.style.setProperty('--my', `${data.y}px`);
        fluidEngine.onPointerMove(data.x, data.y, data.vx, data.vy);
      } else if (type === 'leave') {
        capsuleContainer.style.setProperty('--sheen', '0');
        fluidEngine.onPointerLeave();
      } else if (type === 'impulse') {
        fluidEngine.onPointerDown(data.x, data.y);
      } else if (type === 'scrollTurbulence') {
        fluidEngine.onScrollDelta(0, data.speedPxPerSec, data.sloshOffsetPx);
      }
    },
  });

  // Resorte elástico de cápsula y transferencia continua de inercia lateral (slosh)
  const progressEl = capsuleContainer.querySelector<HTMLElement>('.glass-progress');
  let lastScrollY = window.scrollY;
  let st = 0;
  let stV = 0;
  let scrollRunning = false;
  let scrollRafId: number | null = null;

  const scrollLoop = () => {
    const y = window.scrollY;
    const vel = Math.abs(y - lastScrollY);
    lastScrollY = y;

    // Resorte elástico de deformación geométrica
    stV += -0.14 * st - 0.22 * stV + Math.min(vel, 80) * 0.00007;
    st = Math.min(Math.max(st + stV, -0.02), 0.024);
    const sloshDelta = stV * 55;

    // Actualizar deformación elástica en CSS
    capsuleContainer.style.setProperty('--st', st.toFixed(5));

    // Barra de progreso de lectura inferior
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 0) {
      const sp = Math.min(Math.max(y / maxScroll, 0), 1);
      if (progressEl) {
        progressEl.style.setProperty('--sp', sp.toFixed(4));
      } else {
        capsuleContainer.style.setProperty('--sp', sp.toFixed(4));
      }
    }

    // Transferir inercia directamente al líquido
    if (Math.abs(stV) > 0.0006 || Math.abs(sloshDelta) > 0.001) {
      fluidEngine.addSlosh(sloshDelta);
      fluidEngine.wakeUp();
    }

    // Muestreo dinámico de data-glow y contraste por sección
    sectionGlowController.sampleActiveSection();

    // Actualizar estado cinemático para interactionController
    interactionController.handleScrollImpulse(vel * 60, stV * 1000);

    // Condición de parada: resorte completamente amortiguado y desplazamiento detenido
    if (Math.abs(st) < 0.0003 && Math.abs(stV) < 0.0003 && vel === 0) {
      st = 0;
      stV = 0;
      capsuleContainer.style.setProperty('--st', '0');
      scrollRunning = false;
      scrollRafId = null;
      return;
    }

    scrollRafId = requestAnimationFrame(scrollLoop);
  };

  const wakeScroll = () => {
    if (!scrollRunning) {
      scrollRunning = true;
      scrollRafId = requestAnimationFrame(scrollLoop);
    }
  };

  window.addEventListener('scroll', wakeScroll, { passive: true });

  // Suspensión térmica / segundo plano al ocultar la pestaña (FR-014, SC-004)
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      fluidEngine.pause();
    } else {
      fluidEngine.resume();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);

  return {
    fluidEngine,
    interactionController,
    sectionGlowController,
    telemetry,
    destroy: () => {
      if (resizeDebounceTimer !== null) {
        clearTimeout(resizeDebounceTimer);
        resizeDebounceTimer = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (scrollRafId !== null) {
        cancelAnimationFrame(scrollRafId);
        scrollRafId = null;
      }
      window.removeEventListener('scroll', wakeScroll);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      themeObserver.disconnect();
      sectionGlowController.destroy();
      interactionController.destroy();
      fluidEngine.destroy();
      if (canvas.parentElement) {
        canvas.parentElement.removeChild(canvas);
      }
      capsuleContainer.classList.remove('mode-fluid-active');
    },
  };
}

// Inicialización automática si se encuentra el elemento
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initLiquidHeader());
  } else {
    initLiquidHeader();
  }
}
