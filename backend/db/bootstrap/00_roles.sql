-- =============================================================================
-- ZAVEN · bootstrap de roles y base de datos
-- Se ejecuta UNA vez por entorno, con un rol con CREATEROLE/CREATEDB
-- (en servicios gestionados: desde el panel o con el rol administrador).
-- NO forma parte del historial de migraciones porque los roles son objetos de
-- clúster, no de la base de datos, y sus contraseñas no deben versionarse.
-- =============================================================================
-- Modelo de roles (mínimo privilegio):
--   zaven_owner    Propietario de los objetos. Lo usa SOLO el runner de migraciones.
--   zaven_web      Conjunto de privilegios de la API pública (lectura de vistas
--                  públicas + captura de leads vía funciones).
--   zaven_admin    Conjunto de privilegios del backoffice/CMS.
--   zaven_analyst  Conjunto de privilegios de solo lectura SIN datos personales.
-- Los roles zaven_web/admin/analyst son NOLOGIN (grupos de privilegios). Cada
-- servicio se conecta con su propio usuario LOGIN, miembro del grupo:
--   CREATE ROLE api_public LOGIN PASSWORD '<secreto>' IN ROLE zaven_web;
-- =============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_owner') THEN
    -- La contraseña se asigna fuera de este script (gestor de secretos).
    CREATE ROLE zaven_owner LOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_web') THEN
    CREATE ROLE zaven_web NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_admin') THEN
    CREATE ROLE zaven_admin NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zaven_analyst') THEN
    CREATE ROLE zaven_analyst NOLOGIN;
  END IF;
END
$$;

-- La base se crea fuera de un bloque DO (CREATE DATABASE no es transaccional):
--   CREATE DATABASE zaven OWNER zaven_owner ENCODING 'UTF8' TEMPLATE template0;
-- y a continuación, conectado a esa base:
--   REVOKE ALL ON DATABASE zaven FROM PUBLIC;
--   GRANT CONNECT ON DATABASE zaven TO zaven_web, zaven_admin, zaven_analyst;
--   ALTER ROLE zaven_web     IN DATABASE zaven SET search_path = zaven;
--   ALTER ROLE zaven_admin   IN DATABASE zaven SET search_path = zaven;
--   ALTER ROLE zaven_analyst IN DATABASE zaven SET search_path = zaven;
--   ALTER ROLE zaven_web     IN DATABASE zaven SET statement_timeout = '5s';
--   ALTER ROLE zaven_analyst IN DATABASE zaven SET statement_timeout = '30s';
