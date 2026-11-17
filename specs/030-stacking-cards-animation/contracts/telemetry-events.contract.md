# Telemetry & Analytics Contract: Stacking Cards Interaction

**Feature Branch**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)  
**Status**: Approved (Phase 1 Output)

---

## 1. Esquema de Eventos del DataLayer

La implementación de Stacking Cards preserva e integra los eventos existentes de telemetría a través de `window.dataLayer = window.dataLayer || [];` sin introducir dependencias externas ni afectar el rendimiento de desplazamiento.

### 1.1. Evento: `cta_click`
Se dispara cuando el usuario interactúa con los botones de conversión primarios dentro de las tarjetas apilables.

```typescript
export interface CtaClickEvent {
  event: 'cta_click';
  cta_id: 'final-primary-cta' | 'hero-cta-btn';
  cta_destination: '#drop-activo';
  cta_label: string;
  timestamp: string; // ISO 8601
}
```

### 1.2. Evento: `scroll_depth`
Registra el avance del usuario a través de los cuatro hitos estándar de la página.

```typescript
export interface ScrollDepthEvent {
  event: 'scroll_depth';
  depth_threshold: 25 | 50 | 75 | 100;
  timestamp: string; // ISO 8601
}
```

### 1.3. Evento: `stack_card_view` (Opcional, No Bloqueante)
Registra cuando una tarjeta específica de la pila alcanza el estado de primer plano activo.

```typescript
export interface StackCardViewEvent {
  event: 'stack_card_view';
  section_id: 'social-proof' | 'faq' | 'cta-stack';
  card_index: number;
  timestamp: string; // ISO 8601
}
```

---

## 2. Garantías de Rendimiento
- Ningún evento de telemetría puede ejecutarse en el bucle principal de scroll sin protección de `requestAnimationFrame` o despachador asíncrono pasivo (`{ passive: true }`).
- Los despachos al `dataLayer` no pueden arrojar excepciones ni detener el flujo si `window.dataLayer` no está inicializado.
