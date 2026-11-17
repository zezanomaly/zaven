# 03 · Convenciones de nomenclatura (entregable 3)

Las convenciones se verifican automáticamente (auditoría A4, `scripts/audit_schema.sh`). Una convención que no se comprueba termina siendo una sugerencia.

## 1. Reglas generales

| Elemento | Convención | Ejemplo |
|---|---|---|
| Idioma de identificadores | Inglés, `snake_case`, minúsculas, sin acentos ni comillas | `product_variants` |
| Idioma de comentarios y documentación | Español (`COMMENT ON` en cada tabla, columna, vista y función) | |
| Esquemas | Singular por dominio | `zaven`, `audit` |
| Tablas | Plural | `products`, `leads` |
| Tablas de referencia | Plural, sin prefijo | `sizes`, `colors` |
| Columna PK | `id` | `products.id` |
| Columna FK | `<entidad singular>_id` | `collection_id` |
| Booleanos | Prefijo `is_` o `has_` | `is_decorative` |
| Fechas y horas | Sufijo `_at` (instante) o `_on` (fecha) | `created_at`, `launch_at` |
| Dinero | Sufijo de unidad | `price_cop` |
| Hash | Sufijo `_hash` | `confirmation_token_hash` |
| Columnas técnicas | `created_at`, `updated_at` en toda tabla mutable | |
| Parámetros de función | Prefijo `p_` | `p_token_hash` |
| Identificador público | `public_id uuid` solo donde se expone fuera | `leads.public_id` |

## 2. Objetos con prefijo

| Objeto | Patrón | Ejemplo |
|---|---|---|
| Clave primaria | `pk_<tabla>` | `pk_products` |
| Clave foránea | `fk_<tabla>_<columna>` | `fk_products_collection_id` |
| Único | `uq_<tabla>_<columnas>` | `uq_leads_email` |
| Índice único (parcial o sobre expresión) | `ux_<tabla>_<descripción>` | `ux_product_media_cover_per_color` |
| Índice no único | `ix_<tabla>_<columnas>` | `ix_inventory_movements_variant_id_created_at` |
| Check | `ck_<tabla>_<regla>` | `ck_products_published_requires_datasheet` |
| Trigger | `trg_<tabla>_<before\|after>_<evento>_<propósito>` | `trg_products_before_update_set_updated_at` |
| Trigger de restricción diferido | `ctg_<tabla>_<regla>` | `ctg_products_published_integrity` |
| Función de trigger | `tg_<propósito>` | `tg_prevent_mutation`, `tg_set_updated_at` |
| Función de negocio | verbo en infinitivo | `register_lead`, `confirm_subscription` |
| Vista interna | `v_<nombre>` | `v_live_products` |
| Vista pública | `v_public_<nombre>` | `v_public_products` |
| Vista administrativa | `v_admin_<nombre>` | `v_admin_inventory` |
| Vista analítica | `v_analytics_<nombre>` | `v_analytics_subscriptions_daily` |
| Rol de grupo | `zaven_<función>` | `zaven_web` |

## 3. Migraciones y archivos

| Elemento | Convención |
|---|---|
| Migración | `NNNN_descripcion_breve.up.sql` y `.down.sql` con número de cuatro dígitos consecutivo |
| Prueba | `NN_tema.sql` en `db/tests/` |
| Consulta catalogada | `-- name: QNN_descripcion` con cabeceras `purpose`, `role`, `params`, `example`, `indexes` |
| Diagrama | `diagrams/<nivel>.mmd` |

## 4. Justificación de decisiones no obvias

- **Inglés en identificadores, español en comentarios.** El código y las herramientas del ecosistema están en inglés; la documentación la leerá el equipo en español. Mezclar idiomas dentro de los identificadores es lo que genera inconsistencias.
- **Plural en tablas.** Una tabla es un conjunto; `products` se lee en SQL como "de los productos". Se mantiene sin excepciones.
- **Prefijos de restricción y de índice.** El nombre aparece en errores de PostgreSQL y en la bitácora; un nombre generado automáticamente (`products_check1`) no dice qué regla se rompió. La aplicación puede traducir `ck_*` y `uq_*` a mensajes de usuario.
- **Sin prefijo de tipo en tablas (`tbl_`).** No aporta información y alarga cada consulta.
