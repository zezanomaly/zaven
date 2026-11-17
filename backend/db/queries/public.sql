-- Consultas de la API PÚBLICA (rol zaven_web). Solo leen v_public_* o llaman funciones.
-- Formato de cada bloque (lo interpreta scripts/run_queries.py):
--   name / purpose / role / params (tipos de $1..$n) / example (valores, separados por " | ") / indexes
-- Las consultas usan parámetros posicionales ($1) y NUNCA concatenación de texto (anti SQL injection).

-- name: Q01_published_collections
-- purpose: Hero y menú. Colecciones publicadas (en vivo y teasers), la más reciente primero.
-- role: zaven_web
-- params:
-- example:
-- indexes: ninguno necesario (tabla de decenas de filas); ver docs/07 (decisión de no indexar)
SELECT collection_id, slug, name, description, launch_at, launch_phase,
       cover_storage_key, cover_alt_text, cover_mobile_storage_key, cover_mobile_alt_text
  FROM zaven.v_public_collections
 ORDER BY launch_at DESC, name;

-- name: Q02_products_of_collection
-- purpose: Exhibición de la colección: tarjetas con nombre, precio, colores, tallas disponibles y estado.
-- role: zaven_web
-- params: text
-- example: muestra-en-vivo
-- indexes: uq_products_collection_id_name (prefijo collection_id) para el filtro; sort_order se ordena en memoria
SELECT slug, code, name, concept_summary, price_cop, collection_name,
       cover_storage_key, cover_alt_text, availability_status, available_sizes, colors
  FROM zaven.v_public_products
 WHERE collection_slug = $1
 ORDER BY sort_order, name;

-- name: Q03_variants_of_product
-- purpose: Selector de talla y color de la ficha: variantes activas con estado de disponibilidad.
-- role: zaven_web
-- params: text
-- example: distorsion
-- indexes: uq_products_slug; uq_product_variants_product_id_color_id_size_id; pk_inventory_levels
SELECT sku, size_code, size_label, color_code, color_name, hex_code, availability_status
  FROM zaven.v_public_variants
 WHERE product_slug = $1
 ORDER BY color_name, size_sort_order;

-- name: Q04_media_of_product
-- purpose: Galería de la ficha y fotografías de detalle (tejido, impresión, ajuste).
-- role: zaven_web
-- params: text
-- example: distorsion
-- indexes: uq_products_slug; uq_product_media_product_asset_role_color (prefijo product_id)
SELECT role, position, color_code, storage_key, mime_type, width_px, height_px, alt_text, is_decorative
  FROM zaven.v_public_product_media
 WHERE product_slug = $1
 ORDER BY CASE role WHEN 'cover' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, position;

-- name: Q05_size_chart_of_product
-- purpose: Tabla de medidas por talla de la guía de tallas (solo tallas que la pieza ofrece).
-- role: zaven_web
-- params: text
-- example: distorsion
-- indexes: pk_size_chart_measurements (size_chart_id, size_id)
SELECT size_code, size_label, width_cm, length_cm, tolerance_cm, size_chart_name
  FROM zaven.v_public_size_chart
 WHERE product_slug = $1
 ORDER BY size_sort_order;

-- name: Q06_search_products
-- purpose: Búsqueda con filtros opcionales (NULL = sin filtro): texto sin distinguir tildes/mayúsculas,
--          colección, talla DISPONIBLE, corte, rango de precio y solo disponibles.
-- role: zaven_web
-- params: text, text, text, text, bigint, bigint, boolean
-- example: distors | muestra-en-vivo | M | oversize | 100000 | 130000 | true
-- indexes: ninguno específico: el catálogo (<200 piezas) se recorre completo; ver docs/07
SELECT p.slug, p.name, p.price_cop, p.collection_slug, p.fit_type_code,
       p.availability_status, p.available_sizes, p.cover_storage_key
  FROM zaven.v_public_products p
 WHERE ($1::text IS NULL
        OR lower(translate(p.name, 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu')) LIKE '%' || lower(translate($1, 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu')) || '%')
   AND ($2::text IS NULL OR p.collection_slug = $2)
   AND ($3::text IS NULL OR $3 = ANY (p.available_sizes))
   AND ($4::text IS NULL OR p.fit_type_code = $4)
   AND ($5::bigint IS NULL OR p.price_cop >= $5)
   AND ($6::bigint IS NULL OR p.price_cop <= $6)
   AND (NOT COALESCE($7, false) OR p.availability_status <> 'sold_out')
 ORDER BY p.collection_slug, p.name;

-- name: Q07_register_lead
-- purpose: Formulario de la landing. Único camino de escritura público (función SECURITY DEFINER).
--          Con token => doble opt-in (pending_confirmation); sin token => activa de inmediato.
-- role: zaven_web
-- params: text, text, text, text, text, text, bytea
-- example: nuevo.interesado@example.com | Nuevo Interesado | launch_notification | muestra-proxima | hero_form | politica-v1 | \x00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff
-- indexes: uq_leads_email; uq_subscriptions_lead_purpose_collection
SELECT zaven.register_lead($1, $2, $3, $4, $5, $6, $7) AS result;

-- name: Q08_confirm_subscription
-- purpose: Enlace de confirmación del correo (el backend envía el SHA-256 del token recibido).
-- role: zaven_web
-- params: bytea
-- example: \x00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff
-- indexes: ux_subscriptions_confirmation_token_hash
SELECT zaven.confirm_subscription($1) AS confirmed;
