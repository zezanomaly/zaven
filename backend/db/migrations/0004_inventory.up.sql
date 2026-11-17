-- 0004_inventory
-- Existencias por variante. Patrón: libro de movimientos append-only (fuente de
-- verdad histórica) + tabla de niveles (estado actual) mantenida SOLO por trigger.
-- Resultado: el stock nunca se edita a mano, cada cambio deja rastro y la
-- restricción on_hand >= 0 impide sobreventa bajo concurrencia (ADR-009).

CREATE TABLE zaven.inventory_levels (
  variant_id           bigint      NOT NULL,
  on_hand              integer     NOT NULL DEFAULT 0,
  low_stock_threshold  integer     NOT NULL DEFAULT 0,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_inventory_levels PRIMARY KEY (variant_id),
  CONSTRAINT fk_inventory_levels_variant_id FOREIGN KEY (variant_id)
    REFERENCES zaven.product_variants (id) ON DELETE CASCADE,
  CONSTRAINT ck_inventory_levels_on_hand_non_negative CHECK (on_hand >= 0),
  CONSTRAINT ck_inventory_levels_low_stock_threshold_non_negative CHECK (low_stock_threshold >= 0)
);
COMMENT ON TABLE  zaven.inventory_levels IS 'Existencias actuales por variante (1:1). on_hand solo cambia vía inventory_movements.';
COMMENT ON COLUMN zaven.inventory_levels.on_hand IS 'Unidades físicas disponibles. Derivado del libro de movimientos; nunca se escribe directamente.';
COMMENT ON COLUMN zaven.inventory_levels.low_stock_threshold IS 'Umbral real para el mensaje "Últimas unidades". 0 = el mensaje está desactivado (sin urgencia artificial).';

CREATE TRIGGER trg_inventory_levels_before_update_set_updated_at
  BEFORE UPDATE ON zaven.inventory_levels FOR EACH ROW EXECUTE FUNCTION zaven.tg_set_updated_at();

-- Toda variante nace con su fila de nivel (garantiza la relación 1:1).
CREATE FUNCTION zaven.tg_product_variants_create_inventory_level() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
BEGIN
  INSERT INTO zaven.inventory_levels (variant_id) VALUES (NEW.id);
  RETURN NULL;
END
$$;
COMMENT ON FUNCTION zaven.tg_product_variants_create_inventory_level() IS 'Trigger AFTER INSERT en product_variants: crea inventory_levels (SECURITY DEFINER para no exponer INSERT directo).';

CREATE TRIGGER trg_product_variants_after_insert_create_inventory_level
  AFTER INSERT ON zaven.product_variants FOR EACH ROW
  EXECUTE FUNCTION zaven.tg_product_variants_create_inventory_level();

CREATE TABLE zaven.inventory_movements (
  id              bigint      GENERATED ALWAYS AS IDENTITY,
  variant_id      bigint      NOT NULL,
  quantity_delta  integer     NOT NULL,
  reason          text        NOT NULL,
  reference       text,
  note            text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      text        NOT NULL DEFAULT zaven.current_actor(),
  CONSTRAINT pk_inventory_movements PRIMARY KEY (id),
  CONSTRAINT fk_inventory_movements_variant_id FOREIGN KEY (variant_id)
    REFERENCES zaven.product_variants (id) ON DELETE RESTRICT,
  CONSTRAINT ck_inventory_movements_quantity_delta_non_zero CHECK (quantity_delta <> 0),
  CONSTRAINT ck_inventory_movements_reason_valid
    CHECK (reason IN ('initial_stock','restock','adjustment','write_off')),
  CONSTRAINT ck_inventory_movements_reason_matches_sign CHECK (
    (reason IN ('initial_stock','restock') AND quantity_delta > 0)
    OR (reason = 'write_off' AND quantity_delta < 0)
    OR reason = 'adjustment'),
  CONSTRAINT ck_inventory_movements_reference_length CHECK (reference IS NULL OR char_length(reference) BETWEEN 1 AND 120),
  CONSTRAINT ck_inventory_movements_note_length CHECK (note IS NULL OR char_length(note) BETWEEN 1 AND 500)
);
COMMENT ON TABLE  zaven.inventory_movements IS 'Libro de movimientos de inventario. Solo inserción: una corrección es un movimiento nuevo.';
COMMENT ON COLUMN zaven.inventory_movements.quantity_delta IS 'Variación con signo: positiva = entra stock, negativa = sale.';
COMMENT ON COLUMN zaven.inventory_movements.reason IS 'initial_stock | restock | adjustment | write_off (pedidos añadirán sale/return en la fase de comercio).';
COMMENT ON COLUMN zaven.inventory_movements.reference IS 'Referencia externa (factura de taller, acta de conteo).';
COMMENT ON COLUMN zaven.inventory_movements.created_by IS 'Operador responsable (setting zaven.actor o usuario de sesión).';

CREATE INDEX ix_inventory_movements_variant_id_created_at
  ON zaven.inventory_movements (variant_id, created_at DESC);

CREATE TRIGGER trg_inventory_movements_before_update_prevent_mutation
  BEFORE UPDATE OR DELETE ON zaven.inventory_movements FOR EACH ROW EXECUTE FUNCTION zaven.tg_prevent_mutation();
CREATE TRIGGER trg_inventory_movements_before_truncate_prevent_mutation
  BEFORE TRUNCATE ON zaven.inventory_movements FOR EACH STATEMENT EXECUTE FUNCTION zaven.tg_prevent_mutation();

-- Aplica el movimiento al nivel. El UPDATE bloquea la fila: dos ventas
-- simultáneas de la última unidad se serializan y la segunda viola
-- ck_inventory_levels_on_hand_non_negative (el backend la traduce a "agotado").
CREATE FUNCTION zaven.tg_inventory_movements_apply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, zaven
AS $$
BEGIN
  UPDATE zaven.inventory_levels
     SET on_hand = on_hand + NEW.quantity_delta
   WHERE variant_id = NEW.variant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'inventory_levels row missing for variant %', NEW.variant_id;
  END IF;
  RETURN NULL;
END
$$;
COMMENT ON FUNCTION zaven.tg_inventory_movements_apply() IS 'Trigger AFTER INSERT en inventory_movements: actualiza inventory_levels.on_hand (SECURITY DEFINER).';

CREATE TRIGGER trg_inventory_movements_after_insert_apply
  AFTER INSERT ON zaven.inventory_movements FOR EACH ROW EXECUTE FUNCTION zaven.tg_inventory_movements_apply();
