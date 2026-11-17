-- 04 · Interesados y suscripciones (funciones de captura, consentimiento, supresión)
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col   bigint := test.collection('c-lead');
  v_draft bigint := test.collection('c-draft', 'draft');
  v_r     text;
  v_pub   uuid;
  v_lead  bigint;
  v_h1    bytea := sha256('token-1'::bytea);
  v_h2    bytea := sha256('token-2'::bytea);
BEGIN
  -- alta directa (sin doble opt-in)
  v_r := zaven.register_lead('  Ana@Example.COM ', ' Ana ', 'launch_notification', 'c-lead', 'hero_form', 'pol-v1');
  PERFORM test.eq(v_r, 'active', 'alta directa => active');
  PERFORM test.eq((SELECT email FROM zaven.leads WHERE full_name = 'Ana'), 'ana@example.com', 'correo normalizado (trim + minúsculas)');
  PERFORM test.ok((SELECT confirmed_at IS NOT NULL AND consent_given_at IS NOT NULL AND consent_policy_version = 'pol-v1'
                     FROM zaven.subscriptions s JOIN zaven.leads l ON l.id = s.lead_id WHERE l.email = 'ana@example.com'), 'evidencia de consentimiento guardada');
  PERFORM test.eq(zaven.register_lead('ana@example.com', NULL, 'launch_notification', 'c-lead', 'footer_form', 'pol-v1'), 'already_active', 'repetir => already_active');
  PERFORM test.eq((SELECT count(*) FROM zaven.subscriptions), 1::bigint, 'sin duplicados');
  PERFORM test.eq((SELECT capture_source FROM zaven.subscriptions), 'hero_form', 'already_active no sobrescribe la evidencia original');

  -- doble opt-in
  v_r := zaven.register_lead('bea@example.com', 'Bea', 'launch_notification', 'c-lead', 'hero_form', 'pol-v1', v_h1);
  PERFORM test.eq(v_r, 'pending_confirmation', 'con token => pending_confirmation');
  PERFORM test.eq((SELECT status FROM zaven.subscriptions s JOIN zaven.leads l ON l.id=s.lead_id WHERE l.email='bea@example.com'), 'pending', 'queda pending');
  PERFORM test.eq(zaven.confirm_subscription(sha256('otro'::bytea)), false, 'token desconocido no confirma');
  PERFORM test.eq(zaven.confirm_subscription(v_h1), true, 'token correcto confirma');
  PERFORM test.ok((SELECT confirmation_token_hash IS NULL AND status = 'active' FROM zaven.subscriptions s JOIN zaven.leads l ON l.id=s.lead_id WHERE l.email='bea@example.com'), 'tras confirmar: activa y sin token');
  PERFORM test.eq(zaven.confirm_subscription(v_h1), false, 'el token no se reutiliza');

  -- token vencido
  v_r := zaven.register_lead('cris@example.com', NULL, 'brand_news', NULL, 'footer_form', 'pol-v1', v_h2, interval '-1 hour');
  PERFORM test.eq(zaven.confirm_subscription(v_h2), false, 'token vencido no confirma');

  -- brand_news ignora colección
  PERFORM test.ok((SELECT collection_id IS NULL FROM zaven.subscriptions s JOIN zaven.leads l ON l.id=s.lead_id WHERE l.email='cris@example.com'), 'brand_news sin colección');

  -- baja y re-alta
  SELECT public_id, id INTO v_pub, v_lead FROM zaven.leads WHERE email = 'ana@example.com';
  PERFORM test.eq(zaven.unsubscribe_lead(v_pub), 1, 'baja: 1 suscripción');
  PERFORM test.ok((SELECT status = 'unsubscribed' AND unsubscribed_at IS NOT NULL FROM zaven.subscriptions WHERE lead_id = v_lead), 'estado unsubscribed con fecha');
  PERFORM test.eq(zaven.unsubscribe_lead(v_pub), 0, 'baja repetida es inocua');
  PERFORM test.eq(zaven.register_lead('ana@example.com', NULL, 'launch_notification', 'c-lead', 'hero_form', 'pol-v2'), 'active', 're-alta => active');
  PERFORM test.ok((SELECT unsubscribed_at IS NULL AND consent_policy_version = 'pol-v2' FROM zaven.subscriptions WHERE lead_id = v_lead), 're-alta renueva evidencia y limpia la baja');

  -- validaciones
  PERFORM test.throws($q$SELECT zaven.register_lead('no-es-correo','x','brand_news',NULL,'hero_form','v1')$q$, '23514', 'correo inválido rechazado', '%ck_leads_email_format%');
  PERFORM test.throws($q$SELECT zaven.register_lead('d@example.com','x','brand_news',NULL,'hero_form','  ')$q$, '22023', 'sin consentimiento rechazado', 'zaven:consent_required');
  PERFORM test.throws($q$SELECT zaven.register_lead('d@example.com','x','spam',NULL,'hero_form','v1')$q$, '22023', 'finalidad inválida rechazada', 'zaven:invalid_purpose');
  PERFORM test.throws($q$SELECT zaven.register_lead('d@example.com','x','launch_notification','c-draft','hero_form','v1')$q$, 'P0002', 'colección en borrador no admite interesados', 'zaven:collection_not_available');
  PERFORM test.throws($q$SELECT zaven.register_lead('d@example.com','x','launch_notification',NULL,'hero_form','v1')$q$, 'P0002', 'launch_notification sin colección rechazada');
  PERFORM test.throws($q$SELECT zaven.register_lead('d@example.com','x','brand_news',NULL,'Hero Form','v1')$q$, '23514', 'capture_source inválido rechazado');

  -- reglas a nivel de tabla (defensa en profundidad)
  PERFORM test.throws(format($q$INSERT INTO zaven.subscriptions(lead_id,purpose,collection_id,status,capture_source,consent_given_at,consent_policy_version) VALUES (%s,'brand_news',%s,'unsubscribed','x',now(),'v')$q$, v_lead, v_col), '23514', 'brand_news con colección rechazada');
  PERFORM test.throws(format($q$UPDATE zaven.subscriptions SET confirmation_token_hash = sha256('z'::bytea) WHERE lead_id = %s$q$, v_lead), '23514', 'token solo en estado pending', '%token_only_when_pending%');
  PERFORM test.throws(format($q$UPDATE zaven.subscriptions SET purpose = 'brand_news' WHERE lead_id = %s$q$, v_lead), '23001', 'identidad de la suscripción inmutable');
  PERFORM test.throws(format($q$UPDATE zaven.leads SET public_id = gen_random_uuid() WHERE id = %s$q$, v_lead), '23001', 'public_id inmutable');

  -- supresión
  PERFORM test.eq(zaven.anonymize_lead(v_lead), true, 'anonimizar interesado');
  PERFORM test.ok((SELECT email LIKE 'erased-%@erased.invalid' AND full_name IS NULL AND erased_at IS NOT NULL FROM zaven.leads WHERE id = v_lead), 'datos personales reemplazados');
  PERFORM test.ok((SELECT bool_and(status = 'unsubscribed') FROM zaven.subscriptions WHERE lead_id = v_lead), 'suscripciones dadas de baja');
  PERFORM test.eq(zaven.anonymize_lead(v_lead), false, 'anonimizar dos veces => false');
  PERFORM test.eq(zaven.register_lead('ana@example.com', 'Ana', 'brand_news', NULL, 'hero_form', 'pol-v3'), 'active', 'el mismo correo puede volver a registrarse como lead nuevo');
  PERFORM test.eq((SELECT count(*) FROM zaven.leads WHERE email = 'ana@example.com'), 1::bigint, 'un lead nuevo con ese correo');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
