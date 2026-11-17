"""
Script para sincronizar los datos de desarrollo local a la base de datos de Railway (Producción).
Preserva la integridad referencial, ajusta URLs de localhost a producción y actualiza las secuencias.
"""
import json
import psycopg2
from psycopg2.extras import RealDictCursor

LOCAL_DSN = "postgresql://api_admin:zaven_dev_admin@localhost:5432/zaven"
RAILWAY_DSN = "REDACTED_RAILWAY_DSN"

PROD_MEDIA_BASE = "https://backend-production-95f26333.up.railway.app"

TABLES_TO_SYNC = [
    # (schema, table, id_column_for_seq_if_any, [cols_to_skip_or_special])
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

def replace_localhost(obj):
    if isinstance(obj, str):
        return obj.replace("http://localhost:8000", PROD_MEDIA_BASE)
    elif isinstance(obj, dict):
        return {k: replace_localhost(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [replace_localhost(item) for item in obj]
    return obj

def main():
    print("Conectando a bases de datos...")
    local_conn = psycopg2.connect(LOCAL_DSN)
    railway_conn = psycopg2.connect(RAILWAY_DSN)
    
    local_cur = local_conn.cursor(cursor_factory=RealDictCursor)
    railway_cur = railway_conn.cursor()
    
    try:
        print("Iniciando transacción en Railway...")
        railway_cur.execute("BEGIN;")
        # Desactivar triggers de mutación/auditoría para carga de réplica limpia
        railway_cur.execute("SET session_replication_role = 'replica';")
        
        # Limpiar tablas dependientes en orden inverso
        clean_order = [
            "zaven.inventory_movements",
            "zaven.inventory_levels",
            "zaven.product_media",
            "zaven.product_variants",
            "zaven.products",
            "zaven.collections",
            "zaven.media_assets",
            "zaven.size_chart_measurements",
            "zaven.size_charts",
            "zaven.sizes",
            "zaven.print_techniques",
            "zaven.fit_types",
            "zaven.fabric_compositions",
            "zaven.categories",
            "zaven.colors",
        ]
        print("Limpiando tablas de catálogo en Railway para recarga limpia...")
        for tbl in clean_order:
            railway_cur.execute(f"DELETE FROM {tbl};")
            
        # Sincronizar tabla por tabla
        for schema, table, seq_col in TABLES_TO_SYNC:
            full_table = f"{schema}.{table}"
            local_cur.execute(f"SELECT * FROM {full_table};")
            rows = local_cur.fetchall()
            if not rows:
                print(f"  {full_table}: 0 filas para insertar.")
                continue
                
            cols = list(rows[0].keys())
            col_names = ", ".join(cols)
            placeholders = ", ".join(["%s"] * len(cols))
            # Detectar si alguna columna es GENERATED ALWAYS identity
            railway_cur.execute(f"""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_schema = '{schema}' AND table_name = '{table}' 
                  AND is_identity = 'YES' AND identity_generation = 'ALWAYS';
            """)
            has_identity = bool(railway_cur.fetchall())
            
            override_clause = "OVERRIDING SYSTEM VALUE " if has_identity else ""
            insert_query = f"INSERT INTO {full_table} ({col_names}) {override_clause}VALUES ({placeholders});"
            
            records_to_insert = []
            for r in rows:
                record = [r[col] for col in cols]
                records_to_insert.append(record)
                
            railway_cur.executemany(insert_query, records_to_insert)
            print(f"  ✓ {full_table}: {len(records_to_insert)} filas insertadas.")
            
            # Actualizar secuencia si aplica
            if seq_col:
                seq_query = f"""
                    SELECT pg_get_serial_sequence('{full_table}', '{seq_col}');
                """
                railway_cur.execute(seq_query)
                seq_name = railway_cur.fetchone()[0]
                if seq_name:
                    railway_cur.execute(f"""
                        SELECT setval('{seq_name}', COALESCE((SELECT MAX({seq_col}) FROM {full_table}), 1), true);
                    """)
                    print(f"    Secuencia {seq_name} actualizada.")

        # Sincronizar storefront_settings
        print("\nSincronizando zaven.storefront_settings con reemplazo de URLs de localhost...")
        local_cur.execute("SELECT * FROM zaven.storefront_settings;")
        sf_rows = local_cur.fetchall()
        
        railway_cur.execute("DELETE FROM zaven.storefront_settings;")
        for r in sf_rows:
            draft = replace_localhost(r["draft_payload"])
            published = replace_localhost(r["published_payload"])
            
            railway_cur.execute("""
                INSERT INTO zaven.storefront_settings (
                    section_key, draft_payload, published_payload, has_pending_draft,
                    revision_id, published_at, published_by, updated_at, updated_by
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s);
            """, (
                r["section_key"],
                json.dumps(draft) if isinstance(draft, dict) else draft,
                json.dumps(published) if isinstance(published, dict) else published,
                r["has_pending_draft"],
                r["revision_id"],
                r["published_at"],
                r["published_by"],
                r["updated_at"],
                r["updated_by"],
            ))
            print(f"  ✓ storefront_settings: sección '{r['section_key']}' sincronizada.")

        railway_cur.execute("SET session_replication_role = 'origin';")
        railway_cur.execute("COMMIT;")
        print("\n¡Sincronización completada con éxito en Railway!")

    except Exception as e:
        railway_cur.execute("ROLLBACK;")
        print(f"\nERROR durante la sincronización: {e}")
        raise
    finally:
        local_conn.close()
        railway_conn.close()

if __name__ == "__main__":
    main()
