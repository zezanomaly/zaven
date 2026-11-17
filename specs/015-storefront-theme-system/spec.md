# Feature Specification: Sistema de Temas Claro y Oscuro para el Storefront

**Feature Branch**: `015-storefront-theme-system`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "Requiero que el Storefront incorpore un sistema de tema claro (Light Mode) y tema oscuro (Dark Mode), siguiendo el mismo principio de funcionamiento que actualmente está implementado en el Sitio Administrador. El objetivo es garantizar una experiencia visual consistente entre ambas interfaces, permitiendo que los usuarios alternen entre los dos temas sin afectar la identidad visual de la marca ni la legibilidad de los contenidos."

## Clarifications

### Session 2026-10-30

- Q: ¿Cómo debe estructurarse la implementación de componentes y vistas del Storefront para soportar ambos temas sin duplicar código? (FR-015, CHK004) → A: Queda terminantemente prohibido duplicar componentes, vistas o layouts del Storefront para implementar temas; la variación cromática DEBE gestionarse exclusivamente mediante tokens semánticos CSS y el atributo `data-theme`, reutilizando una única implementación de cada componente.
- Q: ¿Qué requisitos visuales y estados debe contemplar el formulario de captación de interesados (`LeadCaptureForm`) en ambos modos? (FR-013, CHK020) → A: El formulario `LeadCaptureForm` debe ser 100% tematizable en Dark Mode y Light Mode, aplicando tokens semánticos específicos para campos de texto (`--color-surface-sunken`), bordes (`--color-field-border`), textos ingresados (`--color-text-primary`), marcadores de posición (`--color-text-muted`), textos de ayuda (`--color-text-secondary`), estados de foco/error/éxito (`--color-field-border-focus`, `--color-error`, `--color-success`) y alertas de respuesta con retroalimentación multimodal.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Alternancia Dinámica de Tema en el Storefront (Priority: P1)

Como visitante o cliente potencial del Storefront de ZAVEN, quiero conmutar entre el modo oscuro (*Dark Mode*) y el modo claro (*Light Mode*) mediante un control interactivo accesible desde la navegación principal y el pie de página, para adaptar la lectura del catálogo a mis condiciones de iluminación ambiental de forma instantánea y sin recargar la página.

**Why this priority**: Es la funcionalidad nuclear solicitada. Sin un control de conmutación intuitivo y accesible en la interfaz pública, los visitantes no pueden alternar entre ambos modos ni beneficiarse de la ergonomía visual.

**Independent Test**: Puede validarse de forma autónoma abriendo cualquier página del Storefront (inicio, catálogo, producto, nosotros, contacto, etc.), haciendo clic o activando con el teclado el botón conmutador de tema en la barra de navegación superior o en el menú móvil, y comprobando que todos los elementos visuales de la vista actual (fondos, tipografía, tarjetas, botones, modales y bordes) conmutan instantáneamente al tema opuesto sin recargar el navegador ni perder el estado de la página.

**Acceptance Scenarios**:

1. **Given** que un visitante se encuentra navegando en el Storefront en Dark Mode, **When** pulsa el control conmutador de tema en el encabezado (`Header`) o en el menú móvil, **Then** la interfaz completa transmuta inmediatamente al tema Light Mode, aplicando lienzos claros, textos de alto contraste, bordes ajustados y el isologo positivo de la marca, actualizando la etiqueta accesible y el icono del conmutador a "Cambiar a modo oscuro".
2. **Given** que el Storefront se encuentra visualizándose en Light Mode, **When** el visitante vuelve a activar el control conmutador, **Then** la interfaz regresa de forma inmediata al Dark Mode institucional de ZAVEN, restableciendo los fondos asfalto, textos marfil y el isologo negativo, actualizando el icono del conmutador a "Cambiar a modo claro".
3. **Given** un usuario que navega mediante teclado (`Tab`, `Enter`, `Espacio`) o mediante lectores de pantalla, **When** enfoca el botón conmutador de tema, **Then** el control presenta un indicador de foco visible nítido, un área táctil mínima de 44x44 px, y expone su nombre y estado accesible descriptivo indicando la acción resultante.

---

### User Story 2 - Carga Anti-FOUC, Persistencia y Sincronización Multi-Pestaña (Priority: P1)

Como usuario recurrente de ZAVEN, quiero que el Storefront recuerde mi preferencia de tema entre visitas y navegaciones, que aplique mi elección desde el primer fotograma sin destellos molestos (*Flash of Unstyled/Incorrect Theme* - FOUC), y que detecte la preferencia de mi sistema operativo si no he guardado una elección previa.

**Why this priority**: El parpadeo visual al navegar entre páginas o recargar degrada severamente la experiencia de compra y genera fatiga visual. La persistencia y el respeto al sistema operativo son indispensables para una experiencia premium y profesional.

**Independent Test**: Puede validarse seleccionando Light Mode en el Storefront, cerrando la pestaña o recargando forzadamente el navegador, y comprobando que el contenido se renderiza directamente en Light Mode sin mostrar ni por un milisegundo el fondo oscuro inicial. Asimismo, puede validarse en múltiples pestañas abiertas simultáneamente comprobando la sincronización en tiempo real.

**Acceptance Scenarios**:

1. **Given** que un visitante seleccionó el tema claro en el Storefront, **When** recarga la página o navega a otra sección (ej. de Inicio a Ficha de Producto), **Then** la página se presenta en tema claro desde el primer ciclo de renderizado, sin parpadeos luminosos ni transiciones descoordinadas.
2. **Given** un usuario nuevo sin preferencia previa guardada que visita el Storefront con un sistema operativo configurado en esquema claro (`prefers-color-scheme: light`), **When** accede por primera vez al sitio, **Then** el Storefront detecta la preferencia del sistema y se inicializa automáticamente en Light Mode.
3. **Given** un usuario nuevo sin preferencia previa en un sistema operativo configurado en esquema oscuro o sin preferencia definida, **When** ingresa al Storefront, **Then** el sistema se inicializa de forma predeterminada en el Dark Mode institucional de ZAVEN.
4. **Given** un usuario que tiene dos o más pestañas del Storefront abiertas simultáneamente, **When** conmuta el tema en una de las pestañas, **Then** las demás pestañas abiertas sincronizan y reflejan el nuevo tema visual de forma inmediata y automática sin requerir recarga manual.
5. **Given** un usuario navegando en modo incógnito estricto o con almacenamiento local deshabilitado por directivas del navegador, **When** utiliza el Storefront y conmuta el tema, **Then** el sitio opera con normalidad aplicando el cambio de tema en memoria sin arrojar excepciones bloqueantes de JavaScript (`SecurityError`).

---

### User Story 3 - Coherencia Cromática e Identidad de Marca Corporativa en Ambos Modos (Priority: P2)

Como director de marca y cliente de ZAVEN, quiero que tanto el tema claro como el tema oscuro respeten estrictamente la paleta cromática corporativa (Asfalto `#171717`, Marfil `#F1ECE4`, Naranja Señal `#EF4B23`, Concreto `#777770`) y presenten una jerarquía visual equilibrada y elegante en todo el catálogo público, para mantener la autenticidad e identidad vanguardista de la marca en cualquier modo de visualización.

**Why this priority**: La tematización no debe ser una inversión mecánica de colores. Debe proyectar sofisticación editorial tanto en superficies oscuras de alto impacto como en superficies claras refinadas, preservando el papel distintivo del Naranja Señal y la tipografía Montserrat.

**Independent Test**: Puede validarse inspeccionando visual y programáticamente las cabeceras, pies de página, galerías, tarjetas de producto, filtros y titulares en ambos modos, certificando que no existan colores arbitrarios hardcodeados y que se empleen sistemáticamente los tokens semánticos correspondientes a cada modo.

**Acceptance Scenarios**:

1. **Given** la visualización del encabezado y logotipo corporativo de ZAVEN, **When** se conmuta entre Dark Mode y Light Mode, **Then** en Dark Mode se despliega el logotipo en tono Marfil / isologo negativo sobre superficie Asfalto, y en Light Mode se despliega en tono Asfalto / isologo positivo sobre superficie Marfil clara, conservando el acento geométrico Naranja Señal.
2. **Given** el catálogo de colecciones y prendas en el Storefront (`/`, `/colecciones`, `/productos/[slug]`), **When** se visualiza en Light Mode o Dark Mode, **Then** los fondos de tarjetas de producto, insignias, selectores de talla/color y divisores adoptan tonalidades Marfil y neutros cálidos con bordes sutiles en modo claro y asfalto profundo en modo oscuro, aplicando la jerarquía de elevación de 5 niveles (lienzo base, lienzo sutil, tarjeta, contenedor hundido y superposición de diálogo) de modo que cada contenedor anidado utilice un nivel de superficie diferenciado al de su contenedor padre para prevenir colisiones de contraste, los textos principales conservan legibilidad en Asfalto profundo en modo claro y Marfil en modo oscuro, y los botones de acción primarios (CTA) mantienen el Naranja Señal con alto contraste sobre la superficie activa.
3. **Given** un elemento interactivo (enlace, tarjeta, control de formulario, selector de variantes o botón) en cualquier modo, **When** el usuario realiza *hover*, *focus*, *active* o cuando el elemento se encuentra deshabilitado (*disabled* por falta de existencias, validación pendiente o acción no disponible), **Then** los cambios de estado visual emplean las variantes semánticas previstas para dicho modo (como atenuaciones controladas o realces naranjas en interacción; o tokens semánticos de desactivación `--color-action-disabled`, `--color-text-muted`, supresión de interacción del puntero e inhibición de foco en estado deshabilitado), sin producir contrastes empastados ni bordes invisibles.

---

### User Story 4 - Cobertura Integral en Formularios, Modales y Páginas Informativas (Priority: P2)

Como usuario que interactúa con la experiencia pública completa de ZAVEN, quiero que todas las páginas informativas (Nosotros, Contacto, Preguntas Frecuentes, Políticas Legales, Confirmación y Error 404), así como los diálogos emergentes (Guía de tallas, Zoom de arte) y formularios de captación de leads, se adapten armónicamente al tema seleccionado sin inconsistencias visuales ni secciones abandonadas con estilos oscuros forzados.

**Why this priority**: Un solo modal, formulario o página legal con estilos hardcodeados rompe la inmersión del usuario, genera desconfianza y perjudica las conversiones de venta asistida y captación de clientes.

**Independent Test**: Puede validarse abriendo sucesivamente `/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`, `/confirmar`, `/404`, el modal de guía de tallas y el modal de zoom de arte en Light Mode, certificando que cada pantalla, campo de formulario, botón y panel de texto se presente con fondos, bordes y textos coherentes con el tema activo.

**Acceptance Scenarios**:

1. **Given** el formulario de captación de leads (`LeadCaptureForm`), **When** se visualiza e interactúa en Light Mode o Dark Mode, **Then** los campos de entrada de texto presentan fondo con bordes definidos según la superficie activa, el texto digitado y los marcadores de posición (*placeholders*) son claramente legibles, los textos de ayuda (*helper texts*) mantienen contraste y visibilidad sobre el fondo, los estados de interacción (foco, error, éxito) aplican sus tokens semánticos correspondientes y las alertas de validación o confirmación proporcionan retroalimentación multimodal combinando color semántico con iconografía representativa y texto explícito de estado (o borde estructural diferenciado), garantizando en cumplimiento de WCAG 2.2 AA (1.4.1) que la comunicación de éxito, error o advertencia no dependa exclusivamente del color en ambos modos.
2. **Given** la apertura de los modales de Guía de Tallas (`SizeChartModal`) o Zoom de Arte (`ArtZoomModal`), **When** se despliegan en Light Mode, **Then** las tablas de medidas, cabeceras, botones de cierre y textos descriptivos se presentan con excelente legibilidad sobre fondos claros, mientras que el telón de fondo (*backdrop*) atenúa la vista subyacente de manera equilibrada.
3. **Given** las páginas informativas y de soporte (`/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`), **When** se visualizan en Light Mode, **Then** los bloques editoriales, tarjetas de información, listas de preguntas y respuestas, y textos legales se visualizan sobre lienzos claros con tipografía Asfalto de alto contraste.

---

### User Story 5 - Accesibilidad Visual y Conformidad WCAG 2.2 AA (Priority: P3)

Como usuario con diversidad funcional visual o sensibilidad a la luz, quiero que tanto el modo claro como el modo oscuro cumplan estrictamente los estándares de accesibilidad visual WCAG 2.2 nivel AA, ofreciendo ratios de contraste certificados, indicadores de foco inequívocos y respuesta inmediata sin animaciones parpadeantes agresivas.

**Why this priority**: La accesibilidad es un compromiso de calidad y una obligación en la constitución de ZAVEN para garantizar una experiencia inclusiva a todos los usuarios.

**Independent Test**: Puede validarse ejecutando auditorías de accesibilidad en todas las páginas del Storefront en ambos modos, comprobando que los contrastes de texto normal superen 4.5:1, los textos grandes/títulos y componentes de interfaz superen 3:1, que todos los botones tengan al menos 44px de área táctil y que el foco por teclado sea claramente visible.

**Acceptance Scenarios**:

1. **Given** cualquier texto o elemento informativo del Storefront en Dark Mode o Light Mode, **When** se evalúa su ratio de contraste cromático frente a su fondo contenedor, **Then** el ratio de contraste es igual o superior a 4.5:1 para texto estándar y a 3:1 para encabezados grandes y elementos gráficos interactivos (cumplimiento WCAG 2.2 AA).
2. **Given** un usuario que navega con teclado a través de enlaces, botones y campos de formulario en cualquiera de los temas, **When** un elemento recibe foco, **Then** se proyecta un contorno de foco de alto contraste (`outline: 2px solid var(--color-focus); outline-offset: 2px;`) distinguible contra el fondo activo.
3. **Given** la conmutación de tema en el Storefront, **When** el usuario activa el botón, **Then** la conmutación se realiza de forma directa sin transiciones CSS lentas o parpadeos agresivos que puedan desencadenar molestias en usuarios sensibles al movimiento.

---

### Edge Cases

- **Entornos con almacenamiento local restringido o bloqueado**: Cuando el usuario navega en modo privado estricto, o el navegador bloquea cookies y almacenamiento de terceros arrojando `SecurityError`, el sistema debe capturar la excepción y aplicar el tema en el DOM en memoria sin interrumpir la navegación ni lanzar errores a la consola.
- **Cambio en vivo de la preferencia del sistema operativo**: Si el usuario no ha fijado explícitamente una preferencia en la tienda y cambia la configuración de apariencia de su sistema operativo mientras el Storefront está abierto, el sistema debe responder adaptando el tema de forma transparente.
- **Navegación entre múltiples pestañas y sincronización en tiempo real**: Si un usuario tiene abiertas varias pestañas del catálogo y conmuta de tema en una de ellas, el evento de sincronización debe propagar el cambio a todas las pestañas sin recargar ninguna ni generar bucles de actualización.
- **Caché agresiva o conexiones lentas**: El script anti-FOUC debe ubicarse de manera síncrona en la cabecera `<head>` de la plantilla pública antes de la carga y análisis del cuerpo del documento, asegurando que el atributo de tema esté fijado en el elemento raíz antes del primer pintado.
- **Componentes con renderizado condicional o apertura dinámica**: Modales, menús móviles y mensajes de estado que se insertan o hacen visibles tras la carga inicial deben heredar automáticamente las variables semánticas del tema activo sin requerir reinicializaciones individuales.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El Storefront DEBE ofrecer soporte nativo para dos temas visuales completos y equilibrados: Dark Mode (modo por defecto de la marca) y Light Mode.
- **FR-002**: El Storefront DEBE incorporar un control conmutador interactivo de tema en la barra de navegación superior (`Header`), en el menú móvil desplegable y en el pie de página (`Footer`), permitiendo alternar entre ambos modos con un solo clic o interacción de teclado.
- **FR-003**: El control conmutador de tema DEBE disponer de un área táctil mínima de 44x44 px (`--min-touch-target`), presentar estados `:hover` y `:focus-visible` diferenciados, y actualizar dinámicamente su atributo accesible `aria-label` y `title` ("Cambiar a modo claro" en Dark Mode y "Cambiar a modo oscuro" en Light Mode).
- **FR-004**: La conmutación entre temas DEBE ejecutarse de forma inmediata (0 ms) en el cliente mediante la modificación del atributo `data-theme` y la propiedad `style.colorScheme` en el elemento raíz `<html>`, sin recargar la página ni perder el estado de navegación.
- **FR-005**: La preferencia de tema del usuario DEBE persistir localmente en el navegador utilizando la clave unificada `zaven_theme` en `localStorage`, compartiendo de forma armónica la preferencia establecida en el Sitio Administrador o en visitas anteriores.
- **FR-006**: El Storefront DEBE incluir un mecanismo de inicialización temprano en el encabezado del documento antes del renderizado de la interfaz, evitando cualquier destello de tema incorrecto (*FOUC*).
- **FR-007**: Si el usuario no cuenta con una preferencia guardada en `localStorage`, el sistema DEBE detectar y respetar la preferencia del sistema operativo (`prefers-color-scheme: light`); en caso de preferencia oscura o indeterminada, DEBE inicializar en el Dark Mode institucional.
- **FR-008**: El sistema DEBE sincronizar automáticamente el tema activo entre múltiples pestañas abiertas del Storefront en tiempo real a través del evento de ventana `storage`.
- **FR-009**: Ambos temas DEBEN construirse exclusivamente a partir de la paleta corporativa oficial: Asfalto (`#171717`), Marfil (`#F1ECE4`), Naranja Señal (`#EF4B23`) y Concreto (`#777770`), canalizada a través del sistema de tokens semánticos modulares (`_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`).
- **FR-010**: Queda estrictamente PROHIBIDO el uso de colores hexadecimales o variables primitivas fijas hardcodeadas en componentes o páginas del Storefront para fondos, textos, bordes o estados interactivos; todos DEBEN utilizar tokens semánticos (ej. `--color-canvas-base`, `--color-canvas-subtle`, `--color-surface-card`, `--color-text-primary`, `--color-text-secondary`, `--color-border-subtle`, `--color-action`, etc.).
- **FR-011**: El logotipo corporativo y el isotipo de la marca en el encabezado y pie de página DEBEN adaptarse automáticamente al tema activo, utilizando el isologo negativo / texto marfil en Dark Mode, y el isologo positivo / texto asfalto en Light Mode, manteniendo siempre el destello diagonal Naranja Señal.
- **FR-012**: La totalidad de las páginas públicas del Storefront DEBEN adaptarse y validarse en ambos temas:
  - Página de Inicio (`/`)
  - Catálogo de Colecciones (`/colecciones`)
  - Detalle / Ficha de Producto (`/productos/[slug]`)
  - Quiénes Somos / Nosotros (`/nosotros`)
  - Contacto (`/contacto`)
  - Preguntas Frecuentes (`/preguntas-frecuentes`)
  - Política de Privacidad (`/politica-de-privacidad`)
  - Términos y Condiciones (`/terminos-y-condiciones`)
  - Confirmación de Suscripción (`/confirmar`)
  - Error 404 (`/404`)
- **FR-013**: La totalidad de los componentes públicos interactivos DEBEN presentar estilos semánticos y contrastes óptimos en ambos temas:
  - Cabecera y barra de navegación
  - Pie de página institucional
  - Sección de bienvenida principal (*Hero*)
  - Tarjetas de presentación de producto
  - Galería visual de lanzamientos (*Drop Gallery*)
  - Pilares de anatomía y valores de marca
  - Barra de filtrado y ordenamiento de catálogo
  - Formulario de captación de clientes interesados (`LeadCaptureForm`): componente 100% tematizable en Dark Mode y Light Mode, con tokens semánticos definidos para superficies de campos (`--color-surface-sunken`), bordes (`--color-field-border`), textos ingresados (`--color-text-primary`), marcadores de posición (`--color-text-muted`), textos de ayuda (*helper texts*) (`--color-text-secondary`), estados de foco (`--color-field-border-focus`), error (`--color-error`), éxito (`--color-success`) y alertas de respuesta con retroalimentación multimodal
  - Tarjetas de colecciones en preparación
  - Selector interactivo de variantes (tallas y colores)
  - Diálogo modal de guía de tallas y medidas
  - Diálogo modal de ampliación de arte e ilustraciones
- **FR-014**: Todos los textos, encabezados, botones, tarjetas e indicadores interactivos en ambos modos DEBEN satisfacer los criterios de contraste de la norma WCAG 2.2 nivel AA (mínimo 4.5:1 para texto normal y 3:1 para texto grande y componentes de interfaz gráfica).
- **FR-015**: La implementación del sistema de temas en el Storefront DEBE reutilizar el controlador de temas y la arquitectura modular de tokens de diseño existentes en la plataforma, sin duplicar lógica ni bifurcar claves de almacenamiento. Queda terminantemente PROHIBIDO duplicar componentes, vistas o layouts del Storefront para implementar temas; la variación cromática DEBE gestionarse exclusivamente mediante tokens semánticos CSS y el atributo `data-theme`, reutilizando una única implementación de cada componente.
- **FR-016**: La introducción del sistema de temas en el Storefront NO DEBE causar ninguna regresión funcional ni estética en el Sitio Administrador ni alterar los flujos de gestión existentes.
- **FR-017**: En estricto cumplimiento del criterio de accesibilidad WCAG 2.2 AA (1.4.1 Uso del Color), toda comunicación visual de estado (éxito, error, advertencia o información) y toda alerta interactiva en el Storefront (formularios de captación, diálogos modales, insignias de estado y notificaciones emergentes) DEBE implementar retroalimentación multimodal combinando color semántico con iconografía descriptiva y texto explícito (o variación de borde estructural diferenciada), quedando terminantemente PROHIBIDO transmitir estados o validar campos basándose únicamente en cambios cromáticos.
- **FR-018**: La arquitectura de superficies del Storefront DEBE estructurarse formalmente mediante una jerarquía de elevación de 5 niveles semánticos: lienzo base (`--color-canvas-base`), lienzo sutil (`--color-canvas-subtle`), tarjeta (`--color-surface-card`), superficie hundida (`--color-surface-sunken`) y superposición modal (`--color-surface-overlay`). Todo contenedor anidado o elemento superpuesto DEBE utilizar un token de superficie de nivel diferente al de su contenedor padre inmediato, asegurando la prevención de colisiones cromáticas y un contraste relativo óptimo en ambos temas.
- **FR-019**: Todos los elementos interactivos del Storefront (botones de llamada a la acción, selectores de variantes de talla/color, controles de formulario y enlaces) DEBEN contemplar explícitamente el estado deshabilitado (`disabled`), aplicando los tokens semánticos correspondientes (`--color-action-disabled`, `--color-text-muted`, `--color-border-subtle`), supresión de interacción del puntero (`pointer-events: none` o `cursor: not-allowed`), anulación de respuesta visual a `:hover` y `:active`, y exclusión de la navegación por teclado (`tabindex="-1"` o propiedad `disabled`), manteniendo suficiente legibilidad sin generar falsas expectativas de interacción en ambos temas.

### Key Entities

- **Preferencia de Tema (Theme Preference)**: Representa la elección visual activa del usuario (`'dark'` o `'light'`). Se persiste en el almacenamiento local del cliente (`zaven_theme`), se sincroniza entre contextos de ejecución mediante eventos de almacenamiento y define la presentación de todas las interfaces del sistema.
- **Modo Cromático (Theme Mode)**: Estado binario tipado (`ThemeMode = 'dark' | 'light'`) que gobierna la asignación del tema visual y esquema de color en la interfaz de usuario.
- **Token Semántico Dinámico (Semantic Token)**: Variable de diseño que desacopla el rol visual del elemento (lienzo, tarjeta, texto primario, borde, acción) de su valor de color específico, resolviéndose en tiempo de ejecución según el tema activo.
- **Jerarquía de Elevación de Superficies Semánticas (Surface Elevation Hierarchy)**: Estructura formal de 5 niveles que previene colisiones cromáticas y define el contraste espacial entre contenedores en ambos temas:
  1. *Lienzo Base (`--color-canvas-base`)*: Fondo estructural principal de la página.
  2. *Lienzo Sutil (`--color-canvas-subtle`)*: Secciones alternadas o bandas de contraste secundario.
  3. *Superficie de Tarjeta (`--color-surface-card`)*: Contenedores elevados para fichas de producto, tarjetas de colecciones y bloques de contenido.
  4. *Superficie Hundida (`--color-surface-sunken`)*: Superficies encastradas de menor jerarquía visual, como campos de entrada de texto (`inputs`) o contenedores empotrados.
  5. *Superficie de Superposición (`--color-surface-overlay`)*: Capa superior de elevación destinada a diálogos modales (guía de tallas, zoom de arte), menús móviles desplegables y paneles emergentes.
  *Regla de Anidación*: Todo contenedor hijo o superpuesto DEBE utilizar un nivel semántico diferente al de su contenedor padre para garantizar contraste perceptible y jerarquía visual nítida en Light Mode y Dark Mode.
- **Estado Deshabilitado Semántico (Semantic Disabled State)**: Estado inactivo que inhabilita funcionalmente el elemento interactivo (bloqueo de eventos de puntero `pointer-events: none` y exclusión de foco con `tabindex="-1"` o atributo `disabled`), aplicando tokens de contraste atenuado (`--color-action-disabled`, `--color-text-muted`, `--color-border-subtle`) sin respuesta visual a *hover* o *active*.
- **Retroalimentación Multimodal (Multimodal Feedback)**: Principio de accesibilidad (WCAG 2.2 AA / 1.4.1) por el cual ninguna señal de estado (éxito, error, alerta, información) se transmite únicamente mediante variaciones cromáticas, exigiendo siempre la combinación redundante de color semántico + iconografía descriptiva + texto o contorno estructural diferenciado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las páginas y componentes del Storefront conmutan de tema visual de forma instantánea (< 50 ms) y sin recargas de página cuando el usuario interactúa con el conmutador.
- **SC-002**: 0 ms de parpadeo perceptible de tema incorrecto (*Zero FOUC*) constatado en el 100% de las recargas y navegaciones directas a páginas del Storefront.
- **SC-003**: 100% de retención de la preferencia del usuario en recargas de página y nuevas sesiones de navegación cuando el almacenamiento local esté disponible.
- **SC-004**: 100% de las páginas públicas del Storefront superan una auditoría de accesibilidad WCAG 2.2 AA en ratios de contraste cromático tanto en Light Mode como en Dark Mode.
- **SC-005**: 0 apariciones de colores cromáticos hardcodeados incompatibles o variables fijas primitivas en los estilos de los componentes públicos del Storefront.
- **SC-006**: 100% de las suites de pruebas automatizadas de interfaz aprobadas en verde, incluyendo la cobertura de conmutación, persistencia y accesibilidad del tema.
- **SC-007**: 0 regresiones detectadas en las vistas del Sitio Administrador, conservando intacto su esquema de tematización y operación.

## Assumptions

- **Clave compartida de persistencia**: Se utiliza la misma clave de almacenamiento `zaven_theme` en `localStorage` tanto para el Storefront como para el Sitio Administrador, permitiendo una experiencia unificada y continua para aquellos usuarios que interactúen con ambos módulos en el mismo navegador.
- **Tema por defecto institucional**: Ante la ausencia de preferencia explícita y cuando el sistema operativo no indique `prefers-color-scheme: light`, la plataforma se inicializará en `dark`, alineado con la identidad editorial nocturna de ZAVEN.
- **Reutilización del conmutador de tema**: El componente de alternancia de tema del Storefront podrá basarse en el patrón probado de `ThemeToggle.astro` del administrador, adaptando su estilo y colocación para armonizar con el encabezado público, el cajón de menú móvil y el pie de página.
- **Transición instantánea**: Se prioriza una conmutación instantánea (0 ms) sin transiciones CSS graduales que provoquen repintados pesados o desenfoques en elementos gráficos densos, en concordancia con la decisión adoptada en la especificación del Administrador (specs/004-admin-theme-system).
