"""Utilidades de línea de comandos: python -m app.cli admin-key <actor>"""
from __future__ import annotations

import sys

from .security import hash_key, new_admin_key


def main(argv: list[str]) -> int:
    if len(argv) == 2 and argv[0] == "admin-key":
        actor, key = argv[1], new_admin_key()
        print(f"Clave (guárdela ahora; no se puede recuperar):\n  {key}\n")
        print("Agregar a ZAVEN_ADMIN_API_KEYS (separar varias con comas):\n  " + f"{actor}:{hash_key(key)}")
        return 0
    print("Uso: python -m app.cli admin-key <actor>", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
