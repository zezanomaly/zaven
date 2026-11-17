-- =============================================================================
-- VOLUMEN SINTÉTICO PARA EVIDENCIA DE ÍNDICES. NO USAR EN PRODUCCIÓN.
-- Genera N interesados con suscripciones repartidas en 90 días y fuentes
-- variadas. Los triggers de auditoría se ejecutan (también se pobla change_log).
--   PGOPTIONS="-c zaven.allow_dev_seed=on" psql -v n=100000 -f db/seeds/bench_data.sql
-- Requiere dev_sample_data.sql (colección 'muestra-proxima').
-- =============================================================================
DO $$ BEGIN
  IF current_setting('zaven.allow_dev_seed', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Bloqueado: defina zaven.allow_dev_seed=on (solo desarrollo)';
  END IF;
END $$;

\if :{?n}
\else
  \set n 100000
\endif

-- 5 colecciones adicionales (publicadas, futuras) para repartir las suscripciones
INSERT INTO zaven.collections (slug, name, status, launch_at)
SELECT 'bench-c' || i, 'BENCH colección ' || i, 'published', now() + (i || ' months')::interval
  FROM generate_series(1, 5) i ON CONFLICT (slug) DO NOTHING;

INSERT INTO zaven.leads (email, full_name, created_at, updated_at)
SELECT 'bench.' || i || '@example.com', 'Bench ' || i,
       now() - (random() * interval '90 days'), now()
  FROM generate_series(1, :n) i;

INSERT INTO zaven.subscriptions (lead_id, purpose, collection_id, status, capture_source,
                                 consent_given_at, consent_policy_version, confirmed_at, unsubscribed_at, created_at)
SELECT l.id, 'launch_notification', c.id, st.status, (ARRAY['hero_form','footer_form','popup_form','landing_footer'])[1 + (l.id % 4)::int],
       l.created_at, 'bench-v1',
       CASE WHEN st.status IN ('active','unsubscribed') THEN l.created_at END,
       CASE WHEN st.status = 'unsubscribed' THEN l.created_at + interval '1 day' END,
       l.created_at
  FROM zaven.leads l
  CROSS JOIN LATERAL (SELECT id FROM zaven.collections
                       WHERE slug IN ('muestra-proxima','bench-c1','bench-c2','bench-c3','bench-c4','bench-c5')
                       ORDER BY slug OFFSET (l.id % 6)::int LIMIT 1) c
  CROSS JOIN LATERAL (SELECT CASE WHEN l.id % 10 < 7 THEN 'active' WHEN l.id % 10 < 9 THEN 'unsubscribed' ELSE 'bounced' END AS status) st
 WHERE l.email LIKE 'bench.%';

-- 50 000 movimientos de inventario sobre las variantes de muestra
INSERT INTO zaven.inventory_movements (variant_id, quantity_delta, reason, created_at)
SELECT v.id, 1, 'restock', now() - (random() * interval '180 days')
  FROM (SELECT id FROM zaven.product_variants ORDER BY id) v, generate_series(1, 1250);

ANALYZE zaven.leads; ANALYZE zaven.subscriptions; ANALYZE audit.change_log; ANALYZE zaven.inventory_movements;
