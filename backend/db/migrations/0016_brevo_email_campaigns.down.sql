-- 0016_brevo_email_campaigns.down.sql
-- Reversión limpia para entornos dev/test de la migración 0016_brevo_email_campaigns.

SET search_path = zaven, pg_temp;

DROP FUNCTION IF EXISTS zaven.mark_lead_bounced(uuid);
DROP TABLE IF EXISTS zaven.marketing_audit_events;
DROP TABLE IF EXISTS zaven.brevo_propagation_outbox;
DROP TABLE IF EXISTS zaven.brevo_sync_runs;
DROP TABLE IF EXISTS zaven.email_campaigns;
