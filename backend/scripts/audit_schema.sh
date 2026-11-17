#!/usr/bin/env bash
# Auditoría del esquema. exit 1 si hay hallazgos 'error' o 'warn'.
#   scripts/audit_schema.sh              -> audita DATABASE_URL
#   scripts/audit_schema.sh --self-test  -> inyecta defectos en una transacción revertida y
#                                           comprueba que la auditoría los detecta (la prueba prueba al probador)
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?Defina DATABASE_URL (rol propietario)}"
AUDIT=db/audit/schema_audit.sql

if [ "${1:-}" = "--self-test" ]; then
  OUT="$(psql "$DATABASE_URL" -X -q -A -t -F'|' -v ON_ERROR_STOP=1 <<SQL
BEGIN;
CREATE TABLE zaven.mala_Tabla (id int, creado timestamp, saldo double precision, ref_id bigint REFERENCES zaven.collections(id));
CREATE INDEX ix_redundante ON zaven.sizes (code);               -- prefijo de uq_sizes_code (único, no cuenta)
CREATE INDEX ix_a ON zaven.products (collection_id, slug);
CREATE INDEX ix_b ON zaven.products (collection_id);            -- redundante con ix_a
CREATE INDEX malindice ON zaven.products (status);
GRANT SELECT ON zaven.sizes TO PUBLIC;
CREATE FUNCTION zaven.inseguro() RETURNS int LANGUAGE sql SECURITY DEFINER AS 'SELECT 1';
\i $AUDIT
ROLLBACK;
SQL
)"
  need=(A1_no_primary_key A2_fk_without_index A3_redundant_index A4_naming_convention A5_missing_comment A6_no_audit_trigger A7_public_privilege A8_secdef_search_path A9_bad_type)
  rc=0
  for c in "${need[@]}"; do
    if echo "$OUT" | grep -q "^$c|"; then echo "ok   detecta $c"; else echo "FAIL no detecta $c"; rc=1; fi
  done
  exit $rc
fi

OUT="$(psql "$DATABASE_URL" -X -q -A -t -F'|' -f "$AUDIT")"
echo "$OUT" | awk -F'|' '{c[$2]++} END {printf "hallazgos: error=%d warn=%d info=%d\n", c["error"], c["warn"], c["info"]}'
echo "$OUT" | grep -E '^[^|]*\|(error|warn)\|' || true
! echo "$OUT" | grep -qE '^[^|]*\|(error|warn)\|'
