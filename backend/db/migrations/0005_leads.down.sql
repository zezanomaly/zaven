-- Reversión de 0005_leads (solo entornos no productivos; destruye datos personales)
DROP FUNCTION IF EXISTS zaven.anonymize_lead(bigint);
DROP FUNCTION IF EXISTS zaven.unsubscribe_lead(uuid);
DROP FUNCTION IF EXISTS zaven.confirm_subscription(bytea);
DROP FUNCTION IF EXISTS zaven.register_lead(text, text, text, text, text, text, bytea, interval);
DROP TABLE IF EXISTS zaven.subscriptions;
DROP TABLE IF EXISTS zaven.leads;
