#!/usr/bin/env python3
"""Script de validación de esquema para la bitácora de hallazgos adversariales (US6 / FR-017).

Valida que el archivo ADVERSARIAL_FINDINGS.md contenga una sección JSON machine-readable
válida conforme al contrato specs/025-adversarial-test-suite/contracts/adversarial-findings-schema.json.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

try:
    import jsonschema
except ImportError:
    print("ERROR: jsonschema no está instalado. Ejecute 'pip install jsonschema'.", file=sys.stderr)
    sys.exit(1)


def find_repo_root() -> Path:
    current = Path(__file__).resolve().parent
    while current != current.parent:
        if (current / ".git").exists() or (current / "ADVERSARIAL_FINDINGS.md").exists():
            return current
        current = current.parent
    return Path(__file__).resolve().parent.parent


def extract_findings_json(findings_md_path: Path) -> list[dict]:
    content = findings_md_path.read_text(encoding="utf-8")
    match = re.search(r"```json\s*(\[\s*[\s\S]*?\])\s*```", content)
    if not match:
        raise ValueError("No se encontró el bloque JSON machine-readable delimitado por ```json [...] ``` en ADVERSARIAL_FINDINGS.md")
    raw_json = match.group(1)
    return json.loads(raw_json)


def validate_findings(repo_root: Path | None = None) -> bool:
    root = repo_root or find_repo_root()
    schema_path = root / "specs" / "025-adversarial-test-suite" / "contracts" / "adversarial-findings-schema.json"
    findings_path = root / "ADVERSARIAL_FINDINGS.md"

    if not schema_path.exists():
        print(f"ERROR: Contrato de esquema no encontrado en {schema_path}", file=sys.stderr)
        return False

    if not findings_path.exists():
        print(f"ERROR: Bitácora de hallazgos no encontrada en {findings_path}", file=sys.stderr)
        return False

    schema = json.loads(schema_path.read_text(encoding="utf-8"))

    try:
        findings = extract_findings_json(findings_path)
    except Exception as exc:
        print(f"ERROR: Fallo al parsear JSON en {findings_path}: {exc}", file=sys.stderr)
        return False

    if not isinstance(findings, list):
        print(f"ERROR: La sección JSON debe ser un arreglo ([]), se obtuvo {type(findings)}", file=sys.stderr)
        return False

    if len(findings) == 0:
        print(f"VALIDACIÓN EXITOSA: {findings_path} contiene 0 hallazgos activos. Bitácora conforme con el esquema.")
        return True

    has_errors = False
    validator = jsonschema.Draft202012Validator(schema)

    for idx, finding in enumerate(findings):
        errors = list(validator.iter_errors(finding))
        if errors:
            has_errors = True
            finding_id = finding.get("id", f"Ítem #{idx}")
            print(f"VIOLACIÓN EN HALLAZGO [{finding_id}]:", file=sys.stderr)
            for err in errors:
                prop = ".".join(str(p) for p in err.path) or "raíz"
                print(f"  - Propiedad '{prop}': {err.message}", file=sys.stderr)

    if has_errors:
        print("\nERROR: Uno o más hallazgos no cumplen con el contrato formal.", file=sys.stderr)
        return False

    print(f"VALIDACIÓN EXITOSA: {len(findings)} hallazgo(s) verificado(s) correctamente contra {schema_path.name}.")
    return True


if __name__ == "__main__":
    success = validate_findings()
    sys.exit(0 if success else 1)
