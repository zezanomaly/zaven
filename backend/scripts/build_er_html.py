#!/usr/bin/env python3
"""Empaqueta diagrams/svg/*.svg en docs/diagramas-er.html (un solo archivo, sin dependencias externas).
Los SVG se generan antes con mermaid-cli (ver docs/04-modelado-y-normalizacion.md, "Regenerar diagramas").
"""
import base64, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
tabs = [
    ("conceptual", "Conceptual", "Entidades de negocio y relaciones. Sin atributos. Manual: describe el negocio, no el esquema."),
    ("logical", "Lógico", "Atributos de negocio, claves y cardinalidades con verbo. Generado desde el esquema real."),
    ("physical", "Físico", "Todas las columnas con tipos PostgreSQL (NN = NOT NULL), PK/FK/UK. Generado desde el esquema real."),
]
imgs = {}
for key, *_ in tabs:
    raw = open(os.path.join(ROOT, "diagrams", "svg", f"{key}.svg"), "rb").read()
    imgs[key] = base64.b64encode(raw).decode()

buttons = "".join(
    f'<button role="tab" id="tab-{k}" aria-controls="panel-{k}" aria-selected="{"true" if i == 0 else "false"}" data-k="{k}">{label}</button>'
    for i, (k, label, _) in enumerate(tabs))
panels = "".join(
    f'''<section role="tabpanel" id="panel-{k}" aria-labelledby="tab-{k}" {"" if i == 0 else "hidden"}>
  <p class="desc">{desc}</p>
  <div class="canvas" tabindex="0" aria-label="Diagrama {label}, desplazable"><img id="img-{k}" alt="Diagrama entidad-relación {label.lower()} de ZAVEN" src="data:image/svg+xml;base64,{imgs[k]}"></div>
</section>''' for i, (k, label, desc) in enumerate(tabs))

html = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ZAVEN · Diagramas ER</title>
<style>
:root{{--bg:#F3EEE5;--ink:#171715;--muted:#57534D;--line:#CEC5B8;--card:#fff;--accent:#B93816}}
@media (prefers-color-scheme:dark){{:root{{--bg:#111110;--ink:#F3EEE5;--muted:#BEB8AE;--line:#3A3935;--card:#fff;--accent:#FF7448}}}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--ink);font:300 16px/1.55 Montserrat,system-ui,-apple-system,Segoe UI,sans-serif}}
header,main{{max-width:1440px;margin:0 auto;padding:20px}}
h1{{font-weight:700;font-size:1.5rem;margin:0 0 4px;letter-spacing:-.01em}}
.sub{{color:var(--muted);margin:0}}
[role=tablist]{{display:flex;gap:8px;flex-wrap:wrap;margin:20px 0 8px}}
button{{font:700 13px/1.25 inherit;letter-spacing:.06em;text-transform:uppercase;background:transparent;color:var(--ink);border:1px solid var(--ink);border-radius:3px;padding:12px 18px;min-height:44px;cursor:pointer}}
button[aria-selected=true]{{background:var(--accent);border-color:var(--accent);color:#111110}}
button:focus-visible,.canvas:focus-visible{{outline:3px solid var(--accent);outline-offset:2px}}
.tools{{display:flex;gap:8px;align-items:center;margin:8px 0}}
.tools span{{color:var(--muted);font-size:.875rem}}
.desc{{color:var(--muted);margin:8px 0}}
.canvas{{background:var(--card);border:1px solid var(--line);border-radius:5px;overflow:auto;max-height:78vh;padding:12px}}
.canvas img{{display:block;width:100%;height:auto;max-width:none}}
</style></head><body>
<header><h1>ZAVEN · Modelo de datos</h1>
<p class="sub">Fase 1 · PostgreSQL 16 · Notación crow's foot (Mermaid erDiagram). Fuente versionada en <code>diagrams/*.mmd</code>.</p></header>
<main>
<div role="tablist" aria-label="Nivel del diagrama">{buttons}</div>
<div class="tools"><button type="button" id="out" aria-label="Reducir">−</button><button type="button" id="in" aria-label="Ampliar">+</button><button type="button" id="fit">Ajustar</button><span id="pct">100%</span></div>
{panels}
</main>
<script>
(function(){{
  var zoom=100, tabs=[].slice.call(document.querySelectorAll('[role=tab]'));
  function img(){{return document.querySelector('[role=tabpanel]:not([hidden]) img')}}
  function apply(){{img().style.width=zoom+'%';document.getElementById('pct').textContent=zoom+'%'}}
  function show(k){{tabs.forEach(function(t){{var on=t.dataset.k===k;t.setAttribute('aria-selected',on);document.getElementById('panel-'+t.dataset.k).hidden=!on}});zoom=100;apply()}}
  tabs.forEach(function(t,i){{t.addEventListener('click',function(){{show(t.dataset.k)}});
    t.addEventListener('keydown',function(e){{var n=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(n){{var x=tabs[(i+n+tabs.length)%tabs.length];x.focus();show(x.dataset.k)}}}})}});
  document.getElementById('in').onclick=function(){{zoom=Math.min(400,zoom+25);apply()}};
  document.getElementById('out').onclick=function(){{zoom=Math.max(50,zoom-25);apply()}};
  document.getElementById('fit').onclick=function(){{zoom=100;apply()}};
}})();
</script></body></html>"""
out = os.path.join(ROOT, "docs", "diagramas-er.html")
open(out, "w", encoding="utf-8").write(html)
print("generado", out, f"({len(html)//1024} KB)")
