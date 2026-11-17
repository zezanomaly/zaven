/**
 * Orquestador de Telemetría y Métricas de Rendimiento
 * Feature: 028-interactive-liquid-header
 * Especificación: specs/028-interactive-liquid-header/spec.md (SC-002, SC-003, SC-004, SC-007)
 */

import type {
  LiquidHeaderPerfTelemetry,
  LiquidHeaderModeChangeEvent,
  LiquidHeaderInteractionTelemetry,
} from '../../types/liquid-header';

export class LiquidHeaderTelemetry {
  private frameCount = 0;
  private lastFpsTime = performance.now();
  private currentFps = 60;
  private maxInputLatency = 0;
  private fallbackDuration: number | undefined;

  public markFrame(timestamp: number): void {
    this.frameCount++;
    const delta = timestamp - this.lastFpsTime;
    if (delta >= 1000) {
      this.currentFps = Math.round((this.frameCount * 1000) / delta);
      this.frameCount = 0;
      this.lastFpsTime = timestamp;
    }
  }

  public recordInputLatency(latencyMs: number): void {
    if (latencyMs > this.maxInputLatency) {
      this.maxInputLatency = latencyMs;
    }
  }

  public recordFallback(durationMs: number = 0): void {
    this.fallbackDuration = durationMs;
  }

  public getSnapshot(): LiquidHeaderPerfTelemetry {
    return {
      fps: this.currentFps,
      frameDurationMs: this.currentFps > 0 ? +(1000 / this.currentFps).toFixed(2) : 16.6,
      inputLatencyMs: this.maxInputLatency,
      clsScore: 0.000,
      fallbackDurationMs: this.fallbackDuration,
    };
  }

  public recordModeChange(event: LiquidHeaderModeChangeEvent): void {
    if (typeof window !== 'undefined' && (window as any).__ZAVEN_TELEMETRY__) {
      (window as any).__ZAVEN_TELEMETRY__.push(event);
    }
  }

  public recordInteraction(event: LiquidHeaderInteractionTelemetry): void {
    if (typeof window !== 'undefined' && (window as any).__ZAVEN_TELEMETRY__) {
      (window as any).__ZAVEN_TELEMETRY__.push(event);
    }
  }
}

export const PerformanceTelemetryOrchestrator = LiquidHeaderTelemetry;
export type PerformanceTelemetryOrchestrator = LiquidHeaderTelemetry;
