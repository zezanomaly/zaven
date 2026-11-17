# Admin API Contract: Endpoints Consumidos (/admin/v1)

**Fuente de verdad**: `backend/api/openapi.json` | **Prefijo**: `/admin/v1`

Todas las peticiones en modo real llevan la cabecera `Authorization: Bearer <zaven_session_token>` y cabecera de aceptación `Accept: application/json`.

---

## 1. Catálogo de Rutas

### 1.1 Autenticación y Sesión
- `POST /admin/v1/auth/verify` (o validación local del ID token Google en backend con lista autorizada)
  - Respuesta 200: `{"operator": "correo@zaven.co", "role": "admin"}`
  - Respuesta 401: `{"error": {"code": "unauthorized", "message": "Credenciales inválidas o no autorizadas"}}`

### 1.2 Colecciones
- `GET /admin/v1/collections` -> Lista de colecciones con estado y fecha de lanzamiento.
- `POST /admin/v1/collections` -> Crear colección (`slug`, `title`, `description`, `status`, `launch_at`).
  - 409: `{"error": {"code": "slug_taken", "message": "El slug de la colección ya está en uso"}}`
- `GET /admin/v1/collections/{slug}` -> Ficha de colección.
- `PATCH /admin/v1/collections/{slug}` -> Actualizar metadatos o estado.

### 1.3 Piezas y Productos
- `GET /admin/v1/products?collection={slug}&status={status}&q={query}` -> Listado de piezas con filtros.
- `POST /admin/v1/products` -> Crear borrador de pieza (`code`, `slug`, `title`, `collection_id`, etc.).
  - 409: `code_taken` o `slug_taken`.
- `GET /admin/v1/products/{code}` -> Detalle completo de la pieza con variantes, multimedia y guía de tallas.
- `PATCH /admin/v1/products/{code}` -> Actualizar datos generales o cambiar estado.
  - Al enviar `{"status": "published"}`:
    - 200: Publicación confirmada.
    - 422: `publication_requirements_not_met` con `error.details.missing`.

### 1.4 Variantes
- `POST /admin/v1/products/{code}/variants` -> Añadir variante (`color_code`, `size_code`, `is_active`).
  - El SKU `ZVN-{code}-{color}-{size}` lo genera el sistema.
  - 409: `variant_exists`.
- `PATCH /admin/v1/variants/{sku}` -> Activar o desactivar variante (`is_active`).

### 1.5 Recursos Multimedia
- `GET /admin/v1/products/{code}/media` -> Lista de imágenes asociadas a la pieza.
- `POST /admin/v1/products/{code}/media` -> Asociar activo multimedia existente a la pieza (`media_asset_id`, `color_code`, `is_cover`, `sort_order`).
  - 409: `cover_exists` (si ya existe otra portada para ese color).
  - 422: `alt_text_required` (si la imagen no es decorativa y carece de texto alternativo).
- `DELETE /admin/v1/products/{code}/media/{media_id}` -> Desasociar imagen.

### 1.6 Guías de Tallas
- `GET /admin/v1/size-charts` -> Lista de tablas de tallas disponibles.
- `GET /admin/v1/size-charts/{chart_id}/measurements` -> Medidas por talla (`pecho`, `largo`, etc.).
- `POST /admin/v1/size-charts/{chart_id}/measurements` -> Registrar o actualizar medida por talla.

### 1.7 Inventario y Movimientos
- `GET /admin/v1/inventory` -> Listado de existencias actuales por variante (`sku`, `on_hand`, `low_stock_threshold`).
- `GET /admin/v1/inventory/low-stock` -> Listado filtrado de variantes con existencias críticas (`on_hand <= low_stock_threshold`).
- `GET /admin/v1/inventory/{sku}/ledger` -> Historial de movimientos de esa variante.
- `POST /admin/v1/inventory/movements` -> Registrar movimiento de inventario (`variant_id`, `quantity_delta`, `reason`, `notes`).
  - 201: Movimiento registrado exitosamente con nuevo saldo calculado.
  - 409: `{"error": {"code": "insufficient_stock", "message": "El movimiento resultaría en un saldo negativo no permitido."}}`
  - 422: `{"error": {"code": "invalid_movement", "message": "La cantidad delta no puede ser cero o no coincide con el motivo."}}`

### 1.8 Interesados y Campañas
- `GET /admin/v1/collections/{slug}/launch-list` -> Lista de suscriptores confirmados (`public_id`, `email`, `full_name`, `consent_given_at`, `consent_policy_version`).
- `POST /admin/v1/leads/{public_id}/anonymize` -> Anonimizar datos personales del titular conforme a la Ley 1581.
  - 200: `{"success": true, "public_id": "uuid", "anonymized_at": "timestamp"}`

### 1.9 Auditoría de Operaciones
- `GET /admin/v1/audit/activity?table={table}&action={action}&actor={actor}&limit={limit}` -> Lista paginada de registros históricos con datos enmascarados.

---

## 2. Formato Canónico de Errores HTTP

```json
{
  "error": {
    "code": "identificador_de_error",
    "message": "Mensaje legible en español neutro.",
    "details": {}
  },
  "request_id": "req_uuid_o_hash"
}
```

### Tabla de Códigos de Error Mapeados

| HTTP | Código (`error.code`) | Significado de Negocio | Acción en Frontend |
|---|---|---|---|
| 401 | `unauthorized` / `session_expired` | Token no válido, vencido o correo no autorizado | Suspender, purgar sesión o abrir modal de reautenticación |
| 404 | `not_found` / `collection_not_available` | Recurso o colección inexistente | Mostrar pantalla 404 con enlace de retorno |
| 409 | `insufficient_stock` | Movimiento dejaría el stock en negativo | Notificar stock insuficiente; actualizar saldo en pantalla |
| 409 | `slug_taken` / `code_taken` / `variant_exists` / `cover_exists` | Registro duplicado o colisión única | Resaltar campo duplicado y solicitar valor diferente |
| 422 | `publication_requirements_not_met` | Faltan requisitos para publicar la pieza | Renderizar la lista desglosada de `error.details.missing` |
| 422 | `alt_text_required` | Imagen informativa sin texto alternativo | Exigir texto alternativo descriptivo en el formulario |
| 503 | `busy` | Base de datos ocupada o bloqueo temporal | Mostrar aviso accesible y botón "Reintentar en unos segundos" |
