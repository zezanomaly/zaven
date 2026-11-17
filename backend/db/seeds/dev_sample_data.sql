-- =============================================================================
-- DATOS DE MUESTRA PARA DESARROLLO. NO USAR EN PRODUCCIÓN.
-- Todo es ficticio: nombres de pieza tomados de las PROPUESTAS del copy,
-- precios, medidas, composición y stock son inventados para probar la interfaz
-- y las consultas. No confirman nada del catálogo real de ZAVEN.
--
-- Protección: exige  zaven.allow_dev_seed = on  en la sesión:
--   PGOPTIONS="-c zaven.allow_dev_seed=on" psql ... -f db/seeds/dev_sample_data.sql
-- Ejecutar como zaven_owner.
-- =============================================================================
DO $$
BEGIN
  IF current_setting('zaven.allow_dev_seed', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Datos de muestra bloqueados: defina zaven.allow_dev_seed=on (solo desarrollo)';
  END IF;
END $$;

BEGIN;
SET CONSTRAINTS ALL DEFERRED;
SELECT set_config('zaven.actor', 'seed:dev_sample_data', true);

INSERT INTO zaven.colors (code, name, hex_code) VALUES
  ('NEG', 'Negro',  '#111110'),
  ('MAR', 'Marfil', '#F3EEE5');

INSERT INTO zaven.size_charts (name, tolerance_cm) VALUES ('MUESTRA molde regular', 1.0);
INSERT INTO zaven.size_chart_measurements (size_chart_id, size_id, width_cm, length_cm)
SELECT (SELECT id FROM zaven.size_charts WHERE name = 'MUESTRA molde regular'), s.id, m.w, m.l
  FROM zaven.sizes s JOIN (VALUES ('S',50.0,69.0),('M',53.0,71.0),('L',56.0,73.0),('XL',59.0,75.0)) m(code,w,l) ON m.code = s.code;

INSERT INTO zaven.collections (slug, name, description, status, launch_at) VALUES
  ('muestra-en-vivo',  'MUESTRA · colección en vivo',  'Colección ficticia ya lanzada.',     'published', now() - interval '10 days'),
  ('muestra-proxima',  'MUESTRA · próximo lanzamiento', 'Colección ficticia anunciada.',      'published', now() + interval '14 days'),
  ('muestra-borrador', 'MUESTRA · borrador',            'Colección ficticia en preparación.', 'draft',     NULL);

INSERT INTO zaven.media_assets (storage_key, mime_type, width_px, height_px, byte_size, checksum_sha256, alt_text)
SELECT k, 'image/webp', 1200, 1500, 80000, encode(sha256(convert_to(k,'UTF8')),'hex'), 'Imagen de muestra ' || k
  FROM unnest(ARRAY[
    'muestra_hero_campaign_desktop_1920x1200_v01.webp','muestra_hero_campaign_mobile_1080x1600_v01.webp',
    'muestra_product_distorsion_front_1200x1500_v01.webp','muestra_product_distorsion_marfil_1200x1500_v01.webp','muestra_product_distorsion_detail_1200x1500_v01.webp',
    'muestra_product_instinto_front_1200x1500_v01.webp',
    'muestra_product_fuera_de_eje_front_1200x1500_v01.webp','muestra_product_fuera_de_eje_marfil_1200x1500_v01.webp',
    'muestra_product_proximo_front_1200x1500_v01.webp','muestra_product_proximo_marfil_1200x1500_v01.webp']) AS k;

UPDATE zaven.collections SET
  cover_media_id        = (SELECT id FROM zaven.media_assets WHERE storage_key LIKE '%hero_campaign_desktop%'),
  cover_mobile_media_id = (SELECT id FROM zaven.media_assets WHERE storage_key LIKE '%hero_campaign_mobile%')
 WHERE slug = 'muestra-en-vivo';

-- piezas (código, slug, nombre, colección, precio, talla-set)
INSERT INTO zaven.products (collection_id, category_id, fabric_composition_id, code, slug, name, concept_summary, description, price_cop, status, sort_order,
                            fit_type_id, print_technique_id, print_placement, fabric_composition, fabric_weight_gsm,
                            care_instructions, size_chart_id, specs_verified_at)
SELECT c.id,
       (SELECT id FROM zaven.categories WHERE code = 'camisetas'),
       (SELECT id FROM zaven.fabric_compositions WHERE code = 'cotton_100'),
       p.code, p.slug, p.name, p.concept, 'Descripción de muestra de ' || p.name, p.price, 'draft', p.ord,
       (SELECT id FROM zaven.fit_types WHERE code = 'oversize'), (SELECT id FROM zaven.print_techniques WHERE code = 'screen_print'),
       'Frontal', '100% Algodón Peinado', 180, 'Lavar con agua fría (máx. 30°C) en ciclo delicado.',
       (SELECT id FROM zaven.size_charts WHERE name = 'MUESTRA molde regular'), now()
  FROM (VALUES
    ('DIST','distorsion',   'DISTORSIÓN',   'Formas, perspectivas y límites visuales.',          'muestra-en-vivo', 119900, 1),
    ('INST','instinto',     'INSTINTO',     'Energía, movimiento y naturaleza.',                 'muestra-en-vivo', 109900, 2),
    ('FDE', 'fuera-de-eje', 'FUERA DE EJE', 'Una composición que cuestiona el equilibrio.',      'muestra-en-vivo', 129900, 3),
    ('PROX','proximo',      'PRÓXIMO',      'Pieza de la colección anunciada.',                   'muestra-proxima', 119900, 1)
  ) AS p(code, slug, name, concept, coll, price, ord)
  JOIN zaven.collections c ON c.slug = p.coll;

INSERT INTO zaven.product_variants (product_id, color_id, size_id)
SELECT p.id, k.id, s.id
  FROM zaven.products p
  JOIN zaven.colors k ON (p.code <> 'INST' OR k.code = 'NEG')
  JOIN zaven.sizes s ON s.code IN ('S','M','L','XL');

INSERT INTO zaven.product_media (product_id, media_asset_id, role, position, color_id)
SELECT p.id, m.id, x.role, x.pos,
       CASE WHEN x.role = 'cover' THEN c.id ELSE NULL END
  FROM (VALUES ('DIST','distorsion_front','cover',0,'NEG'),
               ('DIST','distorsion_marfil','cover',0,'MAR'),
               ('DIST','distorsion_detail','print_detail',1,NULL),
               ('INST','instinto_front','cover',0,'NEG'),
               ('FDE','fuera_de_eje_front','cover',0,'NEG'),
               ('FDE','fuera_de_eje_marfil','cover',0,'MAR'),
               ('PROX','proximo_front','cover',0,'NEG'),
               ('PROX','proximo_marfil','cover',0,'MAR')) x(code, k, role, pos, color_code)
  JOIN zaven.products p ON p.code = x.code
  JOIN zaven.media_assets m ON m.storage_key LIKE '%' || x.k || '%'
  LEFT JOIN zaven.colors c ON c.code = x.color_code;

UPDATE zaven.products SET status = 'published' WHERE code IN ('DIST','INST','FDE','PROX');

-- inventario de muestra: variado a propósito (agotado, pocas unidades, abundante)
INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason, reference)
SELECT v.id,
       CASE WHEN v.sku LIKE 'ZVN-FDE-%'            THEN 0                -- agotada completa (no se inserta)
            WHEN v.sku LIKE '%-XL'                 THEN 3
            WHEN v.sku LIKE '%-S'                  THEN 12
            ELSE 25 END, 'initial_stock', 'MUESTRA'
  FROM zaven.product_variants v
 WHERE v.sku NOT LIKE 'ZVN-FDE-%';

UPDATE zaven.inventory_levels SET low_stock_threshold = 5;

SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;

-- Interesados de muestra
SELECT zaven.register_lead('muestra.' || i || '@example.com', 'Persona ' || i,
                           CASE WHEN i % 4 = 0 THEN 'brand_news' ELSE 'launch_notification' END,
                           CASE WHEN i % 4 = 0 THEN NULL ELSE 'muestra-proxima' END,
                           (ARRAY['hero_form','footer_form','popup_form'])[1 + i % 3], 'muestra-politica-v1',
                           CASE WHEN i % 5 = 0 THEN sha256(('t' || i)::bytea) END)
  FROM generate_series(1, 40) i;
