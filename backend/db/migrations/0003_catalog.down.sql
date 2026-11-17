-- Reversión de 0003_catalog (solo entornos no productivos; destruye datos del catálogo)
DROP TABLE IF EXISTS zaven.product_media;
DROP TABLE IF EXISTS zaven.product_variants;
DROP FUNCTION IF EXISTS zaven.tg_product_variants_derive_sku();
DROP FUNCTION IF EXISTS zaven.build_sku(text, text, text);
DROP TABLE IF EXISTS zaven.products;
DROP TABLE IF EXISTS zaven.size_chart_measurements;
DROP TABLE IF EXISTS zaven.size_charts;
DROP TABLE IF EXISTS zaven.collections;
DROP TABLE IF EXISTS zaven.media_assets;
