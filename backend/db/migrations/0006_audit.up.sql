-- 0006_audit
-- Auditoría de DATOS: quién cambió qué, cuándo y con qué valores.
-- (La auditoría del ESQUEMA es otra cosa: ver db/audit/ y docs/10.)
--
-- Diseño:
--   * Un único log genérico alimentado por un trigger AFTER ... FOR EACH ROW.
--   * Función SECURITY DEFINER: los roles de aplicación no tienen ningún
--     privilegio de escritura sobre audit.*; no pueden falsificar ni borrar rastros.
--   * Tabla append-only (también para el propietario, salvo mantenimiento explícito).
--   * Minimización de datos personales: las columnas sensibles se enmascaran, de
--     modo que la auditoría no se convierte en una segunda copia de los datos
--     personales (y no obstaculiza la supresión).

CREATE TABLE audit.change_log (
  id               bigint      GENERATED ALWAYS AS IDENTITY,
  changed_at       timestamptz NOT NULL DEFAULT now(),
  actor            text        NOT NULL,
  transaction_id   bigint      NOT NULL DEFAULT txid_current(),
  table_name       text        NOT NULL,
  record_id        text        NOT NULL,
  action           text        NOT NULL,
  changed_columns  text[],
  old_data         jsonb,
  new_data         jsonb,
  CONSTRAINT pk_change_log PRIMARY KEY (id),
  CONSTRAINT ck_change_log_action_valid CHECK (action IN ('INSERT','UPDATE','DELETE')),
  CONSTRAINT ck_change_log_payload_matches_action CHECK (
    (action = 'INSERT' AND old_data IS NULL     AND new_data IS NOT NULL AND changed_columns IS NULL)
    OR (action = 'UPDATE' AND old_data IS NOT NULL AND new_data IS NOT NULL AND cardinality(changed_columns) > 0)
    OR (action = 'DELETE' AND old_data IS NOT NULL AND new_data IS NULL     AND changed_columns IS NULL))
);
COMMENT ON TABLE  audit.change_log IS 'Bitácora de cambios de datos. Solo inserción. Las columnas sensibles se enmascaran como "[redacted]".';
COMMENT ON COLUMN audit.change_log.actor IS 'Operador (setting zaven.actor) o, en su defecto, el usuario de la sesión.';
COMMENT ON COLUMN audit.change_log.transaction_id IS 'Agrupa los cambios de una misma transacción.';
COMMENT ON COLUMN audit.change_log.record_id IS 'Clave primaria de la fila afectada; las compuestas se unen con coma.';
COMMENT ON COLUMN audit.change_log.changed_columns IS 'Solo en UPDATE: columnas cuyo valor cambió (excluye updated_at).';

CREATE INDEX ix_change_log_table_name_record_id_changed_at
  ON audit.change_log (table_name, record_id, changed_at DESC);
CREATE INDEX ix_change_log_changed_at
  ON audit.change_log (changed_at DESC);

CREATE TRIGGER trg_change_log_before_update_prevent_mutation
  BEFORE UPDATE OR DELETE ON audit.change_log FOR EACH ROW EXECUTE FUNCTION zaven.tg_prevent_mutation();
CREATE TRIGGER trg_change_log_before_truncate_prevent_mutation
  BEFORE TRUNCATE ON audit.change_log FOR EACH STATEMENT EXECUTE FUNCTION zaven.tg_prevent_mutation();

-- Uso:  EXECUTE FUNCTION audit.tg_log_change('<columnas PK separadas por coma>' [, '<columnas a enmascarar>'])
CREATE FUNCTION audit.tg_log_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, audit
AS $$
DECLARE
  v_pk_cols  text[] := string_to_array(TG_ARGV[0], ',');
  v_redact   text[] := CASE WHEN TG_NARGS > 1 AND TG_ARGV[1] <> '' THEN string_to_array(TG_ARGV[1], ',') ELSE ARRAY[]::text[] END;
  v_old      jsonb;
  v_new      jsonb;
  v_changed  text[];
  v_key      text;
  v_row      jsonb;
  v_record   text;
BEGIN
  IF TG_OP IN ('UPDATE','DELETE') THEN v_old := to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT','UPDATE') THEN v_new := to_jsonb(NEW); END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT array_agg(k ORDER BY k) INTO v_changed
      FROM (SELECT key AS k FROM jsonb_object_keys(v_new) AS key
             WHERE key <> 'updated_at' AND (v_old -> key) IS DISTINCT FROM (v_new -> key)) d;
    IF v_changed IS NULL THEN
      RETURN NULL;   -- solo cambió updated_at: no es un cambio de datos
    END IF;
  END IF;

  v_row := COALESCE(v_new, v_old);
  SELECT string_agg(v_row ->> c, ',' ORDER BY ord) INTO v_record
    FROM unnest(v_pk_cols) WITH ORDINALITY AS t(c, ord);

  FOREACH v_key IN ARRAY v_redact LOOP
    IF v_old IS NOT NULL AND v_old ? v_key AND v_old -> v_key <> 'null'::jsonb THEN
      v_old := jsonb_set(v_old, ARRAY[v_key], '"[redacted]"');
    END IF;
    IF v_new IS NOT NULL AND v_new ? v_key AND v_new -> v_key <> 'null'::jsonb THEN
      v_new := jsonb_set(v_new, ARRAY[v_key], '"[redacted]"');
    END IF;
  END LOOP;

  INSERT INTO audit.change_log (actor, table_name, record_id, action, changed_columns, old_data, new_data)
  VALUES (zaven.current_actor(), TG_TABLE_NAME, v_record, TG_OP, v_changed, v_old, v_new);
  RETURN NULL;
END
$$;
COMMENT ON FUNCTION audit.tg_log_change() IS 'Trigger AFTER INSERT/UPDATE/DELETE por fila: registra el cambio en audit.change_log (SECURITY DEFINER).';

-- ------------------------------------------------- tablas auditadas
-- Auditadas: configuración y contenido editorial (cambian poco, importan mucho).
-- No auditadas: inventory_movements (ya es un libro inmutable) y audit.change_log.
CREATE TRIGGER trg_sizes_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.sizes FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_colors_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.colors FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_fit_types_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.fit_types FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_print_techniques_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.print_techniques FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_media_assets_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.media_assets FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_collections_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.collections FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_size_charts_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.size_charts FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_size_chart_measurements_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.size_chart_measurements FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('size_chart_id,size_id');
CREATE TRIGGER trg_products_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.products FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_product_variants_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.product_variants FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
CREATE TRIGGER trg_product_media_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.product_media FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id');
-- Solo cambios de umbral (los de on_hand ya están en el libro de movimientos).
CREATE TRIGGER trg_inventory_levels_after_threshold_audit
  AFTER UPDATE OF low_stock_threshold ON zaven.inventory_levels FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('variant_id');
-- Datos personales enmascarados.
CREATE TRIGGER trg_leads_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.leads FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id', 'email,full_name');
CREATE TRIGGER trg_subscriptions_after_change_audit
  AFTER INSERT OR UPDATE OR DELETE ON zaven.subscriptions FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('id', 'confirmation_token_hash');
