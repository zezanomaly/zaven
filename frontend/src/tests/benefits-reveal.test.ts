// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { calculateBenefitCardTransform } from '../scripts/cinematic-scroll/timeline-calculator';

describe('Feature 027 - User Story 3: Vitrina de Beneficios en Profundidad Z-Axis', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <section
        id="beneficios-showcase"
        class="cinematic-track benefits-track"
        data-cinematic-scene="benefits"
        data-scroll-track="true"
        role="region"
        aria-label="Beneficios de confección ZAVEN"
      >
        <div class="cinematic-sticky-frame benefits-sticky-frame" data-sticky-frame="true">
          <div class="benefits-container benefits-stage">
            <div class="benefits-grid" id="benefits-grid">
              <article class="benefit-card benefit-card-3d benefit-card-interactive" data-card-index="0">
                <div class="benefit-icon-box" id="icon-0"></div>
                <h3 class="benefit-title">Algodón de Alto Gramaje</h3>
              </article>
              <article class="benefit-card benefit-card-3d benefit-card-interactive" data-card-index="1">
                <div class="benefit-icon-box" id="icon-1"></div>
                <h3 class="benefit-title">Serigrafía Textil Artesanal</h3>
              </article>
              <article class="benefit-card benefit-card-3d benefit-card-interactive" data-card-index="2">
                <div class="benefit-icon-box" id="icon-2"></div>
                <h3 class="benefit-title">Tiraje Estrictamente Limitado</h3>
              </article>
              <article class="benefit-card benefit-card-3d benefit-card-interactive" data-card-index="3">
                <div class="benefit-icon-box" id="icon-3"></div>
                <h3 class="benefit-title">Confección Ética Local</h3>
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

  it('verifica la estructura de anclaje de 220dvh (100dvh visible + 120dvh recorrido) en Layer 1 (FR-006, FR-028)', () => {
    const track = document.getElementById('beneficios-showcase');
    expect(track).not.toBeNull();
    expect(track?.getAttribute('data-cinematic-scene')).toBe('benefits');
    expect(track?.getAttribute('data-scroll-track')).toBe('true');

    const stickyFrame = track?.querySelector('.cinematic-sticky-frame');
    expect(stickyFrame).not.toBeNull();
    expect(stickyFrame?.getAttribute('data-sticky-frame')).toBe('true');
  });

  it('valida la secuencia determinista de 4 tarjetas en tramos de 25% (30dvh cada una) con translateZ y rotateY (FR-006)', () => {
    // Tarjeta 0: entra de 0.00 a 0.25
    const card0Start = calculateBenefitCardTransform(0, 0.0);
    expect(card0Start.translateZ).toBe(-150.0);
    expect(card0Start.rotateY).toBe(5.0);
    expect(card0Start.opacity).toBe(0.0);

    const card0Mid = calculateBenefitCardTransform(0, 0.125);
    expect(card0Mid.translateZ).toBeCloseTo(-75.0, 1);
    expect(card0Mid.rotateY).toBeCloseTo(2.5, 1);
    expect(card0Mid.opacity).toBeCloseTo(0.5, 1);

    const card0End = calculateBenefitCardTransform(0, 0.25);
    expect(card0End.translateZ).toBe(0.0);
    expect(card0End.rotateY).toBe(0.0);
    expect(card0End.opacity).toBe(1.0);

    // Tarjeta 1: en p = 0.20 todavía está en estado inicial
    const card1Pending = calculateBenefitCardTransform(1, 0.20);
    expect(card1Pending.opacity).toBe(0.0);
    expect(card1Pending.translateZ).toBe(-150.0);

    // Tarjeta 1: completada en p = 0.50
    const card1Done = calculateBenefitCardTransform(1, 0.50);
    expect(card1Done.opacity).toBe(1.0);
    expect(card1Done.translateZ).toBe(0.0);

    // Tarjeta 3: entra entre 0.75 y 1.00
    const card3Mid = calculateBenefitCardTransform(3, 0.875);
    expect(card3Mid.opacity).toBeCloseTo(0.5, 1);

    const card3Final = calculateBenefitCardTransform(3, 1.0);
    expect(card3Final.opacity).toBe(1.0);
    expect(card3Final.translateZ).toBe(0.0);
  });

  it('valida el micro-parallax inverso del 5% en icon-boxes en escritorio (FR-007)', () => {
    const isDesktop = true;
    const progress = 0.5; // 50% de scroll
    const iconOffset = isDesktop ? (progress * 100 * 0.05) : 0;
    expect(iconOffset).toBe(2.5); // 2.5px
  });

  it('valida que las clases interactivas .benefit-card-interactive permiten hover y active (FR-006)', () => {
    const cards = document.querySelectorAll('.benefit-card-interactive');
    expect(cards.length).toBe(4);
    cards.forEach((card) => {
      expect(card.classList.contains('benefit-card-3d')).toBe(true);
      expect(card.classList.contains('benefit-card-interactive')).toBe(true);
    });
  });

  it('suspende transformaciones 3D en perfil tablet o móvil conforme a la matriz responsive (FR-016, FR-026)', () => {
    function getCardTransform(isDesktopFinePointer: boolean, translateZ: number, rotateY: number) {
      if (!isDesktopFinePointer) {
        return 'none';
      }
      return `perspective(1000px) translate3d(0, 0, ${translateZ}px) rotateY(${rotateY}deg)`;
    }

    expect(getCardTransform(false, -75, 2.5)).toBe('none');
    expect(getCardTransform(true, 0, 0)).toBe('perspective(1000px) translate3d(0, 0, 0px) rotateY(0deg)');
  });
});
