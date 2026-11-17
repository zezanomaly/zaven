#!/usr/bin/env python3
"""Evidencia para la política de índices (docs/07): mide consultas representativas
CON y SIN cada índice candidato sobre el volumen sintético de db/seeds/bench_data.sql.

Cada medición usa EXPLAIN (ANALYZE) 7 veces y reporta el MÍNIMO (reduce ruido de caché).
Los DROP INDEX se hacen dentro de una transacción que se revierte: no alteran la base.
Uso: scripts/bench_indexes.py [--dsn "host=/tmp port=5433 user=zaven_owner dbname=zaven_dev"]
"""
import argparse, os, re, subprocess

ap = argparse.ArgumentParser()
ap.add_argument("--dsn", default="host=/tmp port=5433 user=zaven_owner dbname=zaven_dev")
ap.add_argument("--runs", type=int, default=7)
args = ap.parse_args()


def psql(script: str) -> str:
    r = subprocess.run(["psql", args.dsn, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"],
                       input=script, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr)
    return r.stdout


def measure(query: str, drop: str | None = None):
    """Devuelve (ms mínimo, nodo de acceso principal)."""
    best, node = None, ""
    for _ in range(args.runs):
        pre = f"DROP INDEX {drop};" if drop else ""
        out = psql(f"BEGIN; {pre} EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) {query}; ROLLBACK;")
        ms = float(re.search(r"Execution Time: ([0-9.]+) ms", out).group(1))
        if best is None or ms < best:
            best = ms
            m = re.findall(r"(Seq Scan|Index Scan|Index Only Scan|Bitmap Heap Scan|Bitmap Index Scan) (?:using \S+ )?on (\S+)(?: (\S+))?", out)
            idx = re.findall(r"using (\S+)", out)
            node = ", ".join(sorted({f"{a} {b}" + (f" [{idx[0]}]" if idx and a.startswith('Index') else '') for a, b, *_ in m}))
    return best, node


exps = [
    ("Q10 lista de envío de una colección (≈1/6 de 100k suscripciones)",
     "SELECT l.email FROM zaven.subscriptions s JOIN zaven.collections c ON c.id=s.collection_id JOIN zaven.leads l ON l.id=s.lead_id WHERE c.slug='bench-c3' AND s.status='active' AND s.purpose='launch_notification'",
     "zaven.ix_subscriptions_collection_id_active"),
    ("Q30 historial de una fila (200k filas de auditoría)",
     "SELECT id, changed_at, actor FROM audit.change_log WHERE table_name='leads' AND record_id='5000' ORDER BY changed_at DESC",
     "audit.ix_change_log_table_name_record_id_changed_at"),
    ("Q15 historial de una variante (50k movimientos)",
     "SELECT created_at, quantity_delta FROM zaven.inventory_movements WHERE variant_id = (SELECT min(id) FROM zaven.product_variants) ORDER BY created_at",
     "zaven.ix_inventory_movements_variant_id_created_at"),
    ("Confirmación por token (búsqueda por hash entre 100k filas)",
     "SELECT id FROM zaven.subscriptions WHERE confirmation_token_hash = sha256('t5'::bytea) AND status='pending'",
     "zaven.ux_subscriptions_confirmation_token_hash"),
    ("Búsqueda de lead por correo (restricción UNIQUE)",
     "SELECT id FROM zaven.leads WHERE email='bench.5000@example.com'",
     "zaven.uq_leads_email"),
]

print(f"{'experimento':<100} {'con índice':>11} {'sin índice':>11}  plan con índice  |  plan sin índice")
for title, q, idx in exps:
    with_ms, with_node = measure(q)
    # los índices que respaldan UNIQUE no se pueden DROP INDEX: se omiten en la medición "sin"
    if idx.split(".")[1].startswith("uq_"):
        print(f"{title:<100} {with_ms:>9.2f}ms {'(restricción)':>11}  {with_node}")
        continue
    wo_ms, wo_node = measure(q, drop=idx)
    print(f"{title:<100} {with_ms:>9.2f}ms {wo_ms:>9.2f}ms  {with_node}  |  {wo_node}")

# Candidatos NO creados: se miden creándolos dentro de una transacción revertida
print("\nCandidatos descartados (se crean en una transacción revertida):")
cands = [
    ("ix_leads_created_at para 'leads de los últimos 30 días'",
     "SELECT count(*) FROM zaven.leads WHERE created_at >= now() - interval '30 days'",
     "CREATE INDEX ix_leads_created_at ON zaven.leads (created_at)"),
    ("ix_subscriptions_created_at para altas de los últimos 30 días",
     "SELECT count(*) FROM zaven.subscriptions WHERE created_at >= now() - interval '30 days'",
     "CREATE INDEX ix_subscriptions_created_at ON zaven.subscriptions (created_at)"),
    ("ix_audit_transaction_id para 'cambios de una transacción'",
     "SELECT id FROM audit.change_log WHERE transaction_id = (SELECT transaction_id FROM audit.change_log WHERE id = 100)",
     "CREATE INDEX ix_cl_tx ON audit.change_log (transaction_id)"),
]
for title, q, ddl in cands:
    base, bnode = measure(q)
    best = None
    for _ in range(args.runs):
        out = psql(f"BEGIN; {ddl}; ANALYZE; EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) {q}; ROLLBACK;")
        ms = float(re.search(r"Execution Time: ([0-9.]+) ms", out).group(1))
        best = ms if best is None or ms < best else best
    print(f"  {title:<70} sin: {base:8.2f}ms  con: {best:8.2f}ms  ({bnode})")

# Q32: el rango temporal solo es representativo si las filas están en orden cronológico (como en una
# bitácora real). Se usa una COPIA TEMPORAL ordenada por changed_at y se compara sin índice, B-tree y BRIN.
print("\nQ32 actividad reciente de la bitácora (copia temporal ordenada por tiempo):")
setup = ("CREATE TEMP TABLE cl AS SELECT id, changed_at, actor, table_name, action FROM audit.change_log ORDER BY changed_at;"
         "CREATE INDEX cl_btree ON cl (changed_at); CREATE INDEX cl_brin ON cl USING brin (changed_at); ANALYZE cl;")
for days in (1, 7, 30):
    q = f"SELECT actor, table_name, action, count(*) FROM cl WHERE changed_at >= now() - interval '{days} days' GROUP BY 1,2,3"
    res = {}
    for name, pre in (("sin índice", "DROP INDEX cl_btree; DROP INDEX cl_brin;"), ("B-tree", "DROP INDEX cl_brin;"), ("BRIN", "DROP INDEX cl_btree;")):
        best = min(float(re.search(r"Execution Time: ([0-9.]+) ms", psql(f"{setup} {pre} EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) {q};")).group(1))
                   for _ in range(args.runs))
        res[name] = best
    print(f"  últimos {days:>2} días: " + "  ".join(f"{k}: {v:7.2f}ms" for k, v in res.items()))
