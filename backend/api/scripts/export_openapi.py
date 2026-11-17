#!/usr/bin/env python3
"""Exporta el contrato OpenAPI a api/openapi.json (el frontend genera su cliente desde ahí).
Uso: python scripts/export_openapi.py [--check]   (--check falla si el archivo versionado está desactualizado)"""
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("ZAVEN_DATABASE_URL_WEB", "postgresql://unused@localhost/unused")
os.environ.setdefault("ZAVEN_DATABASE_URL_ADMIN", "postgresql://unused@localhost/unused")
os.environ.setdefault("ZAVEN_CONSENT_POLICY_VERSION", "politica-v1")
os.environ["ZAVEN_ENV"] = "dev"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import create_app  # noqa: E402

target = Path(__file__).resolve().parents[1] / "openapi.json"
current = json.dumps(create_app().openapi(), indent=2, ensure_ascii=False, sort_keys=True) + "\n"
if "--check" in sys.argv:
    ok = target.exists() and target.read_text(encoding="utf-8") == current
    print("openapi.json vigente" if ok else "DESACTUALIZADO: ejecute python scripts/export_openapi.py")
    sys.exit(0 if ok else 1)
target.write_text(current, encoding="utf-8")
print(f"generado {target} ({len(current.splitlines())} líneas)")
