#!/usr/bin/env bash
# =============================================================================
# ZAVEN · runner de migraciones de referencia (psql + bash, sin dependencias)
#
# Es deliberadamente mínimo: sirve para CI, pruebas y entornos pequeños. El
# formato de archivos (NNNN_nombre.up.sql / .down.sql) es compatible con
# golang-migrate y dbmate-style tooling, por lo que puede sustituirse sin
# reescribir migraciones. Ver docs/09-migraciones.md.
#
# Uso:
#   DATABASE_URL=postgresql://zaven_owner@host/zaven scripts/migrate.sh up
#   scripts/migrate.sh status
#   scripts/migrate.sh verify          # checksums + huecos + orden
#   scripts/migrate.sh down [N]        # revierte las últimas N (por defecto 1)
#   scripts/migrate.sh up --to 0005    # aplica hasta una versión
#
# Garantías:
#   - Cada migración se ejecuta en UNA transacción junto con su registro en el
#     ledger (public.schema_migrations): o se aplica completa o no se aplica.
#   - Un advisory lock transaccional impide ejecuciones concurrentes.
#   - Se rechaza modificar una migración ya aplicada (checksum) y aplicar una
#     versión anterior a la última aplicada (orden estricto).
# =============================================================================
set -euo pipefail

: "${DATABASE_URL:?Defina DATABASE_URL (rol propietario: zaven_owner)}"
MIGRATIONS_DIR="${MIGRATIONS_DIR:-$(cd "$(dirname "$0")/.." && pwd)/db/migrations}"
LOCK_KEY=7340001   # constante arbitraria, exclusiva de ZAVEN

export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"
PSQL=(psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1)

sha() { sha256sum "$1" | cut -d' ' -f1; }

ensure_ledger() {
  "${PSQL[@]}" -c "
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      version      text        NOT NULL,
      name         text        NOT NULL,
      checksum     text        NOT NULL,
      applied_at   timestamptz NOT NULL DEFAULT now(),
      applied_by   text        NOT NULL DEFAULT session_user,
      execution_ms integer     NOT NULL,
      CONSTRAINT pk_schema_migrations PRIMARY KEY (version),
      CONSTRAINT ck_schema_migrations_version_format CHECK (version ~ '^[0-9]{4}\$')
    )"
}

# Lista "version|nombre|ruta" ordenada
list_up_files() {
  local f base
  for f in "$MIGRATIONS_DIR"/[0-9][0-9][0-9][0-9]_*.up.sql; do
    [ -e "$f" ] || continue
    base="$(basename "$f" .up.sql)"
    echo "${base%%_*}|${base#*_}|$f"
  done | sort
}

applied_versions() {
  "${PSQL[@]}" -At -c "SELECT version || '|' || checksum FROM public.schema_migrations ORDER BY version"
}

cmd_verify() {
  ensure_ledger
  local rc=0 last_applied="" v name path want got
  declare -A applied=()
  while IFS='|' read -r v c; do [ -n "$v" ] && applied[$v]="$c" && last_applied="$v"; done < <(applied_versions)

  # 1) duplicados de versión en disco
  local dups
  dups="$(list_up_files | cut -d'|' -f1 | uniq -d)"
  [ -z "$dups" ] || { echo "ERROR: versiones duplicadas en disco: $dups"; rc=1; }

  # 2) cada migración aplicada debe existir en disco con el mismo checksum
  if [ "${#applied[@]}" -gt 0 ]; then
    for v in "${!applied[@]}"; do
      path="$(list_up_files | awk -F'|' -v v="$v" '$1==v{print $3}')"
      if [ -z "$path" ]; then echo "ERROR: $v aplicada en BD pero ausente en disco"; rc=1; continue; fi
      got="$(sha "$path")"; want="${applied[$v]}"
      [ "$got" = "$want" ] || { echo "ERROR: $v fue modificada tras aplicarse (checksum distinto)"; rc=1; }
    done
  fi

  # 3) no puede haber pendientes anteriores a la última aplicada
  while IFS='|' read -r v name path; do
    if [ -z "${applied[$v]+x}" ] && [ -n "$last_applied" ] && [[ "$v" < "$last_applied" ]]; then
      echo "ERROR: $v está pendiente pero hay una versión posterior aplicada ($last_applied)"; rc=1
    fi
    # 4) toda up debe tener down
    [ -e "${path%.up.sql}.down.sql" ] || { echo "ERROR: $v no tiene archivo .down.sql"; rc=1; }
  done < <(list_up_files)

  [ $rc -eq 0 ] && echo "verify: OK (${#applied[@]} aplicadas)"
  return $rc
}

cmd_status() {
  ensure_ledger
  declare -A applied=()
  while IFS='|' read -r v c; do [ -n "$v" ] && applied[$v]="$c"; done < <(applied_versions)
  printf '%-6s %-32s %s\n' VERSION NOMBRE ESTADO
  local v name path
  while IFS='|' read -r v name path; do
    if [ -n "${applied[$v]+x}" ]; then
      [ "${applied[$v]}" = "$(sha "$path")" ] && s="aplicada" || s="MODIFICADA tras aplicarse"
    else s="pendiente"; fi
    printf '%-6s %-32s %s\n' "$v" "$name" "$s"
  done < <(list_up_files)
}

cmd_up() {
  local to=""
  [ "${1:-}" = "--to" ] && to="${2:?versión destino}"
  cmd_verify >/dev/null || { cmd_verify; echo "Abortado: corrija antes de migrar."; exit 1; }
  declare -A applied=()
  while IFS='|' read -r v c; do [ -n "$v" ] && applied[$v]="$c"; done < <(applied_versions)
  local n=0 v name path
  while IFS='|' read -r v name path; do
    [ -n "${applied[$v]+x}" ] && continue
    if [ -n "$to" ] && [[ "$v" > "$to" ]]; then break; fi
    echo "-> aplicando $v $name"
    # Una sola transacción: lock + migración + registro.
    # execution_ms = clock_timestamp() - inicio de la transacción (now()).
    "${PSQL[@]}" --single-transaction \
      -c "SELECT pg_advisory_xact_lock($LOCK_KEY)" \
      -f "$path" \
      -c "INSERT INTO public.schema_migrations(version,name,checksum,execution_ms)
          VALUES ('$v','$name','$(sha "$path")',
                  (extract(epoch FROM clock_timestamp() - now()) * 1000)::int)" >/dev/null
    n=$((n+1))
  done < <(list_up_files)
  echo "up: $n migración(es) aplicada(s)"
}

cmd_down() {
  local count="${1:-1}" v name
  ensure_ledger
  while [ "$count" -gt 0 ]; do
    IFS='|' read -r v name < <("${PSQL[@]}" -At -c "SELECT version||'|'||name FROM public.schema_migrations ORDER BY version DESC LIMIT 1") || true
    [ -n "${v:-}" ] || { echo "down: no hay migraciones aplicadas"; return 0; }
    local down="$MIGRATIONS_DIR/${v}_${name}.down.sql"
    [ -e "$down" ] || { echo "ERROR: falta $down"; exit 1; }
    echo "<- revirtiendo $v $name"
    "${PSQL[@]}" --single-transaction \
      -c "SELECT pg_advisory_xact_lock($LOCK_KEY)" \
      -f "$down" \
      -c "DELETE FROM public.schema_migrations WHERE version = '$v'" >/dev/null
    count=$((count-1))
  done
}

case "${1:-}" in
  up)     shift; cmd_up "$@" ;;
  down)   shift; cmd_down "$@" ;;
  status) cmd_status ;;
  verify) cmd_verify ;;
  *) sed -n '2,25p' "$0"; exit 2 ;;
esac
