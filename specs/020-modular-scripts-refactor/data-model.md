# Data Model: Modular Frontend Scripts Refactoring

**Feature**: `020-modular-scripts-refactor`  
**Date**: 2026-10-31  
**Status**: Completed

## 1. Entidades Principales

### 1.1 ToastNotification
Representa un mensaje de notificación efímero gestionado por `lib/toast.ts`.

| Campo | Tipo | Requerido | Descripción | Reglas de Validación |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Sí | Identificador único de la notificación | Formato alfanumérico generado en creación (`toast_<timestamp>_<random>`) |
| `message` | `string` | Sí | Texto informativo para el usuario | No vacío; sanitizado de inyecciones HTML antes de renderizar |
| `type` | `ToastType` | Sí | Variante semántica de feedback | Valores permitidos: `'success' \| 'error' \| 'warning' \| 'info'` |
| `durationMs` | `number` | Sí | Tiempo de permanencia antes de auto-descarte | Entero positivo; por defecto 4000ms |
| `dismissible` | `boolean` | Sí | Permite descarte manual por el usuario | Por defecto `true` |
| `createdAt` | `number` | Sí | Marca de tiempo de invocación | Timestamp en milisegundos (`Date.now()`) |
| `element` | `HTMLElement \| null` | No | Nodo DOM instanciado en el contenedor | Se elimina del DOM en menos de 5ms tras expiración |

### 1.2 ViewLifecycleConfig
Configuración de arranque y ciclo de vida de página administrada por `lib/lifecycle.ts`.

| Campo | Tipo | Requerido | Descripción | Reglas de Validación |
| :--- | :--- | :--- | :--- | :--- |
| `pageId` | `string` | Sí | Identificador único de la vista | Cadena `kebab-case` (p. ej. `'admin-products'`, `'admin-audit'`) |
| `tableSelector` | `string` | No | Selector CSS del contenedor de la tabla | Debe ser un selector válido si la página incluye listado |
| `searchInputSelector`| `string` | No | Selector del campo de búsqueda reactiva | Si está presente, aplica debouncing estricto de 250ms |
| `onReady` | `() => Promise<void> \| void` | Sí | Función ejecutada tras el montaje del DOM | Invocada una sola vez tras `DOMContentLoaded` |
| `cleanup` | `() => void` | No | Callback de limpieza y reciclaje | Cancela peticiones pendientes y desuscribe listeners |

### 1.3 ModuleStateStore<T>
Estructura y métodos del contenedor de estado reactivo e inmutable para cada módulo (`*.state.ts`).

| Método / Propiedad | Firma | Descripción | Reglas de Inmutabilidad |
| :--- | :--- | :--- | :--- |
| `getState()` | `() => Readonly<T>` | Obtiene snapshot inmutable del estado | Retorna copia superficial o estructura congelada (`Object.freeze`) |
| `setState(updater)`| `(updater: Partial<T> \| ((prev: T) => T)) => void` | Actualiza el estado de forma atómica | Prohibida mutación *in-place*; deriva nueva instancia |
| `subscribe(listener)`| `(listener: (state: Readonly<T>) => void) => () => void` | Registra observador desacoplado | Retorna función de desuscripción limpia |
| `resetState()` | `() => void` | Restablece estado a valores iniciales | Obligatorio para aislamiento en suites de prueba Vitest |

---

## 2. Modelos de Renderizado Puro (Render Data Models)

Modelos de datos fuertemente tipados consumidos por las plantillas HTML en `*.render.ts`:

### 2.1 Modelos de Datos Tabulares
```typescript
export interface AuditEntry {
  id: number;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
  details?: Record<string, unknown> | null;
}

export interface CollectionItem {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  product_count: number;
  updated_at: string;
}

export interface ColorItem {
  id: number;
  name: string;
  hex: string;
  is_active: boolean;
}

export interface InventoryItem {
  sku: string;
  product_name: string;
  color_name: string;
  size: string;
  stock_quantity: number;
  low_stock_threshold: number;
}

export interface LeadItem {
  id: number;
  email: string;
  status: 'pending' | 'verified' | 'anonymized';
  created_at: string;
}

export interface ProductItem {
  code: string;
  name: string;
  category: string;
  base_price: number;
  is_published: boolean;
  total_variants: number;
}

export interface VariantItem {
  sku: string;
  color_code: string;
  color_name: string;
  size: string;
  price: number;
  stock: number;
}
```

---

## 3. Máquina de Estados y Transiciones

### 3.1 Ciclo de Vida de Notificaciones Toast
```mermaid
stateDiagram-v2
    [*] --> Queued: showToast(msg, type, opts)
    Queued --> Rendered: Montaje en #toast-container (<5ms)
    Rendered --> DismissTimerActive: Inicio de temporizador (durationMs)
    DismissTimerActive --> FadingOut: Expiración de tiempo o Clic en Cerrar
    FadingOut --> Unmounted: Transición CSS terminada
    Unmounted --> [*]: Nodo eliminado del DOM y timer limpiado
```

### 3.2 Ciclo de Vida del Estado de Vista y Manejo de Concurrencia
```mermaid
stateDiagram-v2
    [*] --> InitialState: Inicialización de módulo
    InitialState --> Loading: Petición de datos (asigna AbortController)
    Loading --> Success: Datos recibidos correctamente
    Loading --> Aborted: Nueva interacción del usuario (invoca signal.abort())
    Loading --> Error: Fallo de red / validación (no 404 ni abort)
    Aborted --> Loading: Reintento con nueva señal
    Success --> [*]: Navegación / resetState()
    Error --> [*]: Navegación / resetState()
```
