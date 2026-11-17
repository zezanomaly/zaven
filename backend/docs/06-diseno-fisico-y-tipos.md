# 06 · Diseño físico, tipos y DDL (entregables 4 y 7)

El DDL completo es el conjunto de migraciones `db/migrations/0001` a `0010` (`*.up.sql`). No existe un "schema.sql" aparte que pueda divergir: el esquema es lo que producen las migraciones, y `check_drift.sh` lo compara con `db/audit/expected_schema.json`. El detalle por columna está en `docs/diccionario-datos.md` (generado).

## 1. Estructura de las migraciones

| Migración | Contenido |
|---|---|
| 0001_baseline | Esquemas `zaven` y `audit`; `current_actor()`; triggers genéricos (`tg_set_updated_at`, `tg_prevent_mutation`, `tg_immutable_columns`) |
| 0002_reference_tables | `sizes`, `colors`, `fit_types`, `print_techniques` |
| 0003_catalog | `media_assets`, `collections`, `size_charts`, `size_chart_measurements`, `products`, `product_variants`, `product_media` |
| 0004_inventory | `inventory_levels`, `inventory_movements` y sus triggers |
| 0005_leads | `leads`, `subscriptions` y funciones de alta, confirmación, baja y anonimización |
| 0006_audit | `audit.change_log` y trigger genérico sobre 14 tablas |
| 0007_publication_integrity | Reglas de publicación entre tablas (constraint triggers diferidos) |
| 0008_views | Vistas internas, públicas, administrativas y analíticas |
| 0009_grants | Matriz de privilegios |
| 0010_reference_data | Tallas XS a XXL, cortes `regular` y `oversize`, técnicas `screen_print` y `dtf` |

Orden: estructura, integridad, auditoría, vistas, permisos, datos de referencia. Los datos de referencia son los únicos incluidos en migraciones; no hay colores, colecciones ni precios (los define el negocio).

## 2. Decisiones de tipo

| Decisión | Elección | Alternativa | Justificación |
|---|---|---|---|
| Clave primaria | `bigint GENERATED ALWAYS AS IDENTITY` | `uuid` | Más compacta, mejor localidad de índice, legible en soporte. Ninguna PK sale a la web. `integer` ahorraría 4 bytes por fila pero limita el crecimiento de las bitácoras |
| PK de referencias | `smallint` identity | `bigint` | Tablas de decenas de filas; ahorra espacio en cada FK de variantes y piezas |
| Identificador público | `uuid` solo en `leads.public_id` | Exponer `id` | Evita enumeración y filtra el orden de altas; es el único identificador que viaja en enlaces (baja) |
| Dinero | `bigint` en pesos enteros (`price_cop`) | `numeric(12,2)`, `money` | El COP se maneja sin centavos; el entero evita errores de redondeo y de punto flotante; `money` depende de la configuración regional. Si aparece otra moneda, cambia el nombre de columna y se añade moneda (S-02) |
| Texto | `text` con CHECK de longitud | `varchar(n)` | En PostgreSQL no hay ventaja de rendimiento en `varchar(n)`; el CHECK es más fácil de evolucionar y permite mensajes de error con nombre |
| Estados | `text` + CHECK | `ENUM`, tabla de estados | Un ENUM no permite quitar valores y complica migraciones; una tabla de estados añade uniones para un conjunto pequeño y estable. Si los estados cambian, se modifica un CHECK en una migración reversible |
| Tiempo | `timestamptz` | `timestamp` | Evita ambigüedad de zona horaria; la auditoría A9 rechaza `timestamp` sin zona |
| Medidas | `numeric(5,1)` (cm) | `real`, `float` | Exactitud decimal; la auditoría rechaza coma flotante |
| Hashes | `bytea` (32 bytes SHA-256 para tokens) | `text` hex | La mitad de espacio; el CHECK de longitud garantiza que sea un SHA-256 |
| Correo | `text` en minúsculas con CHECK | `citext` | Evita una extensión; la normalización la hace `register_lead` y el CHECK la exige |
| Listas | `text[]` solo en `change_log.changed_columns` | tabla hija | Es un dato de bitácora, nunca se une |
| JSON | `jsonb` solo en `change_log` | Columnas | Una bitácora genérica debe aceptar cualquier tabla. Ningún dato de negocio vive en JSON |
| Binarios | Nunca | `bytea` para imágenes | Inflan copias de seguridad y memoria; ver R-10 |

## 3. Integridad referencial: política de borrado

| Relación | Acción | Motivo |
|---|---|---|
| pieza -> variante, pieza -> imagen de pieza | CASCADE | Son detalle de la pieza. Borrar una pieza borrada en borrador limpia su detalle. Una variante con movimientos de inventario no puede desaparecer (siguiente fila) |
| variante -> existencia | CASCADE | La existencia es un estado derivado de la variante |
| variante -> movimiento | RESTRICT | El libro mayor es inmutable: una variante con historia no se elimina; se desactiva (`is_active = false`) |
| guía de tallas -> medidas | CASCADE | Las medidas no tienen sentido sin su guía |
| pieza -> guía de tallas, corte, técnica; pieza -> colección | RESTRICT | No se elimina lo que otras piezas usan |
| imagen -> portadas y usos | RESTRICT | No se borra una imagen en uso |
| interesado -> suscripción; colección -> suscripción | RESTRICT | La supresión es por anonimización (`anonymize_lead`), no por borrado, para conservar la evidencia de consentimiento (Ley 1581) |
| variante/pieza referenciada por tablas de referencia | RESTRICT | Color, talla, corte y técnica no se eliminan si están en uso |

Regla general: se usa CASCADE solo para detalle puramente dependiente; todo dato con valor legal, contable o histórico usa RESTRICT y se desactiva en lugar de borrarse. Como las piezas publicadas están protegidas por las reglas de publicación (0007), borrar la última variante o portada de una pieza publicada falla al confirmar la transacción.

## 4. Mecanismos de la base (no del código)

- Cálculo de SKU y creación de existencias por trigger.
- Columnas inmutables (`code`, `public_id`, identidad de variante, archivo de imagen) por trigger.
- `updated_at` automático.
- Funciones SECURITY DEFINER (`register_lead`, `confirm_subscription`, `unsubscribe_lead`, `anonymize_lead`, triggers de inventario) con `SET search_path = pg_catalog, zaven` para impedir secuestro de funciones.
- Actor de auditoría: `zaven.current_actor()` lee el parámetro de sesión `zaven.actor` si existe y, si no, el usuario de sesión. El backend debe establecerlo con `SET LOCAL zaven.actor = '<id>'` por transacción.

## 5. Vistas

| Familia | Vistas | Rol lector |
|---|---|---|
| Internas | `v_live_products`, `v_variant_stock` | Ninguno (soporte de las demás) |
| Públicas | `v_public_collections`, `v_public_products`, `v_public_variants`, `v_public_product_media`, `v_public_size_chart` | `zaven_web`, `zaven_admin` |
| Administrativas | `v_admin_inventory`, `v_admin_product_readiness`, `v_admin_integrity_issues` | `zaven_admin` |
| Analíticas | `v_analytics_subscriptions_daily` | `zaven_admin`, `zaven_analyst` |

Las vistas públicas usan `security_barrier` para que un filtro del llamante no pueda evaluarse antes de la restricción de la vista. El contrato de datos para el frontend es el conjunto `v_public_*`.
