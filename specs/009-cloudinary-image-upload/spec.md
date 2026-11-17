# Feature Specification: Integración de Cloudinary para Carga de Imágenes

**Feature Branch**: `009-cloudinary-image-upload`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Integración de Cloudinary para Carga de Imágenes. El proyecto ZAVEN es una plataforma de moda urbana con un panel administrador (Astro 5 + TypeScript) y una API backend (FastAPI + PostgreSQL). Actualmente, la gestión de imágenes de productos solo permite registrar metadatos de archivos ya subidos (vía URL manual). Se requiere implementar un flujo de carga directa de archivos usando Cloudinary como proveedor de almacenamiento de objetos, permitiendo que una prenda tenga múltiples imágenes (galería) con portada única por color."

## Clarifications

### Session 2026-10-28
- Q: ¿Cómo debe responder el sistema si se intenta cargar un archivo cuyo checksum SHA-256 ya existe en la base de datos? (FR-004) → A: Deduplicación transparente: si el checksum SHA-256 ya existe en `zaven.media_assets`, el sistema reutiliza el activo existente y retorna sus metadatos sin realizar una nueva subida a Cloudinary ni duplicar almacenamiento, permitiendo asociarlo directamente a la prenda.
- Q: ¿Cuál debe ser el alcance y disparador para eliminar físicamente un activo de Cloudinary y de la base de datos? (FR-015) → A: Ciclo de vida desacoplado: desvincular una imagen de una prenda (`DELETE /admin/v1/products/{code}/media/{media_id}`) únicamente elimina la relación en `product_media` sin destruir el archivo físico; la eliminación definitiva en Cloudinary y en la base de datos se realiza a través del endpoint de activo (`DELETE /admin/v1/media-assets/{id}`), destruyendo el recurso en Cloudinary y eliminando su registro en cascada siempre que no viole la regla de portada en prendas publicadas.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Carga Directa de Imágenes y Optimización Automática en la Nube (Priority: P1)

Como operador de catálogo en el panel de administración, quiero seleccionar y cargar archivos fotográficos de prendas directamente desde mi dispositivo hacia el almacenamiento en la nube mediante el endpoint `POST /admin/v1/media/upload`, para que las imágenes sean optimizadas automáticamente, aisladas en la carpeta `zaven/` y registradas como activos multimedia sin depender de conversiones manuales ni del registro manual de URLs externas.

**Why this priority**: Es la funcionalidad central que elimina la principal fricción en la gestión del catálogo, asegurando que las fotografías de producto se alojen de forma segura en la nube bajo la carpeta `zaven/`, se compriman a formatos modernos y queden disponibles de inmediato para su asociación comercial.

**Independent Test**: Puede probarse de forma independiente seleccionando una imagen válida (JPEG, PNG, WebP o AVIF menor a 10 MB = 10,485,760 bytes) con su texto alternativo obligatorio, enviándola mediante el formulario de carga multipart hacia `POST /admin/v1/media/upload` y verificando que el archivo se almacena en Cloudinary con URL segura HTTPS accesible, se genera su huella digital SHA-256 y sus metadatos (`id`, `storage_key`, `public_url`, `mime_type`, `width_px`, `height_px`, `byte_size`, `checksum_sha256`) quedan registrados exitosamente en el sistema.

**Acceptance Scenarios**:

1. **Given** un operador autenticado con un archivo de imagen válido (WebP, AVIF, JPEG o PNG) menor a 10 MB (10,485,760 bytes) y un texto alternativo descriptivo, **When** solicita la carga del archivo mediante `POST /admin/v1/media/upload` con `multipart/form-data`, **Then** el sistema calcula el hash SHA-256, procesa el archivo, valida su integridad, lo almacena en la nube en la carpeta `zaven/` con transformaciones automáticas (`fetch_format: auto`, `quality: auto:good`, `secure: true`) y devuelve HTTP 201 con los metadatos completos del activo multimedia creado.
2. **Given** un archivo cuyo tamaño excede los 10 MB (10,485,760 bytes), **When** el operador intenta cargarlo, **Then** el sistema rechaza la solicitud de inmediato con código HTTP 413 Payload Too Large (`file_too_large`), indicando que supera el límite máximo permitido, sin consumir almacenamiento en la nube ni memoria innecesaria.
3. **Given** un archivo con un formato no visual o no admitido (ej. ejecutable, documento de texto, archivo comprimido), **When** el operador intenta cargarlo, **Then** el sistema rechaza la operación con código HTTP 422 Unprocessable Entity (`invalid_mime`).
4. **Given** un archivo que se va a persistir, **When** se calcula su suma de comprobación criptográfica SHA-256 a partir del flujo binario recibido, **Then** el sistema valida su integridad antes de confirmar la persistencia y la almacena en metadatos para detección de colisiones y duplicados.

---

### User Story 2 - Carga Múltiple y Gestión de Galería con Portada por Color (Priority: P2)

Como administrador de producto, quiero seleccionar múltiples fotografías simultáneamente para un color específico de una prenda, cargarlas en lote y visualizarlas en la galería del producto, manteniendo una única imagen de portada por color y múltiples imágenes secundarias de detalle.

**Why this priority**: Optimiza drásticamente el flujo de trabajo del operador durante sesiones de carga de colecciones completas, garantizando al mismo tiempo la regla de negocio de consistencia visual de portadas por variante de color.

**Independent Test**: Puede probarse de forma independiente seleccionando varios archivos de imagen para una prenda existente asociada a un color determinado (ej. "NEG"); se verifica que todos los archivos se procesan secuencialmente, se asocian a la prenda bajo el color seleccionado y se reflejan en la pestaña de galería del producto respetando la portada asignada.

**Acceptance Scenarios**:

1. **Given** una prenda existente y un color seleccionado en la interfaz, **When** el operador selecciona 3 archivos de imagen simultáneos y envía el formulario, **Then** el sistema procesa cada archivo en orden, los asocia a la prenda bajo dicho color, actualiza la vista de galería mostrando las 3 imágenes y restablece el formulario limpiando automáticamente el selector de archivos y el campo de texto alternativo.
2. **Given** un lote de múltiples archivos donde uno de ellos presenta un error (ej. tamaño superior a 10 MB o archivo corrupto), **When** se procesa la carga por lotes, **Then** la interfaz muestra el estado de progreso (`uploading`), los archivos válidos se cargan y asocian correctamente emitiendo mensajes de éxito individuales, mientras que el archivo erróneo genera un bloque de error detallado por archivo sin cancelar ni abortar los activos ya completados.
3. **Given** una prenda con una portada ya asignada para un color particular, **When** se cargan nuevas imágenes para ese mismo color, **Then** las nuevas imágenes se incorporan como imágenes de galería (detalle) sin sobrescribir ni duplicar la portada existente a menos que el operador lo indique explícitamente.

---

### User Story 3 - Cumplimiento Obligatorio de Accesibilidad Visual (Priority: P2)

Como gestor de accesibilidad y cumplimiento de marca, quiero que el sistema exija un texto alternativo semántico y descriptivo para cada imagen informativa que se cargue (o permita clasificarla explícitamente como decorativa mediante un control interactivo dedicado), para garantizar el cumplimiento de los estándares de accesibilidad universal WCAG AA y permitir la correcta indexación de las prendas.

**Why this priority**: La accesibilidad es un principio rector de ZAVEN y una restricción estricta de base de datos (`ck_media_assets_alt_text_or_decorative`); publicar prendas con imágenes sin descripción alternativa perjudica la experiencia de usuarios con lectores de pantalla y viola los lineamientos de diseño de la plataforma.

**Independent Test**: Puede probarse de forma independiente intentando enviar el formulario de carga con el campo de texto alternativo en blanco sin activar la casilla de imagen decorativa; se comprueba que el formulario bloquea el envío en el cliente y que la validación del servicio en el servidor rechaza la solicitud con HTTP 422 si no incluye descripción o indicación decorativa válida.

**Acceptance Scenarios**:

1. **Given** un operador en el formulario de carga de imágenes, **When** intenta cargar un archivo dejando el campo de texto alternativo vacío sin marcar la casilla de verificación de imagen decorativa (`is_decorative = true`), **Then** la interfaz impide el envío alertando que el texto alternativo es obligatorio por accesibilidad, satisfaciendo la restricción de integridad `ck_media_assets_alt_text_or_decorative`.
2. **Given** una solicitud que llega al servicio con texto alternativo vacío o compuesto únicamente por espacios en blanco y sin marca decorativa (`is_decorative = false`), **Then** el servicio rechaza la creación del activo multimedia con HTTP 422 Unprocessable Entity (`missing_alt_text`).
3. **Given** un texto descriptivo válido (ej. "Camiseta negra con gráfico tipográfico blanco en pecho"), **When** se completa la carga, **Then** dicho texto se asocia al activo multimedia y se propaga en los atributos de accesibilidad de la vista de producto.

---

### User Story 4 - Operación Aislada en Modo Demostración (Priority: P3)

Como evaluador de la plataforma o diseñador en entorno de demostración local, quiero que el flujo completo de selección de archivos, previsualización y asociación a la galería funcione sin depender de una conexión activa con la nube ni de credenciales de almacenamiento externas.

**Why this priority**: Facilita revisiones comerciales, pruebas de experiencia de usuario y demostraciones offline sin riesgo de agotar cuotas de servicios externos ni requerir infraestructura backend activa.

**Independent Test**: Puede probarse de forma independiente activando el Modo Demostración en la interfaz web, seleccionando archivos de imagen desde el explorador y verificando que la galería se actualiza con activos simulados realistas tomados de `public/demo-media/` y retroalimentación visual satisfactoria sin emitir llamadas de red a proveedores externos.

**Acceptance Scenarios**:

1. **Given** el Modo Demostración habilitado en la aplicación web, **When** el operador selecciona uno o varios archivos de imagen y envía el formulario, **Then** el sistema intercepta la operación y genera activos multimedia simulados basados en archivos estáticos empaquetados en `public/demo-media/` (`/assets/prototipo_zaven.jpeg` en formato WebP/PNG) con identificadores temporales y vistas previas locales.
2. **Given** activos simulados en Modo Demostración, **When** el operador navega entre pestañas del detalle de producto, **Then** las imágenes simuladas persisten en el almacenamiento de sesión del navegador (`sessionStorage`) bajo la clave de aislamiento `zaven:demo:media` y reflejan fielmente el estado de la galería y portadas.

---

### Edge Cases

- **Archivo que supera los 10 MB (10,485,760 bytes)**: La interfaz advierte el límite y el servicio descarta inmediatamente la transmisión con código HTTP 413 Payload Too Large (`file_too_large`), liberando memoria sin llamar a servicios externos.
- **Tipo de archivo no permitido (ej. PDF, SVG no seguro, ejecutables, GIF animado no admitido)**: Se rechaza antes del almacenamiento con código HTTP 422 Unprocessable Entity (`invalid_mime`).
- **Texto alternativo ausente o espacios en blanco en imagen no decorativa**: Se rechaza tanto en validación de cliente como en servidor con código HTTP 422 Unprocessable Entity (`missing_alt_text`).
- **Archivo corrupto o truncado durante la transferencia**: El servicio de procesamiento en la nube rechaza el archivo binario defectuoso; el backend captura la excepción y responde con código HTTP 400 Bad Request (`corrupt_file`), abortando la transacción del activo de forma limpia sin generar filas huérfanas en el catálogo.
- **Fallo de conectividad con el almacenamiento externo**: Si el servicio en la nube no responde, agota el tiempo de espera o rechaza la conexión, el sistema registra el evento técnico en los logs del servidor, aborta la transacción y presenta al usuario una respuesta HTTP 502 Bad Gateway / HTTP 503 Service Unavailable (`cloud_storage_error`) con un mensaje claro indicando la indisponibilidad temporal del proveedor.
- **Archivo con contenido duplicado (colisión de checksum SHA-256)**: Si el hash SHA-256 del archivo recibido ya se encuentra registrado en la tabla de activos multimedia, el backend no rechaza la operación ni re-sube el archivo a Cloudinary; reutiliza transparentemente el activo existente retornando sus metadatos con código HTTP 200/201 para proceder con la asociación.
- **Múltiples cargas en lote con fallos parciales**: Se procesan secuencialmente; los activos que culminen con éxito se asocian al producto y los fallidos se detallan individualmente en la notificación al usuario para su posible reintento.
- **Desvinculación de imagen de portada y ciclo de vida**: La desasociación de una imagen de una prenda solo retira el vínculo en el catálogo para no afectar activos compartidos; si un operador intenta desasociar la imagen que actúa como portada de un color en una prenda que ya se encuentra publicada, el sistema debe proteger la integridad diferida impidiendo dejar la variante visible sin portada. La destrucción física en Cloudinary se ejecuta únicamente mediante la acción explícita de eliminación de activo (`DELETE /admin/v1/media-assets/{id}`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proporcionar el endpoint de backend `POST /admin/v1/media/upload` que acepte peticiones codificadas como `multipart/form-data` para la carga directa de archivos de imagen desde el navegador hacia el almacenamiento en la nube sin requerir la introducción manual de URLs externas.
- **FR-002**: El sistema DEBE validar que el tipo de medio de los archivos cargados corresponda estrictamente a formatos de imagen autorizados: `image/webp`, `image/avif`, `image/jpeg`, `image/png` y `image/svg+xml`, sin admitir comodines genéricos.
- **FR-003**: El sistema DEBE restringir el tamaño máximo permitido de cada archivo a exactamente 10 megabytes (10 MB = 10,485,760 bytes exactos calculados en base binaria), rechazando cualquier archivo que sobrepase dicho umbral.
- **FR-004**: El sistema DEBE calcular el resumen criptográfico SHA-256 del flujo de bytes recibido de cada archivo antes de subirlo y confirmarlo, validando su integridad y registrándolo en los metadatos; si el checksum SHA-256 ya existe registrado en la base de datos, el sistema DEBE aplicar deduplicación transparente reutilizando el activo existente y retornando sus metadatos sin realizar una nueva subida binaria a Cloudinary ni duplicar almacenamiento.
- **FR-005**: El sistema DEBE enviar los archivos al servicio de almacenamiento en la nube configurado bajo la carpeta o prefijo de aislamiento `zaven/` (evitando colisiones entre proyectos), aplicando obligatoriamente las directivas de optimización `fetch_format: auto`, `quality: auto:good` y entrega segura `secure: true`.
- **FR-006**: El sistema DEBE registrar en la base de datos únicamente los metadatos del activo (clave de almacenamiento, tipo MIME, dimensiones en píxeles, peso en bytes, suma de comprobación y texto alternativo), quedando prohibido el almacenamiento de binarios de imagen en la base de datos relacional conforme a la Constitución del proyecto.
- **FR-007**: Tras una carga exitosa (HTTP 201 Created), el endpoint DEBE retornar un payload JSON exhaustivo con todos los metadatos del activo: `id` (entero identificador), `storage_key` (clave de almacenamiento), `public_url` (URL pública segura HTTPS), `mime_type` (tipo MIME), `width_px` (ancho en píxeles), `height_px` (alto en píxeles), `byte_size` (peso en bytes) y `checksum_sha256` (huella digital SHA-256).
- **FR-008**: La interfaz administrativa de detalle de producto DEBE sustituir el campo de texto de URL manual por un selector de archivos nativo `<input type="file" multiple accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml">` que admita la selección de múltiples archivos en una sola acción.
- **FR-009**: La interfaz DEBE procesar los lotes de múltiples archivos de forma secuencial y ordenada, permitiendo que las cargas exitosas se asocien a la prenda aun si un elemento individual del lote presenta error.
- **FR-010**: El formulario de carga DEBE permitir al operador vincular las imágenes cargadas a un color de variante específico de la prenda o dejarlas como imágenes de uso global.
- **FR-011**: El sistema DEBE preservar la unicidad de la imagen de portada por color: la primera imagen asociada a un color se establece como portada principal (`cover`), y las subsecuentes se incorporan como imágenes de galería (`gallery`).
- **FR-012**: El sistema DEBE exigir un texto descriptivo alternativo (`alt_text`) no vacío de hasta 300 caracteres para toda imagen no decorativa, o permitir marcar explícitamente la casilla de verificación de imagen decorativa (`is_decorative = true`), satisfaciendo estrictamente la restricción de base de datos `ck_media_assets_alt_text_or_decorative`.
- **FR-013**: La interfaz DEBE ofrecer un Modo Demostración capaz de simular la carga y asociación de fotografías con activos de prueba locales cuando no exista conexión con el backend ni con el proveedor en la nube.
- **FR-014**: Las credenciales de acceso al servicio de almacenamiento en la nube DEBEN gestionarse de forma estrictamente confidencial mediante las variables de entorno de servidor `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`, validando su presencia en el arranque del servidor y prohibiendo su inclusión en el código cliente o en el repositorio.
- **FR-015**: El sistema DEBE manejar el ciclo de vida de los medios de forma desacoplada: la desvinculación de una imagen de una prenda (`DELETE /admin/v1/products/{code}/media/{media_id}`) elimina la asociación en el catálogo sin destruir el archivo físico en Cloudinary (protegiendo la regla de integridad diferida de portada en prendas visibles); la eliminación física del archivo en Cloudinary y de la base de datos relacional se gestiona mediante el endpoint dedicado `DELETE /admin/v1/media-assets/{id}`, el cual invoca la destrucción remota en Cloudinary (`cloudinary.uploader.destroy`) y purga el registro de metadatos.
- **FR-016 (Contrato de Errores de API)**: El endpoint DEBE responder con códigos de estado HTTP y estructuras de error tipadas normalizadas:
  - `400 Bad Request` con código `corrupt_file` cuando el archivo binario está dañado, truncado o es ilegible.
  - `413 Payload Too Large` con código `file_too_large` cuando el archivo excede los 10,485,760 bytes.
  - `422 Unprocessable Entity` con código `invalid_mime` cuando el tipo MIME no pertenece a la lista permitida.
  - `422 Unprocessable Entity` con código `missing_alt_text` cuando no se incluye texto alternativo y la imagen no está marcada como decorativa.
  - `502 Bad Gateway` o `503 Service Unavailable` con código `cloud_storage_error` ante fallos de conectividad o indisponibilidad del servicio de almacenamiento en la nube.
- **FR-017 (Estados de Interfaz y Reseteo)**: La interfaz de usuario DEBE gestionar de forma explícita los siguientes estados visuales durante la interacción:
  - Estado `uploading`: Indicador de progreso o carga activo durante la transmisión por archivo.
  - Estado `success`: Notificación o toast de éxito individual por cada archivo procesado correctamente.
  - Estado `error`: Presentación de mensaje de error detallado por archivo individual con posibilidad de reintentar.
  - Restablecimiento: Tras completar una carga exitosa, el formulario DEBE restablecerse automáticamente limpiando el selector de archivos y el campo de texto alternativo.
- **FR-018 (Especificación de Activos y Persistencia en Modo Demo)**: En Modo Demostración, el simulador de carga DEBE utilizar activos estáticos empaquetados en el directorio `public/demo-media/` (con referencias locales como `/assets/prototipo_zaven.jpeg` en WebP o PNG) y persistir las asociaciones en el almacenamiento de sesión del navegador (`sessionStorage`) bajo la clave aislada `zaven:demo:media`.

### Key Entities *(include if feature involves data)*

- **Activo Multimedia (Media Asset)**: Representa el objeto gráfico inmutable persistido en el almacenamiento de objetos.
  - *Atributos clave*: Identificador numérico (`id`), clave única de almacenamiento (`storage_key`), tipo de medio MIME (`mime_type`), dimensiones en píxeles (`width_px`, `height_px`), tamaño en bytes (`byte_size`), huella digital SHA-256 de 64 caracteres hexadecimales (`checksum_sha256`), texto alternativo descriptivo de hasta 300 caracteres (`alt_text`), bandera de imagen decorativa (`is_decorative`), URL pública HTTPS (`public_url`) y marca temporal de creación (`created_at`).
- **Medio de Pieza (Product Media)**: Representa la relación entre una prenda del catálogo y un activo multimedia.
  - *Atributos clave*: Identificador numérico de la relación (`id`), identificador de la prenda (`product_id`), identificador del activo multimedia (`media_asset_id`), color asociado opcional (`color_code` / `color_id`), rol visual (`cover` para portada, `gallery` para imagen complementaria) y posición numérica de ordenamiento dentro de la galería (`position`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Los operadores del catálogo pueden completar la carga de una imagen individual de hasta 5 MB y verla reflejada en el detalle de la prenda en menos de 3 segundos bajo condiciones de red estándar (10 Mbps de subida).
- **SC-002**: El 100% de las imágenes alojadas se entregan a los usuarios finales a través de conexiones seguras HTTPS con formatos modernos optimizados (WebP/AVIF) de acuerdo con la compatibilidad del navegador del visitante, verificable mediante auditoría automatizada que inspecciona las cabeceras HTTP de respuesta `Content-Type: image/webp` o `image/avif` en clientes compatibles.
- **SC-003**: El 100% de las imágenes asociadas al catálogo con rol informativo poseen un texto descriptivo alternativo válido y legible por tecnologías de asistencia, verificable mediante consulta automatizada de base de datos (`WHERE is_decorative = false AND (alt_text IS NULL OR length(btrim(alt_text)) = 0)` retorna exactamente 0 registros).
- **SC-004**: Los operadores pueden cargar un lote completo de hasta 5 fotografías para una prenda en una sola operación sin experimentar bloqueos ni recargas completas de página.
- **SC-005**: El tiempo total requerido para armar la galería fotográfica inicial de un producto nuevo (3 a 5 imágenes con portada y texto alternativo) se reduce en al menos un 70% comparado con el flujo previo de carga y registro manual de URLs.
- **SC-006**: En modo demostración local, el 100% de las operaciones de carga y asociación se completan satisfactoriamente en menos de 500 milisegundos sin emitir solicitudes a redes externas.

## Assumptions

- Los usuarios administradores utilizan navegadores modernos (versiones recientes de Google Chrome 90+, Microsoft Edge 90+, Mozilla Firefox 88+ o Apple Safari 14+) con soporte completo y verificado para la API de selección de archivos múltiples (`<input type="file" multiple>`) y transmisiones binarias `multipart/form-data`.
- Las fotografías cargadas son materiales promocionales o de catálogo listos para su publicación, requiriendo únicamente optimizaciones estándar de compresión y conversión de formato en la nube.
- La cuenta y el espacio de trabajo en Cloudinary se encuentran previamente provistos y configurados con las credenciales pertinentes (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) inyectadas exclusivamente en las variables de entorno del servidor.
- En el Modo Demostración, las imágenes simuladas utilizan activos estáticos empaquetados localmente en `public/demo-media/` y la sesión se almacena en `sessionStorage` bajo `zaven:demo:media` para ofrecer una experiencia visual coherente sin persistencia externa.
- La política de acceso y roles del panel administrativo requiere autenticación previa con perfil de administrador para cualquier operación de carga o asociación de medios.
