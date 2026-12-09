"""Utilidades para Google OAuth 2.0 (OIDC), PKCE (RFC 7636) y sesiones HttpOnly.

Implementación con:
- PKCE S256 sin caracteres de relleno '=' (RFC 7636).
- State firmado con HMAC-SHA256 y expiración estricta de 300 segundos.
- Almacenamiento efímero de verifiers con desalojo por TTL y uso único (single-use).
- Caché TTL para JWKS de Google con refresco bajo demanda ante kid no encontrado.
- Emisión y validación de sesiones JWT (HS256) con expiración de 8 horas.
- Normalización minúscula y sanitización para control de acceso con lista blanca.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Literal

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
import httpx

COOKIE_NAME = "zaven_admin_session"
SESSION_TTL_SECONDS = 8 * 3600  # 8 horas
DEFAULT_STATE_TTL_SECONDS = 300  # 5 minutos
JWKS_CACHE_TTL_SECONDS = 3600  # 1 hora

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")


# ---------------------------------------------------------------------------
# Funciones auxiliares de codificación Base64URL sin relleno
# ---------------------------------------------------------------------------

def b64url_encode(data: bytes) -> str:
    """Codifica bytes a Base64URL sin relleno '=' ni caracteres '+' / '/'."""
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def b64url_decode(data: str) -> bytes:
    """Decodifica un string Base64URL agregando el relleno necesario."""
    rem = len(data) % 4
    if rem:
        data += "=" * (4 - rem)
    return base64.urlsafe_b64decode(data.encode("ascii"))


# ---------------------------------------------------------------------------
# PKCE (RFC 7636)
# ---------------------------------------------------------------------------

def generate_code_verifier() -> str:
    """Genera un code_verifier criptográficamente seguro con longitud entre 43 y 128 caracteres."""
    return secrets.token_urlsafe(64)


def generate_code_challenge(verifier: str) -> str:
    """Computa BASE64URL-ENCODE(SHA256(ASCII(code_verifier))) sin caracteres de relleno '='."""
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return b64url_encode(digest)


# ---------------------------------------------------------------------------
# Almacenamiento efímero de PKCE con TTL y desalojo automático
# ---------------------------------------------------------------------------

class PKCEStore:
    """Almacena temporalmente code_verifiers asociados al identificador del state (nonce).
    
    Cada entrada tiene TTL y se desaloja automáticamente en consultas o llamadas de limpieza.
    El método pop() garantiza uso único (single-use) para evitar repeticiones.
    """

    def __init__(self) -> None:
        self._store: dict[str, tuple[str, float]] = {}

    def _evict_expired(self, now: float) -> None:
        expired_keys = [k for k, (_, exp) in self._store.items() if exp <= now]
        for k in expired_keys:
            self._store.pop(k, None)

    def set(self, nonce: str, verifier: str, ttl_seconds: int = DEFAULT_STATE_TTL_SECONDS) -> None:
        now = time.time()
        self._evict_expired(now)
        self._store[nonce] = (verifier, now + ttl_seconds)

    def pop(self, nonce: str) -> str | None:
        now = time.time()
        self._evict_expired(now)
        item = self._store.pop(nonce, None)
        if not item:
            return None
        verifier, expires_at = item
        if expires_at < now:
            return None
        return verifier

    def clear(self) -> None:
        self._store.clear()


pkce_store = PKCEStore()


# ---------------------------------------------------------------------------
# State CSRF con HMAC y expiración
# ---------------------------------------------------------------------------

def create_oauth_state(session_secret: str, next_path: str = "/admin/dashboard", ttl_seconds: int = DEFAULT_STATE_TTL_SECONDS) -> tuple[str, str]:
    """Crea un token de state firmado con HMAC. Retorna (state_token, nonce)."""
    nonce = secrets.token_urlsafe(24)
    payload = {
        "nonce": nonce,
        "ts": int(time.time()),
        "next": next_path if next_path.startswith("/admin/") else "/admin/dashboard",
    }
    payload_raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    payload_b64 = b64url_encode(payload_raw)

    sig = hmac.new(session_secret.encode("utf-8"), payload_raw, hashlib.sha256).digest()
    sig_b64 = b64url_encode(sig)

    state_token = f"{payload_b64}.{sig_b64}"
    return state_token, nonce


def verify_oauth_state(state_token: str, session_secret: str, ttl_seconds: int = DEFAULT_STATE_TTL_SECONDS) -> dict[str, Any] | None:
    """Verifica la firma HMAC y la vigencia temporal del state_token. Retorna el payload decodificado o None."""
    if not state_token or "." not in state_token:
        return None

    payload_b64, _, sig_b64 = state_token.partition(".")
    try:
        payload_raw = b64url_decode(payload_b64)
        sig = b64url_decode(sig_b64)
    except Exception:
        return None

    expected_sig = hmac.new(session_secret.encode("utf-8"), payload_raw, hashlib.sha256).digest()
    if not hmac.compare_digest(sig, expected_sig):
        return None

    try:
        data = json.loads(payload_raw.decode("utf-8"))
    except Exception:
        return None

    now = time.time()
    ts = data.get("ts", 0)
    if now - ts > ttl_seconds or ts > now + 30:  # margen pequeño para skew de reloj
        return None

    return data


# ---------------------------------------------------------------------------
# Caché JWKS de Google y verificación OIDC
# ---------------------------------------------------------------------------

class JWKSCache:
    """Caché en memoria para las claves públicas RSA oficiales de Google con TTL y refresco bajo demanda."""

    def __init__(self, ttl_seconds: int = JWKS_CACHE_TTL_SECONDS) -> None:
        self.ttl_seconds = ttl_seconds
        self._keys: dict[str, dict[str, Any]] = {}
        self._expires_at: float = 0.0

    async def get_key(self, kid: str, client: httpx.AsyncClient | None = None) -> dict[str, Any] | None:
        now = time.time()
        if now > self._expires_at or not self._keys:
            await self.refresh(client)

        if kid in self._keys:
            return self._keys[kid]

        # Si el kid no se encuentra (rotación de claves), refrescar bajo demanda una vez
        if client:
            await self.refresh(client)
            return self._keys.get(kid)

        return None

    async def refresh(self, client: httpx.AsyncClient | None = None) -> None:
        try:
            if client is not None:
                resp = await client.get(GOOGLE_JWKS_URL, timeout=10.0)
            else:
                async with httpx.AsyncClient() as http:
                    resp = await http.get(GOOGLE_JWKS_URL, timeout=10.0)

            if resp.status_code == 200:
                data = resp.json()
                new_keys: dict[str, dict[str, Any]] = {}
                for k in data.get("keys", []):
                    k_id = k.get("kid")
                    if k_id:
                        new_keys[k_id] = k
                self._keys = new_keys
                self._expires_at = time.time() + self.ttl_seconds
        except Exception:
            pass


jwks_cache = JWKSCache()


def jwk_to_rsa_public_key(jwk: dict[str, Any]) -> rsa.RSAPublicKey:
    """Convierte un JWK RSA a RSAPublicKey de cryptography."""
    n_bytes = b64url_decode(jwk["n"])
    e_bytes = b64url_decode(jwk["e"])
    n = int.from_bytes(n_bytes, byteorder="big")
    e = int.from_bytes(e_bytes, byteorder="big")
    return rsa.RSAPublicNumbers(e, n).public_key()


async def verify_google_id_token(
    id_token: str,
    client_id: str,
    jwks: JWKSCache = jwks_cache,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """Verifica la firma RS256 y claims OIDC del id_token de Google.
    
    Lanza ValueError con descripción clara si la validación falla.
    """
    parts = id_token.split(".")
    if len(parts) != 3:
        raise ValueError("id_token con formato JWT inválido.")

    header_b64, payload_b64, sig_b64 = parts

    try:
        header = json.loads(b64url_decode(header_b64).decode("utf-8"))
        payload = json.loads(b64url_decode(payload_b64).decode("utf-8"))
        sig = b64url_decode(sig_b64)
    except Exception as exc:
        raise ValueError(f"Error decodificando partes del id_token: {exc}")

    if header.get("alg") != "RS256":
        raise ValueError(f"Algoritmo no soportado: {header.get('alg')}. Se exige RS256.")

    kid = header.get("kid")
    if not kid:
        raise ValueError("id_token no contiene kid en la cabecera.")

    key_dict = await jwks.get_key(kid, client)
    if not key_dict:
        raise ValueError(f"Clave pública para kid '{kid}' no encontrada en JWKS de Google.")

    public_key = jwk_to_rsa_public_key(key_dict)
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")

    try:
        public_key.verify(sig, signing_input, padding.PKCS1v15(), hashes.SHA256())
    except Exception as exc:
        raise ValueError(f"Firma criptográfica inválida del id_token: {exc}")

    # Validación de claims estándar OIDC
    iss = payload.get("iss")
    if iss not in GOOGLE_ISSUERS:
        raise ValueError(f"Emisor inválido: {iss}. Esperado {GOOGLE_ISSUERS}.")

    aud = payload.get("aud")
    if aud != client_id:
        raise ValueError(f"Audiencia inválida: {aud}. Esperado {client_id}.")

    now = time.time()
    exp = payload.get("exp", 0)
    if exp <= now:
        raise ValueError(f"id_token expirado: exp={exp}, now={int(now)}.")

    if not payload.get("email_verified", False):
        raise ValueError("El correo en Google no está marcado como verificado (email_verified=false).")

    email = payload.get("email", "").strip().lower()
    if not email:
        raise ValueError("id_token no contiene correo electrónico.")

    payload["email"] = email
    return payload


# ---------------------------------------------------------------------------
# Intercambio de código por tokens con Google
# ---------------------------------------------------------------------------

async def exchange_code_for_tokens(
    client: httpx.AsyncClient,
    code: str,
    verifier: str,
    redirect_uri: str,
    client_id: str,
    client_secret: str,
) -> dict[str, Any]:
    """Intercambia el authorization_code por tokens en https://oauth2.googleapis.com/token."""
    payload = {
        "grant_type": "authorization_code",
        "code": code,
        "code_verifier": verifier,
        "redirect_uri": redirect_uri,
        "client_id": client_id,
        "client_secret": client_secret,
    }
    resp = await client.post(GOOGLE_TOKEN_URL, data=payload, timeout=15.0)
    if resp.status_code != 200:
        raise ValueError(f"Error en intercambio de tokens con Google: status={resp.status_code}, body={resp.text}")
    return resp.json()


# ---------------------------------------------------------------------------
# Token de Sesión ZAVEN (JWT HS256) emitido en Cookie HttpOnly
# ---------------------------------------------------------------------------

def create_session_token(
    email: str,
    session_secret: str,
    expires_in_seconds: int = SESSION_TTL_SECONDS,
    role: Literal["admin", "marketing"] = "admin",
) -> tuple[str, int]:
    """Emite un JWT HS256 firmado para la cookie zaven_admin_session. Retorna (token, expires_at)."""
    now = int(time.time())
    expires_at = now + expires_in_seconds
    norm_email = email.strip().lower()

    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": norm_email,
        "actor": f"google:{norm_email}",
        "role": role,
        "iat": now,
        "exp": expires_at,
    }

    header_b64 = b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")

    sig = hmac.new(session_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    sig_b64 = b64url_encode(sig)

    token = f"{header_b64}.{payload_b64}.{sig_b64}"
    return token, expires_at


def verify_session_token(token: str, session_secret: str) -> dict[str, Any] | None:
    """Valida la firma y expiración del JWT de sesión de ZAVEN. Retorna claims o None."""
    if not token or token.count(".") != 2:
        return None

    header_b64, payload_b64, sig_b64 = token.split(".")
    try:
        header = json.loads(b64url_decode(header_b64).decode("utf-8"))
        payload = json.loads(b64url_decode(payload_b64).decode("utf-8"))
        sig = b64url_decode(sig_b64)
    except Exception:
        return None

    if header.get("alg") != "HS256":
        return None

    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(session_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()

    if not hmac.compare_digest(sig, expected_sig):
        return None

    now = time.time()
    if payload.get("exp", 0) <= now:
        return None

    return payload


# ---------------------------------------------------------------------------
# Filtro de Autorización: Lista Blanca
# ---------------------------------------------------------------------------

def is_authorized_admin(email: str, allowed_emails: set[str], allowed_domain: str) -> bool:
    """Verifica si el correo normalizado figura en allowed_emails o pertenece a allowed_domain."""
    norm_email = email.strip().lower()
    if not norm_email:
        return False
    if norm_email in allowed_emails:
        return True
    if allowed_domain:
        parts = norm_email.split("@")
        if len(parts) == 2 and parts[1] == allowed_domain.strip().lower():
            return True
    return False


def resolve_operator_role(
    email: str,
    admin_emails: set[str],
    marketing_emails: set[str],
    allowed_domain: str,
) -> Literal["admin", "marketing"] | None:
    """Resuelve el rol efectivo del operador de forma fail-closed (FR-001 · T050).

    Reglas:
    - Si `allowed_domain` está configurado, exige que el correo pertenezca a ese dominio (compuerta obligatoria).
    - Determina el rol estrictamente por listas blancas explícitas: `admin_emails` → 'admin' (precedencia),
      `marketing_emails` → 'marketing'.
    - Solo si ambas listas explícitas están vacías y `allowed_domain` está configurado, otorga 'admin' al dominio.
    - En cualquier otro caso → None (acceso denegado).
    """
    norm_email = email.strip().lower()
    if not norm_email or "@" not in norm_email:
        return None
    norm_domain = allowed_domain.strip().lower()
    if norm_domain:
        parts = norm_email.split("@")
        if len(parts) != 2 or parts[1] != norm_domain:
            return None
    if norm_email in admin_emails:
        return "admin"
    if norm_email in marketing_emails:
        return "marketing"
    if norm_domain and not admin_emails and not marketing_emails:
        return "admin"
    return None
