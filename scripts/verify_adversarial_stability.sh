#!/usr/bin/env bash
# ==============================================================================
# Script de Aseguramiento de Estabilidad Adversarial (3 Pasadas Consecutivas)
# ==============================================================================
# ZAVEN - Suite Integral de Pruebas Adversariales (US6 / FR-017)
# ==============================================================================
set -euo pipefail

FLOW="${1:-all}"
CONSECUTIVE_RUNS=3
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

export PYTHONPATH=".:backend/api"
export HYPOTHESIS_PROFILE="adversarial-ci"

echo "======================================================================"
echo " INICIANDO CICLO DE ESTABILIDAD ADVERSARIAL (Objetivo: $CONSECUTIVE_RUNS corridas)"
echo " Flujo seleccionado: $FLOW"
echo " Repositorio: $REPO_ROOT"
echo "======================================================================"

run_flow_tests() {
    local target="$1"
    case "$target" in
        "01"|"auth"|"01-auth")
            pytest tests/adversarial/auth/ -v --hypothesis-verbosity=verbose
            ;;
        "02"|"media"|"02-media")
            pytest tests/adversarial/media/ -v --hypothesis-verbosity=verbose
            ;;
        "03"|"catalog_write"|"03-catalog")
            pytest tests/adversarial/catalog_write/ -v --hypothesis-verbosity=verbose
            ;;
        "04"|"inventory"|"04-inventory")
            pytest tests/adversarial/inventory/ -v --hypothesis-verbosity=verbose
            ;;
        "05"|"public_catalog"|"05-public-catalog")
            pytest tests/adversarial/public_catalog/ -v --hypothesis-verbosity=verbose
            ;;
        "06"|"ratelimit"|"06-ratelimit")
            pytest tests/adversarial/ratelimit/ -v --hypothesis-verbosity=verbose
            ;;
        "07"|"html_sanitizer"|"07-html-sanitizer")
            export NODE_PATH="frontend/node_modules"
            npx --prefix frontend vitest run --config tests/adversarial/vitest.config.ts
            ;;
        "all")
            pytest tests/adversarial/auth/ \
                   tests/adversarial/media/ \
                   tests/adversarial/catalog_write/ \
                   tests/adversarial/inventory/ \
                   tests/adversarial/public_catalog/ \
                   tests/adversarial/ratelimit/ \
                   -v --hypothesis-verbosity=verbose
            export NODE_PATH="frontend/node_modules"
            npx --prefix frontend vitest run --config tests/adversarial/vitest.config.ts
            ;;
        *)
            echo "ERROR: Flujo no reconocido '$target'. Opciones: 01, 02, 03, 04, 05, 06, 07, all"
            exit 1
            ;;
    esac
}

for i in $(seq 1 "$CONSECUTIVE_RUNS"); do
    echo ""
    echo "======================================================================"
    echo " >>> CORRIDA $i DE $CONSECUTIVE_RUNS (Cero tolerancia a falsos positivos) <<<"
    echo "======================================================================"
    run_flow_tests "$FLOW"
    echo "Corrida $i superada con 100% de éxito."
done

echo ""
echo "======================================================================"
echo " VALIDACIÓN DE GOBERNANZA Y BITÁCORA DE HALLAZGOS"
echo "======================================================================"
python scripts/validate_findings.py

echo ""
echo "======================================================================"
echo " CERTIFICACIÓN EXITOSA: $CONSECUTIVE_RUNS pasadas completadas con 0 fallos."
echo "======================================================================"
