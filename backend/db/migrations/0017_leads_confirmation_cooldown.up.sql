-- 0017_leads_confirmation_cooldown
-- Control atómico de enfriamiento anti-mail bombing (15 min) y tope de 3 despachos
-- dentro de la ventana original de 48 horas en zaven.subscriptions (FR-004, FR-008, FR-016).

ALTER TABLE zaven.subscriptions
  ADD COLUMN last_confirmation_sent_at timestamptz,
  ADD COLUMN confirmation_send_count   smallint NOT NULL DEFAULT 0,
  ADD CONSTRAINT ck_subscriptions_confirmation_send_count_bounds
    CHECK (confirmation_send_count BETWEEN 0 AND 3);

COMMENT ON COLUMN zaven.subscriptions.last_confirmation_sent_at IS
  'Marca temporal del último despacho de correo de confirmación programado dentro del ciclo pendiente actual (enfriamiento de 15 minutos).';
COMMENT ON COLUMN zaven.subscriptions.confirmation_send_count IS
  'Conteo acumulado de despachos de confirmación dentro de la ventana vigente de 48 horas (tope máximo 3).';

CREATE OR REPLACE FUNCTION zaven.register_lead(
  p_email                   text,
  p_full_name               text,
  p_purpose                 text,
  p_collection_slug         text,
  p_capture_source          text,
  p_consent_policy_version  text,
  p_confirmation_token_hash bytea    DEFAULT NULL,
  p_confirmation_ttl        interval DEFAULT interval '48 hours'
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = zaven, pg_temp
AS $$
DECLARE
  v_email          text := lower(btrim(p_email));
  v_name           text := NULLIF(btrim(p_full_name), '');
  v_collection_id  bigint;
  v_lead_id        bigint;
  v_sub_id         bigint;
  v_sub_status     text;
  v_expires_at     timestamptz;
  v_last_sent_at   timestamptz;
  v_send_count     smallint;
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

  -- 1) identidad (resolución atómica segura ante carreras concurrentes)
  LOOP
    INSERT INTO zaven.leads (email, full_name) VALUES (v_email, v_name)
    ON CONFLICT (email) DO NOTHING
    RETURNING id INTO v_lead_id;

    EXIT WHEN v_lead_id IS NOT NULL;

    SELECT l.id INTO v_lead_id FROM zaven.leads l WHERE l.email = v_email;
    EXIT WHEN v_lead_id IS NOT NULL;
  END LOOP;

  IF v_name IS NOT NULL THEN
    UPDATE zaven.leads SET full_name = v_name WHERE id = v_lead_id AND full_name IS NULL;
  END IF;

  -- 2) autorización (doble opt-in con enfriamiento 15 min y tope 3 despachos)
  INSERT INTO zaven.subscriptions (
    lead_id, purpose, collection_id, status, capture_source,
    consent_given_at, consent_policy_version,
    confirmed_at, confirmation_token_hash, confirmation_expires_at,
    last_confirmation_sent_at, confirmation_send_count)
  VALUES (
    v_lead_id, p_purpose, v_collection_id, v_new_status, p_capture_source,
    now(), btrim(p_consent_policy_version),
    CASE WHEN v_new_status = 'active'  THEN now() END,
    CASE WHEN v_new_status = 'pending' THEN p_confirmation_token_hash END,
    CASE WHEN v_new_status = 'pending' THEN now() + p_confirmation_ttl END,
    CASE WHEN v_new_status = 'pending' THEN now() END,
    CASE WHEN v_new_status = 'pending' THEN 1 ELSE 0 END)
  ON CONFLICT ON CONSTRAINT uq_subscriptions_lead_purpose_collection DO NOTHING
  RETURNING id INTO v_sub_id;

  IF v_sub_id IS NOT NULL THEN
    RETURN CASE v_new_status WHEN 'active' THEN 'active' ELSE 'pending_confirmation' END;
  END IF;

  -- Ya existía: bloquear fila con FOR UPDATE para resolver carreras concurrentes atómicamente
  SELECT s.id, s.status, s.confirmation_expires_at, s.last_confirmation_sent_at, s.confirmation_send_count
    INTO v_sub_id, v_sub_status, v_expires_at, v_last_sent_at, v_send_count
    FROM zaven.subscriptions s
   WHERE s.lead_id = v_lead_id AND s.purpose = p_purpose
     AND s.collection_id IS NOT DISTINCT FROM v_collection_id
   FOR UPDATE;

  -- Estado 4: ya confirmado/activo
  IF v_sub_status = 'active' THEN
    RETURN 'already_active';
  END IF;

  -- Estado 2: pendiente vigente (< 48 h) bajo doble opt-in
  IF v_sub_status = 'pending' AND v_new_status = 'pending'
     AND v_expires_at IS NOT NULL AND v_expires_at > now() THEN
    -- Enfriamiento de 15 min o tope de 3 despachos dentro de la ventana original de 48 h
    IF (v_last_sent_at IS NOT NULL AND now() - v_last_sent_at < interval '15 minutes')
       OR v_send_count >= 3 THEN
      RETURN 'pending_throttled';
    END IF;

    -- Enfriamiento vencido (>= 15 min) y < 3 despachos: rota token sin extender confirmation_expires_at original
    UPDATE zaven.subscriptions
       SET capture_source            = p_capture_source,
           consent_given_at          = now(),
           consent_policy_version    = btrim(p_consent_policy_version),
           confirmation_token_hash   = p_confirmation_token_hash,
           last_confirmation_sent_at = now(),
           confirmation_send_count   = v_send_count + 1
     WHERE id = v_sub_id;

    RETURN 'pending_confirmation';
  END IF;

  -- Estados 3 y 5: pendiente expirado (<= now()), unsubscribed, bounced o activación directa
  UPDATE zaven.subscriptions
     SET status                    = v_new_status,
         capture_source            = p_capture_source,
         consent_given_at          = now(),
         consent_policy_version    = btrim(p_consent_policy_version),
         confirmed_at              = CASE WHEN v_new_status = 'active'  THEN now() ELSE NULL END,
         unsubscribed_at           = NULL,
         confirmation_token_hash   = CASE WHEN v_new_status = 'pending' THEN p_confirmation_token_hash ELSE NULL END,
         confirmation_expires_at   = CASE WHEN v_new_status = 'pending' THEN now() + p_confirmation_ttl ELSE NULL END,
         last_confirmation_sent_at = CASE WHEN v_new_status = 'pending' THEN now() ELSE NULL END,
         confirmation_send_count   = CASE WHEN v_new_status = 'pending' THEN 1 ELSE 0 END
   WHERE id = v_sub_id;

  RETURN CASE v_new_status WHEN 'active' THEN 'active' ELSE 'pending_confirmation' END;
END
$$;

COMMENT ON FUNCTION zaven.register_lead(text, text, text, text, text, text, bytea, interval) IS
  'Alta de interesado + autorización con enfriamiento de 15 min y tope de 3 despachos en ventana original de 48 h. Devuelve active | pending_confirmation | pending_throttled | already_active. Errores con prefijo zaven:.';

CREATE OR REPLACE FUNCTION zaven.confirm_subscription(p_token_hash bytea) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = zaven, pg_temp
AS $$
DECLARE
  v_id bigint;
BEGIN
  UPDATE zaven.subscriptions
     SET status                    = 'active',
         confirmed_at              = now(),
         confirmation_token_hash   = NULL,
         confirmation_expires_at   = NULL,
         last_confirmation_sent_at = NULL,
         confirmation_send_count   = 0
   WHERE confirmation_token_hash = p_token_hash
     AND status = 'pending'
     AND confirmation_expires_at > now()
  RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END
$$;

COMMENT ON FUNCTION zaven.confirm_subscription(bytea) IS
  'Confirma una suscripción pendiente a partir del hash SHA-256 del token y limpia contadores de enfriamiento. true si se activó.';

REVOKE ALL ON FUNCTION
  zaven.register_lead(text, text, text, text, text, text, bytea, interval),
  zaven.confirm_subscription(bytea)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  zaven.register_lead(text, text, text, text, text, text, bytea, interval),
  zaven.confirm_subscription(bytea)
TO zaven_web;
