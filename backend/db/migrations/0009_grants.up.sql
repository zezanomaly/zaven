-- 0009_grants
-- Matriz de privilegios (mínimo privilegio). Requiere los roles de
-- db/bootstrap/00_roles.sql. Convención: toda migración futura que cree objetos
-- debe incluir sus GRANT/REVOKE en el mismo archivo.

-- Nada por defecto: ni PUBLIC ni los roles de aplicación heredan privilegios.
REVOKE ALL ON SCHEMA zaven FROM PUBLIC;
REVOKE ALL ON SCHEMA audit FROM PUBLIC;
REVOKE ALL ON ALL TABLES    IN SCHEMA zaven, audit FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA zaven, audit FROM PUBLIC;

GRANT USAGE ON SCHEMA zaven TO zaven_web, zaven_admin, zaven_analyst;
GRANT USAGE ON SCHEMA audit TO zaven_admin;

-- Las funciones puras/utilitarias son inocuas y las usan triggers y DEFAULTs
-- ejecutados con los privilegios del invocador.
GRANT EXECUTE ON FUNCTION
  zaven.current_actor(),
  zaven.build_sku(text, text, text),
  zaven.product_publication_issues(zaven.products)
TO zaven_web, zaven_admin, zaven_analyst;

-- ===================================================== zaven_web (API pública)
GRANT SELECT ON
  zaven.v_public_collections, zaven.v_public_products, zaven.v_public_variants,
  zaven.v_public_product_media, zaven.v_public_size_chart
TO zaven_web;
GRANT EXECUTE ON FUNCTION
  zaven.register_lead(text, text, text, text, text, text, bytea, interval),
  zaven.confirm_subscription(bytea),
  zaven.unsubscribe_lead(uuid)
TO zaven_web;

-- ======================================================= zaven_admin (backoffice)
-- Catálogo y contenido: DML completo. La integridad la protegen FKs y triggers.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  zaven.sizes, zaven.colors, zaven.fit_types, zaven.print_techniques,
  zaven.media_assets, zaven.collections, zaven.size_charts, zaven.size_chart_measurements,
  zaven.products, zaven.product_variants, zaven.product_media
TO zaven_admin;
-- Inventario: el stock solo cambia insertando movimientos.
GRANT SELECT ON zaven.inventory_levels TO zaven_admin;
GRANT UPDATE (low_stock_threshold) ON zaven.inventory_levels TO zaven_admin;
GRANT SELECT, INSERT ON zaven.inventory_movements TO zaven_admin;
-- Datos personales: lectura; escritura solo mediante funciones.
GRANT SELECT ON zaven.leads, zaven.subscriptions TO zaven_admin;
GRANT EXECUTE ON FUNCTION zaven.anonymize_lead(bigint), zaven.unsubscribe_lead(uuid) TO zaven_admin;
GRANT SELECT ON audit.change_log TO zaven_admin;
GRANT SELECT ON
  zaven.v_public_collections, zaven.v_public_products, zaven.v_public_variants,
  zaven.v_public_product_media, zaven.v_public_size_chart,
  zaven.v_admin_inventory, zaven.v_admin_product_readiness, zaven.v_admin_integrity_issues,
  zaven.v_analytics_subscriptions_daily
TO zaven_admin;

-- ====================================================== zaven_analyst (BI, sin PII)
GRANT SELECT ON
  zaven.v_admin_inventory, zaven.v_analytics_subscriptions_daily,
  zaven.v_public_collections, zaven.v_public_products
TO zaven_analyst;
