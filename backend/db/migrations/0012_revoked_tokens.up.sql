-- 0012_revoked_tokens.up.sql
-- Creación de tabla para revocación de sesiones del lado servidor (ZAV-SEC-04)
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
-- zaven_admin puede consultar, insertar y eliminar (purgar) revocaciones
GRANT SELECT, INSERT, DELETE ON zaven.revoked_tokens TO zaven_admin;
-- zaven_web no requiere acceso a tokens administrativos
REVOKE ALL ON zaven.revoked_tokens FROM zaven_web;
