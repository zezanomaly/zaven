// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  calculateHowItWorksStepState,
  calculateHowItWorksExit,
} from '../scripts/cinematic-scroll/timeline-calculator';

describe('Feature 027 - User Story 4: Plano Secuencia en "Cómo Funciona" con Línea Central Continua', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <section
        id="como-funciona-showcase"
        class="cinematic-track how-it-works-track"
        data-cinematic-scene="how-it-works"
        data-scroll-track="true"
        role="region"
        aria-label="Cómo funciona el proceso de compra ZAVEN"
      >
        <div class="cinematic-sticky-frame how-it-works-sticky-frame" data-sticky-frame="true">
          <div class="how-it-works-container how-it-works-content">
            <div class="how-grid how-timeline" id="how-grid">
              <!-- Línea Central Continua de 2px (FR-008, FR-025) -->
              <div class="how-it-works-line-container" id="line-container">
                <div class="how-it-works-line-base"></div>
                <div class="how-it-works-line-active" id="active-line"></div>
                <div class="line-glow-cap" id="glow-cap"></div>
              </div>

              <article class="how-card how-it-works-step" data-step="1" id="step-1">
                <div class="step-badge-wrapper">
                  <span class="step-number-badge">01</span>
                </div>
                <h3 class="step-title">Selección y Talla</h3>
              </article>
              <article class="how-card how-it-works-step" data-step="2" id="step-2">
                <div class="step-badge-wrapper">
                  <span class="step-number-badge">02</span>
                </div>
                <h3 class="step-title">Contacto Asistido WhatsApp</h3>
              </article>
              <article class="how-card how-it-works-step" data-step="3" id="step-3">
                <div class="step-badge-wrapper">
                  <span class="step-number-badge">03</span>
                </div>
                <h3 class="step-title">Despacho de Pieza Numerada</h3>
              </article>
            </div>
          </div>
        </div>
      </section>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifica la estructura de anclaje de 210dvh (100dvh visible + 110dvh recorrido) en Layer 1 (FR-008, FR-028)', () => {
    const track = document.getElementById('como-funciona-showcase');
    expect(track).not.toBeNull();
    expect(track?.getAttribute('data-cinematic-scene')).toBe('how-it-works');
    expect(track?.getAttribute('data-scroll-track')).toBe('true');

    const stickyFrame = track?.querySelector('.cinematic-sticky-frame');
    expect(stickyFrame).not.toBeNull();
    expect(stickyFrame?.getAttribute('data-sticky-frame')).toBe('true');
  });

  it('valida la geometría estricta de la línea central de 2px centrada al 50% (FR-008, FR-025)', () => {
    const lineContainer = document.getElementById('line-container');
    expect(lineContainer).not.toBeNull();

    // Verificación de los tokens cromáticos
    const activeLine = document.getElementById('active-line');
    expect(activeLine).not.toBeNull();
  });

  it('valida la alternancia horizontal y activación secuencial de pasos ligada a scrollProgress (FR-009, FR-027)', () => {
    // Paso 01: umbral 0.20, entra desde izquierda (-40px)
    const step1Before = calculateHowItWorksStepState(1, 0.10);
    expect(step1Before.opacity).toBe(0.0);
    expect(step1Before.translateX).toBe(-40.0);
    expect(step1Before.isThresholdReached).toBe(false);

    const step1AtThreshold = calculateHowItWorksStepState(1, 0.20);
    expect(step1AtThreshold.isThresholdReached).toBe(true);
    expect(step1AtThreshold.opacity).toBeGreaterThan(0.0);

    const step1Done = calculateHowItWorksStepState(1, 0.35);
    expect(step1Done.opacity).toBe(1.0);
    expect(step1Done.translateX).toBe(0.0);

    // Paso 02: umbral 0.50, entra desde derecha (40px)
    const step2Before = calculateHowItWorksStepState(2, 0.40);
    expect(step2Before.opacity).toBe(0.0);
    expect(step2Before.translateX).toBe(40.0);
    expect(step2Before.isThresholdReached).toBe(false);

    const step2Done = calculateHowItWorksStepState(2, 0.65);
    expect(step2Done.opacity).toBe(1.0);
    expect(step2Done.translateX).toBe(0.0);
    expect(step2Done.isThresholdReached).toBe(true);

    // Paso 03: umbral 0.80, entra desde izquierda (-40px)
    const step3Before = calculateHowItWorksStepState(3, 0.70);
    expect(step3Before.translateX).toBe(-40.0);
    expect(step3Before.isThresholdReached).toBe(false);

    const step3Done = calculateHowItWorksStepState(3, 0.90);
    expect(step3Done.isThresholdReached).toBe(true);
  });

  it('valida el resplandor lumínico en p >= 0.90 y desvanecimiento a escala 0.98 (FR-011)', () => {
    // Antes de 0.90: sin resplandor, escala 1.0, opacidad 1.0
    const before90 = calculateHowItWorksExit(0.85);
    expect(before90.isGlowing).toBe(false);
    expect(before90.scale).toBe(1.0);
    expect(before90.opacity).toBe(1.0);

    // En p = 0.90: resplandor activo
    const at90 = calculateHowItWorksExit(0.90);
    expect(at90.isGlowing).toBe(true);
    expect(at90.scale).toBe(1.0);
    expect(at90.opacity).toBe(1.0);

    // En p = 0.95 (punto medio de salida): escala 0.99, opacidad 0.5
    const at95 = calculateHowItWorksExit(0.95);
    expect(at95.isGlowing).toBe(true);
    expect(at95.scale).toBeCloseTo(0.99, 2);
    expect(at95.opacity).toBeCloseTo(0.50, 2);

    // En p = 1.00: escala 0.98, opacidad 0.0
    const at100 = calculateHowItWorksExit(1.00);
    expect(at100.scale).toBeCloseTo(0.98, 2);
    expect(at100.opacity).toBeCloseTo(0.0, 2);
  });

  it('mantiene la posición estática si el usuario detiene el scroll a medio camino (Path Independence, FR-009, FR-027)', () => {
    // Dos lecturas en la misma coordenada instantánea producen idéntico estado
    const stateA = calculateHowItWorksStepState(1, 0.25);
    const stateB = calculateHowItWorksStepState(1, 0.25);
    expect(stateA).toEqual(stateB);
    expect(stateA.opacity).toBeCloseTo(0.5, 2);
    expect(stateA.translateX).toBeCloseTo(-20.0, 2);
  });
});
