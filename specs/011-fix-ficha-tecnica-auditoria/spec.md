# Feature Specification: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas

**Feature Branch**: `011-fix-ficha-tecnica-auditoria`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "/speckit-specify # Ingeniería Inversa Error en la Ficha Técnica y Auditoría de Prendas. He identificado una inconsistencia funcional después de registrar una nueva prenda y acceder a su Ficha Técnica. Quiero que realices un proceso de ingeniería inversa profundo, robusto y exhaustivo... Estado de la pantalla: Cargando pieza... PRU, Prenda no encontrada, La prenda con código PRU no fue encontrada en el catálogo. Al hacer clic en el botón AUDITAR PUBLICACIÓN: localhost:4321 dice: Error al consultar los datos de la prenda..."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consulta Inmediata y Exitosa de Ficha Técnica tras Registro (Priority: P1)

Como operador del catálogo administrativo, tras registrar una nueva prenda en el sistema (por ejemplo, con código `PRU`), quiero ser redirigido de forma automática a su Ficha Técnica y ver de inmediato toda la información persistida (código, título, precio, colección, pestañas de variantes, multimedia y guía de medidas), sin que la pantalla informe falsamente que la prenda no fue encontrada ni bloquee el acceso a sus datos.

**Why this priority**: Es el flujo central de alta y gestión de prendas en la plataforma. Si el sistema declara inexistente una prenda recién creada, anula la confianza operativa y bloquea la edición de especificaciones técnicas, variantes e imágenes.

**Independent Test**: Puede probarse de forma independiente registrando una prenda con un código inédito (ej. `PRU`, `TST01`), confirmando la redirección automática a la ficha técnica (`/admin/products/detail?code=...`) y verificando que la interfaz presenta el nombre, código y pestañas activas de la prenda sin mostrar el banner de "Prenda no encontrada".

**Acceptance Scenarios**:

1. **Given** un operador en el catálogo de prendas que registra exitosamente una prenda con código `PRU`, **When** el sistema completa el guardado y redirige a la ficha técnica, **Then** la pantalla carga y muestra el título, código `PRU`, precio y colección correspondientes, permitiendo navegar entre las pestañas de configuración.
2. **Given** una prenda recién creada persistida en la base de datos, **When** el usuario recarga la página (`F5` o refresco manual del navegador en `/admin/products/detail?code=PRU`), **Then** la ficha técnica recupera y presenta la información completa sin degradarse a un estado de error 404.
3. **Given** una petición de ficha técnica donde los servicios auxiliares (como el listado general de guías de tallas o catálogos de referencia) experimentan retrasos o incidencias menores, **When** la prenda principal existe, **Then** la interfaz despliega los datos de la prenda con degradación elegante sin bloquear la visualización general bajo una falsa alarma de "Prenda no encontrada".

---

### User Story 2 - Flujo Íntegro y Conducente a la Auditoría de Publicación (Priority: P1)

Como operador responsable de la calidad del catálogo, desde la Ficha Técnica de cualquier prenda (incluyendo prendas recién registradas en estado borrador), quiero hacer clic en el botón "Auditar Publicación", para ser conducido a la pantalla de auditoría (`/admin/products/publish?code=...`) y visualizar el checklist de los 9 requisitos de publicación sin alertas intrusivas de error ni fallos de comunicación.

**Why this priority**: La auditoría es la compuerta obligatoria que certifica que una prenda cumple los estándares antes de exponerse comercialmente en vitrina pública. Si la acción falla o genera alertas de error, ninguna prenda nueva puede ser publicada.

**Independent Test**: Puede probarse de forma independiente abriendo la ficha técnica de una prenda en borrador, haciendo clic en el botón "Auditar Publicación" y comprobando que se accede a la pantalla de auditoría con el código de la prenda en la URL, se evalúan reactivamente los 9 requisitos del checklist y se prescinde de cuadros de diálogo modales de alerta bloqueantes (`alert()`).

**Acceptance Scenarios**:

1. **Given** un usuario visualizando la ficha técnica de una prenda con código `PRU`, **When** hace clic en el botón "Auditar Publicación", **Then** el enlace transporta explícitamente el parámetro identificador hacia la pantalla de auditoría (`/admin/products/publish?code=PRU`).
2. **Given** la pantalla de Auditoría de Publicación cargando para una prenda válida, **When** se inicializan los datos, **Then** el sistema presenta el resumen de la prenda (título, código, colección, precio) y evalúa los 9 requisitos de publicación sin arrojar alertas nativas de fallo (`alert()`).
3. **Given** un enlace de retorno desde la pantalla de auditoría hacia la ficha técnica ("← Volver a la Ficha Técnica"), **When** el operador lo acciona, **Then** regresa a la ficha técnica conservando exactamente el contexto del código de la prenda auditada.

---

### User Story 3 - Diagnóstico Preciso y Manejo Asertivo de Errores de Consulta (Priority: P2)

Como administrador de la plataforma, cuando ocurra un fallo real de red, indisponibilidad del servidor o consulta de una referencia verdaderamente inexistente, quiero que la interfaz diferencie de forma nítida entre "Prenda inexistente en el catálogo" (recurso 404) y "Problema de comunicación con el servicio" (error técnico / 5xx / conexión), proveyendo mensajes explicativos y acciones de reintento.

**Why this priority**: Enmascarar fallos de comunicación o errores internos como "Prenda no encontrada" induce a error a los operadores y complica el diagnóstico técnico. La transparencia en el reporte de incidencias reduce los tiempos de soporte.

**Independent Test**: Puede probarse simulando dos escenarios: (1) consultar un código de prenda que verdaderamente no existe en el sistema y verificar que se muestra "Prenda no encontrada" con botón de retorno al catálogo; y (2) simular una caída de red o error de servidor y verificar que el sistema muestra un estado de "Error de comunicación con el servidor" con botón de "Reintentar" en lugar de un mensaje de recurso ausente.

**Acceptance Scenarios**:

1. **Given** un usuario que introduce en la URL el código de una prenda que no existe en el catálogo, **When** la consulta confirma la inexistencia del recurso (HTTP 404), **Then** la pantalla muestra un mensaje informativo claro indicando que la prenda no existe y proporciona un botón para retornar al catálogo.
2. **Given** una contingencia donde el servidor backend o la base de datos reporta un error interno o de red, **When** se consulta una prenda, **Then** la pantalla muestra un banner de error de conexión con opción explícita de "Reintentar consulta", sin afirmar que la prenda no existe.

---

### Edge Cases

- **Consulta con código en minúsculas o espacios accidentales**: Si el usuario o la URL contiene `pru` o ` PRU `, el sistema debe normalizar a mayúsculas y retirar espacios (`.trim().toUpperCase()`) antes de validar y consultar.
- **Acceso a auditoría sin parámetro de código en URL**: Si se accede directamente a `/admin/products/publish` sin parámetro `?code=...`, el sistema debe mostrar un estado controlado solicitando seleccionar una prenda del catálogo en lugar de emitir un `alert()` nativo y bloquear el flujo.
- **Disponibilidad parcial de catálogos de apoyo (guías de tallas)**: Si el servicio de consulta de guías de tallas falla temporalmente o está vacío (`[]`), la ficha técnica debe permitir visualizar y editar los datos generales y variantes de la prenda, notificando únicamente la indisponibilidad de guías en la pestaña correspondiente.
- **Prendas sin variantes ni multimedia registradas**: La ficha técnica y la auditoría deben gestionar prendas recién creadas (sin variantes ni imágenes aún asociadas) mostrando estados iniciales limpios y claros (0 variantes, sin portada) sin provocar excepciones no controladas.

## Requirements *(mandatory)*

### Functional Requirements

#### Persistencia y Redirección de Nuevas Prendas
- **FR-001**: Al registrar una nueva prenda en el catálogo, el sistema DEBE persistir de manera íntegra todos los atributos obligatorios: código identificador alfanumérico en mayúsculas validado mediante el patrón `^[A-Z0-9_-]{2,30}$`, título comercial, colección asociada, precio en COP y descripción opcional.
- **FR-002**: Tras la creación exitosa de una prenda, el sistema DEBE redirigir automáticamente al operador a la Ficha Técnica universal (`/admin/products/detail?code=<CODIGO>`), utilizando el código identificador normalizado.
- **FR-003**: El botón de acción "Auditar Publicación" en la cabecera de la Ficha Técnica DEBE vincular de forma persistente la ruta con el código de la prenda en consulta (`/admin/products/publish?code=<CODIGO>`) desde la inicialización de la pantalla.

#### Recuperación y Visualización de la Ficha Técnica
- **FR-004**: La Ficha Técnica DEBE recuperar y presentar de forma reactiva los datos de la prenda consultada mediante su código identificador único, así como sus dependencias auxiliares de catálogo (listado de colecciones activas y guías de tallas disponibles) requeridas para la parametrización de la prenda.
- **FR-004a**: La Ficha Técnica y sus componentes subordinados DEBEN utilizar el código identificador de la prenda (`code`) como clave canónica de ruta para consultar y asociar variantes (`/admin/v1/products/{code}/variants`) y recursos multimedia (`/admin/v1/products/{code}/media`), previniendo fallos por identificadores numéricos internos no expuestos.
- **FR-005**: El sistema DEBE exponer y consumir un servicio centralizado para la consulta y listado de guías de tallas disponibles (`GET /admin/v1/size-charts`), garantizando que la carga de catálogos auxiliares no sea rechazada por ausencia de método o endpoint. La respuesta de este endpoint DEBE estructurarse como un arreglo JSON de objetos con la siguiente forma:
  - `id` (entero obligatorio): identificador único de la guía.
  - `name` (cadena de texto obligatoria): nombre descriptivo de la guía.
  - `tolerance_cm` (número decimal opcional/nullable): tolerancia admisible en costura.
  - `notes` (cadena de texto opcional/nullable): anotaciones o especificaciones de patronaje.
  - `measurements` (arreglo obligatorio): lista de medidas por talla, donde cada elemento incluye `size_code` (cadena de texto obligatoria), `width_cm` (número decimal obligatorio) y `length_cm` (número decimal obligatorio).
- **FR-006**: La carga de datos en la Ficha Técnica DEBE implementar desacoplamiento y resiliencia: la indisponibilidad de recursos complementarios (como guías de tallas o referencias) NO DEBE impedir la presentación de los datos principales de la prenda cuando esta existe.
- **FR-007**: El sistema DEBE diferenciar los estados de error de consulta: ante un recurso inexistente confirmado (HTTP 404), DEBE mostrar el estado de "Prenda no encontrada"; ante fallos de conexión, indisponibilidad del servicio o errores HTTP 5xx/405, DEBE mostrar un mensaje de "Error de comunicación con el servicio" acompañado de un botón de "Reintentar".

#### Módulo de Auditoría de Publicación
- **FR-008**: La pantalla de Auditoría de Publicación DEBE resolver el código de prenda provisto en los parámetros de la URL y consultar la información de la prenda sin arrojar alertas emergentes bloqueantes del navegador (`alert()`).
- **FR-009**: La Auditoría de Publicación DEBE evaluar reactivamente los 9 requisitos obligatorios de publicación contra los datos reales de la prenda y sus variantes/multimedia asociadas, aplicando los siguientes criterios objetivos de evaluación:
  1. *Precio Comercial Definido*: **PASA** si `price_cop` está definido y es un número entero mayor a 0 COP (`price_cop > 0`); **FALLA** si es nulo, cero o negativo.
  2. *Corte / Fit Asignado*: **PASA** si `fit_type_id` o `fit_type_code` se encuentra seleccionado y asignado; **FALLA** si es nulo.
  3. *Técnica de Impresión Gráfica*: **PASA** si `print_technique_id` o `print_technique_code` se encuentra seleccionada y asignada; **FALLA** si es nula.
  4. *Composición Textil y Gramaje*: **PASA** si `fabric_composition` contiene una cadena de texto no vacía tras retirar espacios; **FALLA** si es nulo o vacío.
  5. *Instrucciones de Lavado y Cuidado*: **PASA** si `care_instructions` contiene una cadena de texto no vacía tras retirar espacios; **FALLA** si es nulo o vacío.
  6. *Verificación Técnica Humana*: **PASA** si `specs_verified_at` contiene una marca temporal de verificación registrada; **FALLA** si es nula.
  7. *Al menos una Variante Activa con SKU*: **PASA** si la prenda tiene registrada al menos una variante con `is_active = true`; **FALLA** si no posee variantes o ninguna está activa.
  8. *Imagen de Portada por Cada Color*: **PASA** si la prenda posee al menos un activo multimedia con rol de portada (`role = 'cover'`); **FALLA** si no registra imágenes de portada.
  9. *Guía de Tallas con Medidas Completas*: **PASA** si `size_chart_id` está asignado y la guía contiene medidas (`width_cm` y `length_cm`) para la totalidad de tallas presentes en las variantes activas; **FALLA** si no tiene guía asignada o faltan medidas para alguna talla activa.
- **FR-010**: En caso de acceder a la pantalla de auditoría sin un código de prenda válido, el sistema DEBE presentar un estado de orientación en la interfaz con enlace directo para volver al catálogo.
- **FR-011**: Los mensajes de retroalimentación y notificación en la Auditoría de Publicación DEBEN presentarse integrados en la interfaz visual mediante banners o contenedores con roles y regiones accesibles (ej. ARIA `role="alert"` o `aria-live="polite"`), garantizando contraste cromático y legibilidad conforme a estándares WCAG 2.1 AA.

#### Gobernanza y Seguridad de Contratos
- **FR-012**: La incorporación y ajuste de endpoints en la API (`GET /admin/v1/size-charts`) DEBE mantener sincronizado el contrato OpenAPI formal en `openapi.json`, garantizando una tasa de aprobación del 100% en las pruebas automatizadas de verificación de contrato (`contract.test.py`).
- **FR-013**: Todos los endpoints administrativos consumidos por la Ficha Técnica y la Auditoría de Publicación (`/products`, `/products/{code}`, `/size-charts`, `/collections`) DEBEN exigir autenticación de operador administrativo (`require_admin`), respondiendo con HTTP 401 ante sesiones no autorizadas o caducadas.

### Key Entities

- **Prenda / Pieza (`Product`)**: Unidad del catálogo caracterizada por su código alfanumérico identificador único (ej. `PRU`), título, slug, colección de pertenencia, precio de venta, categoría, especificaciones técnicas y estado de publicación (`draft`, `published`, `archived`).
- **Guía de Tallas (`SizeChart`)**: Estructura de medidas estándar por talla asociada a una o más prendas; posee identificador numérico, nombre descriptivo, tolerancia y medidas de ancho y largo.
- **Checklist de Auditoría de Publicación**: Conjunto de 9 condiciones comerciales, técnicas y operativas requeridas para autorizar el paso de una prenda de estado borrador a publicado, detalladas taxativamente en FR-009.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las prendas registradas exitosamente mediante el formulario de nueva prenda redirigen y cargan de inmediato su Ficha Técnica sin mensajes de "Prenda no encontrada".
- **SC-002**: El tiempo transcurrido entre la confirmación del registro de una prenda y la visualización completa de su ficha técnica es inferior a 2 segundos en condiciones normales de red.
- **SC-003**: Cero cuadros de diálogo bloqueantes nativos (`window.alert`) emitidos en los flujos de ficha técnica y auditoría de publicación; todos los mensajes informativos o de error se canalizan a través de banners o toasts accesibles integrados en el diseño.
- **SC-004**: El botón "Auditar Publicación" transfiere exitosamente el 100% de las consultas de prendas en borrador a la pantalla de auditoría sin generar errores de consulta de datos, garantizando un 100% de coincidencia exacta entre la evaluación del checklist de 9 requisitos en la interfaz y las condiciones de publicación calculadas por el modelo de integridad de la base de datos.
- **SC-005**: La totalidad de pruebas automatizadas unitarias, de contrato y de integración asociadas al catálogo, ficha técnica y auditoría se ejecutan y aprueban con tasa de éxito del 100%.

## Assumptions

- El identificador alfanumérico ingresado por el operador (como `PRU`) cumple con las reglas de nomenclatura de códigos de catálogo y es persistido como clave única de consulta en el motor de base de datos.
- La pantalla de Ficha Técnica universal opera en arquitectura estática (`Astro static`) y resuelve la entidad de forma reactiva en el cliente mediante el parámetro `?code=...` recibido en la URL.
- El servidor backend FastAPI cuenta con el esquema y tablas de `zaven.size_charts` y `zaven.size_chart_measurements` en PostgreSQL para responder al listado de guías de medidas.
- El catálogo de colecciones y prendas se encuentra gobernado por las reglas de integridad de la base de datos PostgreSQL según los principios de la Constitución de ZAVEN.
