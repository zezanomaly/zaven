# Research & Technical Decisions: Integración de Cloudinary para Carga de Imágenes

**Feature**: `009-cloudinary-image-upload`  
**Date**: 2026-10-28  
**Status**: Completed  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Integración del SDK de Cloudinary y Configuración Centralizada

### Decisión
Integrar la librería oficial `cloudinary>=1.40.0` en el backend FastAPI mediante una clase de servicio desacoplada: `CloudinaryService` ubicada en `backend/api/app/services/cloudinary_service.py`.

### Parámetros de Transformación y Configuración
- **Configuración de cliente**: `cloudinary.config(cloud_name=..., api_key=..., api_secret=..., secure=True)`.
- **Directivas automáticas en subida**:
  ```python
  transformation = [
      {"fetch_format": "auto"},
      {"quality": "auto:good"}
  ]
  ```
- **Carpeta de aislamiento**: `folder="zaven"` para agrupar los activos de la plataforma y evitar colisiones en la cuenta de almacenamiento.
- **Protocolo de transporte**: `secure=True` para forzar enlaces HTTPS (`secure_url`).

### Rationale
- La transformación `fetch_format: auto` permite que Cloudinary analice la cabecera `Accept` del navegador del cliente y sirva AVIF a navegadores compatibles (Chrome, Firefox reciente), WebP a clientes estándar, o JPEG/PNG como fallback universal.
- La directiva `quality: auto:good` ajusta la compresión visual balanceando peso en bytes y fidelidad cromática, reduciendo hasta un 60% el consumo de ancho de banda sin pérdida perceptible.
- `CloudinaryService` aísla la dependencia externa, permitiendo inyectarla en los enrutadores de FastAPI o sustituirla fácilmente en suites de pruebas unitarias mediante *mocks*.

### Alternativas Consideradas y Rechazadas
- **AWS S3 / Cloudflare R2**: Rechazado para esta fase porque requeriría implementar un pipeline adicional de compresión y conversión de formatos (ej. AWS Lambda o Cloudflare Workers con libvips), incrementando innecesariamente la complejidad arquitectónica.
- **Carga directa firmada desde el navegador (*Direct Upload / Presigned URLs*)**: Rechazado porque la Constitución ZAVEN y los requerimientos exigen que el servidor valide el tipo MIME real, calcule el digest SHA-256 para deduplicación y garantice la consistencia transaccional con PostgreSQL antes de confirmar el registro.

---

## 2. Consumo en Streaming, Límite Binario y Deduplicación SHA-256

### Decisión
Procesar el archivo entrante en memoria en `upload_media_asset` leyendo el flujo binario con `await file.read()`, verificar el límite exacto de `10 MB = 10,485,760 bytes` y calcular el digest hexadecimal SHA-256 con `hashlib.sha256(content).hexdigest()`.

### Flujo de Deduplicación Transparente
1. Validar tipo MIME contra la lista blanca estricta (`ALLOWED_MIMES`).
2. Leer bytes y verificar `len(content) <= 10_485_760`.
3. Calcular `checksum = hashlib.sha256(content).hexdigest()`.
4. Consultar en base de datos:
   ```sql
   SELECT id, storage_key, mime_type, width_px, height_px, byte_size, checksum_sha256, alt_text, is_decorative
   FROM zaven.media_assets
   WHERE checksum_sha256 = %s
   LIMIT 1
   ```
5. Si existe:
   - Se omite la llamada a Cloudinary (0 costo adicional de almacenamiento).
   - Se retorna de inmediato el registro existente con HTTP 201/200 conteniendo los metadatos y la URL pública calculada.
6. Si no existe:
   - Se invoca `CloudinaryService.upload(content, folder="zaven")`.
   - Se registra el nuevo activo en `zaven.media_assets` mediante `insert_row` con `RETURNING id`.

### Rationale
- Al ser el límite de 10 MB, mantener el binario en memoria durante la petición FastAPI es completamente seguro y previene la latencia y riesgo de fuga de descriptores asociados a archivos temporales en disco.
- La deduplicación por SHA-256 previene que múltiples cargas de la misma foto de producto consuman cuota redundante en Cloudinary y en la base de datos.

### Alternativas Consideradas y Rechazadas
- **Archivos temporales en disco (`tempfile.NamedTemporaryFile`)**: Añade sobrecarga de E/S de disco innecesaria para archivos pequeños de catálogo (promedio 1-3 MB).
- **Subida ciega a Cloudinary sin verificar duplicados**: Generaría costos redundantes en almacenamiento y assets huérfanos con claves duplicadas.

---

## 3. Mapeo de Excepciones y Códigos de Error Tipados

### Decisión
Mapear todas las condiciones de fallo a la clase canónica `ApiError` del backend ZAVEN:

| Condición de Falla | Código HTTP | Código Semántico (`error.code`) | Mensaje Usuario |
|---|:---:|:---:|---|
| Archivo corrupto o no procesable | 400 | `corrupt_file` | El archivo recibido no es una imagen válida o está dañado. |
| Tamaño superior a 10,485,760 bytes | 413 | `file_too_large` | El archivo supera el tamaño máximo permitido de 10 MB. |
| MIME no perteneciente a lista blanca | 422 | `invalid_mime` | MIME type no permitido: {mime}. Formatos aceptados: WebP, AVIF, JPEG, PNG, SVG. |
| Falta `alt_text` en imagen no decorativa | 422 | `missing_alt_text` | El texto alternativo es obligatorio salvo para imágenes decorativas. |
| Fallo o indisponibilidad de Cloudinary | 502 / 503 | `cloud_storage_error` | Servicio de almacenamiento temporalmente no disponible. Intenta nuevamente. |

### Rationale
Cumple estrictamente con el Principio III de la Constitución ZAVEN (Clean Code & SOLID): captura explícita de excepciones predecibles, mapeo a `ApiError` tipado y prohibición de capturas silenciosas (`except Exception: pass`).

---

## 4. Estrategia Frontend: Carga Múltiple Secuencial y Estados de UI

### Decisión
En `frontend/src/scripts/product-detail.ts`:
- Reemplazar el input de texto manual por `<input type="file" id="media-file" multiple accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml" required />`.
- Procesar la lista `Array.from(fileInput.files)` mediante un bucle secuencial `for (const file of files)` con bloques `try/catch` individuales.
- Administrar estados visuales:
  - `uploading`: deshabilitar botón de envío y mostrar texto de progreso ("Subiendo X de Y...").
  - `success`: emitir `showToast(...)` por cada archivo exitoso.
  - `error`: alertar puntualmente si un archivo falla, continuando con los restantes.
  - Restablecimiento: al finalizar el lote, limpiar `fileInput.value = ''` y `media-alt.value = ''`.

### Rationale
- La subida secuencial evita ráfagas concurrentes que saturen la conexión del cliente o disparen límites de tasa de Cloudinary.
- El aislamiento por archivo previene que si la tercera foto de cinco está corrupta, las dos primeras se pierdan o las dos siguientes dejen de procesarse.

---

## 5. Simulación Autónoma en Modo Demostración

### Decisión
En `frontend/src/lib/demo-storage.ts`, implementar `DemoStorage.uploadMedia(file)`:
- Devuelve un activo simulado con identificador `Date.now()`, `storage_key: products/${file.name}`, `mime_type: file.type || 'image/webp'`, `public_url: '/assets/prototipo_zaven.jpeg'`, dimensiones 1200x1500 y checksum simulado.
- El método `ApiClient.uploadMedia` intercepta si `SessionManager.isDemoActive()` está habilitado y resuelve inmediatamente la promesa sin emitir llamadas `fetch` a la red.
- Las asociaciones a productos continúan persistiendo en `sessionStorage` bajo `zaven_demo_media`.

### Rationale
Garantiza el cumplimiento de US4 y SC-006: los evaluadores y diseñadores pueden probar el flujo de carga y galería en < 500 ms sin depender de credenciales de Cloudinary ni conexión a internet.
