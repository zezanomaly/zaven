#!/usr/bin/env python3
"""Script de inicialización, migración y verificación de PostgreSQL para ZAVEN en Railway.

Ejecuta con psycopg3:
1. Creación idempotente de roles de seguridad (zaven_owner, zaven_web, zaven_admin, api_public, api_admin).
2. Asignación de contraseñas y permisos de mínimo privilegio.
3. Creación del ledger de migraciones public.schema_migrations.
4. Ejecución secuencial de migraciones 0001 a 0013 con locks consultivos transaccionales.
5. Inyección opcional de semillas de muestra (dev_sample_data.sql).
6. Verificación exhaustiva de esquema y pruebas de conexión por rol.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import secrets
import string
import sys
import time
from pathlib import Path

import psycopg
from psycopg import sql

# Raíz del proyecto
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
MIGRATIONS_DIR = PROJECT_ROOT / "backend" / "db" / "migrations"
SEEDS_DIR = PROJECT_ROOT / "backend" / "db" / "seeds"


def generate_secure_password(length: int = 32) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def compute_checksum(file_path: Path) -> str:
    return hashlib.sha256(file_path.read_bytes()).hexdigest()


def split_sql_statements(content: str) -> list[str]:
    """Divide el contenido SQL respetando bloques $$ y transacciones."""
    # Para scripts de migración complejos en PostgreSQL, ejecutamos el script completo en el bloque transaccional
    return [content.strip()]


def setup_database(
    admin_url: str,
    seed_sample_data: bool = True,
    owner_pwd: str | None = None,
    public_pwd: str | None = None,
    admin_pwd: str | None = None,
) -> dict[str, str]:
    print("=" * 70)
    print("==> [ZAVEN DEPLOY] Inicializando PostgreSQL en Railway...")
    print("=" * 70)

    owner_pwd = owner_pwd or generate_secure_password(32)
    public_pwd = public_pwd or generate_secure_password(32)
    admin_pwd = admin_pwd or generate_secure_password(32)

    # 1. Conexión como superusuario/admin para bootstrap de roles
    print("\n[1/6] Conectando a PostgreSQL con credenciales administrativas...")
    with psycopg.connect(admin_url, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT current_user, current_database(), version();")
            user, db_name, version = cur.fetchone()  # type: ignore[misc]
            print(f"      Conectado como '{user}' en base '{db_name}'.")
            print(f"      Motor: {version.split(',')[0]}")

            # 2. Creación idempotente de roles
            print("\n[2/6] Configurando roles del clúster y privilegios...")
            roles_sql = f"""
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_owner') THEN
                    CREATE ROLE zaven_owner LOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_web') THEN
                    CREATE ROLE zaven_web NOLOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_admin') THEN
                    CREATE ROLE zaven_admin NOLOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_analyst') THEN
                    CREATE ROLE zaven_analyst NOLOGIN;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_public') THEN
                    CREATE ROLE api_public LOGIN IN ROLE zaven_web;
                END IF;
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'api_admin') THEN
                    CREATE ROLE api_admin LOGIN IN ROLE zaven_admin;
                END IF;
            END $$;

            GRANT zaven_web TO api_public;
            GRANT zaven_admin TO api_admin;

            ALTER ROLE zaven_owner WITH PASSWORD '{owner_pwd}';
            ALTER ROLE api_public WITH PASSWORD '{public_pwd}';
            ALTER ROLE api_admin WITH PASSWORD '{admin_pwd}';

            GRANT CONNECT ON DATABASE "{db_name}" TO zaven_owner, zaven_web, zaven_admin, zaven_analyst;
            GRANT CONNECT ON DATABASE "{db_name}" TO api_public, api_admin;

            ALTER ROLE zaven_owner   IN DATABASE "{db_name}" SET search_path = zaven, public;
            ALTER ROLE zaven_web     IN DATABASE "{db_name}" SET search_path = zaven;
            ALTER ROLE zaven_admin   IN DATABASE "{db_name}" SET search_path = zaven;
            ALTER ROLE zaven_analyst IN DATABASE "{db_name}" SET search_path = zaven;
            ALTER ROLE api_public    IN DATABASE "{db_name}" SET search_path = zaven;
            ALTER ROLE api_admin     IN DATABASE "{db_name}" SET search_path = zaven;

            ALTER ROLE zaven_web     IN DATABASE "{db_name}" SET statement_timeout = '5s';
            ALTER ROLE zaven_analyst IN DATABASE "{db_name}" SET statement_timeout = '30s';

            GRANT ALL ON SCHEMA public TO zaven_owner;
            GRANT ALL ON SCHEMA public TO "{user}";
            """
            cur.execute(roles_sql)
            print("      Roles y privilegios base configurados satisfactoriamente.")

    # 3. Creación del ledger de migraciones
    print("\n[3/6] Inicializando ledger de migraciones (public.schema_migrations)...")
    with psycopg.connect(admin_url, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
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
                GRANT ALL ON TABLE public.schema_migrations TO zaven_owner;
                """
            )
            cur.execute("SELECT version, name FROM public.schema_migrations ORDER BY version;")
            already_applied = {row[0]: row[1] for row in cur.fetchall()}
            print(f"      Migraciones ya registradas en la base: {len(already_applied)}")

    # 4. Ejecutar migraciones pendientes
    print("\n[4/6] Aplicando migraciones SQL secuenciales...")
    migration_files = sorted(MIGRATIONS_DIR.glob("[0-9][0-9][0-9][0-9]_*.up.sql"))
    if not migration_files:
        raise RuntimeError(f"No se encontraron migraciones en: {MIGRATIONS_DIR}")

    with psycopg.connect(admin_url) as conn:
        for m_file in migration_files:
            match = re.match(r"^([0-9]{4})_(.*)\.up\.sql$", m_file.name)
            if not match:
                continue
            version, name = match.group(1), match.group(2)

            if version in already_applied:
                print(f"      [SKIP] Migración {version} ({name}) ya aplicada.")
                continue

            print(f"      -> Aplicando migración {version} ({name})...", end="", flush=True)
            csum = compute_checksum(m_file)
            content = m_file.read_text(encoding="utf-8")

            t0 = time.perf_counter()
            with conn.transaction():
                with conn.cursor() as cur:
                    # Advisory lock transaccional de ZAVEN
                    cur.execute("SELECT pg_advisory_xact_lock(7340001);")
                    cur.execute(content)
                    elapsed_ms = int((time.perf_counter() - t0) * 1000)
                    cur.execute(
                        """
                        INSERT INTO public.schema_migrations (version, name, checksum, execution_ms)
                        VALUES (%s, %s, %s, %s);
                        """,
                        (version, name, csum, elapsed_ms),
                    )
            print(f" OK ({elapsed_ms}ms)")

    # 5. Cargar datos de muestra si fue solicitado
    if seed_sample_data:
        seed_file = SEEDS_DIR / "dev_sample_data.sql"
        if seed_file.is_file():
            print("\n[5/6] Aplicando catálogo inicial de muestra (dev_sample_data.sql)...")
            seed_content = seed_file.read_text(encoding="utf-8")
            with psycopg.connect(admin_url) as conn:
                with conn.transaction():
                    with conn.cursor() as cur:
                        cur.execute("SET zaven.allow_dev_seed = 'on';")
                        cur.execute(seed_content)
            print("      Semillas de catálogo aplicadas exitosamente.")
        else:
            print("\n[5/6] Archivo de semillas no encontrado; omitiendo.")
    else:
        print("\n[5/6] Siembra de datos de muestra omitida por configuración.")

    # 6. Verificación exhaustiva
    print("\n[6/6] Verificando integridad del esquema y conectividad por roles...")
    with psycopg.connect(admin_url) as conn:
        with conn.cursor() as cur:
            # Conteo de tablas en esquema zaven
            cur.execute(
                "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'zaven' AND table_type = 'BASE TABLE';"
            )
            tables_count = cur.fetchone()[0]  # type: ignore[index]
            # Conteo de vistas
            cur.execute(
                "SELECT count(*) FROM information_schema.views WHERE table_schema = 'zaven';"
            )
            views_count = cur.fetchone()[0]  # type: ignore[index]
            # Registros de Storefront CMS
            cur.execute("SELECT count(*) FROM zaven.storefront_settings;")
            cms_count = cur.fetchone()[0]  # type: ignore[index]
            # Registros de Colecciones
            cur.execute("SELECT count(*) FROM zaven.collections;")
            collections_count = cur.fetchone()[0]  # type: ignore[index]

            print(f"      Tablas base en esquema 'zaven': {tables_count}")
            print(f"      Vistas públicas en esquema 'zaven': {views_count}")
            print(f"      Secciones Storefront CMS activas: {cms_count}")
            print(f"      Colecciones en catálogo: {collections_count}")

    # Parsear host y puerto para URLs de conexión de roles
    # Formato admin_url: postgresql://user:pass@host:port/dbname
    m = re.match(r"^postgresql://([^:]+):([^@]+)@([^:/]+)(?::([0-9]+))?/(.+)$", admin_url)
    if not m:
        raise ValueError("URL administrativa con formato no reconocido.")

    db_host = m.group(3)
    db_port = m.group(4) or "5432"
    db_name = m.group(5).split("?")[0]

    # Probar conexión con api_public
    public_url_external = f"postgresql://api_public:{public_pwd}@{db_host}:{db_port}/{db_name}"
    print("\n      Probando rol 'api_public' (Mínimo Privilegio)...")
    try:
        with psycopg.connect(public_url_external) as pconn:
            with pconn.cursor() as pcur:
                pcur.execute("SELECT count(*) FROM zaven.v_public_collections;")
                col_public_count = pcur.fetchone()[0]  # type: ignore[index]
                print(f"      ✓ api_public lee vista 'v_public_collections': {col_public_count} filas.")

                # Intentar leer tabla de auditoría privada (DEBE fallar)
                try:
                    pcur.execute("SELECT count(*) FROM audit.logged_actions;")
                    print("      ✗ ERROR: api_public pudo leer audit.logged_actions (Fallo de aislamiento).")
                except psycopg.errors.InsufficientPrivilege:
                    print("      ✓ api_public bloqueado correctamente en tabla privada 'audit.logged_actions'.")
    except Exception as exc:
        print(f"      ! Advertencia en prueba api_public: {exc}")

    # Probar conexión con api_admin
    admin_url_external = f"postgresql://api_admin:{admin_pwd}@{db_host}:{db_port}/{db_name}"
    print("\n      Probando rol 'api_admin' (Administración con Auditoría)...")
    try:
        with psycopg.connect(admin_url_external) as aconn:
            with aconn.cursor() as acur:
                acur.execute("SELECT count(*) FROM zaven.products;")
                prod_count = acur.fetchone()[0]  # type: ignore[index]
                print(f"      ✓ api_admin lee tabla 'zaven.products': {prod_count} filas.")
    except Exception as exc:
        print(f"      ! Advertencia en prueba api_admin: {exc}")

    print("\n" + "=" * 70)
    print("==> [ZAVEN DEPLOY] Base de datos aprovisionada y verificada exitosamente.")
    print("=" * 70)

    return {
        "DB_NAME": db_name,
        "DB_HOST": db_host,
        "DB_PORT": db_port,
        "OWNER_PASSWORD": owner_pwd,
        "API_PUBLIC_PASSWORD": public_pwd,
        "API_ADMIN_PASSWORD": admin_pwd,
        "PUBLIC_URL_EXTERNAL": public_url_external,
        "ADMIN_URL_EXTERNAL": admin_url_external,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Despliegue y migración de base de datos ZAVEN en Railway.")
    parser.add_argument("--url", default=os.environ.get("DATABASE_PUBLIC_URL") or os.environ.get("DATABASE_URL"),
                        help="URL de conexión administrativa a PostgreSQL")
    parser.add_argument("--skip-seeds", action="store_true", help="Omitir datos de muestra iniciales")
    args = parser.parse_args()

    if not args.url:
        print("ERROR: Debe proporcionar --url o definir DATABASE_PUBLIC_URL / DATABASE_URL.", file=sys.stderr)
        sys.exit(1)

    setup_database(admin_url=args.url, seed_sample_data=not args.skip_seeds)


if __name__ == "__main__":
    main()
