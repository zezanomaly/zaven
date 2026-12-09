# Diccionario de datos

> **Generado automáticamente** por `scripts/gen_docs_from_schema.py` desde el esquema real (`db/audit/expected_schema.json`). No editar a mano: los comentarios provienen de `COMMENT ON` en las migraciones.

Esquema: **16 tablas**, **11 vistas**, **15 funciones**.

## Tablas

### `audit.change_log`

Bitácora de cambios de datos. Solo inserción. Las columnas sensibles se enmascaran como "[redacted]".

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `changed_at` | `timestamp with time zone` | no | `now()` |  |
| `actor` | `text` | no |  | Operador (setting zaven.actor) o, en su defecto, el usuario de la sesión. |
| `transaction_id` | `bigint` | no | `txid_current()` | Agrupa los cambios de una misma transacción. |
| `table_name` | `text` | no |  |  |
| `record_id` | `text` | no |  | Clave primaria de la fila afectada; las compuestas se unen con coma. |
| `action` | `text` | no |  |  |
| `changed_columns` | `text[]` | sí |  | Solo en UPDATE: columnas cuyo valor cambió (excluye updated_at). |
| `old_data` | `jsonb` | sí |  |  |
| `new_data` | `jsonb` | sí |  |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_change_log_action_valid` | CHECK | `CHECK ((action = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'DELETE'::text])))` |
| `ck_change_log_payload_matches_action` | CHECK | `CHECK ((((action = 'INSERT'::text) AND (old_data IS NULL) AND (new_data IS NOT NULL) AND (changed_columns IS NULL)) OR ((action = 'UPDATE'::text) AND (old_data IS NOT NULL) AND (new_data IS NOT NULL) AND (cardinality(changed_columns) > 0)) OR ((action = 'DELETE'::text) AND (old_data IS NOT NULL) AND (new_data IS NULL) AND (changed_columns IS NULL))))` |
| `pk_change_log` | PK | `PRIMARY KEY (id)` |

**Índices adicionales**

| Nombre | Definición |
|---|---|
| `ix_change_log_changed_at` | `CREATE INDEX ix_change_log_changed_at ON audit.change_log USING btree (changed_at DESC)` |
| `ix_change_log_table_name_record_id_changed_at` | `CREATE INDEX ix_change_log_table_name_record_id_changed_at ON audit.change_log USING btree (table_name, record_id, changed_at DESC)` |

**Triggers**: `trg_change_log_before_truncate_prevent_mutation`, `trg_change_log_before_update_prevent_mutation`

**Privilegios**: `zaven_admin`: SELECT

### `zaven.collections`

Drop/colección de lanzamiento.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `slug` | `text` | no |  |  |
| `name` | `text` | no |  |  |
| `description` | `text` | sí |  |  |
| `status` | `text` | no | `'draft'::text` | draft = interna; published = visible (anunciada); archived = retirada. La salida a "vivo" depende de launch_at, no de un cambio de estado. |
| `launch_at` | `timestamp with time zone` | sí |  | Instante de lanzamiento. Con status=published y launch_at futuro la colección es pública como teaser y sus productos permanecen ocultos hasta esa fecha. |
| `cover_media_id` | `bigint` | sí |  | Imagen de campaña (escritorio) del Hero. |
| `cover_mobile_media_id` | `bigint` | sí |  | Recorte móvil de la imagen de campaña (el design language exige recorte móvil propio). |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_collections_description_length` | CHECK | `CHECK (((description IS NULL) OR (char_length(description) <= 5000)))` |
| `ck_collections_name_length` | CHECK | `CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120)))` |
| `ck_collections_published_requires_launch_at` | CHECK | `CHECK (((status <> 'published'::text) OR (launch_at IS NOT NULL)))` |
| `ck_collections_slug_format` | CHECK | `CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 80)))` |
| `ck_collections_status_valid` | CHECK | `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])))` |
| `fk_collections_cover_media_id` | FK | `FOREIGN KEY (cover_media_id) REFERENCES zaven.media_assets(id) ON DELETE RESTRICT` |
| `fk_collections_cover_mobile_media_id` | FK | `FOREIGN KEY (cover_mobile_media_id) REFERENCES zaven.media_assets(id) ON DELETE RESTRICT` |
| `pk_collections` | PK | `PRIMARY KEY (id)` |
| `uq_collections_name` | UNIQUE | `UNIQUE (name)` |
| `uq_collections_slug` | UNIQUE | `UNIQUE (slug)` |

**Triggers**: `trg_collections_after_change_audit`, `trg_collections_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.colors`

Colores de PRENDA. No son los colores de la paleta de marca (Asfalto, Marfil, Naranja Señal).

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `smallint` | no | identity |  |
| `code` | `text` | no |  | Código corto en mayúsculas; segmento del SKU. Inmutable. |
| `name` | `text` | no |  |  |
| `hex_code` | `text` | no |  | Muestra de color para la interfaz, en mayúsculas (#RRGGBB). Referencial: la fotografía real es la fuente de verdad. |
| `is_active` | `boolean` | no | `true` | false = no usar en variantes nuevas; las existentes se conservan. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_colors_code_format` | CHECK | `CHECK ((code ~ '^[A-Z0-9]{2,4}$'::text))` |
| `ck_colors_hex_code_format` | CHECK | `CHECK ((hex_code ~ '^#[0-9A-F]{6}$'::text))` |
| `ck_colors_name_not_blank` | CHECK | `CHECK ((btrim(name) <> ''::text))` |
| `pk_colors` | PK | `PRIMARY KEY (id)` |
| `uq_colors_code` | UNIQUE | `UNIQUE (code)` |
| `uq_colors_name` | UNIQUE | `UNIQUE (name)` |

**Triggers**: `trg_colors_after_change_audit`, `trg_colors_before_update_immutable_code`, `trg_colors_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.fit_types`

Tipos de corte/silueta (regular, oversize, u otros que defina el negocio). Sirve de filtro de catálogo.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `smallint` | no | identity |  |
| `code` | `text` | no |  |  |
| `name` | `text` | no |  |  |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_fit_types_code_format` | CHECK | `CHECK ((code ~ '^[a-z][a-z0-9_]*$'::text))` |
| `ck_fit_types_name_not_blank` | CHECK | `CHECK ((btrim(name) <> ''::text))` |
| `pk_fit_types` | PK | `PRIMARY KEY (id)` |
| `uq_fit_types_code` | UNIQUE | `UNIQUE (code)` |
| `uq_fit_types_name` | UNIQUE | `UNIQUE (name)` |

**Triggers**: `trg_fit_types_after_change_audit`, `trg_fit_types_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.inventory_levels`

Existencias actuales por variante (1:1). on_hand solo cambia vía inventory_movements.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `variant_id` **PK** | `bigint` | no |  |  |
| `on_hand` | `integer` | no | `0` | Unidades físicas disponibles. Derivado del libro de movimientos; nunca se escribe directamente. |
| `low_stock_threshold` | `integer` | no | `0` | Umbral real para el mensaje "Últimas unidades". 0 = el mensaje está desactivado (sin urgencia artificial). |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_inventory_levels_low_stock_threshold_non_negative` | CHECK | `CHECK ((low_stock_threshold >= 0))` |
| `ck_inventory_levels_on_hand_non_negative` | CHECK | `CHECK ((on_hand >= 0))` |
| `fk_inventory_levels_variant_id` | FK | `FOREIGN KEY (variant_id) REFERENCES zaven.product_variants(id) ON DELETE CASCADE` |
| `pk_inventory_levels` | PK | `PRIMARY KEY (variant_id)` |

**Triggers**: `trg_inventory_levels_after_threshold_audit`, `trg_inventory_levels_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: SELECT

### `zaven.inventory_movements`

Libro de movimientos de inventario. Solo inserción: una corrección es un movimiento nuevo.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `variant_id` | `bigint` | no |  |  |
| `quantity_delta` | `integer` | no |  | Variación con signo: positiva = entra stock, negativa = sale. |
| `reason` | `text` | no |  | initial_stock \| restock \| adjustment \| write_off (pedidos añadirán sale/return en la fase de comercio). |
| `reference` | `text` | sí |  | Referencia externa (factura de taller, acta de conteo). |
| `note` | `text` | sí |  |  |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `created_by` | `text` | no | `zaven.current_actor()` | Operador responsable (setting zaven.actor o usuario de sesión). |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_inventory_movements_note_length` | CHECK | `CHECK (((note IS NULL) OR ((char_length(note) >= 1) AND (char_length(note) <= 500))))` |
| `ck_inventory_movements_quantity_delta_non_zero` | CHECK | `CHECK ((quantity_delta <> 0))` |
| `ck_inventory_movements_reason_matches_sign` | CHECK | `CHECK ((((reason = ANY (ARRAY['initial_stock'::text, 'restock'::text])) AND (quantity_delta > 0)) OR ((reason = 'write_off'::text) AND (quantity_delta < 0)) OR (reason = 'adjustment'::text)))` |
| `ck_inventory_movements_reason_valid` | CHECK | `CHECK ((reason = ANY (ARRAY['initial_stock'::text, 'restock'::text, 'adjustment'::text, 'write_off'::text])))` |
| `ck_inventory_movements_reference_length` | CHECK | `CHECK (((reference IS NULL) OR ((char_length(reference) >= 1) AND (char_length(reference) <= 120))))` |
| `fk_inventory_movements_variant_id` | FK | `FOREIGN KEY (variant_id) REFERENCES zaven.product_variants(id) ON DELETE RESTRICT` |
| `pk_inventory_movements` | PK | `PRIMARY KEY (id)` |

**Índices adicionales**

| Nombre | Definición |
|---|---|
| `ix_inventory_movements_variant_id_created_at` | `CREATE INDEX ix_inventory_movements_variant_id_created_at ON zaven.inventory_movements USING btree (variant_id, created_at DESC)` |

**Triggers**: `trg_inventory_movements_after_insert_apply`, `trg_inventory_movements_before_truncate_prevent_mutation`, `trg_inventory_movements_before_update_prevent_mutation`

**Privilegios**: `zaven_admin`: INSERT, SELECT

### `zaven.leads`

Persona interesada. Dato personal: acceso restringido, excluido de auditoría de valores.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `public_id` | `uuid` | no | `gen_random_uuid()` | Identificador no enumerable para enlaces públicos (darse de baja). El id interno nunca sale de la API. |
| `email` | `text` | no |  | Correo normalizado en minúsculas. Tras una supresión se reemplaza por un marcador anónimo. |
| `full_name` | `text` | sí |  |  |
| `erased_at` | `timestamp with time zone` | sí |  | Momento de la supresión (anonimización) a solicitud del titular. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_leads_email_format` | CHECK | `CHECK (((char_length(email) <= 254) AND (email = lower(email)) AND (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'::text)))` |
| `ck_leads_full_name_length` | CHECK | `CHECK (((full_name IS NULL) OR ((char_length(btrim(full_name)) >= 1) AND (char_length(btrim(full_name)) <= 120))))` |
| `pk_leads` | PK | `PRIMARY KEY (id)` |
| `uq_leads_email` | UNIQUE | `UNIQUE (email)` |
| `uq_leads_public_id` | UNIQUE | `UNIQUE (public_id)` |

**Triggers**: `trg_leads_after_change_audit`, `trg_leads_before_update_immutable_public_id`, `trg_leads_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: SELECT

### `zaven.media_assets`

Metadatos de imágenes en almacenamiento de objetos. Un cambio de contenido es un asset nuevo (inmutable).

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `storage_key` | `text` | no |  | Ruta/clave del objeto en el bucket, p. ej. zaven_product_distorsion_front_1200x1500_v01.webp. Inmutable. |
| `mime_type` | `text` | no |  |  |
| `width_px` | `integer` | no |  |  |
| `height_px` | `integer` | no |  |  |
| `byte_size` | `bigint` | no |  |  |
| `checksum_sha256` | `text` | no |  | SHA-256 hexadecimal en minúsculas; detecta duplicados y corrupción. |
| `alt_text` | `text` | sí |  | Texto alternativo. Obligatorio salvo que la imagen sea decorativa. |
| `is_decorative` | `boolean` | no | `false` | true = imagen decorativa (alt vacío en HTML). |
| `created_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_media_assets_alt_text_length` | CHECK | `CHECK (((alt_text IS NULL) OR (char_length(alt_text) <= 300)))` |
| `ck_media_assets_alt_text_or_decorative` | CHECK | `CHECK ((is_decorative OR ((alt_text IS NOT NULL) AND (btrim(alt_text) <> ''::text))))` |
| `ck_media_assets_byte_size_positive` | CHECK | `CHECK ((byte_size > 0))` |
| `ck_media_assets_checksum_sha256_format` | CHECK | `CHECK ((checksum_sha256 ~ '^[0-9a-f]{64}$'::text))` |
| `ck_media_assets_dimensions_positive` | CHECK | `CHECK (((width_px > 0) AND (height_px > 0)))` |
| `ck_media_assets_mime_type_allowed` | CHECK | `CHECK ((mime_type = ANY (ARRAY['image/webp'::text, 'image/avif'::text, 'image/jpeg'::text, 'image/png'::text, 'image/svg+xml'::text])))` |
| `ck_media_assets_storage_key_length` | CHECK | `CHECK (((char_length(storage_key) >= 1) AND (char_length(storage_key) <= 512)))` |
| `pk_media_assets` | PK | `PRIMARY KEY (id)` |
| `uq_media_assets_storage_key` | UNIQUE | `UNIQUE (storage_key)` |

**Triggers**: `trg_media_assets_after_change_audit`, `trg_media_assets_before_update_immutable_file`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.print_techniques`

Técnicas de impresión reales utilizadas (serigrafía, DTF, u otras). Solo se registran técnicas realmente empleadas.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `smallint` | no | identity |  |
| `code` | `text` | no |  |  |
| `name` | `text` | no |  |  |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_print_techniques_code_format` | CHECK | `CHECK ((code ~ '^[a-z][a-z0-9_]*$'::text))` |
| `ck_print_techniques_name_not_blank` | CHECK | `CHECK ((btrim(name) <> ''::text))` |
| `pk_print_techniques` | PK | `PRIMARY KEY (id)` |
| `uq_print_techniques_code` | UNIQUE | `UNIQUE (code)` |
| `uq_print_techniques_name` | UNIQUE | `UNIQUE (name)` |

**Triggers**: `trg_print_techniques_after_change_audit`, `trg_print_techniques_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.product_media`

Relación N:M producto↔imagen, con rol y orden. Un mismo asset puede servir a varias piezas.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `product_id` | `bigint` | no |  |  |
| `media_asset_id` | `bigint` | no |  |  |
| `color_id` | `smallint` | sí |  | NULL = aplica a todos los colores; con valor = fotografía específica de ese color. |
| `role` | `text` | no |  | cover \| gallery \| fabric_detail \| print_detail \| fit_reference (alineados con la sección Anatomía de la prenda). |
| `position` | `smallint` | no | `0` |  |
| `created_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_product_media_position_non_negative` | CHECK | `CHECK (("position" >= 0))` |
| `ck_product_media_role_valid` | CHECK | `CHECK ((role = ANY (ARRAY['cover'::text, 'gallery'::text, 'fabric_detail'::text, 'print_detail'::text, 'fit_reference'::text])))` |
| `ctg_product_media_published_integrity` | TRIGGER | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |
| `fk_product_media_color_id` | FK | `FOREIGN KEY (color_id) REFERENCES zaven.colors(id) ON DELETE RESTRICT` |
| `fk_product_media_media_asset_id` | FK | `FOREIGN KEY (media_asset_id) REFERENCES zaven.media_assets(id) ON DELETE RESTRICT` |
| `fk_product_media_product_id` | FK | `FOREIGN KEY (product_id) REFERENCES zaven.products(id) ON DELETE CASCADE` |
| `pk_product_media` | PK | `PRIMARY KEY (id)` |
| `uq_product_media_product_asset_role_color` | UNIQUE | `UNIQUE NULLS NOT DISTINCT (product_id, media_asset_id, role, color_id)` |

**Índices adicionales**

| Nombre | Definición |
|---|---|
| `ux_product_media_cover_per_color` | `CREATE UNIQUE INDEX ux_product_media_cover_per_color ON zaven.product_media USING btree (product_id, COALESCE((color_id)::integer, 0)) WHERE (role = 'cover'::text)` |

**Triggers**: `ctg_product_media_published_integrity`, `trg_product_media_after_change_audit`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.product_variants`

Unidad vendible y controlable en inventario: pieza + color + talla.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `product_id` | `bigint` | no |  |  |
| `color_id` | `smallint` | no |  |  |
| `size_id` | `smallint` | no |  |  |
| `sku` | `text` | no |  | ZVN-{producto}-{color}-{talla}. Derivado y validado por trigger; inmutable. |
| `is_active` | `boolean` | no | `true` | false = variante retirada (no se ofrece). Nunca se borra si tiene historial de inventario. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_product_variants_sku_format` | CHECK | `CHECK ((sku ~ '^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$'::text))` |
| `ctg_product_variants_published_integrity` | TRIGGER | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |
| `fk_product_variants_color_id` | FK | `FOREIGN KEY (color_id) REFERENCES zaven.colors(id) ON DELETE RESTRICT` |
| `fk_product_variants_product_id` | FK | `FOREIGN KEY (product_id) REFERENCES zaven.products(id) ON DELETE CASCADE` |
| `fk_product_variants_size_id` | FK | `FOREIGN KEY (size_id) REFERENCES zaven.sizes(id) ON DELETE RESTRICT` |
| `pk_product_variants` | PK | `PRIMARY KEY (id)` |
| `uq_product_variants_product_id_color_id_size_id` | UNIQUE | `UNIQUE (product_id, color_id, size_id)` |
| `uq_product_variants_sku` | UNIQUE | `UNIQUE (sku)` |

**Triggers**: `ctg_product_variants_published_integrity`, `trg_product_variants_after_change_audit`, `trg_product_variants_after_insert_create_inventory_level`, `trg_product_variants_before_insert_derive_sku`, `trg_product_variants_before_update_immutable_identity`, `trg_product_variants_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.products`

Pieza (camiseta) con nombre conceptual. Pertenece a una colección. No contiene color/talla: eso son variantes.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `collection_id` | `bigint` | no |  |  |
| `code` | `text` | no |  | Código corto en mayúsculas, raíz del SKU. Inmutable. |
| `slug` | `text` | no |  |  |
| `name` | `text` | no |  | Nombre conceptual de la pieza (p. ej. DISTORSIÓN), no una denominación genérica. |
| `concept_summary` | `text` | sí |  | Una línea sobre el concepto de la ilustración (tarjeta de producto). |
| `description` | `text` | sí |  |  |
| `price_cop` | `bigint` | sí |  | Precio de lista en pesos colombianos enteros (COP no circula con decimales). NULL mientras sea borrador. |
| `status` | `text` | no | `'draft'::text` | draft \| published \| archived. Disponibilidad NO se guarda aquí: se deriva del inventario. |
| `sort_order` | `integer` | no | `0` | Orden manual dentro de la colección. |
| `fit_type_id` | `smallint` | sí |  |  |
| `print_technique_id` | `smallint` | sí |  |  |
| `print_placement` | `text` | sí |  | Ubicación del gráfico (frontal, posterior, etc.), texto libre corto. |
| `fabric_composition` | `text` | sí |  |  |
| `fabric_weight_gsm` | `smallint` | sí |  | Gramaje del tejido en g/m². Solo si está confirmado por el proveedor. |
| `care_instructions` | `text` | sí |  |  |
| `size_chart_id` | `bigint` | sí |  |  |
| `specs_verified_at` | `timestamp with time zone` | sí |  | Momento en que alguien confirmó que la ficha técnica es real. Requisito para publicar. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_products_care_instructions_length` | CHECK | `CHECK (((care_instructions IS NULL) OR ((char_length(btrim(care_instructions)) >= 1) AND (char_length(btrim(care_instructions)) <= 1000))))` |
| `ck_products_code_format` | CHECK | `CHECK ((code ~ '^[A-Z0-9]{2,8}$'::text))` |
| `ck_products_concept_summary_length` | CHECK | `CHECK (((concept_summary IS NULL) OR (char_length(concept_summary) <= 280)))` |
| `ck_products_description_length` | CHECK | `CHECK (((description IS NULL) OR (char_length(description) <= 5000)))` |
| `ck_products_fabric_composition_length` | CHECK | `CHECK (((fabric_composition IS NULL) OR ((char_length(btrim(fabric_composition)) >= 1) AND (char_length(btrim(fabric_composition)) <= 200))))` |
| `ck_products_fabric_weight_gsm_range` | CHECK | `CHECK (((fabric_weight_gsm IS NULL) OR ((fabric_weight_gsm >= 1) AND (fabric_weight_gsm <= 1000))))` |
| `ck_products_name_length` | CHECK | `CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120)))` |
| `ck_products_price_cop_positive` | CHECK | `CHECK (((price_cop IS NULL) OR (price_cop > 0)))` |
| `ck_products_print_placement_length` | CHECK | `CHECK (((print_placement IS NULL) OR ((char_length(btrim(print_placement)) >= 1) AND (char_length(btrim(print_placement)) <= 80))))` |
| `ck_products_published_requires_datasheet` | CHECK | `CHECK (((status <> 'published'::text) OR ((price_cop IS NOT NULL) AND (size_chart_id IS NOT NULL) AND (fit_type_id IS NOT NULL) AND (print_technique_id IS NOT NULL) AND (fabric_composition IS NOT NULL) AND (care_instructions IS NOT NULL) AND (specs_verified_at IS NOT NULL))))` |
| `ck_products_slug_format` | CHECK | `CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 80)))` |
| `ck_products_status_valid` | CHECK | `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'archived'::text])))` |
| `ctg_products_published_integrity` | TRIGGER | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |
| `fk_products_collection_id` | FK | `FOREIGN KEY (collection_id) REFERENCES zaven.collections(id) ON DELETE RESTRICT` |
| `fk_products_fit_type_id` | FK | `FOREIGN KEY (fit_type_id) REFERENCES zaven.fit_types(id) ON DELETE RESTRICT` |
| `fk_products_print_technique_id` | FK | `FOREIGN KEY (print_technique_id) REFERENCES zaven.print_techniques(id) ON DELETE RESTRICT` |
| `fk_products_size_chart_id` | FK | `FOREIGN KEY (size_chart_id) REFERENCES zaven.size_charts(id) ON DELETE RESTRICT` |
| `pk_products` | PK | `PRIMARY KEY (id)` |
| `uq_products_code` | UNIQUE | `UNIQUE (code)` |
| `uq_products_collection_id_name` | UNIQUE | `UNIQUE (collection_id, name)` |
| `uq_products_slug` | UNIQUE | `UNIQUE (slug)` |

**Triggers**: `ctg_products_published_integrity`, `trg_products_after_change_audit`, `trg_products_before_update_immutable_code`, `trg_products_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.size_chart_measurements`

Medidas reales de la prenda por talla (ancho y largo), medidas sobre la prenda, no sobre el cuerpo.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `size_chart_id` **PK** | `bigint` | no |  |  |
| `size_id` **PK** | `smallint` | no |  |  |
| `width_cm` | `numeric(5,1)` | no |  | Ancho de la prenda en cm. |
| `length_cm` | `numeric(5,1)` | no |  | Largo de la prenda en cm. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_size_chart_measurements_length_range` | CHECK | `CHECK (((length_cm > (0)::numeric) AND (length_cm <= (200)::numeric)))` |
| `ck_size_chart_measurements_width_range` | CHECK | `CHECK (((width_cm > (0)::numeric) AND (width_cm <= (200)::numeric)))` |
| `ctg_size_chart_measurements_published_integrity` | TRIGGER | `TRIGGER DEFERRABLE INITIALLY DEFERRED` |
| `fk_size_chart_measurements_size_chart_id` | FK | `FOREIGN KEY (size_chart_id) REFERENCES zaven.size_charts(id) ON DELETE CASCADE` |
| `fk_size_chart_measurements_size_id` | FK | `FOREIGN KEY (size_id) REFERENCES zaven.sizes(id) ON DELETE RESTRICT` |
| `pk_size_chart_measurements` | PK | `PRIMARY KEY (size_chart_id, size_id)` |

**Triggers**: `ctg_size_chart_measurements_published_integrity`, `trg_size_chart_measurements_after_change_audit`, `trg_size_chart_measurements_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.size_charts`

Guía de tallas de un patrón/molde, compartida por las piezas que lo usan.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `name` | `text` | no |  |  |
| `tolerance_cm` | `numeric(3,1)` | sí |  | Tolerancia de medición (± cm) si el taller la confirma. |
| `notes` | `text` | sí |  |  |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_size_charts_name_length` | CHECK | `CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120)))` |
| `ck_size_charts_notes_length` | CHECK | `CHECK (((notes IS NULL) OR (char_length(notes) <= 1000)))` |
| `ck_size_charts_tolerance_non_negative` | CHECK | `CHECK (((tolerance_cm IS NULL) OR (tolerance_cm >= (0)::numeric)))` |
| `pk_size_charts` | PK | `PRIMARY KEY (id)` |
| `uq_size_charts_name` | UNIQUE | `UNIQUE (name)` |

**Triggers**: `trg_size_charts_after_change_audit`, `trg_size_charts_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.sizes`

Tallas posibles. Que una talla exista aquí no implica que ZAVEN la ofrezca: eso lo define product_variants.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `smallint` | no | identity |  |
| `code` | `text` | no |  | Código corto en mayúsculas; segmento del SKU. Inmutable. |
| `label` | `text` | no |  | Texto mostrado al cliente. |
| `sort_order` | `smallint` | no |  | Orden de presentación (XS antes que XXL). Se admiten empates. |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_sizes_code_format` | CHECK | `CHECK ((code ~ '^[A-Z0-9]{1,4}$'::text))` |
| `ck_sizes_label_not_blank` | CHECK | `CHECK ((btrim(label) <> ''::text))` |
| `ck_sizes_sort_order_non_negative` | CHECK | `CHECK ((sort_order >= 0))` |
| `pk_sizes` | PK | `PRIMARY KEY (id)` |
| `uq_sizes_code` | UNIQUE | `UNIQUE (code)` |

**Triggers**: `trg_sizes_after_change_audit`, `trg_sizes_before_update_immutable_code`, `trg_sizes_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: DELETE, INSERT, SELECT, UPDATE

### `zaven.subscriptions`

Autorización de un interesado para una finalidad concreta, con evidencia de consentimiento.

| Columna | Tipo | Nulo | Predeterminado | Descripción |
|---|---|---|---|---|
| `id` **PK** | `bigint` | no | identity |  |
| `lead_id` | `bigint` | no |  |  |
| `purpose` | `text` | no |  | launch_notification (avisar del lanzamiento de una colección) \| brand_news (novedades generales de la marca). |
| `collection_id` | `bigint` | sí |  | Obligatoria para launch_notification; NULL para brand_news. |
| `status` | `text` | no |  | pending (esperando confirmación de correo) \| active \| unsubscribed \| bounced (rebote duro o queja de spam, informado por el proveedor de correo). |
| `capture_source` | `text` | no |  | Punto de captura en minúsculas (hero_form, footer_form...). Alimenta las estadísticas del panel. |
| `consent_given_at` | `timestamp with time zone` | no |  | Momento en que el titular otorgó la autorización (evidencia). |
| `consent_policy_version` | `text` | no |  | Versión del texto de autorización/política de tratamiento de datos aceptada (evidencia). El texto se versiona en el repositorio. |
| `confirmed_at` | `timestamp with time zone` | sí |  | Momento en que la suscripción quedó activa (doble opt-in o consentimiento directo). |
| `unsubscribed_at` | `timestamp with time zone` | sí |  |  |
| `confirmation_token_hash` | `bytea` | sí |  | SHA-256 (32 bytes) del token de confirmación. El token en claro nunca se almacena. |
| `confirmation_expires_at` | `timestamp with time zone` | sí |  |  |
| `last_confirmation_sent_at` | `timestamp with time zone` | sí |  | Marca temporal del último despacho de correo de confirmación programado dentro del ciclo pendiente actual (enfriamiento de 15 minutos). |
| `confirmation_send_count` | `smallint` | no | `0` | Conteo acumulado de despachos de confirmación dentro de la ventana vigente de 48 horas (tope máximo 3). |
| `created_at` | `timestamp with time zone` | no | `now()` |  |
| `updated_at` | `timestamp with time zone` | no | `now()` |  |

**Restricciones**

| Nombre | Tipo | Definición |
|---|---|---|
| `ck_subscriptions_active_requires_confirmed_at` | CHECK | `CHECK (((status <> 'active'::text) OR (confirmed_at IS NOT NULL)))` |
| `ck_subscriptions_capture_source_format` | CHECK | `CHECK ((capture_source ~ '^[a-z0-9_]{1,60}$'::text))` |
| `ck_subscriptions_confirmation_send_count_bounds` | CHECK | `CHECK (((confirmation_send_count >= 0) AND (confirmation_send_count <= 3)))` |
| `ck_subscriptions_consent_policy_version_length` | CHECK | `CHECK (((char_length(btrim(consent_policy_version)) >= 1) AND (char_length(btrim(consent_policy_version)) <= 64)))` |
| `ck_subscriptions_pending_requires_token` | CHECK | `CHECK (((status <> 'pending'::text) OR ((confirmation_token_hash IS NOT NULL) AND (confirmation_expires_at IS NOT NULL))))` |
| `ck_subscriptions_purpose_matches_collection` | CHECK | `CHECK ((((purpose = 'launch_notification'::text) AND (collection_id IS NOT NULL)) OR ((purpose = 'brand_news'::text) AND (collection_id IS NULL))))` |
| `ck_subscriptions_purpose_valid` | CHECK | `CHECK ((purpose = ANY (ARRAY['launch_notification'::text, 'brand_news'::text])))` |
| `ck_subscriptions_status_valid` | CHECK | `CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'unsubscribed'::text, 'bounced'::text])))` |
| `ck_subscriptions_token_hash_length` | CHECK | `CHECK (((confirmation_token_hash IS NULL) OR (octet_length(confirmation_token_hash) = 32)))` |
| `ck_subscriptions_token_only_when_pending` | CHECK | `CHECK (((status = 'pending'::text) OR ((confirmation_token_hash IS NULL) AND (confirmation_expires_at IS NULL))))` |
| `ck_subscriptions_unsubscribed_requires_unsubscribed_at` | CHECK | `CHECK (((status <> 'unsubscribed'::text) OR (unsubscribed_at IS NOT NULL)))` |
| `fk_subscriptions_collection_id` | FK | `FOREIGN KEY (collection_id) REFERENCES zaven.collections(id) ON DELETE RESTRICT` |
| `fk_subscriptions_lead_id` | FK | `FOREIGN KEY (lead_id) REFERENCES zaven.leads(id) ON DELETE RESTRICT` |
| `pk_subscriptions` | PK | `PRIMARY KEY (id)` |
| `uq_subscriptions_lead_purpose_collection` | UNIQUE | `UNIQUE NULLS NOT DISTINCT (lead_id, purpose, collection_id)` |

**Índices adicionales**

| Nombre | Definición |
|---|---|
| `ix_subscriptions_collection_id_active` | `CREATE INDEX ix_subscriptions_collection_id_active ON zaven.subscriptions USING btree (collection_id) WHERE (status = 'active'::text)` |
| `ux_subscriptions_confirmation_token_hash` | `CREATE UNIQUE INDEX ux_subscriptions_confirmation_token_hash ON zaven.subscriptions USING btree (confirmation_token_hash) WHERE (confirmation_token_hash IS NOT NULL)` |

**Triggers**: `trg_subscriptions_after_change_audit`, `trg_subscriptions_before_update_immutable_identity`, `trg_subscriptions_before_update_set_updated_at`

**Privilegios**: `zaven_admin`: SELECT

## Vistas

| Vista | Descripción | Lectores |
|---|---|---|
| `zaven.v_admin_integrity_issues` | Invariantes que los CHECK no pueden garantizar de forma continua. Debe estar vacía; se consulta en la auditoría periódica. | zaven_admin |
| `zaven.v_admin_inventory` | Existencias exactas por variante (uso interno; no expone datos personales). | zaven_admin, zaven_analyst |
| `zaven.v_admin_product_readiness` | Qué le falta a cada pieza para poder publicarse (issues vacío = publicable). | zaven_admin |
| `zaven.v_analytics_subscriptions_daily` | Altas de suscripción por día, finalidad y punto de captura (sin datos personales). | zaven_admin, zaven_analyst |
| `zaven.v_live_products` | Interna. Regla única de visibilidad pública de piezas. | (interna) |
| `zaven.v_public_collections` | Colecciones publicadas. launch_phase=upcoming => solo teaser (sus piezas no aparecen en v_public_products). | zaven_admin, zaven_analyst, zaven_web |
| `zaven.v_public_product_media` | Imágenes de piezas visibles. color_code NULL = aplica a todos los colores. | zaven_admin, zaven_web |
| `zaven.v_public_products` | Piezas visibles al público con disponibilidad agregada, tallas disponibles y colores. No expone cantidades. | zaven_admin, zaven_analyst, zaven_web |
| `zaven.v_public_size_chart` | Guía de tallas por pieza, limitada a las tallas que la pieza realmente ofrece. | zaven_admin, zaven_web |
| `zaven.v_public_variants` | Variantes activas de piezas visibles, con estado de disponibilidad (available \| low_stock \| sold_out) sin cantidades. | zaven_admin, zaven_web |
| `zaven.v_variant_stock` | Interna. Existencias y estado de disponibilidad por variante. | (interna) |

## Funciones

| Función | SECURITY DEFINER | Ejecutable por | Descripción |
|---|---|---|---|
| `audit.tg_log_change()` | sí |  | Trigger AFTER INSERT/UPDATE/DELETE por fila: registra el cambio en audit.change_log (SECURITY DEFINER). |
| `zaven.anonymize_lead(p_lead_id bigint)` | sí | zaven_admin | Anonimiza un interesado (supresión). true si se aplicó, false si ya estaba anonimizado o no existe. |
| `zaven.build_sku(p_product_code text, p_color_code text, p_size_code text)` | no | zaven_admin, zaven_analyst, zaven_web | Convención de SKU: ZVN-{producto}-{color}-{talla}. |
| `zaven.confirm_subscription(p_token_hash bytea)` | sí | zaven_web | Confirma una suscripción pendiente a partir del hash SHA-256 del token y limpia contadores de enfriamiento (`last_confirmation_sent_at = NULL`, `confirmation_send_count = 0`). true si se activó. |
| `zaven.current_actor()` | no | zaven_admin, zaven_analyst, zaven_web | Identidad del autor de un cambio: setting zaven.actor o, en su defecto, session_user. |
| `zaven.product_publication_issues(p zaven.products)` | no | zaven_admin, zaven_analyst, zaven_web | Lista de requisitos de publicación incumplidos por una pieza (vacía = publicable). Base de v_admin_product_readiness y de la validación al commit. |
| `zaven.register_lead(p_email text, p_full_name text, p_purpose text, p_collection_slug text, p_capture_source text, p_consent_policy_version text, p_confirmation_token_hash bytea, p_confirmation_ttl interval)` | sí | zaven_web | Alta de interesado + autorización con enfriamiento atómico de 15 min y tope de 3 despachos en la ventana original de 48 h. Devuelve active \| pending_confirmation \| pending_throttled \| already_active. Errores con prefijo zaven:. |
| `zaven.tg_assert_published_product_integrity()` | no |  | Constraint trigger diferido: valida las reglas de publicación de las piezas publicadas afectadas. |
| `zaven.tg_immutable_columns()` | no |  | Trigger BEFORE UPDATE: rechaza cambios en las columnas listadas como argumentos. |
| `zaven.tg_inventory_movements_apply()` | sí |  | Trigger AFTER INSERT en inventory_movements: actualiza inventory_levels.on_hand (SECURITY DEFINER). |
| `zaven.tg_prevent_mutation()` | no |  | Trigger BEFORE UPDATE/DELETE/TRUNCATE: bloquea la mutación de tablas append-only. |
| `zaven.tg_product_variants_create_inventory_level()` | sí |  | Trigger AFTER INSERT en product_variants: crea inventory_levels (SECURITY DEFINER para no exponer INSERT directo). |
| `zaven.tg_product_variants_derive_sku()` | no |  | Trigger BEFORE INSERT: deriva/valida el SKU. |
| `zaven.tg_set_updated_at()` | no |  | Trigger BEFORE UPDATE: actualiza updated_at. |
| `zaven.unsubscribe_lead(p_lead_public_id uuid)` | sí | zaven_admin, zaven_web | Baja de todas las suscripciones vigentes de un interesado (enlace de baja en un clic). Devuelve cuántas se dieron de baja. |
