/**
 * Contratos de Tipos y Telemetría para Header Vivo con Cápsula de Cristal Líquido Interactivo
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md
 */

export type HeaderStage = 'floating' | 'condensing' | 'capsule';

export type OrbDisplayMode = 'resting' | 'orb' | 'expanded';

export type HeaderRuntimeMode = 'fluid-active' | 'respectful' | 'fallback';

export type StorefrontTheme = 'dark' | 'light';

export interface HeaderScrollState {
  scrollY: number;
  progress: number; // 0.00 a 1.00 normalizado
  stage: HeaderStage;
  scale: number; // 1.00 a 0.85
  capsuleOpacity: number; // 0.00 a 1.00
  isReversible: boolean;
  orbMode?: OrbDisplayMode;
  direction?: 'up' | 'down' | 'idle';
  isMenuOpen?: boolean;
}

export interface LiquidGlassCapsuleConfig {
  heightPx: 64;
  maxWidthPx: 840;
  topMarginPx: 16;
  borderRadiusPx: 32;
  refractionMaxShiftPx: 4;
  staticBackdropBlurPx: 30;
  staticOpacity: 0.85;
  canvasSlotAttribute: 'data-liquid-canvas-slot';
}

export interface CapsuleLayerTokens {
  headerFloatingZIndex: 40;
  headerScrolledZIndex: 45;
  mobileBackdropZIndex: 50;
  mobileDrawerZIndex: 60;
  localCanvasZIndex: 1;
  localRefractionZIndex: 2;
  localInteractiveZIndex: 3;
}

export interface FluidSimulationConfig {
  trailBaseWidthMinPx: 14;
  trailBaseWidthMaxPx: 20;
  trailDiffusionRadiusPx: 12;
  trailHalfLifeMs: 300;
  standstillThresholdMs: 200;
  standstillDecelerationMs: 400;
  standstillTotalRestMs: 600;
  radialImpulseRadiusPx: 48;
  dropletCountMin: 6;
  dropletCountMax: 12;
  dropletDurationMinMs: 350;
  dropletDurationMaxMs: 450;
  reabsorptionTotalMs: 600;
  holdMicroTensionRadiusPx: 8;
  holdRelaxationMs: 300;
  scrollSpeedThresholdPxPerSec: 800;
  scrollMaxOscillationPx: 8;
  scrollDampingMs: 450;
  boundaryDampingMs: 150;
}

export interface FluidThemePalette {
  theme: StorefrontTheme;
  baseColorHex: string;
  emissionColorHex: string;
  minContrastRatio: 4.5;
}

export interface DeviceAccessibilityProfile {
  prefersReducedMotion: boolean;
  isMobileOrCoarse: boolean;
  hasWebGL2Support: boolean;
  activeMode: HeaderRuntimeMode;
}

export interface FluidSimulationEngine {
  init(canvas: HTMLCanvasElement): boolean;
  onPointerMove(x: number, y: number, vx: number, vy: number): void;
  onPointerLeave(): void;
  onPointerDown(x: number, y: number): void;
  onPointerUp(): void;
  onScrollDelta(deltaY: number, speedPxPerSec: number): void;
  setTheme(theme: StorefrontTheme): void;
  pause(): void;
  resume(): void;
  destroy(): void;
}

export interface LiquidHeaderPerfTelemetry {
  fps: number; // Objetivo: >= 60 fps
  frameDurationMs: number; // Objetivo: <= 16.6 ms
  inputLatencyMs: number; // Objetivo: <= 16 ms (SC-002)
  clsScore: number; // Objetivo: 0.000 (SC-003)
  fallbackDurationMs?: number; // Objetivo: < 50 ms si aplica (SC-007)
}

export interface LiquidHeaderModeChangeEvent {
  timestamp: number;
  previousMode: HeaderRuntimeMode;
  newMode: HeaderRuntimeMode;
  reason: 'user-scroll' | 'media-query' | 'webgl-context-lost' | 'theme-toggle' | 'visibility-change';
}

export interface LiquidHeaderInteractionTelemetry {
  eventType: 'trail-injected' | 'standstill-reached' | 'radial-splash' | 'hold-activated' | 'scroll-turbulence';
  timestamp: number;
  durationMs?: number;
  intensity?: number;
}
