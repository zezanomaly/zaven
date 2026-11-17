# Feature Specification: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador

**Feature Branch**: `004-admin-theme-system`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Solicitud de implementación: sistema de temas Dark Mode y Light Mode para el sitio administrador. Refactorización profesional del sistema de estilos mediante tokens semánticos, soporte completo de Dark Mode y Light Mode consistente con la identidad de marca ZAVEN, control accesible de alternancia sin recarga de página, persistencia de preferencia, prevención de parpadeos (FOUC), accesibilidad WCAG AA y cobertura integral en todas las vistas y componentes del panel administrativo."

## Clarifications

### Session 2026-10-28

- Q: ¿El control de tema en el panel de administración debe ser una alternancia binaria directa (Claro/Oscuro) o debe admitir una opción explícita para sincronizar continuamente con el sistema operativo? (FR-003) → A: Conmutador binario directo (Claro / Oscuro) con un solo clic/tecla, utilizando el sistema operativo únicamente como valor inicial por defecto cuando no exista una preferencia previa guardada.
- Q: ¿En qué ubicación específica debe integrarse el control conmutador de tema dentro del panel administrativo autenticado y en la pantalla de inicio de sesión? (FR-003) → A: En la cabecera superior (`admin-header`) alineado a la derecha en todas las vistas autenticadas, y en la esquina superior derecha en `/admin/login`.
- Q: ¿El cambio de tema debe sincronizarse automáticamente y en tiempo real entre múltiples pestañas del navegador que estén abiertas simultáneamente? (FR-005) → A: Sincronización reactiva inmediata en todas las pestañas abiertas mediante el evento `storage` del navegador.
- Q: ¿Qué convención visual e iconográfica debe utilizar el botón conmutador para representar su estado y su acción? (FR-004) → A: Icono de la acción de destino (icono de Sol en Dark Mode con accesibilidad "Cambiar a modo claro", e icono de Luna en Light Mode con "Cambiar a modo oscuro").
- Q: ¿La alternancia entre temas debe ejecutarse mediante una conmutación instantánea (0 ms) o mediante una transición suave de desvanecimiento en superficies principales cuando no se active la reducción de movimiento? (FR-014) → A: Conmutación instantánea (0 ms) sin transiciones graduales en CSS, maximizando la velocidad operativa en tablas densas y previniendo parpadeos o sobrecarga de repintado.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Alternancia Dinámica entre Dark Mode y Light Mode (Priority: P1)

Como operador o administrador del backoffice de ZAVEN, quiero alternar entre la apariencia oscura (*Dark Mode*) y la apariencia clara (*Light Mode*) mediante un control interactivo visible y accesible en cualquier página del panel administrativo, para adaptar la visualización a las condiciones de iluminación de mi entorno de trabajo de manera inmediata y sin recargar la página.

**Why this priority**: Es la funcionalidad central requerida por el usuario. Sin la capacidad de alternar temas en tiempo real, ninguna de las mejoras estéticas o de accesibilidad puede ser aprovechada directamente por el operador.

**Independent Test**: Puede validarse de forma autónoma haciendo clic o activando mediante teclado el control de alternancia de tema ubicado en la cabecera superior (`admin-header`) de la interfaz administrativa o en la esquina superior derecha de la pantalla de acceso (`/admin/login`), observando que todos los elementos visuales de la vista actual (fondos, barras, textos, botones, tablas y tarjetas) adaptan su esquema cromático instantáneamente sin provocar refrescos de página completos ni pérdida del estado de trabajo.

**Acceptance Scenarios**:

1. **Given** que un operador administrativo visualiza cualquier pantalla del panel en Dark Mode, **When** presiona el control de alternancia de tema (o presiona Enter/Espacio en dicho control enfocado), **Then** la interfaz completa transmuta inmediatamente al tema Light Mode, aplicando fondos claros, textos oscuros de alto contraste y el isologo positivo de la marca, actualizando el estado accesible del control (`aria-checked` o etiqueta accesible correspondiente).
2. **Given** que la interfaz se encuentra en Light Mode, **When** el operador vuelve a activar el control de alternancia, **Then** la interfaz regresa fluidamente al tema Dark Mode original, restaurando los fondos asfalto/carbón, textos marfil y el isologo negativo, sin alterar la navegación ni reiniciar campos de formularios no guardados.
3. **Given** un operador navegando con lectores de pantalla o navegación por teclado, **When** accede al control de cambio de tema, **Then** el control expone un icono y un nombre accesible indicando la acción de destino (icono de Sol con "Cambiar a modo claro" en Dark Mode; icono de Luna con "Cambiar a modo oscuro" en Light Mode), reflejando su estado accesible estándar (`aria-label`).

---

### User Story 2 - Persistencia de Preferencia y Carga sin Parpadeo (Priority: P1)

Como operador administrativo habitual de ZAVEN, quiero que el sistema recuerde mi elección de tema visual entre sesiones y recargas de página, y que aplique mi preferencia desde el primer milisegundo de renderizado sin parpadeos luminosos (*Flash of Unstyled/Incorrect Theme* - FOUC), para tener una experiencia fluida, predecible y visualmente confortable.

**Why this priority**: Si la aplicación parpadea con un fondo blanco antes de volverse oscura (o viceversa) en cada recarga o navegación entre pantallas, la experiencia de usuario se degrada severamente y genera fatiga visual.

**Independent Test**: Puede probarse seleccionando un tema (por ejemplo, Light Mode), recargando forzadamente la página o abriendo una nueva pestaña en la misma sesión, y constatando que la vista carga inmediatamente en el tema seleccionado sin destellos del tema opuesto y manteniendo intacta la preferencia elegida.

**Acceptance Scenarios**:

1. **Given** que un operador configuró el tema Light Mode en una sesión anterior, **When** recarga la página o abre una nueva pestaña dentro del sitio administrador, **Then** la interfaz se inicializa directamente con los colores del tema Light Mode desde el primer ciclo de renderizado, sin destellos del modo oscuro.
2. **Given** que un operador ingresa por primera vez desde un dispositivo nuevo sin preferencia previa guardada, **When** se carga la aplicación por primera vez, **Then** el sistema evalúa la preferencia del sistema operativo del usuario; si el sistema operativo prefiere tema claro se presenta en Light Mode, y si prefiere tema oscuro o no declara preferencia se inicializa en el Dark Mode institucional de ZAVEN.
3. **Given** un operador que borra los datos de almacenamiento local del navegador, **When** recarga el sitio administrativo, **Then** el sistema regresa de forma segura al comportamiento predeterminado sin arrojar errores de ejecución ni romper los estilos visuales.
4. **Given** un operador con múltiples pestañas abiertas del panel administrativo (e.g., Piezas e Inventario), **When** conmuta el tema en una de las pestañas, **Then** todas las demás pestañas abiertas sincronizan y reflejan el nuevo tema visual en tiempo real de forma inmediata sin necesidad de recarga manual.

---

### User Story 3 - Coherencia Cromática Integral en Componentes y Vistas (Priority: P2)

Como administrador que gestiona productos, inventario, colecciones, interesados o bitácoras de auditoría, quiero que todos los componentes visuales (tablas, formularios, tarjetas métricas, diálogos modales, menús desplegables, insignias de estado y notificaciones flotantes) mantengan una armonía estética rigurosa y proporciones de contraste legibles en ambos temas, para operar el sistema sin encontrar textos invisibles, botones desalineados cromáticamente o contenedores aislados con estilos rotos.

**Why this priority**: La tematización no es cosmética parcial; un solo formulario o tabla ilegible bloquea el trabajo administrativo y debilita la confianza en el sistema.

**Independent Test**: Puede validarse recorriendo cada una de las vistas administrativas (`/admin/dashboard`, `/admin/products`, `/admin/collections`, `/admin/inventory`, `/admin/leads`, `/admin/audit`, `/admin/login`) en ambos modos, confirmando que todos los textos, bordes, estados interactivos (*hover*, *focus*, *active*, *disabled*) y componentes de diálogo o alerta son plenamente legibles y consistentes.

**Acceptance Scenarios**:

1. **Given** una tabla de datos (como la lista de productos o movimientos de inventario) en Light Mode, **When** el operador visualiza cabeceras, filas alternadas, bordes y paginación, **Then** los textos se leen con contraste superior o igual al estándar de legibilidad (WCAG AA), las filas resaltan sutilmente en interacción y las insignias y etiquetas de estado muestran colores semánticos distinguibles sobre fondo claro.
2. **Given** un diálogo modal de confirmación o un formulario de edición abierto en cualquiera de los temas, **When** se despliega el elemento superpuesto (*overlay*), **Then** el fondo semitransparente atenúa la vista trasera con el matiz correspondiente al tema, la superficie del diálogo contrasta con nitidez y los campos de entrada de texto, selectores desplegables y áreas de texto multilínea tienen fondos, bordes y textos definidos por tokens acordes al tema activo.
3. **Given** la emisión de un mensaje emergente flotante o una alerta fija informativa, **When** se presenta una notificación de error, advertencia, información o éxito, **Then** el mensaje conserva su identidad semántica (rojo, ámbar, azul, verde) con contraste equilibrado tanto en Dark Mode como en Light Mode, sin perder nitidez en sus iconos ni en sus textos descriptivos.
4. **Given** la pantalla de autenticación administrativa (`/admin/login`), **When** se visualiza en Light Mode o Dark Mode, **Then** el control conmutador en la esquina superior derecha permite alternar entre temas directamente, y la tarjeta de inicio de sesión, los campos de credenciales, los botones de acción principal, el botón de modo demostración y los logotipos de marca se presentan alineados con el tema activo.

---

### User Story 4 - Accesibilidad Visual, Foco Claro y Respeto a Preferencias de Movimiento (Priority: P3)

Como operador que utiliza navegación por teclado, herramientas de asistencia o que presenta sensibilidad visual al movimiento, quiero que la alternancia entre temas sea instantánea (0 ms) sin animaciones graduales que provoquen parpadeos o sobrecargas de repintado, que el anillo de enfoque permanezca siempre nítido y que se respeten mis preferencias de accesibilidad, para operar la plataforma de manera segura, accesible y cómoda.

**Why this priority**: Asegura el cumplimiento de los estándares de accesibilidad universal (WCAG 2.1 AA) y la ergonomía de uso para jornadas operativas extensas.

**Independent Test**: Puede probarse activando en el sistema operativo la opción "Reducir movimiento" (*prefers-reduced-motion: reduce*) y comprobando que el cambio entre temas se ejecuta de forma instantánea sin transiciones animadas perceptibles; asimismo, puede comprobarse navegando con la tecla `Tab` en ambos temas y certificando que el contorno de foco es claramente visible en cada elemento interactivo.

**Acceptance Scenarios**:

1. **Given** que un operador conmuta el tema visual en cualquier vista, **When** se activa el control, **Then** el cambio cromático ocurre de manera instantánea (0 ms) sin transiciones CSS graduales ni efectos de desvanecimiento, respetando intrínsecamente las directivas de reducción de movimiento (*prefers-reduced-motion: reduce*) y evitando lag de repintado en tablas de datos.
2. **Given** que un operador navega utilizando exclusivamente el teclado en Light Mode, **When** sitúa el foco sobre botones, enlaces, campos de formulario o el control de tema, **Then** se proyecta un contorno de enfoque visible de alto contraste (mínimo 3:1 respecto a la superficie adyacente), sin ocultarse detrás de bordes ni desvanecerse.
3. **Given** cualquier estado de validación o alerta de error, **When** se señalan campos inválidos o fallos de operación, **Then** el sistema proporciona indicadores visuales adicionales (texto explicativo, iconos o bordes acentuados) y no depende exclusivamente de la variación de color para transmitir el significado.

---

### Edge Cases

- **¿Qué ocurre si el almacenamiento local del navegador está deshabilitado o restringido (modo incógnito estricto o políticas corporativas)?**
  El sistema debe capturar la excepción de acceso a almacenamiento de forma segura, permitir la alternancia de temas durante la sesión en memoria y no interrumpir la navegación ni arrojar errores no controlados en la consola.
- **¿Qué ocurre durante transiciones rápidas y repetitivas sobre el control de alternancia (múltiples clics seguidos)?**
  El sistema debe mantener la sincronización idempotente del estado visual y del control de interfaz, evitando desfases entre la clase del documento, el valor almacenado y la etiqueta visible del botón.
- **¿Qué ocurre con imágenes o logotipos que dependen del contraste del fondo (e.g., Isologo de ZAVEN)?**
  El sistema debe conmutar automáticamente entre la variante negativa (`isologo-negativo.svg`) para temas oscuros y la variante positiva (`isologo-positivo.svg`) para temas claros, o utilizar adaptación vectorial para garantizar legibilidad óptima sin bordes indeseados ni artefactos visuales.
- **¿Qué ocurre con componentes de terceros o elementos incrustados (e.g., selectores nativos del navegador, barras de desplazamiento)?**
  El sistema debe sincronizar la propiedad de color de esquema estándar (`color-scheme: dark` / `color-scheme: light`) a nivel raíz del documento para que los controles nativos del sistema operativo (scrollbars, calendarios, datalists) armonicen con el tema activo.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE ofrecer un tema oscuro (*Dark Mode*) que preserve la estética contemporánea, sobria e industrial de ZAVEN (basada en los colores estructurales Asfalto `#111110`/`#171717`, Marfil Cálido `#F3EEE5`, Concreto `#777770` y acentos Naranja Señal `#F4511E`).
- **FR-002**: El sistema DEBE ofrecer un tema claro (*Light Mode*) diseñado con superficies Marfil Cálido (`#F3EEE5`), papel y piedra, textos grafito de alta densidad (`#171715`), bordes en Concreto (`#777770` / `#CEC5B8`) y acentos Naranja Señal (`#F4511E`) que cumplan WCAG 2.1 AA.
- **FR-003**: El sistema DEBE proveer un control interactivo accesible en el sitio administrador para alternar entre Dark Mode y Light Mode de forma instantánea y sin recargar la página, operando como un conmutador binario directo de dos estados (Claro / Oscuro) mediante un solo clic o activación por teclado; este control DEBE ubicarse en la cabecera superior (`admin-header`) alineado a la derecha en todas las vistas autenticadas, y en la esquina superior derecha en la pantalla de autenticación (`/admin/login`).
- **FR-004**: El control de alternancia DEBE comunicar claramente la acción de destino mediante su icono y atributos semánticos: en Dark Mode DEBE exhibir un icono de Sol con atributo accesible descriptivo (`aria-label="Cambiar a modo claro"` o `title`), y en Light Mode DEBE exhibir un icono de Luna con atributo accesible descriptivo (`aria-label="Cambiar a modo oscuro"` o `title`).
- **FR-005**: El sistema DEBE persistir la preferencia de tema seleccionada por el usuario en almacenamiento persistente del navegador del lado cliente (`localStorage` bajo la clave `zaven_theme`), de modo que se conserve entre recargas, navegaciones y sesiones futuras, y DEBE sincronizar de manera reactiva en tiempo real cualquier cambio de tema entre todas las pestañas abiertas del navegador mediante la escucha del evento `storage`.
- **FR-006**: El sistema DEBE implementar una rutina de inicialización temprana en la cabecera del documento que lea y aplique el tema guardado antes del renderizado del contenido del cuerpo, evitando el parpadeo de tema incorrecto (*FOUC*).
- **FR-007**: Si no existe una preferencia de tema previamente guardada en el cliente, el sistema DEBE determinar el tema inicial consultando la preferencia de color del sistema operativo (`prefers-color-scheme`), utilizando como alternativa por defecto el Dark Mode institucional de ZAVEN; una vez que el usuario interactúa con el conmutador, la elección explícita (`dark` o `light`) se fija y prevalece sobre la preferencia del sistema operativo.
- **FR-008**: La arquitectura de estilos DEBE organizarse mediante una jerarquía centralizada de tokens semánticos (superficie base, superficies elevadas, textos, bordes, estados interactivos y feedback), desacoplando los componentes individuales de valores cromáticos hexadecimales fijos; queda explícitamente prohibida en los requisitos la duplicación de componentes completos de interfaz para soportar ambos temas cuando la variación deba resolverse mediante tokens de diseño.
- **FR-009**: Todos los componentes existentes del panel administrativo (incluyendo navegación lateral, encabezados, tablas, formularios, botones, tarjetas métricas, estados vacíos, diálogos modales, alertas y notificaciones toast) DEBEN consumir los tokens semánticos del sistema.
- **FR-010**: El sistema DEBE actualizar automáticamente los logotipos y recursos vectoriales dependientes de contraste (isologo negativo en Dark Mode, isologo positivo en Light Mode) en la barra lateral y en la pantalla de inicio de sesión.
- **FR-011**: El sistema DEBE sincronizar la directiva de esquema del navegador (`color-scheme: dark` o `color-scheme: light`) en el elemento raíz para alinear barras de desplazamiento y controles nativos del sistema operativo con el tema seleccionado.
- **FR-012**: El sistema DEBE asegurar un contraste de color mínimo de 4.5:1 para texto normal y 3:1 para texto grande y elementos de interfaz de usuario contra su superficie de fondo inmediata en ambos temas, conforme a WCAG 2.1 AA.
- **FR-013**: El sistema DEBE garantizar que todos los elementos interactivos cuenten con un indicador de foco visible y de alto contraste en ambos temas, accesible durante la navegación secuencial con teclado.
- **FR-014**: La alternancia entre temas DEBE ejecutarse mediante una conmutación instantánea (0 ms) sin transiciones animadas ni efectos graduales de desvanecimiento en CSS, optimizando el rendimiento de renderizado en vistas con tablas de datos complejas y respetando intrínsecamente la directiva de accesibilidad de reducción de movimiento (`prefers-reduced-motion: reduce`).
- **FR-015**: La alternancia de temas NO DEBE alterar los datos en sesión, el estado del modo demostración (`zaven_demo_*`), los campos de entrada activos ni emitir peticiones innecesarias a la API o servicios de backend.

### Out of Scope

- Modificaciones o conmutadores de tema en la landing page pública o vitrina de clientes (el sistema está acotado exclusivamente al panel administrativo `/admin/*`).
- Persistencia remota en base de datos PostgreSQL o sincronización mediante endpoints de API (la preferencia es 100% del lado cliente en `localStorage`).
- Creación de paletas personalizadas por el usuario o selectores libres de color (el sistema soporta exclusivamente Dark Mode institucional y Light Mode normado de ZAVEN).
- Soporte para temas adicionales de alto contraste independientes fuera del cumplimiento de WCAG 2.1 AA incorporado en ambos modos.

---

### Key Entities *(include if feature involves data)*

- **Tema Visual (Theme Preference)**:
  - Representa el estado de apariencia activo en el cliente.
  - Atributos clave:
    - `id`: Identificador canónico del tema (`'dark'` | `'light'`).
    - `label`: Etiqueta legible para usuarios y tecnologías de asistencia (e.g., "Modo Oscuro", "Modo Claro").
    - `icon`: Representación simbólica de la acción de destino (icono de Sol para transicionar a claro; icono de Luna para transicionar a oscuro).
    - `colorScheme`: Valor semántico para la propiedad estándar de hoja de estilo (`'dark'` o `'light'`).
- **Sistema de Tokens Semánticos (Theme Token Set)**:
  - Conjunto estructurado de variables de diseño que definen los roles cromáticos de la interfaz:
    - *Colores Estructurales de Identidad y Equivalencias Semánticas*: Los 4 colores estructurales obligatorios de la identidad ZAVEN se mapean a tokens semánticos en ambos modos: Asfalto (`#111110`/`#171717` mapea a `canvas-base`/`canvas-subtle` en Dark Mode y a `text-primary` en Light Mode), Marfil Cálido (`#F3EEE5` mapea a `text-primary` en Dark Mode y a `canvas-base`/`surface-card` en Light Mode), Naranja Señal (`#F4511E` mapea a `action-primary` en ambos modos) y Concreto (`#777770` mapea a `border-subtle`/`text-muted` en Dark Mode y a `border-divider`/`text-secondary` en Light Mode).
    - *Superficies*: Fondo base (`canvas-base`), fondo suave (`canvas-subtle`), superficie de tarjeta/panel (`surface-card`), superficie elevada/modal (`surface-overlay`).
    - *Textos*: Texto principal de alta legibilidad (`text-primary`), texto secundario/metadatos (`text-secondary`), texto atenuado (`text-muted`), texto invertido sobre acentos (`text-on-accent`).
    - *Bordes y separadores*: Borde sutil (`border-subtle`), borde divisorio (`border-divider`), borde de campos interactivos (`border-field`), borde con foco (`border-focus`).
    - *Acciones e interacción*: Para todos los niveles de botones (primario, secundario y contorno) y controles interactivos en ambos esquemas cromáticos, se especifican tokens para todos los estados interactivos: acción principal (`action-primary`), estado hover (`action-hover`), estado presionado/activo (`action-pressed`), estado inactivo/deshabilitado (`action-disabled`), foco accesible (`focus-ring`), superficie secundaria (`action-secondary-bg`), borde secundario (`action-secondary-border`), hover secundario (`action-secondary-hover`), deshabilitado secundario (`action-secondary-disabled`), texto sobre acción (`text-on-action`) y texto deshabilitado (`text-disabled`).
    - *Semántica de estado*: Éxito (`status-success` y fondo), Advertencia (`status-warning` y fondo), Error (`status-error` y fondo), Información (`status-info` y fondo).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El cambio de tema entre Dark Mode y Light Mode se completa y refleja en la interfaz de forma instantánea (< 16 ms sin parpadeos intermedios) desde la pulsación del control.
- **SC-002**: El 100% de las pantallas y componentes del panel administrativo (`/admin/dashboard`, `/admin/products`, `/admin/collections`, `/admin/inventory`, `/admin/leads`, `/admin/audit`, `/admin/login`) se presentan en el tema activo sin fragmentos ni elementos con estilos desalineados del tema opuesto.
- **SC-003**: Cero ocurrencias de parpadeo de tema incorrecto (*FOUC*) al recargar la página o navegar entre distintas rutas administrativas con una preferencia previamente establecida.
- **SC-004**: El 100% de las combinaciones de texto y fondo de la interfaz satisfacen o superan una relación de contraste cromático de 4.5:1 para texto estándar y 3:1 para texto de gran escala e indicadores esenciales de interfaz (WCAG 2.1 Nivel AA).
- **SC-005**: El 100% de los elementos interactivos en ambos temas presentan un indicador de enfoque visible con al menos 3:1 de contraste relativo respecto al fondo inmediato al ser navegados por teclado.
- **SC-006**: La preferencia de tema se retiene y restaura correctamente en el 100% de las recargas consecutivas de navegador y nuevas pestañas dentro del mismo contexto de usuario, y se sincroniza en menos de 50 milisegundos entre pestañas activas abiertas.
- **SC-007**: El 100% de las pruebas automatizadas existentes del proyecto continúan ejecutándose y aprobándose sin regresiones funcionales ni roturas de contratos de interfaz.

---

## Assumptions

- **A-001**: La preferencia de tema es un ajuste individual del entorno de trabajo del operador del backoffice, por lo que su almacenamiento en el cliente (almacenamiento local del navegador) es el mecanismo apropiado, sin requerir persistencia obligatoria en base de datos PostgreSQL ni sincronización obligatoria por API.
- **A-002**: El sitio administrativo de ZAVEN opera principalmente en navegadores web modernos (Chrome, Firefox, Safari, Edge) con soporte nativo completo para variables CSS (`custom properties`), eventos DOM y la API `matchMedia`.
- **A-003**: Los colores de identidad esenciales de ZAVEN (Naranja Señal `#F4511E`, Marfil Cálido `#F3EEE5` y Asfalto/Carbón `#111110` / `#171717`) continúan siendo los pilares de la marca, siendo preservados en ambos temas con los ajustes necesarios de contraste y legibilidad.
- **A-004**: El panel administrativo mantendrá su estructura semántica y componentes modulares existentes (tarjetas, tablas, formularios, modales y botones), refactorizando sus estilos hacia tokens semánticos en lugar de reescribir los componentes desde cero.
- **A-005**: Cuando un usuario no tenga una preferencia explícita registrada, el comportamiento estándar consultará `prefers-color-scheme`; si el sistema del usuario está en modo oscuro o no emite preferencia, se aplicará Dark Mode como valor predeterminado institucional de ZAVEN.
