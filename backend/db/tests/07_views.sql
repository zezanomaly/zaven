-- 07 · Vistas públicas: reglas de visibilidad y disponibilidad
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_live   bigint := test.collection('live', 'published', interval '-1 day');
  v_soon   bigint := test.collection('soon', 'published', interval '7 days');
  v_draft  bigint := test.collection('draft', 'draft', interval '-1 day');
  v_arch   bigint := test.collection('old', 'archived', interval '-30 days');
  v_a      bigint;
  v_blk    smallint := test.color('BLK');
  v_ivr    smallint := test.color('IVR');
BEGIN
  -- piezas en cada contexto
  v_a := test.product('LV1', v_live, 'published', ARRAY['S','M']);
  PERFORM test.product('LV2', v_live, 'draft');
  PERFORM test.product('LV3', v_live, 'archived');
  PERFORM test.product('SN1', v_soon, 'published');
  PERFORM test.product('DR1', v_draft);

  -- colecciones
  PERFORM test.eq((SELECT array_agg(slug ORDER BY slug) FROM zaven.v_public_collections), ARRAY['live','soon'], 'solo colecciones publicadas (live y teaser)');
  PERFORM test.eq((SELECT launch_phase FROM zaven.v_public_collections WHERE slug = 'soon'), 'upcoming', 'colección futura = upcoming');
  PERFORM test.eq((SELECT launch_phase FROM zaven.v_public_collections WHERE slug = 'live'), 'live', 'colección pasada = live');

  -- piezas
  PERFORM test.eq((SELECT array_agg(code ORDER BY code) FROM zaven.v_public_products), ARRAY['LV1'], 'solo piezas publicadas de colecciones en vivo');
  PERFORM test.eq((SELECT count(*) FROM zaven.v_public_variants WHERE product_slug = 'sn1'), 0::bigint, 'variantes de colección futura ocultas');
  PERFORM test.eq((SELECT count(*) FROM zaven.v_public_product_media WHERE product_slug = 'sn1'), 0::bigint, 'imágenes de colección futura ocultas');
  PERFORM test.eq((SELECT count(*) FROM zaven.v_public_size_chart WHERE product_slug = 'sn1'), 0::bigint, 'guía de colección futura oculta');

  -- disponibilidad agregada
  PERFORM test.eq((SELECT availability_status FROM zaven.v_public_products WHERE code = 'LV1'), 'sold_out', 'sin stock => sold_out');
  PERFORM test.stock('ZVN-LV1-BLK-S', 10);
  PERFORM test.eq((SELECT availability_status FROM zaven.v_public_products WHERE code = 'LV1'), 'available', 'con stock => available');
  PERFORM test.eq((SELECT available_sizes FROM zaven.v_public_products WHERE code = 'LV1'), ARRAY['S'], 'solo tallas con stock');
  UPDATE zaven.inventory_levels SET low_stock_threshold = 10 WHERE variant_id = (SELECT id FROM zaven.product_variants WHERE sku = 'ZVN-LV1-BLK-S');
  PERFORM test.eq((SELECT availability_status FROM zaven.v_public_products WHERE code = 'LV1'), 'low_stock', 'umbral alcanzado => low_stock');
  PERFORM test.stock('ZVN-LV1-BLK-M', 50);
  PERFORM test.eq((SELECT availability_status FROM zaven.v_public_products WHERE code = 'LV1'), 'available', 'basta una variante disponible => available');
  PERFORM test.eq((SELECT available_sizes FROM zaven.v_public_products WHERE code = 'LV1'), ARRAY['S','M'], 'tallas ordenadas por sort_order');
  PERFORM test.eq((SELECT jsonb_array_length(colors) FROM zaven.v_public_products WHERE code = 'LV1'), 1, 'colores distintos de variantes activas');

  -- variantes inactivas no se ofrecen
  INSERT INTO zaven.product_variants (product_id, color_id, size_id, is_active) VALUES (v_a, v_ivr, test.size_id('L'), false);
  PERFORM test.eq((SELECT count(*) FROM zaven.v_public_variants WHERE product_slug = 'lv1'), 2::bigint, 'variante inactiva oculta');
  PERFORM test.eq((SELECT jsonb_array_length(colors) FROM zaven.v_public_products WHERE code = 'LV1'), 1, 'color de variante inactiva no se anuncia');

  -- guía de tallas limitada a las tallas ofrecidas (guía S,M,L; pieza ofrece S,M)
  PERFORM test.eq((SELECT array_agg(size_code ORDER BY size_sort_order) FROM zaven.v_public_size_chart WHERE product_slug = 'lv1'), ARRAY['S','M'], 'guía pública solo con tallas ofrecidas');

  -- portada: la genérica prevalece sobre la de color
  INSERT INTO zaven.product_media (product_id, media_asset_id, role, color_id) VALUES (v_a, test.media('cover-blk.webp', 'negro'), 'cover', v_blk);
  PERFORM test.eq((SELECT cover_storage_key FROM zaven.v_public_products WHERE code = 'LV1'), 'zaven_product_lv1_front_1200x1500_v01.webp', 'portada genérica primero');

  -- una pieza publicada cuya colección se archiva desaparece
  UPDATE zaven.collections SET status = 'archived' WHERE id = v_live;
  PERFORM test.eq((SELECT count(*) FROM zaven.v_public_products), 0::bigint, 'colección archivada oculta sus piezas');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
