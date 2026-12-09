# Phase 0 Research & Root-Cause Diagnosis: Corrección de Fallo y Manejo Diferenciado de Errores en "Únete al Acceso Prioritario"

**Feature**: `037-fix-lead-capture-errors`  
**Date**: 2026-12-06  
**Spec**: `specs/037-fix-lead-capture-errors/spec.md`  
**Constitution**: `.specify/memory/constitution.md` (v1.3.0)

---

## 1. Diagnóstico Exhaustivo de Causa Raíz en las 5 Etapas (`FR-001`)

Se auditó de extremo a extremo el flujo completo de captación de leads ("Únete al acceso prioritario") desde la interfaz pública (`FinalCtaSection.astro` → `LeadCaptureForm.astro` → `public-api.ts`) hasta el servicio y la base de datos (`leads.py` → `schemas_public.py` → `ratelimit.py` → `errors.py` → `mailer.py` → `0005_leads.up.sql`).

### 1.1 Artefactos Mínimos de Evidencia del Diagnóstico (`FR-001`)

| # | Etapa del Flujo | Frontera Exacta del Fallo | Condiciones Reproducibles de Disparo | Clasificación Verificada | Impacto |
|---|---|---|---|---|---|
| **D1 (Causa Raíz Primaria A)** | 1. Validación de entrada (Frontend → Backend) | `frontend/src/components/public/LeadCaptureForm.astro` (L128-135) + `frontend/src/types/storefront.ts` (L120-129) vs. `backend/api/app/schemas_public.py` (`LeadIn`, L107-126) | Cualquier visitante llena un correo válido, marca privacidad y envía el formulario "Únete al acceso prioritario". El cliente envía `{"consent_privacy_policy": true, ...}`, mientras `LeadIn` tiene `extra="forbid"` y exige `consent: bool`. | `422 Unprocessable Entity` (`extra_forbidden` + `missing`) traducido en UI a error genérico | **Bloqueo total (100% de envíos fallan)** |
| **D2 (Causa Raíz Primaria B)** | 1. Validación de entrada (Frontend → Backend) | `frontend/src/components/public/FinalCtaSection.astro` (L98-104) → `LeadCaptureForm.astro` (L131, L134) vs. `LeadIn._rules()` (L122-123) | En Home (`FinalCtaSection.astro`), `<LeadCaptureForm source="home_final_cta" />` se renderiza sin `collectionSlug`, pero `LeadCaptureForm.astro` hardcodea `purpose: 'launch_notification'` con `collection_slug: undefined`. `LeadIn._rules()` exige `collection_slug` obligatorio para `launch_notification`. | `422 Unprocessable Entity` (`collection_slug es obligatorio para launch_notification`) | **Bloqueo total en captación general sin colección** |
| **D3 (Defecto Secundario de Validación)** | 1. Validación de entrada (Backend) | `backend/api/app/schemas_public.py` (`LeadIn`, L108-110) | Visitante ingresa correo con espacios iniciales/finales (p. ej. `"  ana@example.com  "`). `LeadIn` no tiene normalización previa (`trim` + minúsculas) antes de evaluar `pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"`. | `422 Unprocessable Entity` indebido | Rechazo de correos legítimos con espacios |
| **D4 (Defecto Secundario de Callers Relacionados)** | 1. Validación de entrada (Otros callers de `registerLead`) | `frontend/src/components/public/UpcomingCollectionCard.astro` (L329-336) y `VariantSelector.astro` (L702-710) | Ambos envían `consent_privacy_policy` en lugar de `consent` (y `VariantSelector` envía `purpose: 'restock_notification'` y `sku` no admitidos por `LeadIn`). | `422 Unprocessable Entity` | Se corrige el tipo compartido `LeadIn` en `storefront.ts` y el payload de `LeadCaptureForm.astro` (y se alinea `UpcomingCollectionCard.astro` si comparte `LeadIn`, documentando explícitamente la frontera con restock para mantener el alcance) |
| **D5 (Brecha en Limitación de Tasa y Auditoría)** | 2. Limitación de tasa | `backend/api/app/routers/public/leads.py` (L47) + `backend/api/app/ratelimit.py` | Superar 5 req/min dispara `ApiError(429, "rate_limited")` correctamente con anti-spoofing (`parsed_trusted_proxies`), pero no emite evento estructurado de auditoría `RATE_LIMITED` (`FR-009`), ni incluye el código cerrado unificado para cliente. | `429 Too Many Requests` sin auditoría estructurada | Falta trazabilidad operativa (`FR-009`) y diferenciación en cliente (`FR-005`) |
| **D6 (Brecha de Enfriamiento y Concurrencia)** | 3. Persistencia | `backend/db/migrations/0005_leads.up.sql` (`zaven.register_lead`, L150-192) | Reenvío inmediato de un correo `pending` vigente (`< 48 h`) sobrescribe token, extiende expiración `+48 h` y reenvía correo sin límite (riesgo de *mail bombing*), incumpliendo `FR-008` (enfriamiento `15 min`, tope `3 despachos`, sin extender expiración original). | Falta control de enfriamiento / tope de despachos | Riesgo de abuso de correo y violación de `FR-008` |
| **D7 (Brecha de Fallo Parcial y Despacho Asíncrono)** | 4. Programación y despacho de confirmación | `backend/api/app/routers/public/leads.py` (L55-65) + `backend/api/app/mailer.py` (L54-59) | (a) `background.add_task(...)` se llama fuera de la transacción DB (si falla síncronamente la programación, el registro queda persistido sin rollback). (b) `SmtpMailer.send_confirmation` captura `Exception` solo con `log.exception(...)`, sin reintentos exponenciales (`1m / 5m / 15m`) ni evento de auditoría `MAIL_DISPATCH_FAILED` sin PII. | Fallo parcial no recuperable / sin auditoría | Incumplimiento de `FR-006`, `FR-008` y `FR-009` |
| **D8 (Causa Raíz Primaria C — Traducción de Errores y Fuga)** | 5. Traducción de errores (Backend y Cliente) | `backend/api/app/errors.py` (L355-362), `frontend/src/lib/public-api.ts` (L73-93, L136-141), `LeadCaptureForm.astro` (L111-150) | (a) `errors.py` L361 re-inyecta `body["error"]["details"] = details` en `RequestValidationError` sobre rutas públicas (expone nombres de campos/reglas internas, violando `FR-007`). (b) `publicApi.registerLead` lanza `new Error(msg)` perdiendo código/status/headers y sin timeout de `10 s`. (c) `LeadCaptureForm.astro` atrapa todo `catch` con un único mensaje genérico, usa `innerHTML` en vez de `textContent`, omite limpieza de avisos, foco de teclado, `role="alert"`/`role="status"` y texto neutro invariante. | Error genérico único + fuga de detalles internos + brechas WCAG 2.1 AA | Oculta la causa real al visitante e incumple `FR-003`..`FR-015` |

### 1.2 Verificación del Protocolo de Supuestos (`CHK032`)
El diagnóstico confirma que **ninguna de las causas raíz reside en los supuestos estables** (la ventana de `48 horas`, la cuota de `5 solicitudes/minuto` ni las suites base de los 7 flujos críticos). Por lo tanto, no se requiere enmienda constitucional ni modificación de dichos parámetros base.

---

## 2. Decisiones Técnicas de Diseño (Phase 0)

### Decisión 1: Contrato de Entrada Normalizado y Regla de Propósito en Cliente y Servidor
- **Decision**:
  - En backend (`backend/api/app/schemas_public.py`, `LeadIn`): mantener `extra="forbid"`, `consent: bool`, `source` (`^[a-z0-9_]{1,60}$`), `purpose: Literal["launch_notification", "brand_news"]` y `collection_slug` (`^[a-z0-9]+(-[a-z0-9]+)*$`, `1–80` chars); añadir `@field_validator("email", mode="before")` que ejecute `strip().lower()` antes de validar longitud (`3–254`) y patrón `^[^@\s]+@[^@\s]+\.[^@\s]+$`.
  - En frontend (`frontend/src/types/storefront.ts` y `LeadCaptureForm.astro`): corregir `LeadIn` al contrato real (`consent: boolean`, `purpose: 'launch_notification' | 'brand_news'`, `source: string`, `collection_slug?: string | null`, `website?: string | null`). En `LeadCaptureForm.astro`, derivar dinámicamente `purpose`: si `collectionSlug` está presente y no vacío → `purpose: 'launch_notification'` con `collection_slug: collectionSlug`; si no hay `collectionSlug` → `purpose: 'brand_news'` omitiendo `collection_slug`.
- **Rationale**: Elimina de raíz los errores `422` en el 100% de los formularios sin relajar `extra="forbid"` ni debilitar restricciones PostgreSQL (Principio I y III). Preserva compatibilidad total con las pruebas de contrato existentes (`leads.test.py` y `test_leads_abuse.py`).
- **Alternatives considered**:
  - *Aceptar alias `consent_privacy_policy` en backend*: Rechazado por Principio III (KISS/YAGNI y validación estricta sin deuda técnica) y porque `extra="forbid"` existe precisamente para detectar contratos desalineados.

### Decisión 2: Taxonomía Cerrada de Errores sin Fuga Interna y Compatibilidad con Contratos Existentes
- **Decision**:
  - En `/v1/leads`, toda respuesta de error pública se clasifica en la taxonomía cerrada:
    - `VALIDATION_ERROR` (HTTP `422` / `404` de colección no publicada) — sin `details` con nombres de campos ni restricciones de esquema (`FR-007`).
    - `RATE_LIMITED` (HTTP `429`, con cabecera `Retry-After` y `X-RateLimit-*`) — conservando `"error": "rate_limited"` y `"retry_after"` exigido por las pruebas adversariales existentes e incluyendo `"code": "RATE_LIMITED"` en el cuerpo para consumo unificado.
    - `TEMPORARY_UNAVAILABLE` (HTTP `503` / `500` ante fallo síncrono de DB, pool o programación de correo) — mensaje seguro sin trazas ni SQLSTATE.
  - En `backend/api/app/errors.py`, suprimir la re-inyección de `details` en `RequestValidationError` cuando la ruta pertenezca a la superficie pública de leads (`/v1/leads`) para cumplir `FR-007` sin romper las rutas administrativas (`/admin/v1/*`) ni otras rutas que consuman `details`.
  - En frontend (`frontend/src/lib/public-api.ts`), crear `PublicLeadApiError` con `category: 'VALIDATION_ERROR' | 'RATE_LIMITED' | 'TEMPORARY_UNAVAILABLE'` y una función pura `mapLeadErrorCategory(status, body)` cuyo *fallback* obligatorio ante cualquier código desconocido, error de red, *timeout* de `10 s` (`AbortController`) o JSON corrupto sea siempre `'TEMPORARY_UNAVAILABLE'`.
- **Rationale**: Garantiza 100% cumplimiento de `FR-005`, `FR-006`, `FR-007`, `FR-015` y cero regresiones en los 7 flujos críticos (`FR-011`).
- **Alternatives considered**:
  - *Cambiar globalmente el formato de error de toda la API FastAPI*: Rechazado porque rompería contratos OpenAPI de `/admin/v1/*` y `/v1/checkout/whatsapp` (violando `FR-011`).

### Decisión 3: Enfriamiento Anti-Abuso y Tope de Despachos en PostgreSQL (`0017_leads_confirmation_cooldown`)
- **Decision**:
  - Crear migración versionada aditiva `backend/db/migrations/0017_leads_confirmation_cooldown.up.sql` y `.down.sql` que agregue a `zaven.subscriptions`:
    - `last_confirmation_sent_at timestamptz`
    - `confirmation_send_count smallint NOT NULL DEFAULT 0` con restricción `ck_subscriptions_confirmation_send_count_bounds CHECK (confirmation_send_count BETWEEN 0 AND 3)`
  - Actualizar la función `SECURITY DEFINER` `zaven.register_lead(...)` (fijando `SET search_path = zaven, pg_temp` conforme al Principio V) para gobernar atómicamente los 5 estados del ciclo de vida (`FR-004`, `FR-008`, `FR-016`):
    1. **Nuevo / previamente anonimizado** (el registro anonimizado tiene email redactado, por lo que no colisiona en `uq_leads_email`): inserta `pending`, `confirmation_expires_at = now() + 48h`, `last_confirmation_sent_at = now()`, `confirmation_send_count = 1`, retorna `'pending_confirmation'`.
    2. **Pendiente vigente (`confirmation_expires_at > now()`)**:
       - Si `last_confirmation_sent_at IS NOT NULL AND now() - last_confirmation_sent_at < interval '15 minutes'` O `confirmation_send_count >= 3` → no modifica token ni expiración y retorna `'pending_throttled'` (no programa correo).
       - En caso contrario (`>= 15 min` y `confirmation_send_count < 3`) → actualiza `confirmation_token_hash`, `last_confirmation_sent_at = now()`, `confirmation_send_count = confirmation_send_count + 1`, **conservando intacto `confirmation_expires_at`**, y retorna `'pending_confirmation'`.
    3. **Pendiente expirado (`confirmation_expires_at <= now()`)** o **Dado de baja (`unsubscribed`)** o **`bounced`**: reinicia a `pending` con nueva evidencia de consentimiento, nuevo token, `confirmation_expires_at = now() + 48h`, `last_confirmation_sent_at = now()`, `confirmation_send_count = 1`, `unsubscribed_at = NULL`, y retorna `'pending_confirmation'`.
    4. **Ya confirmado/activo (`active`)**: no modifica nada y retorna `'already_active'`.
  - Reforzar la idempotencia concurrente (`FR-016`): envolver la resolución de identidad `zaven.leads` en un bucle corto seguro ante `ON CONFLICT DO NOTHING` + `SELECT` concurrente, manteniendo `SELECT ... FOR UPDATE` en `zaven.subscriptions`.
- **Rationale**: Cumple el Principio I (autoridad e integridad en PostgreSQL) y el Principio V (migraciones versionadas `NNNN_nombre.up/down.sql`, `SECURITY DEFINER` con `search_path = zaven, pg_temp`, cero lógica de estado crítica en frontend).
- **Alternatives considered**:
  - *Llevar el enfriamiento de 15 minutos en memoria Python (`dict`)*: Rechazado porque se pierde al reiniciar, falla con múltiples workers y viola el Principio I (reglas críticas en PostgreSQL).

### Decisión 4: Transaccionalidad ante Fallo Síncrono y Reintento Exponencial Asíncrono (`FR-006`, `FR-008`)
- **Decision**:
  - **Frontera síncrona (`< 200 ms`, Principio IV)**: Dentro del bloque `async with db.web(read_only=False) as conn:` de `POST /v1/leads`, ejecutar `zaven.register_lead(...)` y, si retorna `'pending_confirmation'`, validar disponibilidad del dispatcher y encolar la tarea asíncrona **antes** de salir del bloque transaccional. Si cualquier paso síncrono (persistencia o programación de la tarea) lanza excepción, el `async with` realiza `ROLLBACK` atómico automático, emite auditoría `TEMPORARY_UNAVAILABLE` (`FR-009`) y retorna HTTP `503` con código `TEMPORARY_UNAVAILABLE`.
  - **Frontera asíncrona (segundo plano)**: Implementar un envoltorio de despacho resiliente en `backend/api/app/mailer.py` (configurable con retrasos inyectables para pruebas unitarias rápidas; por defecto `60 s`, `300 s`, `900 s` = `1 min`, `5 min`, `15 min`, máximo `3 reintentos`) que, ante cada fallo del proveedor SMTP, emita el evento estructurado `MAIL_DISPATCH_FAILED` (`FR-009`, sin correo en claro, sin token ni credenciales) y reintente en segundo plano sin alterar la respuesta `202 Accepted` ya entregada al visitante.
- **Rationale**: Resuelve de forma limpia y constitucional la tensión `CHK020` / `CHK021`, garantiza `p95 < 200 ms` y paridad temporal `≤ 50 ms` (`SC-001`, `FR-004`).
- **Alternatives considered**:
  - *Envío síncrono SMTP antes de responder*: Rechazado porque viola directamente el Principio IV (`< 200 ms` y `BackgroundTasks`) y abre canal lateral temporal de enumeración.

### Decisión 5: Módulo Dedicado de Auditoría Estructurada sin PII (`FR-009`)
- **Decision**:
  - Crear un módulo ligero y puro `backend/api/app/lead_audit.py` que construya registros estructurados JSON congelados (`@dataclass(frozen=True)`) con exactamente los 6 campos obligatorios:
    - `actor_type`: `"public_anonymous"`
    - `actor_id`: `None` (`null` en JSON)
    - `origin`: origen sanitizado (`^[a-z0-9_]{1,60}$`) o `"unknown"`
    - `action`: `"lead.subscribe"` o `"lead.confirmation_dispatch"`
    - `error_code`: código cerrado (`TEMPORARY_UNAVAILABLE`, `MAIL_DISPATCH_FAILED`, `RATE_LIMITED`, `HONEYPOT_TRIGGERED`, `VALIDATION_ERROR`)
    - `timestamp`: ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`)
  - Emitir vía logger dedicado `zaven.leads.audit` garantizando por construcción que nunca reciba correo electrónico en claro, token de confirmación, contraseñas ni `request body` crudo, aplicando enmascaramiento de credenciales `://user:***@` en cualquier mensaje interno complementario.
- **Rationale**: Cumple Principio I (inmutabilidad `frozen=True`), Principio III (pureza y alta cohesión), Principio IV y Ley 1581 (cero PII/secretos en logs) y `FR-009` / `SC-004`.
- **Alternatives considered**:
  - *Escribir directo en `audit.change_log` usando rol `zaven_admin` desde ruta pública*: Rechazado porque la ruta pública opera bajo mínimo privilegio `zaven_web` (Principio V) y no debe elevar privilegios ni mezclar trazas de errores de validación/rate-limit con auditoría administrativa de cambios de tablas.

### Decisión 6: Controlador de Interfaz Puro, Seguro y Accesible WCAG 2.1 AA (`FR-012`..`FR-015`)
- **Decision**:
  - Extraer la lógica pura de validación, estado y traducción de errores del formulario público a un módulo TypeScript testeable con Vitest (`frontend/src/lib/lead-capture.ts`) y consumirlo desde `frontend/src/components/public/LeadCaptureForm.astro`:
    - 4 estados explícitos: `'idle' | 'loading' | 'success' | 'error'`.
    - Mensajes literales constantes congelados (`Object.freeze`) exactos de `FR-003`, `FR-004`, `FR-005` y `FR-006`.
    - Renderización segura mediante `textContent` (eliminando `innerHTML` sobre mensajes dinámicos para cumplir inmunidad mXSS del Principio IV).
    - Regiones vivas WCAG 2.1 AA: conmutar dinámicamente `role="alert"` + `aria-live="assertive"` en error y `role="status"` + `aria-live="polite"` en éxito; mover foco de teclado al primer control inválido (`email` o `consent`) en validación; conservar `:focus-visible`, área táctil `≥ 44×44 px` (`var(--min-touch-target)`), contraste `≥ 4.5:1` / `≥ 3:1` en temas claro y oscuro y `prefers-reduced-motion`.
    - Prevención de doble clic (`inFlight` flag + botón `disabled`) con reactivación en `finally` tras respuesta, error de red, respuesta corrupta o timeout `10 s`.
    - Limpieza de avisos de validación al evento `input`/`change` y limpieza de aviso global al nuevo `submit`.
- **Rationale**: Hace 100% verificable la capa de presentación con `vitest` + `fast-check` (`SC-005`, `SC-006`), elimina riesgos XSS y cumple `FR-012`–`FR-015` sin alterar el diseño visual ni los temas (`Out of Scope`).
- **Alternatives considered**:
  - *Dejar toda la lógica inline en el `<script>` de `LeadCaptureForm.astro`*: Rechazado porque dificulta pruebas unitarias y property-based con Vitest/fast-check (`SC-005`, `SC-006`).
