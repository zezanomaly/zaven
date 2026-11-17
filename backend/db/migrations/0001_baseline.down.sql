-- Reversión de 0001_baseline (solo entornos no productivos)
DROP FUNCTION IF EXISTS zaven.tg_immutable_columns();
DROP FUNCTION IF EXISTS zaven.tg_prevent_mutation();
DROP FUNCTION IF EXISTS zaven.tg_set_updated_at();
DROP FUNCTION IF EXISTS zaven.current_actor();
DROP SCHEMA IF EXISTS audit;
DROP SCHEMA IF EXISTS zaven;
