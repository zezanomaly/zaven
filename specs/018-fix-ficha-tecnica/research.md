# Research & Technical Decisions: Ficha Técnica de Piezas

**Feature**: `018-fix-ficha-tecnica`
**Status**: Completed

Este documento sintetiza la ingeniería inversa, análisis de causa raíz y decisiones arquitectónicas para la resolución de los cuatro defectos funcionales de la Ficha Técnica de Piezas de ZAVEN.

---

## 1. Datos Generales: Error al Guardar

### Diagnóstico de Causa Raíz
1. **Discrepancia de atributos en el payload frontend vs backend**:
   - En `frontend/src/scripts/product-detail.ts`, el evento `submit` del formulario `form-product-datos` construye el payload:
     ```typescript
     {
       title,
       price_cop: priceCop,
       category,
       collection_id: collectionId,
       description
     }
     ```
   - En `backend/api/app/schemas_admin.py`, el modelo `ProductPatch` hereda de `ProductFields(In)`:
     - `In` impone la configuración Pydantic estricta: `extra = "forbid"`, `str_strip_whitespace = True` (Constitución ZAVEN §III).
     - `ProductPatch` define `name: str | None`, `description: str | None`, `price_cop: int | None`, `collection_slug: str | None`, etc.
     - **NO** reconoce `title`, `category` ni `collection_id`.
     - FastAPI rechaza la petición inmediatamente con código **HTTP `422 Unprocessable Entity`** indicando campos extra prohibidos (`extra_forbidden`).
2. **Uso erróneo de identificador subrogado numérico en la llamada API**:
   - En `product-detail.ts`: `api.updateProduct(currentProduct.id, ...)`.
   - En `frontend/src/lib/api.ts`: `updateProduct` intenta mapear `idOrCode` numérico buscando en `getProducts()`. Si no encuentra coincidencia exacta, interpola `/products/1` en vez de usar el código canónico `/products/{code}`.
   - En backend `routers/admin/catalog.py`: `@router.patch("/products/{code}")` busca en PostgreSQL por `code = %s`. Al recibir `"1"`, no encuentra la prenda y arroja **HTTP `404 Not Found Pieza`**.
3. **Manejo de errores genérico en frontend**:
   - `product-detail.ts` captura cualquier excepción con un bloque vacío `catch { alert('Error al guardar datos generales.'); }`, silenciando el código de error (422 o 404) y el detalle de los campos fallidos.

### Decisión de Diseño
- **Mapeo estricto al contrato de backend**:
  - Enviar `name: title`.
  - Mapear la colección seleccionada a `collection_slug: currentCollections.find(c => c.id === collectionId)?.slug`.
  - Omitir `category` del payload hacia el endpoint de producto (la categoría es editorial y no forma parte del esquema relacional `zaven.products`).
- **Enrutamiento canónico exclusivo por `code`**:
  - Pasar directamente `currentProduct.code` a `api.updateProduct(currentProduct.code, payload)`.
- **Canalización accesible de retroalimentación**:
  - Reemplazar `alert()` por `Toast.show('Datos generales guardados correctamente.', 'success')` y avisos inline en caso de error 422.

---

## 2. Variantes: Falla Silenciosa al Añadir y Falta de Edición

### Diagnóstico de Causa Raíz
1. **Bloqueo nativo del navegador por input oculto no enfocable con `required`**:
   - En `frontend/src/components/admin/ColorPicker.astro`:
     ```html
     <input type="hidden" id={id} name={name} value={selectedCode || ''} required={required} ... />
     ```
   - En la especificación HTML5, un elemento `<input type="hidden">` con el atributo `required` provoca que el navegador aborte el evento `submit` del formulario antes de dispararlo, emitiendo en la consola:
     `An invalid form control with name='color_code' is not focusable.`
   - Debido a esto, el manejador `formVariant?.addEventListener('submit', ...)` jamás se ejecuta: no hay petición de red, no hay mensaje de error ni confirmación visual (comportamiento mudo).
2. **Paso de ID numérico a endpoint de variantes**:
   - `api.createVariant(currentProduct.id, ...)` construye la URL `/products/1/variants` en lugar de `/products/{code}/variants`.
3. **Ausencia de controles de edición en la tabla de variantes**:
   - La tabla solo despliega columnas informativas; no existen botones ni selectores para alternar `is_active` ni actualizar `low_stock_threshold`.

### Decisión de Diseño
- **Saneamiento del componente `ColorPicker.astro`**:
  - Eliminar el atributo `required` del input `type="hidden"`.
  - Implementar la validación de selección de color programáticamente en el manejador del formulario, mostrando un aviso contextual accesible si no se ha escogido un color.
- **Enrutamiento correcto a la API**:
  - Usar `api.createVariant(currentProduct.code, { color_code, size_code })`.
- **Controles de modificación de variantes**:
  - Añadir en cada fila de la tabla de variantes botones de alternancia de estado (Activar/Desactivar) e input numérico de umbral de alerta, conectados al endpoint existente `PATCH /admin/v1/variants/{sku}`.

---

## 3. Galería y Portadas: Error en Cloud Storage (`invalid cloud_name`)

### Diagnóstico de Causa Raíz
1. **Configuración de Cloudinary en entorno**:
   - En `.env`: `CLOUDINARY_CLOUD_NAME=zaven_cloudinary`.
   - `zaven_cloudinary` es un nombre ficticio/placeholder que no corresponde a una cuenta real aprovisionada en Cloudinary.
   - Al enviar un archivo binario mediante `cloudinary.uploader.upload(...)`, el SDK de Cloudinary realiza una petición HTTP POST a `https://api.cloudinary.com/v1_1/zaven_cloudinary/image/upload`.
   - La API remota de Cloudinary responde con HTTP 400 Bad Request:
     `{"error": {"message": "invalid cloud_name zaven_cloudinary"}}`
   - El backend captura la excepción y la traduce a `ApiError(502, "cloud_provider_error", "Fallo en el servicio de almacenamiento en la nube: invalid cloud_name zaven_cloudinary")`.
2. **Tratamiento de credenciales en `backend/api/app/config.py`**:
   - `config.py` resuelve `CLOUDINARY_*`, `ZAVEN_CLOUDINARY_*` y archivos Docker secrets (`secrets/cloudinary_api_secret`).
   - Sin embargo, si el valor configurado no es válido o las credenciales no están operativas, el fallo ocurre recién en tiempo de subida en vez de advertir preventivamente.

### Decisión de Diseño
- **Manejo tipado y defensivo en el backend**:
  - Si las variables de Cloudinary no están configuradas, responder de inmediato con HTTP `503 Service Unavailable` (`cloudinary_not_configured`) indicando claramente que se requiere configurar credenciales de servicio válidas.
  - En caso de fallo del proveedor remoto (HTTP 400 por cloud_name o fallo de red), retornar HTTP `502 Bad Gateway` (`cloud_provider_error`) con mensaje comprensible.
- **Manejo en frontend**:
  - Capturar el error 502/503 y desplegar un `Alert Banner` claro en la pestaña de Galería, señalando al operador el estado de la conexión con Cloudinary sin bloquear las demás secciones de la ficha técnica.
- **Ciclo de vida desacoplado de medios**:
  - Ratificar que `DELETE /admin/v1/products/{code}/media/{media_id}` elimina únicamente la relación en `zaven.product_media` sin destruir el activo físico en Cloudinary.

---

## 4. Guía de Tallas: Gestión de Plantillas

### Diagnóstico de Causa Raíz
1. **Inspección de base de datos relacional**:
   - `backend/db/migrations/0003_catalog.up.sql` ya contiene el modelo relacional completo:
     - `zaven.size_charts`: `id`, `name`, `tolerance_cm`, `notes`, `created_at`, `updated_at`.
     - `zaven.size_chart_measurements`: `size_chart_id`, `size_id`, `width_cm`, `length_cm`.
     - `zaven.products`: `size_chart_id` referenciando a `zaven.size_charts(id)`.
   - No se requiere ninguna migración DDL adicional en PostgreSQL.
2. **Inspección de endpoints de backend**:
   - `backend/api/app/routers/admin/catalog.py` ya implementa:
     - `GET /admin/v1/size-charts` (lista todas las plantillas y sus medidas).
     - `POST /admin/v1/size-charts` (crea plantilla y sus medidas por talla).
     - `GET /admin/v1/size-charts/{chart_id}` (detalle de plantilla).
     - `PUT /admin/v1/size-charts/{chart_id}/measurements` (actualización de medidas).
     - `PATCH /admin/v1/products/{code}` con `{ "size_chart_id": <id> }` (asociación a pieza).
3. **Causa del problema**:
   - La pantalla `frontend/src/pages/admin/products/[code].astro` y el script `product-detail.ts` únicamente tenían un `<select id="select-size-chart">` de solo lectura que listaba las plantillas ya existentes en base de datos.
   - No existía ningún botón, formulario ni modal que permitiera al usuario administrador ingresar el nombre y las medidas de una nueva plantilla.

### Decisión de Diseño
- **Incorporación de UI para creación de plantillas en la pestaña 4**:
  - Añadir un botón `+ Nueva Plantilla` junto al selector.
  - Implementar un diálogo/modal o formulario expandible para ingresar:
    - Nombre del patrón (ej. "Camiseta Boxy Fit", obligatorio, 1-120 caracteres).
    - Tolerancia de confección en cm (opcional, ej. 1.5 cm).
    - Medidas de ancho (`width_cm`) y largo total (`length_cm`) para las tallas estándar (S, M, L, XL).
  - Al enviar: invocar `POST /admin/v1/size-charts` con el payload de medidas.
  - Al recibir la respuesta: insertar la nueva plantilla en el `<select>`, seleccionarla automáticamente y asociarla a la prenda actual mediante `PATCH /admin/v1/products/{code}`.
  - Actualizar de inmediato la tabla de medidas renderizada en pantalla.

---

## 5. Matriz de Decisiones Técnicas

| Área | Opción Elegida | Razón Técnica | Alternativas Descartadas |
|---|---|---|---|
| **Datos Generales** | Enviar `name` y `collection_slug` usando `code` canónico en URL. | Cumple contrato `ProductPatch` con `extra="forbid"` y ruta `@router.patch("/products/{code}")`. | Cambiar Pydantic a `extra="ignore"` (viola Constitución ZAVEN). |
| **ColorPicker** | Retirar `required` de input `hidden` y validar en evento `submit`. | Cumple especificación HTML5 evitando bloqueos de formulario silenciosos. | Ocultar con CSS (sigue siendo no enfocable). |
| **Variantes** | Acciones en línea en tabla llamando a `PATCH /variants/{sku}`. | Permite activar/desactivar y ajustar umbral sin abandonar la pantalla. | Modal independiente por cada variante (UX lenta). |
| **Cloudinary** | Fallback controlado con HTTP 503/502 y diagnóstico administrativo claro. | Previene fallas silenciosas y guía la configuración del entorno. | Almacenar binarios en PostgreSQL (violación ADR-005). |
| **Guía de Tallas** | Modal de creación conectado a `POST /admin/v1/size-charts`. | Reutiliza el modelo relacional existente sin cambios en esquema PostgreSQL. | Medidas libres como texto en cada prenda (viola 3FN y normalización). |
