# Data Model: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Feature**: [spec.md](./spec.md) | **Branch**: `024-security-audit-remediation` | **Date**: 2026-11-09

---

## 1. Entidades de Dominio

### 1.1 `RevokedToken` (Sesión Revocada)
Representa un token JWT administrativo revocado explícitamente en el servidor tras la invocación de `/auth/logout`.

- **Atributos**:
  - `session_id_hash` (`text`, Primary Key): Hash SHA-256 en formato hexadecimal del token de sesión o identificador único de sesión. Longitud fija de 64 caracteres.
  - `actor` (`text`, NOT NULL): Identificador de auditoría del operador que cerró sesión (ej. `google:admin@zaven.co`).
  - `revoked_at` (`timestamptz`, NOT NULL): Marca temporal exacta en la que se registró la revocación en el servidor (UTC).
  - `expires_at` (`timestamptz`, NOT NULL): Fecha y hora en la que el token expira cronológicamente (máximo 30 días desde su emisión). Utilizado para la depuración automática de registros.

- **Reglas de Validación**:
  - `session_id_hash` debe ser un hash SHA-256 válido (`^[a-f0-9]{64}$`).
  - `expires_at` > `revoked_at`.
  - Capacidad máxima: Límite duro de 100,000 registros activos en la tabla (circuit breaker).

- **Ciclo de Vida / Transición de Estados**:
  ```text
  [Token Activo] ───(POST /auth/logout)───> [Token Revocado en zaven.revoked_tokens]
                                                      │
                                                      └───(clock_timestamp > expires_at)───> [Depuración / Eliminación Física]
  ```

---

### 1.2 `MediaAssetConfinement` (Control de Confinamiento de Medios)
Representa la clave y contexto de validación de un archivo multimedia servido o almacenado en la plataforma.

- **Atributos**:
  - `storage_key` (`str`): Identificador relativo dentro del contenedor de almacenamiento.
  - `canonical_path` (`Path`): Ruta absoluta normalizada resuelta mediante `realpath`.
  - `mime_type` (`str`): Tipo MIME detectado por magic bytes.
  - `checksum_sha256` (`str`): Hash SHA-256 del contenido binario para detección de colisiones.
  - `size_bytes` (`int`): Tamaño del archivo en bytes (máximo 10,485,760 bytes = 10 MB).

- **Reglas de Validación**:
  - `storage_key` debe coincidir con `^[a-z0-9._-]+(\/[a-z0-9._-]+)*$`, máx 255 caracteres.
  - Prohibición de secuencias `..`, prefijos `/` o `\`, y caracteres de unidad `^[a-zA-Z]:`.
  - Confinamiento estricto: `canonical_path` DEBE tener como prefijo común el directorio base del contenedor `settings.uploads_dir`.
  - Colisión de contenido: Si `storage_key` ya existe y su `checksum_sha256` difiere, rechazar con HTTP 409 `storage_key_conflict`.

---

### 1.3 `NetworkRequestContext` (Contexto de Red y Rate Limiting)
Representa los metadatos de conexión evaluados para determinar la identidad confiable del cliente y los contadores de cuota.

- **Atributos**:
  - `transport_ip` (`ip_address`): Dirección IP de la conexión directa (`request.client.host`).
  - `is_proxy_trusted` (`bool`): `True` si `transport_ip` pertenece a una de las redes declaradas en `ZAVEN_TRUSTED_PROXIES`.
  - `client_ip` (`str`): Dirección IP resultante del algoritmo de inspección derecha-izquierda en cabeceras de reenvío.
  - `rate_limit_surface` (`str`): Superficie solicitada (`auth_login`, `auth_logout`, `media_read`, `media_write`, `admin_api`, `public_api`, `general_api`).

---

## 2. Esquema Físico de Base de Datos (PostgreSQL 16)

### Migración: `backend/db/0012_revoked_tokens.up.sql`

```sql
-- Migración 0012: Creación de tabla para revocación de sesiones del lado servidor
-- Conforme a la Constitución ZAVEN (Art. I, IV y V)

SET search_path = zaven, pg_temp;

CREATE TABLE IF NOT EXISTS zaven.revoked_tokens (
    session_id_hash text NOT NULL,
    actor           text NOT NULL,
    revoked_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
    expires_at      timestamptz NOT NULL,
    CONSTRAINT pk_revoked_tokens PRIMARY KEY (session_id_hash),
    CONSTRAINT ck_revoked_tokens_hash_length CHECK (length(session_id_hash) = 64),
    CONSTRAINT ck_revoked_tokens_expiration CHECK (expires_at > revoked_at)
);

-- Índice para optimizar la purga periódica por expiración cronológica
CREATE INDEX IF NOT EXISTS ix_revoked_tokens_expires_at ON zaven.revoked_tokens (expires_at);

COMMENT ON TABLE zaven.revoked_tokens IS 'Lista de revocación del lado servidor para tokens de sesión de operadores (ZAV-SEC-04).';
COMMENT ON COLUMN zaven.revoked_tokens.session_id_hash IS 'Digest SHA-256 en hexadecimal del token JWT de sesión invalidado.';
COMMENT ON COLUMN zaven.revoked_tokens.actor IS 'Identificador de auditoría del operador que cerró sesión (ej. google:admin@zaven.co).';
COMMENT ON COLUMN zaven.revoked_tokens.revoked_at IS 'Marca temporal exacta de la revocación en UTC.';
COMMENT ON COLUMN zaven.revoked_tokens.expires_at IS 'Momento de expiración del token original para purga automática.';

-- Permisos según el principio de mínimo privilegio:
-- zaven_admin puede consultar e insertar revocaciones
GRANT SELECT, INSERT, DELETE ON zaven.revoked_tokens TO zaven_admin;
-- zaven_web no requiere acceso a tokens administrativos
REVOKE ALL ON zaven.revoked_tokens FROM zaven_web;
```

### Migración: `backend/db/0012_revoked_tokens.down.sql`

```sql
SET search_path = zaven, pg_temp;

DROP TABLE IF EXISTS zaven.revoked_tokens CASCADE;
```

---

## 3. Modelos en Capa de Aplicación (Pydantic v2 `frozen=True`)

Conforme al Principio I de la Constitución (Value Objects inmutables):

```python
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class RevokedTokenRecord(BaseModel):
    """Registro inmutable de sesión revocada."""
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    session_id_hash: str = Field(..., pattern=r"^[a-f0-9]{64}$", description="SHA-256 del token")
    actor: str = Field(..., max_length=200, description="Identidad del operador google:email")
    revoked_at: datetime
    expires_at: datetime


class SecurityAuditEvent(BaseModel):
    """Evento estructurado de auditoría de seguridad para logs JSONL."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    timestamp: str
    event_type: str = "session_replay_attempt"
    session_id_hash: str
    ip_client: str
    user_agent: str
    endpoint: str
    reason: str = "revoked"
    severity: str = "high"


class MediaConfinementRule(BaseModel):
    """Reglas de confinamiento y validación de activo multimedia."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    storage_key: str = Field(..., max_length=255, pattern=r"^[a-z0-9._-]+(\/[a-z0-9._-]+)*$")
    max_size_bytes: int = 10_485_760
    allowed_mime_types: tuple[str, ...] = (
        "image/webp",
        "image/png",
        "image/jpeg",
        "image/avif",
        "image/svg+xml",
    )
```
