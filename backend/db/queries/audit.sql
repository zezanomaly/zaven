-- Consultas de AUDITORÍA DE DATOS (rol zaven_admin). Ver docs/10 para la auditoría del ESQUEMA.

-- name: Q30_record_history
-- purpose: Historial completo de una fila (p. ej. una pieza): quién, cuándo y qué columnas cambiaron.
-- role: zaven_admin
-- params: text, text
-- example: products | 1
-- indexes: ix_change_log_table_name_record_id_changed_at
SELECT id, changed_at, actor, action, changed_columns
  FROM audit.change_log
 WHERE table_name = $1 AND record_id = $2
 ORDER BY changed_at DESC, id DESC;

-- name: Q31_price_timeline
-- purpose: Línea de tiempo de cambios de precio por pieza, con valor anterior y nuevo (LAG sobre jsonb).
-- role: zaven_admin
-- params:
-- example:
-- indexes: ix_change_log_table_name_record_id_changed_at
SELECT record_id AS product_id, changed_at, actor,
       lag(new_data ->> 'price_cop') OVER w AS previous_price_cop,
       new_data ->> 'price_cop'             AS price_cop
  FROM audit.change_log
 WHERE table_name = 'products' AND action IN ('INSERT','UPDATE')
   AND (action = 'INSERT' OR 'price_cop' = ANY (changed_columns))
WINDOW w AS (PARTITION BY record_id ORDER BY changed_at, id)
 ORDER BY record_id, changed_at;

-- name: Q32_activity_by_actor
-- purpose: Actividad reciente por operador y tabla en un intervalo (revisión de cambios sospechosos).
-- role: zaven_admin
-- params: interval
-- example: 7 days
-- indexes: ix_change_log_changed_at
SELECT actor, table_name, action, count(*) AS changes, max(changed_at) AS last_change
  FROM audit.change_log
 WHERE changed_at >= now() - $1::interval
 GROUP BY actor, table_name, action
 ORDER BY changes DESC, actor, table_name;

-- name: Q33_transaction_changes
-- purpose: Todo lo que cambió en una misma transacción (p. ej. una publicación completa).
-- role: zaven_admin
-- params: bigint
-- example: 1
-- indexes: ninguno (se descarta indexar transaction_id; consulta forense poco frecuente, ver docs/07)
SELECT changed_at, table_name, record_id, action, changed_columns
  FROM audit.change_log
 WHERE transaction_id = $1
 ORDER BY id;

-- name: Q34_deletions_review
-- purpose: Borrados recientes con el valor que tenían (recuperación manual de datos).
-- role: zaven_admin
-- params: interval
-- example: 30 days
-- indexes: ix_change_log_changed_at
SELECT changed_at, actor, table_name, record_id, old_data
  FROM audit.change_log
 WHERE action = 'DELETE' AND changed_at >= now() - $1::interval
 ORDER BY changed_at DESC;

-- name: Q35_audit_events_paged
-- purpose: Listado cronológico paginado de eventos de cambio con diffs completos (old_data y new_data).
-- role: zaven_admin
-- params: text, text, text, integer, integer
-- example: products | UPDATE | api:test-admin | 50 | 0
-- indexes: ix_change_log_changed_at
SELECT id, changed_at, actor, table_name, record_id, action, changed_columns,
       old_data AS old_values, new_data AS new_values
  FROM audit.change_log
 WHERE ($1::text IS NULL OR table_name = $1)
   AND ($2::text IS NULL OR action = $2)
   AND ($3::text IS NULL OR actor ILIKE '%' || $3 || '%')
 ORDER BY changed_at DESC, id DESC
 LIMIT $4 OFFSET $5;
