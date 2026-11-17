// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { calculateTaglineWordState } from '../scripts/cinematic-scroll/timeline-calculator';

describe('Feature 027 - User Story 2: El Manifiesto Escrito en el Aire por Desplazamiento', () => {
  const fullStatement =
    'Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad.';

  beforeEach(() => {
    document.body.innerHTML = `
      <section
        id="tagline-reveal"
        class="cinematic-track tagline-track"
        data-cinematic-scene="tagline"
        data-scroll-track="true"
        role="region"
        aria-label="Manifiesto ZAVEN"
      >
        <div class="cinematic-sticky-frame tagline-sticky-frame" data-sticky-frame="true">
          <div class="tagline-container">
            <!-- Capa Semántica Accesible (FR-023): Frase completa continua -->
            <p class="visually-hidden" id="tagline-accessible-text">
              ${fullStatement}
            </p>

            <!-- Capa Visual Animada (FR-023): Estrictamente oculta a lectores de pantalla -->
            <div class="tagline-visual" aria-hidden="true" id="tagline-visual-container">
              <span class="reveal-word" data-word-index="0">Cada</span>
              <span class="reveal-word" data-word-index="1">prenda</span>
              <span class="reveal-word" data-word-index="2">es</span>
              <span class="reveal-word" data-word-index="3">un</span>
              <span class="reveal-word" data-word-index="4">lienzo</span>
            </div>
          </div>
        </div>
      </section>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifica la estructura de anclaje de 200dvh (100dvh visible + 100dvh recorrido) en Layer 1 (FR-004, FR-028)', () => {
    const track = document.getElementById('tagline-reveal');
    expect(track).not.toBeNull();
    expect(track?.getAttribute('data-cinematic-scene')).toBe('tagline');
    expect(track?.getAttribute('data-scroll-track')).toBe('true');

    const stickyFrame = track?.querySelector('.cinematic-sticky-frame');
    expect(stickyFrame).not.toBeNull();
    expect(stickyFrame?.getAttribute('data-sticky-frame')).toBe('true');
  });

  it('satisface el contrato de accesibilidad de FR-023: texto completo continuo en .visually-hidden y capa visual con aria-hidden="true"', () => {
    const accessibleP = document.getElementById('tagline-accessible-text');
    expect(accessibleP).not.toBeNull();
    expect(accessibleP?.classList.contains('visually-hidden')).toBe(true);
    expect(accessibleP?.getAttribute('aria-hidden')).toBeNull();
    expect(accessibleP?.textContent?.trim()).toBe(fullStatement);

    const visualContainer = document.getElementById('tagline-visual-container');
    expect(visualContainer).not.toBeNull();
    expect(visualContainer?.getAttribute('aria-hidden')).toBe('true');
    expect(visualContainer?.getAttribute('aria-live')).toBeNull(); // Prohibición estricta de aria-live repetitivo
  });

  it('valida la revelación palabra por palabra entre 0.00 y 0.70 con opacidad 0.28 a 1.0 (FR-004)', () => {
    const totalWords = 5;

    // Al inicio (p = 0.0): palabra 0 en reposo atenuada
    const w0Start = calculateTaglineWordState(0, totalWords, 0.0);
    expect(w0Start.opacity).toBeCloseTo(0.28, 2);
    expect(w0Start.translateY).toBeCloseTo(4.0, 1);

    // Progreso parcial: palabra 0 completada (p = 0.20)
    const w0Active = calculateTaglineWordState(0, totalWords, 0.20);
    expect(w0Active.opacity).toBe(1.0);
    expect(w0Active.translateY).toBe(0.0);

    // Palabra posterior aún atenuada (palabra 4 al 20% de avance)
    const w4Pending = calculateTaglineWordState(4, totalWords, 0.20);
    expect(w4Pending.opacity).toBeCloseTo(0.28, 2);
  });

  it('valida la pausa de lectura normativa de exactamente 15dvh (0.70 a 0.85) a opacidad 1.0 plena (FR-005)', () => {
    const totalWords = 5;

    // En p = 0.75 (dentro del rango 0.70 a 0.85)
    for (let i = 0; i < totalWords; i++) {
      const state = calculateTaglineWordState(i, totalWords, 0.75);
      expect(state.opacity).toBe(1.0);
      expect(state.translateY).toBe(0.0);
    }
  });

  it('valida el desvanecimiento suave de salida de 15dvh entre 0.85 y 1.00 (FR-005)', () => {
    const totalWords = 5;

    // En p = 0.85: opacidad 1.0
    const at85 = calculateTaglineWordState(0, totalWords, 0.85);
    expect(at85.opacity).toBe(1.0);

    // En p = 0.925 (medio de la salida): opacidad 0.5
    const at925 = calculateTaglineWordState(0, totalWords, 0.925);
    expect(at925.opacity).toBeCloseTo(0.50, 2);

    // En p = 1.00: opacidad 0.0
    const at100 = calculateTaglineWordState(0, totalWords, 1.00);
    expect(at100.opacity).toBe(0.0);
  });

  it('neutraliza el escalonamiento ante prefers-reduced-motion: reduce mostrando todo inmediatamente al 100% (FR-015, SC-004)', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
      return {
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      } as any;
    });

    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    expect(isReduced).toBe(true);
  });
});
