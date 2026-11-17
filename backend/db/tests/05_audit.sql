-- 05 · Auditoría de datos
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col  bigint;
  v_n    bigint;
  v_tx   bigint;
BEGIN
  PERFORM set_config('zaven.actor', 'staff:7', true);
  v_col := test.collection('c-aud', 'draft');

  PERFORM test.ok((SELECT action = 'INSERT' AND actor = 'staff:7' AND new_data ->> 'slug' = 'c-aud' AND old_data IS NULL
                     FROM audit.change_log WHERE table_name = 'collections' AND record_id = v_col::text), 'INSERT registrado con actor y valores');

  UPDATE zaven.collections SET name = 'Nombre nuevo' WHERE id = v_col;
  PERFORM test.ok((SELECT changed_columns = ARRAY['name'] AND old_data ->> 'name' = 'Colección c-aud' AND new_data ->> 'name' = 'Nombre nuevo'
                     FROM audit.change_log WHERE table_name = 'collections' AND record_id = v_col::text AND action = 'UPDATE'), 'UPDATE registra columnas cambiadas y valores');

  SELECT count(*) INTO v_n FROM audit.change_log;
  UPDATE zaven.collections SET name = name WHERE id = v_col;
  PERFORM test.eq((SELECT count(*) FROM audit.change_log), v_n, 'UPDATE sin cambio de datos (solo updated_at) no se registra');

  PERFORM set_config('zaven.actor', '', true);
  PERFORM test.eq(zaven.current_actor(), session_user::text, 'sin zaven.actor se usa session_user');

  -- transacción: mismas filas comparten transaction_id
  PERFORM test.eq((SELECT count(DISTINCT transaction_id) FROM audit.change_log WHERE table_name = 'collections'), 1::bigint, 'cambios de una transacción comparten transaction_id');

  -- clave compuesta
  PERFORM test.product('AU1', v_col);
  PERFORM test.ok(EXISTS (SELECT 1 FROM audit.change_log WHERE table_name = 'size_chart_measurements' AND record_id ~ '^[0-9]+,[0-9]+$'), 'clave compuesta se registra como "a,b"');

  -- DELETE
  DELETE FROM zaven.product_media WHERE product_id = (SELECT id FROM zaven.products WHERE code = 'AU1');
  PERFORM test.ok(EXISTS (SELECT 1 FROM audit.change_log WHERE table_name = 'product_media' AND action = 'DELETE' AND old_data IS NOT NULL AND new_data IS NULL), 'DELETE conserva el valor anterior');

  -- inventario: movimientos NO duplican el cambio de on_hand en la bitácora; el umbral sí
  PERFORM test.stock('ZVN-AU1-BLK-S', 5);
  PERFORM test.eq((SELECT count(*) FROM audit.change_log WHERE table_name = 'inventory_levels'), 0::bigint, 'cambios de on_hand vía libro no se auditan dos veces');
  UPDATE zaven.inventory_levels SET low_stock_threshold = 2;
  PERFORM test.ok(EXISTS (SELECT 1 FROM audit.change_log WHERE table_name = 'inventory_levels' AND changed_columns = ARRAY['low_stock_threshold']), 'cambio de umbral sí se audita');

  -- datos personales enmascarados
  PERFORM zaven.register_lead('Secreto.Persona@Example.com', 'Persona Secreta', 'brand_news', NULL, 'hero_form', 'v1', sha256('tok'::bytea));
  PERFORM zaven.confirm_subscription(sha256('tok'::bytea));
  PERFORM test.ok(EXISTS (SELECT 1 FROM audit.change_log WHERE table_name = 'leads' AND action = 'INSERT' AND new_data ->> 'email' = '[redacted]'), 'leads: correo enmascarado');
  PERFORM test.eq((SELECT count(*) FROM audit.change_log WHERE old_data::text ~* 'secreto|persona' OR new_data::text ~* 'secreto|persona'), 0::bigint, 'ningún dato personal en la bitácora');
  PERFORM test.eq((SELECT count(*) FROM audit.change_log WHERE table_name = 'subscriptions' AND (new_data -> 'confirmation_token_hash') NOT IN ('"[redacted]"'::jsonb, 'null'::jsonb)), 0::bigint, 'suscripciones: hash del token enmascarado');
  PERFORM zaven.anonymize_lead((SELECT id FROM zaven.leads LIMIT 1));
  PERFORM test.ok(EXISTS (SELECT 1 FROM audit.change_log WHERE table_name = 'leads' AND action = 'UPDATE' AND 'erased_at' = ANY (changed_columns)), 'la supresión queda registrada sin exponer el dato');

  -- append-only
  PERFORM test.throws('UPDATE audit.change_log SET actor = ''x''', '23001', 'UPDATE de la bitácora bloqueado');
  PERFORM test.throws('DELETE FROM audit.change_log', '23001', 'DELETE de la bitácora bloqueado');
  PERFORM test.throws('TRUNCATE audit.change_log', '23001', 'TRUNCATE de la bitácora bloqueado');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
