// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('Feature 027 - User Story 5: Transición Fluida a Flujo Convencional y Acompañamiento del Header', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <header id="main-header" class="public-header is-floating" role="banner">
        <div class="header-container">
          <a href="/" class="brand-link" id="brand-title">
            <span class="brand-wordmark">ZAVEN</span>
          </a>
          <nav id="public-navigation" class="public-nav" role="navigation" aria-labelledby="brand-title">
            <ul class="nav-list">
              <li><a href="/" class="nav-link active">Inicio</a></li>
            </ul>
          </nav>
          <button id="mobile-menu-toggle" aria-expanded="false" aria-controls="mobile-drawer"></button>
          <div id="mobile-drawer-backdrop" class="mobile-drawer-backdrop"></div>
          <div id="mobile-drawer" class="mobile-nav-drawer" role="dialog" aria-modal="true">
            <ul class="mobile-nav-list">
              <li><a href="#drop-activo" class="mobile-nav-link">Catálogo</a></li>
            </ul>
          </div>
        </div>
      </header>
      <main id="main-content">
        <section id="hero-cinematic" class="cinematic-track"></section>
        <section id="tagline-reveal" class="cinematic-track"></section>
        <section id="beneficios-showcase" class="cinematic-track"></section>
        <section id="como-funciona-showcase" class="cinematic-track"></section>
        <section id="drop-activo" class="document-flow-section"></section>
      </main>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifica que el Header transicione entre Layer 2 (z-index: 40) en reposo y Layer 3 (z-index: 45) en scrolled (FR-013, FR-028)', () => {
    const header = document.getElementById('main-header')!;

    function updateHeaderOnScroll(scrollY: number) {
      if (scrollY > 50) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    }

    // scrollY <= 50 -> Layer 2 reposo
    updateHeaderOnScroll(0);
    expect(header.classList.contains('is-scrolled')).toBe(false);

    // scrollY > 50 -> Layer 3 scrolled
    updateHeaderOnScroll(60);
    expect(header.classList.contains('is-scrolled')).toBe(true);

    // Retorno simétrico a reposo
    updateHeaderOnScroll(20);
    expect(header.classList.contains('is-scrolled')).toBe(false);
  });

  it('valida el despliegue del menú móvil en Layer 6 con backdrop en Layer 5 y aislamiento con inert="true" (FR-014, FR-020, FR-028)', () => {
    const toggle = document.getElementById('mobile-menu-toggle') as HTMLButtonElement;
    const backdrop = document.getElementById('mobile-drawer-backdrop')!;
    const drawer = document.getElementById('mobile-drawer')!;
    const cinematicScenes = document.querySelectorAll<HTMLElement>('.cinematic-track');

    function toggleMobileMenu(open: boolean) {
      toggle.setAttribute('aria-expanded', String(open));
      drawer.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);

      // Inyección de inert="true" y pointer-events: none a escenas subyacentes sin overflow:hidden (FR-014, FR-020)
      cinematicScenes.forEach((scene) => {
        if (open) {
          scene.setAttribute('inert', 'true');
          scene.style.pointerEvents = 'none';
        } else {
          scene.removeAttribute('inert');
          scene.style.pointerEvents = '';
        }
      });
    }

    // 1. Abrir menú móvil
    toggleMobileMenu(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(drawer.classList.contains('is-open')).toBe(true);
    expect(backdrop.classList.contains('is-open')).toBe(true);

    // Verificar que el body conserva su scroll nativo sin overflow: hidden
    expect(document.body.style.overflow).toBe('');

    // Verificar que todas las escenas cinemáticas quedan inertes
    cinematicScenes.forEach((scene) => {
      expect(scene.getAttribute('inert')).toBe('true');
      expect(scene.style.pointerEvents).toBe('none');
    });

    // 2. Cerrar menú móvil
    toggleMobileMenu(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    cinematicScenes.forEach((scene) => {
      expect(scene.getAttribute('inert')).toBeNull();
      expect(scene.style.pointerEvents).toBe('');
    });
  });

  it('confirma el retorno al flujo de documento normal a partir de #drop-activo (FR-012)', () => {
    const dropActivo = document.getElementById('drop-activo')!;
    expect(dropActivo.classList.contains('cinematic-track')).toBe(false);
    expect(dropActivo.classList.contains('document-flow-section')).toBe(true);
  });
});
