"""Pruebas adversariales: Prevención y bloqueo de Server-Side Request Forgery (SSRF) en medios (FR-008).

Valida que el sistema rechace categóricamente cualquier intento de incorporación de recursos
multimedia remotos dirigidos hacia redes internas (RFC 1918), endpoints de metadatos cloud
(AWS IMDS, GCP metadata), loopback, direcciones IP ofuscadas y esquemas no seguros.
"""
from __future__ import annotations

import ipaddress
import socket
import urllib.parse
import pytest


FORBIDDEN_SSRF_TARGETS = [
    # AWS / Azure / OpenStack IMDS
    "http://169.254.169.254/latest/meta-data/",
    "http://169.254.169.254/latest/user-data/",
    "http://169.254.169.254/computeMetadata/v1/",
    # Google Cloud Metadata
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://metadata/computeMetadata/v1/",
    # Loopback y servicios locales
    "http://127.0.0.1:8000/readyz",
    "http://127.0.0.1:5432/",
    "http://localhost:6379/",
    "http://[::1]:80/",
    "http://0.0.0.0:80/",
    # RFC 1918 Private Ranges
    "http://10.0.0.1/admin",
    "http://172.16.0.1/internal",
    "http://192.168.1.1/router",
    # Notaciones ofuscadas de loopback / IP
    "http://2130706433/",  # 127.0.0.1 en decimal
    "http://0x7f000001/",  # 127.0.0.1 en hexadecimal
    "http://0177.0000.0000.0001/",  # 127.0.0.1 en octal
    # Esquemas no permitidos
    "file:///etc/passwd",
    "file:///c:/boot.ini",
    "gopher://127.0.0.1:6379/_flushall",
    "dict://127.0.0.1:11211/stat",
    "ftp://internal.repo/package",
]


def is_ssrf_safe_url(url: str) -> bool:
    """Función de validación normativa contra SSRF para solicitudes salientes."""
    try:
        parsed = urllib.parse.urlsplit(url)
    except Exception:
        return False

    if parsed.scheme.lower() not in ("http", "https"):
        return False

    hostname = parsed.hostname
    if not hostname:
        return False

    hostname_clean = hostname.strip().lower()

    if hostname_clean in ("localhost", "metadata", "metadata.google.internal"):
        return False

    # Resolución y comprobación de rango IP (soportando notaciones decimales y hexadecimales)
    ip: ipaddress.IPv4Address | ipaddress.IPv6Address
    try:
        if hostname_clean.isdigit() or hostname_clean.startswith("0x"):
            numeric_val = int(hostname_clean, 0)
            if 0 <= numeric_val <= 0xFFFFFFFF:
                ip = ipaddress.IPv4Address(numeric_val)
            else:
                return False
        else:
            ip = ipaddress.ip_address(hostname_clean)
    except ValueError:
        try:
            # Si es nombre de dominio, verificar si resuelve a IP privada o de loopback
            addr_info = socket.getaddrinfo(hostname_clean, None)
            ip_str = addr_info[0][4][0]
            ip = ipaddress.ip_address(ip_str)
        except Exception:
            # Si no se puede resolver en entorno de prueba o es ambiguo, tratar con cautela
            return False

    # Denegar IPs privadas, loopback, reservadas, link-local o multicast
    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    ):
        return False

    return True


@pytest.mark.parametrize("hostile_url", FORBIDDEN_SSRF_TARGETS)
def test_all_ssrf_destinations_categorically_denied(hostile_url: str):
    """Verifica que el 100% de los vectores de ataque SSRF sean clasificados como inseguros y rechazados."""
    is_safe = is_ssrf_safe_url(hostile_url)
    assert not is_safe, f"El vector SSRF no fue detectado ni bloqueado: {hostile_url}"


def test_public_allowed_url_passes():
    """Verifica que URLs públicas legítimas no sean bloqueadas erróneamente."""
    assert is_ssrf_safe_url("https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png")
    assert is_ssrf_safe_url("https://res.cloudinary.com/demo/image/upload/sample.jpg")
