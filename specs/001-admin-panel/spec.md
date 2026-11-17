# Feature Specification: Panel Administrador ZAVEN

**Feature Branch**: `001-admin-panel`

**Created**: 2026-10-26

**Status**: Draft

**Input**: User description: "Construye el panel administrador de la landing page de ZAVEN (marca de moda urbana ilustrada)..."

## Clarifications

### Session 2026-10-26
- Q: ¿Cómo debe determinarse el umbral de existencias para disparar las alertas de stock crítico en el tablero de control? (FR-004) → A: Umbral dinámico por variante provisto por la API (`low_stock_threshold`), con valor por defecto de 5 unidades cuando no esté configurado individualmente.
- Q: ¿Qué impacto operativo y de visibilidad debe tener el archivar una colección sobre las piezas que pertenecen a ella? (FR-005) → A: Las piezas conservan su estado individual en base de datos, pero la interfaz administrativa y el catálogo público las señalan como no disponibles comercialmente mientras su colección pertenezca al estado archivado.
- Q: ¿Cuál debe ser el formato exacto de enmascaramiento para datos personales y credenciales visualizados en la bitácora de auditoría? (FR-015) → A: Enmascaramiento semántico: correos en formato `u***@dominio.com`, nombres como `Nombre I.***` y tokens/hashes truncados a sus primeros 6 caracteres (`abc123...`).
- Q: ¿Cómo deben estructurarse e inicializarse los datos ficticios del Modo Demostración para garantizar la prueba de todos los casos de negocio? (FR-003) → A: Dataset inicial representativo precargado en `sessionStorage` (incluyendo colecciones, piezas incompletas para provocar 422 y existencias críticas para provocar 409), con opción visual de restablecimiento a valores iniciales.
- Q: ¿Cómo debe responder la interfaz si la sesión expira mientras el operador tiene un formulario abierto con cambios no guardados? (Edge Cases) → A: Diálogo modal in-situ de reautenticación que renueva el token en `sessionStorage` y preserva intactos todos los datos del formulario activo sin recargar la página.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticación, Control de Acceso y Modo Demostración (Priority: P1)

Como operador del backoffice de ZAVEN, quiero iniciar sesión de manera segura utilizando mi cuenta corporativa de Google o activar un modo demostración local, para gestionar el catálogo y las operaciones sin exponer credenciales ni depender obligatoriamente de un backend activo en fases de evaluación.

**Why this priority**: Es la puerta de entrada indispensable para proteger las operaciones del backoffice, garantizar la identidad del operador en la bitácora de auditoría y permitir pruebas funcionales aisladas en cualquier entorno.

**Independent Test**: Puede probarse de forma independiente navegando a la pantalla de acceso, autenticándose con Google OIDC (o token de desarrollo) o activando el modo demostración; se verifica que el estado de sesión persista en `sessionStorage`, que un error HTTP 401 limpie la sesión y regrese al acceso, y que no se almacenen secretos en disco ni en cookies inseguras.

**Acceptance Scenarios**:

1. **Given** un operador no autenticado que intenta entrar a cualquier ruta interna (`/admin/*`), **When** accede a la URL, **Then** es redirigido a la pantalla de acceso conservando la ruta solicitada en un parámetro `next` (siempre relativo/interno).
2. **Given** un operador en la pantalla de acceso, **When** completa la autenticación vía Google Identity Services, **Then** el token de identidad se almacena únicamente en `sessionStorage`, se le redirige al panel principal y su correo verificado queda registrado como operador de las operaciones subsiguientes.
3. **Given** un operador o evaluador sin conexión al backend, **When** activa el selector de "Modo Demostración", **Then** el sistema simula el contrato completo de la API mediante datos representativos en el navegador persistidos en `sessionStorage`, permitiendo realizar todas las operaciones de forma aislada.
4. **Given** una sesión activa, **When** el backend o el simulador responde con código HTTP 401 (token expirado o no autorizado), **Then** la aplicación purga inmediatamente las credenciales de `sessionStorage` y presenta la pantalla de acceso con un mensaje accionable de sesión caducada.

---

### User Story 2 - Tablero de Control y Estado Operativo General (Priority: P2)

Como administrador de la marca, quiero consultar un resumen visual ejecutivo del estado de la tienda, para identificar inmediatamente cuántas piezas están activas, cuántos días faltan para el próximo lanzamiento, qué variantes tienen inventario crítico y cuántos borradores están próximos a publicarse.

**Why this priority**: Proporciona visibilidad operativa inmediata para la toma de decisiones comerciales y la preparación logística de lanzamientos.

**Independent Test**: Puede probarse de forma independiente accediendo al panel principal con datos cargados; se verifica el cálculo de días al próximo lanzamiento, las alertas de stock bajo y el indicador de progreso de requisitos para piezas en borrador.

**Acceptance Scenarios**:

1. **Given** un catálogo con piezas en diversos estados, **When** el operador visualiza el panel principal, **Then** se muestra el contador consolidado de piezas publicadas y el total de interesados activos confirmados.
2. **Given** una colección configurada con estado "próxima" o "en vivo" y fecha futura, **When** se consulta el tablero, **Then** se calcula y muestra la cuenta regresiva en días hacia el lanzamiento.
3. **Given** variantes con existencias iguales o inferiores a su umbral de stock mínimo, **When** el operador revisa el panel, **Then** se despliegan alertas visuales priorizadas indicando SKU, pieza, color, talla y existencia actual.
4. **Given** piezas en estado borrador, **When** se inspecciona la sección de borradores del panel, **Then** se presenta una barra de progreso que refleja el porcentaje de requisitos cumplidos respecto al total exigido para su publicación.

---

### User Story 3 - Gestión del Ciclo de Vida de Colecciones (Drops) (Priority: P3)

Como gestor de producto, quiero crear y gestionar colecciones con sus respectivos estados (borrador, próxima, publicada (published), archivada), asegurando que los productos asociados a colecciones "próximas" permanezcan ocultos al público hasta la fecha oficial de lanzamiento.

**Why this priority**: Define la estructura comercial y temporal de los lanzamientos de ZAVEN, garantizando la confidencialidad de las piezas antes de la fecha programada.

**Independent Test**: Puede probarse de forma independiente creando y editando colecciones, cambiando sus estados y validando que una colección en estado publicada exija fecha de lanzamiento y muestre la advertencia de no exposición para colecciones próximas.

**Acceptance Scenarios**:

1. **Given** el formulario de creación de colección, **When** el operador ingresa título, descripción, slug y fecha estimada de lanzamiento, **Then** el sistema valida que el slug sea único y esté en minúsculas con guiones.
2. **Given** una colección en estado "próxima", **When** el operador inspecciona su ficha o estado, **Then** la interfaz muestra una advertencia explícita indicando que las piezas asignadas no serán visibles en la tienda pública hasta la fecha y hora de lanzamiento.
3. **Given** una colección en edición, **When** el operador intenta pasar su estado a "publicada (published)" sin definir una fecha de lanzamiento, **Then** el sistema impide el guardado y señala el campo de fecha como obligatorio.

---

### User Story 4 - Catálogo y Ficha Multidimensional de Piezas (Priority: P4)

Como encargado de catálogo, quiero consultar el listado de piezas con filtros avanzados y editar fichas estructuradas en pestañas (Datos generales, Variantes, Imágenes y Guía de tallas), reflejando la pestaña activa en la URL para facilitar el trabajo y la referencia directa.

**Why this priority**: Es el núcleo de administración de producto donde se define la oferta comercial, los atributos técnicos y la matriz de variantes de la marca.

**Independent Test**: Puede probarse de forma independiente navegando por el listado de piezas, filtrando por colección/estado, abriendo una ficha y alternando entre las cuatro pestañas comprobando que el hash/parámetro en la URL se actualice sincrónicamente.

**Acceptance Scenarios**:

1. **Given** el listado general de piezas, **When** el operador aplica filtros por colección, estado (`draft`, `published`, `archived`) o busca por término, **Then** la tabla se actualiza de inmediato preservando los estados de carga, vacío y error.
2. **Given** la ficha de edición de una pieza, **When** el usuario navega entre las pestañas "Datos", "Variantes", "Imágenes" y "Guía de tallas", **Then** la URL del navegador se actualiza reflejando la pestaña activa y permitiendo la recarga directa en dicha sección.
3. **Given** la pestaña de Variantes, **When** el operador añade una combinación de color y talla, **Then** el sistema deriva automáticamente el SKU siguiendo el patrón inmutable `ZVN-{PIEZA}-{COLOR}-{TALLA}` e impide su edición manual.
4. **Given** la pestaña de Imágenes, **When** se asocian recursos multimedia, **Then** se exige texto descriptivo alternativo para imágenes no decorativas y se restringe a un máximo de una portada por cada color de la pieza.

---

### User Story 5 - Checklist de Requisitos y Publicación Asistida (Priority: P5)

Como director editorial y de calidad, quiero auditar el cumplimiento de todos los requisitos de publicación de una pieza antes de lanzarla, con una guía visual clara y un manejo transparente de los rechazos de validación de la API.

**Why this priority**: Previene publicaciones inconsistentes o incompletas en la tienda pública y garantiza que ninguna prenda salga a la venta sin especificaciones verificadas por un humano.

**Independent Test**: Puede probarse de forma independiente intentando publicar una pieza con requisitos incompletos; se verifica que la interfaz muestre el checklist visual orientativo, que el backend (o simulador) retorne HTTP 422 con código `publication_requirements_not_met`, y que la interfaz presente de forma clara la lista exacta de faltantes.

**Acceptance Scenarios**:

1. **Given** una pieza en estado borrador, **When** el operador abre el panel de publicación, **Then** visualiza un checklist orientativo con los requisitos: precio positivo, corte asignado, técnica de impresión, composición textil, instrucciones de cuidado, confirmación humana de ficha verificada (`specs_verified`), al menos una variante activa, guía de tallas completa para todas las tallas activas y portada definida.
2. **Given** una pieza a la que le faltan medidas de tallas o imagen de portada, **When** el operador solicita su publicación, **Then** la API responde con error HTTP 422 (`publication_requirements_not_met`) cuyo cuerpo incluye `error.details.missing` con la lista de faltantes (especificando `requirement`, `field` y `message`), y la interfaz resalta en rojo los elementos pendientes vinculándolos directamente a sus pestañas respectivas.
3. **Given** una pieza con el 100% de requisitos satisfechos y ficha verificada, **When** el operador confirma la publicación, **Then** la pieza pasa a estado "publicada" y se emite un aviso de éxito en pantalla accesible para lectores de pantalla (`role="status"`).

---

### User Story 6 - Control de Inventario por Libro Mayor y Movimientos Auditados (Priority: P6)

Como responsable de logística, quiero registrar entradas, ajustes y mermas de existencias mediante movimientos estrictamente justificados, visualizando el saldo resultante proyectado y evitando saldos negativos o ediciones directas no auditadas.

**Why this priority**: Salvaguarda la integridad contable y física del inventario, impidiendo descuadres y garantizando que cada cambio de stock tenga un motivo y actor verificable.

**Independent Test**: Puede probarse de forma independiente seleccionando una variante, formulando un movimiento con motivo obligatorio, revisando la vista previa del nuevo saldo, confirmando el registro y verificando que un intento de reducción mayor al saldo disponible retorne HTTP 409 (`insufficient_stock`) sin alterar las existencias.

**Acceptance Scenarios**:

1. **Given** la vista de inventario de una variante con saldo actual de 10 unidades, **When** el operador ingresa un movimiento de reposición (`restock`) de 5 unidades, **Then** la interfaz muestra una previsualización reactiva del saldo resultante (15 unidades) antes de confirmar.
2. **Given** el formulario de movimiento de existencias, **When** el operador intenta enviar el registro sin seleccionar un motivo válido (`initial_stock`, `restock`, `adjustment`, `write_off`) o con cantidad cero, **Then** el formulario bloquea el envío y exige corregir los datos.
3. **Given** una variante con saldo de 2 unidades, **When** se intenta registrar un ajuste negativo o merma de 5 unidades, **Then** la API rechaza la transacción con HTTP 409 (`insufficient_stock`) y la interfaz muestra una alerta clara indicando la indisponibilidad de existencias suficientes.
4. **Given** cualquier vista de inventario, **When** el operador intenta modificar el valor del stock directamente sobre la tabla, **Then** la interfaz no ofrece ningún campo editable directo, ratificando que el saldo solo se altera insertando movimientos.

---

### User Story 7 - Gestión de Interesados y Exportación Segura de Lanzamientos (Priority: P7)

Como coordinador de marketing, quiero consultar las listas de personas interesadas por colección, exportar los correos confirmados a CSV de forma segura y atender solicitudes de supresión de datos conforme a la legislación de protección de datos (Habeas Data).

**Why this priority**: Permite ejecutar campañas comerciales efectivas de notificación de drops respetando el marco legal colombiano (Ley 1581 de 2012) y protegiendo al operador de ataques de inyección en herramientas ofimáticas.

**Independent Test**: Puede probarse de forma independiente filtrando la lista de interesados por colección, exportando el archivo CSV y comprobando que celdas iniciadas con caracteres de fórmula (`=`, `+`, `-`, `@`) estén neutralizadas con comillas o apóstrofes; asimismo, ejecutando una supresión y verificando la anonimización de datos.

**Acceptance Scenarios**:

1. **Given** la lista de interesados de una colección, **When** el operador activa el filtro, **Then** se presentan únicamente los registros con suscripción activa confirmada, ocultando registros pendientes o revocados.
2. **Given** una solicitud de exportación de la lista de envío, **When** el operador pulsa "Exportar CSV", **Then** se descarga un archivo CSV con las cabeceras ordenadas `public_id,email,full_name,consent_given_at,consent_policy_version` donde todo valor que inicie con `=`, `+`, `-` o `@` es precedido por un apóstrofe de escape para neutralizar la ejecución de fórmulas en Excel u otras hojas de cálculo.
3. **Given** la solicitud de un titular para ejercer su derecho al olvido, **When** el operador pulsa "Anonimizar interesado" y confirma la acción en un modal nativo de advertencia, **Then** el sistema invoca el proceso de anonimización en el backend, sustituyendo los datos personales por identificadores disociados y conservando únicamente la traza de consentimiento legal.

---

### User Story 8 - Bitácora de Auditoría y Trazabilidad Operativa (Priority: P8)

Como oficial de seguridad y auditoría, quiero consultar un historial cronológico inmutable de todas las mutaciones realizadas en el sistema, asegurando que correos, nombres y tokens se muestren enmascarados para evitar fugas de información.

**Why this priority**: Garantiza la rendición de cuentas de las acciones operativas y administrativas, asegurando el cumplimiento de políticas de privacidad y control interno.

**Independent Test**: Puede probarse de forma independiente ingresando al módulo de auditoría, aplicando filtros por tabla/registro/actor y confirmando que los datos sensibles aparezcan enmascarados (e.g. `u***@zaven.co`).

**Acceptance Scenarios**:

1. **Given** la pantalla de bitácora de auditoría, **When** el operador accede al listado, **Then** observa los eventos ordenados cronológicamente con actor, tabla afectada (filtrable entre `collections`, `products`, `product_variants`, `inventory_movements`, `size_charts`, `size_chart_measurements`, `media_assets`, `product_media`, `leads` o `subscriptions`), tipo de operación (`INSERT`, `UPDATE`, `DELETE`) y estampa de tiempo.
2. **Given** registros en la bitácora que involucren correos electrónicos o datos personales, **When** se visualiza el detalle del cambio, **Then** los campos confidenciales aparecen automáticamente enmascarados en la interfaz para proteger la privacidad.
3. **Given** la interfaz de auditoría, **When** el usuario explora los registros, **Then** no existe ninguna acción de edición o eliminación, garantizando la naturaleza de solo lectura de la bitácora.

---

### Edge Cases

- **Pérdida de sesión en medio de un formulario complejo**: Si el token expira (error 401) mientras el operador edita variantes, imágenes o medidas, la interfaz suspende la navegación de redirección, despliega un diálogo modal nativo `<dialog>` de reautenticación in-situ para actualizar el token en `sessionStorage` sin recargar la página, y permite reintentar el guardado conservando intactos todos los datos ingresados en el formulario.
- **Concurrencia en movimientos de inventario**: Cuando dos operadores registran movimientos casi simultáneos sobre la última unidad disponible, el primero es procesado con éxito y el segundo recibe error 409 (`insufficient_stock`), actualizando el saldo en pantalla de forma inmediata.
- **Publicación con tallas sin medidas asociadas**: Si se añade una variante de talla "XL" a una pieza publicada y la tabla de tallas carece de medidas para "XL", el backend rechazará la transacción y el frontend marcará la pestaña "Guía de tallas" con alerta visual inmediata.
- **Inyección de fórmulas en exportaciones CSV**: Si un interesado se registró maliciosamente con nombre `=cmd|'/C calc'!A0`, la rutina de exportación neutraliza el valor insertando un apóstrofe al inicio (`'=cmd...`), impidiendo la ejecución de código en la hoja de cálculo del operador.
- **Modo Demostración vs Modo Producción**: El selector de modo demostración y el campo de token manual se ocultan o desactivan automáticamente cuando la configuración de compilación define un entorno de producción.
- **Dispositivos móviles y pantallas táctiles**: En pantallas de ancho reducido (< 768px), el menú lateral colapsa en un cajón deslizable accesible, y las tablas densas de catálogo y movimientos activan un contenedor con desplazamiento horizontal suave y áreas táctiles de al menos 44px.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer autenticación de operadores mediante Google Identity Services (OIDC), enviando el ID token como cabecera Bearer, y ofreciendo en modo desarrollo un ingreso alternativo con token manual desactivable por configuración.
- **FR-002**: El sistema DEBE almacenar el token y credenciales de sesión real exclusivamente en `sessionStorage` (nunca en disco ni `localStorage`) bajo el espacio de nombres con prefijo `zaven_session_*` (ej. `zaven_session_token`, `zaven_session_operator`), redirigiendo a la pantalla de acceso con purga completa de dichas claves ante cualquier respuesta HTTP 401 sin alterar datos de otros espacios de nombres.
- **FR-003**: El sistema DEBE incorporar un Modo Demostración completo ejecutable íntegramente en el navegador sin backend, simulando el contrato OpenAPI mediante un dataset inicial representativo precargado y aislado en `sessionStorage` bajo el espacio de nombres con prefijo `zaven_demo_*` (ej. `zaven_demo_collections`, `zaven_demo_products`, `zaven_demo_inventory`, `zaven_demo_leads`), garantizando que no colisione con las claves `zaven_session_*` de una sesión real. Este dataset debe reproducir estados exitosos, error 422 de publicación incompleta, error 409 de stock insuficiente y SKU derivado, e incorporar control visual para restablecer los datos iniciales demo.
- **FR-004**: El sistema DEBE presentar un panel de control con indicadores clave: piezas publicadas, cuenta regresiva de días al próximo lanzamiento, alertas de stock crítico (evaluadas mediante el umbral `low_stock_threshold` de cada variante retornado por la API, o 5 unidades por defecto si no está definido) y porcentaje de avance de cada borrador frente a requisitos de publicación.
- **FR-005**: El sistema DEBE permitir la administración de colecciones con estados `draft`, `upcoming`, `published` y `archived`, validando fecha de lanzamiento para colecciones publicadas, emitiendo advertencia de no exposición para colecciones en estado `upcoming`, e indicando en el panel que las piezas de una colección archivada se consideran no disponibles comercialmente aunque conserven su estado individual en la base de datos.
- **FR-006**: El sistema DEBE proveer un catálogo de piezas con filtros combinables y una ficha detallada con cuatro pestañas organizadas (Datos, Variantes, Imágenes, Guía de tallas), sincronizando la pestaña activa con el fragmento o parámetro de la URL.
- **FR-007**: El sistema DEBE calcular automáticamente el SKU de cada variante como `ZVN-{PIEZA}-{COLOR}-{TALLA}` en mayúsculas, garantizando su inmutabilidad en la interfaz.
- **FR-008**: El sistema DEBE restringir los recursos multimedia a un máximo de una portada por color para cada pieza y exigir texto alternativo descriptivo en todas las imágenes no decorativas.
- **FR-009**: El sistema DEBE proveer un asistente visual de publicación con checklist previo (precio > 0, corte, técnica, composición, cuidados, verificación de ficha técnica `specs_verified`, variante activa, guía de tallas completa y portada).
- **FR-010**: El sistema DEBE capturar los errores HTTP 422 con código `publication_requirements_not_met` retornados por la API y presentar desglosadamente al operador la lista de requisitos faltantes procesando la estructura canónica del payload JSON. El cuerpo de respuesta sigue el formato estándar de error de la API conteniendo obligatoriamente en `error.details.missing` un arreglo de objetos donde cada elemento describe: (1) `requirement` (identificador del requisito incumplido, ej. `cover_image`, `size_chart_measurements`, `fabric_composition`), (2) `field` (nombre o ruta del campo/sección en la interfaz), y (3) `message` (descripción accionable en español del faltante). Ejemplo canónico esperado:
  ```json
  {
    "error": {
      "code": "publication_requirements_not_met",
      "message": "La pieza no cumple los requisitos mínimos para su publicación.",
      "details": {
        "missing": [
          {
            "requirement": "cover_image",
            "field": "images",
            "message": "Se requiere al menos una imagen de portada para la pieza."
          },
          {
            "requirement": "size_chart_measurements",
            "field": "size_chart",
            "message": "Faltan medidas para las tallas activas: M, L."
          }
        ]
      }
    },
    "request_id": "req_pub_001"
  }
  ```
- **FR-011**: El sistema DEBE prohibir la edición manual directa de saldos de existencias, permitiendo modificar el inventario exclusivamente mediante el registro de movimientos con motivo obligatorio (`initial_stock`, `restock`, `adjustment`, `write_off`).
- **FR-012**: El sistema DEBE calcular y mostrar una vista previa reactiva del saldo resultante antes de registrar cualquier movimiento de inventario, y gestionar visualmente el error HTTP 409 (`insufficient_stock`) ante saldos negativos.
- **FR-013**: El sistema DEBE permitir filtrar y listar interesados confirmados por colección, y generar la descarga de la lista de envío en formato CSV neutralizando activamente cualquier carácter de fórmula (`=`, `+`, `-`, `@`). El archivo CSV exportado DEBE contener exactamente las siguientes cinco columnas en este orden estricto: (1) `public_id` (identificador UUID anónimo, obligatorio), (2) `email` (correo electrónico confirmado del titular, obligatorio), (3) `full_name` (nombre completo o vacío si no se suministró, opcional), (4) `consent_given_at` (estampa de tiempo ISO 8601 del consentimiento otorgado, obligatorio), y (5) `consent_policy_version` (versión de la política de privacidad aceptada, ej. "v1.0", obligatorio).
- **FR-014**: El sistema DEBE permitir la supresión y derecho al olvido de interesados ejecutando el procedimiento de anonimización legal tras una confirmación explícita mediante diálogo modal nativo.
- **FR-015**: El sistema DEBE proveer una bitácora de auditoría cronológica de solo lectura con filtros por tabla, registro, actor y tipo de operación (`INSERT`, `UPDATE`, `DELETE`), aplicando enmascaramiento semántico estricto sobre datos confidenciales (correos en formato `u***@dominio.com`, nombres en formato `Nombre I.***` y tokens o hashes truncados a sus primeros 6 caracteres `abc123...`). El selector de filtro de la interfaz presenta las entidades madre del dominio (`collections`, `products`, `product_variants`, `inventory_movements`, `leads`), mientras que las subtablas asociadas (`size_chart_measurements`, `product_media`, `subscriptions`, `media_assets`) se registran en la bitácora pero se agrupan bajo su entidad madre correspondiente.
- **FR-016**: El sistema DEBE aplicar rigurosamente el lenguaje visual de ZAVEN: fondos Asfalto (`#111110`) y Marfil (`#F3EEE5`), acentos Naranja (`#F4511E`), tipografía Montserrat (Bold 700 / Light 300), bordes de 3 a 8 px, sin sombras decorativas ni degradados, y sin uso de emojis ni afirmaciones sin respaldo.
- **FR-017**: La interfaz DEBE satisfacer criterios de accesibilidad WCAG 2.1 AA: diálogos nativos `<dialog>`, indicadores de foco visibles, contraste mínimo de color, etiquetas semánticas en todos los campos, áreas táctiles mínimas de 44 px, avisos con `role="status"` y respeto a la preferencia `prefers-reduced-motion`.
- **FR-018**: El sistema DEBE incluir cabeceras/etiquetas de seguridad `<meta name="robots" content="noindex, nofollow">` en todas las pantallas del panel y escapar adecuadamente todos los datos dinámicos renderizados para prevenir ataques XSS.
- **FR-019**: El sistema DEBE implementar obligatoriamente en cada una de las 8 pantallas administrativas los estados de interfaz correspondientes a carga (loading), datos vacíos (empty) y fallo/error de conectividad (error), estructurados bajo la siguiente matriz exhaustiva:

| N.º | Pantalla | Estado de Carga (Loading) | Estado Vacío (Empty) | Estado de Error / Fallo de Conectividad |
|---|---|---|---|---|
| 1 | **Acceso** (`/admin/login`) | Botón Google / Acceso con spinner y controles bloqueados | Formulario inicial limpio con campos listos para interacción | Banner accesible (`role="alert"`) indicando error 401 (sesión caducada) o fallo de red |
| 2 | **Panel** (`/admin/dashboard`) | Indicadores numéricos y tarjetas con esqueleto (*skeleton pulse*) | Indicadores en 0 (sin lanzamientos ni alertas activas) con microcopy descriptivo | Mensaje centralizado de error con botón de reintento de consulta de métricas |
| 3 | **Colecciones** (`/admin/collections`) | Filas de tabla en esqueleto durante la petición HTTP | Contenedor centrado: "No hay colecciones registradas" con CTA "Crear primera colección" | Banner de alerta con código de fallo y botón "Reintentar carga" |
| 4 | **Piezas** (`/admin/products`) | Tabla de piezas y controles de filtrado en esqueleto deshabilitados | Mensaje: "No se encontraron piezas con los filtros aplicados" con botón "Limpiar filtros" | Notificación de fallo de comunicación con la API y acción de recargar tabla |
| 5 | **Publicación** (`/admin/products/publish?code={code}`) | Lista de requisitos con indicadores de progreso circular por ítem | No aplica (pieza inexistente genera pantalla 404 con enlace de retorno al catálogo) | Desglose en rojo de requisitos faltantes (`422`) o alerta de pérdida de red persistiendo datos |
| 6 | **Inventario** (`/admin/inventory`) | Tabla de existencias y selector de variantes en estado de carga | Mensaje: "No hay variantes registradas para el filtro seleccionado" | Alerta de error de lectura del libro mayor y bloqueo del formulario de movimientos |
| 7 | **Interesados** (`/admin/leads`) | Tabla de suscriptores en esqueleto y botón "Exportar CSV" inactivo | Mensaje: "No hay suscriptores confirmados en esta colección" con exportación deshabilitada | Aviso de error de consulta y botón para reintentar sin perder los filtros activos |
| 8 | **Auditoría** (`/admin/audit`) | Tabla histórica con barras de carga en columnas enmascaradas | Mensaje: "Sin registros de actividad para los filtros seleccionados" | Mensaje de indisponibilidad de la bitácora con acción de reintento |

---

### Key Entities *(include if feature involves data)*

- **Colección (`Collection`)**: Unidad temática o drop de la marca. Atributos: `id`, `slug`, `title`, `description`, `status` (`draft`, `upcoming`, `published`, `archived`), `launch_at`.
- **Pieza / Producto (`Product`)**: Prenda ilustrada del catálogo. Atributos: `id`, `code`, `slug`, `title`, `description`, `price_cop`, `status` (`draft`, `published`, `archived`), `fit_type_id`, `print_technique_id`, `fabric_composition`, `care_instructions`, `specs_verified_at`, `size_chart_id`.
- **Variante (`ProductVariant`)**: Combinación específica de prenda, color y talla con existencia asociada. Atributos: `id`, `product_id`, `sku` (`ZVN-{PIEZA}-{COLOR}-{TALLA}`), `color_code`, `size_code`, `is_active`.
- **Existencia y Movimiento de Inventario (`InventoryLevel`, `InventoryMovement`)**: Nivel actual de stock y registro inmutable del libro contable. Atributos movimiento: `id`, `variant_id`, `quantity_delta`, `reason` (`initial_stock`, `restock`, `adjustment`, `write_off`), `notes`, `created_at`, `created_by`.
- **Guía de Tallas y Medidas (`SizeChart`, `SizeChartMeasurement`)**: Tabla dimensional de prendas. Atributos medida: `chart_id`, `size_code`, `measurement_name` (pecho, largo, etc.), `value_cm`, `tolerance_cm`.
- **Recurso Multimedia (`MediaAsset`, `ProductMedia`)**: Metadatos de imágenes de producto. Atributos: `id`, `product_id`, `color_code`, `storage_key`, `alt_text`, `is_cover`, `is_decorative`, `mime_type`.
- **Interesado y Suscripción (`Lead`, `Subscription`)**: Persona registrada para recibir notificaciones de drops bajo Habeas Data. Atributos: `public_id`, `email`, `full_name`, `status` (`confirmed`, `pending`, `unsubscribed`, `anonymized`), `collection_id`, `consent_given_at`.
- **Entrada de Auditoría (`ChangeLogEntry`)**: Registro histórico de cambios del sistema. Atributos: `id`, `table_name`, `record_id`, `action`, `old_values`, `new_values`, `actor`, `created_at`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Los operadores pueden autenticarse e interactuar con el panel principal en menos de 3 segundos desde la carga inicial bajo un perfil de red 3G Rápida o superior (≥ 1.5 Mbps de bajada, RTT ≤ 150 ms).
- **SC-002**: El 100% de los intentos de publicar piezas con requisitos incompletos son interceptados, mostrando en menos de 500 ms la lista exacta y comprensible de los faltantes.
- **SC-003**: Cero alteraciones de saldos de existencias pueden ejecutarse sin un movimiento de inventario justificado y registrado en el historial.
- **SC-004**: El 100% de los archivos CSV de interesados exportados contienen datos sanitizados contra inyecciones de fórmulas ofimáticas.
- **SC-005**: El 100% de los flujos del panel pueden ejecutarse y evaluarse en Modo Demostración sin requerir conectividad de red ni dependencias externas activas.
- **SC-006**: El panel alcanza una puntuación de accesibilidad del 100% en auditorías automatizadas de contraste y estándares WCAG 2.1 AA en todas las 8 pantallas principales.
- **SC-007**: El 100% de los errores HTTP devueltos por el backend (401, 404, 409, 422, 500) son traducidos a mensajes en español asertivos, comprensibles y con opciones de acción inmediata para el operador.

---

## Assumptions

- **A-001**: El backend FastAPI `/admin/v1` ya implementado es la fuente de verdad definitiva de validación y modelos de datos; el frontend actúa como consumidor estricto de su contrato.
- **A-002**: Para el entorno de producción, la lista autorizada de correos permitidos para administrar el sistema es validada por el backend tras verificar el ID token de Google.
- **A-003**: Los binarios de las imágenes se almacenan en un servicio de almacenamiento de objetos externo (S3/Cloudflare R2); el panel administrativo registra y vincula metadatos y URLs públicas (`storage_key`).
- **A-004**: En modo desarrollo o evaluación sin credenciales de Google configuradas (`PUBLIC_GOOGLE_CLIENT_ID`), se habilita automáticamente la opción de ingreso manual por token o la activación de Modo Demostración.
- **A-005**: La supresión de datos personales cumple estrictamente la Ley 1581 de 2012 de Colombia mediante la función de base de datos que anonimiza al interesado conservando la evidencia técnica del consentimiento.
