/**
 * Contratos de eventos de telemetría e instrumentación para el Storefront ZAVEN.
 * Feature: 026-immersive-scroll-header
 */

export interface CtaClickEventPayload {
  event: 'cta_click';
  cta_id: string;
  cta_destination: string;
  cta_label: string;
  timestamp: string;
}

export interface ScrollDepthEventPayload {
  event: 'scroll_depth';
  depth_threshold: 25 | 50 | 75 | 100;
  timestamp: string;
}

export type StorefrontTelemetryEvent = CtaClickEventPayload | ScrollDepthEventPayload;
