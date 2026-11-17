#!/usr/bin/env bash
# Compara el esquema REAL de la base (DATABASE_URL) con db/audit/expected_schema.json.
#   scripts/check_drift.sh            -> exit 0 si coincide, 1 si hay deriva (muestra el diff)
#   scripts/check_drift.sh --update   -> regenera expected_schema.json (tras una migración revisada)
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DATABASE_URL:?Defina DATABASE_URL}"
EXPECTED=db/audit/expected_schema.json
ACTUAL="$(mktemp)"
psql "$DATABASE_URL" -X -q -At -f db/audit/schema_snapshot.sql | jq -S . > "$ACTUAL"
if [ "${1:-}" = "--update" ]; then cp "$ACTUAL" "$EXPECTED"; echo "expected_schema.json actualizado"; exit 0; fi
if diff -u "$EXPECTED" "$ACTUAL" > /tmp/zaven_drift.diff; then
  echo "drift: OK (el esquema real coincide con el esperado)"
else
  echo "drift: DERIVA DETECTADA"; head -60 /tmp/zaven_drift.diff; exit 1
fi
