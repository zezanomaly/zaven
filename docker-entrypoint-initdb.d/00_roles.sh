#!/usr/bin/env bash
# =============================================================================
# ZAVEN · docker-entrypoint-initdb.d/00_roles.sh
#
# Script de inicialización de roles y base de datos (idempotente).
# Ejecutado automáticamente por el contenedor postgres:16 al inicializar PGDATA.
#
# Garantías de seguridad y operación:
# - No imprime contraseñas en consola ni en logs (set +x).
# - Soporta contraseñas vía Docker secrets (/run/secrets/) o variables de entorno.
# - Crea roles de grupo (NOLOGIN) y usuarios de servicio (LOGIN, IN ROLE).
# - Configura search_path y límites de ejecución por rol.
# - Aplica bootstrap + grants + migraciones con rol zaven_owner.
# =============================================================================
set -eo pipefail
set +x

echo "==> [ZAVEN INIT] Inicializando roles y base de datos..."

# Función auxiliar para leer credenciales de Docker secrets o variables de entorno
read_secret_or_env() {
  local secret_file="$1"
  local env_var="$2"
  local default_val="${3:-}"

  if [ -f "$secret_file" ]; then
    head -n 1 "$secret_file" | tr -d '\r\n'
  elif [ -n "${!env_var:-}" ]; then
    echo -n "${!env_var}"
  else
    echo -n "$default_val"
  fi
}

OWNER_USER="${POSTGRES_USER:-zaven_owner}"
TARGET_DB="${POSTGRES_DB:-zaven}"

# Lectura segura de credenciales (enmascaradas en logs)
DB_OWNER_PWD=$(read_secret_or_env "/run/secrets/db_owner_password" "POSTGRES_PASSWORD" "zaven_dev_owner")
API_PUBLIC_PWD=$(read_secret_or_env "/run/secrets/api_public_password" "API_PUBLIC_PASSWORD" "zaven_dev_public")
API_ADMIN_PWD=$(read_secret_or_env "/run/secrets/api_admin_password" "API_ADMIN_PASSWORD" "zaven_dev_admin")

if [ -z "$DB_OWNER_PWD" ] || [ -z "$API_PUBLIC_PWD" ] || [ -z "$API_ADMIN_PWD" ]; then
  echo "==> [ZAVEN INIT ERROR] Contraseñas no definidas para los roles requeridos." >&2
  exit 1
fi

# Escapar comillas simples en contraseñas para comandos SQL
ESC_OWNER_PWD=$(echo -n "$DB_OWNER_PWD" | sed "s/'/''/g")
ESC_PUBLIC_PWD=$(echo -n "$API_PUBLIC_PWD" | sed "s/'/''/g")
ESC_ADMIN_PWD=$(echo -n "$API_ADMIN_PWD" | sed "s/'/''/g")

PSQL_SUPERUSER="psql -v ON_ERROR_STOP=1 -U $OWNER_USER -d $TARGET_DB"

echo "==> [ZAVEN INIT] Creando roles del clúster (idempotente)..."
$PSQL_SUPERUSER <<-EOSQL
  DO \$\$
  BEGIN
    -- Rol propietario de esquema y objetos
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_owner') THEN
      CREATE ROLE zaven_owner LOGIN;
    END IF;

    -- Grupos de privilegios (NOLOGIN)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_web') THEN
      CREATE ROLE zaven_web NOLOGIN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_admin') THEN
      CREATE ROLE zaven_admin NOLOGIN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_analyst') THEN
      CREATE ROLE zaven_analyst NOLOGIN;
    END IF;

    -- Usuarios de conexión por servicio (LOGIN)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_public') THEN
      CREATE ROLE api_public LOGIN IN ROLE zaven_web;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_admin') THEN
      CREATE ROLE api_admin LOGIN IN ROLE zaven_admin;
    END IF;
  END
  \$\$;
EOSQL

echo "==> [ZAVEN INIT] Asignando membresías y contraseñas a roles de servicio..."
$PSQL_SUPERUSER <<-EOSQL
  GRANT zaven_web TO api_public;
  GRANT zaven_admin TO api_admin;
  ALTER ROLE zaven_owner WITH PASSWORD '$ESC_OWNER_PWD';
  ALTER ROLE api_public WITH PASSWORD '$ESC_PUBLIC_PWD';
  ALTER ROLE api_admin WITH PASSWORD '$ESC_ADMIN_PWD';
EOSQL

echo "==> [ZAVEN INIT] Configurando permisos sobre la base '$TARGET_DB' y search_paths..."
$PSQL_SUPERUSER <<-EOSQL
  ALTER DATABASE "$TARGET_DB" OWNER TO zaven_owner;
  REVOKE ALL ON DATABASE "$TARGET_DB" FROM PUBLIC;
  GRANT CONNECT ON DATABASE "$TARGET_DB" TO zaven_web, zaven_admin, zaven_analyst;
  GRANT CONNECT ON DATABASE "$TARGET_DB" TO api_public, api_admin;

  ALTER ROLE zaven_web     IN DATABASE "$TARGET_DB" SET search_path = zaven;
  ALTER ROLE zaven_admin   IN DATABASE "$TARGET_DB" SET search_path = zaven;
  ALTER ROLE zaven_analyst IN DATABASE "$TARGET_DB" SET search_path = zaven;
  ALTER ROLE api_public    IN DATABASE "$TARGET_DB" SET search_path = zaven;
  ALTER ROLE api_admin     IN DATABASE "$TARGET_DB" SET search_path = zaven;

  ALTER ROLE zaven_web     IN DATABASE "$TARGET_DB" SET statement_timeout = '5s';
  ALTER ROLE zaven_analyst IN DATABASE "$TARGET_DB" SET statement_timeout = '30s';

  -- Asegurar control del esquema public para el ledger de migraciones
  GRANT ALL ON SCHEMA public TO zaven_owner;
EOSQL

echo "==> [ZAVEN INIT] Ejecutando bootstrap + grants + migraciones con zaven_owner..."

MIGRATIONS_DIR="${MIGRATIONS_DIR:-/opt/zaven/db/migrations}"
MIGRATE_SCRIPT="${MIGRATE_SCRIPT:-/opt/zaven/scripts/migrate.sh}"

if [ ! -d "$MIGRATIONS_DIR" ] && [ -d "/docker-entrypoint-initdb.d/db/migrations" ]; then
  MIGRATIONS_DIR="/docker-entrypoint-initdb.d/db/migrations"
fi

if [ -f "$MIGRATE_SCRIPT" ] && [ -d "$MIGRATIONS_DIR" ]; then
  echo "==> [ZAVEN INIT] Invocando runner de migraciones ($MIGRATE_SCRIPT)..."
  DATABASE_URL="postgresql://zaven_owner@/$TARGET_DB?host=/var/run/postgresql" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR" \
  bash "$MIGRATE_SCRIPT" up
else
  echo "==> [ZAVEN INIT] Runner de migraciones no encontrado en $MIGRATE_SCRIPT. Aplicando archivos directamente..."
  psql -v ON_ERROR_STOP=1 -U zaven_owner -d "$TARGET_DB" <<-EOSQL
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      version      text        NOT NULL,
      name         text        NOT NULL,
      checksum     text        NOT NULL,
      applied_at   timestamptz NOT NULL DEFAULT now(),
      applied_by   text        NOT NULL DEFAULT session_user,
      execution_ms integer     NOT NULL,
      CONSTRAINT pk_schema_migrations PRIMARY KEY (version),
      CONSTRAINT ck_schema_migrations_version_format CHECK (version ~ '^[0-9]{4}$')
    );
EOSQL

  for f in "$MIGRATIONS_DIR"/[0-9][0-9][0-9][0-9]_*.up.sql; do
    [ -e "$f" ] || continue
    fname="$(basename "$f" .up.sql)"
    v="${fname%%_*}"
    name="${fname#*_}"
    applied=$(psql -At -U zaven_owner -d "$TARGET_DB" -c "SELECT count(*) FROM public.schema_migrations WHERE version = '$v'")
    if [ "$applied" = "0" ]; then
      echo "  -> Aplicando migración $v ($name)..."
      csum=$(sha256sum "$f" | cut -d' ' -f1)
      psql -v ON_ERROR_STOP=1 --single-transaction -U zaven_owner -d "$TARGET_DB" \
        -c "SELECT pg_advisory_xact_lock(7340001);" \
        -f "$f" \
        -c "INSERT INTO public.schema_migrations(version, name, checksum, execution_ms) VALUES ('$v', '$name', '$csum', 0);"
    fi
  done
fi

echo "==> [ZAVEN INIT] Inicialización de PostgreSQL completada exitosamente."
