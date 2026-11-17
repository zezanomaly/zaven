# Telemetry & Analytics Contract: Cinematic Scroll World

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Completed  
**Layer**: Client Analytics, Asynchronous Beacon Transport & Privacy Guardrails

---

## 1. Analytical Principles & Constraints

Conforme a la **Constitución de ZAVEN v1.3.0 (Principio IV)** y los requisitos **FR-022**, **FR-032** y **SC-001**:
1. **Zero Main Thread Blocking**: Todo envío de red debe realizarse de forma 100% asíncrona mediante `navigator.sendBeacon` o `fetch` con `keepalive: true` en `requestIdleCallback`. El tiempo de bloqueo del hilo de renderizado por telemetría debe ser exactamente **0 ms**.
2. **Zero PII Exposure**: Los eventos analíticos no deben contener correos, identificadores de base de datos numéricos (`product_id`), tokens de sesión o datos personales.
3. **Fail-Silent & Idempotent**: Los fallos de red en telemetría no deben lanzar excepciones visibles en la consola ni interrumpir la navegación del usuario (`SC-007`).

---

## 2. Event Schemas & Payloads

### 2.1. Evento `cta_click` (Botón Primario Hero)

Disparado inmediatamente al hacer clic o presionar Enter sobre el botón `"EXPLORAR PIEZAS"` del Hero.

```typescript
export interface CtaClickEventPayload {
  readonly event: 'cta_click';
  readonly cta_text: 'EXPLORAR PIEZAS';
  readonly cta_target: '#drop-activo';
  readonly section: 'hero';
  readonly timestamp: string; // ISO 8601 UTC string (ej. '2026-11-10T14:30:00.000Z')
}
```

#### JSON Schema
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "CtaClickEventPayload",
  "type": "object",
  "required": ["event", "cta_text", "cta_target", "section", "timestamp"],
  "additionalProperties": false,
  "properties": {
    "event": {
      "type": "string",
      "const": "cta_click"
    },
    "cta_text": {
      "type": "string",
      "const": "EXPLORAR PIEZAS"
    },
    "cta_target": {
      "type": "string",
      "const": "#drop-activo"
    },
    "section": {
      "type": "string",
      "const": "hero"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

---

### 2.2. Evento `scroll_depth` (Hitos de Profundidad)

Disparado una única vez por sesión/carga al cruzar los hitos del 25%, 50%, 75% y 100% de la experiencia vertical de la portada.

```typescript
export interface ScrollDepthEventPayload {
  readonly event: 'scroll_depth';
  readonly depth_milestone: 25 | 50 | 75 | 100;
  readonly active_scene: 'hero-cinematic' | 'tagline-reveal' | 'beneficios-showcase' | 'como-funciona-showcase' | 'document-flow';
  readonly timestamp: string; // ISO 8601 UTC string
}
```

#### JSON Schema
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ScrollDepthEventPayload",
  "type": "object",
  "required": ["event", "depth_milestone", "active_scene", "timestamp"],
  "additionalProperties": false,
  "properties": {
    "event": {
      "type": "string",
      "const": "scroll_depth"
    },
    "depth_milestone": {
      "type": "integer",
      "enum": [25, 50, 75, 100]
    },
    "active_scene": {
      "type": "string",
      "enum": [
        "hero-cinematic",
        "tagline-reveal",
        "beneficios-showcase",
        "como-funciona-showcase",
        "document-flow"
      ]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

---

## 3. Client Transport Protocol

```typescript
export function dispatchTelemetryEvent(payload: CtaClickEventPayload | ScrollDepthEventPayload): void {
  const url = '/api/v1/telemetry';
  const body = JSON.stringify(payload);

  // Intento 1: navigator.sendBeacon (Óptimo, off-thread)
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' });
    const success = navigator.sendBeacon(url, blob);
    if (success) return;
  }

  // Intento 2: fetch con keepalive en periodo de inactividad
  const sendFetch = () => {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      mode: 'same-origin',
    }).catch(() => {
      // Silencioso por diseño para no romper la UX
    });
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(sendFetch, { timeout: 2000 });
  } else {
    setTimeout(sendFetch, 0);
  }
}
```
