# Data Model & Schema Definitions: Integración de Cloudinary para Carga de Imágenes

**Feature**: `009-cloudinary-image-upload`  
**Date**: 2026-10-28  
**Status**: Completed  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Modelo de Datos Relacional (PostgreSQL 16)

La persistencia de metadatos de medios se apoya en dos tablas existentes en el esquema `zaven`, respetando el Principio I de la Constitución ZAVEN (Integridad en Motor y prohibición estricta de binarios en base de datos):

```mermaid
erDiagram
    products ||--o{ product_media : "tiene fotos asociadas"
    colors ||--o{ product_media : "asocia variante de color"
    media_assets ||--o{ product_media : "activo referenciado"

    media_assets {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        text storage_key UK "Clave única del objeto en bucket/cloud (1..512 chars)"
        text mime_type "image/webp, image/avif, image/jpeg, image/png, image/svg+xml"
        integer width_px "Ancho en píxeles > 0"
        integer height_px "Alto en píxeles > 0"
        bigint byte_size "Tamaño en bytes > 0 (máx. 10,485,760)"
        text checksum_sha256 "Digest SHA-256 en minúsculas (64 hex)"
        text alt_text "Texto alternativo descriptivo (máx. 300 chars)"
        boolean is_decorative "true = imagen decorativa (alt vacío)"
        timestamptz created_at "Fecha y hora de registro"
    }

    product_media {
        bigint id PK "GENERATED ALWAYS AS IDENTITY"
        bigint product_id FK "Prenda asociada"
        bigint media_asset_id FK "Activo multimedia asociado"
        bigint color_id FK "Color específico (NULL = aplica a todos)"
        text role "cover, gallery, fabric_detail, print_detail, fit_reference"
        integer position "Orden relativo de visualización"
    }
```

---

## 2. Restricciones de Integridad y Triggers de Base de Datos

### Tabla `zaven.media_assets`
- **Clave primaria**: `CONSTRAINT pk_media_assets PRIMARY KEY (id)`.
- **Clave única**: `CONSTRAINT uq_media_assets_storage_key UNIQUE (storage_key)`.
- **Longitud de clave**: `CONSTRAINT ck_media_assets_storage_key_length CHECK (char_length(storage_key) BETWEEN 1 AND 512)`.
- **Tipos MIME autorizados**: `CONSTRAINT ck_media_assets_mime_type_allowed CHECK (mime_type IN ('image/webp','image/avif','image/jpeg','image/png','image/svg+xml'))`.
- **Dimensiones positivas**: `CONSTRAINT ck_media_assets_dimensions_positive CHECK (width_px > 0 AND height_px > 0)`.
- **Peso positivo**: `CONSTRAINT ck_media_assets_byte_size_positive CHECK (byte_size > 0)`.
- **Formato SHA-256**: `CONSTRAINT ck_media_assets_checksum_sha256_format CHECK (checksum_sha256 ~ '^[0-9a-f]{64}$')`.
- **Longitud máxima de texto alternativo**: `CONSTRAINT ck_media_assets_alt_text_length CHECK (alt_text IS NULL OR char_length(alt_text) <= 300)`.
- **Accesibilidad universal obligatoria**:
  ```sql
  CONSTRAINT ck_media_assets_alt_text_or_decorative
    CHECK (is_decorative OR (alt_text IS NOT NULL AND btrim(alt_text) <> ''))
  ```
- **Inmutabilidad del archivo**:
  `CREATE TRIGGER trg_media_assets_before_update_immutable_file BEFORE UPDATE ON zaven.media_assets FOR EACH ROW ...` (impide modificar `storage_key`, `checksum_sha256`, `mime_type`, `width_px`, `height_px`, `byte_size`).

### Tabla `zaven.product_media`
- **Portada única por color**: Disparador diferido de publicación que valida que cada color de una prenda publicada tenga exactamente una imagen con `role = 'cover'`.
- **Protección de publicación**: No se puede desasociar la imagen de portada de una prenda si el producto se encuentra en estado `published`.

---

## 3. Esquemas Pydantic v2 (Backend)

En `backend/api/app/schemas_admin.py`:

```python
class MediaUploadOut(BaseModel):
    """Metadatos retornados al completar la carga directa a Cloudinary."""
    id: int
    storage_key: str
    public_url: str
    mime_type: str
    width_px: int
    height_px: int
    byte_size: int
    checksum_sha256: str

class ProductMediaCreate(In):
    """Asociación de un activo multimedia existente a una prenda."""
    media_asset_id: int
    role: MediaRole = "gallery"
    position: int = Field(0, ge=0, le=32767)
    color_code: str | None = Field(None, pattern=r"^[A-Z0-9]{2,4}$")

class ProductMediaOut(BaseModel):
    id: int
    media_asset_id: int
    storage_key: str
    role: MediaRole
    position: int
    color_code: str | None
```

---

## 4. Tipos e Interfaces TypeScript (Frontend)

En `frontend/src/types/catalog.ts`:

```typescript
export interface MediaUploadOut {
  id: number;
  storage_key: string;
  public_url: string;
  mime_type: string;
  width_px: number;
  height_px: number;
  byte_size: number;
  checksum_sha256: string;
}

export interface MediaAsset {
  id: number;
  storage_key: string;
  mime_type: string;
  width: number;
  height: number;
  checksum_sha256: string;
  alt_text: string | null;
  is_decorative: boolean;
  public_url: string;
}

export interface ProductMediaDetail {
  id: number;
  product_id: number;
  media_asset_id: number;
  color_code: string | null;
  is_cover: boolean;
  sort_order: number;
  asset: MediaAsset;
}
```
