---

description: "Lista ejecutable de tareas ordenada por dependencias e historias de usuario para 036-brevo-email-campaigns"
---

# Tasks: Gestión de Campañas de Email Marketing desde el Panel de Administración de ZAVEN

**Input**: Documentos de diseño en `/specs/036-brevo-email-campaigns/`  
**Prerequisites**: `plan.md` (requerido), `spec.md` (requerido), `research.md`, `data-model.md`, `contracts/` (`admin-marketing-api.yaml`, `public-brevo-webhook-api.yaml`), `quickstart.md`

**Tests (Obligatorios por Constitución ZAVEN `v1.3.0` — Principio II TDD y Quality Gates `QG-1`–`QG-7`)**: Todas las fases fundacionales y de historias de usuario siguen estrictamente el ciclo **Red → Green → Refactor**. Las pruebas DEBEN escribirse primero y fallar por la causa esperada antes de implementar el código productivo.

**Organization**: Tareas agrupadas por Historia de Usuario (`US1`–`US5`) en orden de prioridad (`P1`, `P1`, `P2`, `P2`, `P3`) para habilitar implementación, validación e incremento de valor independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas).
- **[Story]**: Historia de usuario asociada (`[US1]` a `[US5]`); se omite en Setup, Foundational y Polish.
- Todas las tareas especifican rutas exactas del repositorio y citan literalmente las restricciones de `data-model.md` y `contracts/`.

## Path Conventions

- **Base de datos**: `backend/db/migrations/` y `backend/db/audit/`
- **Backend API**: `backend/api/app/` y `backend/api/openapi.json`
- **Frontend Backoffice**: `frontend/src/`
- **Pruebas adversariales**: `tests/adversarial/`
- **Documentación operativa**: `docs/admin/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Crear y aplicar la migración versionada PostgreSQL 16 (`0016_brevo_email_campaigns`), validar cero errores/warnings en `schema_audit.sql` y `check_drift.sh`, declarar contratos TypeScript inmutables y registrar los estilos modulares semánticos respetando el tope constitucional de `global.css`.

- [X] T001 Create versioned PostgreSQL 16 migration in `backend/db/migrations/0016_brevo_email_campaigns.up.sql` defining: `zaven.email_campaigns` (`id bigint GENERATED ALWAYS AS IDENTITY` `pk_email_campaigns`, `public_id uuid NOT NULL DEFAULT gen_random_uuid()` `uq_email_campaigns_public_id`, `brevo_campaign_id bigint NOT NULL` `uq_email_campaigns_brevo_campaign_id` `CHECK (brevo_campaign_id > 0)`, `idempotency_key text NULL` `uq_email_campaigns_idempotency_key` `CHECK (idempotency_key IS NULL OR idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$')`, `name text NOT NULL` `CHECK (char_length(btrim(name)) BETWEEN 3 AND 120 AND name !~ '[\x00-\x1F\x7F]')`, `subject text NOT NULL` `CHECK (char_length(btrim(subject)) BETWEEN 3 AND 150 AND subject !~ '[\x00-\x1F\x7F\r\n]')`, `template_id bigint NOT NULL CHECK (template_id > 0)`, `list_id bigint NOT NULL CHECK (list_id > 0)`, `sender_id bigint NOT NULL CHECK (sender_id > 0)`, `sender_email text NOT NULL` `CHECK (char_length(sender_email) <= 254 AND sender_email = lower(sender_email) AND sender_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')`, `sender_name text NOT NULL CHECK (char_length(btrim(sender_name)) BETWEEN 2 AND 80)`, `status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled'))`, `scheduled_at timestamptz NULL` with `CHECK (status <> 'scheduled' OR scheduled_at IS NOT NULL)`, non-negative integer counts `recipients_count`, `sent_count`, `delivered_count`, `unique_opens_count`, `unique_clicks_count`, `unsubscriptions_count`, `hard_bounces_count`, `soft_bounces_count` (`>= 0`), `failure_reason text NULL CHECK (failure_reason IS NULL OR char_length(failure_reason) <= 500)`, `created_by text NOT NULL`, `dispatched_at timestamptz NULL`, `completed_at timestamptz NULL`, `last_reconciled_at timestamptz NULL`, `created_at`, `updated_at`, indexes `ix_email_campaigns_created_at_desc` and partial `ix_email_campaigns_reconcile`, and triggers `trg_email_campaigns_before_update_set_updated_at`, `trg_email_campaigns_before_update_immutable`, `trg_email_campaigns_before_delete_prevent` executing `zaven.tg_prevent_mutation()`, and `trg_email_campaigns_after_change_audit` executing `audit.tg_log_change('id')`); `zaven.brevo_sync_runs` (`id`, `public_id uuid NOT NULL DEFAULT gen_random_uuid()` `uq_brevo_sync_runs_public_id`, `list_id bigint NOT NULL CHECK (list_id > 0)`, `purpose text NOT NULL DEFAULT 'brand_news' CHECK (purpose IN ('brand_news', 'launch_notification'))`, `collection_id bigint NULL` `fk_brevo_sync_runs_collection_id REFERENCES zaven.collections(id) ON DELETE RESTRICT` with `ck_brevo_sync_runs_purpose_collection`, `status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'partial_failure', 'failed'))`, non-negative integer counts `total_eligible`, `batches_completed`, `batches_total`, `contacts_synced`, `contacts_excluded`, `contacts_failed`, `last_processed_lead_id bigint NOT NULL DEFAULT 0 CHECK (last_processed_lead_id >= 0)`, `duration_ms bigint NULL CHECK (duration_ms IS NULL OR duration_ms >= 0)`, `error_summary text NULL CHECK (error_summary IS NULL OR char_length(error_summary) <= 500)`, `initiated_by text NOT NULL`, `started_at timestamptz NOT NULL DEFAULT now()`, `finished_at timestamptz NULL` with `CHECK (status = 'running' OR finished_at IS NOT NULL)`, indexes `ux_brevo_sync_runs_single_running ON zaven.brevo_sync_runs ((1)) WHERE status = 'running'`, non-partial `ix_brevo_sync_runs_collection_id`, and `ix_brevo_sync_runs_started_at_desc`, plus triggers); `zaven.brevo_propagation_outbox` (`id`, `lead_public_id uuid NOT NULL`, `operation text NOT NULL CHECK (operation IN ('unsubscribe', 'anonymize'))`, `encrypted_email bytea NOT NULL CHECK (octet_length(encrypted_email) > 0)`, `attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)`, `last_error text NULL CHECK (last_error IS NULL OR char_length(last_error) <= 300)`, `next_retry_at timestamptz NOT NULL DEFAULT now()`, `ux_brevo_propagation_outbox_lead_op`, `ix_brevo_propagation_outbox_next_retry_at`, and `audit.tg_log_change('id', 'encrypted_email')`); append-only `zaven.marketing_audit_events` (`occurred_at timestamptz NOT NULL DEFAULT now()`, `actor text NOT NULL`, `role text NOT NULL CHECK (role IN ('admin', 'marketing', 'webhook', 'public', 'anonymous'))`, `action text NOT NULL CHECK (char_length(btrim(action)) BETWEEN 3 AND 64)`, `outcome text NOT NULL CHECK (outcome IN ('succeeded', 'rejected_validation', 'rejected_conflict', 'rejected_rate_limit', 'rejected_auth', 'rejected_forbidden', 'discarded_stale', 'queued_retry', 'provider_error'))`, `http_status smallint NOT NULL CHECK (http_status BETWEEN 100 AND 599)`, optional `campaign_public_id`, `brevo_campaign_id`, `template_id`, `list_id`, `sync_run_public_id`, `lead_public_id`, `details jsonb NOT NULL DEFAULT '{}'::jsonb`, `created_at`, and `tg_prevent_mutation()` triggers); `SECURITY DEFINER` function `zaven.mark_lead_bounced(p_lead_public_id uuid) RETURNS integer` (`SET search_path = pg_catalog, zaven, pg_temp`); Spanish `COMMENT ON`; `REVOKE ALL ... FROM PUBLIC` and minimal `GRANT`s; and add `'marketing_audit_events'` to `allow_no_audit_trigger` in `backend/db/audit/schema_audit.sql`
- [X] T002 [P] Create clean rollback migration in `backend/db/migrations/0016_brevo_email_campaigns.down.sql` dropping `zaven.mark_lead_bounced(uuid)`, `zaven.marketing_audit_events`, `zaven.brevo_propagation_outbox`, `zaven.brevo_sync_runs`, and `zaven.email_campaigns` for dev/test environments
- [X] T003 Apply migration `0016_brevo_email_campaigns.up.sql` via `bash backend/scripts/migrate.sh`, verify `0` errors and `0` unjustified warnings running `psql "$ZAVEN_DATABASE_URL_ADMIN" -X -f backend/db/audit/schema_audit.sql`, refresh `backend/db/audit/expected_schema.json` via `bash backend/scripts/check_drift.sh --update`, and confirm zero drift with `bash backend/scripts/check_drift.sh`
- [X] T004 [P] Define immutable TypeScript contracts (`CampaignStatus`, `DispatchMode`, `SyncPurpose`, `SyncRunStatus`, `BrevoTemplateOut`, `BrevoListOut`, `BrevoSenderOut`, `CollectionOptionOut`, `MarketingCatalogsOut`, `CampaignCreateIn`, `CampaignSummaryOut`, `CampaignCreateOut`, `CampaignMetricsDetailOut`, `CampaignDetailOut`, `CampaignPageOut`, `ContactsSyncIn`, `SyncRunOut`, `MarketingMetricsOut`) in `frontend/src/types/marketing.ts` and add `'email_campaigns'`, `'brevo_sync_runs'`, and `'brevo_propagation_outbox'` to `AuditedTable` in `frontend/src/types/api.ts`
- [X] T005 [P] Create semantic-token styles (`data-theme` light/dark parity with zero view duplication, `--min-touch-target: 44px`, WCAG 2.1 AA contrast, `:focus-visible`, `prefers-reduced-motion: reduce`, status badges for all `6` states, KPI indicators, and 4 UI state containers) in `frontend/src/styles/components/marketing.css`, and register `@import './components/marketing.css' layer(components);` in `frontend/src/styles/global.css` keeping total lines `<= 80` (`40` lines)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Construir el cliente asíncrono tipado de Brevo API v3 (`httpx.AsyncClient`), la configuración segura de entorno, los esquemas Pydantic v2 estrictos, el gobierno RBAC *fail-closed* `admin`/`marketing`, el mapeo de errores, los limitadores de tasa diferenciados (`FR-013`) y las utilidades fundacionales de cifrado AEAD `Fernet`, auditoría sin PII y cálculo `Decimal` de tasas.

**⚠️ CRITICAL**: Ninguna historia de usuario puede comenzar hasta completar esta fase.

### Tests Fundacionales (TDD — Escribir y verificar fallo RED primero) ⚠️

- [X] T006 [P] Write failing unit and HTTP contract tests (`httpx.MockTransport`) in `backend/api/app/services/brevo_client.test.py` validating `GET /v3/smtp/templates?templateStatus=true&limit=100`, `GET /v3/contacts/lists`, `GET /v3/senders`, `POST /v3/emailCampaigns`, `POST /v3/emailCampaigns/{campaignId}/sendNow`, `GET /v3/emailCampaigns/{campaignId}`, `POST /v3/contacts/import`, `PUT /v3/contacts/{email}` (`emailBlacklisted: true`), and `DELETE /v3/contacts/{email}` (`404` idempotent), enforcing selective retries (`FR-020`: max `2` retries at `1.0s`/`3.0s` respecting `Retry-After` ONLY on idempotent operations and `0` automatic retries on `create_campaign` / `send_campaign_now`), canonical `6`-state mapping, degraded handling on `401` / missing key (`FR-021`), and zero API-key or email leakage in exceptions (`FR-012`)

### Implementación Fundacional (GREEN)

- [X] T007 Implement async `BrevoClient` over `httpx.AsyncClient` (`connect=5.0s`, `read=15.0s`) with frozen Pydantic v2 DTOs, selective retry wrapper (`FR-020`), canonical Brevo-to-ZAVEN status mapper, and secret-scrubbing error translation in `backend/api/app/services/brevo_client.py` making `T006` pass
- [X] T008 [P] Extend `Settings` in `backend/api/app/config.py` with `brevo_api_key: SecretStr | str`, `brevo_webhook_secret: str = ""`, `brevo_default_list_id: int | None = None`, `brevo_outbox_poll_seconds: int = Field(60, ge=0, le=3600)`, `marketing_allowed_emails: str = ""`, `min_valid_consent_policy_version: str = ""`, `/run/secrets` resolution in `_resolve_secrets`, normalized `marketing_allowed_emails_set`, and `is_brevo_configured` property
- [X] T009 [P] Create strict Pydantic v2 schemas (`In(extra="forbid", str_strip_whitespace=True)` and `Out(frozen=True)`) in `backend/api/app/schemas_marketing.py` enforcing `CampaignCreateIn` (`name` `3..120` without control chars, `subject` `3..150` without `\r\n` or control chars, `template_id >= 1`, `list_id >= 1`, `sender_id >= 1`, `dispatch_mode: Literal['draft', 'send_now', 'schedule']`, optional `scheduled_at`, `idempotency_key` `^[A-Za-z0-9_-]{16,128}$`), `ContactsSyncIn` (`list_id >= 1`, `purpose: Literal['brand_news', 'launch_notification'] = 'brand_news'`, `collection_slug` required iff `launch_notification`, optional `resume_from_run_id`), `BrevoWebhookPayloadIn` (`event`, `email` `<= 254`, optional `ts_event`/`ts_epoch`/`camp_id`), and frozen output schemas (`MarketingCatalogsOut`, `CampaignSummaryOut`, `CampaignCreateOut`, `CampaignMetricsDetailOut`, `CampaignDetailOut`, `CampaignPageOut`, `SyncRunOut`, `MarketingMetricsOut`, `BrevoWebhookAckOut`), and update `AdminMeOut.role` to `Literal['admin', 'marketing']` in `backend/api/app/schemas_admin.py`
- [X] T010 Implement *fail-closed* RBAC role resolution (`resolve_operator_role` giving `admin` precedence when listed in both allowlists) in `backend/api/app/oauth.py`, extend `Actor(frozen=True)` with `role: Literal['admin', 'marketing'] = 'admin'`, enforce strict `actor.role == 'admin'` (`HTTP 403` otherwise) in `require_admin`, add `require_marketing_or_admin` in `backend/api/app/security.py`, and update `GET /auth/me` plus `/auth/google/callback` default redirect (`/admin/marketing/campaigns` for exclusive `marketing` role) in `backend/api/app/routers/admin/auth.py`
- [X] T011 Map marketing/Brevo/PostgreSQL domain errors (`ux_brevo_sync_runs_single_running`, `uq_email_campaigns_idempotency_key`, `campaign_not_in_draft`, `brevo_integration_degraded`, `brevo_outbox_pending`, `schedule_margin_too_short`, `empty_recipient_list`, `invalid_brevo_resource`) to typed `ApiError` responses in `backend/api/app/errors.py`, and initialize `app.state.brevo_client`, differentiated `RateLimiter` instances (`marketing_read_limiter` `60/60s`, `marketing_write_limiter` `10/60s`, `brevo_webhook_auth_limiter` `300/60s`, `brevo_webhook_fail_limiter` `30/60s`), and a supervised periodic `lifespan` coroutine draining `zaven.brevo_propagation_outbox` when `settings.brevo_outbox_poll_seconds > 0` with clean shutdown cancellation (`task.cancel()` + `contextlib.suppress(asyncio.CancelledError)`) in `backend/api/app/main.py`
- [X] T012 [P] Implement foundational AEAD `Fernet` email encryption/decryption helpers (deriving a 32-byte key via `HKDF-SHA256` from `ZAVEN_SESSION_SECRET`), PII-free immutable audit writer (`record_marketing_audit_event` inserting into `zaven.marketing_audit_events` using `%s` and rejecting email/secret keys), and exact `Decimal` rate calculator (`ROUND_HALF_UP` to `2` decimals returning `0.00` on `0` denominator) in `backend/api/app/services/marketing_service.py`

**Checkpoint**: Base de datos migrada y auditada, cliente Brevo asíncrono validado, RBAC `admin`/`marketing` *fail-closed*, limitadores diferenciados y núcleo de cifrado/auditoría listos; las historias de usuario pueden iniciarse.

---

## Phase 3: User Story 1 - Creación, Validación y Envío Inmediato de Campañas con Plantillas de Brevo (Priority: P1) 🎯 MVP

**Goal**: Permitir a operadores `marketing` y `admin` cargar dinámicamente plantillas activas, listas destinatarias y remitentes verificados desde Brevo, crear campañas en estado **Borrador** o mediante **"Crear y enviar"** con recuperación segura ante fallo parcial, y disparar **"Enviar ahora"** con bloqueo atómico anti-duplicado (`HTTP 409`).

**Independent Test**: Ingresar con sesión autorizada (`marketing` o `admin`), comprobar la carga dinámica de catálogos (y degradación controlada / aviso vacío con enlace a `docs/admin/brevo-campaigns.md`), guardar un **Borrador** persistido con `brevo_campaign_id`, disparar **"Enviar ahora"** concurrentemente verificando `1` éxito (`Enviando`) y `1` `HTTP 409 Conflict`, simular fallo de `sendNow` en **"Crear y enviar"** comprobando `partial_created = true` en **Borrador** recuperable, y verificar rechazo `422` ante plantilla inactiva, remitente no verificado, lista con `0` confirmados o campos fuera de formato.

### Tests for User Story 1 (TDD — RED primero) ⚠️

- [X] T013 [P] [US1] Write failing PostgreSQL and `MockTransport` integration tests in `backend/api/app/routers/admin/marketing.test.py` covering `GET /admin/v1/marketing/catalogs` (`ready`, empty catalogs, and `degraded` `FR-021` on missing/revoked key), `POST /admin/v1/marketing/campaigns` (`draft` creation, `send_now` dispatch, `422` rejections on invalid `name`/`subject`/inactive template/unverified sender/`0`-subscriber list, `idempotency_key` deduplication, `partial_created=True` preserving `status='draft'` when `sendNow` fails, and `10/min` rate limit), and `POST /admin/v1/marketing/campaigns/{public_id}/send` (`FOR UPDATE` concurrency yielding `1` `200 OK` `sending` and `1` `409 Conflict`, plus `409` on non-`draft` states)
- [X] T014 [P] [US1] Write failing Vitest UI and controller tests in `frontend/src/lib/marketing-campaigns-controller.test.ts` validating dynamic selector hydration, empty-catalog guidance linking to `docs/admin/brevo-campaigns.md` with disabled submit, degraded integration banner, non-destructive validation errors preserving form values, in-flight button locking, `"Guardar borrador"`, partial-failure recovery CTA `"Enviar ahora"` in `"Crear y enviar"`, and `"Enviar ahora"` on existing drafts

### Implementation for User Story 1

- [X] T015 [US1] Implement `get_marketing_catalogs`, `create_campaign` (`draft` and `send_now` with preflight `drain_brevo_propagation_outbox` guard raising `503 brevo_outbox_pending` if pending unsubscribes/anonymizations cannot be flushed during an active Brevo outage, server revalidation of active template, verified sender, list `confirmed_subscribers >= 1`, `idempotency_key`, and atomic draft preservation on partial dispatch failure), and `send_campaign_now` (preflight `drain_brevo_propagation_outbox` guard plus `SELECT ... FROM zaven.email_campaigns WHERE public_id = %s FOR UPDATE` rejecting non-`draft` with `409` before calling Brevo) using `%s` parameters and `RETURNING` in `backend/api/app/services/marketing_service.py`
- [X] T016 [US1] Implement `GET /catalogs`, `POST /campaigns`, and `POST /campaigns/{public_id}/send` in `backend/api/app/routers/admin/marketing.py` (`Depends(require_marketing_or_admin)`, `async with db.admin(actor.audit_name)`, `Cache-Control: no-store`, `60/min` and `10/min` limiters) and mount `marketing.router` in `backend/api/app/routers/admin/__init__.py` making `T013` pass
- [X] T017 [P] [US1] Implement typed admin fetch client (`getCatalogs`, `createCampaign`, `sendCampaignNow` using `credentials: 'include'` and `cache: 'no-store'`) in `frontend/src/lib/marketing-api.ts`
- [X] T018 [US1] Create `frontend/src/components/admin/marketing/CampaignFormModal.astro` rendering dynamic selectors for active templates, lists (preselected with `default_list_id`), and verified senders, validated `name` (`3..120`) and `subject` (`3..150`) inputs with counters, guided empty-catalog/degraded states referencing `docs/admin/brevo-campaigns.md`, and partial-failure `"Enviar ahora"` recovery banner
- [X] T019 [US1] Create campaigns page `frontend/src/pages/admin/marketing/campaigns.astro`, wire `CampaignFormModal.astro` and draft/send actions in `frontend/src/lib/marketing-campaigns-controller.ts`, and add sidebar navigation entry **"Campañas"** (`/admin/marketing/campaigns`, `activeNav="marketing"`) in `frontend/src/layouts/AdminLayout.astro` making `T014` pass

**Checkpoint**: User Story 1 (MVP de creación y envío inmediato de campañas) es completamente funcional y verificable de forma independiente.

---

## Phase 4: User Story 2 - Sincronización de Suscriptores Confirmados y Baja Automática por Privacidad (Priority: P1)

**Goal**: Garantizar la sincronización asíncrona por lotes (`<= 1.000`), idempotente y segmentada por finalidad (`brand_news` o `launch_notification` por `collection_slug`) con minimización estricta de atributos (`email` + `NOMBRE`), procesar automáticamente bajas (`unsubscribed`) y rebotes duros/spam (`hardBounce`/`spam` → `bounced`) mediante webhook nativo Bearer, y propagar de inmediato hacia Brevo toda baja directa (`unsubscribe_lead`) o supresión (`anonymize_lead`) en ZAVEN mediante cola efímera cifrada (`FR-019`).

**Independent Test**: Ejecutar `POST /admin/v1/marketing/contacts/sync` sobre una base mixta comprobando filtrado exacto por `purpose` (`0` no elegibles exportados, solo `email` y `NOMBRE` `""`, `0` duplicados al repetir/reanudar tras `partial_failure`, `409` en corrida concurrente y `429` sobre `3/60min`); enviar webhooks Bearer (`401` inválido, `422` futuro `> 300s`, `discarded_stale` previo a `confirmed_at`, `unsubscribed` → `unsubscribed`, `hardBounce`/`spam` → `bounced` conservando evidencia histórica); y ejecutar `unsubscribe_lead` y `anonymize_lead` verificando propagación inmediata y drenaje/borrado físico del outbox cifrado (`[redacted]` en `audit.change_log`).

### Tests for User Story 2 (TDD — RED primero) ⚠️

- [X] T020 [P] [US2] Extend `backend/api/app/routers/admin/marketing.test.py` with failing PostgreSQL integration tests for `POST /admin/v1/marketing/contacts/sync` and `GET /admin/v1/marketing/contacts/sync/{sync_run_id}` (filtering strictly by `purpose = 'brand_news'` or `'launch_notification'` + published `collection_slug`, `status='active'`, `confirmed_at IS NOT NULL`, `consent_policy_version` floor, `unsubscribed_at IS NULL`, `erased_at IS NULL`; exporting only lowercase `email` and `NOMBRE` `""` when `full_name IS NULL`, `0` numeric IDs; batching `<= 1000`; `partial_failure` resume with `0` duplicates; re-opt-in `emailBlacklisted=false`; `409` via `ux_brevo_sync_runs_single_running`; `429` over `3` runs / `60 min`) and `FR-019` propagation plus encrypted outbox fallback/deletion tests (`unsubscribe_lead`, `anonymize_lead`, concurrent `FOR UPDATE SKIP LOCKED` draining, preflight `503 brevo_outbox_pending` block when Brevo stays down with pending outbox rows, and physical `DELETE` upon Brevo recovery)
- [X] T021 [P] [US2] Write failing PostgreSQL integration tests in `backend/api/app/routers/public/webhooks_brevo.test.py` covering `POST /v1/webhooks/brevo`: `401` on missing/invalid `Authorization: Bearer` + `30/min/IP` limit via `parsed_trusted_proxies`, `422` on future `ts_event > now + 300s`, acceptance of delayed past retries, `200 discarded_stale` when `event_ts < max(confirmed_at)`, `unsubscribed` invoking `zaven.unsubscribe_lead(public_id)`, `hardBounce`/`hard_bounce`/`spam`/`complaint` invoking `zaven.mark_lead_bounced(public_id)` setting `status='bounced'` while preserving `consent_given_at`/`consent_policy_version`/`confirmed_at`/`capture_source`, idempotent `200` on unknown/erased emails and non-actionable events, and `300/min` authenticated rate limit

### Implementation for User Story 2

- [X] T022 [US2] Implement async batched contact sync (`start_contacts_sync` invoking preflight `drain_brevo_propagation_outbox` and enforcing `ux_brevo_sync_runs_single_running` plus `3 runs / 60 min`, `execute_contacts_sync_batches` cursoring `l.id > last_processed_lead_id ORDER BY l.id ASC LIMIT 1000` with strict `purpose` + Ley 1581 filter and `partial_failure` persistence, `get_sync_run_status`) and `FR-019` propagation (`propagate_lead_unsubscribe`, `propagate_lead_anonymize`, `enqueue_brevo_propagation_outbox`, `drain_brevo_propagation_outbox` using `SELECT ... FROM zaven.brevo_propagation_outbox WHERE next_retry_at <= now() ORDER BY id ASC LIMIT 100 FOR UPDATE SKIP LOCKED`, bounded exponential backoff `min(3600, 30 * 2**attempts)` seconds on failure, and physical `DELETE` immediately upon `2xx`/`404`) in `backend/api/app/services/marketing_service.py`
- [X] T023 [US2] Expose `POST /contacts/sync` (`202 Accepted` scheduling `BackgroundTasks`) and `GET /contacts/sync/{sync_run_id}` in `backend/api/app/routers/admin/marketing.py`, and integrate immediate `FR-019` propagation + outbox fallback (capturing current email prior to local anonymization without blocking local commit) in `backend/api/app/routers/public/leads.py` (`unsubscribe`) and `backend/api/app/routers/admin/people.py` (`unsubscribe_lead` and `anonymize_lead`) making `T020` pass
- [X] T024 [US2] Implement public Brevo webhook receiver `POST /v1/webhooks/brevo` (`hmac.compare_digest` on `Authorization: Bearer <ZAVEN_BREVO_WEBHOOK_SECRET>`, `client_ip` with `parsed_trusted_proxies`, `ts_event`/`ts_epoch` parsing, `zaven.unsubscribe_lead` / `zaven.mark_lead_bounced` dispatch, immutable audit logging without plaintext email, and `Cache-Control: no-store`) in `backend/api/app/routers/public/webhooks_brevo.py` and mount it in `backend/api/app/routers/public/__init__.py` making `T021` pass
- [X] T025 [P] [US2] Add `startContactsSync` (`POST /admin/v1/marketing/contacts/sync`) and `getContactsSyncRun` (`GET /admin/v1/marketing/contacts/sync/{sync_run_id}`) methods in `frontend/src/lib/marketing-api.ts`
- [X] T026 [US2] Create `frontend/src/components/admin/marketing/SyncContactsModal.astro` (list selector preselected with `default_list_id`, `purpose` radio/select `brand_news` vs `launch_notification` + conditional published `collection_slug` picker, live batch progress bar, partial summary counts, and resume CTA on `partial_failure`) and integrate it into `frontend/src/pages/admin/marketing/campaigns.astro`, `frontend/src/lib/marketing-campaigns-controller.ts`, and `frontend/src/lib/marketing-campaigns-controller.test.ts`

**Checkpoint**: Prerrequisito legal completo (Ley 1581 de 2012): sincronización segmentada por finalidad, webhook nativo Bearer (`unsubscribed` + `bounced`) y propagación bidireccional sin PII permanente están operativos.

---

## Phase 5: User Story 3 - Programación Diferida de Campañas en Zona Horaria de Colombia (Priority: P2)

**Goal**: Permitir programar campañas válidas para una fecha y hora futura en la zona horaria oficial de Colombia (`America/Bogota`, `UTC-5`) con margen mínimo obligatorio de `5 minutos` (`300 segundos`), reflejando estado **Programada** y reconciliando su transición posterior frente a Brevo.

**Independent Test**: Completar una campaña válida seleccionando modo programado con fecha/hora `>= 5 minutos` en `America/Bogota` (`UTC-5`) para comprobar su registro en estado **Programada** con `scheduled_at` exacto y reconciliación posterior; intentar programar en pasado, presente o a `4 minutos` verificando rechazo inmediato `HTTP 422` indicando el margen de `5 minutos` sin borrar el formulario.

### Tests for User Story 3 (TDD — RED primero) ⚠️

- [X] T027 [P] [US3] Extend `backend/api/app/routers/admin/marketing.test.py` with failing tests for `dispatch_mode = "schedule"` in `POST /admin/v1/marketing/campaigns` validating `ZoneInfo("America/Bogota")` (`UTC-5`) conversion, `422 schedule_margin_too_short` rejection for past/present/`< 300s` timestamps, `201 Created` with `status='scheduled'` and `scheduledAt` formatted with `-05:00` offset when `>= 300s`, `409` rejection when calling `/send` on a `scheduled` campaign, and reconciliation `scheduled → sending / sent / failed / cancelled`
- [X] T028 [P] [US3] Extend `frontend/src/lib/marketing-campaigns-controller.test.ts` with failing Vitest tests for `America/Bogota` (`UTC-5`) date-time formatting, client and server `< 5 minutos` validation preserving filled form values, and `Programada` badge/timestamp display

### Implementation for User Story 3

- [X] T029 [US3] Implement authoritative `ZoneInfo("America/Bogota")` (`>= 300 seconds`) validation, ISO-8601 `-05:00` `scheduledAt` serialization for Brevo `POST /v3/emailCampaigns`, and `scheduled` status reconciliation in `backend/api/app/services/marketing_service.py` making `T027` pass
- [X] T030 [US3] Add `"Programar envío (Hora Colombia UTC-5)"` dispatch option, `America/Bogota` date-time input with explicit `+5 minutos` helper text, and non-destructive validation feedback in `frontend/src/components/admin/marketing/CampaignFormModal.astro` and `frontend/src/lib/marketing-campaigns-controller.ts` making `T028` pass

**Checkpoint**: User Story 3 permite agendar y supervisar campañas diferidas en hora oficial de Colombia sin errores de huso horario.

---

## Phase 6: User Story 4 - Consulta de Estado y Métricas de Rendimiento de Campañas (Priority: P2)

**Goal**: Proveer un listado paginado (`20` por defecto, máximo `50`, `created_at DESC`) que reconcilie estados no terminales y refresque métricas de campañas **Enviado** con TTL de `5 minutos`, junto a una vista **"Ver detalle"** en tiempo real con tasas a `2` decimales (`0,00%` ante `0` entregas), desglose de rebotes duros/blandos, semáforos KPI y cumplimiento completo de accesibilidad WCAG 2.1 AA.

**Independent Test**: Abrir `/admin/marketing/campaigns` verificando paginación (`20` / `<= 50`), orden `created_at DESC`, los `6` estados canónicos, refresco de métricas `sent` cuando `last_reconciled_at > 5 min`, abrir **"Ver detalle"** sobre una campaña con entregas reales y otra con `0` entregas (`0,00%`), verificar rebotes duros/blandos e indicadores KPI (`>= 98,00%`, `>= 25,00%`, `>= 3,00%`, `< 0,50%`), y comprobar `4` estados visuales, `44x44 px`, contraste WCAG 2.1 AA, `prefers-reduced-motion` y temas `data-theme`.

### Tests for User Story 4 (TDD — RED primero) ⚠️

- [X] T031 [P] [US4] Extend `backend/api/app/routers/admin/marketing.test.py` with failing tests for `GET /admin/v1/marketing/campaigns` (`created_at DESC`, `page >= 1`, `page_size` default `20` max `50`, reconciling `draft`/`scheduled`/`sending` and refreshing `sent` rows on the requested page ONLY when `last_reconciled_at` is `NULL` or older than `300s`) and `GET /admin/v1/marketing/campaigns/{public_id}` (real-time Brevo refresh updating cached counts + `last_reconciled_at`, exact `2`-decimal rates over `delivered_count`, `0.00` on `0` denominator, `total_bounces = hard_bounces + soft_bounces`, and KPI benchmark flags `delivery >= 98.00`, `open >= 25.00`, `click >= 3.00`, `unsubscribe < 0.50`)
- [X] T032 [P] [US4] Write failing unit and `fast-check` property-based tests (`numRuns: process.env.CI ? 10000 : 2000`) in `frontend/src/lib/marketing-metrics.test.ts` validating `0,00%` formatting on `0` denominator, `2`-decimal percentage calculations, hard/soft bounce breakdown, KPI threshold evaluations, 4 mandatory UI states (`loading`, `success`, `empty`, `error`), `44x44px` touch targets, `data-theme` token parity, and `prefers-reduced-motion`

### Implementation for User Story 4

- [X] T033 [US4] Implement `list_campaigns_paginated` (`ORDER BY created_at DESC, id DESC LIMIT %s OFFSET %s`, reconciling non-terminal rows and refreshing current-page `sent` metrics when `last_reconciled_at` exceeds `5 minutes` TTL) and `get_campaign_detail_realtime` (updating local counts and `last_reconciled_at`) in `backend/api/app/services/marketing_service.py`, and expose `GET /campaigns` and `GET /campaigns/{public_id}` in `backend/api/app/routers/admin/marketing.py` making `T031` pass
- [X] T034 [P] [US4] Implement pure metrics formatting and KPI benchmark evaluation utilities in `frontend/src/lib/marketing-metrics.ts` and add `listCampaigns` and `getCampaignDetail` methods in `frontend/src/lib/marketing-api.ts` making `T032` pass
- [X] T035 [US4] Create `frontend/src/components/admin/marketing/CampaignStatsModal.astro` (showing sent, delivered, unique opens, unique clicks, unsubscriptions, total/hard/soft bounces, `0,00%` safe formatting, and KPI benchmark badges) and complete the paginated table, 6-state badges, `"Ver detalle"` trigger, 4 UI states, keyboard `:focus-visible`, and `aria-live="polite"` notifications in `frontend/src/pages/admin/marketing/campaigns.astro` and `frontend/src/lib/marketing-campaigns-controller.ts`

**Checkpoint**: User Story 4 completa la supervisión visual y analítica de todas las campañas dentro del panel administrativo.

---

## Phase 7: User Story 5 - Control de Acceso por Rol, Trazabilidad de Auditoría y Modo Demostración (Priority: P3)

**Goal**: Certificar el aislamiento *fail-closed* de roles `admin` vs `marketing`, la bitácora inmutable de auditoría sin PII ni secretos para éxitos y rechazos, la superficie de indicadores operativos internos (`FR-015`) y la operación íntegra del módulo en Modo Demostración aislado en `sessionStorage` (`zaven:demo:marketing:*`).

**Independent Test**: Verificar `401`/`403` ante visitantes sin sesión, correos fuera de listas/dominio y accesos laterales de rol `marketing` hacia `/admin/v1/orders` o `/admin/v1/products`; inspeccionar `zaven.marketing_audit_events` y `GET /admin/v1/marketing/metrics` confirmando `0` correos/secretos y conteos exactos; y ejecutar el ciclo completo en Modo Demostración comprobando las `6` campañas semilla, validaciones `UTC-5`, `409`, lotes simulados, botón "Restablecer datos demo", persistencia exclusiva en `zaven:demo:marketing:*` y `0` solicitudes de red externas.

### Tests for User Story 5 (TDD — RED primero) ⚠️

- [X] T036 [P] [US5] Extend `backend/api/app/routers/admin/marketing.test.py` with failing RBAC, audit, and observability tests verifying `401` unauthenticated, `403` outside `ZAVEN_ADMIN_ALLOWED_DOMAIN` or allowlists, `403` when an exclusive `marketing` operator calls `/admin/v1/orders` or `/admin/v1/products`, `admin` role precedence when listed in both env vars, immutable rows in `zaven.marketing_audit_events` for all successes and rejections (`401`/`403`/`409`/`422`/`429`) with `0` plaintext emails or secrets, and `GET /admin/v1/marketing/metrics` (`FR-015` JSON payload + `zaven.metrics` log emission)
- [X] T037 [P] [US5] Write failing Vitest and `fast-check` tests in `frontend/src/lib/marketing-demo.test.ts` validating deterministic seed initialization (`6` campaigns across all `6` states including a `0`-delivery campaign, `3` active templates, `2` lists, `2` verified senders, mixed subscribers), strict `sessionStorage` isolation under `zaven:demo:marketing:*`, simulation of `America/Bogota` `+5 min` rule, `409` double-send lock, batch sync progress, global demo reset restoration, and `0` external `fetch` requests

### Implementation for User Story 5

- [X] T038 [US5] Implement `get_operational_metrics` (aggregating `zaven.marketing_audit_events` and recent `zaven.brevo_sync_runs` + structured `zaven.metrics` logging) and denial-audit recording hooks in `backend/api/app/security.py`, `backend/api/app/services/marketing_service.py`, and `GET /metrics` in `backend/api/app/routers/admin/marketing.py` making `T036` pass
- [X] T039 [US5] Implement isolated Demo Mode adapter `frontend/src/lib/marketing-demo.ts` (`zaven:demo:marketing:campaigns`, `zaven:demo:marketing:catalogs`, `zaven:demo:marketing:subscribers`, `zaven:demo:marketing:sync_runs`, `zaven:demo:marketing:metrics`), route all `frontend/src/lib/marketing-api.ts` calls transparently when `SessionManager.isDemoActive()` is true, and hook `zaven:demo:marketing:*` cleanup into global reset in `frontend/src/lib/demo-storage.ts` making `T037` pass
- [X] T040 [US5] Propagate `role: 'admin' | 'marketing'` from `GET /auth/me` in `frontend/src/lib/session.ts`, hide non-marketing sidebar items in `frontend/src/layouts/AdminLayout.astro` when hydrated role is `'marketing'`, and display operational metrics summary indicators in `frontend/src/pages/admin/marketing/campaigns.astro`

**Checkpoint**: Las `5` historias de usuario están completas, protegidas *fail-closed*, auditadas sin PII y verificables tanto contra PostgreSQL/Brevo como en Modo Demostración.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Completar la guía operativa de `5` secciones (`FR-018`, `SC-008`), certificar resiliencia adversarial (`QG-7`), sincronizar `openapi.json` y documentación (`QG-6`), y superar las compuertas constitucionales (`QG-1`–`QG-7`) en `3` corridas consecutivas limpias.

- [X] T041 [P] Author complete 5-section operational guide in `docs/admin/brevo-campaigns.md` (`FR-018`, `SC-008`: (1) template design in Brevo with mandatory `NOMBRE` fallbacks, (2) verified senders, lists, and ID lookup, (3) confirmed subscriber sync & Ley 1581 de 2012 Habeas Data rules, (4) creating, `America/Bogota` `+5 min` scheduling, and sending campaigns from ZAVEN, (5) reading metrics, KPI thresholds, and diagnosing `Fallida`, `Cancelada`, or degraded mode) and update `README.md` and `AGENT.md`
- [X] T042 [P] Implement Hypothesis property-based adversarial suite in `tests/adversarial/test_brevo_campaigns_adversarial.py` (supporting `adversarial-ci` profile `max_examples >= 10000`, `deadline=None`, `suppress_health_check=[HealthCheck.too_slow]`) asserting `0.00%` division-by-zero immunity on metrics, Ley 1581 eligibility invariants (`0` pending/unsubscribed/bounced/erased/wrong-purpose leads exported), zero PII/secret/internal-ID leakage across audit and error responses, and campaign state-machine invariants
- [X] T043 Regenerate `backend/api/openapi.json` via `python backend/api/scripts/export_openapi.py` and execute schema, contract, static typing, and production build gates (`psql "$ZAVEN_DATABASE_URL_ADMIN" -X -f backend/db/audit/schema_audit.sql`, `bash backend/scripts/check_drift.sh`, `python backend/api/scripts/export_openapi.py --check`, `pyright backend/api`, `npm run check --prefix frontend`, `npm run build --prefix frontend`)
- [X] T044 Execute `3` consecutive clean runs (`0` false positives) of backend `pytest` (unit + PostgreSQL integration + `tests/adversarial/test_brevo_campaigns_adversarial.py --hypothesis-profile=adversarial-ci`), frontend `npm test --prefix frontend`, mutation resilience check (`mutmut` on `backend/api/app/services/marketing_service.py` classified under Constitution Principle II empirical taxonomy `(1)..(4)`), and end-to-end validation scenarios in `specs/036-brevo-email-campaigns/quickstart.md`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    P1["Phase 1: Setup (T001-T005)"] --> P2["Phase 2: Foundational (T006-T012)"]
    P2 --> US1["Phase 3: US1 - Creación y Envío Inmediato (T013-T019) 🎯 MVP"]
    P2 --> US2W["Phase 4a: US2 Público - Webhook Bearer (T021, T024)"]
    US1 --> US2A["Phase 4b: US2 Admin/Sync/Outbox (T020, T022, T023, T025, T026)"]
    US1 --> US3["Phase 5: US3 - Programación UTC-5 (T027-T030)"]
    US1 --> US4["Phase 6: US4 - Listado TTL y Métricas (T031-T035)"]
    US1 --> US5["Phase 7: US5 - RBAC, Auditoría y Demo (T036-T040)"]
    US2W --> P8["Phase 8: Polish y Compuerta Adversarial (T041-T044)"]
    US2A --> P8
    US3 --> P8
    US4 --> P8
    US5 --> P8
```

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas; `T001` → `T003` aplican y validan `0016_brevo_email_campaigns`, mientras `T002`, `T004` y `T005` corren en paralelo.
- **Foundational (Phase 2)**: Depende de Phase 1 y **bloquea** el inicio de cualquier historia de usuario.
- **User Story 1 (`P1` — Phase 3)** y **User Story 2 Público (`T021`, `T024`)**: Ambas ramas arrancan en paralelo apenas concluye Phase 2 sin compartir archivos (`webhooks_brevo.py` / `webhooks_brevo.test.py` están completamente desacoplados de las rutas y vistas administrativas de `US1`).
- **User Story 2 Admin/Sync/Outbox (`T020`, `T022`, `T023`, `T025`, `T026`)**: Se secuencia tras `US1` (`T015`–`T019`) porque extiende los mismos archivos creados en `US1` (`marketing_service.py`, `marketing.py`, `marketing.test.py`, `marketing-api.ts` y `campaigns.astro`), evitando conflictos de escritura en paralelo.
- **User Story 3 (`P2` — Phase 5)**, **User Story 4 (`P2` — Phase 6)** y **User Story 5 (`P3` — Phase 7)**: Extienden la base de servicio y UI creada en `US1` (y `US5` integra también el Demo Mode sobre `marketing-api.ts` y `AdminLayout.astro`); sus archivos independientes (`marketing-metrics.ts`, `marketing-metrics.test.ts`, `marketing-demo.ts`, `marketing-demo.test.ts`) pueden escribirse en paralelo.
- **Polish (Phase 8)**: Se ejecuta una vez completadas `US1`–`US5`.

---

## Parallel Execution Examples

### User Story 1 (MVP Creación y Envío Inmediato)

```bash
# 1. Lanzar pruebas TDD en paralelo (RED):
Task T013: "Write failing PostgreSQL and MockTransport integration tests in backend/api/app/routers/admin/marketing.test.py"
Task T014: "Write failing Vitest UI and controller tests in frontend/src/lib/marketing-campaigns-controller.test.ts"

# 2. En paralelo tras T015/T016:
Task T017: "Implement typed admin fetch client in frontend/src/lib/marketing-api.ts"
Task T018: "Create CampaignFormModal.astro in frontend/src/components/admin/marketing/CampaignFormModal.astro"
```

### User Story 1 + User Story 2 en Paralelo (Campañas vs. Webhook/Sincronización)

```bash
# Desarrollador/Agente A (US1 - Campañas):
Task T013 -> T015 -> T016 -> T019

# Desarrollador/Agente B (US2 - Webhook Bearer y pruebas):
Task T021: "Write failing PostgreSQL integration tests in backend/api/app/routers/public/webhooks_brevo.test.py"
Task T024: "Implement public Brevo webhook receiver in backend/api/app/routers/public/webhooks_brevo.py"
```

---

## Implementation Strategy

### MVP First (`Phase 1` + `Phase 2` + `US1`, respaldado por `US2` para producción legal)

1. Completar **Phase 1: Setup** (`T001`–`T005`) y **Phase 2: Foundational** (`T006`–`T012`).
2. Completar **Phase 3: User Story 1** (`T013`–`T019`) → **Validar independientemente** la carga dinámica de catálogos, creación de borradores, recuperación parcial de "Crear y enviar" y envío inmediato con bloqueo `409` (MVP funcional).
3. Completar **Phase 4: User Story 2** (`T020`–`T026`) → **Validar independientemente** el prerrequisito legal de la Ley 1581 de 2012 (sincronización por `purpose`, webhook Bearer `unsubscribed`/`bounced` y propagación saliente con outbox cifrado) antes de operar sobre audiencia real.

### Incremental Delivery (`P2` → `P3` → Compuertas `QG-1`–`QG-7`)

4. Añadir **Phase 5: User Story 3** (`T027`–`T030`) para programación diferida en `America/Bogota` (`UTC-5`, `>= 5 minutos`).
5. Añadir **Phase 6: User Story 4** (`T031`–`T035`) para listado paginado con TTL `5 minutos`, vista detallada de métricas con desglose de rebotes y accesibilidad WCAG 2.1 AA.
6. Añadir **Phase 7: User Story 5** (`T036`–`T040`) para certificar RBAC *fail-closed*, indicadores internos (`FR-015`) y Modo Demostración aislado (`zaven:demo:marketing:*`).
7. Cerrar con **Phase 8: Polish** (`T041`–`T044`) entregando `docs/admin/brevo-campaigns.md`, suite adversarial Hypothesis (`3` corridas limpias) y validación completa de `quickstart.md`.


---

## Phase 9: Convergence

- [X] T045 CRITICAL: Replace silent broad exception blocks (`except Exception: pass` / `except Exception: return {}`) with explicit expected exception handling (`ValueError` on JSON decoding in `backend/api/app/services/brevo_client.py` and logged PII-free `psycopg.Error` / `BrevoProviderError` handling in `backend/api/app/routers/public/leads.py`) per Constitution III (contradicts)
- [X] T046 Render all 8 summary columns (`Campaña`, `Fecha (UTC-5)`, `Estado`, `Entregas`, `Aperturas`, `Clics`, `Bajas`, `Acciones`) in `frontend/src/pages/admin/marketing/campaigns.astro`, align status label `'Fallida'` in `frontend/src/lib/marketing-metrics.ts` and `frontend/src/lib/marketing-metrics.test.ts`, and unify badge/table/KPI CSS class names with `frontend/src/styles/components/marketing.css` and `frontend/src/components/admin/marketing/CampaignStatsModal.astro` per FR-008, US4/AC1 (partial)
- [X] T047 Revalidate active template, verified sender (`sender_email` <= 254 lowercase RFC 5322 and `sender_name` 2..80 chars), and non-empty recipient list (`confirmed_subscribers >= 1`) against Brevo inside `send_campaign_now` in `backend/api/app/services/marketing_service.py` (recording `rejected_validation` audit on 422) and add integration coverage in `backend/api/app/routers/admin/marketing.test.py` per FR-004, FR-005, plan: send revalidation (partial)
- [X] T048 Return `HTTP 403` (`ForbiddenRoleError`) instead of `401` when a valid session belongs to an email outside both allowlists/domain and persist PII-free `zaven.marketing_audit_events` rows for both `401` unauthenticated marketing requests (`rejected_auth`) and `403` / `forbidden_account` OAuth denials (`rejected_forbidden`) in `backend/api/app/security.py`, `backend/api/app/routers/admin/auth.py`, and `backend/api/app/routers/admin/marketing.test.py` per FR-001, FR-014, US5/AC1 (partial)
- [X] T049 Validate `payload.list_id` against active Brevo lists in `start_contacts_sync` (`backend/api/app/services/marketing_service.py`) and record `rejected_rate_limit` (`http_status=429`) audit events when `_enforce_marketing_limiter` rejects burst requests in `backend/api/app/routers/admin/marketing.py`, extending tests in `backend/api/app/routers/admin/marketing.test.py` per FR-010, FR-013, FR-014 (partial)


---

## Phase 10: Convergence

- [X] T050 CRITICAL: Fix `resolve_operator_role` in `backend/api/app/oauth.py` so `ZAVEN_ADMIN_ALLOWED_DOMAIN` (when configured) is enforced as a mandatory domain gate for all operators without escalating `ZAVEN_MARKETING_ALLOWED_EMAILS` accounts to `'admin'` (determining role strictly by `admin_emails` first, then `marketing_emails`, and only falling back to domain-wide `'admin'` when both explicit allowlists are empty), and add unit/integration/adversarial coverage in `backend/api/app/routers/admin/marketing.test.py` and `tests/adversarial/test_brevo_campaigns_adversarial.py` per Constitution IV, FR-001, US5/AC1 (contradicts)
- [X] T051 Refresh the paginated campaigns table (`loadCampaignsPage`) and operational metrics summary (`loadOperationalSummary`) in `frontend/src/pages/admin/marketing/campaigns.astro` after saving a draft, scheduling, creating/sending (including partial-created drafts and partial-send retry), and completing a contact sync run, with automated verification in `frontend/src/lib/marketing-metrics.test.ts` per FR-008, US1/AC1, US1/AC2, US3/AC1 (partial)
- [X] T052 Align `docs/admin/brevo-campaigns.md` (remove out-of-scope `"editable"` wording on `Borrador` and replace `"Fallido"` with `"Fallida"`) and `frontend/src/lib/marketing-demo.ts` (replace `"Fallido"` seed title with `"Fallida"`) with canonical spec labels and scope boundaries per FR-003, FR-008, FR-017, FR-018 (partial)
