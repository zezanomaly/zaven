-- Reversión de 0007_publication_integrity
DROP TRIGGER IF EXISTS ctg_size_chart_measurements_published_integrity ON zaven.size_chart_measurements;
DROP TRIGGER IF EXISTS ctg_product_media_published_integrity ON zaven.product_media;
DROP TRIGGER IF EXISTS ctg_product_variants_published_integrity ON zaven.product_variants;
DROP TRIGGER IF EXISTS ctg_products_published_integrity ON zaven.products;
DROP FUNCTION IF EXISTS zaven.tg_assert_published_product_integrity();
DROP FUNCTION IF EXISTS zaven.product_publication_issues(zaven.products);
