-- Snapshot determinista del esquema (schemas zaven y audit) como un único JSON.
-- Uso: psql -At -f db/audit/schema_snapshot.sql | jq -S .
-- Es la base de: detección de deriva, comparación entre entornos, diccionario de
-- datos y diagramas ER. No incluye datos ni OIDs (estable entre entornos).
WITH
rel AS (
  SELECT c.oid, n.nspname AS schema, c.relname AS name, c.relkind, c.relacl,
         obj_description(c.oid, 'pg_class') AS comment
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('zaven','audit') AND c.relkind IN ('r','v')
),
cols AS (
  SELECT a.attrelid,
         jsonb_agg(jsonb_build_object(
           'name', a.attname,
           'type', format_type(a.atttypid, a.atttypmod),
           'not_null', a.attnotnull,
           'default', pg_get_expr(d.adbin, d.adrelid),
           'identity', NULLIF(a.attidentity::text, ''),
           'comment', col_description(a.attrelid, a.attnum)) ORDER BY a.attnum) AS columns
    FROM pg_attribute a
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
   WHERE a.attnum > 0 AND NOT a.attisdropped
   GROUP BY a.attrelid
),
cons AS (
  SELECT conrelid,
         jsonb_agg(jsonb_build_object('name', conname, 'type', contype::text,
                                      'definition', pg_get_constraintdef(oid)) ORDER BY conname) AS constraints
    FROM pg_constraint WHERE connamespace IN (SELECT oid FROM pg_namespace WHERE nspname IN ('zaven','audit'))
   GROUP BY conrelid
),
idx AS (
  SELECT indrelid,
         jsonb_agg(jsonb_build_object('name', c.relname, 'definition', pg_get_indexdef(i.indexrelid),
                                      'unique', i.indisunique, 'primary', i.indisprimary) ORDER BY c.relname) AS indexes
    FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
   GROUP BY indrelid
),
trg AS (
  SELECT tgrelid,
         jsonb_agg(jsonb_build_object('name', tgname, 'definition', pg_get_triggerdef(oid)) ORDER BY tgname) AS triggers
    FROM pg_trigger WHERE NOT tgisinternal GROUP BY tgrelid
),
privs AS (
  SELECT r.oid,
         jsonb_agg(DISTINCT jsonb_build_object(
           'grantee', CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
           'privilege', a.privilege_type)) AS privileges
    FROM rel r, LATERAL aclexplode(r.relacl) a
   WHERE pg_get_userbyid(a.grantee) <> 'zaven_owner'
   GROUP BY r.oid
)
SELECT jsonb_pretty(jsonb_build_object(
  'tables', (SELECT jsonb_object_agg(r.schema || '.' || r.name, jsonb_build_object(
               'comment', r.comment, 'columns', cols.columns,
               'constraints', COALESCE(cons.constraints, '[]'), 'indexes', COALESCE(idx.indexes, '[]'),
               'triggers', COALESCE(trg.triggers, '[]'), 'privileges', COALESCE(privs.privileges, '[]')))
               FROM rel r JOIN cols ON cols.attrelid = r.oid
               LEFT JOIN cons ON cons.conrelid = r.oid LEFT JOIN idx ON idx.indrelid = r.oid
               LEFT JOIN trg ON trg.tgrelid = r.oid LEFT JOIN privs ON privs.oid = r.oid
              WHERE r.relkind = 'r'),
  'views', (SELECT jsonb_object_agg(r.schema || '.' || r.name, jsonb_build_object(
               'comment', r.comment, 'columns', cols.columns,
               'definition', regexp_replace(pg_get_viewdef(r.oid), '\s+', ' ', 'g'),
               'privileges', COALESCE(privs.privileges, '[]')))
               FROM rel r JOIN cols ON cols.attrelid = r.oid LEFT JOIN privs ON privs.oid = r.oid
              WHERE r.relkind = 'v'),
  'functions', (SELECT jsonb_object_agg(n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
               jsonb_build_object('security_definer', p.prosecdef, 'config', p.proconfig,
                                  'source_md5', md5(p.prosrc), 'comment', obj_description(p.oid, 'pg_proc'),
                                  'execute_grantees', (SELECT COALESCE(jsonb_agg(DISTINCT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END), '[]')
                                                         FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
                                                        WHERE pg_get_userbyid(a.grantee) <> 'zaven_owner')))
               FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname IN ('zaven','audit'))
))::text;
