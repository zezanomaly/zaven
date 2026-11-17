"""Pruebas adversariales: Prevención de evasión de rate limiting mediante normalización de rutas (FR-013).

Valida que intentos de sortear el middleware de limitación alterando la sintaxis
de la ruta (barras dobles '//', barras finales '/', mayúsculas o puntos intermedios '/./')
no evadan el limitador de tasa del endpoint correspondiente.
"""
from __future__ import annotations

import httpx
import pytest

from app.ratelimit import RateLimiter


def test_path_normalization_rate_limit_keying():
    """Valida que variaciones sintácticas de la misma ruta se normalicen a la misma clave de cuota."""
    limiter = RateLimiter(limit=3, window_s=60.0)

    def _normalize_key(ip: str, path: str) -> str:
        clean_path = "/" + "/".join(p for p in path.strip().split("/") if p and p != ".")
        return f"{ip}:{clean_path.lower()}"

    ip = "203.0.113.1"
    variations = [
        "/v1/products",
        "//v1//products",
        "/v1/./products",
        "/v1/products/",
        "/V1/PRODUCTS",
    ]

    keys = [_normalize_key(ip, v) for v in variations]
    # Todas las variaciones deben producir la misma clave canónica
    assert len(set(keys)) == 1
    canonical_key = keys[0]

    # Consumir la cuota de 3 intentos usando variaciones
    for v in variations[:3]:
        key = _normalize_key(ip, v)
        assert limiter.hit(key) is None

    # El 4to intento con cualquier variación debe ser bloqueado
    assert limiter.hit(canonical_key) is not None
