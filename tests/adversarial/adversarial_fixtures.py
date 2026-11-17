"""Generadores estocásticos de Hypothesis, utilidades de forja JWT, medios hostiles y orquestación concurrente."""
from __future__ import annotations

import asyncio
import base64
import gzip
import io
import json
import time
import zlib
from typing import Any, Callable, Coroutine, Sequence, cast

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from hypothesis import strategies as st

from app.oauth import b64url_decode, b64url_encode

# ---------------------------------------------------------------------------
# T003: Estrategias base de Hypothesis para Fuzzing Adversarial
# ---------------------------------------------------------------------------

# Algoritmos prohibidos explícitamente según FR-001 y spec.md
PROHIBITED_JWT_ALGORITHMS = [
    "none",
    "HS256",
    "HS384",
    "HS512",
    "RS384",
    "RS512",
    "ES256",
    "ES384",
    "ES512",
    "PS256",
    "PS384",
    "PS512",
]

# Nombres de roles y propiedades hostiles
MALICIOUS_ROLES = ["admin", "superadmin", "root", "system", "__proto__", "constructor", "prototype"]

# Estrategia de claims JWT estocásticos
st_jwt_payload = st.fixed_dictionaries(
    {
        "sub": st.text(alphabet=st.characters(blacklist_categories=cast(Any, ("Cs",))), max_size=200),
        "email": st.emails(),
        "role": st.sampled_from(MALICIOUS_ROLES),
        "exp": st.integers(min_value=-86400, max_value=9999999999),
        "iat": st.integers(min_value=-86400, max_value=9999999999),
        "iss": st.sampled_from(["https://accounts.google.com", "accounts.google.com", "http://evil.com", "fake-issuer"]),
        "aud": st.sampled_from(["legitimate-client-id", "attacker-client-id", "", "null"]),
    }
)

# Estrategia de cadenas con vectores de Path Traversal
st_path_traversal = st.sampled_from(
    [
        "../",
        "..\\",
        "..%2f",
        "%2e%2e%2f",
        "..%5c",
        "%2e%2e%5c",
        "....//",
        "..././",
        "/etc/passwd",
        "C:\\Windows\\System32\\calc.exe",
        "nested/../../secret",
        "public/\x00/traversal",
    ]
)

# Estrategia de cadenas con vectores SQL Injection
st_sql_injection = st.sampled_from(
    [
        "' OR '1'='1",
        "'; DROP TABLE products; --",
        "' UNION SELECT null, null, null--",
        "1; WAITFOR DELAY '0:0:5'--",
        "' OR 1=1#",
        "admin'--",
        "\" OR \"\"=\"",
        "') OR ('a'='a",
    ]
)

# Estrategia de payloads XSS / mXSS
st_xss_payloads = st.sampled_from(
    [
        "<script>alert(1)</script>",
        "<img src=x onerror=alert(1)>",
        "<svg onload=alert(1)>",
        "<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>",
        "<a href=\"javascript:alert(1)\">click</a>",
        "<iframe src=\"javascript:alert(1)\"></iframe>",
        "<form><button formaction=\"javascript:alert(1)\">X</button></form>",
        "<div id=\"__proto__\"><span id=\"polluted\">true</span></div>",
    ]
)


# ---------------------------------------------------------------------------
# T006: Generador sintético de tokens JWT hostiles
# ---------------------------------------------------------------------------

def create_raw_jwt(header: dict[str, Any], payload: dict[str, Any], signature: bytes = b"") -> str:
    """Ensambla un JWT a partir de cabecera, payload y firma binaria en formato Base64URL."""
    h_b64 = b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    s_b64 = b64url_encode(signature) if signature else ""
    return f"{h_b64}.{p_b64}.{s_b64}"


def forge_algorithm_confusion_token(
    payload: dict[str, Any],
    public_key_pem: bytes,
    algo: str = "HS256",
) -> str:
    """Genera un token firmado con HMAC (HS256/384/512) usando como clave simétrica los bytes de la clave pública RSA."""
    import hmac as pyhmac

    header = {"alg": algo, "typ": "JWT"}
    h_b64 = b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")

    hash_fn = hashes.SHA256() if algo == "HS256" else (hashes.SHA384() if algo == "HS384" else hashes.SHA512())
    h = pyhmac.new(public_key_pem, signing_input, hash_fn.name)
    signature = h.digest()
    return f"{h_b64}.{p_b64}.{b64url_encode(signature)}"


def forge_oidc_token(
    claims: dict[str, Any],
    private_key: rsa.RSAPrivateKey,
    kid: str,
    alg: str = "RS256",
    extra_headers: dict[str, Any] | None = None,
) -> str:
    """Crea y firma un token OIDC con clave RSA."""
    header = {"alg": alg, "typ": "JWT", "kid": kid}
    if extra_headers:
        header.update(extra_headers)

    h_b64 = b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_b64 = b64url_encode(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_b64}.{p_b64}".encode("ascii")

    if alg == "RS256":
        signature = private_key.sign(signing_input, padding.PKCS1v15(), hashes.SHA256())
    elif alg == "none":
        signature = b""
    else:
        signature = b"arbitrary-signature-bytes"

    return f"{h_b64}.{p_b64}.{b64url_encode(signature) if signature else ''}"


# ---------------------------------------------------------------------------
# T007: Generador de Binarios Multimedia Hostiles (ADR-0007)
# ---------------------------------------------------------------------------

def create_pixel_bomb_bmp(width: int = 8193, height: int = 8193) -> bytes:
    """Crea una cabecera BMP válida con dimensiones que exceden el límite de 8192px o 32MP."""
    # Cabecera BMP de 54 bytes (14 bytes BITMAPFILEHEADER + 40 bytes BITMAPINFOHEADER)
    file_type = b"BM"
    image_size = width * height * 3
    file_size = 54 + 2  # mínimo sin datos completos
    reserved = b"\x00\x00\x00\x00"
    data_offset = (54).to_bytes(4, byteorder="little")
    header_size = (40).to_bytes(4, byteorder="little")
    w_bytes = width.to_bytes(4, byteorder="little", signed=True)
    h_bytes = height.to_bytes(4, byteorder="little", signed=True)
    planes = (1).to_bytes(2, byteorder="little")
    bpp = (24).to_bytes(2, byteorder="little")
    compression = (0).to_bytes(4, byteorder="little")
    size_image = (image_size).to_bytes(4, byteorder="little")
    res_x = (2835).to_bytes(4, byteorder="little")
    res_y = (2835).to_bytes(4, byteorder="little")
    clr_used = (0).to_bytes(4, byteorder="little")
    clr_important = (0).to_bytes(4, byteorder="little")

    bmp_header = (
        file_type
        + (file_size).to_bytes(4, byteorder="little")
        + reserved
        + data_offset
        + header_size
        + w_bytes
        + h_bytes
        + planes
        + bpp
        + compression
        + size_image
        + res_x
        + res_y
        + clr_used
        + clr_important
    )
    return bmp_header + b"\x00\x00"


def create_decompression_bomb(decompressed_mb: int = 150) -> bytes:
    """Crea un flujo comprimido (gzip) con un ratio de compresión superior a 100:1 (ej. 150MB expandidos de ~150KB)."""
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", compresslevel=9) as gz:
        # Escribir bloques de ceros altamente comprimibles
        chunk = b"\x00" * (1024 * 1024)  # 1MB
        for _ in range(decompressed_mb):
            gz.write(chunk)
    return buf.getvalue()


def create_polyglot_png_html(html_payload: str = "<script>alert(1)</script>") -> bytes:
    """Crea un binario políglota PNG válido que a su vez contiene marcado HTML/JS ejecutable."""
    png_signature = b"\x89PNG\r\n\x1a\n"
    # Chunk IHDR básico (1x1 px)
    ihdr_data = (1).to_bytes(4, "big") + (1).to_bytes(4, "big") + b"\x08\x02\x00\x00\x00"
    ihdr_crc = zlib.crc32(b"IHDR" + ihdr_data).to_bytes(4, "big")
    ihdr_chunk = (len(ihdr_data)).to_bytes(4, "big") + b"IHDR" + ihdr_data + ihdr_crc

    # Chunk de texto auxiliar con el script incrustado
    text_data = b"Comment\x00" + html_payload.encode("utf-8")
    text_crc = zlib.crc32(b"tEXt" + text_data).to_bytes(4, "big")
    text_chunk = (len(text_data)).to_bytes(4, "big") + b"tEXt" + text_data + text_crc

    # Chunk IEND final
    iend_chunk = (0).to_bytes(4, "big") + b"IEND" + zlib.crc32(b"IEND").to_bytes(4, "big")

    return png_signature + ihdr_chunk + text_chunk + iend_chunk


# ---------------------------------------------------------------------------
# T008: Orquestador de Concurrencia Asíncrona Pesada
# ---------------------------------------------------------------------------

async def run_concurrently(
    worker_factory: Callable[[int], Coroutine[Any, Any, Any]],
    concurrency: int = 100,
) -> list[Any]:
    """Ejecuta de forma concurrente N corrutinas recolectando todos los resultados y excepciones sin abortar prematuramente."""
    tasks = [asyncio.create_task(worker_factory(i)) for i in range(concurrency)]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    return results
