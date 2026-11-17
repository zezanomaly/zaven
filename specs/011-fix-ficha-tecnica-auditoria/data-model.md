# Data Model & State Specifications: 011-fix-ficha-tecnica-auditoria

**Feature**: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas
**Branch**: `011-fix-ficha-tecnica-auditoria`
**Date**: 2026-10-30

---

## 1. Entities & Schema Definitions

### 1.1 Guía de Tallas (`SizeChart` / `zaven.size_charts`)
Representa la tabla de medidas corporales y de confección aplicable a una prenda o categoría de prendas.

| Campo | Tipo | Restricción / Validación | Descripción |
|---|---|---|---|
| `id` | `bigint` | PK, `GENERATED ALWAYS AS IDENTITY` | Identificador interno único de la guía. |
| `name` | `text` | NOT NULL, UNIQUE, `1..120` chars | Nombre comercial/técnico de la guía (ej. "Camisetas Oversized Adulto"). |
| `tolerance_cm` | `numeric(3,1)` | Opcional, `>= 0.0` | Margen de tolerancia admisible en costura (cm). |
| `notes` | `text` | Opcional, `<= 500` chars | Instrucciones o aclaraciones de patronaje. |
| `measurements` | `list[Measurement]` | Obligatorio en respuesta | Colección de medidas ordenadas por talla (`sizes.sort_order`). |

#### Sub-entidad: Medida de Talla (`Measurement` / `zaven.size_chart_measurements`)
| Campo | Tipo | Validación | Descripción |
|---|---|---|---|
| `size_code` | `text` | `sizes.code` (ej. XS, S, M, L, XL) | Código de la talla correspondiente. |
| `width_cm` | `numeric(5,2)` | `> 0` | Ancho de pecho o contorno plano en cm. |
| `length_cm` | `numeric(5,2)` | `> 0` | Largo total de la prenda en cm. |

---

### 1.2 Prenda / Pieza (`Product` / `zaven.products`)
Entidad central del catálogo administrado.

| Campo | Tipo | Validación | Descripción |
|---|---|---|---|
| `code` | `text` | PK lógica, `^[A-Z0-9_-]{2,30}$` | Código único legible de catálogo (ej. `PRU`, `DRP01-TEE01`). |
| `slug` | `text` | UNIQUE, `^[a-z0-9-]+$` | Identificador URL-friendly. |
| `name` / `title` | `text` | NOT NULL, `1..120` chars | Título comercial de la prenda. |
| `collection_slug` | `text` | NOT NULL, FK a `collections.slug` | Colección a la que pertenece la prenda. |
| `price_cop` | `integer` | Opcional en borrador, `> 0` para publicar | Precio comercial en pesos colombianos. |
| `status` | `text` | `CHECK (status IN ('draft', 'published', 'archived'))` | Estado del ciclo de vida editorial. |
| `size_chart_id` | `bigint` | FK a `size_charts.id`, NULLABLE | Guía de tallas asociada a la prenda. |
| `is_publishable` | `boolean` | Calculado en base de datos (`v_admin_product_readiness`) | `true` si cumple los 9 requisitos de publicación. |
| `issues` | `list[text]` | Array de códigos de faltantes | Lista de requisitos no satisfechos para publicación. |

---

## 2. Modelos de Datos en Interfaces (TypeScript / Pydantic)

### 2.1 Backend Pydantic (`schemas_admin.py`)
```python
class MeasurementOut(BaseModel):
    size_code: str
    width_cm: float
    length_cm: float

class AdminSizeChartOut(BaseModel):
    id: int
    name: str
    tolerance_cm: float | None = None
    notes: str | None = None
    measurements: list[MeasurementOut] = []
```

### 2.2 Frontend TypeScript (`catalog.ts`)
```typescript
export interface Measurement {
  size_code: string;
  width_cm: number;
  length_cm: number;
}

export interface SizeChart {
  id: number;
  name: string;
  tolerance_cm: number | null;
  notes: string | null;
  measurements: Measurement[];
}
```

---

## 3. Máquinas de Estado de Interfaz de Usuario

### 3.1 Estados de la Ficha Técnica (`product-detail.ts`)

```mermaid
stateDiagram-v2
    [*] --> ResolvingCode: Inicialización de página
    ResolvingCode --> Loading: Código válido resuelto (?code=PRU)
    ResolvingCode --> NotFound404: Sin código o código inválido

    state Loading {
        [*] --> FetchingProduct: api.getProductByCode()
        FetchingProduct --> FetchingAuxiliary: 200 OK
        FetchingProduct --> ProductNotFound: HTTP 404
        FetchingProduct --> ServiceError: HTTP 405 / 5xx / Network
    }

    state FetchingAuxiliary {
        [*] --> LoadCollectionsAndCharts
        LoadCollectionsAndCharts --> AuxiliaryComplete: 200 OK
        LoadCollectionsAndCharts --> AuxiliaryDegraded: Falla auxiliar (SizeCharts o Collections)
    }

    AuxiliaryComplete --> RenderReady: Carga completa de Ficha Técnica
    AuxiliaryDegraded --> RenderReady: Ficha renderizada con aviso en pestaña auxiliar

    ProductNotFound --> NotFound404: Muestra "Prenda no encontrada" + Volver
    ServiceError --> ConnectionError5xx: Muestra "Error de comunicación" + Reintentar
```

#### Transiciones y Contratos de UI:
1. **`Loading`**:
   - Cabecera: `#header-product-title` muestra "Cargando pieza...".
   - Badge: `#header-product-code` muestra el código extraído de la URL (ej. `PRU`).
   - Botón: `#btn-publish-flow` enlaza inmediatamente a `/admin/products/publish?code=PRU`.
2. **`RenderReady`**:
   - Muestra título, precio, colección y activa las 4 pestañas (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`).
   - Si las guías de tallas fallaron, la pestaña `#guia-tallas` muestra un aviso no intrusivo con reintento, sin bloquear las demás pestañas.
3. **`NotFound404`**:
   - Oculta pestañas de edición y acciones.
   - Muestra banner rojo: "Prenda no encontrada: La prenda con código `<code>` no fue encontrada en el catálogo" + botón `← Volver al Catálogo`.
4. **`ConnectionError5xx`**:
   - Muestra banner de advertencia: "Error de comunicación con el servidor: No fue posible recuperar los datos de la prenda" + botón `Reintentar`.

---

### 3.2 Estados de la Auditoría de Publicación (`publish.ts`)

```mermaid
stateDiagram-v2
    [*] --> CheckUrlCode: Inicialización de auditoría
    CheckUrlCode --> NoCodeSpecified: Sin parámetro ?code=
    CheckUrlCode --> AuditLoading: ?code=PRU presente

    state AuditLoading {
        [*] --> QueryProductAndReadiness
        QueryProductAndReadiness --> AuditReady: 200 OK
        QueryProductAndReadiness --> AuditError: Fallo de red / Servidor
    }

    AuditReady --> EvaluatingChecklist: Evaluación reactiva de los 9 requisitos
    EvaluatingChecklist --> [*]: Permite publicar si 9/9 cumplidos

    NoCodeSpecified --> EmptyStateCard: Muestra orientación + Volver al Catálogo
    AuditError --> InlineErrorBanner: Muestra banner de error + Reintentar (Cero window.alert)
```

#### Contratos de UI:
1. **`NoCodeSpecified`**:
   - Resumen muestra mensaje informativo: "No se especificó ninguna prenda para auditar".
   - Botón de retorno al catálogo sin alertas bloqueantes.
2. **`AuditError`**:
   - En lugar de `window.alert(...)`, muestra un banner integrado de error dentro de la tarjeta de auditoría: "Error al consultar los datos de la prenda. Por favor reintente la operación".
3. **`AuditReady`**:
   - Actualiza título, código, colección, precio y evalúa las 9 reglas de publicación en tiempo real.
