-- 0017_leads_confirmation_cooldown (down — solo dev/test)
-- Revierte columnas de enfriamiento y restaura versiones previas de register_lead y confirm_subscription.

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

  INSERT INTO zaven.leads (email, full_name) VALUES (v_email, v_name)
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO v_lead_id;

  IF v_lead_id IS NULL THEN
    SELECT l.id INTO v_lead_id FROM zaven.leads l WHERE l.email = v_email;
    IF v_name IS NOT NULL THEN
      UPDATE zaven.leads SET full_name = v_name WHERE id = v_lead_id AND full_name IS NULL;
    END IF;
  END IF;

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

CREATE OR REPLACE FUNCTION zaven.confirm_subscription(p_token_hash bytea) RETURNS boolean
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

COMMENT ON FUNCTION zaven.confirm_subscription(bytea) IS
  'Confirma una suscripción pendiente a partir del hash SHA-256 del token. true si se activó.';

REVOKE ALL ON FUNCTION
  zaven.register_lead(text, text, text, text, text, text, bytea, interval),
  zaven.confirm_subscription(bytea)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  zaven.register_lead(text, text, text, text, text, text, bytea, interval),
  zaven.confirm_subscription(bytea)
TO zaven_web;

ALTER TABLE zaven.subscriptions
  DROP CONSTRAINT IF EXISTS ck_subscriptions_confirmation_send_count_bounds,
  DROP COLUMN IF EXISTS confirmation_send_count,
  DROP COLUMN IF EXISTS last_confirmation_sent_at;
