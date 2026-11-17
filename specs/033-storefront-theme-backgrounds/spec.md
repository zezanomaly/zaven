# Feature Specification: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Feature Branch**: `033-storefront-theme-backgrounds`

**Created**: 2026-11-16

**Status**: Ready for Planning

**Input**: User description: "Implementación de gestión de imágenes de fondo por tema Módulos del Storefront. Requiero que los siguientes módulos de la pantalla Storefront del sitio administrador permitan gestionar imágenes de fondo de manera independiente para los dos temas visuales: TAGLINE REVEAL, BENEFICIOS, CÓMO FUNCIONA, PRUEBA SOCIAL, FAQ, CTA FINAL, tomando como referencia el comportamiento implementado en HERO."

## Clarifications

### Session 2026-11-16

- Q: ¿Cómo debe restringirse y validarse la admisión de URLs externas en MediaRef para neutralizar vectores SSRF? (CHK026) → A: Validación HTTPS estricta con resolución DNS defensiva que bloquea rangos de IP privadas (RFC 1918), loopback (127.0.0.1) y metadatos de proveedores cloud (169.254.169.254).
- Q: ¿Qué política de sanitización debe exigirse para archivos SVG para neutralizar ataques XXE y scripts maliciosos? (CHK004) → A: Deshabilitar resolución de entidades XML, prohibir categóricamente declaraciones <!DOCTYPE y <!ENTITY> (anti-XXE), y purgar de manera estricta nodos <script>, <foreignObject> y manejadores de eventos en línea (on*).
- Q: ¿Qué criterios de inspección y límites de descompresión deben aplicarse contra archivos políglotas y bombas multimedia? (CHK007) → A: Validación en streaming de firmas mágicas binarias (magic bytes) confrontadas contra el MIME type, rechazo de extensiones camufladas (.php/.exe renombrados), límites ADR-0007 (ratio de descompresión máx. 100:1, profundidad máx. 16 bits/canal, máx. 300 frames) y aborto atómico inmediato sin almacenar estados parciales en disco ni base de datos.
- Q: ¿Cómo deben estructurarse los roles de base de datos, sesiones y persistencia inmutable de fondos? (CHK006) → A: Segregación estricta con rol zaven_admin para escrituras administrativas fijando set_config('zaven.actor', %s, true), rol zaven_web para consultas públicas en aislamiento REPEATABLE READ, READ ONLY, esquemas Pydantic inmutables con frozen=True, extra="forbid", str_strip_whitespace=True, deduplicación por checksum_sha256 en zaven.media_assets (prohibiendo binarios en base de datos), cookies administrativas HttpOnly; Secure; SameSite=Lax, limitación de tasa por IP de confianza y registro inmutable en audit.change_log.
- Q: ¿Qué ratios exactos de contraste WCAG 2.1 AA y sanitización contra mXSS/DOM Clobbering deben fijarse? (CHK020) → A: Ratio de contraste mínimo de 4.5:1 para texto estándar y 3.0:1 para texto de gran escala o componentes interactivos garantizado por la capa scrim overlay, sanitización determinista con escape de entidades HTML en el atributo alt_text para neutralizar mXSS y DOM Clobbering, y validación continua en la suite de pruebas adversariales con Hypothesis.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configuración y Administración de Fondos por Tema en el Panel de Control (Priority: P1)

Como administrador del sitio web, quiero gestionar de manera diferenciada e independiente las imágenes de fondo para los temas Claro (*Light*) y Oscuro (*Dark*) en cada uno de los seis módulos editoriales del Storefront (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ y CTA Final), disponiendo de controles para cargar nuevos archivos, previsualizar la composición antes de guardar, reemplazar imágenes y eliminarlas/restablecerlas, para que la atmósfera visual de cada sección acompañe armónicamente la identidad cromática del tema seleccionado sin depender de despliegues técnicos.

**Why this priority**: Es la capacidad medular solicitada que desbloquea la autonomía editorial y de diseño sobre el resto de las secciones del sitio público, unificando la experiencia administrativa bajo el estándar probado del módulo Hero.

**Independent Test**: Puede probarse de forma autónoma en el panel administrativo accediendo a cualquiera de los seis módulos (ej. Beneficios o Tagline Reveal), asignando una imagen para el tema claro y otra para el tema oscuro, observando su previsualización en vivo, guardando el borrador y recargando la página para constatar la persistencia y la independencia entre temas y módulos.

**Acceptance Scenarios**:

1. **Given** un administrador autenticado en la interfaz de administración del Storefront, **When** selecciona la pestaña de cualquiera de los seis módulos (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ, CTA Final), **Then** visualiza dos bloques de control claramente diferenciados: "Imagen de Fondo · Tema Claro (Light)" e "Imagen de Fondo · Tema Oscuro (Dark)".
2. **Given** un control de fondo en cualquiera de los seis módulos, **When** el administrador selecciona un archivo local desde su equipo o introduce una URL válida, **Then** la interfaz actualiza inmediatamente el área de previsualización mostrando cómo se visualiza el fondo con la capa de atenuación correspondiente a ese tema antes de guardar los cambios.
3. **Given** una imagen de fondo previamente cargada en un módulo para un tema específico, **When** el administrador pulsa la acción de reemplazar y selecciona un nuevo archivo, **Then** la previsualización se actualiza con la nueva imagen y el cambio queda registrado en el borrador de trabajo de esa sección.
4. **Given** una imagen de fondo configurada en un módulo, **When** el administrador pulsa la acción de eliminar o restablecer, **Then** la referencia de imagen queda vacía (o restablecida al estado neutro por defecto), la previsualización refleja el fondo neutro y la acción queda reflejada en el borrador.
5. **Given** cambios realizados en las imágenes de fondo de un módulo, **When** el administrador pulsa "Guardar Borrador", **Then** el sistema persiste atómicamente las referencias en la base de datos sin alterar las imágenes ni configuraciones de los restantes módulos ni del módulo Hero.
6. **Given** una sesión administrativa recargada en el navegador tras guardar, **When** el administrador vuelve al módulo editado, **Then** los campos de fondo claro y oscuro conservan exactamente las imágenes y valores persistidos.

---

### User Story 2 - Renderizado Adaptativo y Visualización Coherente en el Storefront Público (Priority: P1)

Como visitante del Storefront de ZAVEN, quiero recorrer la página pública de inicio y apreciar que cada sección editorial (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ y CTA Final) exhibe como fondo la imagen que corresponde exactamente al tema visual activo (Claro u Oscuro), garantizando perfecta legibilidad del contenido textual, preservación de las animaciones existentes y ausencia total de saltos visuales en el diseño (CLS = 0).

**Why this priority**: Es el impacto final en la experiencia del cliente y la consistencia de la identidad de marca ZAVEN, asegurando que las decisiones estéticas tomadas en el panel administrativo se materialicen fielmente ante el comprador.

**Independent Test**: Puede verificarse cargando la página principal del Storefront en modo claro y en modo oscuro, confirmando que cada uno de los seis módulos muestra su respectivo fondo gráfico adaptado, con legibilidad asegurada por capas de contraste y manteniendo operativas todas las animaciones de scroll y componentes interactivos.

**Acceptance Scenarios**:

1. **Given** un usuario que navega en el Storefront con el tema oscuro (*Dark Mode*) activo, **When** se renderizan los módulos Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ y CTA Final, **Then** cada módulo muestra su respectiva imagen configurada para el modo oscuro con propiedades de cobertura completa y alineación centrada (`cover`, `center`).
2. **Given** un usuario que navega en el Storefront con el tema claro (*Light Mode*) activo, **When** se visualizan los módulos, **Then** cada módulo muestra su respectiva imagen configurada para el modo claro.
3. **Given** que un módulo cuenta con imagen de fondo asignada, **When** el usuario visualiza los títulos, párrafos, tarjetas, acordeones o botones de dicho módulo, **Then** los textos permanecen nítidos y legibles cumpliendo con los estándares de contraste WCAG 2.1 AA gracias a una capa de atenuación (*scrim overlay*) integrada.
4. **Given** módulos con animaciones de scroll o interactividad (manifiesto progresivo en Tagline Reveal, carrusel de tarjetas en Beneficios y Prueba Social, pasos interactivos en Cómo Funciona, acordeones en FAQ, formulario de captación en CTA Final), **When** se presentan con sus respectivos fondos de tema, **Then** toda la estructura funcional, animaciones de scroll-driven y comportamientos de interfaz se ejecutan sin interferencias ni degradación.
5. **Given** la carga de la página del Storefront en cualquier resolución de pantalla, **When** los fondos de los módulos se renderizan, **Then** las alturas y áreas de los contenedores se mantienen estables generando una variación de diseño acumulada (CLS) estrictamente igual a 0.

---

### User Story 3 - Conmutación Dinámica y Fluida entre Temas en Tiempo de Ejecución (Priority: P1)

Como visitante del Storefront, quiero alternar entre el tema oscuro y el tema claro mediante el selector de temas del sitio en cualquier momento de mi navegación, y observar cómo las imágenes de fondo de todos los módulos cambian simultáneamente y de manera sincronizada y suave, sin recargas de página, sin parpadeos molestos y sin pérdidas de estado en la interacción.

**Why this priority**: Ofrece una experiencia de usuario moderna y de alta gama acorde con el posicionamiento prémium de ZAVEN, manteniendo sincronizadas todas las secciones del sitio frente a las preferencias del usuario.

**Independent Test**: Puede probarse en el Storefront conmutando repetidas veces el botón de tema (`ThemeToggle`) entre claro y oscuro, comprobando que las seis secciones actualizan sus fondos concurrentemente con una transición fluida y suave de fundido cruzado.

**Acceptance Scenarios**:

1. **Given** un visitante en el Storefront, **When** conmuta el tema visual mediante el control interactivo, **Then** los seis módulos actualizan sus imágenes de fondo a la variante correspondiente al nuevo tema de manera inmediata en el DOM mediante una transición suave de fundido cruzado (*crossfade* de 300 ms).
2. **Given** un usuario con la directiva de accesibilidad `prefers-reduced-motion: reduce` habilitada en su sistema operativo, **When** conmuta el tema visual, **Then** la actualización de las imágenes de fondo en todos los módulos se realiza instantáneamente (0 ms) sin animación de opacidad.
3. **Given** una alternancia rápida o reiterada del tema visual, **When** se encadenan los cambios, **Then** el sistema cancela o transiciona suavemente el estado visual sin parpadeos, carreras de peticiones de red ni desajustes estructurales.

---

### User Story 4 - Resiliencia Visual y Gestión de Estados Vacíos o Fallas de Carga (Priority: P2)

Como visitante o administrador del Storefront, quiero que si un módulo no tiene configurada una imagen de fondo para un tema en particular, o si la imagen presenta un fallo de red o enlace roto, el módulo mantenga un respaldo visual elegante coherente con la paleta de colores del tema activo, para que la navegación nunca exhiba contenedores rotos o vacíos.

**Why this priority**: Asegura que la plataforma tolere configuraciones parciales (por ejemplo, definir fondo solo para un tema) y fallas externas de conectividad sin comprometer la estética ni la estabilidad del sitio.

**Independent Test**: Puede probarse dejando vacío el campo de fondo de un tema en el módulo FAQ o CTA Final, publicando los cambios y verificando que en el Storefront dicho módulo luce un fondo limpio basado en los tokens de color del tema activo, sin errores en consola ni anomalías visuales.

**Acceptance Scenarios**:

1. **Given** un módulo donde solo se configuró imagen para el modo oscuro y se dejó vacía la de modo claro, **When** el usuario navega en modo claro, **Then** el módulo aplica limpiamente el fondo de respaldo basado en los tokens cromáticos del tema claro sin errores visuales.
2. **Given** una imagen cuya URL se vuelve inaccesible o produce un error de red, **When** el navegador intenta cargar el recurso gráfico, **Then** el contenedor conserva de manera determinista el fondo estructural de respaldo preservando la legibilidad total de sus contenidos.

---

### User Story 5 - Publicación Atómica, Auditoría Previa y Preservación de HERO (Priority: P2)

Como administrador del sitio, quiero que el proceso de auditoría previa a la publicación (*Preflight Audit*) verifique la integridad de los datos de fondo de los módulos, calcule los cambios pendientes (*diffs*) y promueva los cambios a producción de manera atómica, garantizando que el funcionamiento actual del módulo HERO permanezca 100% inalterado y operativo.

**Why this priority**: Salvaguarda la gobernanza del sitio y previene regresiones en módulos previamente aprobados y en producción.

**Independent Test**: Puede verificarse editando fondos en Tagline Reveal y Beneficios sin tocar Hero, abriendo el modal de auditoría previa, constatando que los diffs identifican exactamente las secciones alteradas, ejecutando la publicación y comprobando que Hero mantiene intactos sus fondos mientras los nuevos módulos exhiben sus respectivos cambios publicados.

**Acceptance Scenarios**:

1. **Given** modificaciones guardadas en borrador en uno o más de los seis módulos, **When** el administrador abre el modal de publicación de cambios, **Then** la auditoría previa lista las secciones modificadas reconociendo las alteraciones en los campos de fondo.
2. **Given** la confirmación de publicación en el panel administrativo, **When** se completa la operación, **Then** la versión publicada en producción expone las nuevas imágenes para consumo del Storefront público.
3. **Given** la ejecución de cualquier acción en los seis nuevos módulos, **When** se evalúa el módulo Hero, **Then** su interfaz administrativa, selectores, previsualizaciones y comportamiento en el Storefront continúan operando de forma idéntica sin ninguna regresión.

---

### Edge Cases

- **¿Qué sucede si el administrador introduce una URL externa de imagen no alojada en Cloudinary?**
  El sistema valida que sea una URL HTTPS bien formada y segura según el esquema Pydantic `MediaRef` (máx. 2048 caracteres), aplicando resolución DNS defensiva previa para neutralizar ataques SSRF: se bloquea categóricamente cualquier destino hacia rangos de IP privadas (RFC 1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16), loopback local (127.0.0.0/8, ::1) o servicios de metadatos de infraestructura en la nube (169.254.169.254), permitiendo su previsualización y renderizado únicamente si la dirección IP resuelta es pública y legítima.
- **¿Qué ocurre si el usuario sube un archivo que supera el peso o formato admitido?**
  El sistema intercepta la carga en streaming, valida firmas mágicas binarias (magic bytes) confrontándolas con el tipo MIME declarado (rechazando extensiones camufladas como `.php` o `.exe` renombrados a `.webp` o políglotas GIF/HTML, JPEG/JS) y aplica los límites duros de ADR-0007 (máx. 10 MB = 10,485,760 bytes, máx. 8192×8192 px / 32 MP, ratio máx. 100:1, profundidad máx. 16 bits/canal). Ante cualquier fallo, se aborta de forma atómica sin almacenar archivos parciales en disco ni registros en base de datos, retornando un error HTTP descriptivo sin exponer trazas internas del servidor ni datos de infraestructura y manteniendo intacta la imagen previa.
- **¿Qué sucede si un módulo tiene un contenido muy extenso en dispositivos móviles?**
  Las capas de fondo utilizan `position: absolute; inset: 0; background-size: cover; background-position: center;`, adaptándose automáticamente a la altura dinámica del contenedor del módulo sin deformar la imagen ni desbordar la pantalla.
- **¿Qué sucede si se edita un módulo mientras otro usuario realiza cambios concurrentes?**
  El sistema aplica control de concurrencia optimista mediante `revision_id` (UUID), respondiendo con código HTTP 409 (*concurrency conflict*) si la versión base fue alterada, protegiendo contra sobreescrituras accidentales.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El panel de administración del Storefront DEBE incorporar controles independientes para la gestión de imágenes de fondo por tema en los siguientes seis módulos:
  1. **Tagline Reveal** (`tagline`)
  2. **Beneficios** (`benefits`)
  3. **Cómo Funciona** (`how_it_works`)
  4. **Prueba Social** (`social_proof`)
  5. **FAQ** (`faq`)
  6. **CTA Final** (`final_cta`)
- **FR-002**: Para cada uno de los seis módulos indicados, el panel administrativo DEBE proveer dos bloques de control claramente individualizados y rotulados:
  - Uno para la imagen de fondo en **Tema Claro (*Light*)**.
  - Uno para la imagen de fondo en **Tema Oscuro (*Dark*)**.
- **FR-003**: Cada control de fondo por tema DEBE permitir las siguientes operaciones autónomas:
  1. **Cargar archivo**: Subir directamente un archivo de imagen desde el dispositivo local del administrador hacia el servicio de medios (`POST /admin/v1/media/upload`).
  2. **Seleccionar o especificar URL**: Asignar una imagen ingresando su URL directa o asociando una referencia existente, con validación HTTPS estricta y protección anti-SSRF que rechace destinos a redes privadas (RFC 1918), loopback o metadatos cloud (169.254.169.254).
  3. **Previsualizar**: Renderizar una muestra interactiva inmediata de la imagen seleccionada dentro del contenedor del selector con su contraste correspondiente antes de guardar.
  4. **Reemplazar**: Sustituir una imagen existente por una nueva manteniendo la coherencia del borrador de trabajo.
  5. **Eliminar / Restablecer**: Quitar la imagen asignada dejando el campo nulo o restablecido a su estado neutro por defecto.
- **FR-004**: Los esquemas de datos del backend (`backend/api/app/schemas_admin.py`) DEBEN actualizarse para incluir de forma opcional los campos `background_image_light` y `background_image_dark` (de tipo `MediaRef | None`) en:
  - `TaglineSettingsIn`
  - `BenefitsSettingsIn`
  - `HowItWorksSettingsIn`
  - `SocialProofSettingsIn`
  - `FaqSettingsIn`
  - `FinalCtaSettingsIn`
  respetando el principio constitucional de modelos Pydantic congelados (`frozen=True`, `extra="forbid"`, `str_strip_whitespace=True`) para neutralizar contaminación de prototipos y sanitización de cadenas vacías a `None`.
- **FR-005**: La interfaz administrativa (`frontend/src/scripts/storefront/render.ts` e `init.ts`) DEBE reutilizar la arquitectura y componentes del selector de fondos implementado en Hero (`HeroBackgroundSelector.astro` o componente modular análogo), garantizando un diseño homogéneo, consistencia visual y evitando la duplicación de lógica.
- **FR-006**: La validación de archivos de imagen cargados DEBE cumplir estrictamente con los límites de ADR-0007 y la Constitución §IV:
  - Formatos permitidos: `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`.
  - Peso máximo: `<= 10 MB` (10,485,760 bytes) en subida directa.
  - Dimensiones máximas: Ancho `<= 8192 px`, Alto `<= 8192 px`, Área `<= 32 MP` (33,554,432 px).
  - Sanitización SVG: Deshabilitación obligatoria de resolución de entidades XML, prohibición categórica de declaraciones `<!DOCTYPE>` y `<!ENTITY>` externas para prevención de ataques XXE (XML Entity Expansion), y eliminación estricta de etiquetas `<script>`, `<foreignObject>` y atributos manejadores en línea (`on*`), con rechazo categórico de archivos políglotas o ejecutables incrustados.
  - Blindaje contra bombas de descompresión (ADR-0007): Validación obligatoria de cabeceras y dimensiones en streaming antes de iniciar la decodificación completa en memoria; aborto inmediato de la descompresión si el ratio descomprimido/comprimido supera 100:1, si la profundidad de color excede 16 bits/canal o si formatos animados superan 300 frames.
  - Detección de archivos políglotas y firmas engañosas: Inspección obligatoria de magic bytes (cabecera binaria) confrontada contra el Content-Type declarado; rechazo categórico de discrepancias entre extensión y contenido (ej. ejecutables `.php` o `.exe` camuflados) y de archivos híbridos (ej. GIF/HTML o JPEG/JS).
  - Rechazo atómico y respuestas seguras: Cualquier fallo de validación aborta inmediatamente la operación en streaming sin persistir fragmentos parciales en disco ni crear registros huérfanos en la base de datos, retornando un error HTTP descriptivo sin exponer trazas internas del servidor ni datos de infraestructura.
- **FR-007**: El servicio de persistencia (`storefront_service.py`) y la API administrativa DEBEN centralizar las conexiones mediante `database_config.py` ejecutando las mutaciones bajo el rol segregado `zaven_admin` con actor de auditoría (`SELECT set_config('zaven.actor', %s, true)`), persistiendo de manera atómica e independiente las referencias y metadatos de las imágenes de fondo en la tabla `zaven.storefront_settings` dentro de la columna `draft_payload` de cada sección (prohibiendo expresamente el almacenamiento de binarios en PostgreSQL, deduplicando por `checksum_sha256` en `zaven.media_assets` y registrando las alteraciones de forma inmutable en `audit.change_log`), garantizando que modificar un módulo no altere las imágenes ni datos de los demás.
- **FR-008**: La API pública del Storefront (`GET /v1/storefront`) y la vista de seguridad DEBEN operar bajo el rol de solo lectura `zaven_web` en nivel de aislamiento `REPEATABLE READ, READ ONLY`, exponiendo concurrentemente las URLs resueltas de las imágenes de fondo para modo claro y modo oscuro en la carga útil de cada una de las seis secciones consultadas.
- **FR-009**: Cada uno de los seis componentes públicos del Storefront (`TaglineReveal.astro`, `BenefitsSection.astro`, `HowItWorksSection.astro`, `SocialProofSection.astro`, `FaqSection.astro`, `FinalCtaSection.astro`) DEBE estructurarse con capas de fondo adaptativas duales:
  - Una capa para el tema claro (`--light`).
  - Una capa para el tema oscuro (`--dark`).
  - Una capa atenuadora (*scrim overlay*) que salvaguarde el contraste tipográfico asegurando una relación mínima de 4.5:1 para texto normal y 3.0:1 para texto grande y elementos interactivos según WCAG 2.1 AA sobre cualquier imagen.
  - Sanitización determinista y escape de entidades HTML en el atributo `alt_text` para neutralizar Mutation XSS (mXSS) y manipulación de variables del documento (DOM Clobbering).
  - Las reglas de estilo asociadas a las capas de fondo DEBEN encapsularse bajo la capa CSS `@layer components` para garantizar precedencia limpia de cascada y neutralizar colisiones de especificidad (Constitución §III).
- **FR-010**: El Storefront DEBE gobernar la visibilidad y opacidad de las capas de fondo en base al atributo `data-theme` presente en el elemento raíz `<html>`, aplicando una transición gradual de opacidad mediante fundido cruzado (*crossfade* de 300 ms) al cambiar de tema en tiempo de ejecución, o de 0 ms si el usuario tiene habilitado `prefers-reduced-motion: reduce`.
- **FR-011**: Si un módulo no tiene imagen de fondo configurada para un tema determinado, el componente DEBE aplicar de forma elegante el fondo base estructural del tema sin mostrar imágenes rotas, enlaces 404 ni anomalías de maquetación.
- **FR-012**: La incorporación de las imágenes de fondo NO DEBE modificar la disposición estructural, las animaciones de scroll-driven, los textos, los enlaces ni el comportamiento funcional interno de ninguno de los seis módulos.
- **FR-013**: La solución DEBE preservar al 100% el funcionamiento, la persistencia y la apariencia del módulo HERO preexistente sin introducir ninguna regresión.
- **FR-014**: El sistema DEBE contar con cobertura de pruebas automatizadas (unitarias y de integración) en backend (`pytest`) y en frontend (`vitest`), incorporando pruebas de robustez en la suite adversarial con Hypothesis (`tests/adversarial/`) que certifiquen la persistencia de los nuevos campos, la respuesta de la API pública, la conmutación visual en los componentes y el rechazo estricto de archivos SVG con scripts o entidades maliciosas incrustadas.

---

### Key Entities *(data involved)*

- **SectionThemeBackgrounds (Configuración de Fondos de Sección)**: Referencias multimedia duales (`background_image_light` y `background_image_dark`) asociadas al borrador y versión publicada de cada sección del Storefront, compuestas por `url`, `media_asset_id` (opcional), `alt_text` e `is_decorative: true`.
- **StorefrontSectionPayload (Carga Útil de Sección del Storefront)**: Entidades de sección en la capa administrativa y pública que encapsulan la información editorial propia del módulo junto a sus fondos cromáticos independientes.
- **StorefrontPreflightAudit (Auditoría Previa de Publicación)**: Mecanismo de control de calidad que evalúa la completitud de las secciones y calcula las diferencias pendientes en los atributos modificados antes de publicar a producción.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los seis módulos especificados (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ y CTA Final) permiten configurar, previsualizar, reemplazar y eliminar imágenes de fondo de forma independiente para Light Mode y Dark Mode desde el panel de administración.
- **SC-002**: Las imágenes configuradas se persisten fielmente y pueden recuperarse íntegramente tras el 100% de las recargas de página o reinicios de sesión en el panel administrador.
- **SC-003**: La alteración o guardado de los fondos de cualquiera de los módulos produce 0 efectos secundarios o alteraciones no deseadas sobre los fondos o contenidos de los demás módulos.
- **SC-004**: El módulo HERO mantiene el 100% de su comportamiento y persistencia actual sin regresiones funcionales ni visuales.
- **SC-005**: Al conmutar el tema visual entre Light y Dark en el Storefront, el 100% de los módulos con fondo activo actualizan su imagen de manera inmediata sin recargar la página web, completando la transición en 300 ms (o 0 ms con `prefers-reduced-motion`).
- **SC-006**: La variación de diseño acumulada (Cumulative Layout Shift - CLS) durante la carga de las imágenes de fondo y la conmutación de temas se mantiene estrictamente en 0.
- **SC-007**: El 100% de los textos y elementos interactivos superpuestos sobre las imágenes de fondo conservan una relación de contraste que cumple con las pautas de accesibilidad WCAG 2.1 AA, alcanzando de manera auditable y cuantificable al menos 4.5:1 para texto normal y 3.0:1 para texto de gran escala o componentes interactivos.
- **SC-008**: El 100% de las pruebas automatizadas de backend (`pytest`) y frontend (`vitest`) pasan satisfactoriamente sin pruebas omitidas ni fallos intermitentes.

---

## Assumptions

- **Biblioteca centralizada y almacenamiento**: Se reutiliza el endpoint existente `POST /admin/v1/media/upload` y el modelo de activos `zaven.media_assets` conectado a Cloudinary con deduplicación por `checksum_sha256`, prohibiendo almacenar binarios gráficos en PostgreSQL y enmascarando secretos de conexión en logs.
- **Comportamiento ante ausencia de fondo**: Si no se configura una imagen de fondo para un tema específico en un módulo editorial, el módulo mantendrá el color y estilo base predeterminado de su contenedor en dicho tema, a diferencia de Hero que posee activos estáticos WebP obligatorios de respaldo en el repositorio.
- **Alcance de módulos**: La funcionalidad aplica con exclusividad a los seis módulos especificados por el usuario (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ, CTA Final), sumándose al Hero previamente implementado. Módulos como Drop Gallery (3D) o la navegación principal quedan fuera del alcance de fondos bidimensionales por tema.
- **Reutilización de componentes UI**: Los selectores visuales de fondo en el panel de administración se basarán en el patrón arquitectónico del selector de fondos de Hero (`HeroBackgroundSelector.astro`), adaptado o generalizado como componente reutilizable para evitar duplicación de código CSS y TypeScript.
- **Acceso administrativo y seguridad de red**: Las operaciones de guardado y publicación continúan regidas por la sesión administrativa segura transmitida exclusivamente mediante cookies con banderas `HttpOnly; Secure; SameSite=Lax` (prohibiendo la exposición de tokens en URLs), limitación de tasa contra spoofing de IP en subidas y control de concurrencia optimista (`revision_id`).
