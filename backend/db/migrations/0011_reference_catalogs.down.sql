-- 0011_reference_catalogs.down.sql
-- Reversión de tablas dedicadas de categorías y composiciones textiles.

-- Restaurar función de publication_issues a versión 0007
CREATE OR REPLACE FUNCTION zaven.product_publication_issues(p zaven.products) RETURNS text[]
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  v text[] := ARRAY[]::text[];
BEGIN
  IF p.price_cop IS NULL            THEN v := array_append(v, 'price_missing'::text); END IF;
  IF p.fit_type_id IS NULL          THEN v := array_append(v, 'fit_type_missing'::text); END IF;
  IF p.print_technique_id IS NULL   THEN v := array_append(v, 'print_technique_missing'::text); END IF;
  IF p.fabric_composition IS NULL   THEN v := array_append(v, 'fabric_composition_missing'::text); END IF;
  IF p.care_instructions IS NULL    THEN v := array_append(v, 'care_instructions_missing'::text); END IF;
  IF p.size_chart_id IS NULL        THEN v := array_append(v, 'size_chart_missing'::text); END IF;
  IF p.specs_verified_at IS NULL    THEN v := array_append(v, 'specs_not_verified'::text); END IF;

  IF NOT EXISTS (SELECT 1 FROM zaven.product_variants x WHERE x.product_id = p.id AND x.is_active) THEN
    v := array_append(v, 'no_active_variants'::text);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM zaven.product_media m WHERE m.product_id = p.id AND m.role = 'cover') THEN
    v := array_append(v, 'cover_image_missing'::text);
  END IF;

  IF p.size_chart_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM zaven.product_variants x
        WHERE x.product_id = p.id AND x.is_active
          AND NOT EXISTS (SELECT 1 FROM zaven.size_chart_measurements m
                           WHERE m.size_chart_id = p.size_chart_id AND m.size_id = x.size_id)) THEN
    v := array_append(v, 'size_chart_missing_sizes'::text);
  END IF;

  RETURN v;
END
$$;

-- Revertir restricción ck_products_published_requires_datasheet
ALTER TABLE zaven.products DROP CONSTRAINT IF EXISTS ck_products_published_requires_datasheet;
ALTER TABLE zaven.products ADD CONSTRAINT ck_products_published_requires_datasheet CHECK (
  status <> 'published' OR (
    price_cop IS NOT NULL AND size_chart_id IS NOT NULL AND fit_type_id IS NOT NULL
    AND print_technique_id IS NOT NULL AND fabric_composition IS NOT NULL
    AND care_instructions IS NOT NULL AND specs_verified_at IS NOT NULL)
);

-- Eliminar columnas e índices en products
DROP INDEX IF EXISTS zaven.ix_products_fabric_composition_id;
DROP INDEX IF EXISTS zaven.ix_products_category_id;

ALTER TABLE zaven.products
  DROP CONSTRAINT IF EXISTS fk_products_fabric_composition_id,
  DROP CONSTRAINT IF EXISTS fk_products_category_id,
  DROP COLUMN IF EXISTS fabric_composition_id,
  DROP COLUMN IF EXISTS category_id;

-- Eliminar triggers y columnas is_active en print_techniques y fit_types
DROP TRIGGER IF EXISTS trg_print_techniques_before_update_immutable_code ON zaven.print_techniques;
DROP TRIGGER IF EXISTS trg_fit_types_before_update_immutable_code ON zaven.fit_types;

ALTER TABLE zaven.print_techniques DROP COLUMN IF EXISTS is_active;
ALTER TABLE zaven.fit_types DROP COLUMN IF EXISTS is_active;

-- Eliminar tablas fabric_compositions y categories
DROP TABLE IF EXISTS zaven.fabric_compositions CASCADE;
DROP TABLE IF EXISTS zaven.categories CASCADE;
