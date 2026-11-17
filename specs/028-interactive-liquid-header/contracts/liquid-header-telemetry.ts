/**
 * Contratos de Telemetría y Métricas de Rendimiento para Header Líquido
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md
 */

import type { HeaderRuntimeMode, StorefrontTheme } from './liquid-header-types';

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
