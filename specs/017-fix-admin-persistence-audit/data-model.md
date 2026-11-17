# Phase 1: Data Model & Schema Persistence Alignment

**Feature**: `017-fix-admin-persistence-audit`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md)  

---

## 1. Entidades del Esquema y Columnas Relacionales

### 1.1 Colección (`zaven.collections`)
Almacena las colecciones temáticas o drops de lanzamiento.
```sql
CREATE TABLE zaven.collections (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  slug                  text        NOT NULL,
  name                  text        NOT NULL,
  description           text,
  status                text        NOT NULL DEFAULT 'draft',
  launch_at             timestamptz,
  cover_media_id        bigint,
  cover_mobile_media_id bigint,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_collections PRIMARY KEY (id),
  CONSTRAINT uq_collections_slug UNIQUE (slug),
  CONSTRAINT uq_collections_name UNIQUE (name),
  CONSTRAINT fk_collections_cover_media_id FOREIGN KEY (cover_media_id) REFERENCES zaven.media_assets (id),
  CONSTRAINT fk_collections_cover_mobile_media_id FOREIGN KEY (cover_mobile_media_id) REFERENCES zaven.media_assets (id),
  CONSTRAINT ck_collections_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  CONSTRAINT ck_collections_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  CONSTRAINT ck_collections_description_length CHECK (description IS NULL OR char_length(description) <= 5000),
  CONSTRAINT ck_collections_status_valid CHECK (status IN ('draft','published','archived')),
  CONSTRAINT ck_collections_published_requires_launch_at CHECK (status <> 'published' OR launch_at IS NOT NULL)
);
```

#### Mapeo de Persistencia Pydantic vs PostgreSQL
| Campo Pydantic (`CollectionCreate` / `CollectionPatch`) | Columna DB (`zaven.collections`) | Tipo DB | Regla de Transformación en Persistencia |
|---|---|---|---|
| `slug` | `slug` | `text` | Directo (validado regex `^[a-z0-9]+(-[a-z0-9]+)*$`) |
| `name` | `name` | `text` | Directo si provisto |
| `title` | *(Ninguna)* | *(No existe)* | **SANEADO**: Se mapea a `name` si `name` es nulo, y se **ELIMINA** del diccionario antes de SQL |
| `description` | `description` | `text` | Directo (`NULL` si omitido) |
| `status` | `status` | `text` | Directo (default `'draft'`) |
| `launch_at` | `launch_at` | `timestamptz` | Directo (`NULL` si omitido; obligatorio si `status = 'published'`) |
| `cover_media_id` | `cover_media_id` | `bigint` | Directo (`NULL` si omitido, FK hacia `media_assets`) |
| `cover_mobile_media_id` | `cover_mobile_media_id` | `bigint` | Directo (`NULL` si omitido, FK hacia `media_assets`) |

---

### 1.2 Prenda / Producto (`zaven.products`)
Catálogo maestro de prendas de vestir.
```sql
CREATE TABLE zaven.products (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  code                  text        NOT NULL,
  slug                  text        NOT NULL,
  name                  text        NOT NULL,
  collection_id         bigint      NOT NULL,
  status                text        NOT NULL DEFAULT 'draft',
  concept_summary       text,
  description           text,
  price_cop             bigint,
  sort_order            integer     NOT NULL DEFAULT 0,
  fit_type_id           bigint,
  print_technique_id    bigint,
  print_placement       text,
  fabric_composition    text,
  fabric_weight_gsm     integer,
  care_instructions     text,
  size_chart_id         bigint,
  specs_verified_at     timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_products PRIMARY KEY (id),
  CONSTRAINT uq_products_code UNIQUE (code),
  CONSTRAINT uq_products_slug UNIQUE (slug)
);
```

#### Mapeo de Persistencia Pydantic vs PostgreSQL
| Campo Pydantic (`ProductCreate` / `ProductPatch`) | Columna DB (`zaven.products`) | Tipo DB | Regla de Transformación en Persistencia |
|---|---|---|---|
| `code` | `code` | `text` | Mayúsculas `^[A-Z0-9]{2,8}$` |
| `slug` | `slug` | `text` | Slug único en minúsculas |
| `name` | `name` | `text` | Nombre comercial |
| `collection_slug` | `collection_id` | `bigint` | Resuelto vía `lookup_id(conn, 'collections', 'slug', collection_slug)` |
| `fit_type_code` | `fit_type_id` | `bigint` | Resuelto vía `lookup_id(conn, 'fit_types', 'code', fit_type_code)` |
| `print_technique_code` | `print_technique_id` | `bigint` | Resuelto vía `lookup_id(conn, 'print_techniques', 'code', print_technique_code)` |
| `specs_verified` | `specs_verified_at` | `timestamptz` | Si `true`, fijado a `now()`; si `false`, fijado a `NULL` |
| `concept_summary`, `description`, `price_cop`, `sort_order`, `fabric_composition`, `fabric_weight_gsm`, `care_instructions`, `size_chart_id` | Mismas columnas | Respectivos | Mapeo directo respetando tipos y nulabilidad |

---

### 1.3 Variante de Producto (`zaven.product_variants`)
Control de SKU individual por combinación talla/color.
```sql
CREATE TABLE zaven.product_variants (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  product_id            bigint      NOT NULL REFERENCES zaven.products(id) ON DELETE CASCADE,
  color_id              bigint      NOT NULL REFERENCES zaven.colors(id),
  size_id               bigint      NOT NULL REFERENCES zaven.sizes(id),
  sku                   text        NOT NULL,
  is_active             boolean     NOT NULL DEFAULT true,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_variants PRIMARY KEY (id),
  CONSTRAINT uq_product_variants_sku UNIQUE (sku),
  CONSTRAINT uq_product_variants_triplet UNIQUE (product_id, color_id, size_id)
);
```

---

### 1.4 Galería Multimedia (`zaven.product_media`)
Activos visuales asociados a la prenda.
```sql
CREATE TABLE zaven.product_media (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  product_id            bigint      NOT NULL REFERENCES zaven.products(id) ON DELETE CASCADE,
  media_asset_id        bigint      NOT NULL REFERENCES zaven.media_assets(id),
  color_id              bigint      REFERENCES zaven.colors(id),
  role                  text        NOT NULL DEFAULT 'gallery',
  position              integer     NOT NULL DEFAULT 0,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_media PRIMARY KEY (id),
  CONSTRAINT ck_product_media_role CHECK (role IN ('cover', 'gallery', 'detail', 'lookbook'))
);
```

---

### 1.5 Movimiento de Inventario (`zaven.inventory_movements`)
Libro mayor inmutable (*append-only*).
```sql
CREATE TABLE zaven.inventory_movements (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  variant_id            bigint      NOT NULL REFERENCES zaven.product_variants(id),
  quantity_delta        integer     NOT NULL,
  reason                text        NOT NULL,
  reference             text,
  note                  text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  created_by            text        NOT NULL DEFAULT current_setting('zaven.actor', true),
  CONSTRAINT pk_inventory_movements PRIMARY KEY (id),
  CONSTRAINT ck_movements_delta_non_zero CHECK (quantity_delta <> 0),
  CONSTRAINT ck_movements_reason_matches_sign CHECK (
    (reason IN ('restock','initial_count','customer_return') AND quantity_delta > 0) OR
    (reason IN ('sale','damage','shrinkage','correction') AND quantity_delta < 0)
  )
);
```

---

### 1.6 Interesados y Consentimiento (`zaven.leads` & `zaven.subscriptions`)
Captación con doble opt-in y supresión de datos bajo Ley 1581 (Habeas Data).
```sql
CREATE TABLE zaven.leads (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  public_id             uuid        NOT NULL DEFAULT gen_random_uuid(),
  email                 text        NOT NULL,
  full_name             text,
  status                text        NOT NULL DEFAULT 'pending',
  erased_at             timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_leads PRIMARY KEY (id),
  CONSTRAINT uq_leads_email UNIQUE (email)
);
```
- Función de supresión irreversible: `zaven.anonymize_lead(bigint)`.

---

### 1.7 Registro de Auditoría (`audit.change_log`)
Bitácora histórica inmutable disparada automáticamente ante mutaciones `INSERT`, `UPDATE`, `DELETE`.
```sql
CREATE TABLE audit.change_log (
  id                    bigint      GENERATED ALWAYS AS IDENTITY,
  table_name            text        NOT NULL,
  record_id             text        NOT NULL,
  action                text        NOT NULL,
  old_data              jsonb,
  new_data              jsonb,
  changed_columns       text[],
  actor                 text        NOT NULL,
  changed_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_change_log PRIMARY KEY (id)
);
```

---

## 2. Whitelist de Columnas de Persistencia para `sqlutil.py`

Diccionario canónico inmutable para blindaje contra inyección de columnas no reconocidas (SQLSTATE 42703):
```python
TABLE_COLUMNS: dict[str, set[str]] = {
    "collections": {
        "slug", "name", "description", "status", "launch_at",
        "cover_media_id", "cover_mobile_media_id",
    },
    "colors": {
        "code", "name", "hex_code", "is_active",
    },
    "fit_types": {
        "code", "name",
    },
    "print_techniques": {
        "code", "name",
    },
    "size_charts": {
        "name", "tolerance_cm", "notes",
    },
    "products": {
        "code", "slug", "name", "collection_id", "status",
        "concept_summary", "description", "price_cop", "sort_order",
        "fit_type_id", "print_technique_id", "print_placement",
        "fabric_composition", "fabric_weight_gsm", "care_instructions",
        "size_chart_id", "specs_verified_at",
    },
    "product_variants": {
        "product_id", "color_id", "size_id", "is_active",
    },
    "product_media": {
        "product_id", "media_asset_id", "role", "position", "color_id",
    },
    "media_assets": {
        "storage_key", "checksum_sha256", "bytes_size", "content_type",
        "width_px", "height_px", "alt_text", "is_decorative",
    },
}
```

---

## 3. Máquina de Estados de Colecciones

```mermaid
stateDiagram-v2
    [*] --> draft: Creación inicial
    draft --> published: Transición con launch_at obligatorio (CK)
    published --> archived: Cierre de ciclo comercial
    draft --> archived: Cancelación de drop
    archived --> [*]
```
- Transición a `published`: Exige validación en DB `ck_collections_published_requires_launch_at` (`launch_at IS NOT NULL`). Si falta, el backend traduce a HTTP `422 Unprocessable Entity` con código `launch_at_required`.
