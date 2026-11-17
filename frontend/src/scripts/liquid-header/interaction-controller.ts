/**
 * Controlador de Microinteracciones Hápticas, Cinemática e Inercia del Fluido
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md
 */

import { FLUID_CONFIG } from './fluid-shaders';

export interface RadialSplashData {
  x: number;
  y: number;
  maxRadiusPx: number;
  dropletCount: number;
  durationMs: number;
  reabsorptionTotalMs: number;
  startTime: number;
  newMassAmount: number; // Masa nueva inyectada por el clic
}

export interface ViscosityState {
  isAtRest: boolean;
  isDecelerating: boolean;
  apparentViscosity: number; // 0.0 a 1.0
  velocity: number;
}

export interface TurbulenceState {
  isActive: boolean;
  oscillationPx: number;
  sloshOffsetPx: number; // Desplazamiento lateral elástico por inercia
  startTime: number;
}

export interface InteractionControllerOptions {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  onPointerAction?: (type: string, data: any) => void;
  onWakeUp?: () => void;
}

export class InteractionController {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private onPointerAction?: (type: string, data: any) => void;
  private onWakeUp?: () => void;

  private pointerInside = false;
  private currentX = 0;
  private currentY = 0;
  private currentVx = 0;
  private currentVy = 0;
  private currentSpeed = 0;
  private accumulatedMass = 0;

  // Reposo viscoso con inercia prolongada
  private standstillTimer: ReturnType<typeof setTimeout> | null = null;
  private restTimer: ReturnType<typeof setTimeout> | null = null;
  private isDecelerating = false;
  private isAtRest = false;
  private apparentViscosity = 0.2;

  // Amortiguación perimetral en 150 ms
  private leaveDampingTimer: ReturnType<typeof setTimeout> | null = null;

  // Impulso radial y salpicaduras con masa nueva
  private activeSplashes: RadialSplashData[] = [];
  private activeImpulseCount = 0;

  // Pulsación sostenida / hold
  private isPointerDown = false;
  private holding = false;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private holdRelaxTimer: ReturnType<typeof setTimeout> | null = null;
  private holdTensionRadiusPx = 0;

  // Agitación inercial elástica por scroll (sloshing lateral)
  private turbulenceActive = false;
  private turbulenceOscillationPx = 0;
  private sloshVelocityX = 0;
  private sloshPositionX = 0;
  private scrollDampingTimer: ReturnType<typeof setTimeout> | null = null;
  private lastScrollSpeed = 0;

  // Listeners
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerLeave: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundTouchStart: (e: TouchEvent) => void;
  private boundTouchMove: (e: TouchEvent) => void;
  private boundTouchEnd: (e: TouchEvent) => void;

  constructor(options: InteractionControllerOptions) {
    this.container = options.container;
    this.canvas = options.canvas;
    this.onPointerAction = options.onPointerAction;
    this.onWakeUp = options.onWakeUp;

    this.boundPointerMove = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const vx = e.movementX || (x - this.currentX);
      const vy = e.movementY || (y - this.currentY);
      this.handlePointerMove(x, y, vx, vy);
    };

    this.boundPointerLeave = () => {
      this.handlePointerLeave();
    };

    this.boundPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('a') || target.closest('button')) {
        return; // Prioridad comercial
      }
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.handlePointerDown(x, y);
    };

    this.boundPointerUp = () => {
      this.handlePointerUp();
    };

    // Soporte táctil móvil (funciona con el dedo)
    this.boundTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        this.handlePointerDown(x, y);
      }
    };

    this.boundTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        const vx = x - this.currentX;
        const vy = y - this.currentY;
        this.handlePointerMove(x, y, vx, vy);
      }
    };

    this.boundTouchEnd = () => {
      this.handlePointerUp();
      this.handlePointerLeave();
    };

    this.attachEvents();
  }

  private attachEvents() {
    this.canvas.addEventListener('pointermove', this.boundPointerMove);
    this.canvas.addEventListener('pointerleave', this.boundPointerLeave);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);

    // Eventos táctiles para dispositivos móviles
    this.canvas.addEventListener('touchstart', this.boundTouchStart, { passive: true });
    this.canvas.addEventListener('touchmove', this.boundTouchMove, { passive: true });
    this.canvas.addEventListener('touchend', this.boundTouchEnd, { passive: true });
  }

  public handlePointerMove(x: number, y: number, vx: number, vy: number): void {
    this.onWakeUp?.(); // Despertar bucle si estaba dormido
    this.pointerInside = true;
    this.currentX = x;
    this.currentY = y;
    this.currentVx = vx;
    this.currentVy = vy;
    this.currentSpeed = Math.sqrt(vx * vx + vy * vy);

    // Comportamiento "Te sigue y se espesa":
    // Cuanto más rápido se mueve, más empuja y más masa se acumula bajo el cursor
    const speedFactor = Math.min(3.0, this.currentSpeed * 0.1);
    this.accumulatedMass = 1.0 + speedFactor * 1.5;

    if (this.leaveDampingTimer) {
      clearTimeout(this.leaveDampingTimer);
      this.leaveDampingTimer = null;
    }

    this.isDecelerating = false;
    this.isAtRest = false;
    this.apparentViscosity = Math.max(0.1, 0.45 - Math.min(0.35, this.currentSpeed * 0.04));

    if (this.standstillTimer) clearTimeout(this.standstillTimer);
    if (this.restTimer) clearTimeout(this.restTimer);

    // Umbral de inmovilidad: 200 ms inicia desaceleración gradual
    this.standstillTimer = setTimeout(() => {
      this.isDecelerating = true;
      this.apparentViscosity = 0.65;
    }, FLUID_CONFIG.standstillThresholdMs);

    // Reposo pleno viscoso a los 600 ms desde la inmovilidad
    this.restTimer = setTimeout(() => {
      this.isAtRest = true;
      this.isDecelerating = false;
      this.apparentViscosity = 1.0;
      this.currentSpeed = 0;
      this.currentVx = 0;
      this.currentVy = 0;
      this.accumulatedMass = 0;
    }, FLUID_CONFIG.standstillTotalRestMs);

    this.onPointerAction?.('move', {
      x,
      y,
      vx,
      vy,
      speed: this.currentSpeed,
      mass: this.accumulatedMass,
    });
  }

  public handlePointerLeave(): void {
    this.pointerInside = false;

    if (this.leaveDampingTimer) clearTimeout(this.leaveDampingTimer);

    const initialSpeed = this.currentSpeed;
    const startTime = Date.now();
    const duration = FLUID_CONFIG.boundaryDampingMs; // 150ms

    const stepDamp = () => {
      const elapsed = Date.now() - startTime;
      if (elapsed >= duration) {
        this.currentSpeed = 0;
        this.currentVx = 0;
        this.currentVy = 0;
        this.accumulatedMass = 0;
        this.leaveDampingTimer = null;
      } else {
        const remainingFactor = 1 - elapsed / duration;
        this.currentSpeed = initialSpeed * remainingFactor;
        this.leaveDampingTimer = setTimeout(stepDamp, 25);
      }
    };

    stepDamp();
    this.onPointerAction?.('leave', {});
  }

  public isPointerInside(): boolean {
    return this.pointerInside;
  }

  public getCurrentVelocity(): { vx: number; vy: number; speed: number; mass: number } {
    return {
      vx: this.currentVx,
      vy: this.currentVy,
      speed: this.currentSpeed,
      mass: this.accumulatedMass,
    };
  }

  public getViscosityState(): ViscosityState {
    return {
      isAtRest: this.isAtRest,
      isDecelerating: this.isDecelerating,
      apparentViscosity: this.apparentViscosity,
      velocity: this.currentSpeed,
    };
  }

  public triggerRadialImpulse(x: number, y: number): RadialSplashData {
    this.onWakeUp?.(); // Despertar bucle GPU

    // Salpica con masa nueva y 6-12 gotas metaball que se funden
    const splash: RadialSplashData = {
      x,
      y,
      maxRadiusPx: FLUID_CONFIG.radialImpulseRadiusPx,
      dropletCount: 8,
      durationMs: 400,
      reabsorptionTotalMs: FLUID_CONFIG.reabsorptionTotalMs,
      startTime: Date.now(),
      newMassAmount: 2.2, // Masa nueva inyectada por el impacto radial
    };

    this.activeSplashes.push(splash);
    this.activeImpulseCount++;

    setTimeout(() => {
      const idx = this.activeSplashes.indexOf(splash);
      if (idx !== -1) {
        this.activeSplashes.splice(idx, 1);
      }
      this.activeImpulseCount = Math.max(0, this.activeImpulseCount - 1);
    }, splash.reabsorptionTotalMs);

    this.onPointerAction?.('impulse', splash);
    return splash;
  }

  public isSplashActive(): boolean {
    return this.activeSplashes.length > 0;
  }

  public handlePointerDown(x: number, y: number): void {
    if (this.isPointerDown) return;
    this.isPointerDown = true;

    this.triggerRadialImpulse(x, y);

    if (this.holdTimer) clearTimeout(this.holdTimer);
    if (this.holdRelaxTimer) clearTimeout(this.holdRelaxTimer);

    // Micro-tensión sostenida sin ráfagas repetitivas
    this.holdTimer = setTimeout(() => {
      if (this.isPointerDown) {
        this.holding = true;
        this.holdTensionRadiusPx = FLUID_CONFIG.holdMicroTensionRadiusPx;
      }
    }, FLUID_CONFIG.holdRelaxationMs);
  }

  public handlePointerUp(): void {
    this.isPointerDown = false;
    this.holding = false;

    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }

    if (this.holdTensionRadiusPx > 0) {
      const startTension = this.holdTensionRadiusPx;
      const startTime = Date.now();
      const duration = FLUID_CONFIG.holdRelaxationMs;

      const stepRelax = () => {
        const elapsed = Date.now() - startTime;
        if (elapsed >= duration) {
          this.holdTensionRadiusPx = 0;
          this.holdRelaxTimer = null;
        } else {
          this.holdTensionRadiusPx = startTension * (1 - elapsed / duration);
          this.holdRelaxTimer = setTimeout(stepRelax, 30);
        }
      };

      stepRelax();
    }
  }

  public getActiveImpulseCount(): number {
    return this.activeImpulseCount;
  }

  public isHolding(): boolean {
    return this.holding;
  }

  public getHoldMicroTension(): { radiusPx: number } {
    return { radiusPx: this.holdTensionRadiusPx };
  }

  /**
   * Transferencia inercial de elasticidad de cápsula:
   * Al frenar o acelerar el scroll, transfiere inercia que desplaza el líquido hacia los lados.
   */
  public handleScrollImpulse(speedPxPerSec: number, accelerationPxPerSec2: number = 0): void {
    if (speedPxPerSec <= FLUID_CONFIG.scrollSpeedThresholdPxPerSec && Math.abs(accelerationPxPerSec2) < 400) {
      return;
    }

    this.onWakeUp?.(); // Despertar bucle GPU
    this.turbulenceActive = true;

    const normalizedSpeed = Math.min(2.0, speedPxPerSec / FLUID_CONFIG.scrollSpeedThresholdPxPerSec);
    this.turbulenceOscillationPx = Math.min(
      FLUID_CONFIG.scrollMaxOscillationPx,
      4.0 * normalizedSpeed
    );

    // Desplazamiento lateral elástico (slosh): inercia horizontal transmitida por frenada/aceleración
    const accelEffect = Math.max(-1.0, Math.min(1.0, accelerationPxPerSec2 / 1200));
    this.sloshVelocityX = accelEffect * 6.0;
    this.sloshPositionX = THREE_CLAMP(this.sloshPositionX + this.sloshVelocityX, -8, 8);

    if (this.scrollDampingTimer) clearTimeout(this.scrollDampingTimer);

    this.scrollDampingTimer = setTimeout(() => {
      this.turbulenceActive = false;
      this.turbulenceOscillationPx = 0;
      this.sloshPositionX = 0;
      this.sloshVelocityX = 0;
      this.scrollDampingTimer = null;
    }, FLUID_CONFIG.scrollDampingMs);

    this.onPointerAction?.('scrollTurbulence', {
      speedPxPerSec,
      oscillationPx: this.turbulenceOscillationPx,
      sloshOffsetPx: this.sloshPositionX,
    });
  }

  public getTurbulenceState(): TurbulenceState {
    return {
      isActive: this.turbulenceActive,
      oscillationPx: this.turbulenceOscillationPx,
      sloshOffsetPx: this.sloshPositionX,
      startTime: 0,
    };
  }

  /**
   * Determina si la simulación está totalmente asentada y puede dormirse
   */
  public isSettled(): boolean {
    return (
      !this.pointerInside &&
      this.currentSpeed === 0 &&
      this.activeSplashes.length === 0 &&
      !this.turbulenceActive &&
      this.holdTensionRadiusPx === 0 &&
      this.isAtRest
    );
  }

  public destroy(): void {
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerleave', this.boundPointerLeave);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('touchstart', this.boundTouchStart);
    this.canvas.removeEventListener('touchmove', this.boundTouchMove);
    this.canvas.removeEventListener('touchend', this.boundTouchEnd);
    window.removeEventListener('pointerup', this.boundPointerUp);

    if (this.standstillTimer) clearTimeout(this.standstillTimer);
    if (this.restTimer) clearTimeout(this.restTimer);
    if (this.leaveDampingTimer) clearTimeout(this.leaveDampingTimer);
    if (this.holdTimer) clearTimeout(this.holdTimer);
    if (this.holdRelaxTimer) clearTimeout(this.holdRelaxTimer);
    if (this.scrollDampingTimer) clearTimeout(this.scrollDampingTimer);
  }
}

function THREE_CLAMP(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}
