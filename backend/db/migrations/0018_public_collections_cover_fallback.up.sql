-- 0018_public_collections_cover_fallback
-- Fallback automático de portada en zaven.v_public_collections:
-- Si la colección no tiene cover_media_id explícito, utiliza la imagen de portada
-- (o primera imagen disponible) de su primera pieza PUBLICADA (status = 'published').
-- Nunca expone imágenes de piezas en borrador o archivadas.

CREATE OR REPLACE VIEW zaven.v_public_collections WITH (security_barrier = true) AS
SELECT c.id AS collection_id,
       c.slug,
       c.name,
       c.description,
       c.launch_at,
       CASE WHEN c.launch_at <= now() THEN 'live' ELSE 'upcoming' END AS launch_phase,
       COALESCE(cm.storage_key, pm_fallback.storage_key) AS cover_storage_key,
       COALESCE(cm.alt_text, pm_fallback.alt_text)       AS cover_alt_text,
       mm.storage_key AS cover_mobile_storage_key,
       mm.alt_text    AS cover_mobile_alt_text
  FROM zaven.collections c
  LEFT JOIN zaven.media_assets cm ON cm.id = c.cover_media_id
  LEFT JOIN zaven.media_assets mm ON mm.id = c.cover_mobile_media_id
  LEFT JOIN LATERAL (
    SELECT ma.storage_key, ma.alt_text
      FROM zaven.products p
      JOIN zaven.product_media pm ON pm.product_id = p.id
      JOIN zaven.media_assets ma  ON ma.id = pm.media_asset_id
     WHERE p.collection_id = c.id
       AND p.status = 'published'
     ORDER BY p.sort_order ASC,
              p.id ASC,
              CASE WHEN pm.role = 'cover' THEN 0 ELSE 1 END,
              pm.color_id NULLS FIRST,
              pm.position ASC,
              pm.id ASC
     LIMIT 1
  ) pm_fallback ON c.cover_media_id IS NULL
 WHERE c.status = 'published';

COMMENT ON VIEW zaven.v_public_collections IS
  'Colecciones publicadas. launch_phase=upcoming => solo teaser (sus piezas no aparecen en v_public_products); si cover_media_id es NULL usa la portada de su primera pieza publicada.';

GRANT SELECT ON zaven.v_public_collections TO zaven_web, zaven_admin, zaven_analyst;
