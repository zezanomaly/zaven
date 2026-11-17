# Feature Specification: Rediseño Editorial del Home y Optimización de Conversión del Hero (Storefront)

**Feature Branch**: `016-storefront-home-redesign`

**Created**: 2026-10-30

**Status**: Draft

**Input**: User description: "/speckit-specify Usa la skill landing-page-design para rediseñar el home del storefront (frontend/src/pages/index.astro) y mejorar el Hero (frontend/src/components/public/Hero.astro). Trabaja sección por sección según A6 y no reconstruyas toda la página en cada iteración."

## Intake & Clarifications (A1)

- **Suposición declarada de Intake**: Se asume un único llamado a la acción (CTA) primario *above the fold* ("Explorar colección" con scroll suave al ancla `#drop-activo`), reubicando la acción secundaria "Conoce el manifiesto" fuera de la vista inicial para evitar competencia de atención; el riesgo de compra se revierte mediante la exclusividad del drop inaugural numerado de 100 piezas y la confección ética verificada en Colombia.
- **Override de Identidad**:
  - Paleta cromática: Mantener estrictamente los tokens del sistema ZAVEN (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`). Prohibido introducir colores ad-hoc o la paleta de modo oscuro de B4.
  - Tipografía: Mantener `Montserrat` (`var(--font-family-headings)`) y la fuente base actual. No aplicar B1 respecto a fuentes prohibidas/reemplazo por Geist/Manrope. Limitar el peso tipográfico a 700 (bold), eliminando pesos ultra-bold 900.
  - El resto de la Parte B (espaciado modular de B2, radios anidados B3, fondos y bordes planos B4, gradiente de texto en Hero B5, iconos sobrios tipo Phosphor B6, transiciones weighted B7, estados interactivos completos B9, requisitos de despacho B10 y sección obligatoria Tagline Reveal B11) rige de forma obligatoria.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Experiencia Above the Fold y Hero Editorial de Alta Conversión (Priority: P1)

Como visitante o cliente potencial que llega a la portada de ZAVEN, quiero comprender en menos de 5 segundos la propuesta de valor de la marca (moda urbana ilustrada de autor, serigrafía de alto gramaje y confección ética en Colombia) y acceder de inmediato a la colección activa mediante un CTA primario dominante, para explorar y adquirir piezas exclusivas sin distracciones visuales ni confusión.

**Why this priority**: Es la puerta de entrada a la experiencia de compra. Un *above the fold* recargado, con llamadas en competencia o sin claridad sobre la oferta, destruye la tasa de conversión en los primeros segundos de interacción.

**Independent Test**: Puede validarse de forma aislada cargando `frontend/src/pages/index.astro` en un navegador (tanto en vista móvil de 360px a 390px como en escritorio a 1280px+), verificando que:
1. El Hero presenta un único CTA primario visible ("Explorar colección").
2. El titular incorpora un gradiente tipográfico sutil adaptado al tema activo sin fondos con gradientes.
3. El titular y el subtítulo respetan un ancho máximo de 680px y realizan quiebres de línea semánticos sin cortar frases.
4. Al hacer clic en el botón, la vista se desplaza suavemente al bloque `#drop-activo` sin recargas de página.

**Acceptance Scenarios**:

1. **Given** un visitante que ingresa al Home en Dark Mode o Light Mode, **When** visualiza el Hero principal, **Then** el titular despliega un gradiente de texto de izquierda a derecha derivado de los tokens institucionales (`--color-text-primary` a `--color-text-secondary`) con peso tipográfico 700 (sin 900) y tamaño ajustado a la escala (`text-5xl` o `text-6xl`), sin gradientes de fondo en el contenedor.
2. **Given** un visitante en un dispositivo móvil con pantalla estrecha (360px - 390px), **When** visualiza el Hero, **Then** no se produce scroll horizontal, los márgenes respetan la escala B2 (tokens 16px/24px/32px), el botón primario tiene un área táctil de al menos 44px de altura, y la imagen del drop se visualiza con `loading="eager"`, ancho/alto explícitos y `decoding="async"`.
3. **Given** un usuario que navega mediante teclado (`Tab`, `Enter`), **When** enfoca el botón "Explorar colección", **Then** el botón despliega un anillo de foco visible nítido (`--color-focus`), y al presionar `Enter` se ejecuta la navegación suave al drop activo.

---

### User Story 2 - Tagline Reveal Interactivo con Activación Palabra a Palabra (Priority: P1)

Como visitante que desciende por la portada tras el Hero, quiero experimentar un manifiesto visual de gran tamaño tipográfico donde las palabras se iluminen y revelen progresivamente a medida que hago scroll, para interiorizar la postura artística de ZAVEN antes de entrar al catálogo.

**Why this priority**: Es un requerimiento visual obligatorio (B11) que eleva el estándar estético de la marca, creando una transición memorable entre la promesa del Hero y la exhibición de las prendas.

**Independent Test**: Puede validarse haciendo scroll descendente sobre la página y observando cómo el texto del manifiesto (mínimo 2 líneas) inicia en un tono atenuado (opacidad ~30%) y cada palabra conmuta suavemente al color pleno (`--color-text-primary`) con la curva de animación cúbica `cubic-bezier(0.22, 1, 0.36, 1)`, utilizando `IntersectionObserver` y desactivándose limpiamente si el usuario tiene `prefers-reduced-motion` activado.

**Acceptance Scenarios**:

1. **Given** un usuario que hace scroll hacia la sección del Tagline Reveal, **When** el bloque entra en el umbral del viewport, **Then** las palabras del manifiesto se activan individualmente en orden de lectura sin recalcular el layout ni degradar los 60 fps en móvil.
2. **Given** un usuario con la preferencia del sistema operativo configurada en `prefers-reduced-motion: reduce`, **When** accede a la sección, **Then** el texto se despliega directamente en su color pleno sin animaciones secuenciales ni retrasos.
3. **Given** la conmutación entre Dark Mode y Light Mode, **When** se alterna el tema, **Then** tanto el estado atenuado como el estado iluminado utilizan los tokens semánticos correspondientes al tema activo.

---

### User Story 3 - Argumentación de Valor: Beneficios Clave y Cómo Funciona (Priority: P2)

Como comprador consciente que evalúa adquirir una prenda de autor, quiero conocer de forma estructurada los beneficios diferenciales (arte original en serigrafía, algodón peinado de alto gramaje, producción ética local) y el proceso de adquisición en 3 pasos (selección, confirmación WhatsApp y entrega de pieza numerada), para superar cualquier objeción de calidad o proceso.

**Why this priority**: Convierte el interés visual en certidumbre de compra, comunicando los pilares de confección y el modelo asistido de venta sin rodeos corporativos ni clichés.

**Independent Test**: Puede validarse comprobando la presencia y redacción de las secciones de "Beneficios" (3 a 5 puntos orientados a resultados con viñeta en negrita y detalle probatorio) y "Cómo funciona" (3 pasos secuenciales claros), verificando que no existan palabras vacías ni guiones dentro de las frases.

**Acceptance Scenarios**:

1. **Given** la sección de Beneficios, **When** el usuario la inspecciona, **Then** encuentra de 3 a 5 tarjetas o bloques estructurados según la fórmula "Beneficio en negrita — Detalle probatorio", con espaciado de la escala B2 y radios conformes a la regla anidada `inner = outer - gap`.
2. **Given** la sección Cómo Funciona, **When** el usuario revisa los pasos, **Then** se presentan exactamente 3 etapas con numeración clara y descriptiva que explican la compra asistida por WhatsApp y la entrega de la pieza con certificado de autenticidad.
3. **Given** la visualización en ambos temas, **When** se conmutan los modos, **Then** los contenedores aplican fondos planos (`--color-surface-card` o `--color-canvas-subtle`) sin bordes de un solo lado ni sombras pesadas.

---

### User Story 4 - Prueba Social, Manejo de Objeciones (FAQ) y Doble Cierre de Conversión (Priority: P2)

Como usuario que se encuentra al final de la página y contempla comprar o unirse a la comunidad, quiero consultar respuestas claras a preguntas frecuentes sobre tallas, envíos y garantías, y contar con un llamado final idéntico al Hero junto a la captación de correo para próximos drops, para tomar acción de inmediato.

**Why this priority**: Resuelve las fricciones finales de compra (tiempos de entrega, cambio de talla, serigrafía) e incrementa la retención de prospectos mediante captación de leads antes de abandonar la sesión.

**Independent Test**: Puede validarse interactuando con los acordeones semánticos de la sección FAQ (8 preguntas), certificando que respondan a teclado y ratón con estados accesibles, y verificando que el botón final replique la promesa y destino del Hero.

**Acceptance Scenarios**:

1. **Given** la sección FAQ, **When** el usuario pulsa sobre una pregunta, **Then** la respuesta se despliega limpiamente con tipografía legible, sin orfandad de palabras (`text-wrap: pretty`) y sin guiones prohibidos.
2. **Given** el CTA final de la página, **When** el usuario lo visualiza, **Then** presenta el mismo texto ("Explorar colección"), destino (`#drop-activo`) y jerarquía que el botón superior.
3. **Given** el formulario de captación `LeadCaptureForm` en el cierre, **When** el usuario ingresa su correo, **Then** respeta los estados interactivos completos (hover, active scale 0.98, focus ring, loading y mensaje accesible de confirmación).

---

## Edge Cases

- **Viewport ultra-estrecho (320px - 360px)**: El texto del Hero y los botones se adaptan sin desbordamiento horizontal ni solapamiento de textos; el botón mantiene texto legible en una sola línea o con quiebre armónico y padding ajustado.
- **Conexiones móviles lentas (3G)**: La imagen del Hero cuenta con dimensiones nativas fijadas (`width="540" height="640"`) para reservar el espacio geométrico y prevenir Layout Shifts (CLS = 0); el resto de imágenes se cargan de forma diferida (`loading="lazy"`).
- **Navegación estricta con teclado y lectores de pantalla**: El enlace `skip-to-content` permite saltar directamente al contenido principal (`<main id="main-content">`); todos los controles de FAQ y enlaces cuentan con `aria-expanded`, `aria-controls` o semántica nativa `<details>/<summary>`.
- **Falta de soporte de IntersectionObserver**: Si la API no estuviera disponible en un agente de usuario legado, el Tagline Reveal se degrada graciosamente mostrando el texto completo al 100% de opacidad sin bloquear la navegación.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El componente `Hero.astro` DEBE presentar una estructura *above the fold* con:
  - Antetítulo / Badge de prueba social ("Drop Inaugural · Edición Limitada (100 piezas numeradas)").
  - Titular principal con resultado + audiencia ("Viste arte gráfico de autor <br /> sin uniformarte") con ancho máximo de 680px y quiebres semánticos.
  - Subtítulo clarificador que explica qué es la prenda y para quién es, con ancho máximo de 680px.
  - Un único botón de acción primario con el texto "Explorar colección" enlazado al ancla `#drop-activo`.
  - Imagen destacada del producto con carga inmediata (`loading="eager"`), decodificación asíncrona (`decoding="async"`) y atributos explícitos `width` y `height`.
- **FR-002**: El titular del Hero DEBE aplicar un gradiente de texto lineal de izquierda a derecha resuelto mediante variables semánticas (`--color-text-primary` hacia `--color-text-secondary` o `--color-text-muted`), adaptándose automáticamente a Dark Mode y Light Mode sin usar gradientes en fondos.
- **FR-003**: La tipografía de la portada y del Hero DEBE mantener `Montserrat` para encabezados e interfaz y el tipo base del sistema, limitando el peso máximo a 700 (bold), prohibiendo terminantemente el peso 900 (ultra-bold).
- **FR-004**: Todos los tamaños tipográficos del Home y Hero DEBEN encajar exactamente en la escala Tailwind (12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72, 96, 128 px), erradicando valores arbitrarios como `clamp(2.25rem, 5vw, 3.75rem)` sustituyéndolos por pasos definidos de la escala (ej. 48px o 60px para H1; 18px o 20px para párrafos destacados).
- **FR-005**: Todo el espaciado (padding, margin, gap) en el Home y Hero DEBE utilizar únicamente valores de la escala B2: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 y 96 px (o sus equivalentes en rems exactos / variables `--space-*`).
- **FR-006**: Todos los radios de borde DEBEN respetar la escala permitida y aplicar la fórmula anidada `inner_radius = outer_radius - gap` cuando el espacio interno sea menor a 32px y el resultado sea mayor a 2px.
- **FR-007**: Los fondos de tarjetas y secciones DEBEN ser planos; queda prohibido el uso de gradientes en fondos y el uso de bordes en un solo lado de tarjetas o contenedores.
- **FR-008**: La página DEBE incluir una sección obligatoria de **Tagline Reveal (B11)** ubicada tras el Hero o Beneficios, compuesta por mínimo dos líneas de texto de gran tamaño (`text-4xl` a `text-6xl`), donde las palabras se inicializan en tono atenuado y se activan secuencialmente una a una al scroll mediante `IntersectionObserver` con la curva cúbica de B7 (`cubic-bezier(0.22, 1, 0.36, 1)`), con degradación inmediata para `prefers-reduced-motion`.
- **FR-009**: La página DEBE incorporar una sección de **Beneficios** con 3 a 5 puntos orientados a resultados (*outcome-driven*), estructurados en negrita de beneficio seguido de detalle probatorio.
- **FR-010**: La página DEBE incorporar una sección de **Cómo Funciona** en exactamente 3 pasos secuenciales orientados al comprador.
- **FR-011**: La página DEBE incorporar una sección de **Prueba Social** con testimonios contextualizados creíbles en Colombia, sin nombres genéricos de empresas ni lenguaje corporativo ficticio.
- **FR-012**: La página DEBE incorporar una sección de **FAQ** con 8 preguntas y respuestas estructuradas semánticamente, preparadas para AEO y accesibilidad.
- **FR-013**: La página DEBE incorporar un **Llamado a la Acción Final** con idéntico copy y destino que el Hero ("Explorar colección" hacia `#drop-activo`), complementado armónicamente con el formulario de captación `LeadCaptureForm`.
- **FR-014**: Todos los interactivos (botones, enlaces, acordeones, campos de formulario) DEBEN contar con estados completos: *hover*, *active* (`transform: scale(0.98)`), *focus-visible* (`outline: 2px solid var(--color-focus)`), así como altura táctil mínima de 44px.
- **FR-015**: La iconografía empleada DEBE alinearse al estilo Phosphor en formato SVG inline sobrio y geométrico, prohibiendo librerías tipo Material Icons.
- **FR-016**: La página DEBE incluir enlace `skip-to-content`, metadatos completos SEO/AEO (`title`, `description`, `canonical`, OpenGraph, Twitter Cards y Schema JSON-LD `WebSite`, `Organization`, `FAQPage`), sin introducir dependencias externas pesadas.

---

## Key Entities & Content Models

- **LandingHeroConfig**: Objeto que define el antetítulo, titular editorial, subtítulo clarificador, texto y ancla del CTA primario, y datos de imagen optimizada (ruta, dimensiones, alt text).
- **BenefitItem**: Entidad con título del beneficio, descripción técnica/probatoria e icono temático SVG inline.
- **WorkflowStep**: Entidad de paso secuencial con número ordinal (01, 02, 03), título de acción y descripción clara.
- **TestimonialItem**: Entidad con cita textual del cliente, nombre completo, rol/perfil creativo y ciudad (Colombia).
- **FaqItem**: Entidad con identificador, pregunta explícita y respuesta concisa en lenguaje natural es-CO.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Calificación de auditoría Lighthouse (modo móvil):
  - Rendimiento (Performance) >= 85.
  - Accesibilidad (Accessibility) >= 95.
  - Mejores Prácticas (Best Practices) >= 90.
  - SEO >= 90.
- **SC-002**: Métricas Core Web Vitals en emulación móvil:
  - LCP (Largest Contentful Paint) < 2.5 segundos.
  - CLS (Cumulative Layout Shift) < 0.1.
  - INP (Interaction to Next Paint) < 200 ms.
- **SC-003**: Accesibilidad WCAG 2.1 AA cumplida rigurosamente: ratio de contraste superior a 4.5:1 en textos estándar y 3:1 en textos grandes en ambos temas (Dark y Light); foco visible y soporte de navegación por teclado en el 100% de controles.
- **SC-004**: Cero desbordamiento horizontal en todo el rango responsive de 360px a 1440px+.
- **SC-005**: Consistencia tipográfica y espacial del 100%: ningún elemento con fuentes no aprobadas ni tamaños/espaciados fuera de las escalas B1/B2/B3/B4.
- **SC-006**: Verificación empírica completa y limpia: `npm run check` y `npm run test` aprobados sin advertencias bloqueantes ni errores.

---

## Assumptions

- Se mantiene el catálogo y lógica de visualización del drop existente en `frontend/src/components/public/DropGallery.astro` como sección `#drop-activo`.
- No se modifican los contratos de API ni los componentes del backoffice (`src/pages/admin` ni `backend/`).
- La instrumentación de telemetría deja hooks listos y comentados (`trackCtaClick`, `trackScrollDepth`) vinculados al objeto global de analítica del proyecto (`window.dataLayer` / `initAnalytics`).
