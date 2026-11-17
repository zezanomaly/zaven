# Feature Specification: Auditoría Funcional y Mejoras del Sitio Administrador

**Feature Branch**: `010-admin-portal-fixes`

**Created**: 2026-10-29

**Status**: Draft

**Input**: User description: "Auditoría funcional y mejoras del Sitio Administrador. He identificado varias inconsistencias funcionales en el Sitio Administrador, específicamente en algunos formularios, acciones y componentes de las diferentes pantallas. Requiero que realices una revisión técnica y funcional para identificar la causa raíz de cada problema y garantizar que las funcionalidades existentes y las nuevas mejoras operen correctamente. 1. Novedades identificadas: 1.1 Carga de imágenes y campos asociados, 1.2 Pantalla PIEZAS (Ficha técnica 404 /admin/products/DIST), 1.3 Pantalla INVENTARIO (+ MOVIMIENTO sin acción), 1.4 Pantalla AUDITORÍA (VER DIFF sin acción). 2. Mejoras funcionales y de experiencia de usuario: 2.1 Paginación y desplazamiento de tablas, 2.2 Filtros y ordenamientos, 2.3 Tooltips y ayudas contextuales, 2.4 Identificación visual de estados y operaciones. 3. Validación técnica y criterios de calidad."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consulta Universal de Ficha Técnica de Piezas (Priority: P1)

Como operador del catálogo administrativo, quiero hacer clic en el botón "Ficha Técnica" de cualquier pieza del listado (incluyendo prendas creadas dinámicamente o con identificadores como `DIST`), para acceder sin errores de página ni fallos 404 a la vista de detalle con toda la información general, variantes de color/talla, galería multimedia y guía de medidas.

**Why this priority**: Es un bloqueo operativo crítico que impide a los administradores consultar y editar las prendas del catálogo, afectando directamente la gestión comercial y la preparación de lanzamientos.

**Independent Test**: Puede probarse de forma independiente seleccionando cualquier prenda en la tabla de piezas (en particular aquellas con códigos creados en base de datos o códigos no pre-renderizados como `DIST`) y verificando que el enlace o botón "Ficha Técnica" abre la pantalla de detalle correspondiente cargando de manera íntegra sus especificaciones, variantes e imágenes sin arrojar error HTTP 404.

**Acceptance Scenarios**:

1. **Given** una pieza con identificador `DIST` o cualquier otro código registrado en el catálogo, **When** el usuario hace clic en el botón "Ficha Técnica" de su fila en la tabla de piezas, **Then** el sistema presenta la pantalla de ficha técnica correspondiente a dicha prenda mostrando su código, título, precio, colección y pestañas de configuración sin interrupciones ni pantallas de error 404.
2. **Given** un usuario que ingresa directamente la ruta de la ficha técnica de una prenda en la barra del navegador, **When** la prenda existe en el sistema, **Then** el sistema procesa la solicitud dinámicamente y despliega su información de forma reactiva.
3. **Given** un código de prenda que no existe en el sistema, **When** el usuario intenta acceder a su ficha técnica, **Then** el sistema presenta un estado informativo claro de "Pieza no encontrada" con una acción accesible para regresar al catálogo, en lugar de una pantalla genérica de servidor rota.

---

### User Story 2 - Registro y Control de Movimientos de Inventario (Priority: P1)

Como gestor de bodega y existencias, quiero presionar el botón "+ Movimiento" en la pantalla de inventario (tanto desde la cabecera general como desde la fila de una variante específica), para abrir un formulario modal interactivo que permita asentar ingresos o bajas con cálculo reactivo del saldo resultante y justificación contable obligatoria.

**Why this priority**: La integridad de existencias es un principio central del negocio; si el botón no responde, el operador no puede registrar ingresos de taller ni bajas justificadas, bloqueando el control de almacén.

**Independent Test**: Puede probarse de forma independiente navegando al módulo de inventario, haciendo clic en el botón "+ Movimiento" de una variante o de la cabecera, verificando que se despliega el modal con los datos precargados, ingresando una variación numérica y un motivo, y comprobando que el nuevo saldo se refleja de inmediato en la tabla de existencias y en el libro mayor.

**Acceptance Scenarios**:

1. **Given** un operador en la tabla de existencias de inventario, **When** hace clic en el botón "+ Movimiento" en la fila de una variante determinada, **Then** se abre la ventana modal de registro con el código SKU, la prenda y el saldo actual de dicha variante precargados automáticamente.
2. **Given** el formulario modal de movimiento abierto, **When** el operador ingresa un número de unidades (positivo para ingreso o negativo para egreso), **Then** el sistema calcula y proyecta en tiempo real el saldo resultante en bodega, alertando visualmente si la variación proyecta un saldo negativo prohibido por la regla de negocio.
3. **Given** un operador en el módulo de inventario que hace clic en el botón "+ Movimiento" ubicado en la cabecera o barra de herramientas de la pantalla, **When** se abre el modal general, **Then** el formulario ofrece un selector accesible para elegir la variante/SKU de destino antes de registrar la transacción.
4. **Given** los campos de variación, motivo contable (ej. reabastecimiento, ajuste físico, inventario inicial, merma) y justificación diligenciados válidamente, **When** el usuario envía el formulario, **Then** el sistema asienta la transacción en el libro mayor cronológico inmutable, actualiza las existencias disponibles en la tabla y muestra un mensaje de confirmación exitosa cerrando el modal.

---

### User Story 3 - Inspección de Diferencias (Diff) en la Bitácora de Auditoría (Priority: P1)

Como auditor de seguridad o administrador de plataforma, quiero hacer clic en el botón "Ver Diff" en cualquier registro de la bitácora de auditoría, para visualizar en una ventana modal interactiva la comparación exacta de los datos anteriores y posteriores de la operación, distinguiendo cambios de valor, adiciones y supresiones con enmascaramiento de privacidad.

**Why this priority**: La trazabilidad y rendición de cuentas exigen que los administradores puedan inspeccionar qué atributos específicos mutaron en cada operación. La falta de respuesta en el botón anula la efectividad de la auditoría.

**Independent Test**: Puede probarse de forma independiente navegando a la pantalla de auditoría, localizando un evento de creación (`INSERT`), modificación (`UPDATE`) o supresión (`DELETE`), presionando "Ver Diff", y verificando que la ventana modal muestra la entidad, el identificador, el actor, la fecha/hora y la comparación clara entre los valores originales y los valores resultantes.

**Acceptance Scenarios**:

1. **Given** un registro de auditoría correspondiente a una modificación (`UPDATE`), **When** el usuario hace clic en el botón "Ver Diff", **Then** el sistema abre una ventana modal mostrando los campos que cambiaron con sus valores previos y sus nuevos valores contrastados de forma legible.
2. **Given** un registro de auditoría de creación (`INSERT`), **When** el usuario hace clic en "Ver Diff", **Then** la ventana modal presenta la totalidad de los datos iniciales creados indicando explícitamente que no existía estado previo.
3. **Given** un registro de auditoría de eliminación (`DELETE`), **When** el usuario hace clic en "Ver Diff", **Then** la ventana modal presenta los datos que fueron removidos o suprimidos.
4. **Given** un registro que contiene información personal sensible (como correos electrónicos o datos de contacto de interesados), **When** se visualiza el diff, **Then** el sistema aplica las reglas de minimización y enmascaramiento de privacidad (`[redacted]` o correos ofuscados) protegiendo el Habeas Data en la interfaz.

---

### User Story 4 - Gestión Integral y Carga de Imágenes en Formularios y Listados (Priority: P2)

Como gestor de catálogo y contenido visual, quiero contar con controles interactivos para seleccionar, cargar, previsualizar, actualizar y eliminar imágenes tanto en la ficha técnica de producto como en los formularios de registro y tablas de consulta, garantizando que cada activo tenga su texto alternativo de accesibilidad, asignación de color y portada designada.

**Why this priority**: La plataforma comercial de moda requiere soporte visual completo. La ausencia de controles de carga de imágenes en la experiencia administrativa impide enriquecer el catálogo e impacta la vitrina pública.

**Independent Test**: Puede probarse de forma independiente abriendo el formulario de nueva prenda o la sección multimedia de una pieza existente, cargando uno o varios archivos visuales válidos con su texto alternativo o marca decorativa, y verificando que las imágenes se visualizan en miniatura, se reflejan en el listado de prendas y se pueden actualizar o desvincular ordenadamente.

**Acceptance Scenarios**:

1. **Given** el formulario de creación de una nueva prenda o la pestaña de galería de una ficha técnica, **When** el operador desea incorporar material gráfico, **Then** el sistema provee una zona interactiva para seleccionar archivos locales (arrastrar y soltar o explorador de archivos) con soporte de selección múltiple y formatos web modernos.
2. **Given** la carga de una o más imágenes, **When** el operador las selecciona, **Then** el sistema solicita de forma obligatoria el texto alternativo descriptivo para lectores de pantalla o una casilla para catalogarla explícitamente como imagen decorativa, validando los requisitos de accesibilidad antes del envío.
3. **Given** un conjunto de imágenes asociadas a un color de prenda, **When** se visualiza la galería, **Then** el operador puede identificar claramente cuál es la imagen de portada de dicho color, designar una imagen distinta como portada con un solo clic, y eliminar o desvincular fotografías que ya no se requieran.
4. **Given** la tabla principal del catálogo de piezas, **When** se renderizan las filas de productos, **Then** cada registro muestra una miniatura visual representativa (o un marcador de posición armónico si aún no tiene foto) para agilizar el reconocimiento de la prenda.

---

### User Story 5 - Paginación, Desplazamiento y Ordenamiento Multicolumna en Tablas (Priority: P2)

Como administrador que gestiona volúmenes crecientes de datos, quiero que todas las tablas del panel administrativo dispongan de paginación configurable, desplazamiento horizontal fluido para evitar recortes de columnas, encabezados fijos visibles y capacidad de ordenar por columnas clave de forma ascendente y descendente, para navegar la información de forma eficiente.

**Why this priority**: Mejora radicalmente la usabilidad y legibilidad de colecciones, piezas, inventario, auditoría e interesados cuando la cantidad de registros supera el tamaño de una sola pantalla.

**Independent Test**: Puede probarse navegando a cada una de las tablas del sitio (Colecciones, Piezas, Variantes, Existencias de inventario, Movimientos contables, Interesados y Auditoría), cambiando la página, alternando el orden al hacer clic en los encabezados de columna y redimensionando la ventana para verificar el desplazamiento horizontal y la persistencia de los encabezados.

**Acceptance Scenarios**:

1. **Given** cualquier tabla del Sitio Administrador con más registros que el límite de página, **When** el usuario visualiza la tabla, **Then** se presenta una barra de paginación que indica el rango de registros visibles (ej. "Mostrando 1-10 de 45 registros"), la página actual y controles accesibles para ir a la página siguiente, anterior, primera o última.
2. **Given** un usuario que hace clic en el encabezado de una columna ordenable (como código, título, precio, fecha o existencias), **When** se acciona el clic, **Then** la tabla ordena los datos de forma ascendente (mostrando un indicador ▲), y ante un segundo clic, de forma descendente (mostrando un indicador ▼), refrescando la vista sin recargar la página completa.
3. **Given** una pantalla o ventana con ancho reducido o una tabla con múltiples columnas, **When** la tabla excede el espacio horizontal disponible, **Then** se activa un contenedor de desplazamiento (scroll horizontal) que preserva la alineación de las celdas y evita que el texto se trunque o desborde el contenedor.
4. **Given** un usuario que aplica filtros de búsqueda o selectores desplegables, **When** los criterios reducen los resultados, **Then** la paginación se recalcula automáticamente y se reinicia en la página 1 para evitar estados vacíos por páginas fuera de rango.

---

### User Story 6 - Identificación Semántica de Estados y Ayudas Contextuales (Tooltips) (Priority: P3)

Como operador de la plataforma, quiero que los estados de los registros y los tipos de operación se distingan instantáneamente mediante etiquetas visuales con colores coherentes con su significado, y que cada campo y botón cuente con tooltips explicativos claros, para operar el sistema con confianza y sin errores de diligenciamiento.

**Why this priority**: Reduce la carga cognitiva del usuario, previene errores de interpretación en estados críticos (como stock bajo o piezas no publicadas) y acelera el aprendizaje de la plataforma.

**Independent Test**: Puede probarse inspeccionando los badges de estado en Colecciones, Piezas, Inventario, Interesados y la columna Operación en Auditoría, verificando la consistencia cromática, y pasando el cursor o foco del teclado sobre los botones de acción y campos de formulario para comprobar que los tooltips explican el propósito de cada elemento.

**Acceptance Scenarios**:

1. **Given** las tablas de Colecciones, Piezas, Inventario e Interesados, **When** se muestran los registros, **Then** la columna de estado utiliza etiquetas con colores semánticos estandarizados: verde para estados activos/exitosos (`published`, stock óptimo, `confirmed`), naranja/ámbar para estados transitorios o de advertencia (`upcoming`, `draft`, stock crítico, `pending`), gris para estados archivados o inactivos (`archived`, `unsubscribed`) y rojo para contingencias (agotado o supresiones).
2. **Given** la tabla de Auditoría, **When** se presentan los registros, **Then** la columna "Operación" muestra colores diferenciados y homogéneos para `INSERT` (verde semántico), `UPDATE` (azul o ámbar semántico) y `DELETE` (rojo o naranja semántico).
3. **Given** cualquier botón de acción en las pantallas administrativas (como "+ Nueva Prenda", "Ficha Técnica", "+ Movimiento", "Ver Diff", "Auditar Publicación", filtros o exportaciones), **When** el usuario sitúa el puntero sobre él o le otorga foco con el teclado, **Then** emerge un tooltip contextual que explica claramente qué acción ejecuta el botón.
4. **Given** cualquier campo de formulario interactivo, **When** el usuario se posiciona sobre el control o su icono de ayuda, **Then** se muestra un texto de orientación conciso sobre el formato esperado, requisitos de obligatoriedad y propósito del dato.

---

### Edge Cases

- ¿Qué sucede cuando una tabla no contiene ningún registro tras aplicar una combinación de filtros? El sistema debe mostrar un estado vacío informativo que indique que no se hallaron coincidencias y un botón de acción rápida para "Limpiar filtros".
- ¿Cómo responde el sistema si un operador intenta registrar un movimiento de inventario que dejaría el saldo en negativo? El formulario debe bloquear el envío, destacar el saldo proyectado en color de alerta y mostrar un mensaje asertivo indicando que la base de datos prohíbe saldos negativos.
- ¿Qué sucede si la conexión al servidor se interrumpe al intentar cargar un diff de auditoría o una imagen, o si la bitácora no tiene registros? Si la bitácora de auditoría no contiene registros históricos, el sistema debe presentar un estado vacío informativo que indique "No hay eventos de auditoría registrados" sin habilitar diffs; si la conexión se interrumpe al solicitar un diff o imagen, debe desplegar una alerta no intrusiva con opción de reintento manual sin perder el contexto de la pantalla.
- ¿Qué ocurre si se cargan imágenes con nombres de archivo duplicados, formatos no estándar o archivos corruptos e ilegibles? El sistema debe validar en cliente los formatos admitidos, el tamaño máximo y la integridad del archivo, informando al usuario antes del envío cualquier rechazo por formato, peso o daño estructural del archivo.

## Requirements *(mandatory)*

### Functional Requirements

#### Gestión y Navegación de Piezas
- **FR-001**: El sistema DEBE permitir consultar la ficha técnica de cualquier pieza del catálogo registrada mediante el botón "Ficha Técnica" sin que se produzcan errores 404 ni dependencias de listas cerradas predeterminadas. Los códigos de prendas DEBEN validar un formato alfanumérico en mayúsculas de entre 3 y 30 caracteres, admitiendo letras A-Z, dígitos 0-9, guiones y guiones bajos (patrón `^[A-Z0-9_-]{3,30}$`).
- **FR-002**: La ficha técnica de una pieza DEBE resolver y presentar de forma reactiva los datos generales, variantes de SKU, galería de imágenes y guía de medidas asociadas a su código identificador.
- **FR-003**: En caso de que se solicite una pieza inexistente, el sistema DEBE presentar un estado de error controlado con navegación de retorno al catálogo.

#### Gestión Integral de Imágenes
- **FR-004**: Los formularios de gestión de prendas y colecciones DEBEN incorporar controles para seleccionar, cargar y previsualizar imágenes desde el dispositivo del usuario, limitando el tamaño máximo por archivo a 10 MB (10,485,760 bytes) y restringiendo los tipos admitidos exclusivamente a formatos MIME `image/webp`, `image/avif`, `image/jpeg`, `image/png` e `image/svg+xml`. En caso de cargas por lotes con fallo parcial (archivos válidos junto a archivos rechazados), el sistema DEBE procesar y asociar exitosamente los archivos conformes y desplegar alertas individuales por cada archivo rechazado sin abortar la operación.
- **FR-005**: Todo flujo de carga de imágenes DEBE exigir un texto alternativo descriptivo para accesibilidad o, en su defecto, la activación explícita de una casilla que lo califique como activo decorativo.
- **FR-006**: La gestión multimedia de prendas DEBE permitir asignar imágenes a variantes de color específicas y designar exactamente una imagen de portada por color.
- **FR-007**: El catálogo de prendas DEBE exhibir una miniatura visual representativa en cada fila de la tabla para facilitar la identificación rápida de los productos.
- **FR-008**: El operador DEBE poder desvincular o eliminar imágenes de la galería de una prenda con retroalimentación visual inmediata.

#### Control y Asentamiento de Inventario
- **FR-009**: La pantalla de inventario DEBE proveer botones funcionales de "+ Movimiento", tanto a nivel de cada variante en la tabla de existencias como a nivel global en la cabecera del módulo.
- **FR-010**: El botón "+ Movimiento" DEBE desplegar un formulario modal interactivo que precargue la variante seleccionada o permita elegir la variante cuando se invoque desde la cabecera.
- **FR-011**: El formulario modal de inventario DEBE exigir la variación de unidades (positiva o negativa, distinta de cero), un motivo contable categorizado y notas explicativas, alertando con los mensajes específicos de validación "La variación de unidades no puede ser igual a 0" ante deltas nulos y "Debe seleccionar un motivo contable justificado" si se omite el motivo.
- **FR-012**: El modal de inventario DEBE proyectar dinámicamente el saldo resultante a partir del saldo actual y la variación ingresada, impidiendo el registro si el resultado proyecta una existencia negativa.
- **FR-013**: Al enviar el formulario de movimiento, el sistema DEBE asentar el movimiento en el libro mayor inmutable, actualizar los saldos de la tabla y notificar el éxito de la operación.

#### Bitácora de Auditoría y Diff de Cambios
- **FR-014**: La tabla de bitácora de auditoría DEBE listar los eventos cronológicos individuales de mutación de datos con su identificador, fecha/hora, entidad, identificador de fila, operación y actor.
- **FR-015**: El botón "Ver Diff" en cada fila de auditoría DEBE desplegar una ventana modal que compare detalladamente el estado previo (`old_values`) y el estado posterior (`new_values`) de la operación.
- **FR-016**: La ventana modal de diff DEBE aplicar reglas de enmascaramiento sobre datos personales para salvaguardar la privacidad y el cumplimiento de Habeas Data.

#### Paginación y Desplazamiento de Tablas
- **FR-017**: Todas las tablas del panel administrativo DEBEN incorporar controles de paginación accesibles que indiquen el total de registros, la página actual y permitan avanzar, retroceder y configurar el tamaño de página mediante un selector con opciones de 10, 25 y 50 registros (con 10 como valor predeterminado), implementando atributos de accesibilidad `aria-label="Paginación"` y `aria-current="page"` sobre la página activa.
- **FR-018**: Todas las tablas DEBEN estar contenidas en elementos con soporte de desplazamiento horizontal cuando el ancho de pantalla sea insuficiente, evitando el truncamiento o desbordamiento visual de datos, y DEBEN implementar de forma obligatoria los cuatro estados de interfaz: carga (filas skeleton animadas durante consultas), éxito (renderizado de registros tabulares), vacío (mensaje contextual con acción para limpiar filtros) y error (banner informativo con acción de reintento).
- **FR-019**: Los encabezados de las tablas DEBEN mantenerse claramente identificables y diferenciados visualmente de las filas de datos.

#### Filtros y Ordenamiento Reactivo
- **FR-020**: Cada tabla administrativa DEBE ofrecer búsqueda de texto libre sobre sus columnas primarias y selectores desplegables para filtrar por atributos relevantes (estados, colecciones, categorías, operaciones), sincronizando reactivamente los parámetros aplicados con la URL (`URLSearchParams`) para garantizar persistencia durante la sesión hasta que se limpien los filtros o se navegue a otra sección raíz.
- **FR-021**: El usuario DEBE poder ordenar las tablas de forma ascendente y descendente haciendo clic en los encabezados de columna aplicables, con indicadores visuales claros del sentido del orden y atributos de accesibilidad `aria-sort` ("ascending" o "descending") en el encabezado activo.
- **FR-022**: La combinación de múltiples filtros DEBE aplicarse conjuntamente de manera reactiva, recalculando la paginación desde la primera página y conservando la coherencia de los parámetros en URL.

#### Tooltips y Ayudas Contextuales
- **FR-023**: Todos los botones de acción, controles y campos de formulario DEBEN contar con tooltips y ayudas contextuales accesibles que informen su propósito, comportamiento esperado y restricciones, incorporando posicionamiento relativo inteligente que evite desbordamientos fuera del viewport y prevenga solapar o bloquear elementos interactivos adyacentes.

#### Identificación Visual y Badges Semánticos
- **FR-024**: Las columnas de estado en Colecciones, Piezas, Inventario e Interesados DEBEN emplear etiquetas visuales (badges) con una paleta cromática semántica coherente en toda la aplicación, cumpliendo con una relación de contraste mínima de 4.5:1 (WCAG 2.1 AA) respecto a su fondo. En Inventario, el estado DEBE evaluarse cuantitativamente como: "Agotado" (rojo) cuando el saldo disponible es igual a 0 unidades (`saldo == 0`), "Stock Crítico" (naranja/ámbar) cuando el saldo es mayor a 0 pero menor o igual al umbral de alerta configurado (`0 < saldo <= umbral_alerta`), y "Normal / Óptimo" (verde) cuando supera dicho umbral (`saldo > umbral_alerta`).
- **FR-025**: La columna de operación en la tabla de Auditoría DEBE utilizar colores diferenciados según el tipo de acción (`INSERT`, `UPDATE`, `DELETE`) manteniendo consistencia con los estándares visuales de la plataforma.

### Key Entities

- **Pieza / Prenda**: Referencia de vestuario del catálogo; cuenta con código identificador, título comercial, colección asociada, categoría, precio, variantes de SKU, galería de imágenes y estado editorial.
- **Activo Multimedia (Imagen)**: Recurso gráfico vinculado a una prenda o colección; posee identificador, URL pública, dimensiones, tamaño en bytes, texto alternativo descriptivo o marca decorativa, color asociado e indicador de portada.
- **Variante de Prenda**: Combinación específica de color y talla vinculada a un código SKU único, con saldo de inventario disponible y umbral de alerta crítica.
- **Movimiento de Inventario**: Registro contable inmutable que documenta una alteración de existencias con fecha/hora, variante afectada, variación de unidades (delta), motivo justificado, notas y operador responsable.
- **Evento de Auditoría**: Registro inmutable de trazabilidad de cambios en datos del sistema; contiene identificador de evento, fecha/hora, tabla afectada, identificador de fila, operación (`INSERT`, `UPDATE`, `DELETE`), actor, columnas modificadas y cargas útiles con los datos previos y posteriores.
- **Colección**: Agrupación temática o lanzamiento temporal de prendas; posee título, slug de URL, estado del ciclo de vida y fecha de disponibilidad.
- **Interesado (Lead)**: Registro de contacto captado para lanzamientos; contiene correo electrónico (enmascarado en vistas estándar), estado de suscripción y fecha de registro.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las consultas de "Ficha Técnica" sobre prendas registradas resuelven y cargan la pantalla de detalle sin producir errores 404.
- **SC-002**: El 100% de los clics en el botón "+ Movimiento" en la pantalla de inventario despliegan de inmediato el formulario modal interactivo con los datos correspondientes.
- **SC-003**: El 100% de los clics en el botón "Ver Diff" en la bitácora de auditoría abren la ventana modal comparativa exhibiendo la diferencia entre valores previos y nuevos.
- **SC-004**: Los operadores pueden cargar y asociar imágenes con texto alternativo y portada por color tanto en el catálogo de prendas como en las fichas técnicas sin requerir URLs manuales externas.
- **SC-005**: Todas las tablas del panel de administración (Colecciones, Piezas, Variantes, Inventario, Movimientos, Interesados y Auditoría) cuentan con paginación funcional, desplazamiento horizontal responsivo y encabezados visibles.
- **SC-006**: Los usuarios pueden ordenar ascendente y descendentemente las columnas clave de cualquier tabla y filtrar por múltiples criterios simultáneos con actualización visual inmediata (menos de 200 ms en interfaces del cliente).
- **SC-007**: El 100% de los botones de acción y campos de formulario cuentan con tooltips o textos de ayuda contextuales accesibles.
- **SC-008**: Los estados y tipos de operación en todas las tablas del panel utilizan una codificación cromática semántica estandarizada y coherente entre módulos.

## Assumptions

- **A-001**: Los usuarios administradores acceden al panel desde navegadores modernos con soporte completo para estándares web (HTML5 dialog, flexbox, grid, CSS custom properties).
- **A-002**: Las reglas de integridad del motor de base de datos (inventario append-only, auditoría inmutable, minimización de datos personales y obligatoriedad de texto alternativo en imágenes) permanecen como la máxima autoridad de consistencia.
- **A-003**: En pantallas con anchos inferiores al contenido total de las tablas, la experiencia de desplazamiento horizontal es el comportamiento preferido para preservar la integridad de los datos de cada columna sin truncar información crítica.
- **A-004**: El servicio de auditoría provee el detalle de eventos individuales con sus diferencias de estado para alimentar la consulta de diff solicitada por el usuario.
