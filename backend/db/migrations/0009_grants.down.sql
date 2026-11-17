-- Reversión de 0009_grants
REVOKE ALL ON ALL TABLES    IN SCHEMA zaven, audit FROM zaven_web, zaven_admin, zaven_analyst;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA zaven, audit FROM zaven_web, zaven_admin, zaven_analyst;
REVOKE ALL ON SCHEMA zaven FROM zaven_web, zaven_admin, zaven_analyst;
REVOKE ALL ON SCHEMA audit FROM zaven_admin;
-- Nota: los privilegios por defecto de PUBLIC sobre funciones se restablecen a los
-- predeterminados del motor (EXECUTE para PUBLIC).
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA zaven, audit TO PUBLIC;
