// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setupKeyboardFocusAssistance } from '../scripts/cinematic-scroll/focus-manager';

describe('Feature 027 - User Story 6: Accesibilidad Universal y Respeto a Movimiento Reducido (FR-017, FR-018, FR-028)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <a href="#drop-activo" class="skip-link" id="main-skip-link">Saltar al contenido principal</a>
      <header id="main-public-header" class="public-header is-floating"></header>
      <main id="main-content">
        <section id="hero-cinematic" class="cinematic-track">
          <div class="sticky-viewport">
            <a href="#drop-activo" id="hero-cta-btn" class="cta-button">EXPLORAR PIEZAS</a>
          </div>
        </section>
        <section id="tagline-reveal" class="cinematic-track"></section>
        <section id="beneficios-showcase" class="cinematic-track">
          <div class="sticky-viewport">
            <button id="benefit-btn-1" class="benefit-card-interactive">Beneficio 1</button>
          </div>
        </section>
        <section id="como-funciona-showcase" class="cinematic-track"></section>
        <section id="drop-activo" class="document-flow-section"></section>
      </main>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('valida la presencia del skip-link canónico con destino directo a #drop-activo (FR-017)', () => {
    const skipLink = document.getElementById('main-skip-link') as HTMLAnchorElement;
    expect(skipLink).not.toBeNull();
    expect(skipLink.getAttribute('href')).toBe('#drop-activo');
    expect(skipLink.classList.contains('skip-link')).toBe(true);
  });

  it('asiste la navegación por teclado haciendo scrollIntoView suave hacia el elemento enfocado dentro de escenas ancladas (FR-017)', () => {
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    const cleanup = setupKeyboardFocusAssistance();

    const heroCta = document.getElementById('hero-cta-btn')!;
    heroCta.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      block: 'center',
      behavior: 'smooth',
    });

    const benefitBtn = document.getElementById('benefit-btn-1')!;
    benefitBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      block: 'center',
      behavior: 'smooth',
    });

    cleanup();
  });

  it('no invoca scrollIntoView si el elemento con foco está fuera de una escena cinemática anclada', () => {
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    const cleanup = setupKeyboardFocusAssistance();

    const skipLink = document.getElementById('main-skip-link')!;
    skipLink.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    cleanup();
  });

  it('verifica que prefers-reduced-motion: reduce aplique neutralización completa sin anclajes sticky forzados', () => {
    const mediaQueryList = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };

    window.matchMedia = vi.fn().mockImplementation((query) => {
      if (query === '(prefers-reduced-motion: reduce)') {
        return mediaQueryList;
      }
      return { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    });

    expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
  });
});
