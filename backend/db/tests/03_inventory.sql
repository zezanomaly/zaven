-- 03 · Inventario: libro de movimientos, niveles y conciliación
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col  bigint := test.collection('c-inv');
  v_p    bigint := test.product('I1', v_col);
  v_var  bigint;
  v_n    bigint;
BEGIN
  SELECT id INTO v_var FROM zaven.product_variants WHERE sku = 'ZVN-I1-BLK-S';

  PERFORM test.eq((SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = v_var), 0, 'toda variante nace con nivel en 0');

  PERFORM test.stock('ZVN-I1-BLK-S', 10);
  PERFORM test.eq((SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = v_var), 10, 'initial_stock +10 => on_hand 10');
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, -3, 'write_off');
  PERFORM test.eq((SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = v_var), 7, 'write_off -3 => on_hand 7');
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, 5, 'adjustment');
  PERFORM test.eq((SELECT on_hand FROM zaven.inventory_levels WHERE variant_id = v_var), 12, 'adjustment +5 => on_hand 12');

  -- reglas de signo y cero
  PERFORM test.throws(format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,-1,'restock')$q$, v_var), '23514', 'restock negativo rechazado', '%reason_matches_sign%');
  PERFORM test.throws(format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,2,'write_off')$q$, v_var), '23514', 'write_off positivo rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,0,'adjustment')$q$, v_var), '23514', 'delta 0 rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,1,'sale')$q$, v_var), '23514', 'motivo no reconocido rechazado');

  -- sin stock negativo, y el movimiento no queda registrado
  SELECT count(*) INTO v_n FROM zaven.inventory_movements WHERE variant_id = v_var;
  PERFORM test.throws(format($q$INSERT INTO zaven.inventory_movements(variant_id,quantity_delta,reason) VALUES (%s,-13,'write_off')$q$, v_var), '23514', 'dejar el stock negativo falla', '%ck_inventory_levels_on_hand_non_negative%');
  PERFORM test.eq((SELECT count(*) FROM zaven.inventory_movements WHERE variant_id = v_var), v_n, 'el movimiento rechazado no deja rastro');

  -- libro inmutable
  PERFORM test.throws('UPDATE zaven.inventory_movements SET note = ''x''', '23001', 'UPDATE del libro bloqueado');
  PERFORM test.throws('DELETE FROM zaven.inventory_movements', '23001', 'DELETE del libro bloqueado');
  PERFORM test.throws('TRUNCATE zaven.inventory_movements', '23001', 'TRUNCATE del libro bloqueado');

  -- autor
  PERFORM set_config('zaven.actor', 'staff:42', true);
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, 1, 'restock');
  PERFORM test.eq((SELECT created_by FROM zaven.inventory_movements WHERE variant_id = v_var ORDER BY id DESC LIMIT 1), 'staff:42', 'created_by toma zaven.actor');
  PERFORM set_config('zaven.actor', '', true);

  -- conciliación
  PERFORM test.eq((SELECT count(*) FROM zaven.v_admin_integrity_issues WHERE issue_type = 'inventory_ledger_mismatch'), 0::bigint, 'libro y niveles concilian');
  PERFORM test.eq((SELECT sum(quantity_delta) FROM zaven.inventory_movements WHERE variant_id = v_var), 13::bigint, 'suma del libro = 13');

  -- integridad referencial
  PERFORM test.throws(format('DELETE FROM zaven.product_variants WHERE id = %s', v_var), '23503', 'variante con historial no se puede borrar');
  PERFORM test.ok((SELECT count(*) = 1 FROM zaven.product_variants WHERE sku = 'ZVN-I1-BLK-M') AND
                  (SELECT count(*) = 1 FROM zaven.inventory_levels WHERE variant_id = (SELECT id FROM zaven.product_variants WHERE sku='ZVN-I1-BLK-M')), 'variante M tiene su nivel');
  DELETE FROM zaven.product_variants WHERE sku = 'ZVN-I1-BLK-M';
  PERFORM test.eq((SELECT count(*) FROM zaven.v_admin_integrity_issues), 0::bigint, 'borrar variante sin historial elimina su nivel (cascade)');

  -- umbral
  UPDATE zaven.inventory_levels SET low_stock_threshold = 5 WHERE variant_id = v_var;
  PERFORM test.eq((SELECT availability_status FROM zaven.v_variant_stock WHERE variant_id = v_var), 'available', 'umbral 5 con 13 en mano => available');
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, -9, 'write_off');
  PERFORM test.eq((SELECT availability_status FROM zaven.v_variant_stock WHERE variant_id = v_var), 'low_stock', '4 en mano con umbral 5 => low_stock');
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, -4, 'write_off');
  PERFORM test.eq((SELECT availability_status FROM zaven.v_variant_stock WHERE variant_id = v_var), 'sold_out', '0 en mano => sold_out');
  UPDATE zaven.inventory_levels SET low_stock_threshold = 0 WHERE variant_id = v_var;
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason) VALUES (v_var, 2, 'restock');
  PERFORM test.eq((SELECT availability_status FROM zaven.v_variant_stock WHERE variant_id = v_var), 'available', 'umbral 0 desactiva low_stock');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
