# Data Model & Schema Specification: Ficha Técnica de Piezas

**Feature**: `018-fix-ficha-tecnica`
**Status**: Completed

Este documento describe las entidades, esquemas Pydantic, restricciones relacionales de PostgreSQL y modelos TypeScript que gobiernan la Ficha Técnica de Piezas.

---

## 1. Entidades Relacionales (PostgreSQL 16)

```mermaid
erDiagram
    COLLECTIONS ||--o{ PRODUCTS : contains
    SIZE_CHARTS ||--o{ PRODUCTS : applies_to
    SIZE_CHARTS ||--|{ SIZE_CHART_MEASUREMENTS : defines
    SIZES ||--o{ SIZE_CHART_MEASUREMENTS : measured_in
    PRODUCTS ||--|{ PRODUCT_VARIANTS : has
    COLORS ||--o{ PRODUCT_VARIANTS : colored_as
    SIZES ||--o{ PRODUCT_VARIANTS : sized_as
    PRODUCTS ||--o{ PRODUCT_MEDIA : links
    MEDIA_ASSETS ||--o{ PRODUCT_MEDIA : displayed_in
    COLORS ||--o{ PRODUCT_MEDIA : color_filtered

    PRODUCTS {
        bigint id PK
        text code UK "Código canónico alfanumérico inmutable (ej. TEE01)"
        text slug UK
        text name "Nombre comercial de la pieza"
        bigint price_cop "Precio en pesos colombianos (>= 1000)"
        text description "Descripción técnica y editorial"
        text status "draft | published | archived"
        bigint collection_id FK
        bigint size_chart_id FK
    }

    PRODUCT_VARIANTS {
        bigint id PK
        bigint product_id FK
        smallint color_id FK
        smallint size_id FK
        text sku UK "ZVN-{PIEZA}-{COLOR}-{TALLA} (Inmutable)"
        boolean is_active "Estado operativo (activo/inactivo)"
    }

    SIZE_CHARTS {
        bigint id PK
        text name UK "Nombre del patrón/molde (1-120 caracteres)"
        numeric tolerance_cm "Tolerancia de confección en cm"
        text notes "Notas técnicas del taller"
    }

    SIZE_CHART_MEASUREMENTS {
        bigint size_chart_id PK,FK
        smallint size_id PK,FK
        numeric width_cm "Ancho de la prenda en cm (1.0 - 200.0)"
        numeric length_cm "Largo de la prenda en cm (1.0 - 200.0)"
    }

    MEDIA_ASSETS {
        bigint id PK
        text storage_key UK "Public ID en Cloudinary (inmutable)"
        text mime_type "image/webp, image/avif, image/jpeg, image/png, image/svg+xml"
        integer width_px
        integer height_px
        bigint byte_size "<= 10485760 (10 MB)"
        text checksum_sha256 "SHA-256 para deduplicación"
        text alt_text "Obligatorio salvo que is_decorative=true"
        boolean is_decorative
    }

    PRODUCT_MEDIA {
        bigint id PK
        bigint product_id FK
        bigint media_asset_id FK
        smallint color_id FK "NULL = aplica a todos los colores"
        text role "cover | gallery | fabric_detail | print_detail | fit_reference"
        smallint position
    }
```

---

## 2. Esquemas de Entrada y Validación Backend (Pydantic v2)

Todos los esquemas heredan de `In(BaseModel)` con configuración inmutable y estricta:
```python
class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
```

### 2.1. Actualización de Datos Generales (`ProductPatch`)
```python
class ProductPatch(ProductFields):
    slug: str | None = Field(None, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=80)
    collection_slug: str | None = Field(None, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=80)
    status: Status | None = None
    specs_verified: bool | None = Field(None, description="Confirma o anula la revisión humana de la ficha técnica.")

class ProductFields(In):
    name: str | None = Field(None, min_length=1, max_length=120)
    concept_summary: str | None = Field(None, max_length=280)
    description: str | None = Field(None, max_length=5000)
    price_cop: int | None = Field(None, ge=1000)
    sort_order: int | None = None
    fit_type_code: str | None = Field(None, pattern=r"^[a-z][a-z0-9_]*$")
    print_technique_code: str | None = Field(None, pattern=r"^[a-z][a-z0-9_]*$")
    print_placement: str | None = Field(None, min_length=1, max_length=80)
    fabric_composition: str | None = Field(None, min_length=1, max_length=200)
    fabric_weight_gsm: int | None = Field(None, ge=1, le=1000)
    care_instructions: str | None = Field(None, min_length=1, max_length=1000)
    size_chart_id: int | None = None
```
> **Regla de Validación**: Cualquier envío de `title`, `category` o `collection_id` produce HTTP `422 Unprocessable Entity` con `extra_forbidden`.

### 2.2. Variantes de Prenda (`VariantCreate` y `VariantPatch`)
```python
class VariantCreate(In):
    color_code: str = Field(min_length=1, max_length=10, pattern=r"^[a-z0-9_]+$")
    size_code: str = Field(min_length=1, max_length=10, pattern=r"^[A-Z0-9]+$")

class VariantPatch(In):
    is_active: bool | None = None
```

### 2.3. Guías de Tallas y Medidas (`SizeChartCreate` y `MeasurementsPut`)
```python
class MeasurementIn(In):
    size_code: str = Field(pattern=r"^[A-Z0-9]+$")
    width_cm: float = Field(gt=0, le=200.0)
    length_cm: float = Field(gt=0, le=200.0)

class SizeChartCreate(In):
    name: str = Field(min_length=1, max_length=120)
    tolerance_cm: float | None = Field(None, ge=0, le=10.0)
    notes: str | None = Field(None, max_length=1000)
    measurements: list[MeasurementIn] = Field(min_length=1)

class MeasurementsPut(In):
    measurements: list[MeasurementIn] = Field(min_length=1)
```

---

## 3. Contratos de Interfaz Frontend (TypeScript)

Ubicados en `frontend/src/types/catalog.ts`:

```typescript
export interface Product {
  id: number;
  code: string;
  slug: string;
  name: string;
  title?: string;
  collection_slug: string;
  collection_id?: number;
  status: 'draft' | 'published' | 'archived';
  concept_summary?: string;
  description?: string;
  price_cop?: number;
  sort_order: number;
  size_chart_id?: number;
  variants?: ProductVariant[];
  media?: ProductMediaDetail[];
}

export interface ProductVariant {
  id: number;
  product_id?: number;
  product_code: string;
  sku: string;
  color_code: string;
  color_name: string;
  size_code: string;
  on_hand: number;
  low_stock_threshold: number;
  is_active: boolean;
}

export interface SizeChart {
  id: number;
  name: string;
  tolerance_cm?: number;
  notes?: string;
  measurements: SizeChartMeasurement[];
}

export interface SizeChartMeasurement {
  size_code: string;
  width_cm: number;
  length_cm: number;
}

export interface MediaUploadOut {
  id: number;
  storage_key: string;
  public_url: string;
  mime_type: string;
  width_px: number;
  height_px: number;
  byte_size: number;
  checksum_sha256: string;
  alt_text?: string;
  is_decorative: boolean;
}
```

---

## 4. Matriz de Mapeo de Formularios a Contratos

| Formulario UI | Campo UI | Tipo Frontend | Campo API Backend | Tipo Backend | Validación / Restricción |
|---|---|---|---|---|---|
| **Datos Generales** | `detail-title` | `string` | `name` | `str` | Obligatorio, 1 a 120 caracteres |
| **Datos Generales** | `detail-price` | `number` | `price_cop` | `int` | Entero COP >= 1000 |
| **Datos Generales** | `detail-collection` | `number` (id) | `collection_slug` | `str` | Resuelto vía `currentCollections.find()` |
| **Datos Generales** | `detail-description` | `string` | `description` | `str` | Opcional, hasta 5000 caracteres |
| **Añadir Variante** | `var-color-code` | `string` | `color_code` | `str` | Código de color activo en minúsculas |
| **Añadir Variante** | `var-size-code` | `string` | `size_code` | `str` | Talla estándar ('S', 'M', 'L', 'XL') |
| **Añadir Variante** | `var-low-threshold`| `number` | `low_stock_threshold` | `int` | Manejado en inventario (>= 1) |
| **Nueva Plantilla** | `chart-name` | `string` | `name` | `str` | Obligatorio, único, 1 a 120 caracteres |
| **Nueva Plantilla** | `chart-tolerance` | `number` | `tolerance_cm` | `float` | Opcional, >= 0 |
| **Nueva Plantilla** | `width_cm[size]` | `number` | `width_cm` | `float` | Obligatorio por talla, 1.0 a 200.0 cm |
| **Nueva Plantilla** | `length_cm[size]` | `number` | `length_cm` | `float` | Obligatorio por talla, 1.0 a 200.0 cm |
| **Carga de Medios** | `media-file` | `File[]` | `file` | `UploadFile` | WebP, AVIF, JPEG, PNG, SVG (<= 10 MB) |
| **Carga de Medios** | `media-alt` | `string` | `alt_text` | `str` | Obligatorio si no es decorativa (<= 300) |
| **Carga de Medios** | `media-decorative` | `boolean` | `is_decorative`| `bool` | Marca de accesibilidad WCAG |
