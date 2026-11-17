# Feature Specification: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Feature Branch**: `032-hero-theme-backgrounds`

**Created**: 2026-11-16

**Status**: Ready for Planning

**Input**: User description: "Historia de usuario: Gestión independiente de imágenes de fondo del HERO por tema (light/dark). Título: Configurar imágenes de fondo diferenciadas para el HERO del storefront según el tema visual activo. Como administrador del sitio, quiero poder subir y gestionar por separado una imagen de fondo para el HERO de la pantalla INICIO del storefront en modo light y otra en modo dark, para que la experiencia visual sea coherente con el tema seleccionado por el usuario sin depender de despliegues de código."

## Clarifications

### Session 2026-11-16

- Q: ¿Cuáles deben ser los límites dimensionales máximos permitidos y la resolución de referencia para las imágenes de fondo del HERO? (FR-003) → A: Límites duros según ADR-0007 (máx. 8192×8192 px, área máx. de 32 MP / 33,554,432 px, tamaño máx. de 10 MB en subida directa) y resolución óptima recomendada de 1920×1080 px (relación de aspecto 16:9).
- Q: ¿Qué política de seguridad y sanitización debe exigirse para prevenir inyección de scripts y archivos políglotas al subir imágenes vectoriales SVG? (CHK027) → A: Desinfección estricta de archivos SVG con eliminación obligatoria de etiquetas <script>, manejadores de eventos en línea (on*), elementos <foreignObject>, y rechazo categórico de archivos políglotas o con scripts incrustados según el principio constitucional de seguridad (Constitución §IV).
- Q: ¿Qué tipo de transición visual debe aplicarse al conmutar la imagen de fondo del HERO al cambiar de tema en tiempo de ejecución? (FR-008) → A: Transición gradual suave de opacidad mediante fundido cruzado (crossfade de 300 ms) con precarga de activos en segundo plano, respetando la directiva de accesibilidad prefers-reduced-motion (en cuyo caso la conmutación será instantánea a 0 ms).
- Q: ¿Cómo deben provisionarse y asegurarse los activos estáticos de fondo por defecto del HERO en el repositorio? (FR-006) → A: Provisionar en el repositorio dentro de frontend/public/images/hero/ dos activos estáticos WebP optimizados de alta fidelidad (hero-bg-default-light.webp y hero-bg-default-dark.webp) durante la fase inicial de configuración para garantizar disponibilidad inmediata sin dependencias externas ni errores 404.
- Q: ¿Cómo debe estructurarse la interfaz de selección de imágenes en el panel administrativo para garantizar reutilización de componentes y consistencia de experiencia? (FR-002) → A: Reutilizar directamente el componente existente MediaModal.astro conectándolo a los selectores independientes de fondo Light y Dark, garantizando consistencia en la exploración de activos de zaven.media_assets y subida directa sin duplicar componentes de diálogo.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configuración y Gestión de Fondos Diferenciados en Administración (Priority: P1)

Como administrador del sitio, quiero configurar de forma independiente una imagen de fondo para el HERO en modo light y otra en modo dark desde la interfaz de administración, pudiendo subir archivos desde mi equipo o seleccionarlos desde la biblioteca de medios existente, con previsualización inmediata y persistencia confiable, para que la ambientación gráfica del storefront sea coherente con ambos temas visuales sin depender de despliegues de código.

**Why this priority**: Es la funcionalidad central que otorga autonomía al equipo de contenido y diseño, permitiendo personalizar la atmósfera visual del inicio del storefront para cada modo cromático sin intervención de desarrolladores.

**Independent Test**: Puede probarse de forma completamente autónoma en el panel administrativo asignando una imagen para el fondo en modo claro y otra para modo oscuro, guardando los cambios, recargando la interfaz y constatando que ambos campos conservan de manera persistente sus respectivas imágenes y estados.

**Acceptance Scenarios**:

1. **Given** un administrador autenticado en la sección de configuración del HERO del storefront, **When** visualiza el formulario de edición, **Then** dispone de dos campos de selección claramente diferenciados e independientes: uno para la "Imagen de Fondo (Modo Light)" y otro para la "Imagen de Fondo (Modo Dark)".
2. **Given** cualquiera de los campos de imagen de fondo, **When** el administrador interactúa con el campo, **Then** el sistema le permite tanto cargar un archivo local desde su dispositivo como seleccionar una imagen previamente almacenada en la biblioteca de medios.
3. **Given** que el administrador selecciona o sube una imagen válida para cualquiera de los dos temas, **When** se procesa la selección, **Then** la interfaz muestra una previsualización inmediata de la imagen seleccionada sobre el fondo contrastante correspondiente antes de guardar.
4. **Given** ambas imágenes asignadas y previsualizadas, **When** el administrador ejecuta la acción de guardar cambios, **Then** el sistema persiste los identificadores y URLs de ambas imágenes asociándolas a sus respectivos modos (light y dark).
5. **Given** un intento de subir un archivo no admitido, que exceda el tamaño (10 MB), sobrepase las dimensiones máximas (8192×8192 px / 32 MP) o sea un archivo políglota/SVG con scripts incrustados, **When** se procesa la carga, **Then** el sistema rechaza el archivo de inmediato de forma atómica, muestra un mensaje descriptivo de validación de seguridad y mantiene intacta la imagen previa.

---

### User Story 2 - Entrega Eficiente de Activos de Fondo al Storefront (Priority: P1)

Como visitante o cliente del storefront, quiero que la plataforma reciba simultáneamente las referencias de ambas imágenes de fondo (light y dark) en la carga inicial de datos de la página INICIO, para que cualquier cambio de tema se ejecute de manera instantánea sin realizar peticiones de red adicionales ni producir bloqueos visuales.

**Why this priority**: La agilidad en la navegación y la percepción de fluidez durante la conmutación de temas son indispensables para una experiencia moderna de comercio electrónico; requerir llamadas a la red durante el cambio de tema degradaría la interactividad del usuario.

**Independent Test**: Puede verificarse consultando la API pública del storefront y comprobando que la respuesta de datos para el HERO incluye concurrentemente las URLs de ambas imágenes (o sus valores por defecto si no han sido configuradas).

**Acceptance Scenarios**:

1. **Given** una solicitud pública de contenido para la pantalla INICIO, **When** la API resuelve la sección HERO, **Then** la respuesta contiene en una sola carga las URLs válidas para la imagen de fondo en modo light y para la imagen de fondo en modo dark.
2. **Given** que el administrador no ha configurado una imagen de fondo para un tema específico (o para ninguno de los dos), **When** la API pública genera la respuesta, **Then** asigna de forma automática la URL de la imagen predeterminada del sistema definida para ese tema, asegurando que el contrato siempre provea un recurso visual válido.

---

### User Story 3 - Renderizado Adaptativo y Conmutación Fluida en el Storefront (Priority: P1)

Como visitante del storefront, quiero ver la sección HERO ambientada con la imagen de fondo que corresponde al tema visual activo, y que al cambiar dinámicamente entre modo claro y oscuro la imagen cambie de forma inmediata y continua sin recargar la página, garantizando cobertura completa, legibilidad de textos y estabilidad visual (CLS = 0).

**Why this priority**: Representa el valor percibido directamente por el cliente final, garantizando que el diseño del sitio mantenga su impacto estético y legibilidad sin importar el tema preferido o el momento de alternancia.

**Independent Test**: Puede validarse navegando en la pantalla INICIO, alternando el selector de tema entre claro y oscuro repetidas veces y confirmando que la imagen de fondo cambia síncronamente sin recargar la página, con cobertura completa del contenedor y sin desplazamiento de elementos visuales.

**Acceptance Scenarios**:

1. **Given** un visitante visualizando la pantalla INICIO con el tema oscuro activo, **When** se renderiza la sección HERO, **Then** se aplica como fondo visual la imagen configurada para el modo oscuro con propiedades de cobertura total y centrado (`cover`, `center`).
2. **Given** un visitante con la página abierta, **When** alterna el tema a modo claro mediante el control de tema del sitio, **Then** la imagen de fondo del HERO se actualiza a la variante de modo claro mediante una transición suave de fundido cruzado de 300 ms (o conmutación instantánea a 0 ms si tiene activo prefers-reduced-motion) sin recargar la página web ni provocar parpadeos visuales.
3. **Given** la presencia de textos y botones de acción en el HERO, **When** se visualiza cualquiera de las dos imágenes de fondo, **Then** el contenedor presenta una capa visual de atenuación o contraste que asegura que los títulos y llamadas a la acción mantengan legibilidad óptima en todo momento.
4. **Given** el proceso de carga o la conmutación entre imágenes de fondo, **When** el navegador procesa los recursos gráficos, **Then** las dimensiones del bloque HERO permanecen fijas e invariables, manteniendo una métrica de Cumulative Layout Shift (CLS) de 0.

---

### User Story 4 - Resiliencia Visual ante Fallas de Carga (Priority: P2)

Como visitante del storefront, quiero que ante una falla de red, lentitud extrema o enlace roto en la imagen de fondo configurada, el HERO muestre un respaldo visual coherente con el tema activo sin romper la estructura de la página, para que pueda continuar navegando e interactuando normalmente sin percibir un sitio roto.

**Why this priority**: La resiliencia visual protege la confianza en la marca frente a imprevistos de conectividad o problemas en la entrega de contenidos de terceros.

**Independent Test**: Puede probarse simulando el bloqueo o falla 404/500 de la URL de fondo configurada y comprobando que el HERO muestra un fondo degradado o sólido propio del tema, manteniendo legibles y funcionales los textos y botones.

**Acceptance Scenarios**:

1. **Given** una imagen de fondo cuya URL resulta inaccesible o falla al descargarse en el navegador, **When** se detecta el error de carga, **Then** el HERO activa automáticamente un fondo de respaldo basado en la paleta cromática del tema activo.
2. **Given** la activación del fondo de respaldo, **When** el usuario visualiza la sección, **Then** los contenidos del HERO continúan presentándose con contraste y legibilidad adecuados sin superposición ni deformación de elementos.

---

### Edge Cases

- **¿Qué sucede si el administrador configura una imagen únicamente para el modo light y deja vacía la de modo dark?**
  El sistema utiliza la imagen personalizada para el modo light y aplica de manera transparente la imagen por defecto del sistema para el modo dark, sin requerir que ambos campos se configuren simultáneamente.
- **¿Qué ocurre si el usuario conmuta el tema de forma rápida y repetida?**
  La conmutación encadena o cancela de manera determinista las transiciones de opacidad sin generar parpadeos visuales, carreras de peticiones de red ni desajustes en el estado visual del HERO.
- **¿Qué sucede si se elimina de la biblioteca de medios una imagen que estaba asignada como fondo del HERO?**
  El sistema detecta la ausencia del recurso referenciado o la falla de carga y conmuta de manera segura a la imagen por defecto del sistema o al fondo de respaldo visual.
- **¿Cómo se comporta el HERO en conexiones lentas durante la descarga de la imagen?**
  El contenedor renderiza inmediatamente el color base estructural del tema activo antes de que la imagen pesada culmine su descarga, evitando pantallas en blanco o saltos de layout cuando la imagen aparece.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El panel de administración DEBE presentar dos campos independientes y claramente rotulados en la configuración del HERO: uno para la imagen de fondo en modo light y otro para la imagen de fondo en modo dark.
- **FR-002**: Cada campo de fondo DEBE permitir al administrador tanto subir una imagen nueva desde su equipo como seleccionar una imagen existente desde la biblioteca de medios, reutilizando el diálogo centralizado de medios (`MediaModal.astro`) para mantener una experiencia homogénea y evitar duplicación de componentes de interfaz.
- **FR-003**: El sistema DEBE validar que las imágenes subidas correspondan a formatos admitidos (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`), no excedan el peso máximo permitido de 10 MB (10,485,760 bytes), y respeten los límites duros dimensionales de ADR-0007 (máximo 8192×8192 px y área máxima de 32 MP / 33,554,432 px). Los archivos `image/svg+xml` DEBEN someterse a sanitización estricta eliminando etiquetas `<script>`, manejadores de eventos en línea (`on*`), etiquetas `<foreignObject>` y referencias externas, y el sistema DEBE rechazar categóricamente cualquier archivo políglota con scripts incrustados. La resolución recomendada de referencia para el HERO es 1920×1080 px (16:9).
- **FR-004**: Al ejecutar la acción de guardar en el panel de administración, el sistema DEBE persistir de manera atómica las referencias de las imágenes asignadas asociadas a sus respectivos temas.
- **FR-005**: La API pública del storefront DEBE exponer en la carga útil de la sección HERO las URLs resueltas de las imágenes de fondo tanto para modo light como para modo dark en una única respuesta.
- **FR-006**: Si alguna de las imágenes de fondo no ha sido configurada o su valor es nulo, el sistema DEBE asignar automáticamente la URL de la imagen predeterminada del sistema correspondiente a dicho tema, provista como activo estático local inmutable en el repositorio (`/images/hero/hero-bg-default-light.webp` y `/images/hero/hero-bg-default-dark.webp`).
- **FR-007**: El storefront DEBE aplicar como fondo del HERO la imagen correspondiente al tema visual activo (`data-theme`), empleando estilos de cobertura y centrado (`cover`, `center`) para garantizar la adecuada distribución visual en cualquier resolución de pantalla.
- **FR-008**: El storefront DEBE reflejar el cambio de imagen de fondo al alternar el tema visual en tiempo de ejecución sin recargar la página, aplicando una transición gradual suave de opacidad mediante fundido cruzado (crossfade de 300 ms) con precarga del activo alternativo. Si el usuario tiene activa la preferencia de reducción de movimiento (`prefers-reduced-motion: reduce`), la conmutación DEBE ser inmediata (0 ms) sin efectos de transición.
- **FR-009**: El componente HERO DEBE incorporar una capa de contraste o atenuación visual sobre las imágenes de fondo para garantizar que los textos y elementos interactivos superpuestos cumplan con los estándares de contraste y legibilidad (WCAG AA).
- **FR-010**: El frontend DEBE contar con un mecanismo de respaldo visual (fallback) ante errores de carga de la imagen configurada, manteniendo la estética de la sección con los colores base del tema activo.
- **FR-011**: El tratamiento del estado de carga, la conmutación de tema y la activación del fallback DEBEN mantener una variación de diseño acumulada (CLS) estrictamente en 0.
- **FR-012**: El sistema DEBE contar con pruebas automatizadas integrales (unitarias y de integración) tanto en backend como en frontend para validar la persistencia, la respuesta de la API, las validaciones de archivos y el renderizado adaptativo por tema.

### Key Entities

- **HeroThemeBackgrounds (Configuración de Fondos del Hero)**: Registro de configuración que almacena las referencias y URLs de las imágenes de fondo asignadas al HERO, desagregadas por variante cromática (`light_image_url`, `dark_image_url`, identificador de activo y estado).
- **MediaAsset (Activo Multimedia)**: Entidad que representa un archivo de imagen en la biblioteca de medios centralizada, con su identificador, URL pública optimizada, dimensiones, peso y formato.
- **StorefrontHeroPayload (Carga Útil Pública del Hero)**: Estructura de datos entregada al storefront que contiene los textos editoriales, botones de acción y las URLs de fondo garantizadas para modo light y dark.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Los administradores pueden subir o seleccionar y guardar las imágenes de fondo para ambos temas en menos de 60 segundos desde el panel de control.
- **SC-002**: La conmutación visual de la imagen de fondo al alternar entre modo claro y modo oscuro en el storefront se completa en menos de 100 ms tras la acción del usuario, sin recarga de página.
- **SC-003**: La API pública del storefront entrega la información completa de ambos fondos en 1 sola petición HTTP, eliminando peticiones subsecuentes al conmutar de tema.
- **SC-004**: La métrica de Cumulative Layout Shift (CLS) atribuible a la carga, renderizado o conmutación de imágenes de fondo del HERO es de 0.00 en todas las mediciones de rendimiento.
- **SC-005**: El 100% de los archivos cargados son validados estrictamente por tipo MIME, tamaño máximo (<= 10 MB) y límites dimensionales (<= 8192×8192 px y <= 32 MP), rechazando de forma atómica cualquier archivo que no cumpla con los criterios antes de su almacenamiento.
- **SC-006**: En caso de fallo total o parcial en la descarga de la imagen remota, el 100% de las sesiones mantiene un fondo semántico visible con una relación de contraste mínima de 4.5:1 para el texto principal.
- **SC-007**: La cobertura de pruebas automatizadas sobre los escenarios de persistencia, contrato de API y conmutación de fondo cubre el 100% de los criterios de aceptación especificados.

## Assumptions

- La administración de estos campos se integra coherentemente dentro de la sección HERO en el módulo Storefront del panel de administración (`/admin/storefront`), reutilizando el diálogo existente `MediaModal.astro` y la biblioteca de medios centralizada (`zaven.media_assets` y Cloudinary).
- El storefront cuenta con un sistema global de temas que alterna dinámicamente el atributo `data-theme` en el elemento raíz `<html>` entre `light` y `dark`.
- Las imágenes de fondo del HERO tienen un propósito puramente ambiental y escenográfico, por lo que el diseño contempla capas de sombra o gradientes que protegen la legibilidad de los textos en primer plano independientemente de la fotografía seleccionada.
- Las imágenes por defecto del sistema son activos estáticos predeterminados de alta fidelidad provistos directamente en `frontend/public/images/hero/` como respaldo inmutable en caso de que no existan imágenes personalizadas.
