// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { InteractionController } from '../scripts/liquid-header/interaction-controller';
import { FLUID_CONFIG, SHADER_CONSTANTS } from '../scripts/liquid-header/fluid-shaders';
import { SectionGlowController } from '../scripts/liquid-header/section-glow-controller';

describe('Feature 028 - User Story 2: Comportamiento Háptico del Fluido Viscoso, Metaballs y Refracción Óptica', () => {
  let container: HTMLElement;
  let canvas: HTMLCanvasElement;
  let controller: InteractionController;
  let wakeUpCalled = false;

  beforeEach(() => {
    vi.useFakeTimers();
    wakeUpCalled = false;

    container = document.createElement('div');
    container.id = 'liquid-capsule-container';
    container.style.width = '840px';
    container.style.height = '64px';

    canvas = document.createElement('canvas');
    canvas.width = 840;
    canvas.height = 64;
    container.appendChild(canvas);
    document.body.appendChild(container);

    controller = new InteractionController({
      container,
      canvas,
      onWakeUp: () => {
        wakeUpCalled = true;
      },
    });
  });

  afterEach(() => {
    controller.destroy();
    document.body.innerHTML = '';
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  describe('1. Te sigue y se espesa', () => {
    it('deposita líquido bajo el cursor y acumula mayor masa a mayor velocidad', () => {
      // Movimiento lento
      controller.handlePointerMove(100, 32, 2, 0);
      const slowMass = controller.getCurrentVelocity().mass;
      expect(slowMass).toBeGreaterThan(0);

      // Movimiento rápido: empuja y acumula más masa
      controller.handlePointerMove(150, 32, 25, 0);
      const fastMass = controller.getCurrentVelocity().mass;
      expect(fastMass).toBeGreaterThan(slowMass);
    });

    it('amortigua la velocidad en el contorno en exactamente 150ms ante la salida súbita del cursor', () => {
      controller.handlePointerMove(100, 32, 15, 0);
      expect(controller.getCurrentVelocity().speed).toBeGreaterThan(0);

      controller.handlePointerLeave();
      expect(controller.isPointerInside()).toBe(false);

      vi.advanceTimersByTime(75);
      const midVel = controller.getCurrentVelocity().speed;
      expect(midVel).toBeGreaterThan(0);

      vi.advanceTimersByTime(75);
      expect(controller.getCurrentVelocity().speed).toBe(0);
    });
  });

  describe('2. Forma gotas (Metaball)', () => {
    it('define umbral y anchura de borde metaball para fundir y estirar masas cercanas', () => {
      expect(SHADER_CONSTANTS.METABALL_THRESHOLD).toBe(0.28);
      expect(SHADER_CONSTANTS.METABALL_EDGE).toBe(0.04);
    });
  });

  describe('3. Es viscoso y tiene inercia', () => {
    it('inicia desaceleración a los 200ms y consolida reposo a los 600ms desde la detención', () => {
      controller.handlePointerMove(200, 32, 10, 0);

      vi.advanceTimersByTime(200);
      let state = controller.getViscosityState();
      expect(state.isDecelerating).toBe(true);
      expect(state.isAtRest).toBe(false);

      vi.advanceTimersByTime(200);
      state = controller.getViscosityState();
      expect(state.isDecelerating).toBe(true);
      expect(state.apparentViscosity).toBeGreaterThan(0.4);

      vi.advanceTimersByTime(200);
      state = controller.getViscosityState();
      expect(state.isAtRest).toBe(true);
      expect(state.apparentViscosity).toBe(1.0);
      expect(state.velocity).toBe(0);
    });
  });

  describe('4. Salpica al hacer clic y funciona con el dedo en móvil', () => {
    it('inyecta masa nueva en onda radial de 48px con 6-12 gotas y reabsorción en 600ms', () => {
      const splash = controller.triggerRadialImpulse(420, 32);

      expect(splash.maxRadiusPx).toBe(48);
      expect(splash.newMassAmount).toBeGreaterThan(0);
      expect(splash.dropletCount).toBeGreaterThanOrEqual(6);
      expect(splash.dropletCount).toBeLessThanOrEqual(12);
      expect(splash.durationMs).toBeGreaterThanOrEqual(350);
      expect(splash.durationMs).toBeLessThanOrEqual(450);
      expect(splash.reabsorptionTotalMs).toBe(600);

      vi.advanceTimersByTime(400);
      expect(controller.isSplashActive()).toBe(true);

      vi.advanceTimersByTime(200);
      expect(controller.isSplashActive()).toBe(false);
    });

    it('responde a eventos táctiles (touchstart) simulando el dedo en dispositivos móviles', () => {
      expect(wakeUpCalled).toBe(false);

      const touchEvent = new Event('touchstart') as any;
      touchEvent.touches = [{ clientX: 200, clientY: 30 }];
      canvas.dispatchEvent(touchEvent);

      expect(controller.getActiveImpulseCount()).toBe(1);
      expect(wakeUpCalled).toBe(true);
    });

    it('ante pulsación prolongada (hold) sostiene micro-tensión <= 8px sin ráfagas', () => {
      controller.handlePointerDown(420, 32);

      expect(controller.getActiveImpulseCount()).toBe(1);

      vi.advanceTimersByTime(350);
      expect(controller.isHolding()).toBe(true);
      expect(controller.getActiveImpulseCount()).toBe(1);

      const tension = controller.getHoldMicroTension();
      expect(tension.radiusPx).toBeLessThanOrEqual(8);
      expect(tension.radiusPx).toBeGreaterThan(0);

      controller.handlePointerUp();
      expect(controller.isHolding()).toBe(false);

      vi.advanceTimersByTime(300);
      expect(controller.getHoldMicroTension().radiusPx).toBe(0);
    });
  });

  describe('5. Se agita con el scroll (inercia elástica de cápsula)', () => {
    it('ignora velocidades bajas de scroll <= 800px/s', () => {
      controller.handleScrollImpulse(500);
      const turbulence = controller.getTurbulenceState();
      expect(turbulence.isActive).toBe(false);
      expect(turbulence.oscillationPx).toBe(0);
    });

    it('transfiere inercia y genera desplazamiento lateral elástico (slosh) al frenar o acelerar', () => {
      controller.handleScrollImpulse(1200, 800); // 1200 px/s con aceleración de 800 px/s^2

      let turbulence = controller.getTurbulenceState();
      expect(turbulence.isActive).toBe(true);
      expect(turbulence.oscillationPx).toBeGreaterThan(0);
      expect(turbulence.oscillationPx).toBeLessThanOrEqual(8);
      expect(Math.abs(turbulence.sloshOffsetPx)).toBeGreaterThan(0);

      vi.advanceTimersByTime(450);
      turbulence = controller.getTurbulenceState();
      expect(turbulence.isActive).toBe(false);
      expect(turbulence.oscillationPx).toBe(0);
      expect(turbulence.sloshOffsetPx).toBe(0);
    });
  });

  describe('6. Cambia de color con la sección (data-glow) y adaptabilidad de contraste', () => {
    it('extrae data-glow de la sección visible y calcula factor de oscurecimiento en secciones claras', () => {
      const section = document.createElement('section');
      section.id = 'glow-test-section';
      section.setAttribute('data-glow', '#FF5500');
      document.body.appendChild(section);

      // Simular muestreo en elementFromPoint
      document.elementFromPoint = vi.fn().mockReturnValue(section);

      let detectedGlow = '';
      const glowCtrl = new SectionGlowController({
        onGlowChange: (state) => {
          detectedGlow = state.glowColorHex;
        },
      });

      glowCtrl.sampleActiveSection();
      expect(detectedGlow).toBe('#FF5500');

      glowCtrl.destroy();
    });

    it('adapta el contraste de texto y atributos de tema cuando la sección activa es clara u oscura', () => {
      const darkSection = document.createElement('section');
      darkSection.id = 'dark-section';
      darkSection.setAttribute('data-glow', '#EF4B23');
      darkSection.setAttribute('data-bar', 'dark');

      const lightSection = document.createElement('section');
      lightSection.id = 'light-section';
      lightSection.setAttribute('data-glow', '#B83A1B');
      lightSection.setAttribute('data-bar', 'light');

      let lastState: any = null;
      const glowCtrl = new SectionGlowController({
        onGlowChange: (state) => {
          lastState = state;
        },
      });

      // 1. Muestreo de sección oscura: contraste para fondos oscuros
      document.elementFromPoint = vi.fn().mockReturnValue(darkSection);
      glowCtrl.sampleActiveSection();
      expect(lastState?.glowColorHex).toBe('#EF4B23');
      expect(lastState?.darkenFactor).toBe(0.0);
      expect(lastState?.isLightSection).toBe(false);

      // 1b. Incluso si el documento global tiene data-theme='light', una sección oscura debe reportar isLightSection=false y darkenFactor=0.0
      document.documentElement.setAttribute('data-theme', 'light');
      glowCtrl.sampleActiveSection();
      expect(lastState?.isLightSection).toBe(false);
      expect(lastState?.darkenFactor).toBe(0.0);
      document.documentElement.removeAttribute('data-theme');

      // 2. Muestreo de sección clara: eleva factor de oscurecimiento para texto oscuro legible
      document.elementFromPoint = vi.fn().mockReturnValue(lightSection);
      glowCtrl.sampleActiveSection();
      expect(lastState?.glowColorHex).toBe('#B83A1B');
      expect(lastState?.darkenFactor).toBeGreaterThan(0.2);
      expect(lastState?.isLightSection).toBe(true);

      // 3. Muestreo colorimétrico dinámico (ej. DropGallery con fondo #0D0C0B sin data-bar)
      const colorimetricDarkSection = document.createElement('section');
      colorimetricDarkSection.id = 'colorimetric-dark';
      colorimetricDarkSection.setAttribute('data-glow', '#F5B041');
      colorimetricDarkSection.style.backgroundColor = 'rgb(13, 12, 11)';
      document.body.appendChild(colorimetricDarkSection);

      document.elementFromPoint = vi.fn().mockReturnValue(colorimetricDarkSection);
      glowCtrl.sampleActiveSection();
      expect(lastState?.glowColorHex).toBe('#F5B041');
      expect(lastState?.isLightSection).toBe(false);
      expect(lastState?.darkenFactor).toBe(0.0);

      glowCtrl.destroy();
      document.body.removeChild(colorimetricDarkSection);
    });

    it('re-muestrea inmediatamente con sampleActiveSection(true) al conmutar data-theme incluso con transición CSS activa', () => {
      const adaptiveSection = document.createElement('section');
      adaptiveSection.id = 'adaptive-section';
      adaptiveSection.setAttribute('data-glow', '#EF4B23');
      adaptiveSection.style.transition = 'background-color 300ms ease';
      adaptiveSection.style.backgroundColor = 'rgb(243, 238, 229)'; // #F3EEE5 (zona clara)
      document.body.appendChild(adaptiveSection);

      let lastState: any = null;
      const glowCtrl = new SectionGlowController({
        onGlowChange: (state) => {
          lastState = state;
        },
      });

      document.elementFromPoint = vi.fn().mockReturnValue(adaptiveSection);
      document.documentElement.setAttribute('data-theme', 'light');
      glowCtrl.sampleActiveSection(true);
      expect(lastState?.isLightSection).toBe(true);
      expect(lastState?.darkenFactor).toBeGreaterThan(0.2);

      // Conmutación de tema a oscuro: el fondo cambia inmediatamente sin quedar retenido por transición CSS
      document.documentElement.setAttribute('data-theme', 'dark');
      adaptiveSection.style.backgroundColor = 'rgb(17, 17, 16)'; // #111110 (zona oscura)
      glowCtrl.sampleActiveSection(true);
      expect(lastState?.isLightSection).toBe(false);
      expect(lastState?.darkenFactor).toBe(0.0);

      // Vuelta a tema claro
      document.documentElement.setAttribute('data-theme', 'light');
      adaptiveSection.style.backgroundColor = 'rgb(243, 238, 229)';
      glowCtrl.sampleActiveSection(true);
      expect(lastState?.isLightSection).toBe(true);
      expect(lastState?.darkenFactor).toBeGreaterThan(0.2);

      glowCtrl.destroy();
      document.body.removeChild(adaptiveSection);
      document.documentElement.removeAttribute('data-theme');
    });

    it('no conmuta prematuramente a tema oscuro cuando una sección oscura apenas asoma en el borde inferior (y=48..72)', () => {
      const lightSection = document.createElement('section');
      lightSection.id = 'como-funciona-showcase';
      lightSection.setAttribute('data-glow', '#EF4B23');
      lightSection.setAttribute('data-bar', 'light');
      lightSection.style.backgroundColor = 'rgb(243, 238, 229)';
      lightSection.getBoundingClientRect = () =>
        ({ top: 0, bottom: 65, left: 0, right: 1280, width: 1280, height: 65, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

      const dropSection = document.createElement('section');
      dropSection.id = 'drop-activo';
      dropSection.setAttribute('data-glow', '#F5B041');
      dropSection.setAttribute('data-bar', 'dark');
      dropSection.style.backgroundColor = 'rgb(13, 12, 11)';
      dropSection.getBoundingClientRect = () =>
        ({ top: 65, bottom: 900, left: 0, right: 1280, width: 1280, height: 835, x: 0, y: 65, toJSON: () => {} }) as DOMRect;

      document.body.appendChild(lightSection);
      document.body.appendChild(dropSection);

      let lastState: any = null;
      const glowCtrl = new SectionGlowController({
        onGlowChange: (state) => {
          lastState = state;
        },
      });

      glowCtrl.sampleActiveSection(true);
      expect(lastState?.isLightSection).toBe(true);
      expect(lastState?.darkenFactor).toBeGreaterThan(0.2);

      glowCtrl.destroy();
      document.body.removeChild(lightSection);
      document.body.removeChild(dropSection);
    });

    it('ignora fondos casi transparentes (alpha < 0.15) en hijos y escala al ancestro sólido', () => {
      const wrapper = document.createElement('div');
      wrapper.style.backgroundColor = 'rgb(243, 238, 229)';

      const ghostOverlay = document.createElement('section');
      ghostOverlay.id = 'ghost-child-section';
      ghostOverlay.setAttribute('data-glow', '#C83610');
      ghostOverlay.style.backgroundColor = 'rgba(17, 17, 16, 0.05)';
      ghostOverlay.getBoundingClientRect = () =>
        ({ top: 0, bottom: 600, left: 0, right: 1280, width: 1280, height: 600, x: 0, y: 0, toJSON: () => {} }) as DOMRect;

      wrapper.appendChild(ghostOverlay);
      document.body.appendChild(wrapper);

      let lastState: any = null;
      const glowCtrl = new SectionGlowController({
        onGlowChange: (state) => {
          lastState = state;
        },
      });

      document.elementFromPoint = vi.fn().mockReturnValue(ghostOverlay);
      glowCtrl.sampleActiveSection(true);
      expect(lastState?.isLightSection).toBe(true);
      expect(lastState?.darkenFactor).toBeGreaterThan(0.2);

      glowCtrl.destroy();
      document.body.removeChild(wrapper);
    });
  });

  describe('7. Iluminación como líquido (normales 3D, brillo especular y tornasolado)', () => {
    it('garantiza distorsión espacial máxima acotada a 4px y exponente especular definido', () => {
      expect(SHADER_CONSTANTS.MAX_REFRACTION_SHIFT_PX).toBe(4);
      expect(SHADER_CONSTANTS.IOR_SUBTLE).toBeCloseTo(1.08, 2);
      expect(SHADER_CONSTANTS.SPECULAR_POWER).toBe(28.0);
    });
  });

  describe('8. Se duerme solo (0 consumo de CPU al asentarse)', () => {
    it('identifica cuando el fluido está completamente en reposo y puede detener el bucle', () => {
      controller.handlePointerMove(100, 32, 10, 0);
      expect(controller.isSettled()).toBe(false);

      controller.handlePointerLeave();
      vi.advanceTimersByTime(650);

      expect(controller.isSettled()).toBe(true);
    });
  });
});
