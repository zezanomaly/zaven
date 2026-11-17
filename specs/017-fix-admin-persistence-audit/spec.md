# Feature Specification: Corrección de Persistencia y Auditoría Integral de Módulos Administrativos

**Feature Branch**: `017-fix-admin-persistence-audit`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "Diagnóstico técnico preliminar ZAVEN. Con los registros que compartiste, ya es posible identificar el tipo de fallo y delimitar dónde debe comenzar la investigación. Error confirmado en creación de colecciones: db_error sqlstate=42703 constraint=None, POST /admin/v1/collections 500 Internal Server Error. Alcance de la auditoría pendiente: Colecciones, Piezas, Inventario, Interesados, Auditoría. Resultado que buscaremos: identificar causa raíz, resolver inconsistencias entre persistencia, backend y frontend, asegurar correspondencia de datos y garantizar pruebas automatizadas."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Creación y Edición Confiable de Colecciones de Lanzamiento (Priority: P1)

Como operador del catálogo administrativo de ZAVEN, quiero crear nuevas colecciones (drops) y editar las existentes mediante la interfaz administrativa, especificando su nombre/título, identificador alfanumérico (slug), descripción, estado y fecha de lanzamiento, de tal manera que el sistema guarde la información de inmediato sin generar errores internos del servidor ni inconsistencias en la base de datos.

**Why this priority**: Es el punto de partida del catálogo y el detonante directo del error reportado (`500 Internal Server Error` por referencia a columna no reconocida). Sin poder dar de alta o actualizar colecciones, queda bloqueada la organización de prendas y lanzamientos comerciales de la marca.

**Independent Test**: Puede probarse de forma independiente registrando una colección inédita desde el modal de creación (`/admin/collections`), verificando que se persiste de forma transparente, que la pantalla muestra la notificación de éxito y que la nueva colección aparece de inmediato en la tabla y en los selectores de prendas.

**Acceptance Scenarios**:

1. **Given** un operador con privilegios administrativos en la pantalla de colecciones, **When** completa el formulario con título, slug válido y descripción y envía la solicitud, **Then** el sistema persiste la colección, responde afirmativamente y la despliega en el listado activo sin interrupciones ni códigos de fallo 500.
2. **Given** una colección existente en estado borrador, **When** el operador edita sus atributos (título, descripción o fecha programada), **Then** los cambios se actualizan de forma consistente y persisten sin errores de esquema.
3. **Given** un intento de crear una colección con un slug ya existente en el sistema, **When** se envía el formulario, **Then** el sistema rechaza la operación informando asertivamente la duplicidad (`slug_taken`) sin degradarse a error genérico no controlado.

---

### User Story 2 - Alta y Consulta Íntegra de Prendas en el Catálogo (Priority: P1)

Como gestor de producto, quiero dar de alta nuevas prendas asociadas a colecciones existentes, configurar sus variantes por talla/color y revisar su ficha técnica, asegurando que todos los atributos técnicos y comerciales se almacenen y lean sin discrepancias de columnas entre la interfaz, la capa de servicios y el motor de datos.

**Why this priority**: Las prendas constituyen la unidad comercial básica de ZAVEN. Si la persistencia de productos o variantes presenta referencias desalineadas, los operadores no pueden preparar ni auditar los artículos para su publicación.

**Independent Test**: Puede probarse de forma independiente creando una nueva prenda con código de referencia, asociándola a una colección existente, vinculando al menos una variante activa y verificando que la ficha técnica carga todos los datos sin errores de consulta ni fallas de persistencia.

**Acceptance Scenarios**:

1. **Given** una colección previamente registrada, **When** el operador crea una nueva prenda especificando su código, título comercial, colección y precio, **Then** el sistema almacena la prenda y permite visualizar su ficha técnica completa de inmediato.
2. **Given** una prenda registrada en borrador, **When** se configuran sus variantes de color y talla, **Then** los registros se vinculan exitosamente y se visualizan en la tabla de inventario del producto.
3. **Given** la consulta del listado de prendas en el panel administrativo, **When** se aplican filtros por estado o colección, **Then** los registros se recuperan ágilmente sin discrepancias en los campos mostrados.
4. **Given** una prenda creada, **When** el operador configura variantes de producto y asocia imágenes a la galería, **Then** el sistema persiste las variantes (`product_variants`) y las relaciones multimedia (`product_media`) de forma atómica bajo una misma transacción administrativa, garantizando integridad referencial y rollback completo ante cualquier fallo.

---

### User Story 3 - Registro Fiable de Movimientos y Niveles de Inventario (Priority: P2)

Como encargado de almacén y logística, quiero consultar las existencias consolidadas por variante de prenda y registrar entradas o salidas manuales de stock con justificación operativa, garantizando que el historial de movimientos se registre de forma auditable e inalterable y que los saldos se actualicen con total precisión.

**Why this priority**: La consistencia del inventario es vital para la operación física y la promesa de entrega al cliente. Toda discrepancia en el almacenamiento de movimientos o saldos compromete la veracidad del stock.

**Independent Test**: Puede probarse registrando un movimiento de entrada o ajuste para un SKU específico, comprobando que se genera el registro del movimiento con su motivo y que el saldo de unidades disponibles se refleja inmediatamente en el inventario consolidado.

**Acceptance Scenarios**:

1. **Given** una variante activa con saldo inicial conocido, **When** el operador registra un movimiento de entrada con cantidad y motivo válidos, **Then** el sistema almacena el movimiento y actualiza las existencias disponibles correspondientes.
2. **Given** un intento de registrar una salida de inventario que supere las existencias físicas existentes, **When** se procesa la solicitud, **Then** el sistema rechaza la transacción protegiendo la regla de no negatividad de saldos e informando el motivo del rechazo.
3. **Given** el panel de inventario administrativo, **When** se consulta el desglose por colección o el reporte de bajo stock, **Then** los datos se presentan ordenados y cuadrados con el historial transaccional.

---

### User Story 4 - Consulta de Trazabilidad y Registro de Auditoría de Operaciones (Priority: P2)

Como auditor interno o administrador principal, quiero consultar la bitácora completa de operaciones administrativas (creación, edición y eliminación de colecciones, prendas e inventario) y visualizar el detalle de los campos modificados, para contar con total certeza sobre quién realizó cada acción y cuándo ocurrió.

**Why this priority**: El principio constitucional de inmutabilidad y transparencia exige que toda mutación sobre datos sensibles quede asentada sin fisuras ni fallos en la estructura de captura de eventos.

**Independent Test**: Puede probarse realizando una modificación en una colección o prenda y consultando la vista de auditoría administrativa (`/admin/audit`), verificando que el evento figura registrado con su marca temporal, el identificador del operador y el detalle de columnas modificadas.

**Acceptance Scenarios**:

1. **Given** una operación administrativa completada exitosamente sobre cualquier entidad del catálogo, **When** el auditor ingresa al módulo de auditoría, **Then** el evento aparece en el registro histórico con fecha, autor y entidad afectada.
2. **Given** un evento de auditoría en la lista, **When** el auditor selecciona inspeccionar sus diferencias, **Then** la interfaz despliega con claridad los valores previos y posteriores de los campos involucrados.

---

### User Story 5 - Captación y Gestión de Interesados con Privacidad Estricta (Priority: P3)

Como responsable de marketing y atención al cliente, quiero consultar la lista de personas registradas para lanzamientos de colecciones y gestionar solicitudes de supresión de datos conforme a la legislación de privacidad, asegurando que las operaciones sobre interesados respeten estrictamente la integridad del esquema y la protección de datos personales.

**Why this priority**: Cumplir con la legislación de protección de datos (Habeas Data) y permitir el seguimiento de demanda por colección sin exponer identificadores internos ni generar errores de persistencia.

**Independent Test**: Puede probarse consultando la lista de interesados asociados a una colección en el backoffice y ejecutando una solicitud de baja/anonimización, confirmando que la operación se procesa de forma exitosa y segura.

**Acceptance Scenarios**:

1. **Given** una colección con registros de interesados confirmados, **When** el operador consulta el módulo de interesados filtrando por dicha colección, **Then** el sistema lista los contactos con su estado de consentimiento sin fallos de lectura.
2. **Given** una solicitud de revocación de consentimiento de un titular, **When** el operador ejecuta la acción de anonimización en el sistema, **Then** los datos personales se anonimizan de forma irreversible preservando la trazabilidad legal del consentimiento.

---

### Edge Cases

- **Envío de campos no contemplados o sinónimos en formularios administrativos**: Si una solicitud entrante incluye nombres alternativos o desactualizados (por ejemplo `title` en lugar de `name`, o atributos no modelados en la persistencia), el sistema debe normalizar o descartar dichos campos antes de la inserción, evitando enviar columnas inexistentes al motor de base de datos.
- **Colección sin fecha de lanzamiento en transición a publicada**: Si se intenta publicar una colección sin definir una fecha de lanzamiento, el sistema debe rechazar la acción con un mensaje de validación claro antes de comprometer la transacción.
- **Caracteres especiales y espacios en identificadores (slugs y códigos)**: Si un usuario introduce espacios accidentales o mayúsculas en campos que exigen formato canónico (ej. slugs en minúsculas separadas por guiones), el sistema debe normalizar automáticamente el formato o señalar el error con retroalimentación precisa.
- **Desconexión o degradación temporal de la base de datos**: Si el motor de persistencia no está disponible o rechaza temporalmente la conexión, los módulos administrativos deben informar un estado de error de servicio comprensible (503/Degradado) en lugar de exponer excepciones no controladas en pantalla.
- **Colisión de actualización concurrente o registro eliminado simultáneamente**: Si dos operadores intentan modificar concurrentemente el mismo registro o si un recurso es eliminado mientras otro operador intenta actualizarlo, la capa de persistencia debe detectar la ausencia de filas afectadas y responder con HTTP 404 Not Found o HTTP 409 Conflict, presentando un mensaje informativo en la interfaz que invite a recargar los datos, evitando excepciones no controladas o sobreescrituras ciegas.

## Requirements *(mandatory)*

### Functional Requirements

#### Corrección y Estandarización del Módulo de Colecciones
- **FR-001**: El sistema DEBE garantizar la correspondencia unívoca entre los campos aceptados en la creación y actualización de colecciones (`slug`, `name`/`title`, `description`, `status`, `launch_at`, `cover_media_id`, `cover_mobile_media_id`) y las columnas reconocidas por la tabla de persistencia, asegurando que ningún atributo no persistible sea inyectado en las sentencias de inserción o actualización. Al omitir campos opcionales (`description`, `launch_at`, `cover_media_id`, `cover_mobile_media_id`), la persistencia DEBE aplicar explícitamente el valor `NULL` o preservar los valores predeterminados del motor de base de datos (`status = 'draft'`, `created_at = now()`), evitando cadenas vacías o tipos incompatibles.
- **FR-002**: Al recibir solicitudes de alta o edición de colecciones provenientes del cliente administrativo, el sistema DEBE mapear con transparencia los campos semánticos de título (`title`) al atributo canónico de base de datos (`name`), garantizando que la operación se complete exitosamente sin arrojar el error de columna inexistente (SQLSTATE 42703).
- **FR-003**: El sistema DEBE validar de forma estricta las reglas de negocio de colecciones: unicidad de `slug` y `name`, longitud máxima permitida, formato de slug en minúsculas alfanuméricas con guiones, y obligatoriedad de fecha de lanzamiento (`launch_at`) cuando el estado sea `published`.

#### Auditoría y Armonización Transversal de Persistencia Administrativa
- **FR-004**: El sistema DEBE auditar y verificar la total coherencia de persistencia en las operaciones de alta, consulta, edición y baja lógica/archivado para los 5 módulos administrativos clave:
  1. *Colecciones*: creación, edición, listado general y detalle por slug.
  2. *Piezas / Productos*: alta de prenda, edición de atributos comerciales, actualización de especificaciones textiles y lectura de ficha técnica.
  3. *Inventario*: consulta de existencias consolidadas por variante y registro de movimientos de entrada, salida y merma con libro mayor *append-only*.
  4. *Interesados*: consulta de registros por colección, confirmación de opt-in y anonimización de datos personales bajo Habeas Data.
  5. *Auditoría*: consulta de eventos históricos en la bitácora de cambios, filtrado por tabla y acción, e inspección de diferencias entre versiones.
- **FR-005**: La capa de construcción dinámica de sentencias SQL de persistencia DEBE asegurar que únicamente los campos legítimamente presentes en el esquema relacional de la tabla destino formen parte de las cláusulas de inserción o actualización, previniendo excepciones por columnas ausentes ante adiciones futuras de esquemas.
- **FR-006**: Todos los adaptadores de datos y servicios backend DEBEN centralizar su acceso a través de la infraestructura de conectividad aprobada (`Database` / `database_config.py`), respetando los roles de conexión (`zaven_admin` para operaciones administrativas y `zaven_web` para consultas públicas de solo lectura). Queda expresamente prohibido el uso de marcadores posicionales legados (como el caracter `?` propio de SQLite), siendo obligatorio el uso exclusivo de parámetros `%s` (o `%(nombre)s`) y composición segura de identificadores mediante `psycopg.sql.Identifier`.
- **FR-007**: Toda operación de inserción que requiera recuperar el identificador o registro generado DEBE emplear la cláusula estándar `RETURNING *` o `RETURNING id`, erradicando cualquier dependencia de mecanismos no soportados o desfasados.

#### Integración y Resiliencia en la Interfaz Administrativa
- **FR-008**: La interfaz administrativa web DEBE alinear sus modelos de datos y envíos de formularios con los contratos formales de la API, enviando únicamente cargas útiles válidas y gestionando asertivamente las respuestas exitosas y los códigos de error controlados (`400`, `404`, `409`, `422`).
- **FR-009**: Ante cualquier eventualidad de fallo en una operación administrativa, la interfaz DEBE presentar mensajes de error contextuales y amigables al operador (vía toasts o alertas integradas), evitando la exposición de detalles internos o trazas técnicas no estructuradas.

#### Blindaje con Pruebas Automatizadas
- **FR-010**: El sistema DEBE incorporar una suite integral de pruebas automatizadas que ejecute y valide de extremo a extremo las operaciones de persistencia (creación, lectura, modificación) en los módulos de Colecciones, Productos, Inventario, Interesados y Auditoría.
- **FR-011**: Las pruebas automatizadas DEBEN certificar expresamente que ningún endpoint administrativo arroje errores SQLSTATE 42703 (`undefined_column`) al procesar datos válidos de entrada, garantizando la paridad entre esquemas, modelos y migraciones.

#### Matriz de Mapeo de Excepciones y Resiliencia HTTP (CHK015)
- **FR-012**: El backend DEBE implementar una matriz explícita de traducción entre excepciones de base de datos PostgreSQL (códigos SQLSTATE) y respuestas HTTP tipadas (`ApiError`), erradicando la degradación a HTTP 500 en fallos de persistencia predecibles:
  1. *Violación de Unicidad* (`23505` `unique_violation`): Traducir a HTTP `409 Conflict` con código semántico de error (`slug_taken`, `sku_taken`, `name_taken`).
  2. *Violación de Restricción CHECK o NOT NULL* (`23514` `check_violation`, `23502` `not_null_violation`): Traducir a HTTP `422 Unprocessable Entity` identificando el campo o regla incumplida.
  3. *Violación de Clave Foránea* (`23503` `foreign_key_violation`): Traducir a HTTP `400 Bad Request` o `404 Not Found` según la entidad foránea inexistente referenciada.
  4. *Columna o Relación Ausente* (`42703` `undefined_column`, `42P01` `undefined_table`): Bloquear en pruebas automatizadas y mapear en desarrollo a fallos descriptivos con diagnóstico preciso de la columna desfasada.
  5. *Indisponibilidad de Motor o Pool* (`08006`, `08001`, `57P01` o timeout de pool): Responder con HTTP `503 Service Unavailable` y cabecera `Retry-After: 2`.

#### Persistencia Atómica Multi-Tabla en Catálogo (CHK022)
- **FR-013**: La persistencia de prendas con variantes y activos multimedia DEBE ejecutarse bajo transacción atómica única (`async with db.admin(...)`), garantizando la integridad referencial multi-tabla:
  1. Inserción o actualización de la entidad raíz en `zaven.products`.
  2. Inserción o sincronización de variantes en `zaven.product_variants` con resolución obligatoria de `product_id`, `color_id` y `size_id`.
  3. Asociación ordenada de imágenes en `zaven.product_media` vinculando `product_id`, `media_asset_id`, rol de imagen (`cover`, `gallery`, `detail`) y posición.
  4. Ante cualquier fallo en una tabla subordinada, el backend DEBE ejecutar un rollback atómico total, previniendo registros huérfanos o estados inconsistentes.

#### Gobernanza y Sincronización de Contratos OpenAPI (CHK032)
- **FR-014**: Toda modificación o armonización en los esquemas Pydantic de entrada (`In(BaseModel)`) o salida (`Out(BaseModel)`) de los módulos administrativos DEBE mantener sincronizado el contrato OpenAPI formal en `openapi.json`, asegurando un 100% de aprobación en las pruebas automatizadas de contrato (`contract.test.py`), en conformidad con el Quality Gate QG-6 de la Constitución de ZAVEN.

#### Especificación Exhaustiva de Atributos del Catálogo de Prendas (CHK003)
- **FR-015**: El sistema DEBE garantizar la correspondencia unívoca entre los campos aceptados para prendas y las columnas de la tabla `zaven.products`:
  1. *Campos Obligatorios*: `code` (patrón `^[A-Z0-9]{2,8}$`), `slug`, `name`, `collection_id` (resuelto a partir de `collection_slug`) y `price_cop` (entero positivo en COP).
  2. *Especificaciones Técnicas y Opcionales*: `concept_summary`, `description`, `sort_order`, `status` (`draft`, `published`, `archived`), `fit_type_id`, `print_technique_id`, `print_placement`, `fabric_composition`, `fabric_weight_gsm`, `care_instructions`, `size_chart_id` y `specs_verified_at`.
  3. *Campos no persistibles*: Cualquier atributo no modelado en `zaven.products` DEBE ser descartado antes de la invocación de `insert_row` o `update_row`.

#### Control de Conflictos por Concurrencia (CHK029)
- **FR-016**: En operaciones de actualización (`update_row`), si la sentencia SQL no afecta a ninguna fila debido a que el registro fue eliminado o su identificador modificado concurrentemente por otro operador, el sistema DEBE responder con HTTP `404 Not Found` o HTTP `409 Conflict`, informando la colisión y solicitando recargar los datos actualizados.

### Key Entities

- **Colección (`Collection`)**: Agrupación temática o temporal de prendas de la marca (drop); caracterizada por un slug único, nombre comercial, descripción opcional, estado (`draft`, `published`, `archived`), fecha programada de lanzamiento e imágenes de portada asociadas.
- **Prenda / Producto (`Product`)**: Unidad del catálogo con código alfanumérico identificador único, título, colección asignada, precio de venta, corte, técnica de impresión y especificaciones de cuidado y confección.
- **Variante de Producto (`ProductVariant`)**: Combinación específica de prenda, talla y color con código SKU único para control de existencias en almacén.
- **Movimiento de Inventario (`InventoryMovement`)**: Asiento inmutable en el libro mayor de existencias que registra aumentos o disminuciones de unidades por variante, fecha, motivo y referencia de control.
- **Registro de Auditoría (`ChangeLogEvent`)**: Entrada inmutable en la bitácora histórica que documenta cada acción sobre datos (entidad, identificador, autor, marca temporal y detalle de campos alterados).
- **Titular Interesado (`Lead`)**: Persona registrada para ser notificada sobre lanzamientos de colecciones, con control estricto de consentimiento y ciclo de confirmación/anonimización.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% de éxito en la creación y actualización de colecciones desde la interfaz administrativa, con 0 ocurrencias de errores de servidor HTTP 500 o fallos de columna no reconocida (SQLSTATE 42703).
- **SC-002**: Las 5 operaciones críticas de los módulos administrativos (Colecciones, Piezas, Inventario, Interesados y Auditoría) son ejecutadas y verificadas de manera completa con una tasa de disponibilidad del 100% bajo condiciones normales de servicio.
- **SC-003**: Cero inconsistencias o discrepancias entre los modelos de entrada de la API, las consultas de persistencia y las columnas reales del esquema relacional en todas las tablas administrativas, certificado mediante la herramienta de verificación de deriva `scripts/check_drift.sh` y el snapshot `expected_schema.json` con reporte de cero diferencias (Quality Gate QG-4).
- **SC-004**: Los tiempos de respuesta para las operaciones de guardado y consulta administrativa no superan los 500 milisegundos en el 95% de las transacciones.
- **SC-005**: 100% de aprobación en la suite de pruebas automatizadas de persistencia, integración y no regresión que certifican la integridad de las consultas en los 5 módulos auditados.
- **SC-006**: 100% de cumplimiento en la suite de pruebas de contrato OpenAPI (`contract.test.py`) tras la alineación de esquemas y modelos administrativos, certificando que `openapi.json` refleja con exactitud los contratos de la API sin desviaciones (Quality Gate QG-6).

## Assumptions

- El motor de base de datos relacional PostgreSQL 16 y las tablas del esquema `zaven` y `audit` cuentan con las migraciones versionadas correspondientes aplicadas en el entorno de ejecución.
- La pantalla de administración de colecciones en Astro se comunica con la API administrativa FastAPI mediante peticiones autenticadas bajo el esquema de sesión administrativa existente.
- Los atributos `name` y `title` en el contexto de colecciones son conceptualmente idénticos; la aplicación unifica internamente su representación garantizando compatibilidad hacia atrás con el frontend y hacia adelante con la persistencia.
- Las restricciones de integridad de base de datos (claves foráneas, restricciones de longitud, no negatividad de inventario y checks de formato) se mantienen activas y constituyen la máxima autoridad de validación.
