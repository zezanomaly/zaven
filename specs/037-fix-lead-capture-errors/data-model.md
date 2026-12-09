# Data Model: Corrección de Fallo y Manejo Diferenciado de Errores en "Únete al Acceso Prioritario"

**Feature**: `037-fix-lead-capture-errors`  
**Date**: 2026-12-06  
**Spec**: `specs/037-fix-lead-capture-errors/spec.md`

---

## 1. Entidades de Entrada y Dominio

### 1.1 Solicitud de Suscripción (`LeadIn` — API y Cliente)

Modelo de entrada inmutable (`frozen=True`, `extra="forbid"`).

| Campo | Tipo | Obligatorio | Reglas de Validación Cuantificadas (`FR-003`) |
|---|---|---|---|
| `email` | `string` | Sí | Normalización previa obligatoria (`trim` + minúsculas). Longitud `3..254` caracteres. Patrón `^[^@\s]+@[^@\s]+\.[^@\s]+$`. |
| `consent` | `boolean` | Sí | Estrictamente `true`. Valores `false`, nulos o ausentes son rechazados (`VALIDATION_ERROR`). |
| `purpose` | `enum` | Sí (default `launch_notification`) | Lista cerrada: `"launch_notification"` \| `"brand_news"`. |
| `collection_slug` | `string \| null` | Condicional | Patrón `^[a-z0-9]+(-[a-z0-9]+)*$`, longitud `1..80`. Obligatorio y existente en `zaven.collections (status='published')` si `purpose == "launch_notification"`. Obligatoriamente nulo/omitido si `purpose == "brand_news"`. |
| `source` | `string` | Sí | Patrón `^[a-z0-9_]{1,60}$` (longitud `1..60`). |
| `full_name` | `string \| null` | No | Máximo `120` caracteres tras recorte. |
| `website` | `string \| null` | No | Campo señuelo anti-spam (*honeypot*), máximo `200` caracteres. Cualquier valor no vacío dispara descarte silencioso (`FR-010`). |

---

### 1.2 Registro de Suscriptor (`zaven.leads` + `zaven.subscriptions`)

#### Cambios Aditivos en Esquema (Migración `0017_leads_confirmation_cooldown`)

Se mantienen intactas todas las restricciones existentes de `0005_leads.up.sql` y se añaden dos columnas de control de enfriamiento en `zaven.subscriptions`:

| Columna Nueva | Tipo PostgreSQL | Default / Restricción | Propósito |
|---|---|---|---|
| `last_confirmation_sent_at` | `timestamptz` | `NULL` | Marca temporal del último despacho de correo de confirmación programado dentro del ciclo pendiente actual (gobierna la ventana de enfriamiento de `15 minutos` de `FR-008`). |
| `confirmation_send_count` | `smallint` | `NOT NULL DEFAULT 0`, `CONSTRAINT ck_subscriptions_confirmation_send_count_bounds CHECK (confirmation_send_count BETWEEN 0 AND 3)` | Conteo acumulado de despachos de confirmación en la ventana vigente de `48 horas` (tope máximo `3` despachos, `FR-008`). |

> **Consistencia en migración**:
> - `0017_leads_confirmation_cooldown.up.sql` añade ambas columnas con `COMMENT ON COLUMN`, actualiza `zaven.register_lead` con `SECURITY DEFINER SET search_path = zaven, pg_temp` (Principio V), y conserva todos los `GRANT EXECUTE` existentes para `zaven_web`.
> - `0017_leads_confirmation_cooldown.down.sql` revierte las columnas y restaura la firma/cuerpo anterior (solo para entornos dev/test; en producción rige *forward-fix*).
> - Al confirmar (`zaven.confirm_subscription`), `confirmation_token_hash` y `confirmation_expires_at` se limpian y `confirmation_send_count` se reinicia a `0` (o queda inactivo al pasar a `active`).

---

## 2. Máquina de Estados del Ciclo de Vida (`FR-004`, `FR-008`, `FR-016`)

Todas las transiciones se ejecutan atómicamente dentro de `zaven.register_lead` con bloqueo de fila `FOR UPDATE` sobre `zaven.subscriptions` y manejo seguro de colisión concurrente sobre `zaven.leads`:

| Estado Previo del Correo | Condición de Detección | Transición Interna en PostgreSQL | Retorno Interno de `register_lead` | Despacho Asíncrono de Correo | Respuesta Externa (`FR-004`) |
|---|---|---|---|---|---|
| **1. Correo nuevo** | No existe en `zaven.leads` | Inserta `lead` + `subscription(status='pending', expires=now()+48h, last_sent=now(), count=1)` | `pending_confirmation` | Sí (asíncrono) | `202 Accepted` + mensaje neutro invariante |
| **2. Pendiente vigente (`< 48 h`) — en enfriamiento o tope** | `status='pending' AND confirmation_expires_at > now() AND ((last_confirmation_sent_at IS NOT NULL AND now() - last_confirmation_sent_at < interval '15 minutes') OR confirmation_send_count >= 3)` | No modifica token ni `confirmation_expires_at` | `pending_throttled` | **No** (suprimido por enfriamiento/tope) | `202 Accepted` + mensaje neutro invariante |
| **2b. Pendiente vigente (`< 48 h`) — enfriamiento vencido** | `status='pending' AND confirmation_expires_at > now() AND (last_confirmation_sent_at IS NULL OR now() - last_confirmation_sent_at >= interval '15 minutes') AND confirmation_send_count < 3` | Actualiza `confirmation_token_hash`, `last_confirmation_sent_at = now()`, `confirmation_send_count += 1`, **preserva `confirmation_expires_at` original** | `pending_confirmation` | Sí (asíncrono) | `202 Accepted` + mensaje neutro invariante |
| **3. Pendiente expirado (`> 48 h`)** | `status='pending' AND confirmation_expires_at <= now()` | Renueva `consent_given_at = now()`, nuevo `confirmation_token_hash`, `confirmation_expires_at = now() + 48h`, `last_confirmation_sent_at = now()`, `confirmation_send_count = 1` | `pending_confirmation` | Sí (asíncrono) | `202 Accepted` + mensaje neutro invariante |
| **4. Ya confirmado / activo** | `status='active'` | Sin modificación | `already_active` | **No** | `202 Accepted` + mensaje neutro invariante |
| **5. Dado de baja / rebotado** | `status IN ('unsubscribed', 'bounced')` | Reinicia a `status='pending'`, `unsubscribed_at=NULL`, `confirmed_at=NULL`, nueva evidencia de consentimiento, nuevo token, `confirmation_expires_at = now() + 48h`, `last_confirmation_sent_at = now()`, `confirmation_send_count = 1` | `pending_confirmation` | Sí (asíncrono) | `202 Accepted` + mensaje neutro invariante |
| **6. Previamente anonimizado (Ley 1581)** | Registro anterior tiene `erased_at IS NOT NULL` y `email` reemplazado por marcador anónimo | No colisiona con el registro histórico anonimizado; crea un registro nuevo independiente en `pending` (`48 h`, `count = 1`) | `pending_confirmation` | Sí (asíncrono) | `202 Accepted` + mensaje neutro invariante |

---

## 3. Taxonomía Cerrada de Errores (`FR-005`, `FR-006`, `FR-007`)

| Código Canónico Cerrado | HTTP en `/v1/leads` | Causa Operativa | Exposición de `details` Públicos | Mensaje Literal Exacto en UI |
|---|---|---|---|---|
| `VALIDATION_ERROR` | `422` (o `404` por colección no publicada) | Correo inválido, consentimiento falso/ausente, campo extra, `source`/`purpose`/`collection_slug` inválidos | **Prohibido (`null`/omitido)** | Correo inválido: `"Ingresa un correo electrónico válido."` / Consentimiento ausente: `"Debes aceptar la política de privacidad para suscribirte."` / Atributo no editable inválido: `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."` |
| `RATE_LIMITED` | `429` (+ `Retry-After`, `X-RateLimit-*`) | Más de `5 req/min` por conexión física o proxy confiable | **Prohibido** (sin interpolar `Retry-After` en texto) | `"Demasiados intentos seguidos. Intenta nuevamente en unos segundos."` |
| `TEMPORARY_UNAVAILABLE` | `503` / `500` / error de red / timeout `10 s` / JSON corrupto / categoría desconocida | Fallo síncrono de DB/pool/programación de correo, desconexión, timeout o código no mapeado (*fallback* obligatorio) | **Prohibido** | `"No podemos procesar tu solicitud en este momento. Intenta nuevamente en 5 minutos."` |

---

## 4. Evento Estructurado de Auditoría sin PII (`LeadAuditEvent` — `FR-009`)

Dataclass congelada (`frozen=True`) emitida por `backend/api/app/lead_audit.py` en formato JSON estructurado:

| Campo | Tipo | Valor / Regla |
|---|---|---|
| `actor_type` | `Literal["public_anonymous"]` | Siempre `"public_anonymous"`. |
| `actor_id` | `None` | Siempre `null` (sin sesión administrativa). |
| `origin` | `string` | Valor sanitizado de `source` si cumple `^[a-z0-9_]{1,60}$`; de lo contrario `"unknown"`. |
| `action` | `Literal["lead.subscribe", "lead.confirmation_dispatch"]` | Acción canónica ejecutada. |
| `error_code` | `Literal["TEMPORARY_UNAVAILABLE", "MAIL_DISPATCH_FAILED", "RATE_LIMITED", "HONEYPOT_TRIGGERED", "VALIDATION_ERROR"]` | Código cerrado de incidencia auditable en servidor. |
| `timestamp` | `string` | Marca temporal ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`). |

**Invariantes de privacidad (`FR-009`, Principio IV)**:
- Prohibido almacenar correo en texto claro, token de confirmación, contraseñas/credenciales o `request body` / cabeceras crudas.
- En fallos de despacho asíncrono (`MAIL_DISPATCH_FAILED`), se registra únicamente `attempt` (`1..3`) y el nombre de clase de excepción sanitizado (enmascarando `://user:***@`).

---

## 5. Modelo de Estado de Interfaz (`LeadFormState` — `FR-012`..`FR-015`)

```text
idle ──(submit válido)──► loading (botón deshabilitado, inFlight=true)
  ▲                          │
  │                          ├──(202 Accepted)────────────────────────► success (limpia email + consent, role="status", aria-live="polite")
  │                          │
  │                          └──(422/429/5xx/red/timeout 10s/corrupto)► error   (conserva email + consent, role="alert", aria-live="assertive")
  │                                                                        │
  └──(edición email/consent limpia error de validación; nuevo submit limpia aviso global)──┘
```
