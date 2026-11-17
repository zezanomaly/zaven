-- Helpers de la suite de pruebas. Se cargan como superusuario DESPUÉS de las
-- migraciones y se eliminan al terminar (schema "test"). No forman parte del esquema.
DROP SCHEMA IF EXISTS test CASCADE;
CREATE SCHEMA test;

-- ------------------------------------------------------------ aserciones
CREATE FUNCTION test.ok(p_cond boolean, p_desc text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_cond IS NOT TRUE THEN
    RAISE EXCEPTION 'TEST FAIL: %', p_desc;
  END IF;
  RAISE NOTICE 'ok - %', p_desc;
END $$;

CREATE FUNCTION test.eq(p_actual anyelement, p_expected anyelement, p_desc text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_actual IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION 'TEST FAIL: % (esperado %, obtenido %)', p_desc, p_expected, p_actual;
  END IF;
  RAISE NOTICE 'ok - %', p_desc;
END $$;

-- La sentencia debe fallar con el SQLSTATE indicado (y, opcionalmente, un mensaje LIKE).
CREATE FUNCTION test.throws(p_sql text, p_sqlstate text, p_desc text, p_msg_like text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> p_sqlstate THEN
      RAISE EXCEPTION 'TEST FAIL: % (SQLSTATE esperado %, obtenido %: %)', p_desc, p_sqlstate, SQLSTATE, SQLERRM;
    END IF;
    IF p_msg_like IS NOT NULL AND SQLERRM NOT LIKE p_msg_like THEN
      RAISE EXCEPTION 'TEST FAIL: % (mensaje "%" no coincide con "%")', p_desc, SQLERRM, p_msg_like;
    END IF;
    RAISE NOTICE 'ok - %', p_desc;
    RETURN;
  END;
  RAISE EXCEPTION 'TEST FAIL: % (la sentencia debía fallar y tuvo éxito)', p_desc;
END $$;

-- Ejecuta p_sql y valida las restricciones diferidas "como si fuera el COMMIT".
-- Si algo falla, la subtransacción revierte todo (incluido el cambio de modo).
CREATE FUNCTION test.throws_at_commit(p_sql text, p_sqlstate text, p_desc text, p_msg_like text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    SET CONSTRAINTS ALL DEFERRED;
    EXECUTE p_sql;
    SET CONSTRAINTS ALL IMMEDIATE;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> p_sqlstate THEN
      RAISE EXCEPTION 'TEST FAIL: % (SQLSTATE esperado %, obtenido %: %)', p_desc, p_sqlstate, SQLSTATE, SQLERRM;
    END IF;
    IF p_msg_like IS NOT NULL AND SQLERRM NOT LIKE p_msg_like THEN
      RAISE EXCEPTION 'TEST FAIL: % (mensaje "%" no coincide con "%")', p_desc, SQLERRM, p_msg_like;
    END IF;
    RAISE NOTICE 'ok - %', p_desc;
    RETURN;
  END;
  RAISE EXCEPTION 'TEST FAIL: % (debía fallar al commit y tuvo éxito)', p_desc;
END $$;

CREATE FUNCTION test.succeeds_at_commit(p_sql text, p_desc text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  SET CONSTRAINTS ALL DEFERRED;
  EXECUTE p_sql;
  SET CONSTRAINTS ALL IMMEDIATE;
  RAISE NOTICE 'ok - %', p_desc;
  SET CONSTRAINTS ALL DEFERRED;
END $$;

-- Ejecuta p_sql con los privilegios de un rol y devuelve 'OK' o el SQLSTATE del error.
CREATE FUNCTION test.as_role(p_role text, p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_state text := 'OK';
BEGIN
  EXECUTE format('SET LOCAL ROLE %I', p_role);
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    v_state := SQLSTATE;
  END;
  RESET ROLE;
  RETURN v_state;
END $$;

-- Como as_role pero devuelve el primer valor del resultado (texto).
CREATE FUNCTION test.scalar_as(p_role text, p_sql text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_val text;
BEGIN
  EXECUTE format('SET LOCAL ROLE %I', p_role);
  EXECUTE p_sql INTO v_val;
  RESET ROLE;
  RETURN v_val;
END $$;

-- ------------------------------------------------------------- fixtures
CREATE FUNCTION test.color(p_code text DEFAULT 'BLK') RETURNS smallint
LANGUAGE sql AS $$
  INSERT INTO zaven.colors (code, name, hex_code) VALUES (p_code, 'Color ' || p_code, '#111110')
  ON CONFLICT (code) DO UPDATE SET code = EXCLUDED.code
  RETURNING id
$$;

CREATE FUNCTION test.size_id(p_code text) RETURNS smallint
LANGUAGE sql STABLE AS $$ SELECT id FROM zaven.sizes WHERE code = p_code $$;

CREATE FUNCTION test.media(p_key text, p_alt text DEFAULT 'texto alternativo') RETURNS bigint
LANGUAGE sql AS $$
  INSERT INTO zaven.media_assets (storage_key, mime_type, width_px, height_px, byte_size, checksum_sha256, alt_text)
  VALUES (p_key, 'image/webp', 1200, 1500, 1000, encode(sha256(convert_to(p_key, 'UTF8')), 'hex'), p_alt)
  ON CONFLICT (storage_key) DO UPDATE SET storage_key = EXCLUDED.storage_key
  RETURNING id
$$;

CREATE FUNCTION test.collection(p_slug text, p_status text DEFAULT 'published', p_launch_in interval DEFAULT interval '-1 day') RETURNS bigint
LANGUAGE sql AS $$
  INSERT INTO zaven.collections (slug, name, status, launch_at)
  VALUES (p_slug, 'Colección ' || p_slug, p_status, now() + p_launch_in)
  RETURNING id
$$;

-- Guía con medidas para S, M y L.
CREATE FUNCTION test.size_chart(p_name text DEFAULT 'guia-regular') RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  v_id bigint;
BEGIN
  INSERT INTO zaven.size_charts (name, tolerance_cm) VALUES (p_name, 1.0) RETURNING id INTO v_id;
  INSERT INTO zaven.size_chart_measurements (size_chart_id, size_id, width_cm, length_cm)
  SELECT v_id, s.id, 46 + 2 * s.sort_order / 10, 66 + 2 * s.sort_order / 10
    FROM zaven.sizes s WHERE s.code IN ('S','M','L');
  RETURN v_id;
END $$;

-- Pieza COMPLETA y válida (ficha, variantes por talla, portada, guía). Estado final p_status.
CREATE FUNCTION test.product(
  p_code text, p_collection_id bigint, p_status text DEFAULT 'draft',
  p_sizes text[] DEFAULT ARRAY['S','M'], p_color text DEFAULT 'BLK', p_chart_id bigint DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
  v_id     bigint;
  v_chart  bigint   := COALESCE(p_chart_id, test.size_chart('guia-' || lower(p_code)));
  v_color  smallint := test.color(p_color);
  v_media  bigint   := test.media('zaven_product_' || lower(p_code) || '_front_1200x1500_v01.webp');
BEGIN
  INSERT INTO zaven.products (collection_id, code, slug, name, concept_summary, price_cop, status,
                              fit_type_id, print_technique_id, fabric_composition, care_instructions,
                              size_chart_id, specs_verified_at)
  SELECT p_collection_id, p_code, lower(p_code), 'Pieza ' || p_code, 'concepto de prueba', 99900, 'draft',
         ft.id, pt.id, 'composición de prueba', 'cuidado de prueba', v_chart, now()
    FROM zaven.fit_types ft, zaven.print_techniques pt
   WHERE ft.code = 'regular' AND pt.code = 'screen_print'
  RETURNING id INTO v_id;

  INSERT INTO zaven.product_variants (product_id, color_id, size_id)
  SELECT v_id, v_color, s.id FROM zaven.sizes s WHERE s.code = ANY (p_sizes);

  INSERT INTO zaven.product_media (product_id, media_asset_id, role) VALUES (v_id, v_media, 'cover');

  IF p_status <> 'draft' THEN
    UPDATE zaven.products SET status = p_status WHERE id = v_id;
  END IF;
  RETURN v_id;
END $$;

-- Pone stock inicial en una variante (por SKU).
CREATE FUNCTION test.stock(p_sku text, p_qty integer) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason)
  SELECT id, p_qty, 'initial_stock' FROM zaven.product_variants WHERE sku = p_sku
$$;
