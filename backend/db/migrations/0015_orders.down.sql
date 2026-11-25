-- 0015_orders.down.sql
-- Reversión limpia de pedidos, instantáneas de líneas, funciones y restricciones
-- extendidas de inventario. Exclusivamente para entornos de desarrollo y pruebas.

SET search_path = zaven, pg_temp;

-- 1. Restaurar definición previa de zaven.v_admin_integrity_issues
CREATE OR REPLACE VIEW zaven.v_admin_integrity_issues AS
SELECT 'published_product_violates_rules'::text AS issue_type, p.id::text AS subject_id,
       array_to_string(i.issues, ', ') AS detail
  FROM zaven.products p
  CROSS JOIN LATERAL (SELECT zaven.product_publication_issues(p) AS issues) i
 WHERE p.status = 'published' AND cardinality(i.issues) > 0
UNION ALL
SELECT 'inventory_ledger_mismatch', l.variant_id::text,
       format('on_hand=%s ledger_sum=%s', l.on_hand, COALESCE(m.total, 0))
  FROM zaven.inventory_levels l
  LEFT JOIN (SELECT variant_id, sum(quantity_delta) AS total
               FROM zaven.inventory_movements GROUP BY variant_id) m ON m.variant_id = l.variant_id
 WHERE l.on_hand <> COALESCE(m.total, 0)
UNION ALL
SELECT 'variant_without_inventory_level', v.id::text, v.sku
  FROM zaven.product_variants v
  LEFT JOIN zaven.inventory_levels l ON l.variant_id = v.id
 WHERE l.variant_id IS NULL;

COMMENT ON VIEW zaven.v_admin_integrity_issues IS
  'Invariantes que los CHECK no pueden garantizar de forma continua. Debe estar vacía; se consulta en la auditoría periódica.';
REVOKE ALL ON zaven.v_admin_integrity_issues FROM PUBLIC;
GRANT SELECT ON zaven.v_admin_integrity_issues TO zaven_admin;

-- 2. Eliminar funciones de dominio y tablas de pedidos
DROP FUNCTION IF EXISTS zaven.redact_order_notes(text);
DROP FUNCTION IF EXISTS zaven.create_whatsapp_order(jsonb, text, boolean);
DROP FUNCTION IF EXISTS zaven.validate_public_cart(jsonb);
DROP FUNCTION IF EXISTS zaven.generate_order_code();

DROP TABLE IF EXISTS zaven.order_items;
DROP TABLE IF EXISTS zaven.orders;

DROP FUNCTION IF EXISTS zaven.tg_orders_enforce_state_machine();

-- 3. Restaurar índices y restricciones previas de zaven.inventory_movements
DROP INDEX IF EXISTS zaven.ux_inventory_movements_order_reason_variant;
DROP INDEX IF EXISTS zaven.ix_inventory_movements_reference;

ALTER TABLE zaven.inventory_movements
  DROP CONSTRAINT IF EXISTS ck_inventory_movements_reason_valid,
  DROP CONSTRAINT IF EXISTS ck_inventory_movements_reason_matches_sign;

ALTER TABLE zaven.inventory_movements
  ADD CONSTRAINT ck_inventory_movements_reason_valid
    CHECK (reason IN ('initial_stock','restock','adjustment','write_off')),
  ADD CONSTRAINT ck_inventory_movements_reason_matches_sign CHECK (
    (reason IN ('initial_stock','restock') AND quantity_delta > 0)
    OR (reason = 'write_off' AND quantity_delta < 0)
    OR reason = 'adjustment');

COMMENT ON COLUMN zaven.inventory_movements.reason IS
  'initial_stock | restock | adjustment | write_off (pedidos añadirán sale/return en la fase de comercio).';
