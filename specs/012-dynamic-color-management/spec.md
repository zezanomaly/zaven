# Feature Specification: Gestión Dinámica de Colores para Variantes de Prendas

**Feature Branch**: `012-dynamic-color-management`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "/speckit-specify # Mejora funcional Gestión dinámica de colores para variantes de prendas. He identificado una oportunidad de mejora en el módulo de PIEZAS del Sitio Administrador. Actualmente, al ingresar a la ficha técnica de una prenda y acceder a la sección VARIANTES para añadir una nueva variante, el código del color se encuentra hardcodeado, lo que limita la posibilidad de gestionar nuevos colores directamente desde el sitio administrador. Quiero que realices un proceso de ingeniería inversa, con un nivel Senior Experto de Élite, para analizar la implementación actual y proponer una solución que permita administrar dinámicamente los colores disponibles. 1. Gestión de colores (crear, consultar, actualizar, eliminar; nombre, HEX, código único, activo/inactivo). 2. Selector de colores en Variantes (Color Picker visual, vista previa, nombre y HEX, persistencia de referencia). 3. Persistencia y arquitectura (catálogo independiente, disponibilidad dinámica, sin hardcode ni duplicidad). 4. Validaciones y criterios de calidad (almacenamiento correcto, colores existentes vigentes, colores inactivos excluidos de nuevas variantes, restricción de borrado físico si hay variantes asociadas, preservación de datos históricos). 5. Objetivo: centralizado, dinámico y administrable."

## Clarifications

### Session 2026-10-30

- Q: ¿Debe el selector visual de colores en la Ficha Técnica incluir un acceso directo para registrar un nuevo color mediante un diálogo modal sin abandonar la edición de la prenda? → A: Modal integrado en el Color Picker que permite crear el color en una ventana modal y seleccionarlo de inmediato sin salir de la Ficha Técnica (Opción A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Catálogo y Administración Centralizada de Colores (Priority: P1)

Como administrador del sistema de catálogo, quiero disponer de una interfaz en el Sitio Administrador para consultar, crear, modificar y cambiar el estado (activo/inactivo) de los colores de prendas, para que nuevos tonos cromáticos puedan introducirse y gestionarse de inmediato en el negocio sin necesidad de alterar el código fuente de la aplicación ni realizar despliegues manuales.

**Why this priority**: Es la base requerida para desterrar el código rígido (*hardcodeado*). Sin un catálogo administrable dinámicamente, los operadores quedan bloqueados para ofrecer prendas en nuevas paletas cromáticas o deshabilitar colores descontinuados.

**Independent Test**: Puede probarse de forma independiente accediendo al módulo de gestión de colores en el Administrador, registrando un nuevo color con nombre, código alfanumérico único y muestra HEX (ej. `LAV`, `Lavanda Humo`, `#9683A6`), actualizando su estado a inactivo, y comprobando que la lista de colores refleja fielmente los cambios en tiempo real.

**Acceptance Scenarios**:

1. **Given** un administrador en el panel de gestión de colores, **When** completa el formulario de registro con un código identificador único (ej. `PET`), nombre comercial (ej. `Azul Petróleo`) y valor HEX válido (ej. `#1D3557`), **Then** el color se almacena en el catálogo con estado activo por defecto y aparece inmediatamente en el listado administrativo.
2. **Given** un color registrado en el catálogo, **When** el administrador edita su nombre comercial, su código hexadecimal o conmuta su estado entre activo e inactivo, **Then** la modificación se persiste y se refleja en las interfaces que consumen dicho catálogo.
3. **Given** un operador que intenta registrar un color con un código identificador o nombre que ya existe en el sistema, **When** envía el formulario, **Then** el sistema rechaza la operación informando con claridad la duplicidad sin generar estados corruptos.

---

### User Story 2 - Selector Visual Dinámico (Color Picker) en Creación de Variantes (Priority: P1)

Como operador de fichas técnicas de prendas, al acceder a la pestaña **VARIANTES** de una prenda y pulsar para añadir una nueva variante, quiero interactuar con un **Selector Visual de Colores (Color Picker)** que muestre las muestras cromáticas de todos los colores activos registrados, permitiendo seleccionarlos visualmente con vista previa inmediata de su nombre y código hexadecimal, para derivar el SKU canónico y registrar la variante sin errores tipográficos ni valores fijos en el código.

**Why this priority**: Resuelve directamente el problema funcional denunciado por el usuario. Transforma una selección estática basada en opciones fijadas en plantillas HTML en un componente dinámico, ergonómico y a prueba de errores.

**Independent Test**: Puede probarse abriendo la Ficha Técnica de cualquier prenda (ej. `DRP01-TEE01`), navegando a la pestaña *Variantes & SKU*, verificando que el selector de color despliega dinámicamente las muestras visuales de los colores activos del catálogo, seleccionando un color recién creado en la US1, confirmando la vista previa interactiva y la derivación instantánea del SKU (`ZVN-{PIEZA}-{COLOR}-{TALLA}`), y guardando la variante exitosamente.

**Acceptance Scenarios**:

1. **Given** un operador en la pestaña de variantes de una prenda, **When** visualiza el campo de selección de color, **Then** el sistema presenta un selector visual con las muestras cromáticas (swatches), nombres y códigos de todos los colores con estado activo.
2. **Given** el selector visual de colores desplegado, **When** el operador selecciona una opción cromática, **Then** el componente actualiza de inmediato una vista previa visual con el color de fondo correspondiente al HEX, el nombre comercial y el código corto, recalculando en tiempo real el SKU derivado inmutable.
3. **Given** un color que ha sido marcado como inactivo en el catálogo general, **When** el operador abre el selector para crear una nueva variante, **Then** dicho color inactivo NO aparece disponible para su selección en la creación de nuevas variantes.
4. **Given** un operador en la pestaña de variantes que requiere un color inexistente en el catálogo, **When** pulsa el disparador "+ Nuevo Color" del Color Picker, **Then** se abre un diálogo modal de creación rápida que permite registrar el color (código, nombre, HEX) y, tras guardarse exitosamente en el servicio, queda preseleccionado de forma inmediata en la variante sin abandonar la Ficha Técnica ni recargar la página.

---

### User Story 3 - Integridad Referencial y Protección contra Eliminación Accidental (Priority: P2)

Como responsable de la integridad de datos del catálogo, quiero que el sistema impida la eliminación física de cualquier color que se encuentre asociado a variantes de producto o recursos multimedia existentes, garantizando que el operador pueda inactivarlo en su lugar para preservar la consistencia histórica de inventarios y fichas técnicas.

**Why this priority**: Protege el histórico transaccional, órdenes, inventario y enlaces multimedia. Una eliminación en cascada o accidental de un color en uso destruiría SKUs derivados e invalidaría registros existentes.

**Independent Test**: Puede probarse intentando eliminar un color que ya posee variantes asociadas (ej. `NEG`) y verificando que el sistema deniega el borrado físico mostrando un mensaje explicativo de dependencias activas, mientras que permite eliminar limpiamente un color recién creado que no posea ninguna variante o imagen vinculada.

**Acceptance Scenarios**:

1. **Given** un color que está vinculado a al menos una variante de prenda o fotografía en el catálogo, **When** el administrador solicita su eliminación física, **Then** el sistema deniega la acción, informa que el color cuenta con referencias históricas activas y sugiere cambiar su estado a inactivo.
2. **Given** un color que no cuenta con variantes ni recursos multimedia asociados, **When** el administrador confirma su eliminación física, **Then** el sistema lo suprime de forma definitiva del catálogo general.
3. **Given** una prenda con variantes previamente registradas en un color que posteriormente fue inactivado, **When** se consulta la ficha técnica de la prenda o el módulo de inventario, **Then** las variantes históricas continúan mostrando con total fidelidad su código, nombre cromático y muestra original sin alteración.

---

### User Story 4 - Sincronización Dinámica en Galería Multimedia y Formularios Conexos (Priority: P3)

Como operador de contenido multimedia en la ficha técnica, al acceder a la pestaña **Galería & Portadas** para asociar fotografías a colores específicos de la prenda, quiero que la lista de colores asociados se alimente dinámicamente del catálogo actualizado, para clasificar correctamente portadas y galerías según los nuevos colores creados.

**Why this priority**: Cierra el ciclo de consistencia editorial de la prenda, evitando que la galería quede desfasada respecto a la matriz de variantes.

**Independent Test**: Puede probarse registrando un nuevo color dinámico, abriendo la pestaña de *Galería & Portadas* en la ficha técnica y verificando que el selector de color asociado (`#media-color`) incluye de inmediato el nuevo color en su lista de opciones.

**Acceptance Scenarios**:

1. **Given** un nuevo color activo creado en el Sitio Administrador, **When** el usuario navega a la pestaña de Galería Multimedia de cualquier ficha técnica, **Then** el menú de color asociado contiene el nuevo color disponible para vincular imágenes.
2. **Given** imágenes previamente asociadas a un color existente, **When** se cargan las tarjetas de la galería, **Then** se presenta la etiqueta del color correspondiente sin degradación ni pérdida de contexto.

---

### Edge Cases

- **Formato del código HEX ingresado**: Si el usuario introduce un código hexadecimal en minúsculas (ej. `#f1ece4`) o sin el prefijo `#` (ej. `F1ECE4`), el sistema debe normalizarlo automáticamente a `#RRGGBB` en mayúsculas (`#F1ECE4`) antes de validar y persistir.
- **Formato del código identificador**: El código corto de color debe normalizarse a mayúsculas sin espacios (`trim().toUpperCase()`) y cumplir con la restricción canónica de 2 a 4 caracteres alfanuméricos (ej. `NEG`, `MAR`, `AZ01`).
- **Inactivación de color en uso activo**: Al marcar un color como inactivo, las prendas existentes que ya posean variantes en ese color deben mantener su funcionamiento, inventario y visualización intactos, impidiendo únicamente la adición de *nuevas* variantes con dicho color.
- **Acceso sin conexión / Modo Demostración**: En entornos donde el backend no está disponible o el usuario opera en modo demo aislado en `sessionStorage`, las operaciones de creación, edición, listado y selección de colores deben ejecutarse de forma simétrica sobre el almacenamiento local de sesión sin fallos en tiempo de ejecución.
- **Paleta sin colores activos o catálogo vacío**: Si por alguna contingencia no existieran colores activos disponibles en el catálogo, el selector de variantes debe mostrar un estado controlado invitando a registrar o activar colores en el catálogo, deshabilitando el botón de adición de variante de forma segura.
- **Concurrencia entre eliminación física y asignación simultánea de variante**: Si un operador solicita eliminar físicamente un color mientras otro operador confirma concurrentemente una variante con dicho color, la transacción de base de datos asegura aislamiento (`READ COMMITTED` con `ON DELETE RESTRICT`). La transacción de eliminación esperará la resolución de la variante; una vez confirmada la variante dependiente, la eliminación es rechazada atómicamente retornando HTTP `409 Conflict` (`ApiError` con código `color_has_dependencies`), impidiendo estados huérfanos o violaciones de integridad referencial.
- **Degradación elegante y recuperación ante fallos del servicio de catálogo**: Si la consulta del catálogo de colores (`GET /admin/v1/colors` o `/reference`) experimenta un tiempo de espera agotado (timeout superior a 5.0 segundos) o devuelve un error de servidor (HTTP 5xx) durante la carga de la Ficha Técnica, el sistema debe presentar en la sección de variantes un mensaje de advertencia controlado indicando *"No fue posible cargar el catálogo de colores debido a un problema de comunicación"* junto a un botón interactivo de *"Reintentar carga de colores"*, sin bloquear la visualización ni edición de los datos generales de la prenda.

## Requirements *(mandatory)*

### Functional Requirements

#### Gestión del Catálogo de Colores
- **FR-001**: El Sitio Administrador DEBE proveer un módulo accesible para la gestión centralizada de colores (`/admin/colors`), que permita listar, buscar, filtrar por estado, crear, actualizar y eliminar colores.
- **FR-002**: Cada registro de color DEBE contener de forma obligatoria los siguientes atributos validados:
  - **Identificador de código único (`code`)**: Cadena alfanumérica en mayúsculas de 2 a 4 caracteres (`^[A-Z0-9]{2,4}$`), inmutable tras su creación.
  - **Nombre comercial (`name`)**: Cadena de texto descriptiva no vacía (máximo 60 caracteres), única en el catálogo.
  - **Muestra hexadecimal (`hex_code`)**: Cadena en formato hexadecimal estándar `#RRGGBB` en mayúsculas (`^#[0-9A-F]{6}$`).
  - **Estado de vigencia (`is_active`)**: Booleano indicando si el color está habilitado para ser utilizado en nuevas variantes (por defecto `true`).
- **FR-003**: El sistema DEBE exponer operaciones de servicio para el ciclo de vida completo de colores, sujetas a los siguientes contratos de API y códigos de respuesta HTTP:
  - **Consulta de catálogo (`GET /admin/v1/colors` y extensión en `/reference`)**:
    - Parámetros: Soporte de filtro opcional `?is_active=true|false`.
    - Respuesta HTTP `200 OK`: Arreglo de objetos `AdminColorOut` con estructura `[{"code": "NEG", "name": "Asfalto Negro", "hex_code": "#171717", "is_active": true}]`.
  - **Registro de color (`POST /admin/v1/colors`)**:
    - Entrada (`ColorCreate`): Objeto JSON obligatorio `{"code": str, "name": str, "hex_code": str}`.
    - Respuesta HTTP `201 Created`: Objeto `AdminColorOut` recién creado con `is_active: true`.
    - Errores tipados: HTTP `422 Unprocessable Entity` ante fallos de validación de formato (ej. código HEX en minúsculas o código alfanumérico fuera de rango); HTTP `409 Conflict` bajo formato canónico `ApiError` (`{"error": {"code": "color_already_exists", "message": "Ya existe un color con el mismo código o nombre", "details": ...}, "request_id": str}`) si se vulnera la unicidad de `code` o `name`.
  - **Actualización de color (`PATCH /admin/v1/colors/{code}`)**:
    - Entrada (`ColorPatch`): Objeto JSON parcial `{"name"?: str, "hex_code"?: str, "is_active"?: bool}`.
    - Respuesta HTTP `200 OK`: Objeto `AdminColorOut` con los datos actualizados.
    - Errores tipados: HTTP `404 Not Found` (`ApiError` con `code="not_found"`) si el color no existe; HTTP `422 Unprocessable Entity` ante datos malformados; HTTP `409 Conflict` si el nuevo nombre colisiona con otro color registrado.
  - **Eliminación física controlada (`DELETE /admin/v1/colors/{code}`)**:
    - Respuesta HTTP `204 No Content`: Sin contenido en el cuerpo, emitida cuando el color no posee ninguna dependencia y se elimina de forma permanente.
    - Errores tipados: HTTP `404 Not Found` si el color no existe; HTTP `409 Conflict` bajo formato canónico `ApiError` (`code="color_has_dependencies"`) si el color está referenciado por variantes o fotografías.
- **FR-004**: El sistema DEBE bloquear la eliminación física de cualquier color que tenga variantes de producto (`product_variants`) o activos multimedia (`product_media`) vinculados, respondiendo con un error tipado descriptivo (`409 Conflict` / `ApiError` con código `color_has_dependencies`) que instruya al operador a inactivar el color en su lugar. Esta protección opera a nivel de motor mediante restricción foránea `ON DELETE RESTRICT` garantizando aislamiento transaccional frente a concurrencia.

#### Selector Visual de Colores (Color Picker) en Ficha Técnica
- **FR-005**: En la sección **VARIANTES** de la Ficha Técnica de Prendas (`/admin/products/detail` y `/admin/products/[code]`), el campo de selección de color DEBE implementarse como un componente selector interactivo que reemplace las opciones fijas en código HTML.
- **FR-006**: El selector interactivo de color DEBE consumir dinámicamente el catálogo de colores activos disponibles (`is_active = true`), garantizando que cualquier nuevo color registrado esté disponible de inmediato sin reiniciar servicios. Mientras se resuelven las opciones cromáticas de forma asíncrona, el componente DEBE presentar un estado de carga visual controlado (`loading skeleton`) con la leyenda accesible *"Cargando catálogo cromático..."*.
- **FR-007**: El componente selector DEBE presentar una muestra cromática visible (swatch) con el color de fondo definido por `hex_code`, acompañada del nombre y el código alfanumérico. Para garantizar contraste, accesibilidad y agilidad operativa:
  - Cada swatch DEBE incluir un borde perimetral de contraste de 1px (`border: 1px solid var(--color-border-subtle)`) para asegurar visibilidad tanto en tonos claros sobre fondo claro como en tonos oscuros sobre fondo oscuro.
  - El componente DEBE definir de forma explícita los estados visuales de interacción: estado `:hover` con elevación y realce de borde (`var(--color-action)`), estado seleccionado (`:focus-visible` o `active`) con anillo de enfoque exterior accesible, y estado deshabilitado (`disabled`) con atenuación al 40% de opacidad y cursor `not-allowed`.
  - El componente selector DEBE incorporar un disparador de acceso rápido ("+ Nuevo Color") que abra un diálogo modal (`ModalDialog`) para registrar un nuevo color sin abandonar la Ficha Técnica, seleccionándolo automáticamente en el selector al guardarse con éxito.
- **FR-008**: Al seleccionar un color, el componente DEBE actualizar de manera reactiva:
  - La muestra visual del color seleccionado y su etiqueta textual completa.
  - El campo de vista previa del SKU inmutable, recalculado según la regla canónica: `ZVN-{PIEZA}-{COLOR}-{TALLA}`.
- **FR-009**: El formulario de creación de variantes DEBE asociar el código del color seleccionado a la petición de alta de variante, persistiendo la clave foránea correspondiente en la entidad de variantes.
- **FR-010**: En la pestaña **Galería & Portadas**, el selector de color asociado (`#media-color`) DEBE poblarse dinámicamente con los colores registrados en el catálogo, eliminando cualquier lista estática hardcodeada.

#### Compatibilidad, Auditoría e Integridad
- **FR-011**: Los colores existentes previamente en el sistema (ej. `NEG`, `MAR`) y las variantes históricas creadas con anterioridad DEBEN conservarse intactos y totalmente operativos.
- **FR-012**: Las vistas de consulta y detalle de variantes (tabla de variantes registradas e inventario) DEBEN desplegar el nombre comercial del color, su código y su muestra visual recuperados desde la entidad de color vinculada.
- **FR-013**: Toda creación, actualización y eliminación de colores en el entorno administrativo DEBE quedar registrada en la traza de auditoría (`audit.change_log`) con la identidad del actor administrativo correspondiente.
- **FR-014**: El Modo Demostración en el frontend (`SessionManager.isDemoActive()`) DEBE emular de forma transparente las operaciones de consulta, creación, actualización y eliminación de colores en el almacenamiento de sesión (`demo-storage.ts`), manteniendo la coherencia funcional sin requerir conexión de red activa.

### Key Entities *(include if feature involves data)*

- **Color (`zaven.colors`)**: Entidad de catálogo independiente que define la paleta de colores aplicables a las prendas.
  - Atributos clave: `id` (entero único del motor), `code` (código identificador inmutable de 2 a 4 caracteres, ej. `NEG`), `name` (nombre comercial, ej. `Asfalto Negro`), `hex_code` (código de color visual `#RRGGBB`), `is_active` (indicador booleano de disponibilidad para nuevas variantes), marcas temporales `created_at` y `updated_at`.
- **Variante de Producto (`zaven.product_variants`)**: Entidad que representa la combinación comercializable de una prenda en un color y una talla determinada.
  - Relación con Color: Clave foránea `color_id` referenciando a `zaven.colors(id)` con regla de integridad `ON DELETE RESTRICT`. El SKU se deriva automáticamente integrando el `code` del color.
- **Multimedia de Producto (`zaven.product_media`)**: Entidad que asocia activos fotográficos a prendas y colores específicos.
  - Relación con Color: Clave foránea opcional `color_id` referenciando a `zaven.colors(id)` con regla `ON DELETE RESTRICT` (un activo puede aplicar a todos los colores si es nulo, o ser específico de un color).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un operador puede registrar un nuevo color y utilizarlo para crear una nueva variante en una prenda en menos de 60 segundos, delimitado objetivamente desde el clic de apertura del formulario de creación de color hasta la recepción de la notificación de confirmación (*toast*) de la variante creada en la tabla.
- **SC-002**: El 100% de las opciones de selección de color en los formularios de variantes y multimedia de la Ficha Técnica provienen del catálogo dinámico, reduciendo a 0 el número de etiquetas o valores cromáticos hardcodeados en los archivos de interfaz.
- **SC-003**: Cero fallos de integridad referencial o huérfanos cromáticos: el 100% de los intentos de eliminar un color con variantes o imágenes activas asociadas son bloqueados por el sistema, ofreciendo en su lugar la opción de inactivación.
- **SC-004**: El 100% de las prendas y variantes registradas históricamente continúan cargando y visualizándose sin discrepancias en su SKU, color y fotografías tras la implementación de la gestión dinámica.
- **SC-005**: El componente Color Picker cumple con un área táctil mínima de 44px (`--min-touch-target`) y soporte para navegación accesible por teclado (`:focus-visible`), logrando una tasa de éxito del 100% en pruebas de accesibilidad de interfaz.

## Assumptions

- **Estructura del SKU**: Se mantiene inalterada la regla corporativa de SKU `ZVN-{PIEZA}-{COLOR}-{TALLA}`, donde `{COLOR}` coincide con el código alfanumérico en mayúsculas de 2 a 4 caracteres del color.
- **Tabla preexistente en PostgreSQL**: La tabla `zaven.colors` y sus restricciones de integridad en base de datos (`ck_colors_code_format`, `ck_colors_hex_code_format`, `uq_colors_code`, `uq_colors_name`) ya fueron creadas en la arquitectura inicial y constituyen la fuente de verdad persistente.
- **Navegación administrativa**: La gestión de colores estará integrada dentro de la interfaz del Sitio Administrador a través de una sección accesible desde el menú principal o catálogo, complementada por la posibilidad de consultar y seleccionar colores directamente desde la Ficha Técnica.
- **Representación cromática referencial**: El valor hexadecimal (`hex_code`) sirve exclusivamente como referencia visual e interactiva para el operador en pantalla; la fotografía real de la prenda sigue siendo la fuente de verdad del producto comercial.
