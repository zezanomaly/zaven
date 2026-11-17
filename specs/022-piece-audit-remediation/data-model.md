# Data Model & State Architecture: Proceso de Auditoría y Ficha Técnica de Piezas

**Feature**: `022-piece-audit-remediation`
**Status**: Completed

Este documento detalla el modelo de datos relacional, las entidades de dominio, los esquemas de transferencia, las reglas de validación en motor de base de datos y FastAPI, y las máquinas de estado de auditoría.

---

## 1. Diagrama Entidad-Relación

```mermaid
erDiagram
    COLLECTIONS ||--o{ PRODUCTS : "contiene"
    FIT_TYPES ||--o{ PRODUCTS : "clasifica silueta de"
    PRINT_TECHNIQUES ||--o{ PRODUCTS : "aplica técnica a"
    SIZE_CHARTS ||--o{ PRODUCTS : "asigna medidas a"
    
    PRODUCTS ||--|{ PRODUCT_VARIANTS : "posee variantes"
    COLORS ||--o{ PRODUCT_VARIANTS : "define color de"
    SIZES ||--o{ PRODUCT_VARIANTS : "define talla de"
    
    PRODUCTS ||--o{ PRODUCT_MEDIA : "asocia fotos a"
    COLORS ||--o{ PRODUCT_MEDIA : "asigna portada por color a"
    MEDIA_ASSETS ||--o{ PRODUCT_MEDIA : "proporciona archivo para"
    
    SIZE_CHARTS ||--|{ SIZE_CHART_MEASUREMENTS : "contiene medidas"
    SIZES ||--o{ SIZE_CHART_MEASUREMENTS : "mide talla en"

    PRODUCTS {
        bigint id PK
        text code UK "Código de negocio (ej. OVER01)"
        text name "Nombre comercial"
        text slug UK
        bigint price_cop "Precio en COP (>= 1000)"
        text status "draft | published | archived"
        smallint fit_type_id FK
        smallint print_technique_id FK
        text fabric_composition "Composición textil"
        smallint fabric_weight_gsm "Gramaje g/m2 (1..1000)"
        text care_instructions "Instrucciones cuidado"
        bigint size_chart_id FK
        timestamptz specs_verified_at "Certificación técnica humana"
    }

    PRODUCT_VARIANTS {
        bigint id PK
        bigint product_id FK
        smallint color_id FK
        smallint size_id FK
        text sku UK "ZVN-{PIEZA}-{COLOR}-{TALLA}"
        boolean is_active "Disponibilidad comercial"
    }

    PRODUCT_MEDIA {
        bigint id PK
        bigint product_id FK
        bigint media_asset_id FK
        smallint color_id FK "Color específico (NULL = neutro)"
        text role "cover | gallery"
        smallint position
    }

    SIZE_CHART_MEASUREMENTS {
        bigint size_chart_id PK,FK
        smallint size_id PK,FK
        numeric width_cm "Ancho en cm (> 0)"
        numeric length_cm "Largo en cm (> 0)"
    }
```

---

## 2. Entidades y Esquemas de Transferencia

### 2.1. Entidad: `Product` (Pieza)
Tabla PostgreSQL: `zaven.products`

| Columna | Tipo DB | Restricción / Formato | Mapeo API (`ProductPatch` / `ProductOut`) |
|---|---|---|---|
| `code` | `text NOT NULL` | `UNIQUE`, `~ '^[A-Z0-9]{2,8}$'` | `code: str` |
| `name` | `text NOT NULL` | `char_length BETWEEN 1 AND 120` | `name: str` |
| `slug` | `text NOT NULL` | `UNIQUE`, `~ '^[a-z0-9]+(-[a-z0-9]+)*$'` | `slug: str` |
| `price_cop` | `bigint` | `> 0`, `ge=1000` | `price_cop: int \| None` |
| `status` | `text NOT NULL` | `'draft' \| 'published' \| 'archived'` | `status: Status` |
| `fit_type_id` | `smallint` | FK a `fit_types(id)` | Traducido desde `fit_type_code: str \| None` |
| `print_technique_id` | `smallint` | FK a `print_techniques(id)` | Traducido desde `print_technique_code: str \| None` |
| `fabric_composition` | `text` | Longitud máx. 200 caracteres | `fabric_composition: str \| None` |
| `fabric_weight_gsm` | `smallint` | `BETWEEN 1 AND 1000` | `fabric_weight_gsm: int \| None` |
| `care_instructions` | `text` | Longitud máx. 1000 caracteres | `care_instructions: str \| None` |
| `size_chart_id` | `bigint` | FK a `size_charts(id)` | `size_chart_id: int \| None` |
| `specs_verified_at` | `timestamptz`| `NULL` o fecha de verificación | Asignado vía `specs_verified: bool \| None` |

### 2.2. Entidades de Referencia: `FitType` y `PrintTechnique`
Tablas: `zaven.fit_types`, `zaven.print_techniques`
- `code text NOT NULL UNIQUE`: Patrón `^[a-z][a-z0-9_]*$`, longitud máx. 40 caracteres.
- `name text NOT NULL`: Nombre legible para la interfaz (ej. "Oversize", "Regular", "Serigrafía", "DTF").

### 2.3. Entidad: `ProductVariant`
Tabla: `zaven.product_variants`
- `sku text NOT NULL UNIQUE`: Código inmutable derivado bajo la regla canónica oficial:
  `^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$`
- `is_active boolean NOT NULL DEFAULT true`: Bandera de disponibilidad comercial.

### 2.4. Entidad: `ProductMedia`
Tabla: `zaven.product_media`
- `role text NOT NULL`: `'cover' | 'gallery' | 'fabric_detail' | 'print_detail' | 'fit_reference'`
- `color_id smallint`: Clave foránea al color específico de la prenda.

---

## 3. Máquina de Estados: Transición de Pieza y Auditoría

```mermaid
stateDiagram-v2
    [*] --> Draft : Creación de la Pieza

    state Draft {
        [*] --> Incomplete : Faltan campos o especificaciones
        Incomplete --> Incomplete : Edición de Datos Generales
        Incomplete --> ReadyToPublish : 9 de 9 Criterios Aprobados
        ReadyToPublish --> Incomplete : Eliminación o alteración de datos requeridos
    }

    Draft --> Published : Publicar Prenda (Trigger diferido valida 9 reglas)
    
    state Published {
        [*] --> ActiveStorefront : Prenda visible en vitrina pública
    }

    Published --> Draft : Despublicar prenda
    Draft --> Archived : Archivar prenda
    Published --> Archived : Archivar prenda
    Archived --> [*] : Solo lectura
```

### 3.1. Condiciones de Transición de Auditoría (Los 9 Criterios)

| Criterio | Requisitos para Estado APROBADO (✓) | Condición para PENDIENTE (✗) |
|---|---|---|
| **1. Precio Comercial** | `price_cop >= 1000` | `price_cop == null` o `price_cop < 1000` |
| **2. Corte / Fit** | `fit_type_id != null` o `fit_type_code != null` | No asignado / null |
| **3. Técnica Impresión** | `print_technique_id != null` o `print_technique_code != null` | No asignado / null |
| **4. Composición y Gramaje** | `fabric_composition != ''` **Y** `fabric_weight_gsm > 0` | Falta composición **O** falta gramaje |
| **5. Instrucciones Cuidado** | `care_instructions != ''` (máx. 1.000 chars) | No diligenciado / vacío |
| **6. Verificación Humana** | `specs_verified_at != null` | `specs_verified_at == null` |
| **7. Variantes con SKU** | Al menos 1 variante con `is_active == true` y SKU canónico | Cero variantes activas o SKU inválido |
| **8. Portada por Color** | Para todo color en variantes activas, existe portada con ese color | Falta portada para al menos un color activo |
| **9. Guía de Tallas** | Guía vinculada y con medidas (`width_cm > 0`, `length_cm > 0`) para todas las tallas activas | Sin guía vinculada o faltan medidas por talla |
