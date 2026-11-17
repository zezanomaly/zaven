-- 0001_baseline
-- Esquemas, funciones utilitarias compartidas y comentarios de esquema.
-- Sin tablas: solo la base sobre la que se apoyan las demás migraciones.

CREATE SCHEMA zaven;
COMMENT ON SCHEMA zaven IS 'Dominio de ZAVEN: catálogo, inventario y captación de interesados.';

CREATE SCHEMA audit;
COMMENT ON SCHEMA audit IS 'Trazabilidad de cambios de datos. Solo se escribe vía triggers SECURITY DEFINER.';

-- Actor responsable de un cambio. El backend declara la identidad del operador
-- al inicio de cada transacción con:  SET LOCAL zaven.actor = '<id-externo>';
-- Si no la declara, se usa el usuario de la sesión de base de datos.
CREATE FUNCTION zaven.current_actor() RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE
AS $$
  SELECT COALESCE(NULLIF(current_setting('zaven.actor', true), ''), session_user::text)
$$;
COMMENT ON FUNCTION zaven.current_actor() IS
  'Identidad del autor de un cambio: setting zaven.actor o, en su defecto, session_user.';

-- Mantiene updated_at. now() es el inicio de la transacción: todas las filas
-- tocadas en una misma transacción comparten marca temporal.
CREATE FUNCTION zaven.tg_set_updated_at() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;
COMMENT ON FUNCTION zaven.tg_set_updated_at() IS 'Trigger BEFORE UPDATE: actualiza updated_at.';

-- Tablas de solo inserción (libros de movimientos, auditoría).
CREATE FUNCTION zaven.tg_prevent_mutation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% on %.% is not allowed: table is append-only', TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END
$$;
COMMENT ON FUNCTION zaven.tg_prevent_mutation() IS 'Trigger BEFORE UPDATE/DELETE/TRUNCATE: bloquea la mutación de tablas append-only.';

-- Columnas inmutables. Uso:  EXECUTE FUNCTION zaven.tg_immutable_columns('code','sku')
-- Se compara vía jsonb para que la función sirva a cualquier tabla.
CREATE FUNCTION zaven.tg_immutable_columns() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_col text;
  v_old jsonb := to_jsonb(OLD);
  v_new jsonb := to_jsonb(NEW);
BEGIN
  FOREACH v_col IN ARRAY TG_ARGV LOOP
    IF v_old -> v_col IS DISTINCT FROM v_new -> v_col THEN
      RAISE EXCEPTION 'column %.% is immutable', TG_TABLE_NAME, v_col
        USING ERRCODE = 'restrict_violation',
              HINT = 'Create a new row instead of changing its identity.';
    END IF;
  END LOOP;
  RETURN NEW;
END
$$;
COMMENT ON FUNCTION zaven.tg_immutable_columns() IS
  'Trigger BEFORE UPDATE: rechaza cambios en las columnas listadas como argumentos.';
