-- 0007_publication_integrity
-- Invariante de negocio: una pieza PUBLICADA siempre cumple las reglas de
-- publicación al final de cada transacción.
--
-- Las condiciones de una sola fila ya viven en ck_products_published_requires_datasheet.
-- Las que cruzan tablas (variantes activas, portada, guía de tallas completa) no
-- pueden expresarse con CHECK; se aplican con CONSTRAINT TRIGGERS DEFERRED, que
-- validan al COMMIT. Así el backoffice puede reorganizar variantes, imágenes y
-- medidas dentro de una misma transacción sin pasos intermedios inválidos (ADR-010).

CREATE FUNCTION zaven.product_publication_issues(p zaven.products) RETURNS text[]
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
COMMENT ON FUNCTION zaven.product_publication_issues(zaven.products) IS
  'Lista de requisitos de publicación incumplidos por una pieza (vacía = publicable). Base de v_admin_product_readiness y de la validación al commit.';

CREATE FUNCTION zaven.tg_assert_published_product_integrity() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_product_ids  bigint[];
  v_chart_ids    bigint[];
  v_product      zaven.products;
  v_issues       text[];
BEGIN
  IF TG_TABLE_NAME = 'products' THEN
    IF TG_OP = 'DELETE' THEN RETURN NULL; END IF;
    v_product_ids := ARRAY[NEW.id];

  ELSIF TG_TABLE_NAME IN ('product_variants','product_media') THEN
    v_product_ids := ARRAY[CASE WHEN TG_OP = 'DELETE' THEN OLD.product_id ELSE NEW.product_id END];

  ELSIF TG_TABLE_NAME = 'size_chart_measurements' THEN
    v_chart_ids := ARRAY[]::bigint[];
    IF TG_OP IN ('UPDATE','DELETE') THEN v_chart_ids := v_chart_ids || OLD.size_chart_id; END IF;
    IF TG_OP IN ('INSERT','UPDATE') THEN v_chart_ids := v_chart_ids || NEW.size_chart_id; END IF;
    SELECT array_agg(p.id) INTO v_product_ids
      FROM zaven.products p WHERE p.size_chart_id = ANY (v_chart_ids);
  END IF;

  IF v_product_ids IS NULL THEN RETURN NULL; END IF;

  FOR v_product IN
    SELECT * FROM zaven.products p WHERE p.id = ANY (v_product_ids) AND p.status = 'published'
  LOOP
    v_issues := zaven.product_publication_issues(v_product);
    IF cardinality(v_issues) > 0 THEN
      RAISE EXCEPTION 'published product % violates publication rules: %', v_product.code, array_to_string(v_issues, ', ')
        USING ERRCODE = 'check_violation',
              HINT = 'Complete the missing requirements or move the product back to draft/archived.';
    END IF;
  END LOOP;
  RETURN NULL;
END
$$;
COMMENT ON FUNCTION zaven.tg_assert_published_product_integrity() IS 'Constraint trigger diferido: valida las reglas de publicación de las piezas publicadas afectadas.';

CREATE CONSTRAINT TRIGGER ctg_products_published_integrity
  AFTER INSERT OR UPDATE ON zaven.products
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION zaven.tg_assert_published_product_integrity();
CREATE CONSTRAINT TRIGGER ctg_product_variants_published_integrity
  AFTER INSERT OR UPDATE OR DELETE ON zaven.product_variants
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION zaven.tg_assert_published_product_integrity();
CREATE CONSTRAINT TRIGGER ctg_product_media_published_integrity
  AFTER INSERT OR UPDATE OR DELETE ON zaven.product_media
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION zaven.tg_assert_published_product_integrity();
CREATE CONSTRAINT TRIGGER ctg_size_chart_measurements_published_integrity
  AFTER INSERT OR UPDATE OR DELETE ON zaven.size_chart_measurements
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION zaven.tg_assert_published_product_integrity();
