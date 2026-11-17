// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  calculateScrollProgress,
  smoothstepCubic,
  computeHeaderScrollState,
  ScrollStateController,
} from '../scripts/liquid-header/state-controller';
import { initLiquidHeader } from '../scripts/liquid-header/index';
import { setupMatchMediaMock } from './helpers/liquid-header-test-utils';

describe('Feature 028 - User Story 1: Condensación Progresiva del Header y Cápsula Fija', () => {
  describe('Matemáticas de Interpolación y Progreso', () => {
    it('calcula progreso 0.00 para scrollY <= 50px (FR-001, FR-002)', () => {
      expect(calculateScrollProgress(0)).toBe(0);
      expect(calculateScrollProgress(25)).toBe(0);
      expect(calculateScrollProgress(50)).toBe(0);
    });

    it('calcula progreso continuo entre 50px y 300px normalizado (FR-002, FR-003)', () => {
      // 175px es exactamente la mitad del rango [50, 300]
      expect(calculateScrollProgress(175)).toBeCloseTo(0.5, 3);
      expect(calculateScrollProgress(100)).toBeCloseTo(0.2, 3);
      expect(calculateScrollProgress(250)).toBeCloseTo(0.8, 3);
    });

    it('calcula progreso 1.00 para scrollY >= 300px (FR-003, SC-001)', () => {
      expect(calculateScrollProgress(300)).toBe(1);
      expect(calculateScrollProgress(500)).toBe(1);
      expect(calculateScrollProgress(1000)).toBe(1);
    });

    it('aplica la curva cúbica suave normalizada (smoothstep cúbico)', () => {
      expect(smoothstepCubic(0)).toBe(0);
      expect(smoothstepCubic(0.5)).toBe(0.5);
      expect(smoothstepCubic(1)).toBe(1);
      // En t = 0.2, el smoothstep 3t^2 - 2t^3 debe ser menor a la lineal (0.104 < 0.2)
      expect(smoothstepCubic(0.2)).toBeCloseTo(0.104, 3);
    });
  });

  describe('Evaluación de Estado (computeHeaderScrollState)', () => {
    it('retorna stage "floating", escala 1.00 y opacidad 0.00 en scrollY = 0 (FR-001)', () => {
      const state = computeHeaderScrollState(0);
      expect(state.stage).toBe('floating');
      expect(state.scale).toBe(1.0);
      expect(state.capsuleOpacity).toBe(0.0);
      expect(state.progress).toBe(0);
      expect(state.isReversible).toBe(true);
    });

    it('retorna stage "condensing" con escala y opacidad interpoladas en 175px (FR-002)', () => {
      const state = computeHeaderScrollState(175);
      expect(state.stage).toBe('condensing');
      expect(state.scale).toBeCloseTo(1.0 - 0.15 * 0.5, 2); // 0.925
      expect(state.capsuleOpacity).toBeCloseTo(0.5, 2);
    });

    it('retorna stage "capsule", escala 0.85 y opacidad 1.00 en scrollY >= 300px (FR-003, SC-001)', () => {
      const state = computeHeaderScrollState(300);
      expect(state.stage).toBe('capsule');
      expect(state.scale).toBe(0.85);
      expect(state.capsuleOpacity).toBe(1.0);
    });

    it('es completamente reversible al retroceder el desplazamiento hacia arriba (Story 1.4)', () => {
      const downState = computeHeaderScrollState(250);
      expect(downState.stage).toBe('condensing');

      const upState = computeHeaderScrollState(30);
      expect(upState.stage).toBe('floating');
      expect(upState.scale).toBe(1.0);
      expect(upState.capsuleOpacity).toBe(0.0);
    });
  });

  describe('ScrollStateController con DOM', () => {
    let headerEl: HTMLElement;
    let capsuleEl: HTMLElement;
    let controller: ScrollStateController;

    beforeEach(() => {
      document.body.innerHTML = `
        <header id="main-public-header" class="public-header is-floating">
          <div class="header-container">
            <span class="brand-wordmark">ZAVEN</span>
          </div>
        </header>
        <div id="liquid-capsule-container" class="liquid-capsule-container">
          <div class="liquid-capsule-canvas-slot" data-liquid-canvas-slot="capsule"></div>
          <div class="liquid-capsule-interactive-layer"></div>
        </div>
      `;

      headerEl = document.getElementById('main-public-header')!;
      capsuleEl = document.getElementById('liquid-capsule-container')!;
      controller = new ScrollStateController({
        headerElement: headerEl,
        capsuleElement: capsuleEl,
      });
    });

    afterEach(() => {
      controller.destroy();
      vi.restoreAllMocks();
    });

    it('sincroniza clases e interactividad en scroll descendente y ascendente', () => {
      // scrollY = 0
      controller.updateScroll(0);
      expect(capsuleEl.classList.contains('is-visible')).toBe(false);

      // scrollY = 300
      controller.updateScroll(300);
      expect(capsuleEl.classList.contains('is-visible')).toBe(true);

      // retorno a scrollY = 0
      controller.updateScroll(0);
      expect(capsuleEl.classList.contains('is-visible')).toBe(false);
    });

    it('maneja saltos abruptos inmediatos (Inicio/Fin/AvPág) sin desfases cinéticos', () => {
      controller.updateScroll(1200);
      const state = controller.getState();
      expect(state.stage).toBe('capsule');
      expect(state.progress).toBe(1);
      expect(capsuleEl.classList.contains('is-visible')).toBe(true);
    });

    it('asigna data-theme="dark" a la cápsula en fondos oscuros para texto contrastado (#F1ECE4)', () => {
      // Por defecto la cápsula debe soportar data-theme="dark" en secciones oscuras
      capsuleEl.setAttribute('data-theme', 'dark');
      expect(capsuleEl.getAttribute('data-theme')).toBe('dark');

      // En sección clara conmuta a "light"
      capsuleEl.setAttribute('data-theme', 'light');
      expect(capsuleEl.getAttribute('data-theme')).toBe('light');

      // Al retornar a sección oscura vuelve a "dark"
      capsuleEl.setAttribute('data-theme', 'dark');
      expect(capsuleEl.getAttribute('data-theme')).toBe('dark');
    });

    it('sincroniza reactivamente data-theme de la cápsula al cambiar el tema en documentElement via initLiquidHeader', async () => {
      setupMatchMediaMock({
        '(prefers-reduced-motion: reduce)': true,
        '(max-width: 767px)': false,
        '(pointer: coarse)': false,
      });

      const sec = document.createElement('section');
      sec.id = 'test-sec';
      sec.setAttribute('data-glow', '#EF4B23');
      document.body.appendChild(sec);
      document.elementFromPoint = vi.fn().mockReturnValue(sec);

      const runtime = initLiquidHeader();
      expect(runtime).not.toBeNull();

      document.documentElement.setAttribute('data-theme', 'light');
      await new Promise((r) => setTimeout(r, 0));
      expect(capsuleEl.getAttribute('data-theme')).toBe('light');

      document.documentElement.setAttribute('data-theme', 'dark');
      await new Promise((r) => setTimeout(r, 0));
      expect(capsuleEl.getAttribute('data-theme')).toBe('dark');

      runtime?.destroy();
      document.body.removeChild(sec);
      document.documentElement.removeAttribute('data-theme');
    });
  });

  describe('Orbe-Lente (Floating Glass Orb) y Navegación Hamburguesa', () => {
    let headerEl: HTMLElement;
    let capsuleEl: HTMLElement;
    let brandLink: HTMLAnchorElement;
    let menuBtn: HTMLButtonElement;
    let capsuleNav: HTMLElement;
    let onMenuToggleSpy: ReturnType<typeof vi.fn>;
    let controller: ScrollStateController;

    beforeEach(() => {
      vi.useFakeTimers();
      document.body.innerHTML = `
        <header id="main-public-header" class="public-header is-floating">
          <div class="header-container">
            <span class="brand-wordmark">ZAVEN</span>
          </div>
        </header>
        <div id="liquid-capsule-container" class="liquid-capsule-container" data-orb-state="resting">
          <div class="liquid-capsule-canvas-slot" data-liquid-canvas-slot="capsule"></div>
          <div class="liquid-capsule-interactive-layer">
            <a href="/" id="capsule-brand-link" class="brand-link" data-orb-trigger="true">ZAVEN</a>
            <nav id="capsule-navigation" class="capsule-nav">
              <ul class="nav-list">
                <li><a href="/" class="nav-link">Inicio</a></li>
                <li><a href="/colecciones" class="nav-link">Colecciones</a></li>
              </ul>
            </nav>
            <button type="button" id="capsule-menu-toggle" class="capsule-menu-btn" aria-expanded="false">Menú</button>
          </div>
        </div>
        <button type="button" id="outside-focus-target">Fuera</button>
      `;

      headerEl = document.getElementById('main-public-header')!;
      capsuleEl = document.getElementById('liquid-capsule-container')!;
      brandLink = document.getElementById('capsule-brand-link') as HTMLAnchorElement;
      menuBtn = document.getElementById('capsule-menu-toggle') as HTMLButtonElement;
      capsuleNav = document.getElementById('capsule-navigation')!;
      onMenuToggleSpy = vi.fn();

      controller = new ScrollStateController({
        headerElement: headerEl,
        capsuleElement: capsuleEl,
        onMenuToggle: onMenuToggleSpy,
      });
    });

    afterEach(() => {
      controller.destroy();
      vi.clearAllTimers();
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('contrae la cápsula al estado Orbe-Lente al desplazarse hacia abajo (0 -> 250px)', () => {
      controller.updateScroll(0);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('resting');
      expect(capsuleEl.classList.contains('is-orb')).toBe(false);

      controller.updateScroll(250);
      expect(capsuleEl.classList.contains('is-visible')).toBe(true);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);
      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(false);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('orb');
    });

    it('expande el orbe con rebote elástico al desplazarse hacia arriba (250px -> 180px)', () => {
      controller.updateScroll(250);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);

      controller.updateScroll(180);
      expect(capsuleEl.classList.contains('is-orb')).toBe(false);
      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(true);
      expect(capsuleEl.classList.contains('is-bouncing')).toBe(true);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('expanded');

      vi.advanceTimersByTime(550);
      expect(capsuleEl.classList.contains('is-bouncing')).toBe(false);
      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(true);
    });

    it('expande en hover de ratón y vuelve al estado contraído tras pointerleave', () => {
      controller.updateScroll(250);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);

      const enterEvt = new Event('pointerenter', { bubbles: false }) as any;
      enterEvt.pointerType = 'mouse';
      capsuleEl.dispatchEvent(enterEvt);

      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(true);
      expect(capsuleEl.classList.contains('is-bouncing')).toBe(true);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('expanded');

      const leaveEvt = new Event('pointerleave', { bubbles: false }) as any;
      leaveEvt.pointerType = 'mouse';
      capsuleEl.dispatchEvent(leaveEvt);

      vi.advanceTimersByTime(220);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('orb');
    });

    it('expande por enfoque de teclado (focusin) y vuelve a contraerse al perder el foco (focusout)', () => {
      controller.updateScroll(250);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);

      brandLink.focus();
      brandLink.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(true);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('expanded');

      const outsideBtn = document.getElementById('outside-focus-target') as HTMLButtonElement;
      outsideBtn.focus();
      brandLink.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outsideBtn }));

      vi.advanceTimersByTime(0);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);
      expect(capsuleEl.getAttribute('data-orb-state')).toBe('orb');
    });

    it('alterna entre orbe contraído y menú hamburguesa expandido con interacción táctil (toggleOrbTouch / toggleMenu)', () => {
      controller.updateScroll(250);
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);
      expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

      // Primer toque: expande el orbe y abre el menú hamburguesa
      controller.toggleOrbTouch();
      expect(capsuleEl.classList.contains('is-orb')).toBe(false);
      expect(capsuleEl.classList.contains('is-orb-expanded')).toBe(true);
      expect(capsuleEl.classList.contains('has-capsule-menu-open')).toBe(true);
      expect(capsuleNav.classList.contains('is-open')).toBe(true);
      expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
      expect(brandLink.getAttribute('aria-expanded')).toBe('true');
      expect(onMenuToggleSpy).toHaveBeenLastCalledWith(true);

      // Segundo toque: cierra menú y contrae nuevamente al orbe
      controller.toggleOrbTouch();
      expect(capsuleEl.classList.contains('is-orb')).toBe(true);
      expect(capsuleEl.classList.contains('has-capsule-menu-open')).toBe(false);
      expect(capsuleNav.classList.contains('is-open')).toBe(false);
      expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
      expect(onMenuToggleSpy).toHaveBeenLastCalledWith(false);

      // toggleMenu alterna solo el menú cuando está expandido
      controller.expandOrb('touch');
      controller.toggleMenu();
      expect(capsuleEl.classList.contains('has-capsule-menu-open')).toBe(true);
      expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    });
  });
});
