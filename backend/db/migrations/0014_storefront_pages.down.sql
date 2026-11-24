-- 0014_storefront_pages.down.sql
-- Reversión ordenada de la vista, trigger, tabla y función del CMS de páginas del Storefront.
-- Exclusivamente para entornos de desarrollo y pruebas (nunca en producción).

SET search_path = zaven, pg_temp;

DROP VIEW IF EXISTS zaven.v_public_storefront_pages CASCADE;
DROP TRIGGER IF EXISTS trg_storefront_pages_audit ON zaven.storefront_pages;
DROP TABLE IF EXISTS zaven.storefront_pages CASCADE;
DROP FUNCTION IF EXISTS zaven.has_valid_retracto_section(jsonb) CASCADE;
