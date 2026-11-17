# 08 · Consultas SQL principales (entregable 9)

Las consultas están en `db/queries/*.sql`, una por bloque con cabecera de metadatos (`name`, `purpose`, `role`, `params`, `example`, `indexes`). Se ejecutan en CI con el rol indicado (`scripts/run_queries.py`), de modo que una consulta que dependa de un privilegio no concedido falla en la verificación, no en producción. `--explain` muestra el plan.

## 1. Catálogo

| ID | Consulta | Rol | Archivo | Apoyo |
|---|---|---|---|---|
| Q01 | Colecciones publicadas | `zaven_web` | public.sql | `v_public_collections` |
| Q02 | Piezas de una colección | `zaven_web` | public.sql | `v_public_products` |
| Q03 | Variantes de una pieza (con disponibilidad) | `zaven_web` | public.sql | `v_public_variants` |
| Q04 | Imágenes de una pieza | `zaven_web` | public.sql | `v_public_product_media` |
| Q05 | Guía de tallas de una pieza | `zaven_web` | public.sql | `v_public_size_chart` |
| Q06 | Búsqueda con filtros opcionales (texto sin tildes, colección, talla disponible, corte, precio) | `zaven_web` | public.sql | `v_public_products`, sin índice propio |
| Q07 | Alta de interesado | `zaven_web` | public.sql | `register_lead` |
| Q08 | Confirmación de suscripción | `zaven_web` | public.sql | `confirm_subscription`, `ux_subscriptions_confirmation_token_hash` |
| Q10 | Lista de envío del lanzamiento (con correos) | `zaven_admin` | admin.sql | `ix_subscriptions_collection_id_active` |
| Q11 | Disponibilidad por SKU | `zaven_admin` | admin.sql | `uq_product_variants_sku` |
| Q12 | Stock bajo y agotados | `zaven_admin` | admin.sql | `v_admin_inventory` |
| Q13 | Valor del inventario por colección | `zaven_admin` | admin.sql | |
| Q14 | Piezas que no están listas para publicar | `zaven_admin` | admin.sql | `v_admin_product_readiness` |
| Q15 | Libro mayor de una variante con saldo corriente | `zaven_admin` | admin.sql | `ix_inventory_movements_variant_id_created_at` |
| Q16 | Incidencias de integridad | `zaven_admin` | admin.sql | `v_admin_integrity_issues` |
| Q20 | Tendencia diaria de suscripciones | `zaven_analyst` | analytics.sql | `v_analytics_subscriptions_daily` |
| Q21 | Ranking de orígenes de captura | `zaven_analyst` | analytics.sql | |
| Q22 | Cobertura de stock por pieza | `zaven_analyst` | analytics.sql | |
| Q30 | Historial de una fila | `zaven_admin` | audit.sql | `ix_change_log_table_name_record_id_changed_at` |
| Q31 | Línea de tiempo de precios de una pieza | `zaven_admin` | audit.sql | idem |
| Q32 | Actividad por actor en un periodo | `zaven_admin` | audit.sql | `ix_change_log_changed_at` |
| Q33 | Cambios de una transacción | `zaven_admin` | audit.sql | Sin índice a propósito (ver docs/07) |
| Q34 | Revisión de eliminaciones | `zaven_admin` | audit.sql | |

Total: 23 bloques de consulta (8 públicos, 7 administrativos, 3 analíticos, 5 de auditoría), más las funciones de escritura. Q06 recorre el catálogo completo a propósito (menos de 200 piezas); no tiene índice específico.

## 2. Reglas de escritura de consultas

- Parámetros posicionales (`$1`): nunca se concatena texto. Es la defensa contra inyección SQL y la forma en que los drivers preparan sentencias.
- Se listan columnas, no `SELECT *`: el contrato no cambia al añadir columnas.
- La web pública no usa nunca tablas: solo `v_public_*` y funciones.
- Toda consulta paginable lleva `ORDER BY` determinista; la paginación por desplazamiento (`OFFSET`) se acepta con los volúmenes de v1; para listas grandes se debe pasar a paginación por clave.

## 3. Contrato para el frontend (fase siguiente)

| Necesidad de la landing | Se obtiene con |
|---|---|
| Listar colecciones y ver su portada | Q01 |
| Mostrar una colección con sus piezas | Q02 |
| Ficha de pieza: variantes, disponibilidad, imágenes, guía de tallas | Q03, Q04, Q05 |
| Formulario "avísame" | `register_lead` (Q07) |
| Enlace del correo de confirmación | `confirm_subscription` (Q08) |
| Enlace de baja en cada correo | `unsubscribe_lead(public_id)` |

El frontend no necesita conocer ninguna tabla.

## 4. Operaciones de escritura administrativas

| Operación | Vía |
|---|---|
| Crear y editar catálogo | DML directo permitido a `zaven_admin` sobre tablas de catálogo; las reglas las imponen restricciones y triggers |
| Mover inventario | `INSERT` en `inventory_movements` (único camino; `on_hand` no se escribe) |
| Baja de un interesado | `unsubscribe_lead` |
| Supresión de datos personales | `anonymize_lead` |
| Ajustar umbral de stock bajo | `UPDATE (low_stock_threshold)` en `inventory_levels` |
