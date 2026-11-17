---
description: "Lista de tareas para la implementación de Carga de Imágenes con Cloudinary"
---

# Tasks: Integración de Cloudinary para Carga de Imágenes

**Input**: Documentos de diseño arquitectónico desde `/specs/009-cloudinary-image-upload/`  
**Prerequisites**: [plan.md](./plan.md) (requerido), [spec.md](./spec.md) (historias priorizadas), [data-model.md](./data-model.md), [research.md](./research.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Tests**: Incluye tareas de prueba automatizada guiadas por TDD conforme al Principio II de la Constitución ZAVEN (Test-First & Evidence).  
**Organization**: Tareas agrupadas por fases e historias de usuario (US1 a US4) para entrega incremental e independiente.

---

## Formato de Tareas: `[ID] [P?] [Story?] Descripción con ruta de archivo`

- **[P]**: Ejecutable en paralelo (archivos independientes sin bloqueo de dependencias previas).
- **[Story]**: Historia de usuario a la que pertenece la tarea (`[US1]`, `[US2]`, `[US3]`, `[US4]`).
- Todas las rutas corresponden a archivos concretos del repositorio.

---

## Phase 1: Setup (Infraestructura Compartida)

**Propósito**: Configuración de dependencias, variables de entorno y tipos base de frontend.

- [X] T001 Instalar y registrar la dependencia de backend `cloudinary>=1.40.0` en `backend/api/requirements.txt`
- [X] T002 [P] Configurar las variables de entorno `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` en `backend/api/app/config.py` dentro de la clase `Settings` con soporte para prefijo `ZAVEN_` y lectura en `_resolve_secrets`
- [X] T003 [P] Agregar la interfaz TypeScript `MediaUploadOut` (`id`, `storage_key`, `public_url`, `mime_type`, `width_px`, `height_px`, `byte_size`, `checksum_sha256`) en `frontend/src/types/catalog.ts`

---

## Phase 2: Foundational (Prerrequisitos Bloqueantes)

**Propósito**: Componentes estructurales y servicios core requeridos antes de implementar las historias de usuario.

- [X] T004 [P] Implementar el esquema Pydantic `MediaUploadOut` con campos tipados (`id: int`, `storage_key: str`, `public_url: str`, `mime_type: str`, `width_px: int`, `height_px: int`, `byte_size: int`, `checksum_sha256: str`) en `backend/api/app/schemas_admin.py`
- [X] T005 [P] Implementar la clase de servicio `CloudinaryService` en `backend/api/app/services/cloudinary_service.py` con métodos `upload(file_data, folder="zaven")` configurando directivas `fetch_format: auto`, `quality: auto:good`, `secure: True` y `delete(public_id)`
- [X] T006 Crear archivo de pruebas unitarias y fixtures con mocks de Cloudinary en `backend/api/tests/admin/test_media_upload.py`

**Checkpoint**: Infraestructura base y servicio de integración listos. Las historias de usuario pueden comenzar.

---

## Phase 3: User Story 1 - Carga Directa de Imágenes y Optimización Automática en la Nube (Priority: P1) 🚀 MVP

**Meta**: Permitir al operador autenticado cargar un archivo de imagen válido al endpoint `POST /admin/v1/media/upload`, validando límites (10 MB = 10,485,760 bytes), tipos MIME autorizados, calculando digest SHA-256 en memoria, aplicando deduplicación transparente ante colisiones de hash y persistiendo metadatos en `zaven.media_assets`.

**Prueba Independiente**: Cargar una imagen válida (WebP/JPEG menor a 10 MB) con texto alternativo mediante cURL o prueba unitaria y verificar que responde HTTP 201 con `public_url` HTTPS y `storage_key`, o HTTP 413 si excede 10 MB, o HTTP 422 si el tipo MIME no está permitido.

### Pruebas para User Story 1 (TDD)

- [X] T007 [P] [US1] Escribir pruebas unitarias y de integración en `backend/api/tests/admin/test_media_upload.py` que fallen inicialmente (Red phase) para validar:
  1. Carga exitosa de imagen válida retornando HTTP 201 y esquema `MediaUploadOut`.
  2. Rechazo con HTTP 422 `invalid_mime` ante archivos no autorizados (ej. PDF o ejecutables).
  3. Rechazo con HTTP 413 `file_too_large` ante archivos mayores a 10,485,760 bytes (10 MB).
  4. Deduplicación transparente: si el SHA-256 ya existe en `zaven.media_assets`, retornar el registro existente sin llamar a Cloudinary.

### Implementación para User Story 1

- [X] T008 [US1] Implementar el endpoint `POST /admin/v1/media/upload` en `backend/api/app/routers/admin/catalog.py` recibiendo `file: UploadFile = File(...)`, validando pertenencia a `ALLOWED_MIMES = {"image/webp", "image/avif", "image/jpeg", "image/png", "image/svg+xml"}`, leyendo el stream con verificación estricta de `len(content) <= 10485760` (413 `file_too_large`) y calculando `checksum = hashlib.sha256(content).hexdigest()`
- [X] T009 [US1] Implementar la lógica de deduplicación transparente en `backend/api/app/routers/admin/catalog.py`: consultar `SELECT * FROM zaven.media_assets WHERE checksum_sha256 = %s LIMIT 1`; si existe, retornar sus datos inmediatamente; si no existe, invocar `cloudinary_service.upload(content, folder="zaven")` e insertar en `zaven.media_assets` usando `insert_row` con `RETURNING id`
- [X] T010 [US1] Implementar el endpoint de purga física `DELETE /admin/v1/media-assets/{media_asset_id}` en `backend/api/app/routers/admin/catalog.py` para destruir el asset en Cloudinary (`cloudinary_service.delete(storage_key)`) y eliminar la fila en `zaven.media_assets` protegiendo que no pertenezca a prendas publicadas
- [X] T011 [US1] Implementar el método `uploadMedia(file: File, altText?: string, isDecorative?: boolean): Promise<MediaUploadOut>` en `frontend/src/lib/api.ts` transmitiendo `FormData` mediante `fetch` nativo con cabecera `Authorization: Bearer <token>` y manejo de errores `ApiError`

**Checkpoint**: User Story 1 completa y funcional de forma autónoma. Se alcanza el MVP funcional de subida en backend y transporte cliente.

---

## Phase 4: User Story 2 - Carga Múltiple y Gestión de Galería con Portada por Color (Priority: P2)

**Meta**: Proveer en la interfaz web un control nativo `<input type="file" multiple>` para cargar lotes de imágenes asociadas a un color de prenda, procesarlas secuencialmente en cliente con notificaciones toasts y mantener la regla de portada única por variante de color.

**Prueba Independiente**: Seleccionar 3 imágenes para el color `NEG` en el formulario de la Pestaña 3 del producto `ZVN-HD01`, enviarlas y verificar que las 3 se cargan secuencialmente, se asocian a la prenda, la primera queda como portada y el formulario se resetea automáticamente.

### Pruebas para User Story 2

- [X] T012 [P] [US2] Escribir pruebas unitarias en `frontend/tests/media-upload.test.ts` con Vitest simulando la carga por lotes secuencial con `uploadMedia` y `addMedia`, verificando que fallos en un archivo no aborten el procesamiento de los restantes

### Implementación para User Story 2

- [X] T013 [P] [US2] Actualizar el marcado HTML de la Pestaña 3 en `frontend/src/pages/admin/products/[code].astro` sustituyendo el campo de texto `media-url` por `<input type="file" id="media-file" multiple accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml" class="form-input" required />` y actualizando el botón a `+ Cargar y Asociar`
- [X] T014 [US2] Refactorizar el manejador de envío `formMedia.addEventListener('submit', ...)` en `frontend/src/scripts/product-detail.ts` para procesar `Array.from(fileInput.files)` en un bucle secuencial `for (const file of files)` invocando `api.uploadMedia(file, altText)` y posteriormente `api.addMedia(currentProduct.id, { color_code, media_asset_id: uploadResult.id, alt_text })`
- [X] T015 [US2] Implementar la gestión de estados visuales en `frontend/src/scripts/product-detail.ts`: deshabilitar botón `btn-submit-media` durante la carga (`uploading`), emitir `showToast(...)` de éxito individual (`i + 1/total`), capturar errores por archivo para notificarlos sin interrumpir el lote, y limpiar `fileInput.value = ''` y `altInput.value = ''` al terminar
- [X] T016 [US2] Garantizar en `frontend/src/scripts/product-detail.ts` y en `backend/api/app/routers/admin/catalog.py` que la primera imagen asociada a un color asuma `role = 'cover'` y las subsecuentes se incorporen como `role = 'gallery'` sin sobrescribir la portada existente

**Checkpoint**: User Stories 1 y 2 completamente integradas. Carga individual y por lotes operativa desde la interfaz web.

---

## Phase 5: User Story 3 - Cumplimiento Obligatorio de Accesibilidad Visual (WCAG AA) (Priority: P2)

**Meta**: Exigir texto alternativo descriptivo no vacío (hasta 300 caracteres) para toda imagen no decorativa, o permitir clasificarla explícitamente como decorativa (`is_decorative = true`), satisfaciendo la restricción de integridad de base de datos `ck_media_assets_alt_text_or_decorative`.

**Prueba Independiente**: Intentar enviar el formulario sin texto alternativo ni marca decorativa y verificar que la interfaz bloquea el envío; enviar una solicitud con texto vacío al endpoint y verificar que el servidor responde HTTP 422 `missing_alt_text`.

### Pruebas para User Story 3

- [X] T017 [P] [US3] Escribir pruebas unitarias en `backend/api/tests/admin/test_media_upload.py` para validar el rechazo con HTTP 422 `missing_alt_text` cuando `alt_text` sea nulo o compuesto solo por espacios en blanco con `is_decorative = False`, y aceptación exitosa cuando `is_decorative = True`

### Implementación para User Story 3

- [X] T018 [P] [US3] Añadir en el formulario de carga en `frontend/src/pages/admin/products/[code].astro` la casilla de verificación `<input type="checkbox" id="media-decorative" class="form-checkbox" />` con etiqueta "Marcar como imagen decorativa (sin descripción textual requerida)"
- [X] T019 [US3] Agregar los campos `alt_text: str | None = Form(None)` e `is_decorative: bool = Form(False)` en el endpoint `POST /admin/v1/media/upload` de `backend/api/app/routers/admin/catalog.py`, validando que `if not is_decorative and (not alt_text or not alt_text.strip()): raise ApiError(422, "missing_alt_text", ...)` antes de persistir en `zaven.media_assets`
- [X] T020 [US3] Agregar validación del lado del cliente en `frontend/src/scripts/product-detail.ts` impidiendo el envío si `altText` está vacío y la casilla `media-decorative` no está marcada, mostrando mensaje accionable al operador

**Checkpoint**: Accesibilidad WCAG AA blindada en cliente y servidor con cumplimiento estricto de base de datos.

---

## Phase 6: User Story 4 - Operación Aislada en Modo Demostración (Priority: P3)

**Meta**: Permitir que el flujo completo de selección de archivos, previsualización y asociación a la galería funcione en el navegador sin backend real ni llamadas a Cloudinary, persistiendo datos en `sessionStorage`.

**Prueba Independiente**: Activar el conmutador "Modo Demostración", entrar al detalle de una prenda, cargar 2 archivos locales y verificar que la galería se actualiza inmediatamente con imágenes simuladas de `public/demo-media/` en < 500 ms y persisten al navegar.

### Pruebas para User Story 4

- [X] T021 [P] [US4] Escribir pruebas unitarias en `frontend/tests/demo-media.test.ts` con Vitest para validar la respuesta simulada y persistencia de `DemoStorage.uploadMedia`

### Implementación para User Story 4

- [X] T022 [P] [US4] Implementar el método estático `DemoStorage.uploadMedia(file: File, altText?: string, isDecorative?: boolean): MediaUploadOut` en `frontend/src/lib/demo-storage.ts` retornando un objeto simulado con `public_url: '/assets/prototipo_zaven.jpeg'`, dimensiones 1200x1500, MIME detectado y hash simulado
- [X] T023 [US4] Conectar la intercepción en `uploadMedia` dentro de `frontend/src/lib/api.ts` cuando `SessionManager.isDemoActive()` retorne `true`, resolviendo directamente mediante `DemoStorage.uploadMedia` sin emitir peticiones de red
- [X] T024 [US4] Asegurar que las asociaciones de fotos en Modo Demo se sincronicen en `sessionStorage` bajo la clave `zaven_demo_media` en `frontend/src/lib/demo-storage.ts` preservando la regla de portada por color

**Checkpoint**: Modo Demostración 100% operativo y desacoplado de dependencias externas.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Propósito**: Verificación estática de tipos, ejecución de suites de pruebas completas y validación de calidad constitucional.

- [X] T025 [P] Ejecutar análisis estático de tipado `pyright` sobre los archivos de backend modificados (`backend/api/app/config.py`, `backend/api/app/schemas_admin.py`, `backend/api/app/services/cloudinary_service.py`, `backend/api/app/routers/admin/catalog.py`) certificando 0 errores (Quality Gate QG-3)
- [X] T026 [P] Ejecutar verificación estática de tipos y componentes en frontend con `npm --prefix frontend run check` certificando 0 errores
- [X] T027 Ejecutar la suite de pruebas unitarias y de integración de backend con `pytest backend/api/tests/ -v -k "media"` certificando que el 100% pase en verde (Quality Gate QG-2)
- [X] T028 Ejecutar la suite de pruebas de frontend con `npm --prefix frontend test` certificando que el 100% pase en verde
- [X] T029 Ejecutar la guía de verificación paso a paso descrita en `specs/009-cloudinary-image-upload/quickstart.md` validando los 6 escenarios de prueba de extremo a extremo

---

## Dependencies & Execution Order

### Dependencias entre Fases
1. **Phase 1: Setup**: No tiene dependencias; puede iniciar de inmediato.
2. **Phase 2: Foundational**: Depende de Phase 1; bloquea la implementación de todas las historias de usuario.
3. **Phase 3: User Story 1 (P1 - MVP)**: Depende de Phase 2; provee la infraestructura de subida y persistencia en backend.
4. **Phase 4: User Story 2 (P2)**: Depende de Phase 3; integra la interfaz web de selección múltiple con el endpoint de subida.
5. **Phase 5: User Story 3 (P2)**: Puede ejecutarse en paralelo o inmediatamente después de Phase 4 para blindar accesibilidad.
6. **Phase 6: User Story 4 (P3)**: Depende de Phase 1 y 2; puede desarrollarse en paralelo con el frontend de User Story 2.
7. **Phase 7: Polish**: Depende de la finalización de las historias de usuario deseadas; ejecuta gates de calidad.

---

## Parallel Opportunities

- **Fase 1**: T002 (`config.py`) y T003 (`catalog.ts`) son completamente paralelizables.
- **Fase 2**: T004 (`schemas_admin.py`) y T005 (`cloudinary_service.py`) son completamente paralelizables.
- **Fase 3**: T007 (pruebas TDD) se escribe primero; T008 y T011 pueden iniciarse en paralelo por desarrolladores distintos.
- **Fase 4**: T012 (pruebas frontend) y T013 (`[code].astro`) son paralelizables.
- **Fase 5**: T017 (pruebas backend) y T018 (marcado decorativo en frontend) son paralelizables.
- **Fase 6**: T021 (pruebas demo) y T022 (`demo-storage.ts`) son paralelizables.
- **Fase 7**: T025 (`pyright`) y T026 (`astro check`) son completamente paralelizables.

---

## Implementation Strategy (MVP First)

1. **Paso 1**: Completar Phase 1 (Setup) y Phase 2 (Foundational).
2. **Paso 2**: Implementar Phase 3 (User Story 1 - Backend API Upload & Persistencia).
3. **Paso 3**: **Validar MVP**: Probar subida de imagen individual vía cURL y verificar que Cloudinary almacena el activo y PostgreSQL registra los metadatos en `media_assets`.
4. **Paso 4**: Implementar Phase 4 (User Story 2 - Carga Múltiple en UI) y Phase 5 (Accesibilidad).
5. **Paso 5**: Implementar Phase 6 (Modo Demostración).
6. **Paso 6**: Ejecutar Phase 7 (Quality Gates: `pyright`, `pytest`, `vitest`).
