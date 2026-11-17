-- 01 · Restricciones de integridad por tabla (CHECK, UNIQUE, FK, inmutabilidad)
\set ON_ERROR_STOP on
BEGIN;
SET CONSTRAINTS ALL DEFERRED;

DO $t$
DECLARE
  v_col    bigint := test.collection('c1');
  v_prod   bigint;
  v_sku    text;
  v_media  bigint;
  v_blk    smallint;
  v_chart  bigint;
BEGIN
  -- ------------------------------------------------------------ referencia
  PERFORM test.throws($q$INSERT INTO zaven.sizes(code,label,sort_order) VALUES ('s','S',1)$q$, '23514', 'talla: código en minúsculas rechazado', '%ck_sizes_code_format%');
  PERFORM test.throws($q$INSERT INTO zaven.sizes(code,label,sort_order) VALUES ('M','M',1)$q$, '23505', 'talla: código duplicado rechazado');
  PERFORM test.throws($q$INSERT INTO zaven.colors(code,name,hex_code) VALUES ('AB','Gris','#aabbcc')$q$, '23514', 'color: hex en minúsculas rechazado', '%ck_colors_hex_code_format%');
  PERFORM test.throws($q$INSERT INTO zaven.colors(code,name,hex_code) VALUES ('A','Gris','#AABBCC')$q$, '23514', 'color: código de 1 carácter rechazado');
  PERFORM test.throws($q$UPDATE zaven.sizes SET code = 'MM' WHERE code = 'M'$q$, '23001', 'talla: el código es inmutable');

  -- ---------------------------------------------------------- colecciones
  PERFORM test.throws($q$INSERT INTO zaven.collections(slug,name,status) VALUES ('c-pub','Pub','published')$q$, '23514', 'colección publicada exige launch_at', '%ck_collections_published_requires_launch_at%');
  PERFORM test.throws($q$INSERT INTO zaven.collections(slug,name) VALUES ('Mala Slug','X')$q$, '23514', 'colección: slug inválido rechazado');
  PERFORM test.throws($q$INSERT INTO zaven.collections(slug,name,status) VALUES ('c-x','X','live')$q$, '23514', 'colección: estado inválido rechazado');
  PERFORM test.throws($q$INSERT INTO zaven.collections(slug,name) VALUES ('c-y','   ')$q$, '23514', 'colección: nombre en blanco rechazado');

  -- ------------------------------------------------------------ productos
  v_prod := test.product('P1', v_col);
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name) VALUES (%s,'P9','p9','Pieza P1')$q$, v_col), '23505', 'producto: nombre único dentro de la colección');
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name) VALUES (%s,'p9','p9','N')$q$, v_col), '23514', 'producto: código en minúsculas rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name) VALUES (%s,'P9','P-9','N')$q$, v_col), '23514', 'producto: slug con mayúsculas rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name,price_cop) VALUES (%s,'P9','p9','N',0)$q$, v_col), '23514', 'producto: precio 0 rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name,fabric_weight_gsm) VALUES (%s,'P9','p9','N',0)$q$, v_col), '23514', 'producto: gramaje 0 rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.products(collection_id,code,slug,name,status) VALUES (%s,'P9','p9','N','published')$q$, v_col), '23514', 'producto publicado sin ficha técnica rechazado', '%ck_products_published_requires_datasheet%');
  PERFORM test.throws($q$INSERT INTO zaven.products(collection_id,code,slug,name) VALUES (999999,'P9','p9','N')$q$, '23503', 'producto: colección inexistente rechazada');
  PERFORM test.throws($q$UPDATE zaven.products SET code = 'ZZ' WHERE code = 'P1'$q$, '23001', 'producto: el código es inmutable');
  PERFORM test.throws($q$DELETE FROM zaven.collections WHERE slug = 'c1'$q$, '23503', 'colección con productos no se puede borrar (FK RESTRICT)');

  -- ------------------------------------------------------------- variantes
  SELECT sku INTO v_sku FROM zaven.product_variants WHERE product_id = v_prod AND size_id = test.size_id('S');
  PERFORM test.eq(v_sku, 'ZVN-P1-BLK-S', 'variante: SKU derivado = ZVN-{producto}-{color}-{talla}');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_variants(product_id,color_id,size_id) VALUES (%s,%s,%s)$q$, v_prod, test.color('BLK'), test.size_id('S')), '23505', 'variante: (producto,color,talla) único');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_variants(product_id,color_id,size_id,sku) VALUES (%s,%s,%s,'ZVN-P1-BLK-XXX')$q$, v_prod, test.color('BLK'), test.size_id('L')), '23514', 'variante: SKU que no sigue la convención rechazado');
  PERFORM test.throws($q$UPDATE zaven.product_variants SET sku = 'ZVN-P1-BLK-ZZ' WHERE sku = 'ZVN-P1-BLK-S'$q$, '23001', 'variante: SKU inmutable');
  PERFORM test.throws(format($q$UPDATE zaven.product_variants SET size_id = %s WHERE sku = 'ZVN-P1-BLK-S'$q$, test.size_id('L')), '23001', 'variante: talla inmutable');

  -- ---------------------------------------------------------------- medios
  PERFORM test.throws($q$INSERT INTO zaven.media_assets(storage_key,mime_type,width_px,height_px,byte_size,checksum_sha256) VALUES ('k1','image/webp',1,1,1,repeat('a',64))$q$, '23514', 'medio: sin alt_text y no decorativo rechazado', '%ck_media_assets_alt_text_or_decorative%');
  PERFORM test.ok((SELECT true FROM (SELECT 1) x WHERE test.media('k-ok') IS NOT NULL), 'medio: con alt_text aceptado');
  INSERT INTO zaven.media_assets(storage_key,mime_type,width_px,height_px,byte_size,checksum_sha256,is_decorative) VALUES ('k-deco','image/png',10,10,10,repeat('b',64),true);
  PERFORM test.ok(true, 'medio: decorativo sin alt_text aceptado');
  PERFORM test.throws($q$INSERT INTO zaven.media_assets(storage_key,mime_type,width_px,height_px,byte_size,checksum_sha256,alt_text) VALUES ('k2','application/pdf',1,1,1,repeat('a',64),'x')$q$, '23514', 'medio: MIME no permitido rechazado');
  PERFORM test.throws($q$INSERT INTO zaven.media_assets(storage_key,mime_type,width_px,height_px,byte_size,checksum_sha256,alt_text) VALUES ('k3','image/webp',1,1,1,'XYZ','x')$q$, '23514', 'medio: checksum inválido rechazado');
  PERFORM test.throws($q$INSERT INTO zaven.media_assets(storage_key,mime_type,width_px,height_px,byte_size,checksum_sha256,alt_text) VALUES ('k4','image/webp',0,1,1,repeat('a',64),'x')$q$, '23514', 'medio: dimensiones no positivas rechazadas');
  PERFORM test.throws($q$UPDATE zaven.media_assets SET storage_key = 'otro' WHERE storage_key = 'k-ok'$q$, '23001', 'medio: storage_key inmutable');
  PERFORM test.throws($q$DELETE FROM zaven.media_assets WHERE storage_key = 'zaven_product_p1_front_1200x1500_v01.webp'$q$, '23503', 'medio en uso no se puede borrar');

  -- --------------------------------------------------------- product_media
  SELECT id INTO v_media FROM zaven.media_assets WHERE storage_key = 'k-ok';
  v_blk := test.color('BLK');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_media(product_id,media_asset_id,role) VALUES (%s,%s,'cover')$q$, v_prod, v_media), '23505', 'portada genérica única por producto');
  INSERT INTO zaven.product_media(product_id,media_asset_id,role,color_id) VALUES (v_prod, v_media, 'cover', v_blk);
  PERFORM test.ok(true, 'portada específica de color coexiste con la genérica');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_media(product_id,media_asset_id,role,color_id) VALUES (%s,%s,'cover',%s)$q$, v_prod, test.media('k-5'), v_blk), '23505', 'portada única por (producto,color)');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_media(product_id,media_asset_id,role) VALUES (%s,%s,'gallery'),(%s,%s,'gallery')$q$, v_prod, v_media, v_prod, v_media), '23505', 'mismo asset+rol+color sin color duplicado rechazado (NULLS NOT DISTINCT)');
  PERFORM test.throws(format($q$INSERT INTO zaven.product_media(product_id,media_asset_id,role) VALUES (%s,%s,'banner')$q$, v_prod, v_media), '23514', 'rol de imagen inválido rechazado');

  -- --------------------------------------------------------- guías de tallas
  SELECT size_chart_id INTO v_chart FROM zaven.products WHERE id = v_prod;
  PERFORM test.throws(format($q$INSERT INTO zaven.size_chart_measurements(size_chart_id,size_id,width_cm,length_cm) VALUES (%s,%s,0,60)$q$, v_chart, test.size_id('XL')), '23514', 'medida: ancho 0 rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.size_chart_measurements(size_chart_id,size_id,width_cm,length_cm) VALUES (%s,%s,50,250)$q$, v_chart, test.size_id('XL')), '23514', 'medida: largo > 200 rechazado');
  PERFORM test.throws(format($q$INSERT INTO zaven.size_chart_measurements(size_chart_id,size_id,width_cm,length_cm) VALUES (%s,%s,50,70)$q$, v_chart, test.size_id('S')), '23505', 'medida: una por (guía,talla)');
  PERFORM test.throws($q$INSERT INTO zaven.size_charts(name,tolerance_cm) VALUES ('g-neg',-1)$q$, '23514', 'guía: tolerancia negativa rechazada');
  PERFORM test.throws(format($q$DELETE FROM zaven.size_charts WHERE id = %s$q$, v_chart), '23503', 'guía en uso por un producto no se puede borrar');
END $t$;

SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
