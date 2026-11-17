# Client & Service Contract: Manejo de Errores en Inventario

**Feature**: `007-fix-db-pool-startup`  
**Scope**: Frontend Astro / TypeScript Client (`/admin/inventory`) & Backend Error Mapping  

---

## 1. Mapeo de Códigos de Respuesta HTTP en Inventario

El cliente `loadInventory()` invoca simultáneamente:
1. `GET /admin/v1/inventory`
2. `GET /admin/v1/inventory/movements`

Ambas peticiones requieren el rol `zaven_admin` y conexión a base de datos.

| Condición de Error | Código HTTP / Excepción | Respuesta de API (Cuerpo / Cabeceras) | Mensaje Desplegado en Banner (`#inventory-error`) | Estado del Botón "Reintentar" |
|---|---|---|---|---|
| **API en modo degradado o pool no disponible** | `HTTP 503` (o `code: "busy"`) | `{"error": {"code": "busy", "message": "El servicio está ocupado; reintente."}, "request_id": "<id>"}` con `Retry-After: 2` | `"Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes."` | Habilitado; al clic cambia a `disabled=true` con texto `"Sincronizando..."` |
| **Pérdida de conectividad / Servidor apagado** | `TypeError` / Error de Red | Sin respuesta HTTP (Failed to fetch) | `"Error de red: no fue posible comunicarse con el servidor."` | Habilitado; al clic cambia a `disabled=true` con texto `"Sincronizando..."` |
| **Sesión expirada / No autenticado** | `HTTP 401` | `{"error": {"code": "unauthorized", ...}}` | Redirección controlada a `/admin/login?expired=1` | N/A (Redirección a login) |

---

## 2. Contrato de Interacción en Cliente (`inventory.ts`)

```typescript
export interface InventorySyncError {
  type: 'degraded_503' | 'network_error';
  message: string;
}

// Comportamiento esperado:
// 1. Al iniciar la petición:
//    - Ocultar error previo si existe.
// 2. Al recibir fallo:
//    - Mostrar banner con el texto diferenciado según InventorySyncError.
// 3. Al pulsar botón "Reintentar":
//    - Preservar valor de #input-search-sku.
//    - Deshabilitar botón: btn.disabled = true; btn.textContent = 'Sincronizando...';
//    - Re-ejecutar loadInventory().
//    - Restaurar botón: btn.disabled = false; btn.textContent = 'Reintentar';
//    - Si la carga es exitosa (HTTP 200), ocultar banner y renderizar tablas aplicando el filtro existente.
```
