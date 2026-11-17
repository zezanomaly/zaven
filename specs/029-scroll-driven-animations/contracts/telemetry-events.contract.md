# Contract: Esquema de Telemetría y Eventos de Scroll

**Feature Branch**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)

---

## 1. Esquema de Eventos Analíticos

Los eventos de interacción analítica se despachan de manera asíncrona hacia `window.dataLayer` sin bloquear el hilo principal.

### 1.1. Evento: Clic en CTA Final (`cta_click`)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "FinalCtaClickEvent",
  "type": "object",
  "required": ["event", "cta_id", "cta_destination", "cta_label", "timestamp"],
  "properties": {
    "event": {
      "type": "string",
      "enum": ["cta_click"]
    },
    "cta_id": {
      "type": "string",
      "enum": ["final-primary-cta"]
    },
    "cta_destination": {
      "type": "string",
      "enum": ["#drop-activo"]
    },
    "cta_label": {
      "type": "string",
      "enum": ["Explorar colección"]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

---

### 1.2. Evento: Profundidad de Scroll (`scroll_depth`)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "ScrollDepthEvent",
  "type": "object",
  "required": ["event", "depth_threshold", "scene_reached", "timestamp"],
  "properties": {
    "event": {
      "type": "string",
      "enum": ["scroll_depth"]
    },
    "depth_threshold": {
      "type": "integer",
      "enum": [25, 50, 75, 100]
    },
    "scene_reached": {
      "type": "string",
      "enum": ["hero", "benefits", "drop-activo", "social-proof", "faq", "final-cta"]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

**Gobernanza de Privacidad**:
- Cero recolección de PII (datos personales, emails, nombres, IPs).
- El despacho utiliza `window.requestAnimationFrame` o `navigator.sendBeacon` para garantizar un tiempo de ejecución `< 2ms` por evento.
