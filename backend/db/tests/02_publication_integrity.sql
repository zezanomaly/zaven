-- 02 · Regla de publicación (restricciones diferidas validadas al commit)
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col  bigint := test.collection('c-pub');
  v_p    bigint;
  v_xl   smallint := test.size_id('XL');
BEGIN
  -- pieza completa se puede publicar
  v_p := test.product('A1', v_col);
  PERFORM test.succeeds_at_commit(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'published', v_p), 'pieza completa se publica');

  -- sin variantes activas
  v_p := test.product('A2', v_col, 'draft', ARRAY[]::text[]);
  PERFORM test.throws_at_commit(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'published', v_p), '23514', 'publicar sin variantes activas falla', '%no_active_variants%');

  -- sin portada
  v_p := test.product('A3', v_col);
  DELETE FROM zaven.product_media WHERE product_id = v_p;
  PERFORM test.throws_at_commit(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'published', v_p), '23514', 'publicar sin portada falla', '%cover_image_missing%');

  -- talla ofrecida sin medidas en la guía (guía solo S,M,L; se agrega XL)
  v_p := test.product('A4', v_col, 'draft', ARRAY['S','M','XL']);
  PERFORM test.throws_at_commit(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'published', v_p), '23514', 'publicar con talla sin medidas falla', '%size_chart_missing_sizes%');

  -- ficha técnica incompleta (CHECK de fila)
  v_p := test.product('A5', v_col);
  UPDATE zaven.products SET specs_verified_at = NULL WHERE id = v_p;
  PERFORM test.throws(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'published', v_p), '23514', 'publicar sin ficha verificada falla (CHECK)', '%ck_products_published_requires_datasheet%');

  -- reordenar dentro de una transacción: publicar primero, completar después
  PERFORM test.succeeds_at_commit($s$
    WITH p AS (
      INSERT INTO zaven.products (collection_id, code, slug, name, price_cop, status, fit_type_id, print_technique_id,
                                  fabric_composition, care_instructions, size_chart_id, specs_verified_at)
      SELECT (SELECT id FROM zaven.collections WHERE slug='c-pub'), 'A6', 'a6', 'Pieza A6', 1000, 'published',
             (SELECT id FROM zaven.fit_types LIMIT 1), (SELECT id FROM zaven.print_techniques LIMIT 1),
             'x', 'y', (SELECT size_chart_id FROM zaven.products WHERE code='A1'), now()
      RETURNING id)
    INSERT INTO zaven.product_variants (product_id, color_id, size_id)
    SELECT p.id, test.color('BLK'), test.size_id('S') FROM p;
    INSERT INTO zaven.product_media (product_id, media_asset_id, role)
    SELECT id, test.media('a6.webp'), 'cover' FROM zaven.products WHERE code='A6';
  $s$, 'publicada insertada primero y completada en la misma transacción pasa al commit');

  -- invariante sostenida: no se puede dejar sin variantes a una pieza publicada
  v_p := (SELECT id FROM zaven.products WHERE code = 'A1');
  PERFORM test.throws_at_commit(format('UPDATE zaven.product_variants SET is_active=false WHERE product_id=%s', v_p), '23514', 'desactivar todas las variantes de una pieza publicada falla', '%no_active_variants%');
  PERFORM test.throws_at_commit(format('DELETE FROM zaven.product_media WHERE product_id=%s', v_p), '23514', 'quitar la portada de una pieza publicada falla', '%cover_image_missing%');
  PERFORM test.throws_at_commit(format('DELETE FROM zaven.size_chart_measurements WHERE size_chart_id=(SELECT size_chart_id FROM zaven.products WHERE id=%s) AND size_id=%s', v_p, test.size_id('S')), '23514', 'borrar una medida usada por una pieza publicada falla', '%size_chart_missing_sizes%');
  PERFORM test.throws_at_commit(format('INSERT INTO zaven.product_variants(product_id,color_id,size_id) VALUES (%s,%s,%s)', v_p, test.color('BLK'), v_xl), '23514', 'añadir talla sin medidas a pieza publicada falla', '%size_chart_missing_sizes%');

  -- salidas legítimas
  PERFORM test.succeeds_at_commit(format('UPDATE zaven.products SET status=%L WHERE id=%s', 'archived', v_p), 'archivar una pieza publicada es válido');
  PERFORM test.succeeds_at_commit(format('UPDATE zaven.product_variants SET is_active=false WHERE product_id=%s', v_p), 'archivada: ya se pueden desactivar variantes');
  PERFORM test.succeeds_at_commit(format('DELETE FROM zaven.products WHERE id=(SELECT id FROM zaven.products WHERE code=%L)', 'A6'), 'borrar una pieza publicada completa en cascada es válido');

  -- vista de preparación
  PERFORM test.eq((SELECT is_publishable FROM zaven.v_admin_product_readiness WHERE code = 'A4'), false, 'readiness: A4 no es publicable');
  PERFORM test.ok((SELECT 'size_chart_missing_sizes' = ANY (issues) FROM zaven.v_admin_product_readiness WHERE code = 'A4'), 'readiness: A4 lista size_chart_missing_sizes');
  PERFORM test.eq((SELECT is_publishable FROM zaven.v_admin_product_readiness WHERE code = 'A5'), false, 'readiness: A5 sin verificar no es publicable');
  PERFORM test.eq((SELECT count(*) FROM zaven.v_admin_integrity_issues), 0::bigint, 'integrity: sin violaciones tras operaciones válidas');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
