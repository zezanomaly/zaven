# Feature Specification: Corrección Integral y Gestión Avanzada de la Ficha Técnica de Piezas

**Feature Branch**: `018-fix-ficha-tecnica`

**Created**: 2026-10-31

**Status**: Draft (Subsanado tras Auditoría de Calidad - Cobertura 100%)

**Input**: User description: "Ingeniería inversa y corrección funcional Módulo Ficha Técnica de PIEZAS (ZAVEN). Errores funcionales identificados: 1.1 Datos generales - Error al guardar ('Error al guardar datos generales'). 1.2 Variantes - Actualización y creación (no produce ninguna acción visible ni mensaje). 1.3 Galería y portadas - Error de almacenamiento en la nube ('invalid cloud_name zaven_cloudinary'). 1.4 Guía de tallas - Gestión de plantillas (selector solo muestra una plantilla fija predeterminada, no permite agregar nuevas plantillas ni gestionar plantillas independientes por pieza)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Actualización y Persistencia de Datos Generales de la Pieza (Priority: P1)

Como operador administrativo del catálogo de ZAVEN, quiero editar la información descriptiva y comercial de una pieza (título comercial, precio de venta, colección de pertenencia y descripción técnica) desde la pestaña de Datos Generales de su Ficha Técnica, identificada inequívocamente por su código alfanumérico canónico (`code`), de tal forma que al presionar "Guardar Datos Generales" el sistema valide los campos cuantitativos, guarde las modificaciones de forma segura y consistente sin enviar identificadores subrogados ni atributos desconocidos, despliegue una confirmación visual clara mediante un componente Toast y mantenga la información actualizada sin errores de servidor ni pérdida de datos.

**Why this priority**: Es la funcionalidad básica de edición del catálogo. Si la persistencia de datos generales falla por discrepancia de atributos o resolución incorrecta de identificadores, los administradores no pueden actualizar precios, corregir textos editoriales ni asociar prendas a sus colecciones correspondientes.

**Independent Test**: Puede probarse de forma independiente abriendo la ficha técnica de una pieza existente (`/admin/products/[code]` o `/admin/products/detail?code=[code]`), modificando el título (1 a 120 caracteres), precio (entero positivo >= $1.000 COP) y descripción (hasta 5.000 caracteres) en la pestaña "1. Datos Generales", pulsando guardar y recargando la página para constatar que los datos permanecen actualizados y que se recibió la confirmación visual de éxito.

**Acceptance Scenarios**:

1. **Given** un administrador en la pestaña "Datos Generales" de una pieza identificada por su código canónico `code`, **When** modifica el título comercial (1-120 caracteres), precio (valor entero en COP >= 1000), colección y descripción técnica (hasta 5000 caracteres) y pulsa "Guardar Datos Generales", **Then** el sistema valida los datos en cliente y servidor, envía la petición referenciando el `code` canónico sin atributos ajenos al esquema, persiste las modificaciones, muestra una notificación visual de confirmación mediante un Toast accesible y actualiza los encabezados de la pantalla sin arrojar mensajes de error.
2. **Given** un intento de guardar datos generales con campos obligatorios vacíos o valores no permitidos (e.g. precio negativo, menor a $1.000 o título excediendo 120 caracteres), **When** se solicita el guardado, **Then** el sistema previene el envío, resalta el campo afectado con un mensaje indicativo y no degrada la aplicación en excepciones internas.
3. **Given** una actualización confirmada de datos generales, **When** el usuario navega entre las diferentes pestañas de la ficha técnica o recarga el navegador, **Then** todos los campos conservan fielmente los valores actualizados.

---

### User Story 2 - Creación y Modificación Dinámica de Variantes de Prenda (Priority: P1)

Como gestor de producto, quiero añadir nuevas variantes combinando color y talla, y modificar las variantes existentes (activar/desactivar y ajustar umbrales de existencias mínimas) directamente desde la pestaña "2. Variantes & SKU", obteniendo respuesta visual inmediata, generación automática del código identificador inmutable formalizado bajo la convención canónica `ZVN-{CODIGO_PIEZA}-{CODIGO_COLOR}-{CODIGO_TALLA}` y actualización instantánea de la tabla de variantes, en estricta consistencia con las restricciones de integridad y disparadores de publicación diferida al `COMMIT` de PostgreSQL.

**Why this priority**: Las variantes (color x talla) constituyen la unidad física transaccional e inventariable de ZAVEN. Sin la capacidad de registrar o ajustar variantes, no es posible vincular existencias ni preparar piezas para su publicación.

**Independent Test**: Puede probarse de forma independiente seleccionando un color disponible y una talla (e.g. Negro / L) en el formulario de la pestaña de variantes, pulsando "Añadir Variante" y confirmando que la nueva fila aparece en la tabla de variantes con su SKU canónico generado y estado activo, y luego alternando su estado activo/inactivo para verificar la modificación en tiempo real.

**Acceptance Scenarios**:

1. **Given** una pieza identificada por su código canónico `code` con colores activos en el catálogo, **When** el usuario selecciona un color mediante el componente visual de selección, escoge una talla estándar (S, M, L, XL) y pulsa "+ Añadir Variante", **Then** el sistema valida que ambos campos estén provistos sin bloqueos por controles no interactivos, registra la variante mediante la ruta canónica `/products/{code}/variants`, asigna el SKU canónico inmutable `ZVN-{CODIGO_PIEZA}-{CODIGO_COLOR}-{CODIGO_TALLA}`, muestra una notificación de éxito tipo Toast y añade la nueva variante a la tabla sin recargar la página.
2. **Given** una variante existente en la tabla de variantes, **When** el administrador modifica su estado operativo (activa/inactiva) o su umbral de existencias bajas mediante controles dedicados en la fila, **Then** el sistema envía la solicitud a `/variants/{sku}`, actualiza el estado visualmente en la tabla y notifica la confirmación de la actualización mediante Toast.
3. **Given** un intento de añadir una combinación de color y talla que ya existe en la pieza, **When** el usuario confirma la acción, **Then** el sistema rechaza la operación informando con claridad que la variante ya se encuentra registrada, manteniendo intacto el estado del formulario sin recargar la página.
4. **Given** el formulario de creación de variantes, **When** el usuario interactúa con el selector de color o los campos del formulario, **Then** ningún elemento del formulario bloquea silenciosamente el evento de envío (erradicando restricciones `required` en campos de tipo `hidden` no enfocables) ni cancela la acción sin retroalimentación.
5. **Given** una modificación de variantes en una prenda sujeta a publicación, **When** la transacción se confirma en la base de datos, **Then** el sistema evalúa las restricciones de integridad y disparadores diferidos al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), garantizando rollback atómico integral y respuesta HTTP `422` ante cualquier inconsistencia sin dejar estados huérfanos.

---

### User Story 3 - Carga Resiliente de Imágenes Multimedia y Portadas por Color (Priority: P1)

Como editor de contenido visual, quiero cargar imágenes en formatos de alta fidelidad para la galería de la pieza, asociarlas a un color determinado, definir la imagen de portada correspondiente a cada color y gestionar su ciclo de vida desacoplado de la destrucción física de archivos, cumpliendo con los estándares de accesibilidad requeridos, de modo que los archivos se transfieran confiablemente al almacenamiento en la nube gobernado por credenciales válidas en el servidor (`CLOUDINARY_*`), sus metadatos queden registrados en el sistema y se desplieguen de forma interactiva en la cuadrícula de galería.

**Why this priority**: La fotografía editorial es esencial para la experiencia de compra y representa un requisito obligatorio de publicación en ZAVEN (cada color requiere obligatoriamente una portada). La falla de conexión o configuración del almacenamiento bloquea la vitrina visual.

**Independent Test**: Puede probarse de forma independiente seleccionando un archivo de imagen válido (WebP o PNG < 10 MB), especificando su color asociado y texto alternativo descriptivo, ejecutando la carga y verificando que la imagen se almacena en Cloudinary, genera su URL pública segura y aparece listada en la galería con la opción de establecerla como portada.

**Acceptance Scenarios**:

1. **Given** uno o varios archivos de imagen en formato admitido (WebP, AVIF, JPEG, PNG, SVG) de tamaño no superior a 10 MB, **When** el usuario selecciona el color asociado, suministra el texto alternativo descriptivo y envía la carga, **Then** el sistema transmite los archivos al servicio de Cloudinary utilizando las credenciales activas del entorno, almacena sus metadatos y referencias en PostgreSQL y despliega las nuevas imágenes en la cuadrícula de medios con notificación de éxito tipo Toast.
2. **Given** una imagen que es de naturaleza exclusivamente ambiental o decorativa, **When** el usuario marca la opción de imagen decorativa, **Then** el sistema permite la carga omitiendo el texto alternativo sin violar las restricciones de integridad y accesibilidad.
3. **Given** una configuración del servicio de almacenamiento en la nube con credenciales válidas en las variables de entorno (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` o secretos Docker), **When** se procesa la solicitud de subida, **Then** el servicio reconoce el nombre de espacio en la nube configurado y completa la operación sin rechazos por parámetros de conexión inválidos.
4. **Given** una solicitud de subida cuando las credenciales de Cloudinary no se encuentran provistas en el servidor, **When** el cliente envía un archivo, **Then** el sistema responde de forma controlada con HTTP `503 Service Unavailable` (`cloudinary_not_configured`) y la interfaz muestra un Banner de advertencia administrativa explicativo sin bloquear la navegación.
5. **Given** imágenes existentes en la galería de la pieza, **When** el usuario designa una fotografía como imagen de portada para un color específico, **Then** el sistema actualiza la asignación garantizando que exista una única portada activa por cada color y que los cambios se reflejen de inmediato en la interfaz.
6. **Given** la acción de desvincular una imagen de la galería de una pieza, **When** el usuario confirma la desasociación, **Then** el sistema elimina el enlace en el catálogo sin destruir físicamente el activo en Cloudinary ni purgar el registro maestro de metadatos.
7. **Given** un archivo que excede el límite de peso (10 MB) o cuyo formato no está permitido, **When** se intenta cargar, **Then** el sistema previene el envío en cliente, informa la causa exacta al usuario mediante notificación no bloqueante y mantiene operativos los controles de la pantalla.

---

### User Story 4 - Gestión y Asignación de Plantillas de Guía de Tallas (Priority: P2)

Como administrador técnico de confección, quiero consultar el catálogo de plantillas de guías de tallas disponibles, dar de alta nuevas plantillas con sus respectivas tablas de medidas (ancho de prenda y largo total en centímetros por cada talla estándar S, M, L, XL), modificar las medidas de plantillas existentes y vincular de forma independiente la plantilla pertinente a cada pieza, garantizando que prendas con diferentes patrones de corte puedan tener su propia guía sin depender de un molde único predeterminado.

**Why this priority**: Proporciona soporte a la diversidad de siluetas de la marca (e.g. Regular Fit, Boxy Tee, Oversized Hoodie) y asegura que cada pieza cumpla con la verificación técnica indispensable para su posterior publicación.

**Independent Test**: Puede probarse de forma independiente accediendo a la pestaña "4. Guía de Tallas", visualizando el listado de plantillas disponibles, utilizando la opción de crear una nueva plantilla con un nombre identificador y medidas personalizadas, y seleccionándola para asociarla a la pieza actual, confirmando que la tabla de medidas se visualiza correctamente y queda persistida.

**Acceptance Scenarios**:

1. **Given** la pestaña "Guía de Tallas" en la ficha técnica de una pieza, **When** el usuario consulta el selector de plantillas, **Then** el sistema presenta todas las plantillas registradas en el catálogo y proporciona un botón visible `+ Nueva Plantilla` para dar de alta una nueva plantilla.
2. **Given** la acción de crear una nueva plantilla de guía de tallas, **When** el usuario especifica un nombre identificador único (1 a 120 caracteres), notas de tolerancia opcionales (cm) y las dimensiones de ancho y largo total en centímetros (valores numéricos entre 1.0 y 200.0) para las tallas estándar (S, M, L, XL) y envía el formulario, **Then** el sistema registra la plantilla con sus medidas vía `POST /admin/v1/size-charts`, la añade al catálogo disponible y la selecciona automáticamente en la pieza en edición.
3. **Given** una plantilla existente en el selector, **When** el usuario la selecciona y confirma la asociación con el botón "Asociar Guía de Tallas", **Then** el sistema vincula la plantilla a la pieza vía `PATCH /admin/v1/products/{code}` con el payload `{ "size_chart_id": <id> }`, actualiza la visualización de la tabla de medidas con los valores correspondientes y muestra la confirmación de guardado mediante Toast.
4. **Given** una plantilla de tallas existente, **When** el administrador requiere actualizar su matriz de medidas corporales/textiles, **Then** el sistema permite enviar el conjunto actualizado vía `PUT /admin/v1/size-charts/{chart_id}/measurements`, actualizando atómicamente las dimensiones de ancho y largo.
5. **Given** una pieza con una guía de tallas previamente asociada, **When** el usuario cambia la selección hacia otra plantilla disponible y guarda, **Then** la pieza actualiza su relación técnica de inmediato sin alterar las demás piezas que utilicen la plantilla anterior.

---

### Edge Cases

- **Sanitización y normalización estricta de entradas y mayúsculas**: Los códigos alfanuméricos de piezas, colores, tallas y SKUs DEBEN normalizarse automáticamente convirtiéndolos a mayúsculas (`toUpperCase()`) y eliminando espacios en blanco en los extremos (`trim()`). Los campos de texto libre (título, descripción, notas de tolerancia y textos alternativos) deben ser saneados eliminando espacios en blanco redundantes al inicio y al final.
- **Concurrencia en creación de variantes**: Si dos operadores intentan crear la misma combinación de color y talla simultáneamente, el sistema debe resolver la restricción de unicidad de forma atómica en el motor relacional y notificar el conflicto limpiamente como variante ya existente sin corrupción de datos ni fallas 500.
- **Integridad transaccional y disparadores diferidos al COMMIT**: Las operaciones de modificación de variantes o datos generales que afecten los requisitos de publicación diferida son evaluadas al `COMMIT` por PostgreSQL; ante una infracción, la API ejecuta rollback atómico sin dejar mutaciones a medias.
- **Desacoplamiento de desvinculación de medios y destrucción física**: La eliminación de la asociación de una imagen con una pieza (`DELETE /admin/v1/products/{code}/media/{media_id}`) nunca debe desencadenar la destrucción del archivo físico en Cloudinary ni la purga de `zaven.media_assets`. La destrucción física en Cloudinary se ejecuta de forma desacoplada y controlada exclusivamente mediante `DELETE /admin/v1/media-assets/{id}` cuando el activo no está en uso por prendas publicadas.
- **Interrupción transitoria vs falla de credenciales en Cloudinary**: Ante cortes de conexión con el proveedor durante la subida, el sistema debe permitir reintentar únicamente los archivos afectados sin generar activos huérfanos. Ante credenciales faltantes o no coincidentes (`invalid cloud_name`), el backend debe responder con HTTP `503 Service Unavailable` (`cloudinary_not_configured`) o `502 Bad Gateway` (`cloud_provider_error`) explicando claramente la falla de entorno al administrador sin exponer claves secretas.
- **Eliminación o reemplazo de portada**: Si se desvincula o reemplaza una imagen de portada, el sistema debe mantener la consistencia asegurando que las prendas publicadas mantengan una portada válida.
- **Plantilla de guía de tallas sin medidas**: Si una plantilla seleccionada no posee medidas registradas para alguna de las tallas de las variantes activas de la pieza, la interfaz debe señalar claramente la omisión mediante un aviso visual para prevenir bloqueos de publicación.
- **Navegación sin guardar cambios**: Si el usuario intenta cambiar de pestaña o abandonar la ficha técnica tras modificar campos sin guardar, la interfaz debe advertir o preservar los cambios pendientes para evitar pérdidas accidentales de datos.
- **Rechazo estricto de atributos desconocidos en API (HTTP 422)**: Si el frontend o un cliente envía atributos no reconocidos por el esquema de producto (e.g. `title` en lugar de `name`, o `category`), el backend debe rechazar la solicitud con HTTP `422 Unprocessable Entity` señalando exactamente el campo prohibido, impidiendo fallos silenciosos o mutaciones parciales.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE permitir la consulta y actualización integral de los datos generales de una pieza existente (nombre comercial, precio de venta en COP, colección de pertenencia y descripción técnica) referenciando a la pieza exclusivamente por su código canónico alfanumérico (`code`).
- **FR-002**: El sistema DEBE validar rigurosamente en cliente y servidor que los datos generales cumplan con las restricciones cuantitativas antes de su persistencia: nombre comercial obligatorio de 1 a 120 caracteres, precio de venta en COP como entero positivo mayor o igual a $1.000, colección de pertenencia válida existente, resumen conceptual de hasta 280 caracteres y descripción técnica de hasta 5.000 caracteres.
- **FR-003**: El sistema DEBE desplegar retroalimentación asertiva e inequívoca tras la operación de guardado de datos generales, notificando el éxito mediante un componente `Toast` accesible o detallando con precisión el campo afectado mediante avisos en línea en caso de rechazo.
- **FR-004**: El sistema DEBE permitir la creación de variantes de producto asociando un color y una talla estándar a la pieza seleccionada, validando previamente en cliente que ambos campos hayan sido seleccionados.
- **FR-005**: El sistema DEBE calcular, validar y preservar el SKU canónico inmutable de cada variante bajo el patrón formal estricto `ZVN-{CODIGO_PIEZA}-{CODIGO_COLOR}-{CODIGO_TALLA}` en mayúsculas, garantizando su inmutabilidad absoluta tras la inserción en base de datos.
- **FR-006**: La interfaz DEBE asegurar que el formulario de creación de variantes procese los eventos de envío de manera transparente y sin bloqueos provocados por controles no interactivos o campos ocultos (eliminando el atributo `required` de inputs con `type="hidden"` no enfocables).
- **FR-007**: El sistema DEBE permitir la modificación operativa de variantes existentes mediante controles en línea en la tabla, incluyendo la alternancia entre estados activo e inactivo y el ajuste numérico del umbral de alerta de existencias mínimas (entero >= 1).
- **FR-008**: El sistema DEBE actualizar en tiempo real la tabla de variantes en la interfaz tras cada adición o modificación, prescindiendo de recargas completas de página.
- **FR-009**: El sistema DEBE permitir la carga de imágenes individuales o múltiples en formatos estándar (WebP, AVIF, JPEG, PNG, SVG) de hasta 10 MB por archivo hacia el servicio de almacenamiento en la nube.
- **FR-010**: El sistema DEBE exigir la inclusión de texto alternativo descriptivo (hasta 300 caracteres) para toda imagen fotográfica informativa, permitiendo alternativamente la marcación explícita de imagen decorativa.
- **FR-011**: El sistema DEBE inicializar y resolver adecuadamente los parámetros de conexión y credenciales del servicio de almacenamiento en la nube en todos los entornos de despliegue y ejecución (incluyendo contenedores Docker). Las credenciales DEBEN ser leídas desde las variables de entorno oficiales `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` (admitiendo alternativamente el prefijo `ZAVEN_CLOUDINARY_*`), con soporte de montaje para archivos de secretos Docker (`/run/secrets/cloudinary_api_secret`).
- **FR-012**: El sistema DEBE almacenar los metadatos de las imágenes cargadas (clave de almacenamiento, dimensiones, peso, suma de verificación SHA-256 y rol) y vincularlas de forma atómica a la pieza y color correspondientes.
- **FR-013**: El sistema DEBE permitir asignar y permutar la imagen de portada para cada color de la pieza, asegurando la existencia de a lo sumo una portada activa por color.
- **FR-014**: El sistema DEBE permitir la consulta de todas las plantillas de guías de tallas existentes en el catálogo.
- **FR-015**: El sistema DEBE permitir la creación de nuevas plantillas de guías de tallas desde la misma interfaz de la ficha técnica, configurando su denominación única (1 a 120 caracteres), tolerancia opcional en centímetros y dimensiones cuantitativas de ancho de prenda y largo total en cm (1.0 a 200.0 cm) para las tallas estándar (S, M, L, XL).
- **FR-016**: El sistema DEBE permitir seleccionar y asociar cualquier plantilla de guía de tallas registrada a la pieza en edición vía `PATCH /admin/v1/products/{code}` con `{ "size_chart_id": <id> }`, persistiendo la vinculación de forma inmediata.
- **FR-017**: El sistema DEBE visualizar en una tabla legible las medidas de la plantilla actualmente asociada a la pieza en función de las tallas configuradas.
- **FR-018**: El sistema DEBE proporcionar manejo centralizado y tipado de respuestas de error, garantizando que cualquier fallo técnico (de esquema, de red o de proveedor externo) sea comunicado al usuario con un mensaje comprensible y no con alertas genéricas o estados mudos.
- **FR-019**: Todas las operaciones del cliente y rutas de API correspondientes a la ficha técnica (actualización de datos generales, consulta y creación de variantes, consulta y asociación de medios) DEBEN identificar y enrutar la pieza exclusivamente a través de su código alfanumérico canónico (`code`). Queda estrictamente prohibido el envío o consumo de identificadores numéricos internos (`id`) en las URLs subordinadas del catálogo administrativo.
- **FR-020**: El backend DEBE validar la disponibilidad de las credenciales de Cloudinary al arranque o al procesar la solicitud de carga; en caso de ausencia o configuración inválida, DEBE responder con código HTTP `503 Service Unavailable` (`cloudinary_not_configured`) o HTTP `502 Bad Gateway` (`cloud_provider_error`) con diagnóstico operativo claro sin exponer secretos.
- **FR-021**: El sistema DEBE permitir la actualización integral de las medidas de una plantilla de guía de tallas existente mediante reemplazo transaccional atómico (`PUT /admin/v1/size-charts/{chart_id}/measurements`), validando que las medidas asignadas cumplan con rangos textiles coherentes (ancho y largo entre 1.0 cm y 200.0 cm).
- **FR-022**: El sistema DEBE diferenciar el tratamiento de fallos de red transitorios (ofreciendo botón de reintento en el archivo afectado) frente a errores definitivos de validación de archivo o configuración de credenciales del proveedor.
- **FR-023**: La interfaz de usuario de la ficha técnica DEBE erradicar completamente el uso de cuadros de diálogo modales bloqueantes nativos del navegador (`window.alert()`, `window.confirm()`). Todas las retroalimentaciones de éxito o información DEBEN canalizarse a través del componente accesible `Toast`, y las condiciones de error de servicio o validación DEBEN desplegarse mediante `Alert Banners` contextuales con opción de reintento.

### Governance & Architecture Constraints

- **FR-024**: Todos los esquemas de entrada de la API para la ficha técnica DEBEN heredar de modelos Pydantic configurados con `extra="forbid"` y `str_strip_whitespace=True`, garantizando que cualquier atributo desalineado (como `title` o `category` en productos) sea rechazado estrictamente con HTTP `422 Unprocessable Entity`.
- **FR-025**: Las claves de API, secretos de firma y credenciales de Cloudinary NUNCA deben exponerse en el código fuente, archivos versionados, scripts de frontend ni trazas de logs del servidor.
- **FR-026**: Toda interacción con la base de datos PostgreSQL DEBE ejecutarse centralizadamente mediante el adaptador de base de datos (`app.db.Database`), utilizando sentencias parametrizadas con placeholders posicionales `%s` y cláusulas `RETURNING id` en inserciones (prohibiendo terminantemente `cursor.lastrowid` y marcadores `?`).
- **FR-027**: Todas las transacciones de modificación administrativa en la ficha técnica DEBEN ejecutarse dentro de bloques `async with db.admin(actor.audit_name)` fijando la variable de sesión `zaven.actor` para auditoría y trazabilidad completa.
- **FR-028**: Las operaciones de persistencia de variantes y productos DEBEN respetar estrictamente las restricciones de integridad y disparadores de publicación diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`) de PostgreSQL. Ante fallos de restricciones diferidas al confirmar (tales como publicación sin ficha técnica verificada o sin portada activa por color), el backend DEBE ejecutar un rollback atómico integral y mapear la excepción a HTTP `422 Unprocessable Entity` sin generar estados parciales ni corrupción de datos.
- **FR-029**: El sistema DEBE desacoplar estrictamente el ciclo de vida de la desvinculación de medios respecto a la destrucción física de activos en el almacenamiento en la nube: la acción de desvincular una imagen de una pieza (`DELETE /admin/v1/products/{code}/media/{media_id}`) elimina exclusivamente la relación en `zaven.product_media` sin destruir el archivo físico en Cloudinary ni alterar el registro inmutable en `zaven.media_assets`; la destrucción física del archivo remoto en Cloudinary y la depuración de sus metadatos relacionales queda reservada exclusivamente al endpoint administrativo independiente `DELETE /admin/v1/media-assets/{id}` previa comprobación de que el activo no se encuentre asociado a prendas publicadas o activas.

### Key Entities *(include if feature involves data)*

- **Pieza (Product)**: Entidad conceptual central del catálogo. Atributos clave: código identificador canónico inmutable (`code`), nombre comercial (`name`), descripción técnica y editorial, precio de venta en COP (`price_cop`), colección de pertenencia (`collection_slug`), estado (`draft`, `published`, `archived`) y referencia a la plantilla de guía de tallas asociada (`size_chart_id`). El `code` es el identificador público y administrativo único en rutas de API.
- **Variante de Prenda (ProductVariant)**: Unidad vendible y rastreable en inventario. Representa la intersección entre una pieza, un color y una talla. Atributos clave: SKU canónico inmutable (`ZVN-{CODIGO_PIEZA}-{CODIGO_COLOR}-{CODIGO_TALLA}`), código de color, código de talla, estado operativo (activo/inactivo), existencias disponibles y umbral de existencias bajas.
- **Activo Multimedia (MediaAsset)**: Registro de metadatos de un archivo fotográfico alojado en el almacenamiento de objetos en la nube. Atributos clave: identificador de almacenamiento (`storage_key` / public ID), URL pública segura (`public_url`), tipo MIME, dimensiones en píxeles (ancho y alto), tamaño en bytes, resumen criptográfico SHA-256, texto alternativo y bandera de elemento decorativo. Inmutable e independiente de la desvinculación de prendas.
- **Medio de Pieza (ProductMedia)**: Vinculación relacional entre un activo multimedia y una pieza. Atributos clave: identificador de la pieza, identificador del activo multimedia, color asignado (o nulo para piezas genéricas), rol visual (`cover`, `gallery`, `fabric_detail`, `print_detail`, `fit_reference`) y posición/orden de visualización. Su ciclo de vida es desacoplado del activo físico en Cloudinary.
- **Plantilla de Guía de Tallas (SizeChart)**: Modelo de medidas y proporciones corporales/textiles asociado a un molde o patrón de confección. Atributos clave: identificador numérico interno, nombre identificador único (1-120 caracteres), tolerancia de confección en centímetros (`tolerance_cm`) y notas explicativas.
- **Medida de Talla (SizeChartMeasurement)**: Dimensiones cuantitativas físicas sobre la prenda registradas para una talla específica dentro de una plantilla de guía de tallas. Atributos clave: identificador de plantilla, talla (S, M, L, XL), ancho de prenda en centímetros (`width_cm` entre 1.0 y 200.0) y largo de prenda en centímetros (`length_cm` entre 1.0 y 200.0).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las solicitudes válidas de guardado de datos generales se persisten en la base de datos y despliegan una confirmación visual clara mediante Toast en menos de 2 segundos.
- **SC-002**: El 100% de las nuevas variantes agregadas se visualizan en la matriz de variantes de la pantalla con su SKU canónico derivado inmediatamente después de confirmar la creación, sin recargar la página.
- **SC-003**: Cero acciones de creación o actualización de variantes resultan en comportamientos mudos, bloqueos de formulario o alertas modales no informados al usuario.
- **SC-004**: El 100% de las imágenes válidas cargadas son procesadas y alojadas en el almacenamiento en la nube, con sus metadatos registrados y sus tarjetas visuales renderizadas en la galería.
- **SC-005**: Los administradores pueden crear una nueva plantilla de guía de tallas y asociarla a una pieza directamente desde la ficha técnica en menos de 60 segundos, medidos desde el clic de apertura del formulario `+ Nueva Plantilla` hasta la emisión del Toast de confirmación de asociación en pantalla.
- **SC-006**: Ninguna operación de la ficha técnica finaliza en mensajes de error genéricos no tipados cuando la causa raíz se deba a validación de campos, restricciones de unicidad o parámetros de configuración del entorno.
- **SC-007**: El 100% de las pruebas automatizadas (unitarias, integración y flujos de frontend) asociadas a datos generales, variantes, multimedia y guías de tallas se ejecutan y aprueban satisfactoriamente.
- **SC-008**: Se verifica un conteo de cero (0) llamadas a `window.alert()` o cuadros de diálogo modales bloqueantes nativos en todo el código frontend de la ficha técnica.
- **SC-009**: El 100% de las rutas de API de la ficha técnica emplean el código alfanumérico canónico (`code`) para el enrutamiento de piezas y rechazan atributos desalineados o desconocidos con código HTTP `422 Unprocessable Entity`.
- **SC-010**: El 100% de las desvinculaciones de medios preservan intacto el binario en Cloudinary y el 100% de los fallos de restricciones de publicación diferida al `COMMIT` ejecutan rollback atómico completo respondiendo HTTP `422 Unprocessable Entity`.

## Assumptions

- **Perfil de usuario**: Las operaciones de la Ficha Técnica son realizadas exclusivamente por operadores y administradores autenticados en el panel de gestión con privilegios de catálogo.
- **Entorno de almacenamiento en la nube**: La infraestructura del proyecto cuenta con credenciales activas en las variables `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (o secretos Docker en `secrets/cloudinary_api_secret`), debidamente inyectadas en los contenedores del backend.
- **Compatibilidad del navegador**: Los administradores utilizan navegadores web contemporáneos con soporte nativo para manipulación de formularios, componentes de selección visual y transmisión binaria multipart sin requerir extensiones externas.
- **Reutilización de tablas y catálogos de referencia**: Los catálogos de tallas base (S, M, L, XL), colores activos y colecciones de lanzamiento se encuentran previamente estructurados en el motor relacional y son consumidos por la ficha técnica.
- **Modelo de datos de guías de tallas**: El esquema relacional existente para `size_charts` y `size_chart_measurements` provee la estructura necesaria para soportar plantillas reutilizables y actualización de medidas vía `PUT`.
- **Disparadores diferidos de publicación en PostgreSQL**: La base de datos impone restricciones de publicación diferidas al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`) que garantizan que una pieza no pase a estado publicado sin cumplir con portada obligatoria por color y ficha técnica confirmada.
- **Ciclo de vida desacoplado de medios**: Los activos multimedia en Cloudinary y `media_assets` tienen un ciclo de vida independiente al de las piezas, permitiendo que una misma imagen sea reutilizada o desvinculada sin pérdida accidental del activo en la nube.
