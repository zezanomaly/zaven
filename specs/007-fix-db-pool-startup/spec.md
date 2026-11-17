# Feature Specification: Recuperación de conexión a PostgreSQL en el arranque de la API y modo degradado

**Feature Branch**: `007-fix-db-pool-startup`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Al iniciar sesión en el panel administrador, la pantalla de inventario muestra 'Error al sincronizar datos de inventario.' La terminal reporta 'couldn't stop task pool-1-worker-0 within 5.0 seconds' y 'Base de datos no disponible (PoolTimeout). La API arrancará en modo degradado (solo endpoints sin dependencia de PostgreSQL como /healthz funcionarán).'"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sincronización y visualización continua de existencias de inventario (Priority: P1)

Como operador de backoffice de ZAVEN, quiero que al acceder al panel administrativo y navegar a la sección de Inventario, las existencias actuales y el libro mayor de movimientos contables se carguen de manera inmediata y confiable, incluso tras arranques en frío o demoras transitorias del motor de base de datos, para poder auditar el stock sin interrupciones ni falsos errores de sincronización.

**Why this priority**: Es la funcionalidad central del backoffice; el bloqueo del inventario impide la verificación física de stock, asentamiento de movimientos y la operación comercial de la tienda.

**Independent Test**: Puede probarse levantando la infraestructura con la base de datos PostgreSQL disponible, iniciando sesión administrativa y verificando que tanto las existencias (`/admin/v1/inventory`) como los movimientos se reciban con respuesta HTTP 200 y se rendericen en pantalla sin banners de error.

**Acceptance Scenarios**:

1. **Given** un motor de base de datos PostgreSQL operativo con sus migraciones aplicadas y credenciales válidas, **When** la API arranca y el operador autenticado accede a la vista de Inventario, **Then** las conexiones del pool se inicializan exitosamente, las peticiones de existencias y movimientos responden con código 200 en menos de 2 segundos y la interfaz despliega los datos sin presentar el banner "Error al sincronizar datos de inventario."
2. **Given** una instancia de base de datos que experimenta una demora de inicialización transitoria (arranque en frío de contenedor), **When** la API intenta conectarse durante el arranque, **Then** el sistema realiza reintentos automáticos con espera progresiva antes de declarar fallo, logrando abrir los pools sin degradar el servicio.

---

### User Story 2 - Detección y contención estricta en entornos productivos (Priority: P2)

Como ingeniero de confiabilidad de plataforma y administrador de sistemas, quiero que en entornos de producción la API falle de forma temprana, ruidosa y explícita si la base de datos no está disponible al iniciar, para que los orquestadores no enruten tráfico a una instancia inservible y se disparen las alertas operativas correspondientes.

**Why this priority**: Evita que instancias rotas o sin conectividad a datos pasen desapercibidas en producción y respondan errores intermitentes a clientes y operadores bajo un falso estado de "salud".

**Independent Test**: Puede probarse configurando el entorno en modo producción (`ZAVEN_ENV=prod`) con parámetros de base de datos inaccesibles o servicio apagado; al intentar iniciar la API, el proceso debe terminar con código de salida distinto de cero y un mensaje de error estructurado en consola.

**Acceptance Scenarios**:

1. **Given** el servicio configurado con entorno `prod` o `production`, **When** la inicialización de los pools de datos falla definitivamente tras agotar los reintentos, **Then** la API no continúa su ejecución, relanza la excepción fatal y el proceso finaliza con código de terminación distinto de 0.
2. **Given** un orquestador o balanceador de carga sondeando el punto de preparación del servicio, **When** la API se encuentra en modo degradado o sin acceso a datos, **Then** la verificación de preparación (`/readyz`) responde con estado HTTP 503 (Servicio no disponible), impidiendo la asignación de tráfico productivo.

---

### User Story 3 - Cierre limpio y sin advertencias de tareas bloqueadas (Priority: P3)

Como desarrollador u operador de ZAVEN, quiero que al detener o reiniciar la aplicación (manualmente o por orquestación de contenedores), el ciclo de apagado libere los recursos de forma ordenada y sin advertencias de tareas huérfanas en terminal, incluso si la base de datos nunca llegó a conectarse.

**Why this priority**: Elimina el ruido en registros de auditoría y diagnósticos, previniendo advertencias como `couldn't stop task pool-1-worker-0 within 5.0 seconds` que ocultan problemas reales y ralentizan los despliegues.

**Independent Test**: Puede probarse forzando el arranque en desarrollo con base de datos inaccesible y enviando una señal de apagado (`SIGINT` / `Ctrl+C`); se constata que el proceso se detiene de forma inmediata (< 3 segundos) y sin registrar advertencias de tareas de pool bloqueadas.

**Acceptance Scenarios**:

1. **Given** una aplicación donde los pools de conexión fallaron en su apertura o quedaron parcialmente inicializados, **When** se ejecuta la rutina de cierre (`Database.close()`), **Then** la rutina cierra exclusivamente los pools activos o cancela los intentos pendientes con un tiempo límite acotado, sin emitir advertencias de trabajadores atascados.
2. **Given** una aplicación en ejecución normal con pools conectados, **When** se solicita la detención del servicio, **Then** todas las conexiones abiertas se cierran ordenadamente y el proceso culmina con código 0.

---

### User Story 4 - Resiliencia y retroalimentación transparente en la interfaz administrativa (Priority: P4)

Como operador de backoffice, quiero que cuando el servicio experimente problemas de conectividad con la base de datos o esté en modo degradado en desarrollo, la pantalla muestre una explicación clara y diferenciada entre falla de servidor/base de datos y desconexión de red, ofreciendo una opción funcional de reintento una vez restablecido el servicio.

**Why this priority**: Mejora la experiencia operativa y disminuye la incertidumbre durante tareas de mantenimiento o incidencias de infraestructura.

**Independent Test**: Puede probarse simulando respuestas HTTP 503 desde la API en la pantalla de inventario; se valida que el mensaje indique indisponibilidad del servicio de datos y que al pulsar "Reintentar" tras levantar la base de datos, el contenido se recupere automáticamente sin necesidad de recargar toda la página.

**Acceptance Scenarios**:

1. **Given** una API que responde HTTP 503 debido a saturación o modo degradado, **When** el operador visualiza el módulo de inventario, **Then** la interfaz despliega un mensaje específico sobre indisponibilidad del servicio con el botón "Reintentar" habilitado.
2. **Given** que el servicio de base de datos es restablecido satisfactoriamente, **When** el operador presiona el botón "Reintentar", **Then** el botón pasa de inmediato al estado deshabilitado (`disabled=true`) con retroalimentación visual de carga ("Sincronizando...") para impedir envíos concurrentes duplicados mientras la petición esté en curso, la interfaz vuelve a consultar los datos y, al recibir una respuesta exitosa, oculta el banner de error y despliega las tablas actualizadas.
3. **Given** un operador con un criterio de búsqueda activo en el campo de SKU, **When** se ejecuta un reintento de sincronización (sea fallido o exitoso), **Then** el valor del campo de texto de búsqueda se preserva intacto y, tras renderizarse las existencias, la tabla mantiene filtrados los registros correspondientes.

---

### Edge Cases

- **Credenciales inválidas o roles inexistentes**: Si PostgreSQL está en ejecución pero los usuarios/roles correspondientes (`zaven_web` / `zaven_admin`) no existen o tienen contraseñas erróneas, el sistema debe registrar un error explícito de autenticación/autorización y no un tiempo de espera ambiguo (`PoolTimeout`).
- **Valores de configuración inconsistentes**: Si el tamaño mínimo del pool (`pool_min_size`) es mayor que el tamaño máximo permitido (`pool_max_web` o `pool_max_admin`), o los tiempos de espera son nulos/negativos, el validador de configuración debe rechazar el arranque de inmediato.
- **Interrupción abrupta durante el intento de apertura**: Si el operador o el orquestador emite una señal de detención (`SIGINT` o `SIGTERM`) mientras un reintento de conexión está en curso, la aplicación DEBE capturar la señal, cancelar de inmediato las tareas asíncronas de espera y abortar la rutina de apertura sin quedar suspendida ni bloquear el proceso.
- **Inicialización asimétrica de pools**: Si uno de los pools completa su apertura exitosamente (ej. `web_pool`) pero el pool complementario (`admin_pool`) falla tras agotar sus reintentos, el sistema DEBE abortar la apertura, cerrar de inmediato el pool hermano que haya quedado abierto para no dejar recursos colgados, y proceder al fallo fatal en producción o al modo degradado en desarrollo.
- **Caída de base de datos durante la ejecución**: Si la base de datos se desconecta luego de que la API arrancó exitosamente, las llamadas subsecuentes deben responder HTTP 503 ordenado (`busy`), `/readyz` debe retornar 503 de inmediato, y al recuperar la conectividad el pool debe reconectar automáticamente.
- **Reconexión y recuperación del servicio en modo degradado o caída en caliente**: Si la base de datos se desconecta durante la ejecución o si la API inició en modo degradado por indisponibilidad inicial de PostgreSQL, el sistema DEBE evaluar y restablecer automáticamente las conexiones del pool ante peticiones entrantes o sondeos de `/readyz` tan pronto como el motor vuelva a estar operativo, retornando a HTTP 200 sin exigir reinicio manual del proceso de la API.
- **Preservación de filtros en interfaz durante reintentos**: El texto introducido por el operador en el campo de búsqueda de SKU y los estados de filtrado activo DEBEN preservarse sin borrarse ni resetearse durante y después de la ejecución de reintentos de sincronización.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El gestor de base de datos (`Database.open()`) DEBE intentar conectar ambos pools aplicando el tiempo límite de apertura `pool_open_timeout_s` (por defecto 10.0 segundos) y, ante fallos de conexión o inicialización transitoria, DEBE ejecutar el número de reintentos configurado en `pool_open_retries` (por defecto exactamente 2 reintentos obligatorios adicionales, máximo 3 intentos en total) con retroceso exponencial de intervalo inicial de 1.0 segundo y factor multiplicador de 2.0x (esperas de 1.0s y 2.0s) antes de declarar la conexión como fallida.
- **FR-002**: Si la apertura de los pools falla de manera definitiva en entornos de producción (`env` igual a `prod` o `production`), el sistema DEBE impedir el arranque del servicio relanzando la excepción fatal y saliendo con un código no exitoso.
- **FR-003**: En entornos no productivos (`dev`, `test`), si la conexión no se puede establecer tras los reintentos, el sistema DEBE registrar un mensaje de advertencia estructurado con los detalles del destino (host, puerto y causa exacta), censurando y redactando obligatoriamente cualquier contraseña o credencial sensible contenida en las cadenas de conexión o diagnósticos, y permitir el arranque en modo degradado únicamente para rutas sin dependencia de persistencia.
- **FR-004**: El método de terminación (`Database.close()`) DEBE ser completamente seguro e idempotente frente a pools que nunca se abrieron, que fallaron durante la apertura o que abrieron de forma asimétrica, aplicando un tiempo límite de espera estricto y cuantificado de máximo 2.0 segundos por pool para evitar que los trabajadores en segundo plano colguen el proceso y generen advertencias de tareas no detenidas.
- **FR-005**: La comprobación de preparación operativa (`GET /readyz`) y todo endpoint que requiera acceso a datos cuando los pools estén cerrados, no disponibles o en modo degradado DEBEN responder con código HTTP 503, incluyendo obligatoriamente la cabecera `Retry-After: 2` y un cuerpo de error JSON tipado conforme al estándar de la API: `{"error": {"code": "busy", "message": "El servicio está ocupado; reintente."}, "request_id": "<id>"}`.
- **FR-006**: La configuración de los parámetros del pool de conexiones DEBE ser validada estrictamente al inicio, fallando anticipadamente ante inconsistencias lógicas. DEBE diferenciar y cuantificar explícitamente en segundos y conteos los parámetros de conexión y resiliencia: `pool_open_timeout_s` (tiempo límite para la apertura inicial de conexión, por defecto 10.0s, rango válido 1.0s a 60.0s), `pool_open_retries` (número de reintentos adicionales de apertura, por defecto 2, rango válido 0 a 5) y `pool_acquire_timeout_s` (tiempo límite para la adquisición de una conexión en vuelo por transacción, por defecto 5.0s, rango válido 0.5s a 30.0s), exigiendo además que `pool_min_size` sea menor o igual a `pool_max_web` y `pool_max_admin`.
- **FR-007**: El cliente de interfaz de inventario DEBE diferenciar explícitamente en el banner de error una indisponibilidad del servidor (código HTTP 503 / servicio degradado) desplegando el mensaje "Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes." frente a un fallo general de red o cliente sin respuesta HTTP, desplegando "Error de red: no fue posible comunicarse con el servidor.", habilitando en ambos casos el botón de acción de reintento y bloqueándolo interactivamente (`disabled=true`) con estado visual de carga durante la ejecución de la petición para prevenir solicitudes concurrentes duplicadas.
- **FR-008**: La sonda de vida (`GET /healthz`) DEBE responder con código HTTP 200 de forma inmediata e independiente, garantizando que bajo ninguna circunstancia consulte, valide o dependa de la disponibilidad de PostgreSQL o de los pools de datos, previniendo reinicios espurios de contenedores en orquestadores.

### Key Entities *(include if feature involves data)*

- **DatabaseConnectionPool**: Representa la agrupación de conexiones asíncronas segregadas por rol de privilegios (`zaven_web` para lectura pública y `zaven_admin` para operaciones de backoffice), con control de ciclo de vida (apertura, espera, adquisición, verificación y cierre).
- **ServiceHealthState**: Representa el estado de disponibilidad operativa del sistema, discriminando entre vida del proceso (*liveness* en `/healthz`) y preparación para aceptar tráfico de datos (*readiness* en `/readyz`).
- **InventorySyncStatus**: Representa el estado de la comunicación y carga de datos entre la interfaz administrativa de inventario y los puntos de servicio del backend (cargando, sincronizado, servicio degradado o falla de red).
- **InventoryLedgerIntegrity**: Representa el principio constitucional de persistencia contable append-only, donde los saldos de inventario no admiten modificaciones directas (`UPDATE`), sino derivaciones automáticas gobernadas por disparadores sobre movimientos contables asentados.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las solicitudes de existencias y movimientos de inventario por operadores autenticados se completan con éxito en menos de 2.0 segundos en condiciones normales de base de datos operativa.
- **SC-002**: El 100% de los arranques del servicio en entorno productivo con indisponibilidad de base de datos fallan explícitamente con código de salida distinto de cero, impidiendo el enrutamiento de tráfico en frío hacia instancias no funcionales.
- **SC-003**: Cero ocurrencias de mensajes de advertencia por tareas de apagado de trabajadores huérfanos o bloqueos de detención al detener o reiniciar la aplicación, completándose el apagado en menos de 3.0 segundos.
- **SC-004**: El 100% de las consultas a la sonda de preparación (`/readyz`) retornan código HTTP 503 durante condiciones de indisponibilidad de la base de datos o modo degradado.

## Assumptions

- Se asume que el motor PostgreSQL objetivo cuenta con las extensiones y migraciones requeridas (esquemas `zaven` y `audit`) una vez que el contenedor o servidor está en estado saludable.
- Se asume que en desarrollo local la API puede iniciarse transitoriamente antes de que el motor de base de datos complete su inicialización completa, requiriendo reintentos breves para absorber desfases de arranque entre contenedores.
- La separación arquitectónica de roles de base de datos (`zaven_web` en modo solo lectura con transacciones `REPEATABLE READ`, y `zaven_admin` con asignación de actor transaccional) se mantiene inalterable de acuerdo a la constitución del proyecto.
- Conforme al Principio I y V de la Constitución de ZAVEN, se preserva estrictamente la regla de inventario por libro mayor inmutable: queda prohibido cualquier `UPDATE` directo sobre existencias (`inventory_levels`); toda alteración de stock debe realizarse exclusivamente como asiento contable append-only (`INSERT` en `inventory_movements`), garantizando que las modificaciones al ciclo de apertura y resiliencia de los pools no alteren esta restricción del motor.
