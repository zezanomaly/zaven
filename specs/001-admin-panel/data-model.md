# Data Model & Type Definitions: Panel Administrador ZAVEN

**Feature**: [spec.md](./spec.md) | **Branch**: `001-admin-panel` | **Date**: 2026-10-26

Este documento define las estructuras de datos, interfaces TypeScript, restricciones de validación y transiciones de estado que gobiernan la capa frontend del panel administrativo en `src/types/` y `src/lib/api.ts`.

---

## 1. Entidades del Dominio

### 1.1 Colección (`Collection`)
Representa un lanzamiento o drop temático de la marca.

```typescript
export type CollectionStatus = 'draft' | 'upcoming' | 'published' | 'archived';

export interface Collection {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  status: CollectionStatus;
  launch_at: string | null; // ISO 8601 UTC
  created_at: string;
  updated_at: string;
}

export interface CollectionCreateInput {
  slug: string;
  title: string;
  description?: string;
  status: CollectionStatus;
  launch_at?: string | null;
}

export interface CollectionUpdateInput {
  title?: string;
  description?: string;
  status?: CollectionStatus;
  launch_at?: string | null;
}
```

**Reglas de Validación**:
- `slug`: Obligatorio, único, en minúsculas con guiones (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
- Si `status === 'published'`, `launch_at` es estrictamente obligatorio (`!= null`).
- Si `status === 'upcoming'`, la interfaz debe advertir que los productos vinculados no se expondrán al público antes de `launch_at`.
- Si `status === 'archived'`, las piezas vinculadas se señalan como no disponibles comercialmente.

---

### 1.2 Pieza / Producto (`Product`)
Prenda ilustrada del catálogo de ZAVEN.

```typescript
export type ProductStatus = 'draft' | 'published' | 'archived';

export interface Product {
  id: number;
  code: string; // ej. "DRP01-TEE01"
  slug: string;
  title: string;
  description: string | null;
  collection_id: number;
  price_cop: number | null; // Entero en COP; no nulo si publicada
  status: ProductStatus;
  fit_type_id: number | null; // 1: Oversized, 2: Regular
  print_technique_id: number | null; // 1: Serigrafía, 2: DTG
  fabric_composition: string | null;
  care_instructions: string | null;
  specs_verified_at: string | null; // ISO 8601 cuando un humano valida la ficha
  size_chart_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProductDetail extends Product {
  collection?: Collection;
  variants: ProductVariant[];
  media: ProductMediaDetail[];
  size_chart?: SizeChartDetail;
}
```

**Reglas de Publicación (Requisitos Diferidos R-06 / FR-009)**:
Para pasar a `status: 'published'`, la pieza debe cumplir simultáneamente:
1. `price_cop > 0`
2. `fit_type_id != null`
3. `print_technique_id != null`
4. `fabric_composition` no vacío
5. `care_instructions` no vacío
6. `specs_verified_at != null` (revisión humana)
7. `size_chart_id != null`
8. Al menos una variante activa (`is_active: true`)
9. Al menos una imagen con `is_cover: true`
10. La guía de tallas debe contener medidas para todas las tallas presentes en las variantes activas.

---

### 1.3 Variante de Producto (`ProductVariant`)
Combinación física de pieza, color y talla.

```typescript
export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string; // ZVN-{PIEZA}-{COLOR}-{TALLA}
  color_code: string; // ej. "NEG", "MAR", "NAR"
  color_name?: string;
  size_code: string; // "XS", "S", "M", "L", "XL", "XXL"
  is_active: boolean;
  on_hand?: number; // Existencia calculada desde inventory_levels
  low_stock_threshold?: number; // Umbral de alerta (default 5)
}

export interface VariantCreateInput {
  color_code: string;
  size_code: string;
  is_active: boolean;
}
```

**Regla de Negocio del SKU (R-04 / FR-007)**:
- Calculado automáticamente como: `ZVN-${productCode}-${colorCode}-${sizeCode}` en mayúsculas.
- Es inmutable: no se edita directamente en ningún formulario.

---

### 1.4 Existencia y Movimiento de Inventario (`InventoryLevel`, `InventoryMovement`)
Libro mayor inmutable y saldos derivados.

```typescript
export type MovementReason = 'initial_stock' | 'restock' | 'adjustment' | 'write_off';

export interface InventoryLevel {
  variant_id: number;
  sku: string;
  on_hand: number; // Siempre >= 0
  low_stock_threshold: number;
  is_low_stock: boolean; // on_hand <= low_stock_threshold
  product_title?: string;
  color_code?: string;
  size_code?: string;
}

export interface InventoryMovement {
  id: number;
  variant_id: number;
  sku: string;
  quantity_delta: number; // Positivo para entradas, negativo para mermas/ajustes hacia abajo
  reason: MovementReason;
  notes: string | null;
  created_by: string; // Operador (correo verificado o actor)
  created_at: string;
}

export interface MovementCreateInput {
  variant_id: number;
  quantity_delta: number; // != 0
  reason: MovementReason;
  notes?: string;
}
```

**Reglas de Inventario (R-12, R-13, R-16 / FR-011, FR-012)**:
- Queda prohibida la edición manual de `on_hand`.
- El saldo resultante proyectado (`on_hand + quantity_delta`) debe ser `>= 0`. Si es menor, la API/Simulador rechaza con HTTP 409 `insufficient_stock`.
- La cantidad delta nunca puede ser 0.

---

### 1.5 Guía de Tallas y Medidas (`SizeChart`, `SizeChartMeasurement`)

```typescript
export interface SizeChart {
  id: number;
  code: string; // ej. "CHART-OVERSIZED-TEE"
  name: string;
  description: string | null;
}

export interface SizeChartMeasurement {
  id: number;
  chart_id: number;
  size_code: string; // "S", "M", "L", etc.
  measurement_name: string; // "pecho", "largo", "manga"
  value_cm: number;
  tolerance_cm: number;
}

export interface SizeChartDetail extends SizeChart {
  measurements: SizeChartMeasurement[];
}
```

---

### 1.6 Recursos Multimedia (`MediaAsset`, `ProductMedia`)

```typescript
export interface MediaAsset {
  id: number;
  storage_key: string;
  mime_type: 'image/webp' | 'image/avif' | 'image/jpeg' | 'image/png' | 'image/svg+xml';
  width: number;
  height: number;
  checksum_sha256: string;
  alt_text: string | null; // Obligatorio si is_decorative === false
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

**Regla de Portada (R-08 / FR-008)**:
- Máximo una portada (`is_cover: true`) por combinación de (producto, color).

---

### 1.7 Interesados y Lista de Lanzamiento (`Lead`, `LaunchListRow`)

```typescript
export interface LaunchListRow {
  public_id: string; // UUID v4
  email: string;
  full_name: string | null;
  consent_given_at: string; // ISO 8601
  consent_policy_version: string;
}

export interface AnonymizeResponse {
  success: boolean;
  anonymized_at: string;
  public_id: string;
}
```

---

### 1.8 Bitácora de Auditoría (`ChangeLogEntry`)

```typescript
export type AuditAction = 'INSERT' | 'UPDATE' | 'DELETE';

export type AuditedTable = 
  | 'collections'
  | 'products'
  | 'product_variants'
  | 'inventory_movements'
  | 'size_charts'
  | 'size_chart_measurements'
  | 'media_assets'
  | 'product_media'
  | 'leads'
  | 'subscriptions';

export interface ChangeLogEntry {
  id: number;
  table_name: AuditedTable;
  record_id: string;
  action: AuditAction;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  actor: string; // Enmascarado en la visualización
  created_at: string;
}
```

---

## 2. Modelos de Error y Validación de la API

```typescript
export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: {
    missing?: PublicationMissingRequirement[];
    [key: string]: unknown;
  };
}

export interface PublicationMissingRequirement {
  requirement: string; // ej. "cover_image", "size_chart_measurements", "price_cop"
  field: string; // pestaña o campo correspondiente
  message: string; // descripción accionable en español
}

export interface ApiResponseError {
  error: ApiErrorDetail;
  request_id: string;
}
```

---

## 3. Estado de Sesión y Modo Demostración en `sessionStorage`

```typescript
export interface AuthSessionState {
  token: string | null; // Guardado en zaven_session_token
  operator_email: string | null; // Guardado en zaven_session_operator
  authenticated_at: string | null;
}

export interface DemoStorageKeys {
  COLLECTIONS: 'zaven_demo_collections';
  PRODUCTS: 'zaven_demo_products';
  VARIANTS: 'zaven_demo_variants';
  INVENTORY_LEVELS: 'zaven_demo_inventory_levels';
  MOVEMENTS: 'zaven_demo_movements';
  LEADS: 'zaven_demo_leads';
  SIZE_CHARTS: 'zaven_demo_size_charts';
  AUDIT_LOG: 'zaven_demo_audit_log';
  INITIALIZED: 'zaven_demo_initialized';
}
```
