# Phase 1: Data Model & Schema Specification

**Feature**: `019-cloudinary-image-integration`  
**Date**: 2026-10-31  
**Status**: Completed  

---

## 1. Entidades de Base de Datos (PostgreSQL)

### 1.1. Tabla Maestra: `zaven.media_assets`
Almacena los metadatos físicos del archivo alojado en Cloudinary. Los identificadores numéricos `id` son de uso interno y jamás se exponen en vistas públicas.

| Columna | Tipo SQL | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Clave subrogada interna del activo. |
| `storage_key` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Identificador público relativo en Cloudinary (ej. `zaven/products/distorsion_front`). |
| `mime_type` | `VARCHAR(100)` | `NOT NULL` | Tipo MIME (`image/webp`, `image/avif`, `image/jpeg`, etc.). |
| `width_px` | `INTEGER` | `NOT NULL CHECK (width_px > 0)` | Ancho nativo en píxeles. |
| `height_px` | `INTEGER` | `NOT NULL CHECK (height_px > 0)` | Alto nativo en píxeles. |
| `byte_size` | `BIGINT` | `NOT NULL CHECK (byte_size > 0)` | Peso del archivo en bytes (máximo 10 MB = 10.485.760 bytes). |
| `checksum_sha256` | `CHAR(64)` | `NOT NULL` | Hash SHA-256 para deduplicación transparente. |
| `alt_text` | `VARCHAR(300)` | `NULL` | Descripción accesible (obligatorio si `is_decorative = false`). |
| `is_decorative` | `BOOLEAN` | `DEFAULT FALSE` | Indica si el activo es ambiental/decorativo (`alt=""`). |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT clock_timestamp()` | Timestamp de creación inmutable. |

### 1.2. Tabla de Enlace: `zaven.product_media`
Vincula una prenda con uno o más activos multimedia para portadas y galerías.

| Columna | Tipo SQL | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT` | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Clave subrogada interna de relación. |
| `product_id` | `BIGINT` | `REFERENCES zaven.products(id) ON DELETE CASCADE` | Prenda asociada. |
| `media_asset_id` | `BIGINT` | `REFERENCES zaven.media_assets(id) ON DELETE RESTRICT` | Activo multimedia vinculado. |
| `role` | `VARCHAR(30)` | `NOT NULL CHECK (role IN ('cover','gallery','fabric_detail','print_detail','fit_reference'))` | Rol visual dentro de la ficha de producto. |
| `position` | `INTEGER` | `NOT NULL DEFAULT 0` | Orden de visualización en la galería. |
| `color_id` | `BIGINT` | `REFERENCES zaven.colors(id) NULL` | Variante de color a la que aplica la foto (opcional). |

---

## 2. Modelos Pydantic v2 (Backend FastAPI)

Ubicación: [backend/api/app/schemas_public.py](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/schemas_public.py)

```python
from __future__ import annotations
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class MediaOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    
    role: Literal["cover", "gallery", "fabric_detail", "print_detail", "fit_reference"]
    position: int
    color_code: str | None = None
    storage_key: str
    public_url: str  # URL canónica completa resuelta por FastAPI hacia Cloudinary
    mime_type: str
    width_px: int
    height_px: int
    alt_text: str | None = None
    is_decorative: bool = False

class ProductCardOut(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    
    slug: str
    code: str
    name: str
    concept_summary: str | None = None
    price_cop: int
    collection_slug: str
    collection_name: str
    fit_type_code: str | None = None
    cover_storage_key: str | None = None
    cover_public_url: str | None = None  # URL canónica completa de portada resuelta
    cover_alt_text: str | None = None
    availability_status: Literal["available", "low_stock", "sold_out"]
    available_sizes: list[str]
    colors: list[dict[str, str]]

class ProductDetailOut(ProductCardOut):
    description: str | None = None
    print_technique_code: str | None = None
    print_technique_name: str | None = None
    fit_type_name: str | None = None
    print_placement: str | None = None
    fabric_composition: str | None = None
    fabric_weight_gsm: int | None = None
    care_instructions: str | None = None
    variants: list[dict[str, Any]]
    media: list[MediaOut]
    size_chart: dict[str, Any] | None = None
```

---

## 3. Tipos TypeScript (Frontend Astro)

Ubicación: [frontend/src/types/storefront.ts](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/types/storefront.ts)

```typescript
export interface MediaOut {
  role: 'cover' | 'gallery' | 'fabric_detail' | 'print_detail' | 'fit_reference';
  position: number;
  color_code?: string | null;
  storage_key: string;
  public_url: string; // URL canónica garantizada por backend
  mime_type: string;
  width_px: number;
  height_px: number;
  alt_text?: string | null;
  is_decorative: boolean;
}

export interface ProductCardOut {
  slug: string;
  code: string;
  name: string;
  concept_summary?: string | null;
  price_cop: number;
  collection_slug: string;
  collection_name: string;
  fit_type_code?: string | null;
  cover_storage_key?: string | null;
  cover_public_url?: string | null; // URL canónica garantizada por backend
  cover_alt_text?: string | null;
  availability_status: 'available' | 'low_stock' | 'sold_out';
  available_sizes: string[];
  colors: Array<{
    code: string;
    name: string;
    hex_code: string;
  }>;
}
```
