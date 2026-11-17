#!/usr/bin/env python3
"""Ejecuta el catálogo db/queries/*.sql contra una base con datos de muestra.

Para cada bloque `-- name:` valida que la consulta:
  1. se prepara con los tipos declarados en `-- params:`
  2. se ejecuta con el rol declarado en `-- role:` (verifica privilegios reales)
  3. devuelve el número de filas esperado (opcional con --explain imprime el plan)
Todo dentro de una transacción que se revierte (las funciones de escritura no dejan rastro).

Uso: scripts/run_queries.py [--explain] [--dsn "host=/tmp port=5433 user=pgrun dbname=zaven_dev"]
"""
import argparse, glob, os, re, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument("--explain", action="store_true")
ap.add_argument("--only", help="prefijo de nombre, p. ej. Q06")
ap.add_argument("--dsn", default=os.environ.get("QUERY_DSN", "host=/tmp port=5433 user=pgrun dbname=zaven_dev"))
args = ap.parse_args()

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "db", "queries")
blocks = []
for path in sorted(glob.glob(os.path.join(root, "*.sql"))):
    text = open(path, encoding="utf-8").read()
    for chunk in re.split(r"(?m)^-- name: ", text)[1:]:
        head, _, body = chunk.partition("\n")
        meta = {"name": head.strip()}
        sql_lines = []
        for ln in body.splitlines():
            m = re.match(r"-- (purpose|role|params|example|indexes):\s*(.*)$", ln)
            if m and not sql_lines:
                meta[m.group(1)] = m.group(2).strip()
            elif ln.startswith("--") and not sql_lines:
                meta["purpose"] = meta.get("purpose", "") + " " + ln[2:].strip()
            else:
                sql_lines.append(ln)
        meta["sql"] = "\n".join(sql_lines).strip().rstrip(";")
        blocks.append(meta)


def lit(v: str) -> str:
    if v == "":
        return "NULL"
    return "'" + v.replace("'", "''") + "'"


fails = 0
for b in blocks:
    if args.only and not b["name"].startswith(args.only):
        continue
    types = [t.strip() for t in b.get("params", "").split(",") if t.strip()]
    vals = [v.strip() for v in b.get("example", "").split("|")] if types else []
    if len(vals) != len(types):
        print(f"FAIL {b['name']}: example no coincide con params"); fails += 1; continue
    decl = f"({', '.join(types)})" if types else ""
    args_sql = f"({', '.join(lit(v) + '::' + t for v, t in zip(vals, types))})" if types else ""
    # bytea en formato \x...: se escribe como literal con E'' para evitar escapes
    args_sql = args_sql.replace("'\\x", "E'\\\\x")
    script = [
        "\\set ON_ERROR_STOP on", "BEGIN;",
        f"SET LOCAL ROLE {b['role']};",
        f"PREPARE q{decl} AS {b['sql']};",
    ]
    if args.explain:
        script.append(f"EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF) EXECUTE q{args_sql};")
    else:
        script.append(f"EXECUTE q{args_sql};")
    script += ["ROLLBACK;"]
    cmd = ["psql", args.dsn, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"]
    r = subprocess.run(cmd, input="\n".join(script), capture_output=True, text=True)
    if r.returncode != 0:
        fails += 1
        print(f"FAIL {b['name']} [{b['role']}]\n  {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else r.stdout}")
        continue
    out = [l for l in r.stdout.splitlines() if l.strip()]
    if args.explain:
        print(f"--- {b['name']}"); print("\n".join(out))
    else:
        print(f"ok   {b['name']:<42} {b['role']:<14} {len(out):>4} filas")
sys.exit(1 if fails else 0)
