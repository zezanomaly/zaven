# Feature Specification: Storefront Content Management System (CMS)

**Feature Branch**: `031-storefront-content-management`

**Created**: 2026-11-16

**Status**: Ready for Planning

**Input**: User description: "Integración de gestión de contenido del Storefront desde el panel administrador de ZAVEN: administración de logotipos (Dark y Light) en Header, Header flotante y Footer, y gestión de contenidos (textos e imágenes) de las 8 secciones del inicio (HERO, TAGLINE REVEAL, BENEFICIOS, CÓMO FUNCIONA, DROP GALLERY, PRUEBA SOCIAL, FAQ y CTA FINAL) con persistencia, previsualización y sin intervención en código fuente."

## Clarifications

### Session 2026-11-16

- Q: ¿Cuál es la denominación formal y canónica del módulo en el panel administrador? → A: "Storefront" (`/admin/storefront`), eliminando la denominación alternativa "Gestión de Inicio".
- Q: ¿Cuál es la resolución recomendada exacta para la imagen de portada del Hero en relación de aspecto 4:5? → A: 540×675 px (resolución nítida que respeta rigurosamente la relación matemática 4:5 = 0.80).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gestión de Identidad de Marca y Logotipos (Priority: P1)

Como administrador de la marca ZAVEN, quiero gestionar de manera centralizada e independiente los logotipos en sus variantes cromáticas (Dark y Light) para el Header principal, el Header flotante y el Footer, pudiendo cargar, reemplazar y previsualizar cada activo gráfico antes de confirmar los cambios o publicarlos, de modo que el sitio público adapte su identidad gráfica sin depender de modificaciones en el código fuente.

**Why this priority**: La identidad visual y la legibilidad de la marca sobre fondos contrastantes (modo oscuro, modo claro y superficies translúcidas) es el pilar gráfico fundamental de la plataforma de cara a visitantes y clientes.

**Independent Test**: Puede probarse de forma autónoma cargando una imagen SVG/PNG para la versión Dark y otra para la versión Light en el administrador, guardando en borrador, previsualizando y publicando los cambios para verificar que el Storefront muestre el logotipo correcto al alternar entre temas o transicionar en scroll.

**Acceptance Scenarios**:

1. **Given** un administrador autenticado en el módulo de gestión de Storefront, **When** carga un nuevo logotipo para la variante Dark y un logotipo para la variante Light para el Header, **Then** el sistema muestra una previsualización inmediata de ambas variantes sobre sus respectivos fondos de contraste antes de guardar.
2. **Given** logotipos actualizados y publicados desde el panel administrativo, **When** un visitante accede a la página de inicio en modo oscuro (`dark`), **Then** el Header, Header flotante y Footer renderizan la variante de logotipo Dark configurada.
3. **Given** un visitante navegando en modo claro (`light`), **When** conmuta el tema o la cápsula flotante cruza una sección de fondo claro (luminancia relativa Y >= 0.18 o `data-theme="light"`), **Then** se renderiza automáticamente la variante de logotipo Light configurada con transición suave de 300 ms sin distorsión dimensional ni pérdida de nitidez.
4. **Given** que no se ha configurado un logotipo personalizado para un componente específico, **Then** el sistema utiliza como fallback seguro los activos vectoriales predeterminados de la identidad corporativa.

---

### User Story 2 - Personalización de Secciones Editoriales y Flujo Borrador/Publicación (Priority: P1)

Como gestor de contenido de ZAVEN, quiero editar los textos principales, títulos, subtítulos, etiquetas y la imagen de portada de la sección HERO, así como el manifiesto de la sección TAGLINE REVEAL, disponiendo de un flujo con estado de 'Borrador', acción explícita de 'Publicar' y opción de 'Descartar Borrador', para preparar y revisar los cambios sin alterar el sitio en vivo hasta su aprobación definitiva.

**Why this priority**: Permite la preparación controlada de campañas y lanzamientos sin riesgo de publicar contenido incompleto o con erratas en la página principal.

**Independent Test**: Puede probarse editando el título del Hero y el manifiesto, guardando como borrador (verificando que el sitio público aún no cambia) y luego ejecutando la acción de publicar (verificando que el Storefront se actualiza de inmediato con las animaciones de revelado intactas).

**Acceptance Scenarios**:

1. **Given** un operador en el panel de administración, **When** modifica el título del Hero o el texto del Tagline Reveal y pulsa "Guardar Borrador", **Then** el contenido queda guardado en estado de borrador, se activa el indicador visual de "Cambios sin publicar" y el sitio público continúa mostrando la versión publicada previa.
2. **Given** un borrador guardado en el administrador, **When** el operador pulsa "Publicar Cambios", **Then** el sistema valida que todos los campos requeridos estén completos, promueve el borrador al estado publicado y el Storefront despliega el contenido actualizado de inmediato.
3. **Given** un operador con cambios en borrador no deseados, **When** pulsa "Descartar Borrador" y confirma la advertencia modal, **Then** el sistema purga las modificaciones en borrador y restablece los valores del formulario a la versión publicada activa.
4. **Given** una nueva imagen cargada para el Hero, **When** se guarda y publica la configuración, **Then** la imagen es procesada con desinfección estricta y el Storefront la despliega en la relación de aspecto 4:5 establecida con atributos accesibles (`alt text`).
5. **Given** un cambio en la frase del Manifiesto de Postura (Tagline Reveal), **When** se publica y el usuario hace scroll en la página de inicio, **Then** la animación cinematográfica descompone el nuevo texto palabra por palabra progresivamente sin desbordes de texto.

---

### User Story 3 - Gestión de Secciones Estructuradas: Beneficios y Cómo Funciona (Priority: P2)

Como administrador de la experiencia de usuario, quiero actualizar los textos descriptivos, títulos, badges e iconografía/imágenes de las secciones BENEFICIOS (hasta 4 tarjetas) y CÓMO FUNCIONA (3 pasos secuenciales fijos), para comunicar con precisión los estándares textiles y el flujo de compra asistida protegiendo la composición visual y las animaciones de scroll.

**Why this priority**: Comunica los valores diferenciales de confección (algodón 240g, tiraje limitado) y el canal de WhatsApp mediante una estructura controlada que evita roturas en la línea de tiempo interactiva.

**Independent Test**: Puede probarse editando los títulos, descripciones e iconos de las tarjetas de beneficios y los tres pasos de compra, guardando y publicando para verificar que tanto en escritorio como en móvil la línea central y los hitos numéricos conserven su sincronización visual.

**Acceptance Scenarios**:

1. **Given** el editor de la sección BENEFICIOS, **When** el administrador actualiza el título general, subtítulo y el contenido de las tarjetas de beneficios (hasta 4 ítems) incluyendo la carga o reemplazo de su icono gráfico con previsualización, **Then** los cambios se persisten y se visualizan en el carrusel/rejilla de tarjetas manteniendo los estilos y accesibilidad.
2. **Given** el editor de CÓMO FUNCIONA, **When** el administrador actualiza los textos y recursos gráficos de los 3 pasos secuenciales fijos (título y descripción), **Then** el Storefront renderiza los pasos respetando la numeración ('01', '02', '03'), la línea continua de recorrido y la animación de activación por desplazamiento.

---

### User Story 4 - Gestión Dinámica de Prueba Social, Preguntas Frecuentes y CTA Final (Priority: P2)

Como responsable de marketing y conversión, quiero añadir, editar, reordenar (mediante controles ascendentes/descendentes o índice numérico) y eliminar preguntas frecuentes (FAQ) y testimonios de clientes (Prueba Social), así como actualizar las estadísticas destacadas y los textos persuasivos de la sección CTA FINAL, para adaptar la comunicación a las dudas reales de la comunidad y optimizar la captación de correos.

**Why this priority**: Las objeciones y la prueba social evolucionan constantemente con el feedback de los compradores; la capacidad de agregar nuevas dudas o testimonios maximiza la confianza y la tasa de conversión.

**Independent Test**: Puede probarse agregando una nueva pregunta frecuente y un nuevo testimonio en el panel, reordenándolos mediante controles del administrador, publicando y validando que el acordeón interactivo, los datos estructurados Schema.org y el carrusel de testimonios reflejen el nuevo orden y contenido.

**Acceptance Scenarios**:

1. **Given** el módulo de FAQ en el administrador, **When** el usuario agrega una nueva pregunta con su respuesta o reordena los elementos existentes mediante controles de posición, **Then** el acordeón del Storefront despliega la nueva lista en el orden configurado y el marcado Schema.org (`FAQPage`) se sincroniza automáticamente al publicar, superando la validación de Google Rich Results sin errores.
2. **Given** el módulo de PRUEBA SOCIAL, **When** el administrador añade, elimina o reordena testimonios mediante controles posicionales y ajusta las cifras de la barra de estadísticas, **Then** el carrusel de testimonios y los indicadores numéricos reflejan los cambios tras la publicación.
3. **Given** cambios en los textos del CTA FINAL (título, descripción, botón de acción y textos del bloque de captación), **When** se publican los cambios, **Then** el Storefront despliega el contenido actualizado y el formulario de captación opera normalmente.

---

### User Story 5 - Configuración Editorial de Exhibición (Drop Gallery) y Previsualización Segura (Priority: P3)

Como administrador comercial, quiero personalizar los textos editoriales del pasillo de colecciones (eyebrow, título del pasillo y mensajes guía de navegación de DROP GALLERY), para adecuar la introducción del pasillo virtual 3D sin alterar la provisión automática de colecciones activas desde el catálogo ni interferir con la escena WebGL/Three.js.

**Why this priority**: Otorga coherencia narrativa a la exhibición central manteniendo intacto el catálogo de productos y el motor de renderizado 3D.

**Independent Test**: Puede probarse actualizando el eyebrow ("Drop Activo · Raíces"), el título ("Pasillo de Autor ZAVEN") y las pistas de interacción ("Desliza para explorar"), publicando y verificando que la interfaz sobrepuesta al lienzo 3D muestre los nuevos textos mientras los modelos y productos activos se cargan de forma habitual.

**Acceptance Scenarios**:

1. **Given** el editor de DROP GALLERY, **When** el administrador actualiza el eyebrow, título y textos de guía de scroll, **Then** la interfaz editorial sobrepuesta al canvas 3D despliega los nuevos textos mientras la carga de colecciones activas se mantiene gobernada por el catálogo general.
2. **Given** un formulario con modificaciones sin guardar o en estado borrador, **When** el operador intenta cerrar la ventana o navegar fuera de la vista, **Then** el sistema presenta un diálogo modal de confirmación con foco bloqueante para evitar la pérdida involuntaria de cambios.

---

### Edge Cases

- **Carga de imágenes en formatos no permitidos, corruptas o políglotas**: Si un usuario intenta subir un archivo que no sea imagen válida, no coincida con los magic bytes autorizados (`image/svg+xml`, `image/webp`, `image/png`, `image/jpeg`, `image/avif`), contenga scripts ejecutables incrustados o exceda los 10 MB (10,485,760 bytes), el sistema debe rechazar la carga de inmediato con HTTP 415 / 413, mensaje descriptivo en UI y sin alterar la imagen previa.
- **Campos de texto con caracteres especiales, inyección de scripts o marcado HTML malicioso**: Toda entrada de texto enriquecido o plano debe someterse a sanitización determinista y escape estricto para neutralizar Stored XSS, scripting inline (`<script>`, eventos `onload`/`onerror`, URLs `javascript:`), contaminación de prototipos (`__proto__`, `constructor`) y mitigación de DOM Clobbering (prohibición de atributos `id` o `name` que colisionen con variables globales del documento o window).
- **Fallo temporal de conectividad o persistencia modular por sección**: Si la consulta a la base de datos falla globalmente o la carga útil de una sección específica resulta corrupta, el Storefront debe aplicar aislamiento de fallo modular: la sección afectada activa su fallback estático institucional sin emitir pantallas de error, permitiendo que las demás secciones rendericen su contenido dinámico publicado con total normalidad.
- **Textos inusualmente extensos y desbordamientos de diseño**: Los campos de texto tienen límites duros cuantitativos validados en frontend y backend. Si se alcanzan textos largos dentro del límite, la interfaz pública debe manejarlos mediante envoltura elástica (`overflow-wrap: break-word`, `hyphens: auto`) sin desbordar contenedores ni alterar la sincronización de las animaciones de scroll y tarjetas apiladas. El formulario administrativo alertará visualmente al superar el 90% del límite de caracteres permitido.
- **Eliminación accidental de un logotipo o imagen sin reemplazo**: Si se remueve una imagen o logotipo sin proporcionar uno nuevo, el sistema debe restaurar automáticamente el activo institucional predeterminado (isologos vectoriales o portada prototipo) garantizando que ningún componente quede desprovisto de imagen.
- **Publicación con campos obligatorios vacíos en borrador**: Si el operador guardó un borrador parcial e intenta publicarlo, el sistema debe bloquear la publicación e indicar visualmente con mensajes de validación cuáles campos obligatorios deben ser completados.
- **Caducidad de sesión durante la edición**: Si la sesión de administración expira mientras el operador edita un borrador, el formulario debe almacenar temporalmente los cambios en `sessionStorage`, desplegar un modal de reautenticación in-situ sin recarga completa de la página y reanudar la persistencia tras autenticarse con éxito.
- **Concurrencia entre operadores y resolución de conflictos**: Cada guardado incluye un identificador de revisión (`revision_id` o `updated_at`). Si un operador intenta guardar o publicar sobre una versión que ya fue alterada por otro usuario, el sistema bloquea la sobreescritura, notifica el conflicto de concurrencia y ofrece la opción de recargar la versión más reciente para fusionar cambios.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer un módulo accesible dentro del panel de administración denominado "Storefront" (`/admin/storefront`) para centralizar la configuración de contenido de la página principal, cumpliendo con estándares de accesibilidad WCAG 2.1 AA (área táctil mínima de 44px vía `--min-touch-target`, navegación completa por teclado y `:focus-visible`).
- **FR-002**: El panel de administración DEBE permitir gestionar de manera diferenciada los logotipos para variante **Dark** (superficies oscuras) y variante **Light** (superficies claras) aplicables a:
  - Header institucional (dimensiones recomendadas: máx 180×48 px).
  - Header flotante / cápsula inmersiva (dimensiones recomendadas: máx 32×32 px).
  - Footer corporativo (dimensiones recomendadas: máx 180×48 px).
  Formatos de imagen permitidos taxativamente: SVG (`image/svg+xml`), PNG (`image/png`) y WebP (`image/webp`).
- **FR-003**: El administrador DEBE permitir previsualizar interactivamente los logotipos cargados sobre fondos simulados de contraste (superficie asfalto oscura `#171717` y superficie marfil clara `#F1ECE4`) antes de persistir los cambios.
- **FR-004**: El Storefront DEBE seleccionar y renderizar automáticamente la variante adecuada de logotipo (Dark o Light) en tiempo real según el tema seleccionado por el usuario (`data-theme`) y el contexto visual de contraste de cada componente:
  - Header y Footer: se rigen por el atributo `data-theme` global de `<html>`.
  - Header flotante (cápsula inmersiva): conmuta deterministamente según el valor del atributo `data-theme` de la sección activa bajo el observador de scroll o superficie de contraste (sección oscura / luminancia Y < 0.18 despliega logotipo Dark; sección clara / Y >= 0.18 despliega logotipo Light) con transición CSS suave de 300 ms.
- **FR-005**: El sistema DEBE permitir administrar los siguientes contenidos de la sección **HERO**, aplicando la siguiente demarcación formal y límites de caracteres:
  - Texto de insignia o badge editorial superior `[Obligatorio]`: máx 40 caracteres.
  - Título principal (H1) con soporte de salto de línea intencional `[Obligatorio]`: máx 100 caracteres.
  - Párrafo de bajada / lead editorial `[Obligatorio]`: máx 250 caracteres.
  - Texto del botón de llamado a la acción primario (CTA) `[Obligatorio]`: máx 35 caracteres.
  - Texto de la franja de respaldo / prueba rápida (*proof strip*) `[Obligatorio]`: máx 60 caracteres.
  - Imagen de portada principal `[Obligatorio]`: relación de aspecto 4:5 (resolución recomendada 540×675 px), con texto alternativo accesible `alt_text` `[Obligatorio]` (máx 150 caracteres).
- **FR-006**: El sistema DEBE permitir administrar los siguientes contenidos de la sección **TAGLINE REVEAL**:
  - Etiqueta o badge del manifiesto `[Obligatorio]`: máx 40 caracteres.
  - Texto completo del manifiesto de postura gráfica `[Obligatorio]`: máx 180 caracteres.
- **FR-007**: El sistema DEBE permitir administrar los siguientes contenidos de la sección **BENEFICIOS** bajo una estructura de cardinalidad controlada de hasta 4 beneficios:
  - Insignia o badge superior `[Opcional]`: máx 40 caracteres.
  - Título principal de la sección (H2) `[Obligatorio]`: máx 80 caracteres.
  - Párrafo descriptivo o subtítulo `[Opcional]`: máx 200 caracteres.
  - Colección de tarjetas de beneficio (mínimo 1, máximo 4 tarjetas) `[Obligatorio]`: para cada tarjeta, título `[Obligatorio]` (máx 50 caracteres), descripción detallada `[Obligatorio]` (máx 180 caracteres), e icono o recurso gráfico asociado `[Opcional]` (SVG/WebP/PNG, relación 1:1, máx 48×48 px) con soporte de carga, reemplazo y previsualización in-situ.
- **FR-008**: El sistema DEBE permitir administrar los siguientes contenidos de la sección **CÓMO FUNCIONA** manteniendo la estructura fija de 3 pasos secuenciales:
  - Insignia o badge superior `[Opcional]`: máx 40 caracteres.
  - Título principal de la sección (H2) `[Obligatorio]`: máx 80 caracteres.
  - Subtítulo explicativo del proceso `[Opcional]`: máx 200 caracteres.
  - Contenido editable para cada uno de los 3 pasos fijos del recorrido `[Obligatorio]`: título del paso `[Obligatorio]` (máx 50 caracteres), descripción `[Obligatorio]` (máx 180 caracteres), e icono o recurso gráfico `[Opcional]` (relación 1:1, máx 48×48 px) con previsualización y reemplazo, manteniendo inalterable su numeración secuencial ('01', '02', '03') y alineación temporal.
- **FR-009**: El sistema DEBE permitir administrar exclusivamente los encabezados editoriales y textos guía de la sección **DROP GALLERY**, manteniendo la provisión y el orden de los productos y colecciones gobernados automáticamente por el catálogo activo:
  - Texto de categoría o eyebrow superior `[Opcional]`: máx 40 caracteres.
  - Título editorial del pasillo de autor (H2) `[Obligatorio]`: máx 80 caracteres.
  - Mensaje guía de desplazamiento para escritorio `[Obligatorio]`: máx 40 caracteres (ej. "Desplázate para avanzar").
  - Mensaje guía de desplazamiento táctil `[Obligatorio]`: máx 40 caracteres (ej. "Desliza para avanzar").
  - Texto de acción de la etiqueta proyectada en prendas `[Obligatorio]`: máx 20 caracteres (ej. "Ver").
- **FR-010**: El sistema DEBE permitir administrar de forma dinámica la sección **PRUEBA SOCIAL**:
  - Insignia superior `[Opcional]`: máx 40 caracteres.
  - Título principal de la sección (H2) `[Obligatorio]`: máx 80 caracteres.
  - Subtítulo contextual `[Opcional]`: máx 200 caracteres.
  - Indicadores numéricos destacados / estadísticas (1 a 4 métricas) `[Obligatorio]`: cifra destacada `[Obligatorio]` (máx 15 caracteres) y etiqueta descriptiva `[Obligatorio]` (máx 60 caracteres).
  - Colección dinámica de testimonios (mínimo 1) con soporte para añadir, editar, eliminar y reordenar mediante controles posicionales (botones arriba/abajo e ingreso de posición numérica): cita textual `[Obligatorio]` (máx 300 caracteres), nombre del autor `[Obligatorio]` (máx 60 caracteres), rol o profesión `[Opcional]` (máx 60 caracteres), ciudad `[Opcional]` (máx 40 caracteres) y referencia de prenda vinculada `[Opcional]` (máx 60 caracteres).
- **FR-011**: El sistema DEBE permitir administrar de forma dinámica la sección **FAQ**, permitiendo añadir, editar, eliminar y reordenar mediante controles ascendentes/descendentes e índice numérico:
  - Insignia superior `[Opcional]`: máx 40 caracteres.
  - Título principal de la sección (H2) `[Obligatorio]`: máx 80 caracteres.
  - Subtítulo `[Opcional]`: máx 200 caracteres.
  - Lista de pares de preguntas y respuestas: pregunta `[Obligatorio]` (máx 150 caracteres) y respuesta `[Obligatorio]` (máx 500 caracteres).
- **FR-012**: El sistema DEBE sincronizar automáticamente el contenido de las preguntas frecuentes administradas con los datos estructurados Schema.org (`FAQPage`) inyectados en el `<head>` del Storefront al momento de publicar los cambios, validando que el marcado cumpla rigurosamente con los estándares de Google Rich Results sin errores ni advertencias.
- **FR-013**: El sistema DEBE permitir administrar los siguientes contenidos de la sección **CTA FINAL**:
  - Insignia superior `[Opcional]`: máx 40 caracteres.
  - Título principal de llamado a la acción `[Obligatorio]`: máx 80 caracteres.
  - Descripción persuasiva `[Obligatorio]`: máx 250 caracteres.
  - Texto del botón primario de acción `[Obligatorio]`: máx 35 caracteres.
  - Texto del divisor hacia la comunidad de acceso prioritario `[Opcional]`: máx 60 caracteres.
  - Bloque de captación de interesados (*lead capture*): título `[Obligatorio]` (máx 60 caracteres) y descripción explicativa `[Obligatorio]` (máx 200 caracteres).
- **FR-014**: El sistema DEBE validar la integridad y seguridad de los datos antes de permitir guardar cambios:
  - Validación de campos obligatorios no vacíos y cumplimiento estricto de longitudes máximas.
  - Límites duros multimedia: tamaño máximo de 10 MB (10,485,760 bytes) por archivo, formatos admitidos exclusivamente `image/svg+xml`, `image/webp`, `image/png`, `image/jpeg` y `image/avif`.
  - Validación obligatoria por *magic bytes* independiente de la extensión declarada.
  - Desinfección estricta de archivos SVG (eliminación de `<script>`, atributos de eventos inline `onload`/`onerror`, `<foreignObject>`, `<iframe>` y entidades externas XML/XXE).
  - Rechazo categórico de archivos políglotas o binarios con scripts incrustados.
- **FR-015**: El sistema DEBE implementar un flujo de trabajo con separación estricta de estados **Borrador (Draft)** y **Publicado (Published)**:
  - Acción "Guardar Borrador": Persiste las modificaciones en el entorno administrativo permitiendo su edición continua y previsualización sin alterar el Storefront visible a los visitantes.
  - Acción "Publicar Cambios": Valida la completitud de todos los campos obligatorios y promueve el borrador a versión publicada activa consumida por el Storefront público.
  - Acción "Descartar Borrador": Restablece los valores del borrador a la versión actualmente publicada previa confirmación modal del operador.
  - Indicadores de estado jerárquicos: Insignia global "Cambios sin publicar" en la cabecera principal del módulo y etiquetas puntuales "Modificado en borrador" en cada sección alterada.
- **FR-016**: La persistencia de los contenidos DEBE quedar respaldada en el sistema de almacenamiento centralizado de la plataforma, asociando la trazabilidad de auditoría (`audit.change_log`): identidad del operador autenticado, marca de tiempo ISO 8601, sección modificada y registro de diferencias (diff) estructurado con valores anteriores (`old_values`) y nuevos (`new_values`).
- **FR-017**: En caso de indisponibilidad del servicio de persistencia o detección de cargas útiles corruptas, el Storefront DEBE aplicar aislamiento de fallos modular y utilizar valores predeterminados seguros (*graceful fallbacks*) por sección, garantizando que el sitio nunca se muestre incompleto o emita pantallas de error.
- **FR-018**: Las operaciones de gestión de contenido en el panel DEBEN integrarse con el Modo Demostración de la plataforma (`sessionStorage`), permitiendo evaluaciones y pruebas completas en entornos locales sin realizar peticiones de red externas.
- **FR-019**: El sistema DEBE garantizar la inmunidad de seguridad en el procesamiento y renderizado de texto:
  - Sanitización estricta y escape determinista para neutralizar Stored XSS y vectores de scripting (`<script>`, eventos DOM inline, enlaces `javascript:`).
  - Inmunidad contra contaminación de prototipos (`__proto__`, `constructor`) y mitigación de DOM Clobbering (prohibición de atributos `id` o `name` que colisionen con propiedades del documento o window).
- **FR-020**: El sistema DEBE garantizar el cumplimiento de estándares de accesibilidad WCAG 2.1 AA en todas las interfaces administrativas y secciones dinámicas del Storefront:
  - Contraste de color mínimo de 4.5:1 para texto estándar y 3:1 para texto de gran escala o componentes gráficos interactivos.
  - Atributos `alt` obligatorios y descriptivos para imágenes de contenido, o `aria-hidden="true"` para elementos decorativos.
  - Gestión de foco visible (`:focus-visible`) y soporte total de navegación por teclado en acordeones, carruseles, selectores y modales de confirmación.
- **FR-021**: El sistema DEBE garantizar resiliencia de sesión, concurrencia y estabilidad visual:
  - En caso de caducidad de sesión durante la edición, el sistema preserva el borrador en `sessionStorage` y despliega un diálogo de reautenticación in-situ sin recarga completa de página.
  - Control de concurrencia optimista (`revision_id` / `updated_at`) para prevenir sobreescrituras accidentales entre múltiples operadores.
  - Estabilidad visual con cero desplazamiento acumulado de diseño (Cumulative Layout Shift, CLS < 0.05), garantizando dimensiones y `aspect-ratio` predefinidos en todos los contenedores de medios antes y durante la hidratación.

### Key Entities

- **StorefrontSettingsRecord**: Entidad principal que almacena el estado del contenido del Storefront, diferenciando entre la versión `draft` (borrador en trabajo) y la versión `published` (activa en producción), con marcas de tiempo, número de revisión (`revision_id`), diffs y auditoría de operador.
- **BrandLogosConfiguration**: Configuración de logotipos del sitio que agrupa las referencias de imagen para variantes Dark y Light asignables al Header, Header flotante y Footer, con dimensiones y formatos SVG/PNG/WebP validados.
- **StorefrontSectionContent**: Estructura de contenido asociada a cada una de las 8 secciones del Storefront (Hero, Tagline, Beneficios, Cómo Funciona, Drop Gallery, Prueba Social, FAQ, CTA Final), conteniendo títulos, subtítulos, badges, descripciones, enlaces, referencias a imágenes y listas de elementos estructurados con demarcación de obligatoriedad y límites de caracteres.
- **BenefitCardContent**: Representa un ítem individual de beneficio (hasta 4) con título obligatorio, descripción obligatoria y referencia a recurso visual/icono opcional (1:1).
- **ProcessStepContent**: Representa uno de los 3 pasos secuenciales fijos del flujo de compra con número fijo ('01', '02', '03'), título obligatorio, descripción obligatoria y recurso visual opcional (1:1).
- **TestimonialContent**: Representa un testimonio de cliente en colección dinámica con orden relativo, cita obligatoria, autor obligatorio, ocupación opcional, ciudad opcional y prenda adquirida opcional.
- **FaqItemContent**: Representa un par de pregunta obligatoria y respuesta obligatoria en colección dinámica con orden relativo para el acordeón interactivo y marcado SEO.
- **StatMetricContent**: Representa una métrica de impacto con cifra obligatoria y etiqueta descriptiva obligatoria.
- **MediaReference**: Referencia a un activo de imagen procesado (identificador, URL pública, dimensiones, tipo MIME verificado, hash SHA-256 y texto alternativo).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los elementos tipográficos e imágenes descritos para las 8 secciones y los 3 componentes de cabecera/pie pueden ser modificados desde el panel administrador sin requerir edición manual de archivos de código fuente.
- **SC-002**: Un operador administrativo puede guardar un borrador, verificar su estado y publicar los cambios, viéndolos reflejados en el Storefront en menos de 1 minuto tras la confirmación de publicación.
- **SC-003**: La conmutación entre modo oscuro y modo claro en el Storefront muestra la variante correcta de logotipo en el 100% de las pruebas en Header, Header flotante y Footer sin desfase visual perceptible ni pérdida de nitidez.
- **SC-004**: En caso de indisponibilidad del servicio de persistencia, primer arranque o corrupción en el payload de una sección, el Storefront aplica aislamiento modular y carga al 100% sus elementos visuales y textos utilizando los valores de reserva sin arrojar errores visibles al visitante.
- **SC-005**: Las validaciones del panel de administración impiden el guardado y la publicación con tasa de error del 0% ante intentos de ingresar imágenes con formatos no autorizados, archivos que superen 10 MB, archivos que fallen la prueba de magic bytes, o dejar campos obligatorios en blanco.
- **SC-006**: La experiencia de navegación, fluidez de animaciones cinematográficas de scroll (3 pasos de Cómo Funciona, revelado palabra a palabra de Tagline y lienzo 3D de Drop Gallery) se mantienen idénticas a la versión estática original tras la integración dinámica de contenidos.
- **SC-007**: El marcado JSON-LD Schema.org `FAQPage` generado supera la validación en la herramienta oficial Google Rich Results Test con 0 errores y 0 advertencias críticas en el 100% de las ejecuciones.
- **SC-008**: Cero vulnerabilidades de Stored XSS, inyección de scripts, contaminación de prototipos o DOM Clobbering detectables en las auditorías de seguridad sobre los campos de texto enriquecido o plano administrados.
- **SC-009**: La hidratación dinámica de contenidos y activos gráficos mantiene una métrica de Cumulative Layout Shift (CLS) inferior a 0.05 y preserva el cumplimiento de accesibilidad WCAG 2.1 AA en todas las secciones públicas y del panel.

## Assumptions

- **A-001**: Los administradores que gestionan contenido poseen credenciales autorizadas con rol de administración en la plataforma ZAVEN.
- **A-002**: Las imágenes cargadas por los administradores se ajustan a las recomendaciones de peso y proporciones visuales definidas para cada sección (ej. relación 4:5 en portada del Hero, 1:1 en iconos de beneficios y pasos).
- **A-003**: La estructura de diseño base de las secciones (disposición en rejilla, tipografía corporativa Montserrat y paleta de colores institucional) permanece inalterable por el CMS, modificándose el contenido informativo, textual y gráfico.
- **A-004**: La integración de la gestión de contenido aprovecha el flujo y la infraestructura existente de carga de activos multimedia de la plataforma (`/admin/v1/media/upload`, ADR-0007 y Cloudinary).
- **A-005**: La sección DROP GALLERY conserva su integración directa con el catálogo de colecciones activas, gestionando el CMS exclusivamente sus textos editoriales y pistas de interacción.
- **A-006**: Las secciones BENEFICIOS (máximo 4 tarjetas) y CÓMO FUNCIONA (3 pasos fijos) mantienen cardinalidades estables para proteger las cinemáticas de scroll y la simetría de diseño.
