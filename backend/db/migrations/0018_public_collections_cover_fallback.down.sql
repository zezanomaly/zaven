-- 0018_public_collections_cover_fallback (down)
-- Restaura la definición original de zaven.v_public_collections sin fallback a piezas.

CREATE OR REPLACE VIEW zaven.v_public_collections WITH (security_barrier = true) AS
SELECT c.id AS collection_id, c.slug, c.name, c.description, c.launch_at,
       CASE WHEN c.launch_at <= now() THEN 'live' ELSE 'upcoming' END AS launch_phase,
       cm.storage_key AS cover_storage_key,        cm.alt_text AS cover_alt_text,
       mm.storage_key AS cover_mobile_storage_key, mm.alt_text AS cover_mobile_alt_text
  FROM zaven.collections c
  LEFT JOIN zaven.media_assets cm ON cm.id = c.cover_media_id
  LEFT JOIN zaven.media_assets mm ON mm.id = c.cover_mobile_media_id
 WHERE c.status = 'published';

COMMENT ON VIEW zaven.v_public_collections IS
  'Colecciones publicadas. launch_phase=upcoming => solo teaser (sus piezas no aparecen en v_public_products).';

GRANT SELECT ON zaven.v_public_collections TO zaven_web, zaven_admin, zaven_analyst;
