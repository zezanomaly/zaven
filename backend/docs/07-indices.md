# 07 · Política de índices (entregable 8)

## 1. Política

1. Todo índice debe justificarse por una consulta catalogada (`db/queries/*.sql`, cabecera `indexes:`) o por una restricción de integridad.
2. Las restricciones PK y UNIQUE ya crean índice; no se duplican (la auditoría A3 detecta prefijos redundantes).
3. Toda FK lleva índice cuyo prefijo sean sus columnas, salvo omisión documentada en la tabla de la sección 3 (auditoría A2).
4. Un índice adicional se acepta solo con evidencia: `EXPLAIN (ANALYZE)` con y sin él sobre volumen realista (`scripts/bench_indexes.py`).
5. Cada índice cuesta escritura, espacio y mantenimiento. Con el volumen esperado (`docs/01` §4), la ausencia de índice es la opción por defecto.

## 2. Índices adicionales existentes (no derivados de PK o UNIQUE de columnas)

| Índice | Tabla | Sirve a | Evidencia |
|---|---|---|---|
| `ix_subscriptions_collection_id_active` (parcial, `status = 'active'`) | `subscriptions` | Q10 lista de envío de una colección | 28,95 ms a 19,39 ms con 100 000 suscripciones |
| `ix_inventory_movements_variant_id_created_at` | `inventory_movements` | Q15 historial de una variante; también soporta la FK | 3,22 ms a 1,22 ms con 50 000 movimientos |
| `ix_change_log_table_name_record_id_changed_at` | `audit.change_log` | Q30 historial de una fila | 35,29 ms a 0,05 ms con 200 000 filas |
| `ix_change_log_changed_at` | `audit.change_log` | Q32 actividad reciente | 32,03 ms a 0,65 ms para el último día |
| `ux_subscriptions_confirmation_token_hash` (parcial, token no nulo) | `subscriptions` | Q08 confirmación por token | 9,35 ms a 0,03 ms; además garantiza unicidad |
| `ux_product_media_cover_per_color` (parcial, `role = 'cover'`) | `product_media` | Regla R-08 | Integridad, no rendimiento |

Fuente: `docs/evidencia-indices.txt`, generado por `scripts/bench_indexes.py`. Las cifras dependen de la máquina de prueba; lo que se conserva es el orden de magnitud y el plan elegido.

### Decisión B-tree frente a BRIN en la bitácora

Se comparó BRIN (más pequeño) con B-tree sobre una copia ordenada cronológicamente, que es el caso real de una bitácora de solo inserción. Resultado para los últimos 1, 7 y 30 días: B-tree 0,65, 4,40 y 18,56 ms; BRIN 1,34, 6,09 y 24,59 ms. Se conserva B-tree: el ahorro de espacio de BRIN no compensa hoy. Un primer experimento con fechas aleatorias favoreció al B-tree por una razón errónea (BRIN necesita correlación física); se repitió con datos ordenados para que la comparación fuera justa. Reevaluar BRIN cuando la bitácora supere unos 10 millones de filas.

## 3. Claves foráneas sin índice (omisiones documentadas)

El índice en una FK solo sirve para (a) borrar o actualizar la fila padre sin recorrer la tabla hija y (b) unir desde el padre. En tablas de decenas de filas, ambos casos son irrelevantes.

| FK | Motivo de la omisión | Revisar si |
|---|---|---|
| `fk_collections_cover_media_id`, `..._cover_mobile_media_id` | Decenas de colecciones; el borrado de imágenes es excepcional | Más de unos miles de colecciones |
| `fk_products_fit_type_id`, `fk_products_print_technique_id`, `fk_products_size_chart_id` | Diccionarios de pocas filas; sin borrados | Se permitan borrados frecuentes |
| `fk_product_variants_color_id`, `fk_product_variants_size_id`, `fk_product_media_color_id`, `fk_size_chart_measurements_size_id` | Diccionarios de pocas filas; sin borrados | Idem |
| `fk_product_media_media_asset_id` | Borrado de imágenes excepcional | `product_media` supere 50 000 filas |
| `fk_subscriptions_collection_id` | Cubierto parcialmente por `ix_subscriptions_collection_id_active` | Se borren colecciones con suscripciones (no ocurre: RESTRICT) |

La lista vive en `db/audit/schema_audit.sql` (`allow_fk_without_index`); añadir una omisión exige editar ese archivo y la tabla anterior, por lo que queda en revisión de código.

## 4. Candidatos evaluados y descartados

Se crearon dentro de una transacción revertida y se midieron.

| Candidato | Consulta | Sin / con | Decisión |
|---|---|---|---|
| `ix_leads_created_at` | Leads de los últimos 30 días | 17,29 / 3,13 ms | Descartado: consulta de analítica ocasional, 17 ms aceptables |
| `ix_subscriptions_created_at` | Altas de los últimos 30 días | 21,43 / 3,32 ms | Descartado: la vista agregada diaria cubre el caso |
| `ix_audit_transaction_id` | Cambios de una transacción (Q33) | 53,23 / 0,04 ms | Descartado hoy: consulta forense rara. **Es el candidato con mejor relación beneficio/coste; crearlo si Q33 pasa a uso operativo** |

## 5. Criterios para crear índices en el futuro

| Señal | Acción |
|---|---|
| Una consulta catalogada supera 100 ms en producción con datos reales | Medir con y sin índice; crear si mejora un orden de magnitud |
| `pg_stat_statements` muestra una consulta frecuente con Seq Scan sobre tabla grande | Evaluar índice |
| Un índice tiene cero usos (`pg_stat_user_indexes.idx_scan = 0`) tras un ciclo de negocio completo (incluido un lanzamiento) | Candidato a eliminar |
| La auditoría A2 o A3 emite aviso | Resolver: crear, documentar o eliminar |

Creación en producción: `CREATE INDEX CONCURRENTLY` en una migración propia no transaccional (ver `docs/09` §6).
