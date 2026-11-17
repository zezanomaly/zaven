# Feature Specification: Corrección y Gestión Dinámica de Datos de Ficha Técnica

**Feature Branch**: `023-fix-ficha-tecnica-data`  
**Created**: 2026-11-01  
**Status**: Draft  
**Input**: User description: "Ingeniería inversa y corrección de la gestión de datos de la ficha técnica Sitio administrador ZAVEN"

---

## Clarifications

### Session 2026-11-01
- Q: ¿Cómo se garantiza la resolución canónica entre las rutas REST parametrizadas y las tablas de base de datos? → A: Se implementa una correspondencia determinista e inmutable en el backend: `categories` -> `categories`, `fit-types` -> `fit_types`, `print-techniques` -> `print_techniques`, `fabric-compositions` -> `fabric_compositions`, respondiendo HTTP 404 (`catalog_not_found`) ante cualquier identificador de catálogo no autorizado en la lista blanca.
- Q: ¿Cómo se asegura la persistencia efectiva de las nuevas claves foráneas de producto frente a los filtros de columnas en la capa de acceso a datos? → A: Las columnas `category_id` y `fabric_composition_id` deben incorporarse de forma explícita en el conjunto de columnas permitidas de la entidad productos (`TABLE_COLUMNS["products"]`), así como `is_active` en `fit_types` y `print_techniques`, y definir los conjuntos correspondientes para `categories` y `fabric_compositions` en la capa de utilidades SQL.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Persistencia y Asociación Fiel de Colección de Pertenencia (Priority: P1)

Como operador del backoffice administrativo de ZAVEN,  
quiero asignar o modificar la colección de pertenencia de una pieza en sus Datos Generales y guardar los cambios,  
para que dicha relación se conserve de manera permanente, sea visible al consultar nuevamente la ficha y no se pierda al actualizar otros campos técnicos.

**Why this priority**: La desvinculación o pérdida de la colección corrompe la jerarquía del catálogo, rompe la navegación comercial en vitrina y falsea el estado del producto en el panel de administración.

**Independent Test**:
Puede verificarse de forma autónoma abriendo una pieza existente en el backoffice, seleccionando una colección diferente en el selector "Colección de Pertenencia", guardando los datos generales, cerrando la pestaña o recargando la página, y comprobando que la colección seleccionada se mantiene visible tanto en el selector como en los encabezados y metadatos asociados.

**Acceptance Scenarios**:

1. **Given** una pieza existente sin colección o con una colección previa,  
   **When** el administrador selecciona una colección del listado disponible y presiona "Guardar Datos Generales",  
   **Then** el frontend envía un payload con `collection_id: integer`, el sistema confirma el guardado exitoso y la pieza queda formalmente vinculada a la colección seleccionada en la base de datos PostgreSQL.
2. **Given** una pieza con una colección guardada previamente,  
   **When** el usuario recarga la página de la ficha técnica o navega a otra sección y regresa a la pieza,  
   **Then** el selector de "Colección de Pertenencia" y la insignia informativa muestran la colección asignada previamente sin restablecerse a valores vacíos.
3. **Given** una pieza con una colección asignada,  
   **When** el administrador modifica otros campos de Datos Generales (título comercial, precio, composición textil o instrucciones de lavado) y guarda enviando una actualización parcial (`PATCH`),  
   **Then** la colección previamente asignada se mantiene intacta en PostgreSQL sin eliminarse ni pasar a nula, y los campos `specs_verified_at` y `size_chart_id` no se reinician.
4. **Given** una pieza asociada a la colección "A",  
   **When** el administrador cambia la selección a la colección "B" y guarda,  
   **Then** el sistema actualiza la relación a la colección "B" y los subsecuentes accesos reflejan "B".

---

### User Story 2 - Evaluación Fidedigna del Criterio 8 en la Auditoría de Publicación (Priority: P1)

Como supervisor de calidad y catálogo en el panel de ZAVEN,  
quiero que la auditoría de publicación reconozca de manera exacta las imágenes de portada designadas para cada color activo de una pieza,  
para que el Criterio 8 ("Imagen de Portada por Cada Color") exhiba un aprobado inequívoco cuando la condición esté cumplida, y permanezca pendiente únicamente cuando falte la portada de algún color representativo.

**Why this priority**: Un criterio de auditoría bloqueado o con falso negativo impide la publicación legítima de prendas completamente diligenciadas en la tienda, degradando la confianza en el proceso de lanzamiento comercial.

**Independent Test**:
Puede verificarse creando o consultando una prenda con variantes activas en múltiples colores (ej. Negro y Blanco), asignando una imagen con rol de portada para cada color en la galería multimedia, y navegando a la pantalla de Auditoría de Publicación para verificar que el Criterio 8 cambia automáticamente su estado a aprobado (check). Al desvincular o retirar la portada de uno de los colores, el criterio debe regresar de inmediato a pendiente (cruz/aviso).

**Acceptance Scenarios**:

1. **Given** una pieza con variantes activas en dos colores (ej. "NEG" y "BLA") donde ambos colores cuentan con una fotografía válida asignada como portada (`role = 'cover'`),  
   **When** el operador consulta la pantalla de Auditoría de Publicación,  
   **Then** el Criterio 8 ("Imagen de Portada por Cada Color") se muestra aprobado con indicador de éxito ("check" verde) tanto en cliente como en la función de base de datos.
2. **Given** una pieza con variantes activas en dos colores donde solo uno de ellos dispone de imagen de portada,  
   **When** se evalúa la auditoría de publicación,  
   **Then** el Criterio 8 se muestra en estado pendiente ("X" roja) e indica claramente al usuario qué color carece de portada.
3. **Given** una pieza con imágenes asignadas en la galería pero con rol secundario (`gallery`, `print_detail`, `fabric_detail`, `fit_reference`) sin ninguna portada para sus colores activos,  
   **When** se evalúa la auditoría de publicación,  
   **Then** el Criterio 8 permanece rechazado/pendiente, sin confundir imágenes complementarias con la portada designada.
4. **Given** una imagen general sin color asociado (portada genérica con `color_id IS NULL`),  
   **When** la pieza tiene variantes con colores específicos definidos,  
   **Then** la auditoría exige portadas específicas para cada color activo y no aprueba falsamente con la portada genérica.
5. **Given** una portada cuya referencia multimedia remite a Cloudinary o almacenamiento central,  
   **When** la auditoría inspecciona el activo,  
   **Then** verifica que el activo esté vinculado a la pieza correspondiente (`product_id`), posea un `storage_key` no nulo ni vacío en `media_assets`, cuente con hash SHA-256 verificado y disponga de `alt_text` descriptivo o marca de decorativo (`is_decorative = true`).

---

### User Story 3 - Administración Dinámica de Catálogos de Atributos Técnicos (Priority: P2)

Como administrador del sistema de diseño y producción de ZAVEN,  
quiero gestionar dinámicamente desde el backoffice los catálogos de Categorías, Corte / Fit, Técnica de Impresión Gráfica y Composición Textil,  
para poder dar de alta nuevas opciones, actualizar su denominación, activarlas o desactivarlas sin requerir cambios de código fuente ni despliegues de software.

**Why this priority**: Los valores quemados (hardcoded) en interfaces o controladores impiden la evolución ágil del catálogo de moda urbana, fuerzan intervenciones de ingeniería para ajustes menores y vulneran la integridad referencial.

**Independent Test**:
Puede verificarse accediendo al módulo o panel de administración de catálogos técnicos, creando un nuevo corte (ej. "Boxy Oversized") o una nueva técnica de impresión (ej. "Bordado Chenille"), acudiendo luego a la ficha técnica de una pieza y comprobando que el selector correspondiente lista la nueva opción disponible inmediatamente. Además, desactivar una opción debe ocultarla de nuevas asignaciones pero conservarla sin error en prendas históricas.

**Acceptance Scenarios**:

1. **Given** el panel de administración de catálogos de atributos,  
   **When** el administrador registra un nuevo valor para Categoría, Corte/Fit, Técnica de Impresión o Composición Textil indicando su código canónico (`code`) y nombre descriptivo (`name`),  
   **Then** el sistema almacena el valor validado en la base de datos PostgreSQL y lo deja disponible para su selección en Datos Generales.
2. **Given** una opción existente en cualquiera de los cuatro catálogos,  
   **When** el administrador edita su nombre o descripción visible vía API administrativa,  
   **Then** el cambio se refleja en la ficha técnica y en las vistas del sistema sin romper las relaciones existentes.
3. **Given** un catálogo técnico con opciones activas,  
   **When** el administrador desactiva una opción (`is_active = false`) que ya fue asignada a prendas existentes,  
   **Then** la opción ya no aparece como elegible en formularios de creación de nuevas prendas; en prendas preexistentes que la tengan asignada se renderiza visible en el selector con el distintivo `[Inactivo]` pero inhabilitada (`disabled`) para reasignación en otras prendas.
4. **Given** un intento de crear un registro en un catálogo con un código o nombre ya existente,  
   **When** se solicita la creación,  
   **Then** el backend rechaza la operación con código HTTP `409 Conflict` informando el conflicto de duplicidad y preserva la unicidad de los registros.
5. **Given** la pantalla de Datos Generales de la ficha técnica,  
   **When** el formulario se carga para edición de una pieza,  
   **Then** los cuatro selectores (Categoría, Corte/Fit, Técnica de Impresión y Composición Textil) obtienen sus opciones dinámicamente desde la API y seleccionan la opción previamente persistida en la pieza.

---

### User Story 4 - Plantilla Asistida Editable de Instrucciones de Lavado y Cuidado (Priority: P3)

Como redactor técnico y especialista de producto de ZAVEN,  
quiero que el campo "Instrucciones de Lavado y Cuidado" en Datos Generales disponga de un texto base estructurado y editable al crear una prenda o cuando el campo se encuentre vacío,  
para acelerar el diligenciamiento de especificaciones estándar de cuidado sin riesgo de sobreescribir textos que ya hayan sido personalizados y guardados.

**Why this priority**: Estandariza la calidad editorial de las instrucciones de cuidado para la indumentaria de ZAVEN, reduciendo omisiones humanas sin bloquear la personalización de prendas especiales.

**Independent Test**:
Puede verificarse creando una nueva pieza y comprobando que el campo "Instrucciones de Lavado y Cuidado" contiene una plantilla base predefinida. Se personaliza dicho texto (ej. añadiendo "No retorcer"), se guardan los datos, se cierra la ficha y se vuelve a consultar: el texto personalizado debe conservarse exactamente como fue guardado, sin reinyectar la plantilla por defecto.

**Acceptance Scenarios**:

1. **Given** la creación de una nueva pieza en el backoffice,  
   **When** se abre el formulario de Datos Generales,  
   **Then** el campo "Instrucciones de Lavado y Cuidado" se inicializa con la plantilla estándar de recomendaciones de cuidado:
     - Lavar con agua fría (máx. 30°C) en ciclo delicado.
     - Lavar y planchar la prenda al revés para proteger estampados y fibras.
     - No usar blanqueador clorado ni detergentes abrasivos.
     - Secar a la sombra en superficie plana; no usar secadora automática.
     - No planchar directamente sobre gráficos, bordados o apliques.
2. **Given** una pieza con la plantilla inicial cargada en el campo,  
   **When** el usuario modifica, complementa o reescribe su contenido y presiona "Guardar Datos Generales",  
   **Then** el contenido personalizado se envía y almacena de forma fidedigna.
3. **Given** una pieza que ya cuenta con instrucciones de cuidado personalizadas y guardadas,  
   **When** se consulta o edita su ficha técnica en sesiones posteriores,  
   **Then** el sistema presenta el texto personalizado almacenado y en ningún caso lo sobreescribe ni lo sustituye por la plantilla base.
4. **Given** una pieza existente donde el usuario borra intencionalmente el contenido para dejarlo vacío o redefinirlo,  
   **When** se guarda,  
   **Then** el sistema respeta la decisión del usuario y no fuerza la reimposición automática de la plantilla sobre el texto guardado.

---

### Edge Cases

- **Colección inexistente o eliminada**: Si una pieza tenía asignada una colección que posteriormente fue dada de baja o archivada, la ficha técnica debe mostrar la denominación histórica de la colección con un indicador informativo de estado inactivo (`[Inactivo]`), permitiendo al operador reasignar una colección vigente. Si el cliente envía un `collection_id` que no existe en `zaven.collections`, el backend responde HTTP `404 Not Found` con código `collection_not_found`.
- **Opciones de catálogo inactivas en formularios**: Cuando una prenda posee una categoría, corte, técnica o composición marcada como `is_active = false`, el selector de la ficha técnica renderiza la opción actual marcada como seleccionada con la etiqueta `[Inactivo]` para no corromper la vista, pero la opción permanece deshabilitada (`disabled`) para evitar que sea elegida en otras prendas.
- **Transición concurrente de portada**: Si dos operadores intentan simultáneamente designar diferentes imágenes como portada para el mismo color, el sistema garantiza exclusividad (exactamente una portada por tupla `(product_id, color_id)`) mediante el índice único `ux_product_media_cover_per_color` y transacciones atómicas con bloqueo de fila en PostgreSQL, notificando al usuario si su selección reemplazó una previa.
- **Compensación ante fallo de persistencia multimedia**: Si un archivo es subido exitosamente a Cloudinary pero la subsecuente petición para asociarlo en `zaven.product_media` falla, el sistema notifica el error mediante banner no bloqueante, conserva el activo en `media_assets` y permite reintentar la vinculación sin generar inconsistencias de almacenamiento.
- **Indisponibilidad de servicios o fallo de red en catálogos**: Ante una falla de comunicación (HTTP 5xx o timeout) al consultar los catálogos dinámicos, los formularios de la ficha técnica despliegan un banner de alerta con botón de "Reintentar consulta", previniendo que la página falle en blanco o bloquee la navegación.
- **Piezas monocolor vs. multicolor**: En prendas con variantes en un único color, el Criterio 8 exige exactamente la portada de dicho color. En prendas con múltiples variantes de color, debe existir una portada válida por cada uno de los colores con variantes activas (`is_active = true`). Variantes inactivas (`is_active = false`) no bloquean la auditoría.
- **Límites cuantitativos en catálogos**: La creación de registros en catálogos valida que `code` cumpla `^[a-z][a-z0-9_]{1,29}$` (2 a 30 caracteres alfanuméricos en minúsculas y guiones bajos) y que `name` tenga entre 1 y 100 caracteres sin espacios en blanco en los extremos.
- **Contenido extenso o saltos de línea en Instrucciones de Cuidado**: El campo admite saltos de línea, viñetas y caracteres especiales UTF-8 con límite estricto de 1.000 caracteres. El backend valida este límite con HTTP `422 Unprocessable Entity` si se excede.
- **Catálogo de referencia no reconocido o slug inválido**: Si se invoca la API con un identificador de catálogo fuera de la lista blanca permitida (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`), el backend rechaza la petición de inmediato con HTTP `404 Not Found` (`code: 'catalog_not_found'`), garantizando un comportamiento fail-closed.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Persistencia y Relación Pieza - Colección
- **FR-001**: El formulario de Datos Generales de la Ficha Técnica DEBE incluir de forma explícita la clave `collection_id: integer` en el payload de actualización parcial transmitido vía `PATCH /admin/v1/products/{code}`. De forma opcional y retrocompatible, el backend admitirá `collection_slug: string`, resolviendo prioritariamente `collection_id` si ambos están presentes.
- **FR-002**: El servicio backend DEBE validar que `collection_id` corresponda a una colección existente en `zaven.collections` y persistir atómicamente la relación en la tabla `zaven.products`. Si la colección no existe, el backend DEBE responder con HTTP `404 Not Found` (`code: 'collection_not_found'`). Si el formato es inválido, responderá con HTTP `422 Unprocessable Entity` (`code: 'invalid_collection_id'`). Todas las respuestas de error DEBEN ajustarse al formato canónico `{"error": {"code": "...", "message": "...", "details": []}}`.
- **FR-003**: La consulta de detalle de la pieza (`GET /admin/v1/products/{code}`) DEBE retornar tanto el `collection_id` (entero) como el `collection_slug` (cadena) y el título de la colección, permitiendo al frontend inicializar el selector con la opción correcta.
- **FR-004**: Toda operación de actualización parcial (`PATCH /admin/v1/products/{code}`) sobre Datos Generales que no modifique explícitamente la colección DEBE mantener intacta la relación `collection_id` existente en PostgreSQL sin alterarla a nulo. Asimismo, esta operación NO DEBE alterar ni reiniciar la marca de verificación humana (`specs_verified_at`) ni la guía de tallas asociada (`size_chart_id`), a menos que dichos campos vengan explícitamente en el cuerpo de la petición.

#### Catálogos Dinámicos de Atributos Técnicos
- **FR-005**: El sistema DEBE contar con tablas de catálogo dedicadas en PostgreSQL bajo el esquema `zaven`:
  1. Categorías de producto (`zaven.categories`).
  2. Tipos de corte / silueta (`zaven.fit_types`).
  3. Técnicas de impresión gráfica (`zaven.print_techniques`).
  4. Composiciones textiles (`zaven.fabric_compositions`).
- **FR-006**: Cada entidad de catálogo DEBE poseer como mínimo: identificador único numérico (`id`), código alfanumérico inmutable (`code`, longitud 2 a 30 caracteres, patrón `^[a-z][a-z0-9_]{1,29}$`), nombre descriptivo (`name`, longitud 1 a 100 caracteres, no vacío), indicador booleano de estado activo (`is_active`, default `true`), y marca temporal de actualización (`updated_at`).
- **FR-007**: El backend DEBE exponer contratos administrativos unificados para la gestión de los cuatro catálogos conforme a la sección [Contratos API - Catálogos Dinámicos](#contratos-api---catálogos-dinámicos), aplicando restricciones de unicidad sobre `code` y `name` en base de datos. El enrutador DEBE resolver deterministamente los slugs de URL (`categories`, `fit-types`, `print-techniques`, `fabric-compositions`) hacia sus tablas PostgreSQL correspondientes (`categories`, `fit_types`, `print_techniques`, `fabric_compositions`) y rechazar cualquier catálogo no registrado con HTTP `404 Not Found` (`catalog_not_found`).
- **FR-008**: Los selectores correspondientes en Datos Generales DEBEN consumir dinámicamente las opciones activas desde los endpoints de catálogo, implementando los cuatro estados obligatorios de interfaz de ZAVEN: 1. Carga (`loading` con skeleton), 2. Éxito (`success` con `<option>` pobladas), 3. Vacío (`empty` informativo accesible), y 4. Error (`error` con banner explicativo y botón reintentar).
- **FR-009**: La desactivación de un valor en un catálogo (`is_active = false`) NO DEBE borrar en cascada ni invalidar las piezas existentes que lo utilicen; las piezas preexistentes mantendrán su relación histórica íntegra. Queda prohibida la eliminación física (`DELETE`) de registros de catálogo vinculados a productos.
- **FR-010**: Las piezas DEBEN almacenar la referencia a Categoría (`category_id`) y Composición Textil (`fabric_composition_id`) mediante claves foráneas normalizadas en `zaven.products`, alineadas con `fit_type_id` y `print_technique_id`. La capa de abstracción SQL (`TABLE_COLUMNS`) DEBE registrar explícitamente `category_id` y `fabric_composition_id` como columnas persistibles de `products`, así como `is_active` en `fit_types` y `print_techniques`, para prevenir filtrados silenciosos al guardar. El gramaje textil (`fabric_weight_gsm`) es un entero opcional en rango 1 a 1.000 g/m² (`ck_products_fabric_weight_gsm_range`), siendo obligatorio únicamente al momento de solicitar la publicación de la prenda.

#### Plantilla Editable de Instrucciones de Lavado
- **FR-011**: El campo "Instrucciones de Lavado y Cuidado" DEBE disponer de una plantilla inicial legible y estructurada con las 5 recomendaciones estándar de ZAVEN especificadas en la User Story 4.
- **FR-012**: La plantilla inicial DEBE insertarse únicamente cuando el campo no contenga datos previos (creación de prenda o campo estrictamente nulo/vacío), y DEBE ser completamente editable por el usuario en el formulario.
- **FR-013**: Cuando una pieza ya tenga instrucciones almacenadas en la base de datos, el formulario DEBE cargar y desplegar el texto almacenado sin sobreescribirlo ni concatenar la plantilla por defecto.
- **FR-014**: El contenido editado DEBE persistirse de forma segura en PostgreSQL respetando el límite máximo de 1.000 caracteres UTF-8.

#### Auditoría de Portada por Cada Color (Criterio 8)
- **FR-015**: El motor de evaluación de la Auditoría de Publicación (Criterio 8) DEBE identificar el conjunto exacto de colores asociados a las variantes activas (`is_active = true`) de la pieza auditada.
- **FR-016**: Para cada color activo identificado, el sistema DEBE verificar la existencia de al menos una imagen asociada con rol de portada (`role = 'cover'` o `is_cover = true`) asignada explícitamente a dicho color (`color_id = variant.color_id`) y perteneciente a la pieza en evaluación. Los activos multimedia asociados deben ser válidos según los criterios de la User Story 2.5.
- **FR-017**: La acción de designar una imagen como portada para un color específico ("Hacer Portada") en el backoffice DEBE persistir la tupla `(product_id, media_asset_id, role = 'cover', color_id)` de forma atómica en PostgreSQL, degradando a `gallery` cualquier portada previa del mismo color y pieza, respetando el índice único `ux_product_media_cover_per_color`. Queda estrictamente prohibido almacenar binarios de imágenes en base de datos.
- **FR-018**: El Criterio 8 de la auditoría DEBE marcarse como APROBADO si y solo si el 100% de los colores de las variantes activas cuentan con una portada válida asociada. Si falta la portada para al menos un color activo, el criterio DEBE permanecer PENDIENTE. Esta regla DEBE estar armonizada de manera idéntica en el evaluador cliente y en la función de PostgreSQL `zaven.product_publication_issues`, la cual valida la regla con restricción diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), emitiendo el código de issue `cover_image_missing_per_color` si se incumple.
- **FR-019**: El servicio de consulta de imágenes de una pieza (`GET /admin/v1/products/{code}/media`) y el adaptador en modo demostración (`DemoStorage`) DEBEN retornar de forma consistente el identificador de la pieza, el código del color asociado y el indicador de rol de portada para prevenir falsos negativos por discrepancia de tipos (ej. strings vs números).
- **FR-020**: Todos los esquemas de transferencia y objetos de valor en FastAPI DEBEN utilizar modelos Pydantic v2 congelados (`frozen=True`) para garantizar inmutabilidad en memoria, alineados campo por campo con las interfaces TypeScript correspondientes en el frontend.

---

### Migración y Backfill de Datos Históricos

Para garantizar la integridad referencial sin pérdida de información previa, se define el siguiente procedimiento de migración atómica:

1. **Creación de Tablas de Referencia y Restricciones**:
   - Crear las tablas `zaven.categories` y `zaven.fabric_compositions` con columnas `(id, code, name, is_active, updated_at)` y restricciones de unicidad `uq_*_code` y `uq_*_name`.
   - Modificar `zaven.products` añadiendo las columnas `category_id smallint` y `fabric_composition_id smallint` con llaves foráneas hacia las tablas correspondientes (`ON DELETE RESTRICT`).

2. **Siembra Inicial de Registros Base (Seeds)**:
   - **Categorías (`zaven.categories`)**:
     - `('camisetas', 'Camisetas', 1, true)`
     - `('buzos_hoodies', 'Buzos y Hoodies', 2, true)`
     - `('chaquetas', 'Chaquetas', 3, true)`
   - **Cortes / Siluetas (`zaven.fit_types`)**:
     - `('regular', 'Regular', true)`
     - `('oversize', 'Oversize', true)`
     - `('boxy_fit', 'Boxy Fit', true)`
   - **Técnicas de Impresión (`zaven.print_techniques`)**:
     - `('screen_print', 'Serigrafía', true)`
     - `('dtf', 'DTF', true)`
     - `('embroidery', 'Bordado', true)`
   - **Composiciones Textiles (`zaven.fabric_compositions`)**:
     - `('100_cotton', '100% Algodón Peinado', true)`
     - `('80_20_cotton_poly', '80% Algodón / 20% Poliéster', true)`
     - `('french_terry', 'French Terry 100% Algodón', true)`

3. **Mapeo y Backfill de Datos Existentes**:
   - **Categoría**: Mapear según el código de la prenda (`code`): si contiene `TEE` o `DIST` asignar `camisetas`; si contiene `HD` asignar `buzos_hoodies`; si contiene `JK` asignar `chaquetas`. Si no hay coincidencia, asignar la categoría base `'camisetas'`.
   - **Composición Textil**: Para cada valor textual único presente en la columna histórica `products.fabric_composition`:
     - Normalizar espacios y mayúsculas.
     - Si coincide con un registro sembrado, vincular su `id`.
     - Si no coincide con ninguno, el script de migración inserta dinámicamente un nuevo registro en `zaven.fabric_compositions` generando su código canónico vía slug (ej. `'100-algodon-240g'` -> `'100_algodon_240g'`) y asocia su nuevo `id` en `products.fabric_composition_id`.
4. **Verificación de Migración**:
   - Verificar que `SELECT count(*) FROM zaven.products WHERE category_id IS NULL;` sea estrictamente `0` antes de aplicar la restricción definitiva o mantenerla como clave obligatoria.

---

### Contratos API - Catálogos Dinámicos

Los cuatro catálogos (`categories`, `fit_types`, `print_techniques`, `fabric_compositions`) se administran mediante rutas unificadas y predecibles en FastAPI:

#### 1. Listar Opciones de Catálogo
- **Ruta**: `GET /admin/v1/reference/{catalog}`
- **Parámetros de Ruta**: `catalog` = `categories` | `fit-types` | `print-techniques` | `fabric-compositions`
- **Query Params**: `is_active: bool | None = None` (opcional; si se omite retorna activos e inactivos para gestión)
- **Seguridad**: Autenticación administrativa requerida (`require_admin`).
- **Respuesta 200 OK**:
  ```json
  [
    {
      "id": 1,
      "code": "screen_print",
      "name": "Serigrafía",
      "is_active": true,
      "sort_order": 1,
      "updated_at": "2026-11-01T12:00:00Z"
    }
  ]
  ```

#### 2. Crear Opción en Catálogo
- **Ruta**: `POST /admin/v1/reference/{catalog}`
- **Seguridad**: `require_admin`.
- **Cuerpo de Solicitud (Request Body)**:
  ```json
  {
    "code": "dtg",
    "name": "Impresión Directa a Prenda (DTG)",
    "is_active": true,
    "sort_order": 4
  }
  ```
- **Validaciones**: `code` regex `^[a-z][a-z0-9_]{1,29}$`, `name` min 1 max 100 caracteres.
- **Respuestas**:
  - `201 Created`: Objeto creado completo con su `id` generado.
  - `409 Conflict`: Código `reference_code_exists` o `reference_name_exists` si el código o nombre ya están en uso.
  - `422 Unprocessable Entity`: Formato de código o nombre inválido.

#### 3. Actualizar Opción en Catálogo
- **Ruta**: `PATCH /admin/v1/reference/{catalog}/{id}`
- **Seguridad**: `require_admin`.
- **Cuerpo de Solicitud (Request Body)**:
  ```json
  {
    "name": "Serigrafía Textil Avanzada",
    "is_active": false,
    "sort_order": 2
  }
  ```
- **Regla de Inmutabilidad**: El campo `code` es estrictamente inmutable tras su creación y no puede ser alterado vía PATCH.
- **Respuestas**:
  - `200 OK`: Objeto con las modificaciones persistidas.
  - `404 Not Found`: Código `reference_item_not_found`.
  - `409 Conflict`: Si el nuevo nombre colisiona con otro existente en el catálogo.

---

### Key Entities

- **Product (Pieza)**:
  Entidad central del catálogo comercial. Atributos clave: código alfanumérico único (`code`), slug, título/nombre comercial, precio en COP, resumen conceptual, descripción técnica, colección de pertenencia (`collection_id`), categoría (`category_id`), silueta/corte (`fit_type_id`), técnica de impresión (`print_technique_id`), composición textil (`fabric_composition_id`), gramaje en g/m² (`fabric_weight_gsm`, entero 1..1000), instrucciones de cuidado (`care_instructions`, max 1000 chars), guía de tallas asociada (`size_chart_id`), marca de verificación técnica (`specs_verified_at`) y estado del ciclo de vida (`draft`, `published`, `archived`). La transición a `published` ejecuta la validación diferida al COMMIT. Queda prohibido almacenar binarios de imágenes.
- **Collection (Colección)**:
  Agrupador temático o de lanzamiento. Atributos clave: id, slug, título, descripción, estado. Se relaciona de 1 a N con Piezas.
- **Product Category (Categoría de Pieza)**:
  Catálogo de tipologías de producto. Atributos: id (smallint), código único (`code`, max 30 chars), nombre (`name`, max 100 chars), estado activo (`is_active`, bool), orden de visualización (`sort_order`).
- **Fit Type (Corte / Silueta)**:
  Catálogo de patrones de calce textil. Atributos: id (smallint), código único (`code`, max 30 chars), nombre (`name`, max 100 chars), estado activo (`is_active`, bool).
- **Print Technique (Técnica de Impresión)**:
  Catálogo de métodos gráficos reales aplicados a la prenda. Atributos: id (smallint), código único (`code`, max 30 chars), nombre (`name`, max 100 chars), estado activo (`is_active`, bool).
- **Fabric Composition (Composición Textil)**:
  Catálogo para formulaciones de fibras y tejidos. Atributos: id (smallint), código único (`code`, max 30 chars), nombre/descripción (`name`, max 100 chars), estado activo (`is_active`, bool).
- **Product Variant (Variante de Pieza)**:
  Unidad inventariable por combinación de color y talla. Atributos: id, product_id, color_id, size_id, sku canónico, estado activo (`is_active`).
- **Product Media (Asociación Multimedia de Pieza)**:
  Vínculo entre una pieza y un activo fotográfico digital (`media_asset`). Atributos: id, product_id, media_asset_id, color_id (opcional para genérica, obligatorio para portada por color), rol (`cover`, `gallery`, `fabric_detail`, `print_detail`, `fit_reference`), posición. Se gobierna por el índice único `ux_product_media_cover_per_color`. Almacena metadatos y referencias externas, nunca binarios.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% de las operaciones de guardado de Datos Generales conservan de manera persistente la colección asignada al recargar o consultar de nuevo la ficha técnica.
- **SC-002**: Cuatro de cuatro catálogos técnicos (Categoría, Corte/Fit, Técnica de Impresión y Composición Textil) son administrables dinámicamente desde el backoffice, erradicando opciones estáticas o hardcodeadas en código fuente.
- **SC-003**: 0% de pérdida o invalidación de atributos históricos en piezas preexistentes al desactivar una opción de catálogo.
- **SC-004**: 100% de las nuevas piezas creadas disponen de la plantilla de instrucciones de cuidado en su campo respectivo, y en el 100% de las piezas con texto previamente guardado se respeta el contenido sin sobreescrituras automáticas.
- **SC-005**: El Criterio 8 de la Auditoría de Publicación refleja con 100% de exactitud el estado de las portadas: se aprueba en el 100% de los casos donde todos los colores activos tienen portada asignada, y reporta pendiente en el 100% de los casos donde falte al menos una.
- **SC-006**: Tiempo de respuesta de consulta de catálogos y auditoría de publicación inferior a 250 ms en condiciones normales de operación del backoffice, con tolerancia a fallas de red mediante banners con botón de reintento.

---

## Assumptions

- **A-001**: La base de datos central PostgreSQL 16 aloja todos los catálogos y relaciones, aplicando llaves foráneas y restricciones de integridad relacional diferidas al COMMIT.
- **A-002**: Las opciones de catálogos no deben eliminarse físicamente (`DELETE`) si están referenciadas por piezas, sino conmutarse a estado inactivo (`is_active = false`) para preservar la trazabilidad y la inmutabilidad de registros históricos.
- **A-003**: En el flujo de trabajo editorial de ZAVEN, la plantilla base de lavado y cuidado contiene lineamientos genéricos de alta calidad para moda urbana (lavado con agua fría, no planchar sobre estampas, secado a la sombra, no usar blanqueador clorado).
- **A-004**: Las piezas pueden contar con variantes inactivas (ej. colores descontinuados temporalmente); la regla de auditoría de portadas evalúa los colores de las variantes activas (`is_active = true`), ya que son los que se expondrán en vitrina pública.
- **A-005**: La interfaz administrativa del backoffice mantiene la arquitectura de capas visuales y diseño institucional de ZAVEN (Asfalto `#171717`, Marfil `#F1ECE4`, Naranja Señal `#EF4B23`, Concreto `#777770`, tipografía Montserrat y soporte WCAG 2.1 AA con área táctil mínima de 44×44px, `:focus-visible` e indicadores ARIA).
- **A-006**: Todos los Value Objects y esquemas en FastAPI son inmutables (`frozen=True`) y no almacenan binarios de imagen en base de datos.
