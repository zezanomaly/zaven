#!/usr/bin/env bash
# Regenera diagrams/svg/*.svg desde diagrams/*.mmd y docs/diagramas-er.html.
# Requiere mermaid-cli:  npm i -g @mermaid-js/mermaid-cli   (y Chromium; en CI usar --no-sandbox con un puppeteer config)
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/gen_docs_from_schema.py
mkdir -p diagrams/svg
PP="${PUPPETEER_CONFIG:-}"
for n in conceptual logical physical; do
  mmdc ${PP:+-p "$PP"} -i "diagrams/$n.mmd" -o "diagrams/svg/$n.svg" -b transparent
done
python3 scripts/build_er_html.py
