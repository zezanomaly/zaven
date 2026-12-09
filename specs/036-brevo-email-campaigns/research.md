# Investigación y Decisiones Arquitectónicas (Fase 0): Gestión de Campañas de Email Marketing con Brevo

**Feature Branch**: `036-brevo-email-campaigns`  
**Fecha**: 2026-12-02  
**Especificación**: [spec.md](spec.md)

Este documento consolida todas las decisiones técnicas de Fase 0 para integrar el módulo administrativo de campañas de email marketing de ZAVEN con Brevo API v3, resolviendo el `100%` de los puntos técnicos sin marcadores `NEEDS CLARIFICATION` pendientes.

---

## R-01: Cliente HTTP asíncrono tipado (`httpx.AsyncClient`) vs SDK síncrono `brevo-python`

- **Decision**: Implementar `backend/api/app/services/brevo_client.py` directamente sobre `httpx.AsyncClient` (ya presente en `backend/api/requirements.txt`: `httpx>=0.27,<0.29`) utilizando modelos Pydantic v2 congelados (`frozen=True`), cabecera `api-key: <ZAVEN_BREVO_API_KEY>`, timeouts acotados (`connect=5.0s`, `read=15.0s`) y política diferenciada de reintentos conforme a `FR-020`.
  - **Endpoints Brevo API v3 verificados**:
    - Plantillas activas: `GET /v3/smtp/templates?templateStatus=true&limit=100` (filtrando `isActive == true`).
    - Listas destinatarias: `GET /v3/contacts/lists?limit=50&offset=0` (extrayendo `id`, `name`, `uniqueSubscribers` / `totalSubscribers`).
    - Remitentes verificados: `GET /v3/senders` (filtrando `active == true` para exponer `id`, `name`, `email`).
    - Creación de campaña (Borrador o Programada): `POST /v3/emailCampaigns` con `name`, `subject`, `sender` (`{id}` / `{name, email}`), `templateId`, `recipients: {listIds: [list_id]}` y `scheduledAt` opcional en ISO 8601 con offset `-05:00` (`America/Bogota`). Sin `scheduledAt`, Brevo crea en `draft`; con `scheduledAt >= +300 s`, crea en `queued` (mapeado a `scheduled` / **Programada**).
    - Despacho inmediato: `POST /v3/emailCampaigns/{campaignId}/sendNow` (`204 No Content`).
    - Reconciliación y métricas detalladas: `GET /v3/emailCampaigns/{campaignId}` (estado y `statistics.globalStats`: `sent`, `delivered`, `uniqueViews`, `uniqueClicks`, `unsubscriptions`, `hardBounces`, `softBounces`).
    - Sincronización masiva idempotente por lotes: `POST /v3/contacts/import` con `jsonBody` de hasta `1.000` registros (`{"email": email, "attributes": {"NOMBRE": full_name or ""}}`), `listIds: [list_id]`, `updateExistingContacts: true`, `emailBlacklist: false`, `emptyContactsAttributes: false`.
    - Propagación de baja y supresión (`FR-019`): `PUT /v3/contacts/{urlencoded_email}` con `{"emailBlacklisted": true, "unlinkListIds": [...]}` para `unsubscribe_lead` y `DELETE /v3/contacts/{urlencoded_email}` (con fallback a `emailBlacklisted: true` y tratando `404` como éxito idempotente) para `anonymize_lead`.
  - **Política de reintentos (`FR-020`)**: Máximo `2` reintentos con espera exponencial (`1,0 s` y `3,0 s`, respetando `Retry-After` en `HTTP 429`) **únicamente** en operaciones seguras e idempotentes (`FR-002`, `FR-008`, `FR-009`, `FR-010`, `FR-019`). Cero (`0`) reintentos automáticos en `POST /v3/emailCampaigns` y `POST /v3/emailCampaigns/{campaignId}/sendNow`.
- **Rationale**: El cliente oficial `brevo-python` / `sib-api-v3-sdk` utiliza `urllib3` síncrono bloqueante (generado vía Swagger Codegen), lo que bloquearía el event loop asíncrono de FastAPI y `psycopg_pool`, incorporaría dependencias pesadas innecesarias y dificultaría garantizar la prohibición estricta de reintentos en operaciones no idempotentes (`FR-020`) y el saneamiento de credenciales/PII en excepciones (`FR-012`). Reutilizar `httpx` mantiene `0` dependencias nuevas (Principio III KISS/YAGNI) y permite pruebas de contrato deterministas con `httpx.MockTransport`.
- **Alternatives considered**:
  - `brevo-python` / `sib-api-v3-sdk`: descartado por I/O bloqueante, acoplamiento a modelos generados mutables y falta de control granular por operación sobre timeouts/reintentos.
  - `aiohttp`: descartado porque el repositorio ya estandariza `httpx` para Google OIDC (`backend/api/app/oauth.py`).

---

## R-02: Gobierno RBAC diferenciado `admin` vs `marketing` sobre OIDC + PKCE (`FR-001`)

- **Decision**: Extender `backend/api/app/config.py`, `oauth.py`, `security.py` y `routers/admin/auth.py` con soporte *fail-closed* para roles `admin` y `marketing` sin alterar ni debilitar la postura de seguridad de `require_admin`:
  - Nuevo ajuste en `Settings`: `marketing_allowed_emails: str = ""` (`ZAVEN_MARKETING_ALLOWED_EMAILS`) con propiedad normalizada `marketing_allowed_emails_set`.
  - Función pura `resolve_operator_role(email, admin_emails, marketing_emails, allowed_domain) -> Literal["admin", "marketing"] | None`:
    1. Si `allowed_domain` está configurado y el dominio del correo normalizado no coincide → `None` (`HTTP 403`).
    2. Si `email in admin_emails` → `"admin"` (prevalece aunque aparezca también en `marketing_emails`).
    3. Si `email in marketing_emails` → `"marketing"`.
    4. Cualquier otro caso → `None` (`HTTP 403`).
  - Extender `Actor(frozen=True)` con el atributo `role: Literal["admin", "marketing"] = "admin"`.
  - `require_admin` verifica explícitamente `actor.role == "admin"` (respondiendo `HTTP 403 Forbidden` y auditando el rechazo si un operador con rol exclusivo `marketing` intenta acceder a módulos administrativos ajenos).
  - Nueva dependencia `require_marketing_or_admin` aplicada a `/admin/v1/marketing/*` y a `GET /auth/me` (el cual devuelve `role: "admin" | "marketing"` en `AdminMeOut`). En `/auth/google/callback`, si `next` apunta al destino por defecto `/admin/dashboard` y el rol resuelto es `"marketing"`, se redirige a `/admin/marketing/campaigns`.
- **Rationale**: Al preservar `require_admin` estrictamente para `role == "admin"`, se obtiene aislamiento lateral *fail-closed* automático sobre el `100%` de los módulos existentes (`catalog`, `inventory`, `orders`, `people`, `ops`, `storefront`, `pages`) con cambios mínimos y auditables.
- **Alternatives considered**:
  - Tabla de roles en base de datos: descartada por contradecir `FR-001` (gobierno centralizado por variables seguras de servidor) y Principio III (YAGNI).
  - Compartir `ZAVEN_ADMIN_ALLOWED_EMAILS` sin diferenciación: descartada por incumplir el principio de mínimo privilegio de `FR-001`.

---

## R-03: Modelo híbrido de campañas, bloqueo `FOR UPDATE` (`FR-007`) y refresco con TTL de 5 minutos (`FR-008`, `FR-009`)

- **Decision**: Persistir el registro espejo en `zaven.email_campaigns` (`public_id` UUID, `brevo_campaign_id` `bigint UNIQUE`, `idempotency_key` `text UNIQUE`, máquina cerrada de `6` estados: `draft`, `scheduled`, `sending`, `sent`, `failed`, `cancelled`, conteos enteros no negativos y `last_reconciled_at timestamptz`).
  - **Mapeo canónico de estados de Brevo → ZAVEN**:
    - `draft` → `draft` (**Borrador**)
    - `queued` / `scheduled` con `scheduledAt` en el futuro → `scheduled` (**Programada**)
    - `inProcess` / `inReview` / `queued` tras `sendNow` o cumplido `scheduledAt` → `sending` (**Enviando**)
    - `sent` → `sent` (**Enviado**)
    - `suspended` → `failed` (**Fallida**)
    - `cancelled` / `cancelling` / `archive` (sin despacho) → `cancelled` (**Cancelada**)
  - **Prevención de envíos duplicados (`FR-007`)**: `POST /admin/v1/marketing/campaigns/{public_id}/send` adquiere bloqueo pesimista transaccional (`SELECT ... FROM zaven.email_campaigns WHERE public_id = %s FOR UPDATE`). Si `status <> 'draft'`, rechaza inmediatamente con `HTTP 409 Conflict` (`campaign_not_in_draft`) antes de llamar a Brevo. En "Crear y enviar", se exige `idempotency_key` única y, si `POST /v3/emailCampaigns` triunfa pero falla `POST /sendNow`, se confirma en PostgreSQL el registro en `status = 'draft'` retornando `partial_created = true` junto al `public_id` para habilitar recuperación directa mediante "Enviar ahora".
  - **Reconciliación en listado y detalle (`FR-008`, `FR-009`)**: Al consultar `GET /admin/v1/marketing/campaigns`, se reconcilian contra Brevo las campañas de la página en estado no terminal (`draft`, `scheduled`, `sending`) y se refrescan las métricas resumidas de las campañas en estado `sent` de esa página cuyo `last_reconciled_at IS NULL OR last_reconciled_at < now() - interval '5 minutes'`, persistiendo la instantánea actualizada. `GET /admin/v1/marketing/campaigns/{public_id}` ("Ver detalle") consulta siempre a Brevo en tiempo real y actualiza las métricas locales y `last_reconciled_at = now()`.
  - **Aritmética de tasas**: Las columnas de PostgreSQL almacenan únicamente conteos enteros `>= 0` (cumpliendo `schema_audit.sql` `A9_bad_type`, que prohíbe `float`/`real`/`double precision`). Las tasas (`tasa_entrega`, `tasa_apertura`, `tasa_clics`, `tasa_bajas`) se calculan en dominio con `Decimal` redondeado a `2` decimales (`0.00` cuando el denominador es `0`).
- **Rationale**: Garantiza consistencia ante concurrencia multi-operador, evita campañas huérfanas ante fallos parciales, muestra métricas reales al día siguiente en la tabla principal (`User Story 4`) y protege la cuota de API de Brevo (`60 req/min`).
- **Alternatives considered**:
  - Consultar Brevo sin persistencia local: descartado por imposibilitar bloqueo transaccional `FOR UPDATE`, auditoría de actor creador y recuperación controlada de "Crear y enviar".
  - Reconciliar solo estados no terminales en `FR-008`: descartado en Clarificación 5 porque dejaría congeladas en `0` las aperturas, clics y bajas de campañas `sent`.

---

## R-04: Sincronización asíncrona por lotes, segmentación por finalidad (`purpose`) y exclusión mutua en motor (`FR-010`)

- **Decision**: Modelar cada corrida en `zaven.brevo_sync_runs` con índice único parcial en PostgreSQL `ux_brevo_sync_runs_single_running ON zaven.brevo_sync_runs ((1)) WHERE status = 'running'` (Principio I: el motor impone máximo `1` corrida activa simultánea, mapeando `UniqueViolation` a `HTTP 409 Conflict`) y verificación transaccional del tope global de `3 corridas / 60 minutos` (`HTTP 429` con `Retry-After`).
  - La tarea asíncrona en segundo plano (`BackgroundTasks`) procesa suscriptores elegibles con cursor determinista `WHERE l.id > last_processed_lead_id ORDER BY l.id ASC LIMIT 1000`, filtrando estrictamente por `s.purpose` (`'brand_news'` por defecto, o `'launch_notification'` vinculado a un `collection_slug` publicado), `s.status = 'active'`, `s.confirmed_at IS NOT NULL`, `s.unsubscribed_at IS NULL`, `l.erased_at IS NULL` y `consent_policy_version` no vacía (más piso `ZAVEN_MIN_VALID_CONSENT_POLICY_VERSION` cuando esté configurado).
  - Por cada lote confirmado se actualiza atómicamente `batches_completed`, `contacts_synced` y `last_processed_lead_id`; si un lote falla tras los `2` reintentos de `FR-020`, la corrida cierra en `status = 'partial_failure'` conservando el avance exacto y permitiendo reanudar/reejecutar con `0` duplicados.
- **Rationale**: Cumple el principio de finalidad de la Ley 1581 de 2012 (Clarificación 1), alcanza `5.000` contactos en `5` lotes (`< 2 min`) y `50.000` en `50` lotes (`< 15 min`, `SC-003`) sin introducir infraestructura externa (Redis/Celery) innecesaria para un techo operativo de `3` corridas/hora.
- **Alternatives considered**:
  - Cola de workers externa (Celery + Redis): descartada por sobreingeniería para un volumen acotado a `3` corridas/hora (Principio III KISS/YAGNI).
  - Exportar cualquier suscripción `active` sin filtrar `purpose`: descartada en Clarificación 1 por incumplir el principio de finalidad de la Ley 1581.

---

## R-05: Receptor nativo Bearer de Webhooks (`FR-011`) y cola efímera cifrada AEAD (`FR-019`)

- **Decision**:
  - **Webhook entrante (`POST /v1/webhooks/brevo`)**:
    - Extrae IP real exclusivamente mediante `client_ip(request, trusted_proxies=settings.parsed_trusted_proxies)`.
    - Valida la cabecera nativa `Authorization: Bearer <ZAVEN_BREVO_WEBHOOK_SECRET>` mediante `hmac.compare_digest` (si el secreto no está configurado o no coincide → aplica limitador `30 fallos/min/IP`, registra asiento en `zaven.marketing_audit_events` y responde `HTTP 401`).
    - Aplica limitador de `300 req/min` a solicitudes autenticadas.
    - Valida la marca temporal del evento (`ts_event` / `ts_epoch` UTC): rechaza con `HTTP 422` marcas futuras anómalas `> 300 s`, mientras acepta reintentos diferidos de Brevo en el pasado y los compara contra `max(confirmed_at)` de las suscripciones del titular.
    - Si `event_ts < max_confirmed_at`: descarta de forma idempotente (`discarded_stale`) y audita con `lead_public_id` UUID.
    - Si `event == 'unsubscribed'`: ejecuta `zaven.unsubscribe_lead(public_id)`.
    - Si `event in ('hardBounce', 'hard_bounce', 'spam', 'complaint')`: ejecuta la nueva función `SECURITY DEFINER` `zaven.mark_lead_bounced(public_id)` (transiciona suscripciones `pending`/`active` a `status = 'bounced'`, limpia tokens pendientes y conserva intacta toda evidencia histórica de consentimiento).
    - Otros eventos informativos o correos inexistentes/anonimizados: responde `HTTP 200` idempotente sin filtrar PII.
  - **Propagación saliente (`FR-019`) para `unsubscribe_lead` y `anonymize_lead`**:
    - Antes de invocar `zaven.anonymize_lead` (o al ejecutar `zaven.unsubscribe_lead` público/admin), se lee el correo vigente en memoria, se confirma primero la transacción local en PostgreSQL (nunca bloqueando el derecho del titular por fallos externos) y se ordena de inmediato la baja/eliminación en Brevo (con hasta `2` reintentos `FR-020`).
    - Si Brevo permanece indisponible, se inserta en `zaven.brevo_propagation_outbox` guardando el correo exclusivamente cifrado con `cryptography.fernet.Fernet` (clave de `32` bytes derivada mediante `HKDF-SHA256` desde `ZAVEN_SESSION_SECRET`, dependencia `cryptography>=42,<43` ya instalada) en `encrypted_email bytea` (enmascarado también en `audit.change_log`). Al confirmar Brevo `2xx`/`404` en el reintento en segundo plano, se ejecuta `DELETE` físico inmediato de la fila.
    - **Estrategia dual de drenaje determinista**:
      1. **Barrera preflight pre-despacho / pre-sync (`SC-004`)**: Antes de `create_campaign`, `send_campaign_now` o `start_contacts_sync`, `marketing_service.py` ejecuta `drain_brevo_propagation_outbox(conn, brevo_client, batch_limit=100)` mediante `SELECT ... FROM zaven.brevo_propagation_outbox WHERE next_retry_at <= now() ORDER BY id ASC LIMIT 100 FOR UPDATE SKIP LOCKED`, borrando físicamente (`DELETE`) cada orden confirmada (`2xx`/`404`); si persisten bajas o anonimizaciones pendientes por caída activa de Brevo, el preflight bloquea el despacho comercial con `HTTP 503 brevo_outbox_pending` evitando enviar campañas a titulares ya dados de baja o anonimizados en ZAVEN.
      2. **Worker periódico supervisado en `lifespan` (`main.py`)**: Corrutina asíncrona en segundo plano controlada por `brevo_outbox_poll_seconds: int = 60` en `Settings` (desactivable con `0` en pruebas unitarias aisladas) que drena lotes vencidos con `FOR UPDATE SKIP LOCKED` y retroceso exponencial acotado (`min(3600, 30 * 2**attempts)` segundos), con cancelación limpia idempotente en el `finally` de `lifespan` (`task.cancel()` + `contextlib.suppress(asyncio.CancelledError)`), garantizando convergencia autónoma sin tráfico entrante ni brokers externos y cierre limpio en contenedores (Principio V).
- **Rationale**: Garantiza compatibilidad directa con webhooks nativos de Brevo sin proxies firmantes (Clarificación 3), mantiene higiene de entregabilidad usando el estado `bounced` nativo de `0005_leads` (Clarificación 4) y asegura `0` PII en texto claro tras `anonymize_lead` (`FR-012`, `FR-019`, `SC-007`).
- **Alternatives considered**:
  - Firma HMAC-SHA256 sobre cuerpo HTTP: descartada en Clarificación 3 por incompatibilidad nativa con Brevo.
  - Almacenar correo en claro en una tabla de cola post-anonimización: descartada por contradecir `FR-012`, `FR-019` y Ley 1581.

---

## R-06: Bitácora estructurada libre de PII (`FR-014`) e indicadores operativos internos (`FR-015`)

- **Decision**: Combinar los triggers `audit.tg_log_change` sobre tablas mutables de `zaven` (`email_campaigns`, `brevo_sync_runs`, `brevo_propagation_outbox`) con una tabla append-only `zaven.marketing_audit_events` protegida por `zaven.tg_prevent_mutation()` (registrada en `allow_no_audit_trigger` de `schema_audit.sql` igual que `inventory_movements`). Todos los asientos registran `occurred_at`, `actor`, `role`, `action`, `outcome`, `http_status`, identificadores UUID/numéricos de recurso permitidos (`campaign_public_id`, `brevo_campaign_id`, `template_id`, `list_id`, `sync_run_public_id`, `lead_public_id`) y metadatos saneados libres de correos o secretos. Exponer el resumen agregado en `GET /admin/v1/marketing/metrics` (`require_marketing_or_admin`) junto con logs estructurados `zaven.metrics`.
- **Rationale**: `audit.change_log` registra mutaciones exitosas de filas, pero `FR-014` exige auditar de forma inmutable también intentos rechazados (`401`, `403`, `409`, `422`, `429`) y eventos descartados de webhook.
- **Alternatives considered**:
  - Solo logging en stdout: descartado por no proveer inmutabilidad transaccional ni agregación fiable para `GET /admin/v1/marketing/metrics`.

---

## R-07: Arquitectura Frontend Astro 5, Accesibilidad WCAG 2.1 AA y Modo Demostración `zaven:demo:marketing:*` (`FR-016`, `FR-017`)

- **Decision**: Implementar la página `frontend/src/pages/admin/marketing/campaigns.astro` dentro de `AdminLayout.astro` (ocultando en navegación los módulos ajenos cuando `role === 'marketing'`, respaldado por `HTTP 403` en servidor) con componentes Astro dedicados (`CampaignFormModal.astro`, `CampaignStatsModal.astro`, `SyncContactsModal.astro`), lógica pura en TypeScript (`frontend/src/types/marketing.ts`, `frontend/src/lib/marketing-api.ts`, `frontend/src/lib/marketing-demo.ts`, `frontend/src/lib/marketing-campaigns-controller.ts`) y estilos modulares en `frontend/src/styles/components/marketing.css` importado en `@layer components` desde `global.css` (`40` líneas totales, `<= 80` constitucional).
  - **Accesibilidad y temas (`FR-016`)**: `4` estados visuales obligatorios (`loading`, `success`, `empty`, `error`), `aria-live="polite"`, `:focus-visible`, controles `>= 44x44 px` (`--min-touch-target`), contraste WCAG 2.1 AA, supresión de animaciones bajo `prefers-reduced-motion: reduce` y uso exclusivo de tokens semánticos `data-theme`.
  - **Modo Demostración (`FR-017`)**: Persistencia aislada en `sessionStorage` bajo `zaven:demo:marketing:campaigns`, `zaven:demo:marketing:sync_runs`, `zaven:demo:marketing:subscribers` y `zaven:demo:marketing:metrics` con semilla determinista (`6` campañas en los `6` estados, `3` plantillas activas, `2` listas destinatarias, `2` remitentes verificados, suscriptores simulados), integrado con el botón global "Restablecer datos demo" de `AdminLayout.astro` y `0` tráfico de red externo.
- **Rationale**: Mantiene coherencia exacta con el resto del backoffice Astro 5 + TypeScript sin dependencias externas nuevas y respeta todos los límites constitucionales de CSS y UX.
- **Alternatives considered**:
  - Incorporar React/Preact solo para el módulo de campañas: descartado por inconsistencia con el backoffice existente y sobrepeso de bundle.

---

## R-08: Estrategia TDD, verificación de contratos, drift de esquema y suite adversarial (`Principio II`, `QG-1`–`QG-7`)

- **Decision**: Organizar la verificación en cinco niveles:
  1. Unitarias puras (`pytest` en backend para `brevo_client.py`, cálculos `Decimal` de tasas, validación de zona horaria `America/Bogota` `+300 s`, cifrado/descifrado Fernet AEAD y resolución RBAC; `vitest` en frontend para `marketing-demo.ts`, fórmulas y validadores).
  2. Integración contra PostgreSQL 16 real (`marketing.test.py`, `webhooks_brevo.test.py`) probando concurrencia `FOR UPDATE` (`HTTP 409`), fallo parcial de "Crear y enviar", índice único `ux_brevo_sync_runs_single_running`, filtrado por `purpose`, webhook Bearer (`unsubscribed`, `hardBounce`, `spam`, reintentos diferidos y `discarded_stale`) y propagación `unsubscribe_lead`/`anonymize_lead` con outbox cifrado.
  3. Contrato OpenAPI (`backend/api/scripts/export_openapi.py --check`) y auditoría/drift SQL (`backend/db/audit/schema_audit.sql` con `0` errores/warnings + `scripts/check_drift.sh`).
  4. Suite adversarial (`tests/adversarial/test_brevo_campaigns_adversarial.py` con Hypothesis perfil `adversarial-ci` `>= 10.000` ejemplos y `fast-check` en frontend) + `mutmut` sobre módulos críticos (clasificado bajo taxonomía `(1)..(4)`).
  5. Documentación operativa verificable en `docs/admin/brevo-campaigns.md` con las `5` secciones obligatorias de `FR-018`.
- **Rationale**: Satisface de forma auditable todos los Quality Gates (`QG-1` a `QG-7`) de la Constitución v1.3.0.
- **Alternatives considered**:
  - Pruebas solo con mocks sin PostgreSQL real: descartado por incumplir Principio I y Principio II (los índices únicos parciales, triggers de inmutabilidad y bloqueos `FOR UPDATE` deben verificarse contra PostgreSQL 16 real).
