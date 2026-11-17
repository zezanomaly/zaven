-- 0012_revoked_tokens.down.sql
-- Reversión de la tabla de revocación de sesiones del lado servidor

SET search_path = zaven, pg_temp;

DROP TABLE IF EXISTS zaven.revoked_tokens CASCADE;
