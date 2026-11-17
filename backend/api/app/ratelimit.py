"""Limitador de ventana deslizante en memoria y resolución de IP confiable anti-spoofing.

Conforme a ZAV-SEC-03 (Identidad de Red Confiable y Blindaje de Rate Limiting) y RFC 7239.
"""
from __future__ import annotations

import ipaddress
import logging
import re
import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Sequence

from fastapi import Request

from .errors import ApiError

log = logging.getLogger("zaven.ratelimit")


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    wait: float | None
    limit: int
    remaining: int
    reset_ts: int


class RateLimiter:
    def __init__(self, limit: int, window_s: float) -> None:
        self.limit, self.window = limit, window_s
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit_details(self, key: str) -> RateLimitResult:
        """Registra un intento con detalles de cabeceras normativas RFC 6585 / IETF."""
        with self._lock:
            now = time.monotonic()
            wall_now = int(time.time())
            dq = self._hits[key]
            while dq and now - dq[0] > self.window:
                dq.popleft()

            if len(dq) >= self.limit:
                wait_time = max(1.0, self.window - (now - dq[0]))
                reset_ts = wall_now + int(wait_time)
                return RateLimitResult(
                    allowed=False,
                    wait=wait_time,
                    limit=self.limit,
                    remaining=0,
                    reset_ts=reset_ts,
                )

            dq.append(now)
            remaining = max(0, self.limit - len(dq))
            reset_ts = wall_now + int(self.window)
            if len(self._hits) > 10_000:  # Evita crecimiento sin límite
                for k in [k for k, v in list(self._hits.items()) if not v or now - v[-1] > self.window]:
                    self._hits.pop(k, None)

            return RateLimitResult(
                allowed=True,
                wait=None,
                limit=self.limit,
                remaining=remaining,
                reset_ts=reset_ts,
            )

    def hit(self, key: str) -> float | None:
        """Registra un intento. Devuelve None si pasa o los segundos a esperar si excede."""
        res = self.hit_details(key)
        return res.wait

    async def hit_async(self, key: str) -> float | None:
        return self.hit(key)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


def _is_ip_trusted(
    ip_str: str,
    trusted_proxies: Sequence[ipaddress.IPv4Network | ipaddress.IPv6Network],
) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str.strip())
        return any(ip in net for net in trusted_proxies)
    except ValueError:
        return False


def _extract_forwarded_ips(header_value: str) -> list[str]:
    """Extrae IPs de cabecera RFC 7239 Forwarded: for=1.2.3.4, for=[2001:db8::1]."""
    out: list[str] = []
    tokens = [t.strip() for t in header_value.split(",")]
    for tok in tokens:
        for part in tok.split(";"):
            part = part.strip()
            if part.lower().startswith("for="):
                val = part[4:].strip().strip('"').strip("'")
                if val.startswith("[") and "]" in val:
                    val = val[1:val.index("]")]
                elif ":" in val and val.count(":") == 1:
                    val = val.split(":")[0]
                out.append(val)
    return out


def client_ip(
    request: Request,
    trust_forwarded: bool = False,
    trusted_proxies: Sequence[ipaddress.IPv4Network | ipaddress.IPv6Network] | None = None,
) -> str:
    """
    Determina la IP del cliente real con validación estricta anti-spoofing (FR-005).
    Por defecto no confía en cabeceras a menos que transport IP coincida con TRUSTED_PROXIES.
    Aplica algoritmo derecha-a-izquierda y precedencia Forwarded > X-Forwarded-For > X-Real-IP.
    """
    transport_ip = request.client.host if request.client else "unknown"

    if trusted_proxies is None:
        settings = getattr(request.app.state, "settings", None)
        if settings and hasattr(settings, "parsed_trusted_proxies"):
            trusted_proxies = settings.parsed_trusted_proxies
        else:
            trusted_proxies = ()

    # Si no hay proxies de confianza configurados
    if not trusted_proxies:
        if trust_forwarded:
            fwd = request.headers.get("x-forwarded-for")
            if fwd:
                return fwd.split(",")[-1].strip()
        return transport_ip

    # Si la IP directa no está en los proxies confiables, ignorar cabeceras de reenvío
    if not _is_ip_trusted(transport_ip, trusted_proxies):
        return transport_ip

    raw_header: str | None = None
    candidate_ips: list[str] = []

    forwarded_val = request.headers.get("forwarded")
    xff_val = request.headers.get("x-forwarded-for")
    xrealip_val = request.headers.get("x-real-ip")

    if forwarded_val:
        raw_header = forwarded_val
        candidate_ips = _extract_forwarded_ips(forwarded_val)
    elif xff_val:
        raw_header = xff_val
        candidate_ips = [ip.strip() for ip in xff_val.split(",") if ip.strip()]
    elif xrealip_val:
        raw_header = xrealip_val
        candidate_ips = [xrealip_val.strip()]

    if not candidate_ips:
        return transport_ip

    # Inspección derecha-a-izquierda (hop peeling)
    client_candidate = transport_ip
    for ip_str in reversed(candidate_ips):
        try:
            ipaddress.ip_address(ip_str)
        except ValueError:
            log.warning(
                "header_parsing_failed: cabecera inválida '%s'",
                (raw_header or "")[:200],
            )
            return transport_ip

        if not _is_ip_trusted(ip_str, trusted_proxies):
            client_candidate = ip_str
            break
        client_candidate = ip_str

    return client_candidate


def enforce(limiter: RateLimiter, key: str) -> None:
    """Aplica control de cuota emitiendo cabeceras HTTP 429 estandarizadas ante saturación."""
    res = limiter.hit_details(key)
    if not res.allowed:
        headers = {
            "Retry-After": str(int(res.wait or 1)),
            "X-RateLimit-Limit": str(res.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": str(res.reset_ts),
        }
        raise ApiError(
            429,
            "rate_limited",
            f"Demasiadas solicitudes; intente más tarde. Reintente en {int(res.wait or 1)} segundos.",
            headers=headers,
        )
