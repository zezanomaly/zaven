-- Consultas del BACKOFFICE y del panel administrativo (rol zaven_admin).

-- name: Q10_launch_send_list
-- purpose: Lista de envío del aviso de lanzamiento: suscripciones ACTIVAS de una colección. Contiene correos (PII).
-- role: zaven_admin
-- params: text
-- example: muestra-proxima
-- indexes: ix_subscriptions_collection_id_active (parcial, status='active')
SELECT l.public_id, l.email, l.full_name, s.consent_given_at, s.consent_policy_version
  FROM zaven.subscriptions s
  JOIN zaven.collections c ON c.id = s.collection_id
  JOIN zaven.leads l       ON l.id = s.lead_id
 WHERE c.slug = $1 AND s.status = 'active' AND s.purpose = 'launch_notification' AND l.erased_at IS NULL
 ORDER BY s.confirmed_at;

-- name: Q11_inventory_by_sku
-- purpose: Disponibilidad exacta de una referencia (búsqueda por SKU).
-- role: zaven_admin
-- params: text
-- example: ZVN-DIST-NEG-M
-- indexes: uq_product_variants_sku; pk_inventory_levels
SELECT sku, product_name, size_code, color_code, is_active, on_hand, low_stock_threshold, availability_status, last_movement_at
  FROM zaven.v_admin_inventory
 WHERE sku = $1;

-- name: Q12_low_stock_and_sold_out
-- purpose: Reposición: variantes activas agotadas o en umbral, con las más críticas primero.
-- role: zaven_admin
-- params:
-- example:
-- indexes: ninguno específico (decenas/cientos de variantes)
SELECT sku, product_name, on_hand, low_stock_threshold, availability_status, last_movement_at
  FROM zaven.v_admin_inventory
 WHERE is_active AND availability_status <> 'available'
 ORDER BY on_hand, sku;

-- name: Q13_inventory_value_by_collection
-- purpose: Valor del inventario a precio de lista por colección, con subtotal global (ROLLUP).
-- role: zaven_admin
-- params:
-- example:
-- indexes: ninguno específico
SELECT COALESCE(c.slug, 'TOTAL') AS collection,
       sum(i.on_hand)                    AS units,
       sum(i.on_hand * p.price_cop)      AS list_value_cop
  FROM zaven.v_admin_inventory i
  JOIN zaven.products p    ON p.code = i.product_code
  JOIN zaven.collections c ON c.id = p.collection_id
 WHERE i.is_active
 GROUP BY ROLLUP (c.slug)
 ORDER BY GROUPING(c.slug), c.slug;

-- name: Q14_products_not_ready
-- purpose: Qué le falta a cada pieza no publicada para poder publicarse (una fila por requisito).
-- role: zaven_admin
-- params:
-- example:
-- indexes: ninguno específico
SELECT r.code, r.name, r.status, issue
  FROM zaven.v_admin_product_readiness r, unnest(r.issues) AS issue
 WHERE r.status = 'draft'
 ORDER BY r.code, issue;

-- name: Q15_inventory_ledger_running_balance
-- purpose: Historial de una variante con saldo acumulado (función de ventana); el último saldo debe igualar on_hand.
-- role: zaven_admin
-- params: text
-- example: ZVN-DIST-NEG-M
-- indexes: ix_inventory_movements_variant_id_created_at
SELECT m.id, m.created_at, m.reason, m.quantity_delta,
       sum(m.quantity_delta) OVER (ORDER BY m.created_at, m.id) AS running_balance,
       m.created_by, m.reference
  FROM zaven.inventory_movements m
  JOIN zaven.product_variants v ON v.id = m.variant_id
 WHERE v.sku = $1
 ORDER BY m.created_at, m.id;

-- name: Q16_integrity_issues
-- purpose: Auditoría periódica: invariantes que los CHECK no garantizan de forma continua. Debe devolver 0 filas.
-- role: zaven_admin
-- params:
-- example:
-- indexes: ninguno específico
SELECT issue_type, subject_id, detail FROM zaven.v_admin_integrity_issues;
