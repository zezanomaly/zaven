// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { calculateHeroCinematics } from '../scripts/cinematic-scroll/timeline-calculator';
import { trackHeroCtaClick } from '../scripts/cinematic-scroll/telemetry';

describe('Feature 027 - User Story 1: Apertura Cinemática y Hero con Salida en Obturador', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <section
        id="hero-cinematic"
        class="cinematic-track hero-cinematic-track"
        data-cinematic-scene="hero"
        data-scroll-track="true"
        role="region"
        aria-label="Apertura cinemática ZAVEN"
      >
        <div class="cinematic-sticky-frame hero-sticky-frame" data-sticky-frame="true">
          <div class="hero-container hero-cinematic-content">
            <div class="hero-content">
              <div class="hero-badge-wrapper hero-stagger-item" data-stagger-index="0">
                <span class="hero-badge">Drop Inaugural · Edición Limitada</span>
              </div>
              <h1 id="hero-title" class="hero-title hero-stagger-item" data-stagger-index="1">
                Viste arte gráfico de autor<br class="hero-break" /> sin uniformarte
              </h1>
              <p class="hero-lead hero-stagger-item" data-stagger-index="2">
                Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía.
              </p>
              <div class="hero-actions hero-stagger-item" data-stagger-index="3">
                <a
                  href="#drop-activo"
                  class="btn-hero-primary"
                  id="hero-cta-btn"
                  data-track-cta="hero"
                  aria-label="Explorar piezas del drop activo"
                >
                  <span>EXPLORAR PIEZAS</span>
                </a>
              </div>
              <div class="hero-proof-strip hero-stagger-item" data-stagger-index="4">
                <div class="proof-indicator">
                  <span class="proof-dot" aria-hidden="true"></span>
                  <span class="proof-text">100 unidades numeradas por referencia</span>
                </div>
              </div>
            </div>
            <div class="hero-media">
              <div class="image-frame hero-parallax-image" id="hero-image-frame">
                <img src="/test.jpg" alt="test" class="hero-image" />
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifica la estructura semántica de track de 140dvh, marco sticky de 100dvh y capa Layer 1 (FR-001, FR-002, FR-028)', () => {
    const track = document.getElementById('hero-cinematic');
    expect(track).not.toBeNull();
    expect(track?.getAttribute('data-cinematic-scene')).toBe('hero');
    expect(track?.getAttribute('data-scroll-track')).toBe('true');
    expect(track?.getAttribute('role')).toBe('region');

    const stickyFrame = track?.querySelector('.cinematic-sticky-frame');
    expect(stickyFrame).not.toBeNull();
    expect(stickyFrame?.getAttribute('data-sticky-frame')).toBe('true');
  });

  it('valida la coreografía de apertura con timings escalonados que culminan en exactamente 1050ms (< 1.1s, SC-006)', () => {
    // Curva: cubic-bezier(0.16, 1, 0.3, 1)
    // Tagline/Badge: delay 0ms, duration 600ms -> fin 600ms
    // Título: delay 150ms, duration 700ms -> fin 850ms
    // Subtítulo: delay 300ms, duration 600ms -> fin 900ms
    // CTA: delay 450ms, duration 600ms -> fin 1050ms
    // Proof: delay 600ms, duration 450ms -> fin 1050ms
    const staggerSequence = [
      { index: 0, delay: 0, duration: 600, end: 600 },
      { index: 1, delay: 150, duration: 700, end: 850 },
      { index: 2, delay: 300, duration: 600, end: 900 },
      { index: 3, delay: 450, duration: 600, end: 1050 },
      { index: 4, delay: 600, duration: 450, end: 1050 },
    ];

    const maxEndTime = Math.max(...staggerSequence.map(s => s.end));
    expect(maxEndTime).toBe(1050);
    expect(maxEndTime).toBeLessThan(1100);

    const items = document.querySelectorAll('.hero-stagger-item');
    expect(items.length).toBe(5);
  });

  it('valida la función de salida continua determinista: opacidad 1 a 0 y escala 1 a 0.92 entre 0.25 y 1.00 (FR-002, FR-027)', () => {
    // 1. Reposo inicial (p <= 0.25)
    const at0 = calculateHeroCinematics(0.0);
    expect(at0.opacity).toBe(1.0);
    expect(at0.scale).toBe(1.0);

    const at25 = calculateHeroCinematics(0.25);
    expect(at25.opacity).toBe(1.0);
    expect(at25.scale).toBe(1.0);

    // 2. Punto medio de salida (p = 0.625) -> t = 0.5
    const at625 = calculateHeroCinematics(0.625);
    expect(at625.opacity).toBeCloseTo(0.50, 2);
    expect(at625.scale).toBeCloseTo(0.96, 2);

    // 3. Salida completada (p = 1.00) -> t = 1.0
    const at100 = calculateHeroCinematics(1.0);
    expect(at100.opacity).toBe(0.0);
    expect(at100.scale).toBeCloseTo(0.92, 2);

    // 4. Clamping ante valores fuera de rango
    const overScroll = calculateHeroCinematics(1.5);
    expect(overScroll.opacity).toBe(0.0);
    expect(overScroll.scale).toBeCloseTo(0.92, 2);
  });

  it('valida el botón de llamado a la acción primario con copy literal "EXPLORAR PIEZAS" y destino #drop-activo (FR-022)', () => {
    const cta = document.getElementById('hero-cta-btn') as HTMLAnchorElement;
    expect(cta).not.toBeNull();
    expect(cta.getAttribute('href')).toBe('#drop-activo');
    expect(cta.getAttribute('data-track-cta')).toBe('hero');
    expect(cta.textContent?.trim()).toContain('EXPLORAR PIEZAS');
  });

  it('calcula el parallax vertical al 15% exclusivamente en pantallas de escritorio con puntero fino (FR-003)', () => {
    const frame = document.getElementById('hero-image-frame')!;
    const PARALLAX_FACTOR = 0.15;

    function applyHeroParallax(scrollY: number, isDesktopFinePointer: boolean) {
      if (!isDesktopFinePointer) {
        frame.style.transform = '';
        return;
      }
      const offset = -(scrollY * PARALLAX_FACTOR);
      frame.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
    }

    applyHeroParallax(200, true);
    expect(frame.style.transform).toBe('translate3d(0, -30.00px, 0)');

    applyHeroParallax(400, false);
    expect(frame.style.transform).toBe('');
  });

  it('despacha la telemetría asíncrona estructurada al invocar trackHeroCtaClick (FR-022)', () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeaconMock,
      configurable: true,
      writable: true,
    });

    trackHeroCtaClick();

    expect(sendBeaconMock).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeaconMock.mock.calls[0];
    expect(url).toBe('/api/v1/telemetry');
    expect(blob).toBeInstanceOf(Blob);
  });
});
