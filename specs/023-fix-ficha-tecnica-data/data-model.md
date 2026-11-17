# Data Model: Corrección y Gestión Dinámica de Ficha Técnica

**Feature**: `023-fix-ficha-tecnica-data`  
**Date**: 2026-11-01  
**Status**: Completed  

---

## 1. Esquema Relacional de Base de Datos (PostgreSQL 16)

```mermaid
erDiagram
    COLLECTIONS ||--o{ PRODUCTS : "agrupa (collection_id)"
    CATEGORIES ||--o{ PRODUCTS : "clasifica (category_id)"
    FIT_TYPES ||--o{ PRODUCTS : "moldea (fit_type_id)"
    PRINT_TECHNIQUES ||--o{ PRODUCTS : "estampa (print_technique_id)"
    FABRIC_COMPOSITIONS ||--o{ PRODUCTS : "compone (fabric_composition_id)"
    SIZE_CHARTS ||--o{ PRODUCTS : "mide (size_chart_id)"
    
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "ofrece en variantes"
    COLORS ||--o{ PRODUCT_VARIANTS : "asigna tono (color_id)"
    SIZES ||--o{ PRODUCT_VARIANTS : "asigna escala (size_id)"

    PRODUCTS ||--o{ PRODUCT_MEDIA : "vincula imagenes"
    MEDIA_ASSETS ||--o{ PRODUCT_MEDIA : "proporciona activo"
    COLORS ||--o{ PRODUCT_MEDIA : "asigna portada por color (color_id)"

    CATEGORIES {
        smallint id PK "GENERATED ALWAYS AS IDENTITY"
        text code UK "alphanumeric snake_case, inmutable"
        text name UK "nombre descriptivo visible"
        smallint sort_order "orden de presentacion (def 0)"
        boolean is_active "baja logica (def true)"
        timestamptz created_at "now()"
        timestamptz updated_at "now()"
    }

    FABRIC_COMPOSITIONS {
        smallint id PK "GENERATED ALWAYS AS IDENTITY"
        text code UK "alphanumeric snake_case, inmutable"
        text name UK "denominacion de composicion textil"
        boolean is_active "baja logica (def true)"
        timestamptz created_at "now()"
        timestamptz updated_at "now()"
    }

    FIT_TYPES {
        smallint id PK "GENERATED ALWAYS AS IDENTITY"
        text code UK "alphanumeric snake_case, inmutable"
        text name UK "nombre del corte/silueta"
        boolean is_active "baja logica (agregada en 0011)"
        timestamptz created_at "now()"
        timestamptz updated_at "now()"
    }

    PRINT_TECHNIQUES {
        smallint id PK "GENERATED ALWAYS AS IDENTITY"
        text code UK "alphanumeric snake_case, inmutable"
        text name UK "nombre de la tecnica grafica"
        boolean is_active "baja logica (agregada en 0011)"
        timestamptz created_at "now()"
        timestamptz updated_at "now()"
    }

    PRODUCTS {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        bigint collection_id FK "referencia a collections.id"
        smallint category_id FK "referencia a categories.id"
        smallint fit_type_id FK "referencia a fit_types.id"
        smallint print_technique_id FK "referencia a print_techniques.id"
        smallint fabric_composition_id FK "referencia a fabric_compositions.id"
        bigint size_chart_id FK "referencia a size_charts.id"
        text code UK "codigo raiz SKU inmutable"
        text slug UK "slug amigable"
        text name "nombre comercial / conceptual"
        text concept_summary "resumen de ilustracion"
        text description "descripcion tecnica detallada"
        bigint price_cop "precio entero en COP"
        text status "draft | published | archived"
        smallint fabric_weight_gsm "gramaje textil 1..1000 g/m2"
        text care_instructions "instrucciones de lavado (max 1000)"
        timestamptz specs_verified_at "marca temporal de revision humana"
        timestamptz created_at "now()"
        timestamptz updated_at "now()"
    }

    PRODUCT_MEDIA {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        bigint product_id FK "referencia a products.id"
        bigint media_asset_id FK "referencia a media_assets.id"
        smallint color_id FK "referencia a colors.id (NULL = generica)"
        text role "cover | gallery | print_detail | fabric_detail | fit_reference"
        smallint position "orden relativo >= 0"
        timestamptz created_at "now()"
    }
```

---

## 2. Definición Detallada de Entidades y Restricciones

### 2.1. `zaven.categories` (Nueva Tabla)
- **Propósito**: Catálogo controlado de tipologías de prendas (Camisetas, Buzos y Hoodies, Chaquetas, etc.).
- **Columnas**:
  - `id`: `smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` (`pk_categories`).
  - `code`: `text NOT NULL UNIQUE` (`uq_categories_code`). `CHECK (code ~ '^[a-z][a-z0-9_]{1,29}$')`. Inmutable tras inserción.
  - `name`: `text NOT NULL UNIQUE` (`uq_categories_name`). `CHECK (char_length(btrim(name)) BETWEEN 1 AND 100)`.
  - `sort_order`: `smallint NOT NULL DEFAULT 0 CHECK (sort_order >= 0)`.
  - `is_active`: `boolean NOT NULL DEFAULT true`.
  - `created_at`: `timestamptz NOT NULL DEFAULT now()`.
  - `updated_at`: `timestamptz NOT NULL DEFAULT now()`.
- **Triggers**:
  - `trg_categories_before_update_set_updated_at`: invoca `zaven.tg_set_updated_at()`.
  - `trg_categories_before_update_immutable_code`: invoca `zaven.tg_immutable_columns('code')`.

### 2.2. `zaven.fabric_compositions` (Nueva Tabla)
- **Propósito**: Catálogo controlado de composiciones textiles (100% Algodón Peinado, 80/20 Algodón Poliéster, etc.).
- **Columnas**:
  - `id`: `smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` (`pk_fabric_compositions`).
  - `code`: `text NOT NULL UNIQUE` (`uq_fabric_compositions_code`). `CHECK (code ~ '^[a-z][a-z0-9_]{1,29}$')`. Inmutable tras inserción.
  - `name`: `text NOT NULL UNIQUE` (`uq_fabric_compositions_name`). `CHECK (char_length(btrim(name)) BETWEEN 1 AND 100)`.
  - `is_active`: `boolean NOT NULL DEFAULT true`.
  - `created_at`: `timestamptz NOT NULL DEFAULT now()`.
  - `updated_at`: `timestamptz NOT NULL DEFAULT now()`.
- **Triggers**:
  - `trg_fabric_compositions_before_update_set_updated_at`: invoca `zaven.tg_set_updated_at()`.
  - `trg_fabric_compositions_before_update_immutable_code`: invoca `zaven.tg_immutable_columns('code')`.

### 2.3. Alteraciones sobre `zaven.fit_types` y `zaven.print_techniques`
- Añadir columna: `is_active boolean NOT NULL DEFAULT true`.
- Añadir trigger de inmutabilidad: `zaven.tg_immutable_columns('code')` en ambas tablas.

### 2.4. Alteraciones sobre `zaven.products`
- Añadir columnas:
  - `category_id smallint REFERENCES zaven.categories(id) ON DELETE RESTRICT` (`fk_products_category_id`).
  - `fabric_composition_id smallint REFERENCES zaven.fabric_compositions(id) ON DELETE RESTRICT` (`fk_products_fabric_composition_id`).
- Índices de rendimiento:
  - `CREATE INDEX ix_products_category_id ON zaven.products (category_id);`
  - `CREATE INDEX ix_products_fabric_composition_id ON zaven.products (fabric_composition_id);`
- Restricción de publicación actualizada (`ck_products_published_requires_datasheet`):
  Exige que si `status = 'published'`, entonces `category_id IS NOT NULL` y `fabric_composition_id IS NOT NULL`.

### 2.5. `zaven.product_media` y Auditoría
- Índice existente: `ux_product_media_cover_per_color` sobre `(product_id, COALESCE(color_id, 0)) WHERE role = 'cover'`.
- Garantiza que cada pieza pueda tener a lo sumo una imagen de portada por color (y una portada general con `color_id = 0/NULL`).
- La función `zaven.product_publication_issues(zaven.products)` valida al `COMMIT`:
  - Que para toda tupla activa en `zaven.product_variants` exista al menos una fila en `zaven.product_media` con `role = 'cover'` y `color_id = variant.color_id`.

---

## 3. Máquinas de Estado y Ciclo de Vida

### 3.1. Estado de Publicación de Pieza (`status`)
```text
  [draft] ──(Validación diferida al COMMIT)──> [published]
     │                                            │
     └───────────────────> [archived] <───────────┘
```
- **Transición a `published`**: Dispara `ctg_products_published_integrity`. Si falta la colección, categoría, silueta, técnica, composición, instrucciones de cuidado, medidas completas de tallas o la portada para alguno de los colores activos (`cover_image_missing_per_color`), la transacción se aborta con `422 Unprocessable Entity`.

### 3.2. Ciclo de Vida de Opciones de Catálogo (`is_active`)
```text
  [Activo (is_active = true)] <─── Conmutación PATCH ───> [Inactivo (is_active = false)]
```
- Las opciones inactivas:
  - No pueden ser seleccionadas en prendas nuevas ni reasignadas.
  - Se mantienen legibles en prendas históricas con el distintivo `[Inactivo]` (`disabled`).
  - Nunca se borran físicamente (`DELETE`) si están referenciadas por alguna prenda (`ON DELETE RESTRICT`).

---

## 4. Modelos de Datos en Capa de Aplicación (Pydantic v2 & TypeScript)

### 4.1. Modelos Backend (FastAPI - `schemas_admin.py`)
Todos los Value Objects heredan de `In(BaseModel)` o `Out(BaseModel)` con `model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)`:

```python
class ReferenceItemCreate(In):
    code: str = Field(pattern=r"^[a-z][a-z0-9_]{1,29}$")
    name: str = Field(min_length=1, max_length=100)
    is_active: bool = True
    sort_order: int | None = Field(0, ge=0)

class ReferenceItemPatch(In):
    name: str | None = Field(None, min_length=1, max_length=100)
    is_active: bool | None = None
    sort_order: int | None = Field(None, ge=0)

class ReferenceItemOut(Out):
    id: int
    code: str
    name: str
    is_active: bool
    sort_order: int | None = None
    updated_at: datetime
```

### 4.2. Interfaces Frontend (TypeScript - `types/catalog.ts`)
```typescript
export interface ReferenceItem {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  sort_order?: number;
  updated_at?: string;
}

export interface ProductPatchPayload {
  name: string;
  price_cop: number;
  collection_id: number;
  collection_slug?: string;
  description: string | null;
  category_id?: number | null;
  category_code?: string | null;
  fit_type_id?: number | null;
  fit_type_code?: string | null;
  print_technique_id?: number | null;
  print_technique_code?: string | null;
  fabric_composition_id?: number | null;
  fabric_composition?: string | null;
  fabric_weight_gsm?: number | null;
  care_instructions?: string | null;
  specs_verified?: boolean;
}
```