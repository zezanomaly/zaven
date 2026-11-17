-- 0013_storefront_content.down.sql
-- Reversión limpia de la tabla y vista de gestión de contenido del Storefront (CMS)

SET search_path = zaven, pg_temp;

DROP VIEW IF EXISTS zaven.v_public_storefront_settings CASCADE;
DROP TRIGGER IF EXISTS trg_storefront_settings_audit ON zaven.storefront_settings;
DROP TABLE IF EXISTS zaven.storefront_settings CASCADE;
