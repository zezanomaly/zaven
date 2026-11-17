-- 0008_views
-- Contrato de lectura. La API pública consulta SOLO v_public_*; no tiene acceso
-- a las tablas base. Las reglas de visibilidad (publicada + colección en vivo)
-- viven aquí, en un único lugar, y no en cada consulta del backend.

-- ------------------------------------------------------------- internas
-- Piezas visibles al público: pieza publicada en colección publicada cuyo
-- lanzamiento ya ocurrió. No se concede a ningún rol de aplicación.
CREATE VIEW zaven.v_live_products AS
SELECT p.id AS product_id, p.collection_id
  FROM zaven.products p
  JOIN zaven.collections c ON c.id = p.collection_id
 WHERE p.status = 'published'
   AND c.status = 'published'
   AND c.launch_at <= now();
COMMENT ON VIEW zaven.v_live_products IS 'Interna. Regla única de visibilidad pública de piezas.';

-- Estado de disponibilidad por variante. Umbral 0 => "low_stock" desactivado.
CREATE VIEW zaven.v_variant_stock AS
SELECT v.id AS variant_id, v.product_id, v.sku, v.is_active, v.size_id, v.color_id,
       l.on_hand, l.low_stock_threshold,
       CASE WHEN l.on_hand <= 0                    THEN 'sold_out'
            WHEN l.on_hand <= l.low_stock_threshold THEN 'low_stock'
            ELSE 'available' END AS availability_status
  FROM zaven.product_variants v
  JOIN zaven.inventory_levels l ON l.variant_id = v.id;
COMMENT ON VIEW zaven.v_variant_stock IS 'Interna. Existencias y estado de disponibilidad por variante.';

-- ------------------------------------------------------------- públicas
CREATE VIEW zaven.v_public_collections WITH (security_barrier = true) AS
SELECT c.id AS collection_id, c.slug, c.name, c.description, c.launch_at,
       CASE WHEN c.launch_at <= now() THEN 'live' ELSE 'upcoming' END AS launch_phase,
       cm.storage_key AS cover_storage_key,        cm.alt_text AS cover_alt_text,
       mm.storage_key AS cover_mobile_storage_key, mm.alt_text AS cover_mobile_alt_text
  FROM zaven.collections c
  LEFT JOIN zaven.media_assets cm ON cm.id = c.cover_media_id
  LEFT JOIN zaven.media_assets mm ON mm.id = c.cover_mobile_media_id
 WHERE c.status = 'published';
COMMENT ON VIEW zaven.v_public_collections IS 'Colecciones publicadas. launch_phase=upcoming => solo teaser (sus piezas no aparecen en v_public_products).';

CREATE VIEW zaven.v_public_products WITH (security_barrier = true) AS
SELECT p.id AS product_id, p.slug, p.code, p.name, p.concept_summary, p.description,
       p.price_cop, p.sort_order,
       c.id AS collection_id, c.slug AS collection_slug, c.name AS collection_name,
       ft.code AS fit_type_code, ft.name AS fit_type_name,
       pt.code AS print_technique_code, pt.name AS print_technique_name,
       p.print_placement, p.fabric_composition, p.fabric_weight_gsm, p.care_instructions,
       cover.storage_key AS cover_storage_key, cover.alt_text AS cover_alt_text,
       av.availability_status, sz.available_sizes, col.colors
  FROM zaven.v_live_products lp
  JOIN zaven.products p     ON p.id = lp.product_id
  JOIN zaven.collections c  ON c.id = p.collection_id
  LEFT JOIN zaven.fit_types ft         ON ft.id = p.fit_type_id
  LEFT JOIN zaven.print_techniques pt  ON pt.id = p.print_technique_id
  LEFT JOIN LATERAL (
    SELECT ma.storage_key, ma.alt_text
      FROM zaven.product_media pm
      JOIN zaven.media_assets ma ON ma.id = pm.media_asset_id
     WHERE pm.product_id = p.id AND pm.role = 'cover'
     ORDER BY pm.color_id NULLS FIRST, pm.position, pm.id
     LIMIT 1) cover ON true
  CROSS JOIN LATERAL (
    SELECT CASE WHEN count(*) FILTER (WHERE s.availability_status <> 'sold_out') = 0 THEN 'sold_out'
                WHEN count(*) FILTER (WHERE s.availability_status = 'available') > 0   THEN 'available'
                ELSE 'low_stock' END AS availability_status
      FROM zaven.v_variant_stock s
     WHERE s.product_id = p.id AND s.is_active) av
  CROSS JOIN LATERAL (
    SELECT COALESCE(array_agg(x.code ORDER BY x.sort_order, x.code), ARRAY[]::text[]) AS available_sizes
      FROM (SELECT DISTINCT z.code, z.sort_order
              FROM zaven.v_variant_stock s JOIN zaven.sizes z ON z.id = s.size_id
             WHERE s.product_id = p.id AND s.is_active AND s.availability_status <> 'sold_out') x) sz
  CROSS JOIN LATERAL (
    SELECT COALESCE(jsonb_agg(jsonb_build_object('code', x.code, 'name', x.name, 'hex_code', x.hex_code)
                              ORDER BY x.name), '[]'::jsonb) AS colors
      FROM (SELECT DISTINCT k.code, k.name, k.hex_code
              FROM zaven.v_variant_stock s JOIN zaven.colors k ON k.id = s.color_id
             WHERE s.product_id = p.id AND s.is_active) x) col;
COMMENT ON VIEW zaven.v_public_products IS 'Piezas visibles al público con disponibilidad agregada, tallas disponibles y colores. No expone cantidades.';

CREATE VIEW zaven.v_public_variants WITH (security_barrier = true) AS
SELECT s.variant_id, p.slug AS product_slug, s.sku,
       sz.code AS size_code, sz.label AS size_label, sz.sort_order AS size_sort_order,
       k.code AS color_code, k.name AS color_name, k.hex_code,
       s.availability_status
  FROM zaven.v_variant_stock s
  JOIN zaven.v_live_products lp ON lp.product_id = s.product_id
  JOIN zaven.products p ON p.id = s.product_id
  JOIN zaven.sizes sz   ON sz.id = s.size_id
  JOIN zaven.colors k   ON k.id = s.color_id
 WHERE s.is_active;
COMMENT ON VIEW zaven.v_public_variants IS 'Variantes activas de piezas visibles, con estado de disponibilidad (available | low_stock | sold_out) sin cantidades.';

CREATE VIEW zaven.v_public_product_media WITH (security_barrier = true) AS
SELECT p.slug AS product_slug, pm.role, pm.position, k.code AS color_code,
       ma.storage_key, ma.mime_type, ma.width_px, ma.height_px, ma.alt_text, ma.is_decorative
  FROM zaven.v_live_products lp
  JOIN zaven.products p        ON p.id = lp.product_id
  JOIN zaven.product_media pm  ON pm.product_id = p.id
  JOIN zaven.media_assets ma   ON ma.id = pm.media_asset_id
  LEFT JOIN zaven.colors k     ON k.id = pm.color_id;
COMMENT ON VIEW zaven.v_public_product_media IS 'Imágenes de piezas visibles. color_code NULL = aplica a todos los colores.';

CREATE VIEW zaven.v_public_size_chart WITH (security_barrier = true) AS
SELECT p.slug AS product_slug, sc.name AS size_chart_name, sc.tolerance_cm,
       sz.code AS size_code, sz.label AS size_label, sz.sort_order AS size_sort_order,
       m.width_cm, m.length_cm
  FROM zaven.v_live_products lp
  JOIN zaven.products p                   ON p.id = lp.product_id
  JOIN zaven.size_charts sc               ON sc.id = p.size_chart_id
  JOIN zaven.size_chart_measurements m    ON m.size_chart_id = sc.id
  JOIN zaven.sizes sz                     ON sz.id = m.size_id
 WHERE EXISTS (SELECT 1 FROM zaven.product_variants v
                WHERE v.product_id = p.id AND v.size_id = m.size_id AND v.is_active);
COMMENT ON VIEW zaven.v_public_size_chart IS 'Guía de tallas por pieza, limitada a las tallas que la pieza realmente ofrece.';

-- --------------------------------------------------------- backoffice
CREATE VIEW zaven.v_admin_inventory AS
SELECT s.variant_id, s.sku, p.code AS product_code, p.name AS product_name,
       c.slug AS collection_slug, sz.code AS size_code, k.code AS color_code,
       s.is_active, s.on_hand, s.low_stock_threshold, s.availability_status,
       (SELECT max(m.created_at) FROM zaven.inventory_movements m WHERE m.variant_id = s.variant_id) AS last_movement_at
  FROM zaven.v_variant_stock s
  JOIN zaven.products p     ON p.id = s.product_id
  JOIN zaven.collections c  ON c.id = p.collection_id
  JOIN zaven.sizes sz       ON sz.id = s.size_id
  JOIN zaven.colors k       ON k.id = s.color_id;
COMMENT ON VIEW zaven.v_admin_inventory IS 'Existencias exactas por variante (uso interno; no expone datos personales).';

CREATE VIEW zaven.v_admin_product_readiness AS
SELECT p.id AS product_id, p.code, p.name, p.status, c.slug AS collection_slug,
       i.issues, (cardinality(i.issues) = 0) AS is_publishable
  FROM zaven.products p
  JOIN zaven.collections c ON c.id = p.collection_id
  CROSS JOIN LATERAL (SELECT zaven.product_publication_issues(p) AS issues) i;
COMMENT ON VIEW zaven.v_admin_product_readiness IS 'Qué le falta a cada pieza para poder publicarse (issues vacío = publicable).';

CREATE VIEW zaven.v_admin_integrity_issues AS
SELECT 'published_product_violates_rules'::text AS issue_type, p.id::text AS subject_id,
       array_to_string(i.issues, ', ') AS detail
  FROM zaven.products p
  CROSS JOIN LATERAL (SELECT zaven.product_publication_issues(p) AS issues) i
 WHERE p.status = 'published' AND cardinality(i.issues) > 0
UNION ALL
SELECT 'inventory_ledger_mismatch', l.variant_id::text,
       format('on_hand=%s ledger_sum=%s', l.on_hand, COALESCE(m.total, 0))
  FROM zaven.inventory_levels l
  LEFT JOIN (SELECT variant_id, sum(quantity_delta) AS total
               FROM zaven.inventory_movements GROUP BY variant_id) m ON m.variant_id = l.variant_id
 WHERE l.on_hand <> COALESCE(m.total, 0)
UNION ALL
SELECT 'variant_without_inventory_level', v.id::text, v.sku
  FROM zaven.product_variants v
  LEFT JOIN zaven.inventory_levels l ON l.variant_id = v.id
 WHERE l.variant_id IS NULL;
COMMENT ON VIEW zaven.v_admin_integrity_issues IS 'Invariantes que los CHECK no pueden garantizar de forma continua. Debe estar vacía; se consulta en la auditoría periódica.';

-- ---------------------------------------------------------- analítica
-- Agregado sin datos personales. Día calendario en hora de Colombia.
CREATE VIEW zaven.v_analytics_subscriptions_daily AS
SELECT (s.created_at AT TIME ZONE 'America/Bogota')::date AS day,
       s.purpose, s.capture_source,
       count(*)                                    AS subscriptions_created,
       count(*) FILTER (WHERE s.status = 'active') AS currently_active
  FROM zaven.subscriptions s
 GROUP BY 1, 2, 3;
COMMENT ON VIEW zaven.v_analytics_subscriptions_daily IS 'Altas de suscripción por día, finalidad y punto de captura (sin datos personales).';
