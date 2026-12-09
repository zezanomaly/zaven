-- 0016_brevo_email_campaigns.up.sql
-- Módulo administrativo de campañas de email marketing con Brevo API v3,
-- sincronización asíncrona por lotes filtrada por finalidad (Ley 1581 de 2012),
-- cola efímera cifrada para propagación saliente, bitácora inmutable sin PII
-- y transición a estado bounced ante rebotes duros o quejas de spam (036-brevo-email-campaigns).

SET search_path = zaven, pg_temp;

-- ============================================================================
-- 1. Tabla espejo de campañas zaven.email_campaigns
-- ============================================================================

CREATE TABLE zaven.email_campaigns (
  id                     bigint      GENERATED ALWAYS AS IDENTITY,
  public_id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  brevo_campaign_id      bigint      NOT NULL,
  idempotency_key        text        NULL,
  name                   text        NOT NULL,
  subject                text        NOT NULL,
  template_id            bigint      NOT NULL,
  list_id                bigint      NOT NULL,
  sender_id              bigint      NOT NULL,
  sender_email           text        NOT NULL,
  sender_name            text        NOT NULL,
  status                 text        NOT NULL DEFAULT 'draft',
  scheduled_at           timestamptz NULL,
  recipients_count       integer     NOT NULL DEFAULT 0,
  sent_count             integer     NOT NULL DEFAULT 0,
  delivered_count        integer     NOT NULL DEFAULT 0,
  unique_opens_count     integer     NOT NULL DEFAULT 0,
  unique_clicks_count    integer     NOT NULL DEFAULT 0,
  unsubscriptions_count  integer     NOT NULL DEFAULT 0,
  hard_bounces_count     integer     NOT NULL DEFAULT 0,
  soft_bounces_count     integer     NOT NULL DEFAULT 0,
  failure_reason         text        NULL,
  created_by             text        NOT NULL,
  dispatched_at          timestamptz NULL,
  completed_at           timestamptz NULL,
  last_reconciled_at     timestamptz NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_email_campaigns PRIMARY KEY (id),
  CONSTRAINT uq_email_campaigns_public_id UNIQUE (public_id),
  CONSTRAINT uq_email_campaigns_brevo_campaign_id UNIQUE (brevo_campaign_id),
  CONSTRAINT uq_email_campaigns_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT ck_email_campaigns_brevo_id_positive CHECK (brevo_campaign_id > 0),
  CONSTRAINT ck_email_campaigns_idempotency_key_format CHECK (
    idempotency_key IS NULL OR idempotency_key ~ '^[A-Za-z0-9_-]{16,128}$'
  ),
  CONSTRAINT ck_email_campaigns_name_bounds CHECK (
    char_length(btrim(name)) BETWEEN 3 AND 120
    AND name !~ '[\x00-\x1F\x7F]'
  ),
  CONSTRAINT ck_email_campaigns_subject_bounds CHECK (
    char_length(btrim(subject)) BETWEEN 3 AND 150
    AND subject !~ '[\x00-\x1F\x7F\r\n]'
  ),
  CONSTRAINT ck_email_campaigns_template_id_positive CHECK (template_id > 0),
  CONSTRAINT ck_email_campaigns_list_id_positive CHECK (list_id > 0),
  CONSTRAINT ck_email_campaigns_sender_id_positive CHECK (sender_id > 0),
  CONSTRAINT ck_email_campaigns_sender_email_format CHECK (
    char_length(sender_email) <= 254
    AND sender_email = lower(sender_email)
    AND sender_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  CONSTRAINT ck_email_campaigns_sender_name_bounds CHECK (
    char_length(btrim(sender_name)) BETWEEN 2 AND 80
  ),
  CONSTRAINT ck_email_campaigns_status_valid CHECK (
    status IN ('draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled')
  ),
  CONSTRAINT ck_email_campaigns_scheduled_requires_at CHECK (
    status <> 'scheduled' OR scheduled_at IS NOT NULL
  ),
  CONSTRAINT ck_email_campaigns_metrics_non_negative CHECK (
    recipients_count >= 0
    AND sent_count >= 0
    AND delivered_count >= 0
    AND unique_opens_count >= 0
    AND unique_clicks_count >= 0
    AND unsubscriptions_count >= 0
    AND hard_bounces_count >= 0
    AND soft_bounces_count >= 0
  ),
  CONSTRAINT ck_email_campaigns_failure_reason_length CHECK (
    failure_reason IS NULL OR char_length(failure_reason) <= 500
  ),
  CONSTRAINT ck_email_campaigns_created_by_non_empty CHECK (
    char_length(btrim(created_by)) BETWEEN 1 AND 160
  )
);

COMMENT ON TABLE zaven.email_campaigns IS
  'Registro espejo de control, concurrencia e historial de campañas de email marketing gestionadas desde ZAVEN hacia Brevo.';
COMMENT ON COLUMN zaven.email_campaigns.id IS
  'Clave primaria interna (nunca expuesta en contratos API).';
COMMENT ON COLUMN zaven.email_campaigns.public_id IS
  'Identificador público opaco UUID inmutable expuesto al panel administrativo.';
COMMENT ON COLUMN zaven.email_campaigns.brevo_campaign_id IS
  'Identificador numérico asignado por Brevo API v3 al crear la campaña.';
COMMENT ON COLUMN zaven.email_campaigns.status IS
  'Estado canónico cerrado: draft | scheduled | sending | sent | failed | cancelled.';
COMMENT ON COLUMN zaven.email_campaigns.last_reconciled_at IS
  'Última reconciliación de estado y métricas frente a Brevo (gobierna el TTL de 5 minutos en listados).';

CREATE INDEX ix_email_campaigns_created_at_desc
  ON zaven.email_campaigns (created_at DESC, id DESC);

CREATE INDEX ix_email_campaigns_reconcile
  ON zaven.email_campaigns (status, last_reconciled_at)
  WHERE status IN ('draft', 'scheduled', 'sending', 'sent');

CREATE TRIGGER trg_email_campaigns_before_update_set_updated_at
  BEFORE UPDATE ON zaven.email_campaigns
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

CREATE TRIGGER trg_email_campaigns_before_update_immutable
  BEFORE UPDATE ON zaven.email_campaigns
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('public_id', 'brevo_campaign_id', 'created_by', 'created_at');

CREATE TRIGGER trg_email_campaigns_before_delete_prevent
  BEFORE DELETE ON zaven.email_campaigns
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_prevent_mutation();

CREATE TRIGGER trg_email_campaigns_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.email_campaigns
  FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');

-- ============================================================================
-- 2. Tabla de corridas de sincronización masiva zaven.brevo_sync_runs
-- ============================================================================

CREATE TABLE zaven.brevo_sync_runs (
  id                     bigint      GENERATED ALWAYS AS IDENTITY,
  public_id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  list_id                bigint      NOT NULL,
  purpose                text        NOT NULL DEFAULT 'brand_news',
  collection_id          bigint      NULL,
  status                 text        NOT NULL DEFAULT 'running',
  total_eligible         integer     NOT NULL DEFAULT 0,
  batches_completed      integer     NOT NULL DEFAULT 0,
  batches_total          integer     NOT NULL DEFAULT 0,
  contacts_synced        integer     NOT NULL DEFAULT 0,
  contacts_excluded      integer     NOT NULL DEFAULT 0,
  contacts_failed        integer     NOT NULL DEFAULT 0,
  last_processed_lead_id bigint      NOT NULL DEFAULT 0,
  duration_ms            bigint      NULL,
  error_summary          text        NULL,
  initiated_by           text        NOT NULL,
  started_at             timestamptz NOT NULL DEFAULT now(),
  finished_at            timestamptz NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_brevo_sync_runs PRIMARY KEY (id),
  CONSTRAINT uq_brevo_sync_runs_public_id UNIQUE (public_id),
  CONSTRAINT fk_brevo_sync_runs_collection_id FOREIGN KEY (collection_id)
    REFERENCES zaven.collections (id) ON DELETE RESTRICT,
  CONSTRAINT ck_brevo_sync_runs_list_id_positive CHECK (list_id > 0),
  CONSTRAINT ck_brevo_sync_runs_purpose_valid CHECK (
    purpose IN ('brand_news', 'launch_notification')
  ),
  CONSTRAINT ck_brevo_sync_runs_purpose_collection CHECK (
    (purpose = 'launch_notification' AND collection_id IS NOT NULL)
    OR (purpose = 'brand_news' AND collection_id IS NULL)
  ),
  CONSTRAINT ck_brevo_sync_runs_status_valid CHECK (
    status IN ('running', 'completed', 'partial_failure', 'failed')
  ),
  CONSTRAINT ck_brevo_sync_runs_counts_non_negative CHECK (
    total_eligible >= 0
    AND batches_completed >= 0
    AND batches_total >= 0
    AND contacts_synced >= 0
    AND contacts_excluded >= 0
    AND contacts_failed >= 0
    AND last_processed_lead_id >= 0
  ),
  CONSTRAINT ck_brevo_sync_runs_duration_non_negative CHECK (
    duration_ms IS NULL OR duration_ms >= 0
  ),
  CONSTRAINT ck_brevo_sync_runs_error_summary_length CHECK (
    error_summary IS NULL OR char_length(error_summary) <= 500
  ),
  CONSTRAINT ck_brevo_sync_runs_finished_at_consistency CHECK (
    status = 'running' OR finished_at IS NOT NULL
  ),
  CONSTRAINT ck_brevo_sync_runs_initiated_by_non_empty CHECK (
    char_length(btrim(initiated_by)) BETWEEN 1 AND 160
  )
);

COMMENT ON TABLE zaven.brevo_sync_runs IS
  'Corridas asíncronas por lotes e idempotentes de sincronización de suscriptores confirmados hacia listas de Brevo.';
COMMENT ON COLUMN zaven.brevo_sync_runs.purpose IS
  'Finalidad legal filtrada conforme a la Ley 1581 de 2012: brand_news | launch_notification.';
COMMENT ON COLUMN zaven.brevo_sync_runs.last_processed_lead_id IS
  'Cursor determinista por zaven.leads.id del último lote confirmado para reanudación segura.';

CREATE UNIQUE INDEX ux_brevo_sync_runs_single_running
  ON zaven.brevo_sync_runs ((1))
  WHERE status = 'running';

CREATE INDEX ix_brevo_sync_runs_collection_id
  ON zaven.brevo_sync_runs (collection_id);

CREATE INDEX ix_brevo_sync_runs_started_at_desc
  ON zaven.brevo_sync_runs (started_at DESC, id DESC);

CREATE TRIGGER trg_brevo_sync_runs_before_update_set_updated_at
  BEFORE UPDATE ON zaven.brevo_sync_runs
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

CREATE TRIGGER trg_brevo_sync_runs_before_update_immutable
  BEFORE UPDATE ON zaven.brevo_sync_runs
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns(
    'public_id', 'list_id', 'purpose', 'collection_id', 'initiated_by', 'started_at', 'created_at'
  );

CREATE TRIGGER trg_brevo_sync_runs_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.brevo_sync_runs
  FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');

-- ============================================================================
-- 3. Cola efímera cifrada AEAD zaven.brevo_propagation_outbox (FR-019)
-- ============================================================================

CREATE TABLE zaven.brevo_propagation_outbox (
  id              bigint      GENERATED ALWAYS AS IDENTITY,
  lead_public_id  uuid        NOT NULL,
  operation       text        NOT NULL,
  encrypted_email bytea       NOT NULL,
  attempts        integer     NOT NULL DEFAULT 0,
  last_error      text        NULL,
  next_retry_at   timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_brevo_propagation_outbox PRIMARY KEY (id),
  CONSTRAINT ck_brevo_propagation_outbox_op_valid CHECK (
    operation IN ('unsubscribe', 'anonymize')
  ),
  CONSTRAINT ck_brevo_propagation_outbox_email_non_empty CHECK (
    octet_length(encrypted_email) > 0
  ),
  CONSTRAINT ck_brevo_propagation_outbox_attempts_non_negative CHECK (
    attempts >= 0
  ),
  CONSTRAINT ck_brevo_propagation_outbox_last_error_length CHECK (
    last_error IS NULL OR char_length(last_error) <= 300
  )
);

COMMENT ON TABLE zaven.brevo_propagation_outbox IS
  'Cola efímera cifrada AEAD para reintentar bajas y supresiones hacia Brevo ante indisponibilidad temporal; las filas se borran físicamente al confirmarse.';
COMMENT ON COLUMN zaven.brevo_propagation_outbox.encrypted_email IS
  'Correo cifrado con Fernet AEAD derivado de ZAVEN_SESSION_SECRET; redactado en auditoría y destruido al confirmar Brevo.';

CREATE UNIQUE INDEX ux_brevo_propagation_outbox_lead_op
  ON zaven.brevo_propagation_outbox (lead_public_id, operation);

CREATE INDEX ix_brevo_propagation_outbox_next_retry_at
  ON zaven.brevo_propagation_outbox (next_retry_at);

CREATE TRIGGER trg_brevo_propagation_outbox_before_update_set_updated_at
  BEFORE UPDATE ON zaven.brevo_propagation_outbox
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

CREATE TRIGGER trg_brevo_propagation_outbox_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.brevo_propagation_outbox
  FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id', 'encrypted_email');

-- ============================================================================
-- 4. Bitácora append-only libre de PII zaven.marketing_audit_events (FR-014)
-- ============================================================================

CREATE TABLE zaven.marketing_audit_events (
  id                  bigint      GENERATED ALWAYS AS IDENTITY,
  occurred_at         timestamptz NOT NULL DEFAULT now(),
  actor               text        NOT NULL,
  role                text        NOT NULL,
  action              text        NOT NULL,
  outcome             text        NOT NULL,
  http_status         smallint    NOT NULL,
  campaign_public_id  uuid        NULL,
  brevo_campaign_id   bigint      NULL,
  template_id         bigint      NULL,
  list_id             bigint      NULL,
  sync_run_public_id  uuid        NULL,
  lead_public_id      uuid        NULL,
  details             jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT pk_marketing_audit_events PRIMARY KEY (id),
  CONSTRAINT ck_marketing_audit_events_actor_non_empty CHECK (
    char_length(btrim(actor)) BETWEEN 1 AND 160
  ),
  CONSTRAINT ck_marketing_audit_events_role_valid CHECK (
    role IN ('admin', 'marketing', 'webhook', 'public', 'anonymous')
  ),
  CONSTRAINT ck_marketing_audit_events_action_bounds CHECK (
    char_length(btrim(action)) BETWEEN 3 AND 64
  ),
  CONSTRAINT ck_marketing_audit_events_outcome_valid CHECK (
    outcome IN (
      'succeeded',
      'rejected_validation',
      'rejected_conflict',
      'rejected_rate_limit',
      'rejected_auth',
      'rejected_forbidden',
      'discarded_stale',
      'queued_retry',
      'provider_error'
    )
  ),
  CONSTRAINT ck_marketing_audit_events_http_status_range CHECK (
    http_status BETWEEN 100 AND 599
  )
);

COMMENT ON TABLE zaven.marketing_audit_events IS
  'Bitácora inmutable append-only de acciones de marketing, webhooks y rechazos de seguridad/validación sin PII ni secretos.';

CREATE INDEX ix_marketing_audit_events_occurred_at_desc
  ON zaven.marketing_audit_events (occurred_at DESC, id DESC);

CREATE INDEX ix_marketing_audit_events_action_outcome
  ON zaven.marketing_audit_events (action, outcome, occurred_at DESC);

CREATE TRIGGER trg_marketing_audit_events_before_mutation_prevent
  BEFORE UPDATE OR DELETE ON zaven.marketing_audit_events
  FOR EACH ROW EXECUTE FUNCTION zaven.tg_prevent_mutation();

CREATE TRIGGER trg_marketing_audit_events_before_truncate_prevent
  BEFORE TRUNCATE ON zaven.marketing_audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION zaven.tg_prevent_mutation();

-- ============================================================================
-- 5. Función SECURITY DEFINER zaven.mark_lead_bounced(uuid) (FR-011)
-- ============================================================================

CREATE FUNCTION zaven.mark_lead_bounced(p_lead_public_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE zaven.subscriptions s
     SET status = 'bounced',
         confirmation_token_hash = NULL,
         confirmation_expires_at = NULL
    FROM zaven.leads l
   WHERE l.id = s.lead_id
     AND l.public_id = p_lead_public_id
     AND l.erased_at IS NULL
     AND s.status IN ('pending', 'active');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END
$$;

COMMENT ON FUNCTION zaven.mark_lead_bounced(uuid) IS
  'Transiciona a bounced las suscripciones vigentes de un titular tras rebote duro o queja de spam reportada por Brevo, conservando la evidencia de consentimiento.';

-- ============================================================================
-- 6. Matriz de privilegios mínimos (REVOKE PUBLIC + GRANT zaven_admin)
-- ============================================================================

REVOKE ALL ON TABLE zaven.email_campaigns FROM PUBLIC;
REVOKE ALL ON TABLE zaven.brevo_sync_runs FROM PUBLIC;
REVOKE ALL ON TABLE zaven.brevo_propagation_outbox FROM PUBLIC;
REVOKE ALL ON TABLE zaven.marketing_audit_events FROM PUBLIC;
REVOKE ALL ON FUNCTION zaven.mark_lead_bounced(uuid) FROM PUBLIC;

GRANT SELECT, INSERT, UPDATE ON TABLE zaven.email_campaigns TO zaven_admin;
GRANT SELECT, INSERT, UPDATE ON TABLE zaven.brevo_sync_runs TO zaven_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE zaven.brevo_propagation_outbox TO zaven_admin;
GRANT SELECT, INSERT ON TABLE zaven.marketing_audit_events TO zaven_admin;
GRANT EXECUTE ON FUNCTION zaven.mark_lead_bounced(uuid) TO zaven_admin;
