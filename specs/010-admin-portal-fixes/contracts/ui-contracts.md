# UI & Interaction Contracts: Auditoría Funcional y Mejoras del Sitio Administrador

**Feature Branch**: `010-admin-portal-fixes` | **Date**: 2026-10-29

Este documento formaliza los contratos de interfaz de usuario, eventos, enrutamiento del cliente y componentes interactivos para el Sitio Administrador.

---

## 1. Contrato de Enrutamiento Dinámico de Piezas (`ProductDetailRoute`)

Garantiza la navegación universal hacia la ficha técnica de cualquier prenda registrada sin errores 404.

### Esquema de URLs
- **Ruta Canónica de Detalle**: `/admin/products/detail?code={PRODUCT_CODE}`
- **Ruta Retrocompatible / Enrutador**: `/admin/products/{PRODUCT_CODE}`
  - Si Astro devuelve 404 en el servidor estático, `frontend/src/pages/404.astro` detecta si el pathname inicia con `/admin/products/` (excluyendo `/publish` e `/index`) y realiza una redirección síncrona en cliente hacia `/admin/products/detail?code={PRODUCT_CODE}`.

### Parámetros Aceptados
| Parámetro | Ubicación | Formato / Validación | Comportamiento |
|---|---|---|---|
| `code` | Query string (`?code=...`) o último segmento de Path | Patrón `^[A-Z0-9_-]{3,30}$` | Carga asíncrona de datos de la prenda |
| Hash de pestaña | Hash URL (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`) | Enumeración de pestañas | Activa la pestaña correspondiente de forma inmediata |

### Contrato de Respuestas de Interfaz
- **Prenda Existente**: Se carga la información en el DOM, se actualizan los badges de estado/colección y se habilita la edición de variantes y galería multimedia.
- **Prenda Inexistente (Error 404 controlado)**: Oculta las pestañas y presenta el bloque `#product-not-found`:
  - Mensaje: "La prenda con código '{CODE}' no fue encontrada en el catálogo."
  - Botón: `<a href="/admin/products" class="btn btn-secondary">&larr; Volver al Catálogo</a>`.

---

## 2. Contrato del Controlador de Tablas (`TableController`)

Componente/módulo agnóstico para administración de tablas con paginación, filtros y ordenamiento.

### Interfaz TypeScript
```typescript
export interface TableControllerOptions<T> {
  tableElement: HTMLTableElement;
  tbodyElement: HTMLTableSectionElement;
  paginationContainer?: HTMLElement | null;
  searchInput?: HTMLInputElement | null;
  filterSelectors?: Record<string, HTMLSelectElement | null>;
  initialPageSize?: 10 | 25 | 50;
  sortableColumns?: Record<string, (a: T, b: T, dir: 'asc' | 'desc') => number>;
  searchPredicate?: (item: T, query: string) => boolean;
  filterPredicate?: (item: T, filters: Record<string, string>) => boolean;
  rowRenderer: (item: T, index: number) => string;
  onStateChange?: (state: TableState) => void;
  syncWithUrl?: boolean;
}
```

### Contrato de Estructura DOM de la Tabla
```html
<div class="table-scroll-container" role="region" aria-label="Tabla desplazable" tabindex="0">
  <table class="admin-table">
    <thead>
      <tr>
        <th data-sort-key="code" tabindex="0" role="button" aria-sort="none">
          Código <span class="sort-icon" aria-hidden="true">▲▼</span>
        </th>
        <!-- ... columnas ... -->
      </tr>
    </thead>
    <tbody id="table-body">
      <!-- Inyección de filas -->
    </tbody>
  </table>
</div>
<nav class="pagination-bar" aria-label="Paginación de resultados">
  <div class="pagination-info" aria-live="polite">Mostrando 1-10 de 45 registros</div>
  <div class="pagination-controls">
    <button type="button" class="btn-page btn-page-prev" aria-label="Página anterior">&larr;</button>
    <span class="page-current" aria-current="page">1</span>
    <button type="button" class="btn-page btn-page-next" aria-label="Página siguiente">&rarr;</button>
  </div>
  <div class="pagination-size-selector">
    <label for="page-size">Por página:</label>
    <select id="page-size" class="form-select form-select-sm">
      <option value="10" selected>10</option>
      <option value="25">25</option>
      <option value="50">50</option>
    </select>
  </div>
</nav>
```

---

## 3. Contrato de Tooltips Accesibles (`AdminTooltip`)

### Activación y Atributos
Cualquier control interactivo que incluya `data-tooltip` adquiere soporte automático de ayuda contextual:
```html
<button
  type="button"
  class="btn btn-secondary btn-sm"
  data-tooltip="Ver historial detallado de cambios de este registro"
  data-tooltip-position="top"
>
  Ver Diff
</button>
```

### Contrato de Eventos y Comportamiento
- **Disparadores**: `mouseenter` + `focusin` (teclado).
- **Destructores**: `mouseleave` + `focusout` + tecla `Escape`.
- **Evasión de Viewport**:
  - Si `coordenada_Y - altura_tooltip < 10px`, se reposiciona automáticamente en la parte inferior (`data-placement="bottom"`).
  - Si el extremo derecho sobrepasa `window.innerWidth - 12px`, se alinea hacia la izquierda.
- **Accesibilidad**: Inyecta dinámicamente un elemento flotante con `role="tooltip"` e id único `tt-{timestamp}`, vinculándolo con `aria-describedby` en el elemento disparador.

---

## 4. Contrato de Modales Interactivas

### 4.1. Modal de Registro de Movimiento (`#modal-movement`)
- **Apertura desde Fila**:
  - Recibe atributo `data-variant-id="{id}"`.
  - El campo `#mov-variant-id` se llena con el ID, y el selector de variante se oculta o deshabilita mostrando el SKU de la fila en texto fijo.
- **Apertura desde Cabecera General**:
  - Se activa el selector desplegable `#mov-variant-select` con todas las variantes del catálogo ordenadas por SKU.
  - Al cambiar de opción en el selector, se actualizan dinámicamente la prenda, el saldo actual y la proyección reactiva.
- **Validaciones en Envío**:
  - `delta === 0` -> Mensaje: `"La variación de unidades no puede ser igual a 0."`
  - `projected_stock < 0` -> Mensaje: `"Rechazado: La baja solicitada excede las existencias físicas en bodega."`
  - `reason === ""` -> Mensaje: `"Debe seleccionar un motivo contable justificado."`

### 4.2. Modal de Inspección de Diferencias (`#modal-audit-detail`)
- **Encabezado**: Entidad auditada, ID de fila, actor, fecha y badge semántico de la operación (`INSERT`, `UPDATE`, `DELETE`).
- **Cuerpo Comparativo (UPDATE)**:
  ```html
  <table class="diff-table">
    <thead>
      <tr>
        <th>Atributo Modificado</th>
        <th>Valor Anterior</th>
        <th>Valor Posterior</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>price_cop</code></td>
        <td class="diff-removed">$ 120.000</td>
        <td class="diff-added">$ 135.000</td>
      </tr>
    </tbody>
  </table>
  ```
- **Cuerpo (INSERT)**: Lista clave-valor de datos iniciales con distintivo visual verde.
- **Cuerpo (DELETE)**: Lista clave-valor de datos suprimidos con distintivo visual rojo.
