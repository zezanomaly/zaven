#!/usr/bin/env bash
# =============================================================================
# ZAVEN · ejecuta TODA la verificación sobre una base desechable:
#   1. crea la base (roles del bootstrap ya existentes)
#   2. aplica las migraciones (up) y verifica el ledger
#   3. carga helpers y ejecuta db/tests/NN_*.sql (cada archivo en su transacción)
#   4. prueba de concurrencia real (dos sesiones)
#   5. ida y vuelta: down hasta 0 y up de nuevo (reversibilidad)
#   6. auditoría de esquema (+ prueba negativa) y comprobación de deriva vs snapshot esperado
#   7. carga datos de muestra y ejecuta el catálogo de consultas con el rol de cada una
# Variables: PGHOST, PGPORT, SUPERUSER (por defecto pgrun), TEST_DB (zaven_test)
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."
export SUPERUSER="${SUPERUSER:-pgrun}" TEST_DB="${TEST_DB:-zaven_test}"
SU=(psql -U "$SUPERUSER" -X -q -v ON_ERROR_STOP=1)
export DATABASE_URL="postgresql://zaven_owner@/${TEST_DB}"

"${SU[@]}" -d postgres -f db/bootstrap/00_roles.sql
"${SU[@]}" -d postgres -c "DROP DATABASE IF EXISTS ${TEST_DB}" \
  -c "CREATE DATABASE ${TEST_DB} OWNER zaven_owner TEMPLATE template0 ENCODING 'UTF8'"
"${SU[@]}" -d "$TEST_DB" -c "REVOKE ALL ON DATABASE ${TEST_DB} FROM PUBLIC" \
  -c "GRANT CONNECT ON DATABASE ${TEST_DB} TO zaven_web, zaven_admin, zaven_analyst"

echo "== migraciones"; scripts/migrate.sh up; scripts/migrate.sh verify

echo "== tests"
"${SU[@]}" -d "$TEST_DB" -f db/tests/_helpers.sql >/dev/null 2>&1
total=0
for f in db/tests/[0-9][0-9]_*.sql; do
  out="$("${SU[@]}" -d "$TEST_DB" -f "$f" 2>&1)" || { echo "$out" | grep -E "ERROR|FAIL" ; echo "FALLÓ $f"; exit 1; }
  n=$(echo "$out" | grep -c "NOTICE:  ok" || true); total=$((total+n))
  printf '  %-45s %3d aserciones ok\n' "$f" "$n"
done
echo "== concurrencia"; db/tests/concurrency.sh; total=$((total+1))
echo "TOTAL: $total aserciones ok"

"${SU[@]}" -d "$TEST_DB" -c "DROP SCHEMA test CASCADE" >/dev/null 2>&1

echo "== documentación generada vigente"; scripts/gen_docs_from_schema.py --check

echo "== auditoría de esquema"
scripts/audit_schema.sh && scripts/audit_schema.sh --self-test

echo "== reversibilidad (down a cero y up)"
scripts/migrate.sh down 100 >/dev/null && scripts/migrate.sh up >/dev/null && scripts/migrate.sh verify
echo "== deriva de esquema"
scripts/check_drift.sh
echo "== catálogo de consultas sobre datos de muestra (con el rol de cada consulta)"
PGOPTIONS="-c zaven.allow_dev_seed=on" psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f db/seeds/dev_sample_data.sql >/dev/null
QUERY_DSN="user=${SUPERUSER} dbname=${TEST_DB}" scripts/run_queries.py
echo "TODO OK"
