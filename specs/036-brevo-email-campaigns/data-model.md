# Modelo de Datos (Fase 1): Gestión de Campañas de Email Marketing con Brevo

**Feature Branch**: `036-brevo-email-campaigns`  
**Migración SQL**: `backend/db/migrations/0016_brevo_email_campaigns.up.sql` y `0016_brevo_email_campaigns.down.sql`  
**Fecha**: 2026-12-02

---

## 1. Principios de Diseño y Cumplimiento de `schema_audit.sql`

Todo objeto definido en `0016_brevo_email_campaigns` cumple estrictamente las comprobaciones `A1`–`A10` de `backend/db/audit/schema_audit.sql` y los Principios I, IV y V de la Constitución ZAVEN v1.3.0:

- **A1**: Toda tabla posee clave primaria `id bigint GENERATED ALWAYS AS IDENTITY` con restricción `pk_<tabla>`.
- **A2 / A3**: Toda clave foránea posee índice no parcial de apoyo cuyo prefijo coincide con sus columnas (`ix_brevo_sync_runs_collection_id`) sin índices redundantes.
- **A4**: Nomenclatura estricta `pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_` y nombres de columnas exclusivamente en inglés `snake_case` en minúsculas.
- **A5**: Cláusulas `COMMENT ON TABLE` y `COMMENT ON COLUMN` en español neutro sobre todas las tablas y columnas no triviales.
- **A6**: Triggers `trg_<tabla>_after_change_audit` invocando `audit.tg_log_change(...)` en todas las tablas mutables de `zaven`; únicamente la bitácora append-only `zaven.marketing_audit_events` se agrega a `allow_no_audit_trigger` en `schema_audit.sql` (idéntico al precedente `inventory_movements`).
- **A7**: `REVOKE ALL ON TABLE / FUNCTION ... FROM PUBLIC` explícito sobre cada objeto nuevo, otorgando privilegios mínimos a `zaven_admin` y `zaven_web`.
- **A8**: Toda función `SECURITY DEFINER` fija explícitamente `SET search_path = pg_catalog, zaven, pg_temp`.
- **A9 / A10**: Cero columnas `timestamp` sin zona, `float`, `real`, `double precision`, `money` o `time`. Todas las columnas `*_at` son `timestamptz`, las duraciones son `bigint` (`duration_ms`) y todas las tablas en `zaven` incluyen `created_at timestamptz NOT NULL DEFAULT now()`.

---

## 2. Tablas Nuevas en Esquema `zaven`

### 2.1 `zaven.email_campaigns`

Registro espejo de control, concurrencia e historial local de campañas creadas desde ZAVEN hacia Brevo (`FR-003`–`FR-009`).

| Columna | Tipo PostgreSQL | Restricciones / Valores | Descripción |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY`, `pk_email_campaigns` | Clave primaria interna (nunca expuesta en API). |
| `public_id` | `uuid` | `NOT NULL DEFAULT gen_random_uuid()`, `uq_email_campaigns_public_id`, inmutable | Identificador público opaco expuesto al backoffice. |
| `brevo_campaign_id` | `bigint` | `NOT NULL`, `uq_email_campaigns_brevo_campaign_id`, `> 0`, inmutable | Identificador numérico asignado por Brevo (`POST /v3/emailCampaigns`). |
| `idempotency_key` | `text` | `NULL`, `uq_email_campaigns_idempotency_key`, `^[A-Za-z0-9_-]{16,128}$` | Clave opcional anti-duplicado para creación / "Crear y enviar" (`FR-007`). |
| `name` | `text` | `NOT NULL`, `char_length(btrim(name)) BETWEEN 3 AND 120`, sin caracteres de control (`[^\x00-\x1F\x7F]`) | Nombre interno administrativo (`FR-004a`). |
| `subject` | `text` | `NOT NULL`, `char_length(btrim(subject)) BETWEEN 3 AND 150`, sin `\r`, `\n` ni control | Asunto del correo (`FR-004b`). |
| `template_id` | `bigint` | `NOT NULL`, `> 0` | ID de plantilla activa en Brevo (`FR-004d`). |
| `list_id` | `bigint` | `NOT NULL`, `> 0` | ID de lista destinataria en Brevo (`FR-004d`). |
| `sender_id` | `bigint` | `NOT NULL`, `> 0` | ID de remitente verificado en Brevo (`FR-004c`). |
| `sender_email` | `text` | `NOT NULL`, minúsculas, `<= 254`, formato RFC 5322 básico | Correo del remitente verificado. |
| `sender_name` | `text` | `NOT NULL`, `char_length(btrim(sender_name)) BETWEEN 2 AND 80` | Nombre visible del remitente verificado. |
| `status` | `text` | `NOT NULL DEFAULT 'draft'`, `IN ('draft','scheduled','sending','sent','failed','cancelled')` | Estado canónico cerrado de la campaña. |
| `scheduled_at` | `timestamptz` | `NULL`, obligatorio cuando `status = 'scheduled'` | Fecha/hora programada (validada en `America/Bogota`, `UTC-5`). |
| `recipients_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Destinatarios estimados/reportados al crear o despachar. |
| `sent_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Correos enviados (`globalStats.sent`). |
| `delivered_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Entregas exitosas (`globalStats.delivered`). |
| `unique_opens_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Aperturas únicas (`globalStats.uniqueViews`). |
| `unique_clicks_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Clics únicos (`globalStats.uniqueClicks`). |
| `unsubscriptions_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Bajas registradas en la campaña (`globalStats.unsubscriptions`). |
| `hard_bounces_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Rebotes duros (`globalStats.hardBounces`). |
| `soft_bounces_count` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Rebotes blandos (`globalStats.softBounces`). |
| `failure_reason` | `text` | `NULL`, `char_length(failure_reason) <= 500` | Motivo saneado en caso de estado `failed`. |
| `created_by` | `text` | `NOT NULL`, inmutable | Identidad del operador (`google:{email}` o `api:{name}`). |
| `dispatched_at` | `timestamptz` | `NULL` | Instante UTC en que se disparó `sendNow` o se activó el despacho programado. |
| `completed_at` | `timestamptz` | `NULL` | Instante UTC de resolución terminal (`sent`, `failed`, `cancelled`). |
| `last_reconciled_at` | `timestamptz` | `NULL` | Última reconciliación de estado/métricas contra Brevo (controla TTL de `5 min` en `FR-008`). |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`, inmutable | Fecha de creación UTC. |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha de última actualización UTC. |

- **Índices**:
  - `ix_email_campaigns_created_at_desc` sobre `(created_at DESC, id DESC)` — paginación descendente por defecto (`FR-008`).
  - `ix_email_campaigns_reconcile` parcial sobre `(status, last_reconciled_at) WHERE status IN ('draft','scheduled','sending','sent')` — detección ágil de campañas candidatas a reconciliación/TTL.
- **Triggers**:
  - `trg_email_campaigns_before_update_set_updated_at`: `zaven.tg_set_updated_at()`.
  - `trg_email_campaigns_before_update_immutable`: `zaven.tg_immutable_columns('public_id','brevo_campaign_id','created_by','created_at')`.
  - `trg_email_campaigns_before_delete_prevent`: `BEFORE DELETE ... EXECUTE FUNCTION zaven.tg_prevent_mutation()` (prohíbe el borrado físico preservando trazabilidad histórica, conforme a `Out of Scope`).
  - `trg_email_campaigns_after_change_audit`: `audit.tg_log_change('id')`.

---

### 2.2 `zaven.brevo_sync_runs`

Registro de corridas asíncronas de sincronización masiva por lotes (`FR-010`, `FR-013c`, `FR-015`).

| Columna | Tipo PostgreSQL | Restricciones / Valores | Descripción |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY`, `pk_brevo_sync_runs` | Clave primaria interna. |
| `public_id` | `uuid` | `NOT NULL DEFAULT gen_random_uuid()`, `uq_brevo_sync_runs_public_id`, inmutable | Identificador `sync_run_id` consultable por el backoffice. |
| `list_id` | `bigint` | `NOT NULL`, `> 0`, inmutable | Lista destinataria seleccionada en Brevo. |
| `purpose` | `text` | `NOT NULL DEFAULT 'brand_news'`, `IN ('brand_news','launch_notification')`, inmutable | Finalidad legal filtrada (Ley 1581 de 2012, Clarificación 1). |
| `collection_id` | `bigint` | `NULL`, `fk_brevo_sync_runs_collection_id REFERENCES zaven.collections(id) ON DELETE RESTRICT`, inmutable | Obligatoria si `purpose = 'launch_notification'`; `NULL` si `purpose = 'brand_news'` (`ck_brevo_sync_runs_purpose_collection`). |
| `status` | `text` | `NOT NULL DEFAULT 'running'`, `IN ('running','completed','partial_failure','failed')` | Estado de la corrida. |
| `total_eligible` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Total de suscriptores elegibles detectados al inicio. |
| `batches_completed` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Lotes confirmados por Brevo. |
| `batches_total` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Total de lotes de hasta `1.000` registros planificados. |
| `contacts_synced` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Contactos confirmados en Brevo. |
| `contacts_excluded` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Registros descartados por filtro legal (`pending`, `unsubscribed`, `bounced`, `erased_at`, política desactualizada o finalidad distinta). |
| `contacts_failed` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Contactos pendientes o fallidos tras interrupción parcial. |
| `last_processed_lead_id` | `bigint` | `NOT NULL DEFAULT 0`, `>= 0` | Cursor determinista por `zaven.leads.id` del último lote confirmado. |
| `duration_ms` | `bigint` | `NULL`, `>= 0` | Duración total en milisegundos (sin tipo `float`, cumple `A9_bad_type`). |
| `error_summary` | `text` | `NULL`, `char_length(error_summary) <= 500` | Resumen saneado sin PII ni secretos en caso de error parcial/total. |
| `initiated_by` | `text` | `NOT NULL`, inmutable | Identidad del operador que disparó la corrida. |
| `started_at` | `timestamptz` | `NOT NULL DEFAULT now()`, inmutable | Inicio UTC de la corrida. |
| `finished_at` | `timestamptz` | `NULL` | Fin UTC (obligatorio cuando `status <> 'running'`). |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`, inmutable | Marca de creación UTC. |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Marca de última actualización UTC. |

- **Índices**:
  - `ux_brevo_sync_runs_single_running` **único parcial** sobre `((1)) WHERE status = 'running'` — impone en el motor PostgreSQL un máximo absoluto de `1` corrida activa simultánea (`FR-013c`).
  - `ix_brevo_sync_runs_collection_id` (no parcial) sobre `(collection_id)` — satisface `A2_fk_without_index` para `fk_brevo_sync_runs_collection_id`.
  - `ix_brevo_sync_runs_started_at_desc` sobre `(started_at DESC, id DESC)` — consulta eficiente de la ventana deslizante de `3 corridas / 60 minutos` y de `FR-015`.
- **Triggers**:
  - `trg_brevo_sync_runs_before_update_set_updated_at`
  - `trg_brevo_sync_runs_before_update_immutable` (`public_id`, `list_id`, `purpose`, `collection_id`, `initiated_by`, `started_at`, `created_at`)
  - `trg_brevo_sync_runs_after_change_audit`: `audit.tg_log_change('id')`.

---

### 2.3 `zaven.brevo_propagation_outbox`

Cola efímera cifrada para garantizar la propagación hacia Brevo de `unsubscribe_lead` y `anonymize_lead` ante indisponibilidad temporal del proveedor (`FR-019`, `FR-012`).

| Columna | Tipo PostgreSQL | Restricciones / Valores | Descripción |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY`, `pk_brevo_propagation_outbox` | Clave primaria interna. |
| `lead_public_id` | `uuid` | `NOT NULL` | Identificador público del titular (trazabilidad sin correo en claro). |
| `operation` | `text` | `NOT NULL`, `IN ('unsubscribe','anonymize')` | Tipo de orden externa pendiente en Brevo. |
| `encrypted_email` | `bytea` | `NOT NULL`, `octet_length(encrypted_email) > 0` | Dirección cifrada con `Fernet` AEAD (clave derivada por HKDF-SHA256 desde `ZAVEN_SESSION_SECRET`). Se destruye vía `DELETE` físico inmediato al confirmar Brevo `2xx`/`404`. |
| `attempts` | `integer` | `NOT NULL DEFAULT 0`, `>= 0` | Número de intentos de drenaje realizados. |
| `last_error` | `text` | `NULL`, `char_length(last_error) <= 300` | Código/categoría de error saneado sin PII. |
| `next_retry_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Próximo instante UTC habilitado para reintento con retroceso exponencial. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha de encolamiento UTC. |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha de última actualización UTC. |

- **Índices**:
  - `ux_brevo_propagation_outbox_lead_op` único sobre `(lead_public_id, operation)` — garantiza deduplicación idempotente por titular y tipo de operación.
  - `ix_brevo_propagation_outbox_next_retry_at` sobre `(next_retry_at)` — barrido eficiente de órdenes vencidas.
- **Triggers**:
  - `trg_brevo_propagation_outbox_before_update_set_updated_at`
  - `trg_brevo_propagation_outbox_after_change_audit`: `audit.tg_log_change('id', 'encrypted_email')` — redacta `encrypted_email` como `"[redacted]"` en `audit.change_log` evitando cualquier retención residual en auditoría tras el `DELETE` físico.
- **Política dual de drenaje y concurrencia**:
  - **Preflight obligatorio (`create_campaign`, `send_campaign_now`, `start_contacts_sync`)**: Consulta `SELECT ... FROM zaven.brevo_propagation_outbox WHERE next_retry_at <= now() ORDER BY id ASC LIMIT 100 FOR UPDATE SKIP LOCKED`, ejecuta cada baja/eliminación en Brevo con `DELETE` físico inmediato tras `2xx`/`404` y, si permanecen órdenes sin poder drenarse por indisponibilidad activa de Brevo, bloquea el despacho con `HTTP 503 brevo_outbox_pending` (`SC-004`).
  - **Worker periódico en `lifespan` (`main.py`)**: Corrutina supervisada con intervalo `brevo_outbox_poll_seconds` (`60 s` por defecto, `0` para desactivar en pruebas aisladas) usando `FOR UPDATE SKIP LOCKED`, retroceso exponencial `min(3600, 30 * 2**attempts)` segundos y cancelación limpia (`task.cancel()` + `suppress(asyncio.CancelledError)`) al apagar la aplicación.

---

### 2.4 `zaven.marketing_audit_events`

Bitácora append-only inmutable de eventos administrativos, webhooks y rechazos de seguridad/validación/cuota, libre de PII y secretos (`FR-014`, `FR-015`).

| Columna | Tipo PostgreSQL | Restricciones / Valores | Descripción |
| --- | --- | --- | --- |
| `id` | `bigint` | `GENERATED ALWAYS AS IDENTITY`, `pk_marketing_audit_events` | Clave primaria interna. |
| `occurred_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Marca temporal UTC exacta del evento. |
| `actor` | `text` | `NOT NULL` | Identidad del actor (`google:{email}`, `api:{name}`, `webhook:brevo`, `public:unsubscribe`, `anonymous`). |
| `role` | `text` | `NOT NULL`, `IN ('admin','marketing','webhook','public','anonymous')` | Rol efectivo evaluado. |
| `action` | `text` | `NOT NULL`, `char_length(btrim(action)) BETWEEN 3 AND 64` | Acción normalizada (`campaign_create`, `campaign_schedule`, `campaign_send`, `contacts_sync_start`, `webhook_unsubscribe`, `webhook_bounced`, `webhook_rejected`, `propagation_unsubscribe`, `propagation_anonymize`, `rbac_denied`, etc.). |
| `outcome` | `text` | `NOT NULL`, `IN ('succeeded','rejected_validation','rejected_conflict','rejected_rate_limit','rejected_auth','rejected_forbidden','discarded_stale','queued_retry','provider_error')` | Resultado tipado del evento. |
| `http_status` | `smallint` | `NOT NULL`, `BETWEEN 100 AND 599` | Código HTTP resultante. |
| `campaign_public_id` | `uuid` | `NULL` | Referencia UUID de campaña (si aplica). |
| `brevo_campaign_id` | `bigint` | `NULL` | Referencia externa en Brevo (si aplica). |
| `template_id` | `bigint` | `NULL` | ID de plantilla Brevo (si aplica). |
| `list_id` | `bigint` | `NULL` | ID de lista Brevo (si aplica). |
| `sync_run_public_id` | `uuid` | `NULL` | Referencia UUID de corrida de sincronización (si aplica). |
| `lead_public_id` | `uuid` | `NULL` | Referencia UUID de suscriptor — jamás correo en claro ni `leads.id`. |
| `details` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Metadatos no sensibles (conteos, código de error tipado, sin claves PII ni secretos). |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Marca de inserción UTC (`A10`). |

- **Índices**:
  - `ix_marketing_audit_events_occurred_at_desc` sobre `(occurred_at DESC, id DESC)`.
  - `ix_marketing_audit_events_action_outcome` sobre `(action, outcome, occurred_at DESC)` — acelera agregaciones de `GET /admin/v1/marketing/metrics` (`FR-015`).
- **Triggers de inmutabilidad**:
  - `trg_marketing_audit_events_before_mutation_prevent`: `BEFORE UPDATE OR DELETE ... EXECUTE FUNCTION zaven.tg_prevent_mutation()`.
  - `trg_marketing_audit_events_before_truncate_prevent`: `BEFORE TRUNCATE ... EXECUTE FUNCTION zaven.tg_prevent_mutation()`.
  - Registro de `'marketing_audit_events'` en `allow_no_audit_trigger` de `backend/db/audit/schema_audit.sql` (análogo a `inventory_movements`).

---

## 3. Función `SECURITY DEFINER` Nueva y Matriz de Privilegios

### 3.1 `zaven.mark_lead_bounced(p_lead_public_id uuid) RETURNS integer`

- Definida con `LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven, pg_temp`.
- Actualiza únicamente las filas en `zaven.subscriptions` cuyo `lead_id` corresponde a `p_lead_public_id` (con `l.erased_at IS NULL`) y `s.status IN ('pending', 'active')`:
  - `status = 'bounced'`
  - `confirmation_token_hash = NULL`
  - `confirmation_expires_at = NULL`
- Respeta `ck_subscriptions_status_valid`, `ck_subscriptions_token_only_when_pending` y preserva inalteradas las columnas probatorias `consent_given_at`, `consent_policy_version`, `confirmed_at`, `capture_source` y `unsubscribed_at`.

### 3.2 Matriz de Privilegios (`REVOKE ALL FROM PUBLIC`)

| Objeto | `PUBLIC` | `zaven_web` | `zaven_admin` |
| --- | :---: | :---: | :---: |
| `zaven.email_campaigns` | Ninguno | Ninguno | `SELECT, INSERT, UPDATE` (sin `DELETE`) |
| `zaven.brevo_sync_runs` | Ninguno | Ninguno | `SELECT, INSERT, UPDATE` (sin `DELETE`) |
| `zaven.brevo_propagation_outbox` | Ninguno | Ninguno | `SELECT, INSERT, UPDATE, DELETE` (para destrucción física tras confirmación Brevo) |
| `zaven.marketing_audit_events` | Ninguno | Ninguno | `SELECT, INSERT` (append-only) |
| `zaven.mark_lead_bounced(uuid)` | Ninguno | Ninguno | `EXECUTE` |

---

## 4. Máquinas de Estado

### 4.1 Ciclo de Vida de `zaven.email_campaigns`

```text
                (crear sin envío/prog)
                        │
                        ▼
                     [draft] ──(crear con scheduledAt >= +5m)──► [scheduled]
                        │                                             │
            (sendNow + FOR UPDATE)                     (cumple horario / Brevo)
                        │                                             │
                        ▼                                             ▼
                    [sending] ◄───────────────────────────────────────┘
                     │  │  │
       ┌─────────────┘  │  └──────────────┐
       ▼                ▼                 ▼
    [sent]          [failed]         [cancelled] (o desde draft/scheduled en Brevo)
```

- **Estados no terminales reconciliados en cada consulta `FR-008`**: `draft`, `scheduled`, `sending`.
- **Estado `sent`**: terminal en cuanto a despacho, pero sus métricas resumidas se refrescan en `FR-008` si `last_reconciled_at` supera el TTL de `5 minutos` (`300 s`), y siempre en tiempo real en `FR-009` ("Ver detalle").
- **Estados terminales cerrados**: `failed`, `cancelled` (no requieren sondeo repetitivo salvo consulta explícita `FR-009`).
- **Transición de despacho desde ZAVEN (`FR-007`)**: únicamente `draft → sending` bajo bloqueo `FOR UPDATE`. Cualquier intento de envío sobre `scheduled`, `sending`, `sent`, `failed` o `cancelled` retorna `HTTP 409 Conflict`.

### 4.2 Ciclo de Vida de `zaven.brevo_sync_runs`

```text
[running] ──(todos los lotes OK)──► [completed]
    ├──(falla lote N > 1 tras lotes confirmados)──► [partial_failure]
    └──(falla lote 1 / precondición antes de confirmar)──► [failed]
```

### 4.3 Interacción sobre `zaven.subscriptions`

```text
[pending] ──(doble opt-in confirm_subscription)──► [active]
    │                                                │  │
    ├──(webhook unsubscribed / unsubscribe_lead)─────┘  ├──(webhook hardBounce / spam)──► [bounced]
    ▼                                                   │
[unsubscribed] ◄────────────────────────────────────────┘
    │
    └──(nuevo flujo íntegro register_lead + confirm_subscription con confirmed_at > unsubscribed_at)──► [active]
```

---

## 5. Esquema `sessionStorage` para Modo Demostración (`FR-017`)

Todas las claves de persistencia temporal del módulo en navegador usan estrictamente el prefijo normativo `zaven:demo:marketing:*` con `0` tráfico de red externo:

| Clave `sessionStorage` | Estructura JSON | Contenido Semilla Determinista |
| --- | --- | --- |
| `zaven:demo:marketing:campaigns` | `MarketingCampaignDetail[]` | `6` campañas cubriendo **Borrador**, **Programada**, **Enviando**, **Enviado**, **Fallida** y **Cancelada** (incluyendo una con `0` entregas para validar `0,00%`). |
| `zaven:demo:marketing:catalogs` | `MarketingCatalogsOut` | `3` plantillas activas, `2` listas destinatarias (con `default_list_id`), `2` remitentes verificados y colecciones publicadas para `launch_notification`. |
| `zaven:demo:marketing:subscribers` | `DemoMarketingSubscriber[]` | Base mixta determinista (`brand_news` activos, `launch_notification` por colección, `pending`, `unsubscribed`, `bounced` y anonimizados) para simular filtrado exacto por `purpose` y lotes. |
| `zaven:demo:marketing:sync_runs` | `SyncRunOut[]` | Historial de corridas simuladas con progreso por lotes y soporte de reanudación. |
| `zaven:demo:marketing:metrics` | `MarketingMetricsOut` | Contadores acumulados actualizados localmente por cada acción ejecutada en Modo Demostración. |

El botón global **"Restablecer datos demo"** en `AdminLayout.astro` borra todas las claves `zaven:demo:marketing:*` y regenera el estado semilla inicial de forma determinista.
