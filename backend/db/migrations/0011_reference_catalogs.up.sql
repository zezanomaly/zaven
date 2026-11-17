-- 0011_reference_catalogs.up.sql
-- Tablas dedicadas para Categorías y Composiciones Textiles, bajas lógicas (is_active)
-- en cortes y técnicas, claves foráneas normalizadas en products y armonización
-- de la regla de publicación por color (Criterio 8) diferida al COMMIT.

-- ============================================================= categories
CREATE TABLE IF NOT EXISTS zaven.categories (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  name        text        NOT NULL,
  sort_order  smallint    NOT NULL DEFAULT 0,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_categories PRIMARY KEY (id),
  CONSTRAINT uq_categories_code UNIQUE (code),
  CONSTRAINT uq_categories_name UNIQUE (name),
  CONSTRAINT ck_categories_code_format CHECK (code ~ '^[a-z][a-z0-9_]{1,29}$'),
  CONSTRAINT ck_categories_name_not_blank CHECK (btrim(name) <> ''),
  CONSTRAINT ck_categories_sort_order_non_negative CHECK (sort_order >= 0)
);
COMMENT ON TABLE  zaven.categories IS 'Catálogo controlado de tipologías de prendas (camisetas, buzos, etc.).';
COMMENT ON COLUMN zaven.categories.code IS 'Código alfanumérico inmutable snake_case.';
COMMENT ON COLUMN zaven.categories.name IS 'Nombre descriptivo de la categoría mostrado al usuario.';
COMMENT ON COLUMN zaven.categories.is_active IS 'false = no usar en prendas nuevas; las existentes se conservan.';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_categories_before_update_set_updated_at') THEN
    CREATE TRIGGER trg_categories_before_update_set_updated_at
      BEFORE UPDATE ON zaven.categories FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_categories_before_update_immutable_code') THEN
    CREATE TRIGGER trg_categories_before_update_immutable_code
      BEFORE UPDATE ON zaven.categories FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');
  END IF;
END $$;

-- ===================================================== fabric_compositions
CREATE TABLE IF NOT EXISTS zaven.fabric_compositions (
  id          smallint    GENERATED ALWAYS AS IDENTITY,
  code        text        NOT NULL,
  name        text        NOT NULL,
  is_active   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_fabric_compositions PRIMARY KEY (id),
  CONSTRAINT uq_fabric_compositions_code UNIQUE (code),
  CONSTRAINT uq_fabric_compositions_name UNIQUE (name),
  CONSTRAINT ck_fabric_compositions_code_format CHECK (code ~ '^[a-z][a-z0-9_]{1,29}$'),
  CONSTRAINT ck_fabric_compositions_name_not_blank CHECK (btrim(name) <> '')
);
COMMENT ON TABLE  zaven.fabric_compositions IS 'Catálogo controlado de composiciones textiles normalizadas.';
COMMENT ON COLUMN zaven.fabric_compositions.code IS 'Código alfanumérico inmutable snake_case.';
COMMENT ON COLUMN zaven.fabric_compositions.name IS 'Denominación de la composición textil.';
COMMENT ON COLUMN zaven.fabric_compositions.is_active IS 'false = no usar en prendas nuevas; las existentes se conservan.';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_fabric_compositions_before_update_set_updated_at') THEN
    CREATE TRIGGER trg_fabric_compositions_before_update_set_updated_at
      BEFORE UPDATE ON zaven.fabric_compositions FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_fabric_compositions_before_update_immutable_code') THEN
    CREATE TRIGGER trg_fabric_compositions_before_update_immutable_code
      BEFORE UPDATE ON zaven.fabric_compositions FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');
  END IF;
END $$;

-- ================================================= Alter fit_types & print_techniques
ALTER TABLE zaven.fit_types ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE zaven.print_techniques ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_fit_types_before_update_immutable_code') THEN
    CREATE TRIGGER trg_fit_types_before_update_immutable_code
      BEFORE UPDATE ON zaven.fit_types FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_print_techniques_before_update_immutable_code') THEN
    CREATE TRIGGER trg_print_techniques_before_update_immutable_code
      BEFORE UPDATE ON zaven.print_techniques FOR EACH ROW EXECUTE FUNCTION zaven.tg_immutable_columns('code');
  END IF;
END $$;

-- ================================================= Seeds de catálogos base
INSERT INTO zaven.categories (code, name, sort_order, is_active) VALUES
  ('camisetas', 'Camisetas', 1, true),
  ('buzos_hoodies', 'Buzos y Hoodies', 2, true),
  ('chaquetas', 'Chaquetas', 3, true)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order;

INSERT INTO zaven.fit_types (code, name, is_active) VALUES
  ('regular', 'Regular', true),
  ('oversize', 'Oversize', true),
  ('boxy_fit', 'Boxy Fit', true)
ON CONFLICT (code) DO UPDATE SET is_active = EXCLUDED.is_active;

INSERT INTO zaven.print_techniques (code, name, is_active) VALUES
  ('screen_print', 'Serigrafía', true),
  ('dtf', 'DTF', true),
  ('embroidery', 'Bordado', true)
ON CONFLICT (code) DO UPDATE SET is_active = EXCLUDED.is_active;

INSERT INTO zaven.fabric_compositions (code, name, is_active) VALUES
  ('cotton_100', '100% Algodón Peinado', true),
  ('cotton_80_poly_20', '80% Algodón / 20% Poliéster', true),
  ('french_terry', 'French Terry 100% Algodón', true)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;

-- ================================================= Alter products (FKs)
ALTER TABLE zaven.products
  ADD COLUMN IF NOT EXISTS category_id smallint,
  ADD COLUMN IF NOT EXISTS fabric_composition_id smallint;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_products_category_id') THEN
    ALTER TABLE zaven.products ADD CONSTRAINT fk_products_category_id
      FOREIGN KEY (category_id) REFERENCES zaven.categories (id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_products_fabric_composition_id') THEN
    ALTER TABLE zaven.products ADD CONSTRAINT fk_products_fabric_composition_id
      FOREIGN KEY (fabric_composition_id) REFERENCES zaven.fabric_compositions (id) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_products_category_id ON zaven.products (category_id);
CREATE INDEX IF NOT EXISTS ix_products_fabric_composition_id ON zaven.products (fabric_composition_id);

-- ================================================= Backfill histórico de products
-- 1. Backfill category_id
UPDATE zaven.products
   SET category_id = CASE
     WHEN code LIKE '%HD%' THEN (SELECT id FROM zaven.categories WHERE code = 'buzos_hoodies')
     WHEN code LIKE '%JK%' THEN (SELECT id FROM zaven.categories WHERE code = 'chaquetas')
     ELSE (SELECT id FROM zaven.categories WHERE code = 'camisetas')
   END
 WHERE category_id IS NULL;

-- 2. Backfill fabric_composition_id
-- Si hay textos únicos en fabric_composition que no existan, insertarlos dinámicamente
INSERT INTO zaven.fabric_compositions (code, name, is_active)
SELECT DISTINCT
       'comp_' || substr(md5(btrim(p.fabric_composition)), 1, 10),
       btrim(p.fabric_composition),
       true
  FROM zaven.products p
 WHERE p.fabric_composition IS NOT NULL
   AND btrim(p.fabric_composition) <> ''
   AND NOT EXISTS (
     SELECT 1 FROM zaven.fabric_compositions fc
      WHERE fc.name ILIKE btrim(p.fabric_composition)
   )
ON CONFLICT (code) DO NOTHING;

UPDATE zaven.products p
   SET fabric_composition_id = fc.id
  FROM zaven.fabric_compositions fc
 WHERE p.fabric_composition IS NOT NULL
   AND (fc.name ILIKE btrim(p.fabric_composition) OR fc.code = 'cotton_100')
   AND p.fabric_composition_id IS NULL;

UPDATE zaven.products
   SET fabric_composition_id = (SELECT id FROM zaven.fabric_compositions WHERE code = 'cotton_100')
 WHERE fabric_composition_id IS NULL;

-- 3. Actualizar restricción de publicación en products
ALTER TABLE zaven.products DROP CONSTRAINT IF EXISTS ck_products_published_requires_datasheet;
ALTER TABLE zaven.products ADD CONSTRAINT ck_products_published_requires_datasheet CHECK (
  status <> 'published' OR (
    price_cop IS NOT NULL AND size_chart_id IS NOT NULL AND fit_type_id IS NOT NULL
    AND print_technique_id IS NOT NULL AND (fabric_composition IS NOT NULL OR fabric_composition_id IS NOT NULL)
    AND category_id IS NOT NULL AND care_instructions IS NOT NULL AND specs_verified_at IS NOT NULL)
);

-- ================================================= Actualización de zaven.product_publication_issues
CREATE OR REPLACE FUNCTION zaven.product_publication_issues(p zaven.products) RETURNS text[]
LANGUAGE plpgsql STABLE
AS $$
DECLARE
  v text[] := ARRAY[]::text[];
BEGIN
  IF p.price_cop IS NULL              THEN v := array_append(v, 'price_missing'::text); END IF;
  IF p.category_id IS NULL            THEN v := array_append(v, 'category_missing'::text); END IF;
  IF p.fit_type_id IS NULL            THEN v := array_append(v, 'fit_type_missing'::text); END IF;
  IF p.print_technique_id IS NULL     THEN v := array_append(v, 'print_technique_missing'::text); END IF;
  IF p.fabric_composition_id IS NULL AND p.fabric_composition IS NULL THEN
    v := array_append(v, 'fabric_composition_missing'::text);
  END IF;
  IF p.care_instructions IS NULL      THEN v := array_append(v, 'care_instructions_missing'::text); END IF;
  IF p.size_chart_id IS NULL          THEN v := array_append(v, 'size_chart_missing'::text); END IF;
  IF p.specs_verified_at IS NULL      THEN v := array_append(v, 'specs_not_verified'::text); END IF;

  IF NOT EXISTS (SELECT 1 FROM zaven.product_variants x WHERE x.product_id = p.id AND x.is_active) THEN
    v := array_append(v, 'no_active_variants'::text);
  END IF;

  -- Criterio 8: Al menos una portada por cada color activo de variante
  IF EXISTS (
    SELECT 1 FROM zaven.product_variants pv
     WHERE pv.product_id = p.id AND pv.is_active
       AND NOT EXISTS (
         SELECT 1 FROM zaven.product_media m
          WHERE m.product_id = p.id AND m.role = 'cover' AND m.color_id = pv.color_id
       )
  ) THEN
    v := array_append(v, 'cover_image_missing_per_color'::text);
  END IF;

  -- Validación general de portada
  IF NOT EXISTS (SELECT 1 FROM zaven.product_media m WHERE m.product_id = p.id AND m.role = 'cover') THEN
    v := array_append(v, 'cover_image_missing'::text);
  END IF;

  -- Validación de guía de tallas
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
COMMENT ON FUNCTION zaven.product_publication_issues(zaven.products) IS
  'Lista de requisitos de publicación incumplidos por una pieza (vacía = publicable). Valida Criterio 8 portada por cada color activo diferida al COMMIT.';

-- ================================================= Permisos y Grants
GRANT SELECT ON zaven.categories, zaven.fabric_compositions TO zaven_web;
GRANT ALL ON zaven.categories, zaven.fabric_compositions TO zaven_admin;
