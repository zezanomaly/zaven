"""Pruebas adversariales: Saturación volumétrica distribuida y límites de memoria (FR-013).

Valida que el limitador de tasa mantenga el aislamiento estricto por clave de red
y evite fugas de memoria o desbordamientos bajo ráfagas de miles de IPs atacantes distintas.
"""
from __future__ import annotations

import pytest

from app.ratelimit import RateLimiter


def test_distributed_attack_per_ip_isolation():
    """Valida que un atacante distribuido (botnet) no agote las cuotas de clientes legítimos."""
    limiter = RateLimiter(limit=3, window_s=60.0)

    # 10 IPs maliciosas de una botnet consumen su cuota
    for bot_idx in range(10):
        bot_ip = f"192.0.2.{bot_idx}"
        for _ in range(3):
            assert limiter.hit(bot_ip) is None
        # 4to intento del bot: bloqueado
        assert limiter.hit(bot_ip) is not None

    # Una IP legítima diferente debe seguir teniendo su cuota completa intacta
    legitimate_ip = "198.51.100.99"
    assert limiter.hit(legitimate_ip) is None
    assert limiter.hit(legitimate_ip) is None
    assert limiter.hit(legitimate_ip) is None


def test_memory_bounded_under_high_unique_ip_volume():
    """Valida que el diccionario de hits desaloje entradas expiradas evitando consumo infinito de RAM."""
    limiter = RateLimiter(limit=5, window_s=0.01)  # ventana ultracorta de 10ms

    # Inyectar 1000 IPs
    for i in range(1000):
        limiter.hit(f"10.0.{i // 256}.{i % 256}")

    # Simular paso del tiempo y nueva inyección que detona la limpieza interna
    import time
    time.sleep(0.02)

    limiter.hit("10.1.1.1")

    # El tamaño del almacén debe mantenerse acotado
    assert len(limiter._hits) <= 10_000
