-- Estadísticas del panel administrativo. Rol zaven_analyst (sin datos personales).

-- name: Q20_subscriptions_daily_trend
-- purpose: Altas por día (hora de Colombia) en los últimos 30 días, acumulado y media móvil de 7 días.
--          generate_series rellena los días sin altas con 0 para que la serie sea continua.
-- role: zaven_analyst
-- params: text
-- example: launch_notification
-- indexes: sobre la vista agregada se usa el recorrido de subscriptions; ver docs/07 (ix_subscriptions_created_at descartado/justificado)
WITH days AS (
  SELECT d::date AS day
    FROM generate_series((now() AT TIME ZONE 'America/Bogota')::date - 29,
                         (now() AT TIME ZONE 'America/Bogota')::date, interval '1 day') d
), daily AS (
  SELECT day, sum(subscriptions_created) AS n
    FROM zaven.v_analytics_subscriptions_daily
   WHERE purpose = $1
   GROUP BY day
)
SELECT d.day,
       COALESCE(y.n, 0)                                                        AS new_subscriptions,
       sum(COALESCE(y.n, 0)) OVER (ORDER BY d.day)                             AS cumulative_in_window,
       round(avg(COALESCE(y.n, 0)) OVER (ORDER BY d.day ROWS 6 PRECEDING), 1)  AS moving_avg_7d
  FROM days d LEFT JOIN daily y USING (day)
 ORDER BY d.day;

-- name: Q21_source_ranking
-- purpose: Qué punto de captura rinde más: altas, tasa de activación y cuota sobre el total (RANK + ventana).
-- role: zaven_analyst
-- params:
-- example:
-- indexes: ninguno específico (agregación completa)
SELECT capture_source,
       sum(subscriptions_created)                                                    AS signups,
       sum(currently_active)                                                         AS active,
       round(100.0 * sum(currently_active) / NULLIF(sum(subscriptions_created), 0), 1) AS activation_pct,
       round(100.0 * sum(subscriptions_created) / sum(sum(subscriptions_created)) OVER (), 1) AS share_pct,
       rank() OVER (ORDER BY sum(subscriptions_created) DESC)                        AS rank
  FROM zaven.v_analytics_subscriptions_daily
 GROUP BY capture_source
 ORDER BY rank;

-- name: Q22_stock_coverage_by_product
-- purpose: Cobertura de tallas: cuántas variantes activas tiene cada pieza y cuántas están disponibles.
-- role: zaven_analyst
-- params:
-- example:
-- indexes: ninguno específico
SELECT product_code, product_name,
       count(*)                                           AS active_variants,
       count(*) FILTER (WHERE availability_status <> 'sold_out') AS sellable_variants,
       sum(on_hand)                                       AS units
  FROM zaven.v_admin_inventory
 WHERE is_active
 GROUP BY product_code, product_name
 ORDER BY units;
