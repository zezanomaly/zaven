# Phase 1 Data Model: Gestión Dinámica de Colores para Variantes de Prendas

**Feature**: `012-dynamic-color-management`
**Date**: 2026-10-30

## 1. Modelo de Entidades de Base de Datos (PostgreSQL 16)

### 1.1 Entidad `zaven.colors` (Catálogo Maestro)
Tabla física en el esquema `zaven` que actúa como fuente de verdad persistente de la paleta de colores.

| Columna | Tipo | Nulable | Restricciones & Valores por Defecto | Descripción |
|---|---|---|---|---|
| `id` | `smallint` | No | `GENERATED ALWAYS AS IDENTITY`, `CONSTRAINT pk_colors PRIMARY KEY` | Identificador interno auto-incremental del motor. |
| `code` | `text` | No | `CONSTRAINT uq_colors_code UNIQUE`, `CHECK (code ~ '^[A-Z0-9]{2,4}$')` | Código alfanumérico en mayúsculas (2 a 4 caracteres). Segmento del SKU. Inmutable tras creación. |
| `name` | `text` | No | `CONSTRAINT uq_colors_name UNIQUE`, `CHECK (btrim(name) <> '')` | Nombre comercial descriptivo del color (ej. "Asfalto Negro", "Marfil Natural"). |
| `hex_code` | `text` | No | `CHECK (hex_code ~ '^#[0-9A-F]{6}$')` | Valor cromático en formato hexadecimal estándar `#RRGGBB` en mayúsculas. Referencia visual. |
| `is_active` | `boolean` | No | `DEFAULT true` | `true` = disponible para nuevas variantes; `false` = deshabilitado para nuevas altas, vigente para histórico. |
| `created_at` | `timestamptz` | No | `DEFAULT now()` | Marca temporal de registro. |
| `updated_at` | `timestamptz` | No | `DEFAULT now()` | Marca temporal de última modificación (actualizada vía trigger). |

#### Disparadores de Motor Asociados
1. `trg_colors_before_update_set_updated_at`: Ejecuta `zaven.tg_set_updated_at()` antes de cada `UPDATE` para mantener `updated_at = now()`.
2. `trg_colors_before_update_immutable_code`: Ejecuta `zaven.tg_immutable_columns('code')` antes de cada `UPDATE` para abortar cualquier intento de alterar la columna `code`.

---

### 1.2 Entidades Dependientes y Relaciones de Integridad

```mermaid
erDiagram
    zaven_colors ||--o{ zaven_product_variants : "color_id (ON DELETE RESTRICT)"
    zaven_colors ||--o{ zaven_product_media : "color_id (ON DELETE RESTRICT)"
    zaven_colors ||--o{ audit_change_log : "registra mutaciones"

    zaven_colors {
        smallint id PK
        text code UK
        text name UK
        text hex_code
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    zaven_product_variants {
        bigint id PK
        bigint product_id FK
        smallint color_id FK
        smallint size_id FK
        text sku UK
        boolean is_active
    }

    zaven_product_media {
        bigint id PK
        bigint product_id FK
        bigint media_asset_id FK
        smallint color_id FK
        text role
    }

    audit_change_log {
        bigint id PK
        text table_name
        text operation
        text actor
        jsonb old_data
        jsonb new_data
        timestamptz changed_at
    }
```

- **`zaven.product_variants.color_id`**: Clave foránea `REFERENCES zaven.colors (id) ON DELETE RESTRICT`. Prohíbe borrar físicamente un color si existen variantes que lo referencien. El SKU se deriva automáticamente mediante trigger como `ZVN-{PIEZA}-{COLOR}-{TALLA}`.
- **`zaven.product_media.color_id`**: Clave foránea opcional `REFERENCES zaven.colors (id) ON DELETE RESTRICT`. Prohíbe borrar físicamente un color si existen fotografías asociadas a dicho tono.

---

## 2. Esquemas de Datos del Backend (FastAPI / Pydantic v2)

```python
# backend/api/app/schemas_admin.py

class ColorCreate(In):
    """Payload para registro de un nuevo color en el catálogo."""
    code: str = Field(..., pattern=r"^[A-Z0-9]{2,4}$", description="Código alfanumérico único de 2 a 4 caracteres en mayúsculas.")
    name: str = Field(..., min_length=1, max_length=60, description="Nombre comercial del color.")
    hex_code: str = Field(..., pattern=r"^#[0-9A-F]{6}$", description="Muestra hexadecimal estándar #RRGGBB en mayúsculas.")

class ColorPatch(In):
    """Payload para actualización parcial de un color existente."""
    name: str | None = Field(None, min_length=1, max_length=60)
    hex_code: str | None = Field(None, pattern=r"^#[0-9A-F]{6}$")
    is_active: bool | None = Field(None, description="Conmutación de vigencia del color.")

class AdminColorOut(BaseModel):
    """Esquema de salida serializado para consumo de clientes administrativos."""
    code: str
    name: str
    hex_code: str
    is_active: bool
```

---

## 3. Modelos de Tipos del Frontend (TypeScript)

```typescript
// frontend/src/types/catalog.ts

export interface Color {
  code: string;
  name: string;
  hex_code: string;
  is_active: boolean;
}

export interface ColorCreateInput {
  code: string;
  name: string;
  hex_code: string;
}

export interface ColorPatchInput {
  name?: string;
  hex_code?: string;
  is_active?: boolean;
}

export interface ColorPickerState {
  colors: Color[];
  selectedColorCode: string | null;
  status: 'idle' | 'loading' | 'success' | 'empty' | 'error';
  errorMessage: string | null;
}
```

---

## 4. Máquinas de Estados y Ciclos de Vida

### 4.1 Ciclo de Vida de la Entidad Color
```mermaid
stateDiagram-v2
    [*] --> Activo : POST /admin/v1/colors
    Activo --> Inactivo : PATCH { is_active: false }
    Inactivo --> Activo : PATCH { is_active: true }
    Activo --> Eliminado : DELETE (solo si dependencias = 0)
    Inactivo --> Eliminado : DELETE (solo si dependencias = 0)
    Activo --> ErrorBloqueado : DELETE (si tiene variantes o imágenes)
    ErrorBloqueado --> Activo : Respuesta 409 Conflict
    Eliminado --> [*]
```

### 4.2 Estados de la Interfaz del Color Picker
```mermaid
stateDiagram-v2
    [*] --> Loading : Inicialización / Fetch
    Loading --> Error : Timeout (5s) o HTTP 5xx
    Error --> Loading : Clic en "Reintentar"
    Loading --> Empty : Catálogo sin colores activos
    Empty --> ModalCrear : Clic en "+ Nuevo Color"
    Loading --> Ready : Colores activos cargados (>0)
    Ready --> Selected : Selección de Swatch
    Selected --> Ready : Cambio de Selección
    Ready --> ModalCrear : Clic en "+ Nuevo Color"
    ModalCrear --> Selected : Guardado exitoso in situ
```
