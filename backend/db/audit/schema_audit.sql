-- =============================================================================
-- AUDITORÍA DEL ESQUEMA (no de los datos). Solo lectura. Devuelve una fila por hallazgo:
--   check_id | severity (error|warn|info) | object | detail
-- Criterio de aceptación: 0 filas 'error' y 0 'warn' no justificadas.
-- Uso: psql "$DATABASE_URL" -X -f db/audit/schema_audit.sql
-- Las excepciones deliberadas están en las listas "allow_*" de este archivo y
-- documentadas en docs/07-indices.md y docs/10-auditoria-esquema.md.
-- =============================================================================
WITH
tbl AS (
  SELECT c.oid, n.nspname AS schema, c.relname AS name
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('zaven','audit') AND c.relkind = 'r'
),
-- FKs cuya ausencia de índice de apoyo es una decisión documentada (docs/07 §FK sin índice)
allow_fk_without_index(conname, why) AS (VALUES
  ('fk_collections_cover_media_id',            'tabla de decenas de filas; borrado de medios excepcional'),
  ('fk_collections_cover_mobile_media_id',     'tabla de decenas de filas; borrado de medios excepcional'),
  ('fk_products_fit_type_id',                  'diccionario de pocas filas; sin borrados'),
  ('fk_products_print_technique_id',           'diccionario de pocas filas; sin borrados'),
  ('fk_products_size_chart_id',                'guías casi inmutables; sin borrados'),
  ('fk_product_variants_color_id',             'diccionario de pocas filas; sin borrados'),
  ('fk_product_variants_size_id',              'diccionario de pocas filas; sin borrados'),
  ('fk_product_media_media_asset_id',          'borrado de medios excepcional; ver docs/07 (revisar si product_media > 50k)'),
  ('fk_product_media_color_id',                'diccionario de pocas filas; sin borrados'),
  ('fk_size_chart_measurements_size_id',       'diccionario de pocas filas; sin borrados'),
  ('fk_subscriptions_collection_id',           'cubierto parcialmente por ix_subscriptions_collection_id_active; el borrado de colecciones con suscripciones es excepcional')
),
allow_no_audit_trigger(tbl) AS (VALUES ('inventory_movements'), ('change_log'), ('marketing_audit_events')),
checks AS (
  -- A1 · tablas sin clave primaria
  SELECT 'A1_no_primary_key' AS check_id, 'error' AS severity, t.schema || '.' || t.name AS object, 'tabla sin PRIMARY KEY' AS detail
    FROM tbl t WHERE NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = t.oid AND k.contype = 'p')

  UNION ALL
  -- A2 · FK sin índice cuyo prefijo sean las columnas de la FK
  SELECT 'A2_fk_without_index', CASE WHEN a.conname IS NULL THEN 'warn' ELSE 'info' END, t.schema || '.' || t.name || ' · ' || k.conname,
         COALESCE('omisión documentada: ' || a.why, 'FK sin índice de apoyo y sin justificación')
    FROM pg_constraint k
    JOIN tbl t ON t.oid = k.conrelid
    LEFT JOIN allow_fk_without_index a ON a.conname = k.conname
   WHERE k.contype = 'f'
     AND NOT EXISTS (SELECT 1 FROM pg_index i
                      WHERE i.indrelid = k.conrelid AND i.indpred IS NULL
                        AND (i.indkey::int2[])[0:cardinality(k.conkey) - 1] = k.conkey)

  UNION ALL
  -- A3 · índices redundantes: columnas = prefijo de otro índice no parcial de la misma tabla
  SELECT 'A3_redundant_index', 'warn', t.schema || '.' || a.relname,
         'redundante con ' || b.relname || ' (mismo prefijo de columnas)'
    FROM pg_index ia
    JOIN pg_index ib ON ib.indrelid = ia.indrelid AND ib.indexrelid <> ia.indexrelid
    JOIN pg_class a ON a.oid = ia.indexrelid JOIN pg_class b ON b.oid = ib.indexrelid
    JOIN tbl t ON t.oid = ia.indrelid
   WHERE ia.indpred IS NULL AND ib.indpred IS NULL AND NOT ia.indisunique AND NOT ia.indisprimary
     AND ia.indexprs IS NULL AND ib.indexprs IS NULL
     AND (ib.indkey::int2[])[0:ia.indnkeyatts - 1] = (ia.indkey::int2[])[0:ia.indnkeyatts - 1]

  UNION ALL
  -- A4 · convención de nombres de restricciones, índices y triggers
  SELECT 'A4_naming_convention', 'error', t.schema || '.' || t.name || ' · ' || k.conname,
         'restricción fuera de convención (pk_/fk_/uq_/ck_)'
    FROM pg_constraint k JOIN tbl t ON t.oid = k.conrelid
   WHERE NOT (   (k.contype = 'p' AND k.conname ~ '^pk_')
              OR (k.contype = 'f' AND k.conname ~ '^fk_')
              OR (k.contype = 'u' AND k.conname ~ '^uq_')
              OR (k.contype = 'c' AND k.conname ~ '^ck_')
              OR k.contype = 't')
  UNION ALL
  SELECT 'A4_naming_convention', 'error', t.schema || '.' || c.relname, 'índice fuera de convención (ix_/ux_ o respaldo de restricción)'
    FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN tbl t ON t.oid = i.indrelid
   WHERE NOT i.indisprimary
     AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.indexrelid)
     AND c.relname !~ '^(ix|ux)_'
  UNION ALL
  SELECT 'A4_naming_convention', 'error', t.schema || '.' || t.name || ' · ' || g.tgname, 'trigger fuera de convención (trg_/ctg_)'
    FROM pg_trigger g JOIN tbl t ON t.oid = g.tgrelid
   WHERE NOT g.tgisinternal AND g.tgname !~ '^(trg|ctg)_'
  UNION ALL
  SELECT 'A4_naming_convention', 'error', t.schema || '.' || t.name || '.' || a.attname, 'nombre no snake_case en minúsculas'
    FROM tbl t JOIN pg_attribute a ON a.attrelid = t.oid
   WHERE a.attnum > 0 AND NOT a.attisdropped AND a.attname !~ '^[a-z][a-z0-9_]*$'

  UNION ALL
  -- A5 · documentación: tablas y columnas con comentario
  SELECT 'A5_missing_comment', 'warn', t.schema || '.' || t.name, 'tabla sin COMMENT'
    FROM tbl t WHERE obj_description(t.oid, 'pg_class') IS NULL
  UNION ALL
  SELECT 'A5_missing_comment', 'info', t.schema || '.' || t.name || '.' || a.attname, 'columna sin COMMENT (informativo: solo se exige en columnas con semántica no obvia)'
    FROM tbl t JOIN pg_attribute a ON a.attrelid = t.oid
   WHERE FALSE  -- desactivado a propósito: ver docs/10 (los comentarios son obligatorios por tabla, no por columna)

  UNION ALL
  -- A6 · tablas del dominio sin trigger de auditoría
  SELECT 'A6_no_audit_trigger', 'warn', t.schema || '.' || t.name, 'tabla sin trigger de auditoría de datos'
    FROM tbl t
   WHERE t.schema = 'zaven' AND t.name NOT IN (SELECT tbl FROM allow_no_audit_trigger)
     AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND NOT g.tgisinternal AND g.tgname LIKE 'trg\_%\_audit')

  UNION ALL
  -- A7 · privilegios para PUBLIC sobre objetos del dominio
  SELECT 'A7_public_privilege', 'error', n.nspname || '.' || c.relname, 'PUBLIC tiene ' || a.privilege_type
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace, LATERAL aclexplode(c.relacl) a
   WHERE n.nspname IN ('zaven','audit') AND a.grantee = 0
  UNION ALL
  SELECT 'A7_public_privilege', 'error', n.nspname || '.' || p.proname, 'PUBLIC puede ejecutar función de escritura sensible'
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'zaven' AND p.proname IN ('register_lead','confirm_subscription','unsubscribe_lead','anonymize_lead')
     AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) a WHERE a.grantee = 0))

  UNION ALL
  -- A8 · SECURITY DEFINER sin search_path fijo
  SELECT 'A8_secdef_search_path', 'error', n.nspname || '.' || p.proname, 'SECURITY DEFINER sin search_path fijado'
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname IN ('zaven','audit') AND p.prosecdef
     AND NOT EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) c WHERE c LIKE 'search_path=%')

  UNION ALL
  -- A9 · tipos: nada de timestamp sin zona; columnas *_at deben ser timestamptz; sin float/real/money
  SELECT 'A9_bad_type', 'error', t.schema || '.' || t.name || '.' || a.attname, 'tipo no permitido: ' || format_type(a.atttypid, a.atttypmod)
    FROM tbl t JOIN pg_attribute a ON a.attrelid = t.oid
   WHERE a.attnum > 0 AND NOT a.attisdropped
     AND (a.atttypid IN ('timestamp'::regtype, 'real'::regtype, 'double precision'::regtype, 'money'::regtype, 'time'::regtype)
          OR (a.attname LIKE '%\_at' AND a.atttypid <> 'timestamptz'::regtype))

  UNION ALL
  -- A10 · columnas created_at/updated_at ausentes en tablas con estado propio (informativo)
  SELECT 'A10_missing_timestamps', 'info', t.schema || '.' || t.name, 'sin created_at'
    FROM tbl t
   WHERE t.schema = 'zaven' AND NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'created_at' AND NOT a.attisdropped)

  UNION ALL
  -- A11 · índices sin uso desde el último reinicio de estadísticas (informativo; ignorar en entornos sin tráfico)
  SELECT 'A11_unused_index', 'info', s.schemaname || '.' || s.indexrelname, 'idx_scan = 0 (' || pg_size_pretty(pg_relation_size(s.indexrelid)) || ')'
    FROM pg_stat_user_indexes s JOIN pg_index i ON i.indexrelid = s.indexrelid
   WHERE s.schemaname IN ('zaven','audit') AND s.idx_scan = 0 AND NOT i.indisunique AND NOT i.indisprimary
)
SELECT * FROM checks ORDER BY CASE severity WHEN 'error' THEN 0 WHEN 'warn' THEN 1 ELSE 2 END, check_id, object;
