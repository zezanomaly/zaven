#!/usr/bin/env python3
"""Sincroniza datos de desarrollo local hacia una base de datos PostgreSQL de destino (Railway).

Seguridad (Constitución ZAVEN §IV):
- Cero credenciales hardcodeadas: las cadenas de conexión se inyectan únicamente por
  variables de entorno (`ZAVEN_LOCAL_DATABASE_URL`, `RAILWAY_DATABASE_URL` / `DATABASE_PUBLIC_URL`)
  o argumentos CLI explícitos.
- Toda salida de logs censura contraseñas (`postgresql://<user>:***@<host>:<port>/<db>`).
- Requiere confirmación explícita (`--confirm-production`) porque reemplaza el catálogo remoto.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import psycopg
from psycopg import sql
from psycopg.rows import dict_row

PROD_MEDIA_BASE = os.environ.get("ZAVEN_PROD_MEDIA_BASE", "https://api.zez-anomaly.com")

TABLES_TO_SYNC: list[tuple[str, str, str | None]] = [
    ("zaven", "colors", "id"),
    ("zaven", "categories", "id"),
    ("zaven", "fabric_compositions", "id"),
    ("zaven", "fit_types", "id"),
    ("zaven", "print_techniques", "id"),
    ("zaven", "sizes", "id"),
    ("zaven", "size_charts", "id"),
    ("zaven", "size_chart_measurements", None),
    ("zaven", "media_assets", "id"),
    ("zaven", "collections", "id"),
    ("zaven", "products", "id"),
    ("zaven", "product_variants", "id"),
    ("zaven", "product_media", "id"),
    ("zaven", "inventory_levels", None),
    ("zaven", "inventory_movements", "id"),
]

CLEAN_ORDER: list[tuple[str, str]] = [
    ("zaven", "inventory_movements"),
    ("zaven", "inventory_levels"),
    ("zaven", "product_media"),
    ("zaven", "product_variants"),
    ("zaven", "products"),
    ("zaven", "collections"),
    ("zaven", "media_assets"),
    ("zaven", "size_chart_measurements"),
    ("zaven", "size_charts"),
    ("zaven", "sizes"),
    ("zaven", "print_techniques"),
    ("zaven", "fit_types"),
    ("zaven", "fabric_compositions"),
    ("zaven", "categories"),
    ("zaven", "colors"),
]


def mask_dsn(dsn: str) -> str:
    """Enmascara la contraseña de una URI PostgreSQL para trazas seguras."""
    parsed = urlsplit(dsn)
    if not parsed.hostname:
        return "<invalid-dsn>"
    user = parsed.username or ""
    auth = f"{user}:***@" if parsed.password is not None else (f"{user}@" if user else "")
    port = f":{parsed.port}" if parsed.port else ""
    netloc = f"{auth}{parsed.hostname}{port}"
    return urlunsplit((parsed.scheme, netloc, parsed.path, parsed.query, parsed.fragment))


def resolve_dsns(
    local_url: str | None = None,
    railway_url: str | None = None,
) -> tuple[str, str]:
    """Resuelve los DSN origen y destino exclusivamente desde argumentos o entorno."""
    resolved_local = (local_url or os.environ.get("ZAVEN_LOCAL_DATABASE_URL") or "").strip()
    resolved_railway = (
        railway_url
        or os.environ.get("RAILWAY_DATABASE_URL")
        or os.environ.get("DATABASE_PUBLIC_URL")
        or ""
    ).strip()

    missing: list[str] = []
    if not resolved_local:
        missing.append("ZAVEN_LOCAL_DATABASE_URL (o --local-url)")
    if not resolved_railway:
        missing.append("RAILWAY_DATABASE_URL / DATABASE_PUBLIC_URL (o --railway-url)")
    if missing:
        raise ValueError(
            "Faltan credenciales requeridas por entorno o CLI: " + ", ".join(missing)
        )
    return resolved_local, resolved_railway


def replace_localhost(obj: Any, prod_media_base: str = PROD_MEDIA_BASE) -> Any:
    if isinstance(obj, str):
        return obj.replace("http://localhost:8000", prod_media_base)
    if isinstance(obj, dict):
        return {k: replace_localhost(v, prod_media_base) for k, v in obj.items()}
    if isinstance(obj, list):
        return [replace_localhost(item, prod_media_base) for item in obj]
    return obj


def sync_databases(local_dsn: str, railway_dsn: str, prod_media_base: str = PROD_MEDIA_BASE) -> None:
    print(f"Origen local:    {mask_dsn(local_dsn)}")
    print(f"Destino Railway: {mask_dsn(railway_dsn)}")
    print("Conectando a bases de datos...")

    with psycopg.connect(local_dsn, row_factory=dict_row) as local_conn:
        with psycopg.connect(railway_dsn) as railway_conn:
            with local_conn.cursor() as local_cur, railway_conn.cursor() as railway_cur:
                print("Iniciando transacción en destino...")
                with railway_conn.transaction():
                    railway_cur.execute("SET LOCAL session_replication_role = 'replica';")

                    print("Limpiando tablas de catálogo en destino para recarga limpia...")
                    for schema, table in CLEAN_ORDER:
                        railway_cur.execute(
                            sql.SQL("DELETE FROM {}.{}").format(
                                sql.Identifier(schema), sql.Identifier(table)
                            )
                        )

                    for schema, table, seq_col in TABLES_TO_SYNC:
                        table_ref = sql.SQL("{}.{}").format(
                            sql.Identifier(schema), sql.Identifier(table)
                        )
                        local_cur.execute(sql.SQL("SELECT * FROM {}").format(table_ref))
                        rows = local_cur.fetchall()
                        if not rows:
                            print(f"  {schema}.{table}: 0 filas para insertar.")
                            continue

                        cols = list(rows[0].keys())
                        railway_cur.execute(
                            """
                            SELECT column_name
                            FROM information_schema.columns
                            WHERE table_schema = %s AND table_name = %s
                              AND is_identity = 'YES' AND identity_generation = 'ALWAYS';
                            """,
                            (schema, table),
                        )
                        has_identity = bool(railway_cur.fetchall())

                        col_identifiers = sql.SQL(", ").join(sql.Identifier(c) for c in cols)
                        placeholders = sql.SQL(", ").join(sql.Placeholder() for _ in cols)
                        override_sql = (
                            sql.SQL("OVERRIDING SYSTEM VALUE ") if has_identity else sql.SQL("")
                        )
                        insert_query = sql.SQL("INSERT INTO {} ({}) {}VALUES ({})").format(
                            table_ref, col_identifiers, override_sql, placeholders
                        )

                        records = [[r[c] for c in cols] for r in rows]
                        railway_cur.executemany(insert_query, records)
                        print(f"  OK {schema}.{table}: {len(records)} filas insertadas.")

                        if seq_col:
                            railway_cur.execute(
                                "SELECT pg_get_serial_sequence(%s, %s);",
                                (f"{schema}.{table}", seq_col),
                            )
                            seq_row = railway_cur.fetchone()
                            seq_name = seq_row[0] if seq_row else None
                            if seq_name:
                                railway_cur.execute(
                                    sql.SQL(
                                        "SELECT setval(%s, COALESCE((SELECT MAX({}) FROM {}), 1), true);"
                                    ).format(sql.Identifier(seq_col), table_ref),
                                    (seq_name,),
                                )
                                print(f"    Secuencia {seq_name} actualizada.")

                    print("\nSincronizando zaven.storefront_settings...")
                    local_cur.execute("SELECT * FROM zaven.storefront_settings;")
                    sf_rows = local_cur.fetchall()
                    railway_cur.execute("DELETE FROM zaven.storefront_settings;")
                    for r in sf_rows:
                        draft = replace_localhost(r["draft_payload"], prod_media_base)
                        published = replace_localhost(r["published_payload"], prod_media_base)
                        railway_cur.execute(
                            """
                            INSERT INTO zaven.storefront_settings (
                                section_key, draft_payload, published_payload, has_pending_draft,
                                revision_id, published_at, published_by, updated_at, updated_by
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s);
                            """,
                            (
                                r["section_key"],
                                json.dumps(draft) if isinstance(draft, dict) else draft,
                                json.dumps(published) if isinstance(published, dict) else published,
                                r["has_pending_draft"],
                                r["revision_id"],
                                r["published_at"],
                                r["published_by"],
                                r["updated_at"],
                                r["updated_by"],
                            ),
                        )
                        print(f"  OK storefront_settings: sección '{r['section_key']}' sincronizada.")

                print("\nSincronización completada con éxito.")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Sincroniza catálogo local hacia PostgreSQL de destino usando credenciales por entorno."
    )
    parser.add_argument(
        "--local-url",
        default=None,
        help="DSN PostgreSQL origen (por defecto ZAVEN_LOCAL_DATABASE_URL).",
    )
    parser.add_argument(
        "--railway-url",
        default=None,
        help="DSN PostgreSQL destino (por defecto RAILWAY_DATABASE_URL o DATABASE_PUBLIC_URL).",
    )
    parser.add_argument(
        "--prod-media-base",
        default=PROD_MEDIA_BASE,
        help="URL base de media en producción para reemplazar http://localhost:8000.",
    )
    parser.add_argument(
        "--confirm-production",
        action="store_true",
        help="Confirmación obligatoria para sobrescribir datos del destino remoto.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    if not args.confirm_production:
        print(
            "ERROR: Esta operación borra y reemplaza tablas de catálogo en destino. "
            "Pase --confirm-production explícitamente para continuar.",
            file=sys.stderr,
        )
        return 2

    try:
        local_dsn, railway_dsn = resolve_dsns(args.local_url, args.railway_url)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    sync_databases(local_dsn, railway_dsn, prod_media_base=args.prod_media_base)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
