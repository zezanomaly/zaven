# Data Model & Entity Specifications: Auditoría Funcional y Mejoras del Sitio Administrador

**Feature Branch**: `010-admin-portal-fixes` | **Date**: 2026-10-29

Este documento especifica las entidades, esquemas de datos, validaciones y máquinas de estado para los componentes actualizados del Sitio Administrador.

---

## 1. Evento de Auditoría y Comparación de Diferencias (`ChangeLogEntry`)

Representa una mutación atómica en los datos del sistema registrada de forma inmutable en PostgreSQL (`audit.change_log`).

### Atributos y Tipos
| Atributo | Tipo | Descripción | Restricciones / Reglas |
|---|---|---|---|
| `id` | `integer` (bigint) | Identificador secuencial único del cambio | `pk_change_log`, obligatorio |
| `changed_at` | `string` (ISO 8601) | Marca temporal de la transacción | Inmutable |
| `actor` | `string` | Identidad del operador o proceso | Formato `google:{email}` o `key:{name}` |
| `table_name` | `string` | Nombre de la entidad/tabla afectada | Longitud 1 a 63 caracteres |
| `record_id` | `string` | Clave primaria de la fila afectada | Máx. 80 caracteres |
| `action` | `string` | Naturaleza de la operación | `INSERT`, `UPDATE` o `DELETE` (`ck_change_log_action_valid`) |
| `changed_columns` | `string[] \| null` | Lista de atributos mutados | Obligatorio en `UPDATE`, nulo en `INSERT` y `DELETE` |
| `old_values` | `Record<string, any> \| null` | Estado previo de la fila | Nulo en `INSERT`, obligatorio en `UPDATE` y `DELETE` |
| `new_values` | `Record<string, any> \| null` | Estado resultante de la fila | Obligatorio en `INSERT` y `UPDATE`, nulo en `DELETE` |

### Regla de Enmascaramiento (Habeas Data)
Al deserializar y renderizar `old_values` y `new_values`:
- Campos de correo (`email`): Se ofuscan mostrando únicamente iniciales y dominio (ej. `j***@zaven.co`).
- Campos sensibles suprimidos por derecho al olvido: Se exhiben con el valor literal `"[redacted]"`.

---

## 2. Prenda con Portada Visual y Navegación Dinámica (`ProductSummary`)

Representa la prenda en el listado del catálogo y la navegación hacia su ficha técnica.

### Atributos y Tipos
| Atributo | Tipo | Descripción | Regla de Validación |
|---|---|---|---|
| `id` | `integer` | Identificador interno | Solo uso interno del backend |
| `code` | `string` | Código de referencia inmutable | Patrón `^[A-Z0-9_-]{3,30}$` (ej. `DRP01-TEE01`, `DIST`) |
| `title` | `string` | Título comercial de la prenda | Longitud 3 a 120 caracteres |
| `collection_id` | `integer` | Clave foránea de colección | Obligatorio |
| `category` | `string` | Categoría de indumentaria | Valores permitidos: Camisetas, Buzos, Chaquetas, etc. |
| `price_cop` | `integer` | Precio de venta en pesos colombianos | Entero positivo `>= 1000`, múltiplos de 1000 |
| `status` | `string` | Estado del ciclo de vida editorial | `draft`, `published`, `archived` |
| `cover_image_url` | `string \| null` | URL de la imagen de portada principal | URL segura HTTPS hacia Cloudinary o placeholder local |
| `media_count` | `integer` | Total de imágenes asociadas en galería | Entero `>= 0` |

### Máquina de Estados de la Prenda
```mermaid
stateDiagram-v2
    [*] --> draft: Creación inicial
    draft --> published: Publicación aprobada (9 requisitos)
    published --> archived: Retiro de temporada / Descontinuado
    archived --> draft: Reactivación para rediseño
```

---

## 3. Movimiento Contable de Inventario (`InventoryMovementInput`)

Payload de entrada para asentar una alteración física o ajuste contable de existencias.

### Atributos y Validaciones
| Atributo | Tipo | Descripción | Validación Estricta |
|---|---|---|---|
| `variant_id` | `integer` | Identificador de la variante afectada | Debe existir en `zaven.product_variants` |
| `quantity_delta` | `integer` | Variación en unidades | Entero distinto de 0 (`delta != 0`). Positivo: entrada; Negativo: salida |
| `reason` | `string` | Motivo contable obligatorio | `initial_stock`, `restock`, `adjustment`, `write_off` |
| `notes` | `string \| null` | Justificación, guía o lote | Opcional, longitud máx. 500 caracteres |

### Proyección y Regla de Invarianza
- `saldo_actual`: Existencias actuales en `zaven.inventory_levels.on_hand`.
- `saldo_proyectado = saldo_actual + quantity_delta`.
- **Invarianza**: `saldo_proyectado >= 0`. Si `saldo_proyectado < 0`, el sistema rechaza la operación antes de persistir (`insufficient_stock`).

---

## 4. Estado de Paginación y Filtrado de Tablas (`TableState`)

Estructura de estado en memoria administrada por el controlador agnóstico de tablas.

### Atributos y Valores Predeterminados
| Atributo | Tipo | Predeterminado | Descripción |
|---|---|---|---|
| `currentPage` | `integer` | `1` | Página actual activa (`>= 1`) |
| `pageSize` | `integer` | `10` | Registros por página. Opciones permitidas: `10`, `25`, `50` |
| `totalRecords` | `integer` | `0` | Total de registros tras aplicar filtros |
| `sortColumn` | `string \| null` | `null` | Nombre de la columna activa de ordenamiento |
| `sortDirection` | `'asc' \| 'desc' \| null` | `null` | Sentido del ordenamiento interactivo |
| `searchQuery` | `string` | `""` | Texto de búsqueda ingresado por el operador |
| `filterValues` | `Record<string, string>` | `{}` | Mapeo de selectores adicionales (ej. colección, estado) |

### Transición de Paginación ante Filtros
Cualquier alteración en `searchQuery` o `filterValues` transiciona el estado inmediatamente a `currentPage = 1` para prevenir pantallas vacías fuera de rango.

---

## 5. Activo Multimedia y Regla de Portada (`MediaAsset`)

### Atributos y Restricciones
| Atributo | Tipo | Descripción | Validación |
|---|---|---|---|
| `id` | `integer` | Identificador de activo | Clave primaria |
| `public_url` | `string` | URL pública HTTPS | Servida desde Cloudinary |
| `byte_size` | `integer` | Tamaño del archivo binario | Máximo 10 MB = 10,485,760 bytes |
| `mime_type` | `string` | Tipo de contenido | `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml` |
| `alt_text` | `string \| null` | Descripción de accesibilidad | Obligatorio salvo si `is_decorative = true` |
| `is_decorative` | `boolean` | Imagen puramente estética | Booleano, default `false` |
| `color_code` | `string` | Variante de color asociada | `NEG`, `MAR`, `NAR`, `GRI` |
| `is_cover` | `boolean` | Designación como portada | Exactamente una por color (`ux_product_media_cover_per_color`) |
