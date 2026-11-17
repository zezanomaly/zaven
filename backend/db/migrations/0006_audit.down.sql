-- Reversión de 0006_audit (solo entornos no productivos; destruye la bitácora)
DROP TRIGGER IF EXISTS trg_sizes_after_change_audit ON zaven.sizes;
DROP TRIGGER IF EXISTS trg_colors_after_change_audit ON zaven.colors;
DROP TRIGGER IF EXISTS trg_fit_types_after_change_audit ON zaven.fit_types;
DROP TRIGGER IF EXISTS trg_print_techniques_after_change_audit ON zaven.print_techniques;
DROP TRIGGER IF EXISTS trg_media_assets_after_change_audit ON zaven.media_assets;
DROP TRIGGER IF EXISTS trg_collections_after_change_audit ON zaven.collections;
DROP TRIGGER IF EXISTS trg_size_charts_after_change_audit ON zaven.size_charts;
DROP TRIGGER IF EXISTS trg_size_chart_measurements_after_change_audit ON zaven.size_chart_measurements;
DROP TRIGGER IF EXISTS trg_products_after_change_audit ON zaven.products;
DROP TRIGGER IF EXISTS trg_product_variants_after_change_audit ON zaven.product_variants;
DROP TRIGGER IF EXISTS trg_product_media_after_change_audit ON zaven.product_media;
DROP TRIGGER IF EXISTS trg_inventory_levels_after_threshold_audit ON zaven.inventory_levels;
DROP TRIGGER IF EXISTS trg_leads_after_change_audit ON zaven.leads;
DROP TRIGGER IF EXISTS trg_subscriptions_after_change_audit ON zaven.subscriptions;
DROP TABLE IF EXISTS audit.change_log;
DROP FUNCTION IF EXISTS audit.tg_log_change();
