#!/usr/bin/env python3
"""Genera, a partir de db/audit/expected_schema.json (el esquema REAL):
  diagrams/physical.mmd   diagrama físico (todas las columnas, tipos PostgreSQL, PK/FK/UK)
  diagrams/logical.mmd    diagrama lógico (atributos de negocio, tipos lógicos, cardinalidades con verbo)
  docs/diccionario-datos.md  diccionario de datos (tablas, columnas, restricciones, índices, vistas, funciones)
El diagrama conceptual (diagrams/conceptual.mmd) es manual: modela el negocio, no el esquema.
Uso: scripts/gen_docs_from_schema.py [--check]   (--check falla si lo versionado no coincide)
"""
import json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
schema = json.load(open(os.path.join(ROOT, "db/audit/expected_schema.json"), encoding="utf-8"))
TECH_COLS = {"created_at", "updated_at"}

# Verbo de negocio por FK (diagrama lógico). Clave: nombre de la restricción.
VERBS = {
    "fk_products_collection_id": "agrupa", "fk_product_variants_product_id": "se ofrece en",
    "fk_product_variants_color_id": "en color", "fk_product_variants_size_id": "en talla",
    "fk_product_media_product_id": "se ilustra con", "fk_product_media_media_asset_id": "usa imagen",
    "fk_product_media_color_id": "específica de color", "fk_products_size_chart_id": "se mide con",
    "fk_size_chart_measurements_size_chart_id": "define medidas", "fk_size_chart_measurements_size_id": "para talla",
    "fk_products_fit_type_id": "tiene corte", "fk_products_print_technique_id": "se imprime con",
    "fk_collections_cover_media_id": "portada", "fk_collections_cover_mobile_media_id": "portada móvil",
    "fk_inventory_levels_variant_id": "tiene existencias", "fk_inventory_movements_variant_id": "registra movimientos",
    "fk_subscriptions_lead_id": "autoriza", "fk_subscriptions_collection_id": "avisa de",
}

def parse_cols(s):
    return [c.strip() for c in s.split(",")]

def table_meta(name, t):
    cols = {c["name"]: c for c in t["columns"]}
    pk, uq, fks = [], [], []
    for k in t["constraints"]:
        d = k["definition"]
        if k["type"] == "p":
            pk = parse_cols(re.search(r"\((.*)\)", d).group(1))
        elif k["type"] == "u":
            uq.append(parse_cols(re.search(r"\((.*)\)", d).group(1)))
        elif k["type"] == "f":
            m = re.match(r"FOREIGN KEY \((.*?)\) REFERENCES (\S+?)\((.*?)\)(.*)", d)
            fks.append({"name": k["name"], "cols": parse_cols(m.group(1)), "ref": m.group(2), "refcols": parse_cols(m.group(3)), "rest": m.group(4)})
    return cols, pk, uq, fks

PHYS_TYPE = {"timestamp with time zone": "timestamptz", "character varying": "varchar", "double precision": "float8"}
def phys(t):
    t = PHYS_TYPE.get(t, t)
    t = t.replace("[]", "_array").replace(",", "_").replace(" ", "_")
    return t

LOGICAL = [(r"^bigint|^integer|^smallint", "entero"), (r"^numeric", "decimal"), (r"^text$", "texto"), (r"^boolean", "booleano"),
           (r"^timestamp", "fecha_hora"), (r"^uuid", "uuid"), (r"^bytea", "binario"), (r"^jsonb?", "json"), (r"^text\[\]", "lista_texto")]
def logical(t):
    if t == "text[]": return "lista_texto"
    for pat, name in LOGICAL:
        if re.match(pat, t): return name
    return phys(t)

def entity(name):  # zaven.products -> products
    return name.split(".")[1]

def rel_line(child, fk, cols, pk, uq, verbose):
    parent = entity(fk["ref"]); child_n = entity(child)
    nullable = any(not cols[c]["not_null"] for c in fk["cols"])
    one_to_one = set(fk["cols"]) == set(pk) or any(set(fk["cols"]) == set(u) for u in uq)
    left = "|o" if nullable else "||"
    if one_to_one:
        arrow = f"{left}--o|" if not set(fk['cols']) == set(pk) else f"||--o|"
    else:
        arrow = f"{left}--o{{"
    label = VERBS.get(fk["name"], fk["name"]) if verbose else ",".join(fk["cols"])
    return f'    {parent} {arrow} {child_n} : "{label}"'

def build(kind):
    out = ["erDiagram"]
    rels, ents = [], []
    for name in sorted(schema["tables"]):
        t = schema["tables"][name]
        cols, pk, uq, fks = table_meta(name, t)
        fkcols = {c for f in fks for c in f["cols"]}
        uqcols = {c for u in uq if len(u) == 1 for c in u}
        lines = [f"    {entity(name)} {{"]
        for cname, c in cols.items():
            if kind == "logical" and cname in TECH_COLS: continue
            keys = [k for k, cond in (("PK", cname in pk), ("FK", cname in fkcols), ("UK", cname in uqcols)) if cond]
            ty = phys(c["type"]) if kind == "physical" else logical(c["type"])
            note = []
            if kind == "physical":
                if c["not_null"] and "PK" not in keys: note.append("NN")
                if c["identity"]: note.append("identity")
            else:
                if not c["not_null"] and "PK" not in keys: note.append("opcional")
            tail = (" " + ",".join(keys) if keys else "") + (f' "{" ".join(note)}"' if note else "")
            lines.append(f"        {ty} {cname}{tail}")
        lines.append("    }")
        ents.append("\n".join(lines))
        for fk in fks:
            rels.append(rel_line(name, fk, cols, pk, uq, kind == "logical"))
    out += rels + ents
    return "\n".join(out) + "\n"

def md_escape(s):
    return (s or "").replace("|", "\\|").replace("\n", " ")

def dictionary():
    L = ["# Diccionario de datos", "",
         "> **Generado automáticamente** por `scripts/gen_docs_from_schema.py` desde el esquema real "
         "(`db/audit/expected_schema.json`). No editar a mano: los comentarios provienen de `COMMENT ON` en las migraciones.", ""]
    L += [f"Esquema: **{len(schema['tables'])} tablas**, **{len(schema['views'])} vistas**, **{len(schema['functions'])} funciones**.", ""]
    L += ["## Tablas", ""]
    for name in sorted(schema["tables"]):
        t = schema["tables"][name]
        cols, pk, uq, fks = table_meta(name, t)
        L += [f"### `{name}`", "", md_escape(t["comment"]), "",
              "| Columna | Tipo | Nulo | Predeterminado | Descripción |", "|---|---|---|---|---|"]
        for cname, c in cols.items():
            tag = " **PK**" if cname in pk else ""
            L.append(f"| `{cname}`{tag} | `{c['type']}` | {'no' if c['not_null'] else 'sí'} | "
                     f"{('`' + md_escape(c['default']) + '`') if c['default'] else ('identity' if c['identity'] else '')} | {md_escape(c['comment'])} |")
        L += ["", "**Restricciones**", "", "| Nombre | Tipo | Definición |", "|---|---|---|"]
        tn = {"p": "PK", "f": "FK", "u": "UNIQUE", "c": "CHECK", "t": "TRIGGER"}
        for k in t["constraints"]:
            L.append(f"| `{k['name']}` | {tn.get(k['type'], k['type'])} | `{md_escape(k['definition'])}` |")
        non_constraint_idx = [i for i in t["indexes"] if not i["name"].startswith(("pk_", "uq_"))]
        if non_constraint_idx:
            L += ["", "**Índices adicionales**", "", "| Nombre | Definición |", "|---|---|"]
            for i in non_constraint_idx:
                L.append(f"| `{i['name']}` | `{md_escape(i['definition'])}` |")
        if t["triggers"]:
            L += ["", "**Triggers**: " + ", ".join(f"`{g['name']}`" for g in t["triggers"])]
        privs = {}
        for p in t["privileges"]:
            privs.setdefault(p["grantee"], []).append(p["privilege"])
        if privs:
            L += ["", "**Privilegios**: " + "; ".join(f"`{g}`: {', '.join(sorted(v))}" for g, v in sorted(privs.items()))]
        L.append("")
    L += ["## Vistas", "", "| Vista | Descripción | Lectores |", "|---|---|---|"]
    for name in sorted(schema["views"]):
        v = schema["views"][name]
        readers = ", ".join(sorted({p["grantee"] for p in v["privileges"]})) or "(interna)"
        L.append(f"| `{name}` | {md_escape(v['comment'])} | {readers} |")
    L += ["", "## Funciones", "", "| Función | SECURITY DEFINER | Ejecutable por | Descripción |", "|---|---|---|---|"]
    for name in sorted(schema["functions"]):
        f = schema["functions"][name]
        L.append(f"| `{name}` | {'sí' if f['security_definer'] else 'no'} | {', '.join(f['execute_grantees'])} | {md_escape(f['comment'])} |")
    return "\n".join(L) + "\n"

targets = {
    "diagrams/physical.mmd": build("physical"),
    "diagrams/logical.mmd": build("logical"),
    "docs/diccionario-datos.md": dictionary(),
}
rc = 0
for rel, content in targets.items():
    path = os.path.join(ROOT, rel)
    if "--check" in sys.argv:
        if not os.path.exists(path) or open(path, encoding="utf-8").read() != content:
            print(f"DESACTUALIZADO: {rel}"); rc = 1
        else:
            print(f"ok {rel}")
    else:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "w", encoding="utf-8").write(content)
        print(f"generado {rel} ({content.count(chr(10))} líneas)")
sys.exit(rc)
