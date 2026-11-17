-- Reversión de 0004_inventory (solo entornos no productivos; destruye el historial de inventario)
DROP TRIGGER IF EXISTS trg_product_variants_after_insert_create_inventory_level ON zaven.product_variants;
DROP TABLE IF EXISTS zaven.inventory_movements;
DROP TABLE IF EXISTS zaven.inventory_levels;
DROP FUNCTION IF EXISTS zaven.tg_inventory_movements_apply();
DROP FUNCTION IF EXISTS zaven.tg_product_variants_create_inventory_level();
