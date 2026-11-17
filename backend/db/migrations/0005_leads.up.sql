-- 0005_leads
-- Interesados en el lanzamiento y sus consentimientos.
-- Separación deliberada (ADR-007):
--   leads          = quién es (identidad mínima: correo y nombre opcional)
--   subscriptions  = qué autorizó, para qué finalidad y con qué evidencia
-- La finalidad específica y la prueba de autorización responden a la Ley 1581
-- de 2012 (hábeas data). Ver docs/11-seguridad-y-operacion.md.

CREATE TABLE zaven.leads (
  id          bigint      GENERATED ALWAYS AS IDENTITY,
  public_id   uuid        NOT NULL DEFAULT gen_random_uuid(),
  email       text        NOT NULL,
  full_name   text,
  erased_at   timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_leads PRIMARY KEY (id),
  CONSTRAINT uq_leads_public_id UNIQUE (public_id),
  CONSTRAINT uq_leads_email UNIQUE (email),
  CONSTRAINT ck_leads_email_format CHECK (
    char_length(email) <= 254
    AND email = lower(email)
    AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  CONSTRAINT ck_leads_full_name_length CHECK (full_name IS NULL OR char_length(btrim(full_name)) BETWEEN 1 AND 120)
);
COMMENT ON TABLE  zaven.leads IS 'Persona interesada. Dato personal: acceso restringido, excluido de auditoría de valores.';
COMMENT ON COLUMN zaven.leads.public_id IS 'Identificador no enumerable para enlaces públicos (darse de baja). El id interno nunca sale de la API.';
COMMENT ON COLUMN zaven.leads.email IS 'Correo normalizado en minúsculas. Tras una supresión se reemplaza por un marcador anónimo.';
COMMENT ON COLUMN zaven.leads.erased_at IS 'Momento de la supresión (anonimización) a solicitud del titular.';

CREATE TRIGGER trg_leads_before_update_set_updated_at
  BEFORE UPDATE ON zaven.leads FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_leads_before_update_immutable_public_id
  BEFORE UPDATE ON zaven.leads FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('public_id');

CREATE TABLE zaven.subscriptions (
  id                       bigint      GENERATED ALWAYS AS IDENTITY,
  lead_id                  bigint      NOT NULL,
  purpose                  text        NOT NULL,
  collection_id            bigint,
  status                   text        NOT NULL,
  capture_source           text        NOT NULL,
  consent_given_at         timestamptz NOT NULL,
  consent_policy_version   text        NOT NULL,
  confirmed_at             timestamptz,
  unsubscribed_at          timestamptz,
  confirmation_token_hash  bytea,
  confirmation_expires_at  timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_subscriptions PRIMARY KEY (id),
  CONSTRAINT uq_subscriptions_lead_purpose_collection
    UNIQUE NULLS NOT DISTINCT (lead_id, purpose, collection_id),
  CONSTRAINT fk_subscriptions_lead_id FOREIGN KEY (lead_id)
    REFERENCES zaven.leads (id) ON DELETE RESTRICT,
  CONSTRAINT fk_subscriptions_collection_id FOREIGN KEY (collection_id)
    REFERENCES zaven.collections (id) ON DELETE RESTRICT,
  CONSTRAINT ck_subscriptions_purpose_valid CHECK (purpose IN ('launch_notification','brand_news')),
  CONSTRAINT ck_subscriptions_status_valid CHECK (status IN ('pending','active','unsubscribed','bounced')),
  CONSTRAINT ck_subscriptions_purpose_matches_collection CHECK (
    (purpose = 'launch_notification' AND collection_id IS NOT NULL)
    OR (purpose = 'brand_news' AND collection_id IS NULL)),
  CONSTRAINT ck_subscriptions_capture_source_format CHECK (capture_source ~ '^[a-z0-9_]{1,60}$'),
  CONSTRAINT ck_subscriptions_consent_policy_version_length CHECK (char_length(btrim(consent_policy_version)) BETWEEN 1 AND 64),
  CONSTRAINT ck_subscriptions_active_requires_confirmed_at CHECK (status <> 'active' OR confirmed_at IS NOT NULL),
  CONSTRAINT ck_subscriptions_unsubscribed_requires_unsubscribed_at CHECK (status <> 'unsubscribed' OR unsubscribed_at IS NOT NULL),
  CONSTRAINT ck_subscriptions_pending_requires_token CHECK (
    status <> 'pending' OR (confirmation_token_hash IS NOT NULL AND confirmation_expires_at IS NOT NULL)),
  CONSTRAINT ck_subscriptions_token_only_when_pending CHECK (
    status = 'pending' OR (confirmation_token_hash IS NULL AND confirmation_expires_at IS NULL)),
  CONSTRAINT ck_subscriptions_token_hash_length CHECK (confirmation_token_hash IS NULL OR octet_length(confirmation_token_hash) = 32)
);
COMMENT ON TABLE  zaven.subscriptions IS 'Autorización de un interesado para una finalidad concreta, con evidencia de consentimiento.';
COMMENT ON COLUMN zaven.subscriptions.purpose IS 'launch_notification (avisar del lanzamiento de una colección) | brand_news (novedades generales de la marca).';
COMMENT ON COLUMN zaven.subscriptions.collection_id IS 'Obligatoria para launch_notification; NULL para brand_news.';
COMMENT ON COLUMN zaven.subscriptions.status IS 'pending (esperando confirmación de correo) | active | unsubscribed | bounced (rebote duro o queja de spam, informado por el proveedor de correo).';
COMMENT ON COLUMN zaven.subscriptions.capture_source IS 'Punto de captura en minúsculas (hero_form, footer_form...). Alimenta las estadísticas del panel.';
COMMENT ON COLUMN zaven.subscriptions.consent_given_at IS 'Momento en que el titular otorgó la autorización (evidencia).';
COMMENT ON COLUMN zaven.subscriptions.consent_policy_version IS 'Versión del texto de autorización/política de tratamiento de datos aceptada (evidencia). El texto se versiona en el repositorio.';
COMMENT ON COLUMN zaven.subscriptions.confirmed_at IS 'Momento en que la suscripción quedó activa (doble opt-in o consentimiento directo).';
COMMENT ON COLUMN zaven.subscriptions.confirmation_token_hash IS 'SHA-256 (32 bytes) del token de confirmación. El token en claro nunca se almacena.';

CREATE UNIQUE INDEX ux_subscriptions_confirmation_token_hash
  ON zaven.subscriptions (confirmation_token_hash) WHERE confirmation_token_hash IS NOT NULL;
-- Lista de envío de un lanzamiento: suscripciones activas por colección.
CREATE INDEX ix_subscriptions_collection_id_active
  ON zaven.subscriptions (collection_id) WHERE status = 'active';

CREATE TRIGGER trg_subscriptions_before_update_set_updated_at
  BEFORE UPDATE ON zaven.subscriptions FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
CREATE TRIGGER trg_subscriptions_before_update_immutable_identity
  BEFORE UPDATE ON zaven.subscriptions FOR EACH ROW
  EXECUTE FUNCTION zaven.tg_immutable_columns('lead_id','purpose','collection_id');

-- ============================================================ funciones
-- La API pública NO recibe INSERT/UPDATE sobre estas tablas: solo EXECUTE sobre
-- estas funciones (mínimo privilegio; un SQLi en la API no puede leer ni
-- modificar leads ajenos).

CREATE FUNCTION zaven.register_lead(
  p_email                   text,
  p_full_name               text,
  p_purpose                 text,
  p_collection_slug         text,
  p_capture_source          text,
  p_consent_policy_version  text,
  p_confirmation_token_hash bytea    DEFAULT NULL,
  p_confirmation_ttl        interval DEFAULT interval '48 hours'
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
DECLARE
  v_email          text := lower(btrim(p_email));
  v_name           text := NULLIF(btrim(p_full_name), '');
  v_collection_id  bigint;
  v_lead_id        bigint;
  v_sub_id         bigint;
  v_sub_status     text;
  v_new_status     text := CASE WHEN p_confirmation_token_hash IS NULL THEN 'active' ELSE 'pending' END;
BEGIN
  IF p_consent_policy_version IS NULL OR btrim(p_consent_policy_version) = '' THEN
    RAISE EXCEPTION 'zaven:consent_required' USING ERRCODE = '22023';
  END IF;

  IF p_purpose = 'launch_notification' THEN
    SELECT c.id INTO v_collection_id
      FROM zaven.collections c
     WHERE c.slug = p_collection_slug AND c.status = 'published';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'zaven:collection_not_available' USING ERRCODE = 'P0002';
    END IF;
  ELSIF p_purpose = 'brand_news' THEN
    v_collection_id := NULL;
  ELSE
    RAISE EXCEPTION 'zaven:invalid_purpose' USING ERRCODE = '22023';
  END IF;

  -- 1) identidad (el formato del correo lo valida ck_leads_email_format)
  INSERT INTO zaven.leads (email, full_name) VALUES (v_email, v_name)
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO v_lead_id;

  IF v_lead_id IS NULL THEN
    SELECT l.id INTO v_lead_id FROM zaven.leads l WHERE l.email = v_email;
    IF v_name IS NOT NULL THEN
      UPDATE zaven.leads SET full_name = v_name WHERE id = v_lead_id AND full_name IS NULL;
    END IF;
  END IF;

  -- 2) autorización
  INSERT INTO zaven.subscriptions (
    lead_id, purpose, collection_id, status, capture_source,
    consent_given_at, consent_policy_version,
    confirmed_at, confirmation_token_hash, confirmation_expires_at)
  VALUES (
    v_lead_id, p_purpose, v_collection_id, v_new_status, p_capture_source,
    now(), btrim(p_consent_policy_version),
    CASE WHEN v_new_status = 'active'  THEN now() END,
    CASE WHEN v_new_status = 'pending' THEN p_confirmation_token_hash END,
    CASE WHEN v_new_status = 'pending' THEN now() + p_confirmation_ttl END)
  ON CONFLICT ON CONSTRAINT uq_subscriptions_lead_purpose_collection DO NOTHING
  RETURNING id INTO v_sub_id;

  IF v_sub_id IS NOT NULL THEN
    RETURN CASE v_new_status WHEN 'active' THEN 'active' ELSE 'pending_confirmation' END;
  END IF;

  -- Ya existía: si está activa no se toca; en cualquier otro estado el titular
  -- está otorgando una autorización nueva (se renueva la evidencia).
  SELECT s.id, s.status INTO v_sub_id, v_sub_status
    FROM zaven.subscriptions s
   WHERE s.lead_id = v_lead_id AND s.purpose = p_purpose
     AND s.collection_id IS NOT DISTINCT FROM v_collection_id
   FOR UPDATE;

  IF v_sub_status = 'active' THEN
    RETURN 'already_active';
  END IF;

  UPDATE zaven.subscriptions
     SET status                  = v_new_status,
         capture_source          = p_capture_source,
         consent_given_at        = now(),
         consent_policy_version  = btrim(p_consent_policy_version),
         confirmed_at            = CASE WHEN v_new_status = 'active'  THEN now() END,
         unsubscribed_at         = NULL,
         confirmation_token_hash = CASE WHEN v_new_status = 'pending' THEN p_confirmation_token_hash END,
         confirmation_expires_at = CASE WHEN v_new_status = 'pending' THEN now() + p_confirmation_ttl END
   WHERE id = v_sub_id;

  RETURN CASE v_new_status WHEN 'active' THEN 'active' ELSE 'pending_confirmation' END;
END
$$;
COMMENT ON FUNCTION zaven.register_lead(text, text, text, text, text, text, bytea, interval) IS
  'Alta de interesado + autorización. Con p_confirmation_token_hash => doble opt-in (pending); sin él => activa. Devuelve active | pending_confirmation | already_active. Errores con prefijo zaven:.';

CREATE FUNCTION zaven.confirm_subscription(p_token_hash bytea) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
DECLARE
  v_id bigint;
BEGIN
  UPDATE zaven.subscriptions
     SET status = 'active', confirmed_at = now(),
         confirmation_token_hash = NULL, confirmation_expires_at = NULL
   WHERE confirmation_token_hash = p_token_hash
     AND status = 'pending'
     AND confirmation_expires_at > now()
  RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END
$$;
COMMENT ON FUNCTION zaven.confirm_subscription(bytea) IS 'Confirma una suscripción pendiente a partir del hash SHA-256 del token. true si se activó.';

CREATE FUNCTION zaven.unsubscribe_lead(p_lead_public_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE zaven.subscriptions s
     SET status = 'unsubscribed', unsubscribed_at = now(),
         confirmation_token_hash = NULL, confirmation_expires_at = NULL
    FROM zaven.leads l
   WHERE l.id = s.lead_id AND l.public_id = p_lead_public_id
     AND s.status IN ('pending','active');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END
$$;
COMMENT ON FUNCTION zaven.unsubscribe_lead(uuid) IS 'Baja de todas las suscripciones vigentes de un interesado (enlace de baja en un clic). Devuelve cuántas se dieron de baja.';

-- Supresión a solicitud del titular (Ley 1581, art. 8): se anonimizan los datos
-- personales y se conserva la fila para no romper la integridad ni las métricas.
CREATE FUNCTION zaven.anonymize_lead(p_lead_id bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
DECLARE
  v_public_id uuid;
BEGIN
  UPDATE zaven.leads
     SET email = 'erased-' || public_id::text || '@erased.invalid',
         full_name = NULL,
         erased_at = now()
   WHERE id = p_lead_id AND erased_at IS NULL
  RETURNING public_id INTO v_public_id;

  IF v_public_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE zaven.subscriptions
     SET status = 'unsubscribed',
         unsubscribed_at = COALESCE(unsubscribed_at, now()),
         confirmation_token_hash = NULL, confirmation_expires_at = NULL
   WHERE lead_id = p_lead_id AND status <> 'unsubscribed';
  RETURN true;
END
$$;
COMMENT ON FUNCTION zaven.anonymize_lead(bigint) IS 'Anonimiza un interesado (supresión). true si se aplicó, false si ya estaba anonimizado o no existe.';
