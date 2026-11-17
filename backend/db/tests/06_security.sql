-- 06 · Seguridad: matriz de privilegios por rol y endurecimiento de funciones
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col bigint := test.collection('c-sec');
  v_p   bigint := test.product('S1', v_col, 'published');
  v_var bigint;
BEGIN
  PERFORM test.stock('ZVN-S1-BLK-S', 5);
  SELECT id INTO v_var FROM zaven.product_variants WHERE sku = 'ZVN-S1-BLK-S';

  -- ningún privilegio para PUBLIC
  PERFORM test.eq((SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace,
                          LATERAL aclexplode(c.relacl) a
                    WHERE n.nspname IN ('zaven','audit') AND a.grantee = 0), 0::bigint, 'PUBLIC no tiene privilegios sobre tablas/vistas');
  PERFORM test.eq((SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace,
                          LATERAL aclexplode(p.proacl) a
                    WHERE n.nspname IN ('zaven','audit') AND a.grantee = 0 AND p.prokind = 'f'
                      AND p.proname IN ('register_lead','confirm_subscription','unsubscribe_lead','anonymize_lead')), 0::bigint, 'funciones de escritura sensibles no son ejecutables por PUBLIC');

  -- toda función SECURITY DEFINER fija su search_path
  PERFORM test.eq((SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname IN ('zaven','audit') AND p.prosecdef
                      AND NOT EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) c WHERE c LIKE 'search_path=%')), 0::bigint, 'todas las SECURITY DEFINER fijan search_path');

  -- ------------------------------------------------------------ zaven_web
  PERFORM test.eq(test.scalar_as('zaven_web', 'SELECT count(*) FROM zaven.v_public_products'), '1', 'web: lee v_public_products');
  PERFORM test.eq(test.as_role('zaven_web', 'SELECT * FROM zaven.products'), '42501', 'web: sin acceso a tablas base');
  PERFORM test.eq(test.as_role('zaven_web', 'SELECT * FROM zaven.leads'), '42501', 'web: no lee leads');
  PERFORM test.eq(test.as_role('zaven_web', 'SELECT * FROM zaven.v_admin_inventory'), '42501', 'web: no lee vistas de administración');
  PERFORM test.eq(test.as_role('zaven_web', $q$INSERT INTO zaven.leads(email) VALUES ('x@example.com')$q$), '42501', 'web: no inserta leads directamente');
  PERFORM test.eq(test.as_role('zaven_web', 'SELECT * FROM audit.change_log'), '42501', 'web: no lee la bitácora');
  PERFORM test.eq(test.as_role('zaven_web', $q$SELECT zaven.register_lead('w@example.com','W','brand_news',NULL,'hero_form','v1')$q$), 'OK', 'web: sí puede registrar leads vía función');
  PERFORM test.eq(test.as_role('zaven_web', 'SELECT zaven.anonymize_lead(1)'), '42501', 'web: no puede anonimizar');
  PERFORM test.eq(test.as_role('zaven_web', $q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (1,1,'restock')$q$), '42501', 'web: no mueve inventario');

  -- ---------------------------------------------------------- zaven_admin
  PERFORM test.eq(test.as_role('zaven_admin', $q$INSERT INTO zaven.collections(slug,name) VALUES ('c-adm','Adm')$q$), 'OK', 'admin: crea colecciones');
  PERFORM test.eq(test.as_role('zaven_admin', format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,3,'restock')$q$, v_var)), 'OK', 'admin: registra movimientos (el trigger SECURITY DEFINER actualiza el nivel)');
  PERFORM test.eq((SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = v_var), 8, 'nivel actualizado por el trigger');
  PERFORM test.eq(test.as_role('zaven_admin', format('UPDATE zaven.inventory_levels SET on_hand = 999 WHERE variant_id = %s', v_var)), '42501', 'admin: NO puede editar on_hand');
  PERFORM test.eq(test.as_role('zaven_admin', format('UPDATE zaven.inventory_levels SET low_stock_threshold = 3 WHERE variant_id = %s', v_var)), 'OK', 'admin: sí puede editar el umbral');
  PERFORM test.eq(test.as_role('zaven_admin', 'UPDATE zaven.inventory_movements SET note = ''x'''), '42501', 'admin: no edita el libro');
  PERFORM test.eq(test.as_role('zaven_admin', 'DELETE FROM zaven.inventory_movements'), '42501', 'admin: no borra el libro');
  PERFORM test.eq(test.as_role('zaven_admin', 'SELECT count(*) FROM zaven.leads'), 'OK', 'admin: lee leads');
  PERFORM test.eq(test.as_role('zaven_admin', 'UPDATE zaven.leads SET full_name = ''x'''), '42501', 'admin: no edita leads directamente');
  PERFORM test.eq(test.as_role('zaven_admin', 'INSERT INTO audit.change_log(actor,table_name,record_id,action,new_data) VALUES (''a'',''t'',''1'',''INSERT'',''{}'')'), '42501', 'admin: no escribe en la bitácora');
  PERFORM test.eq(test.as_role('zaven_admin', 'DELETE FROM audit.change_log'), '42501', 'admin: no borra la bitácora');
  PERFORM test.eq(test.as_role('zaven_admin', 'SELECT count(*) FROM audit.change_log'), 'OK', 'admin: lee la bitácora');
  PERFORM test.eq(test.as_role('zaven_admin', $q$SELECT zaven.register_lead('a@example.com','A','brand_news',NULL,'hero_form','v1')$q$), '42501', 'admin: la captura pública no es suya');
  PERFORM test.eq(test.as_role('zaven_admin', 'TRUNCATE zaven.products CASCADE'), '42501', 'admin: sin TRUNCATE');
  PERFORM test.eq(test.as_role('zaven_admin', 'DROP TABLE zaven.products'), '42501', 'admin: sin DDL');

  -- -------------------------------------------------------- zaven_analyst
  PERFORM test.eq(test.as_role('zaven_analyst', 'SELECT count(*) FROM zaven.v_analytics_subscriptions_daily'), 'OK', 'analyst: lee analítica agregada');
  PERFORM test.eq(test.as_role('zaven_analyst', 'SELECT count(*) FROM zaven.leads'), '42501', 'analyst: no lee leads');
  PERFORM test.eq(test.as_role('zaven_analyst', 'SELECT count(*) FROM zaven.subscriptions'), '42501', 'analyst: no lee suscripciones');
  PERFORM test.eq(test.as_role('zaven_analyst', 'SELECT count(*) FROM audit.change_log'), '42501', 'analyst: no lee la bitácora');
  PERFORM test.eq(test.as_role('zaven_analyst', 'INSERT INTO zaven.collections(slug,name) VALUES (''z'',''z'')'), '42501', 'analyst: solo lectura');

  -- las vistas públicas no exponen cantidades ni datos personales
  PERFORM test.eq((SELECT count(*) FROM information_schema.columns
                    WHERE table_schema = 'zaven' AND table_name LIKE 'v_public_%'
                      AND column_name IN ('on_hand','low_stock_threshold','email','full_name','quantity_delta')), 0::bigint, 'vistas públicas sin cantidades ni datos personales');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
