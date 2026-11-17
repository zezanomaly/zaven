# Feature Specification: Experiencia de Scroll Inmersiva y Header Flotante (Storefront ZAVEN INICIO)

**Feature Branch**: `026-immersive-scroll-header`

**Created**: 2026-11-10

**Status**: Draft

**Input**: User description: "Historia de Usuario: Experiencia de Scroll Inmersiva y Header Flotante Storefront ZAVEN INICIO. Transformar la pantalla de INICIO del Storefront en una experiencia de navegación fluida, elegante y visualmente coherente, donde cada animación tenga un propósito narrativo y refuerce la identidad de moda de autor ilustrada de ZAVEN sin librerías externas ni sobrecostes de rendimiento."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Header Flotante Transparente y Transición Respetuosa a Modo Scrolled (Priority: P1)

Como visitante del Storefront de ZAVEN, quiero que el encabezado principal nazca completamente transparente y suspendido sobre la fotografía del Hero, y que al hacer scroll descienda una sutil capa semitransparente con respaldo visual, para disfrutar de una sensación de ligereza editorial inicial sin perder legibilidad ni orientación al navegar por el resto del sitio.

**Why this priority**: Es el primer impacto visual de la marca y la guía de navegación permanente; define la personalidad etérea de "elementos flotantes" y garantiza la usabilidad en todas las secciones.

**Independent Test**: Cargar la página de inicio en la parte superior (`scrollY = 0`): verificar que el encabezado no tiene barra sólida, bordes ni fondos opacos, mostrando únicamente el logotipo y enlaces de navegación sobre el fondo del Hero. Al hacer scroll hacia abajo superando los 50px, constatar que adquiere suavemente el fondo al 85% de opacidad, sombra sutil y borde inferior delimitador, recuperando la transparencia al volver arriba.

**Acceptance Scenarios**:

1. **Given** que el usuario carga la página de inicio y se encuentra en el Hero (`scrollY = 0`), **When** visualiza el encabezado (`role="banner"`), **Then** el contenedor presenta fondo completamente transparente (`background: transparent`), sin borde inferior ni sombra de caja, flotando de forma limpia sobre el fondo del Hero en modo oscuro (`#111110`) o claro (`#F3EEE5`).
2. **Given** que el usuario se desplaza verticalmente y supera el umbral de 50 píxeles (`scrollY > 50px`), **When** se evalúa el encabezado, **Then** transiciona de forma fluida en 250ms con aceleración suavizada (`ease`) a un estado con fondo semitransparente al 85% (`color-mix(in srgb, var(--color-canvas-base) 85%, transparent)`), sombra de elevación mínima (`0 1px 3px rgba(0,0,0,0.15)`), borde inferior sutil (`1px solid var(--color-border-subtle)`) y sombra de texto tenue (`text-shadow: 0 1px 2px rgba(0,0,0,0.3)`) en logotipo y enlaces.
3. **Given** que el usuario hace scroll hacia arriba y retorna al Hero (`scrollY <= 50px`), **When** cruza el umbral de regreso, **Then** el encabezado revierte suavemente a su estado de transparencia absoluta sin parpadeos visuales (*flicker*).
4. **Given** un navegador web sin soporte para la función CSS `color-mix()`, **When** el encabezado pasa al estado scrolled, **Then** se activa la degradación funcional elegante aplicando fondo opaco `var(--color-canvas-base)` garantizando el 100% de contraste y legibilidad.

---

### User Story 2 - Entrada Escalonada Editorial y Parallax Sutil en Hero Above the Fold (Priority: P1)

Como visitante recién llegado a la página de inicio, quiero presenciar una entrada secuencial, refinada y legible de los textos del Hero mientras la prenda principal revela una ligera sensación de profundidad tridimensional al iniciar el desplazamiento, para sentir que entro en un catálogo de autor artesanal y no en una tienda genérica estática.

**Why this priority**: Constituye la bienvenida inmediata *above the fold* y la invitación central a la conversión comercial hacia el llamado a la acción "Explorar colección".

**Independent Test**: Cargar la página en escritorio y observar la secuencia de entrada automática sin tocar el scroll: el badge, título, lead, botón primario y prueba social deben ingresar con un escalonado armónico de 100ms. Al desplazar la rueda del ratón, verificar que la imagen de la prenda se desplaza a una velocidad sutilmente menor (15%) respecto al contenido.

**Acceptance Scenarios**:

1. **Given** que se carga la página de inicio en el navegador, **When** el Hero se despliega inicialmente sin requerir interacción de scroll, **Then** los 5 elementos de contenido (badge de drop, título tipográfico, párrafo lead, contenedor del botón CTA "Explorar colección" y tira social de 100 unidades) entran con una coreografía escalonada con retraso de 100ms por elemento, transitando de opacidad 0 a 1 y elevación de 20px a 0 con curva `cubic-bezier(0.22, 1, 0.36, 1)` en 600ms.
2. **Given** un usuario navegando en pantalla de escritorio (`>= 1024px`) con puntero preciso, **When** realiza desplazamiento vertical sobre la sección Hero, **Then** el contenedor de la imagen de la prenda (proporción 4:5 con radio de 8px) ejecuta un desplazamiento parallax suave al 15% de la velocidad de scroll (`translateY(-scrollY * 0.15)`).
3. **Given** un usuario que interactúa con el botón "Explorar colección", **When** hace clic o pulsa la tecla enter sobre él, **Then** se ejecuta el desplazamiento fluido hacia `#drop-activo` y se registra el evento de telemetría correspondiente sin interferencias con las animaciones de entrada.

---

### User Story 3 - Revelado Rítmico y Sosegado del Manifiesto de Postura (Priority: P2)

Como lector interesado en el concepto de marca de ZAVEN, quiero que las palabras del "Manifiesto de postura" se revelen progresivamente a medida que bajo por la página con un ritmo pausado y anticipado, para percibir el texto como una declaración de autor que gana voz con mi avance.

**Why this priority**: Refuerza la identidad editorial de la marca ("moda de autor ilustrada") y transforma una simple cita textual en un momento contemplativo memorable.

**Independent Test**: Desplazarse lentamente desde el Hero hacia la sección "Manifiesto de postura": constatar que la primera palabra comienza su revelado antes de alcanzar el centro de la pantalla (gracias al margen de -20%) y que cada término transiciona con suavidad durante 600ms, desvinculando inmediatamente su observador tras activarse.

**Acceptance Scenarios**:

1. **Given** que el usuario baja desde el Hero y la sección del Manifiesto se aproxima a la ventana de visualización, **When** el margen inferior alcanza `-20%` del viewport (`rootMargin: '0px 0px -20% 0px'`), **Then** las palabras individuales (`span.reveal-word`) comienzan su transición individual desde `opacity: 0.28; transform: translateY(4px)` hacia `opacity: 1; transform: translateY(0)`.
2. **Given** que una palabra del manifiesto cruza el umbral de activación, **When** se aplica el estado activo, **Then** la transición dura 600ms facilitando una lectura fluida y natural.
3. **Given** que una palabra ha completado su revelado, **When** se examina el observador de intersección, **Then** el elemento es desobservado (`unobserve`) de inmediato, garantizando cero sobrecosto de cálculo o escucha en desplazamientos posteriores.

---

### User Story 4 - Revelado en Cascada Escalonada y Micro-profundidad en Beneficios de Marca (Priority: P2)

Como comprador que busca calidad y autenticidad, quiero que los pilares y beneficios de confección de ZAVEN se revelen en una secuencia armoniosa al entrar en pantalla y exhiban un micro-relieve táctil en sus iconos, para comprender con claridad el valor artesanal sin encontrar una pared abrumadora de tarjetas estáticas.

**Why this priority**: Descompone la cuadrícula de 4 tarjetas en una narrativa visual digestible que guía el orden de lectura y eleva la percepción de manufactura rigurosa.

**Independent Test**: Desplazarse hasta la sección "Diseñado con intención, confeccionado con rigor": verificar que las cuatro tarjetas emergen en cascada con 120ms de diferencia entre sí. En escritorio, comprobar que los iconos tienen un micro-desplazamiento del 5% al hacer scroll.

**Acceptance Scenarios**:

1. **Given** que el usuario desciende hacia la sección de beneficios, **When** el contenedor `.benefits-grid` cruza el margen inferior del viewport con `rootMargin: '0px 0px -15% 0px'` y un umbral mínimo de 0.1, **Then** las cuatro tarjetas (`.benefit-card`) se revelan secuencialmente con un retraso escalonado de 120ms multiplicado por su índice (`delay: index * 120ms`), transitando de opacidad 0 y `translateY(30px)` a opacidad 1 y posición original.
2. **Given** un entorno de escritorio (`>= 1024px`) con soporte de puntero de precisión (`hover: hover`), **When** el usuario realiza scroll mientras la sección de beneficios está a la vista, **Then** las cajas de icono (`.benefit-icon-box`) aplican un micro-parallax al 5% de la velocidad de scroll (`translateY(-scrollY * 0.05)`).
3. **Given** una tarjeta de beneficio completamente revelada, **When** el usuario posa el cursor sobre ella (*hover*), **Then** se activa limpiamente la micro-interacción de elevación (`translateY(-2px)`) y cambio sutil de borde sin colisionar ni cancelar la animación de entrada previa.

---

### User Story 5 - Línea Narrativa Continua y Revelado Alternado en el Proceso de Compra (Priority: P2)

Como potencial comprador, quiero que la sección "Cómo funciona la compra de autor" se sienta como una historia unitaria y conectada mediante una línea de progreso que se va dibujando mientras bajo, con los pasos alternando sutilmente su entrada, para entender la simplicidad y cercanía del proceso sin percibir tarjetas inconexas.

**Why this priority**: Es la pieza narrativa central de la compra asistida (selección, WhatsApp, recepción numerada); elimina la fricción psicológica de compra mostrando un flujo guiado continuo.

**Independent Test**: Desplazarse hacia la sección "Cómo funciona": constatar que la línea vertical central se dibuja sincronizada al scroll entre los tres pasos, que los pasos impares entran desde la izquierda y los pares desde la derecha al llegar a la mitad de la pantalla, y que los números tienen un micro-parallax del 10% en escritorio.

**Acceptance Scenarios**:

1. **Given** que el usuario llega a la sección "Cómo funciona", **When** realiza scroll vertical a lo largo de la cuadrícula `.how-grid`, **Then** una línea de progreso vertical continua central conecta los badges de número de paso (01, 02, 03) mediante un pseudo-elemento CSS (`.how-grid::before` o `.progress-line-track::after`) utilizando `transform: scaleY()` gobernado por la variable CSS `--scroll-progress`, descartando SVG inline para garantizar 0 sobrecoste en el árbol DOM y máxima aceleración por GPU, completándose en su totalidad (`scaleY(1)`) cuando el paso 03 entra plenamente en el viewport.
2. **Given** que los pasos de compra entran en el área de lectura (50% del viewport), **When** se dispara la visibilidad de cada tarjeta, **Then** las tarjetas impares (01 y 03) entran desde la izquierda (`translateX(-20px)` hacia 0) y la tarjeta par (02) entra desde la derecha (`translateX(20px)` hacia 0) con opacidad progresiva en 500ms.
3. **Given** visualización en escritorio (`>= 1024px`), **When** se produce el desplazamiento, **Then** los badges circulares con los números de paso exhiben un micro-parallax sutil al 10% (`translateY(-scrollY * 0.1)`), reforzando la jerarquía secuencial.
4. **Given** una pantalla móvil o estrecha (`< 900px` o `< 768px`), **When** se visualiza la sección de cómo funciona, **Then** la línea de progreso vertical se adapta de forma simplificada o se desactiva, preservando la legibilidad directa en una sola columna vertical con revelado natural.

---

### User Story 6 - Accesibilidad Universal, Respeto a Movimiento Reducido y Rendimiento a 60 FPS (Priority: P1)

Como usuario con sensibilidad al movimiento, o navegando desde un dispositivo móvil o equipo de especificaciones moderadas, quiero que la página respete mis preferencias de accesibilidad y funcione con total fluidez, para que las animaciones nunca me causen mareo ni degraden el rendimiento de mi navegación.

**Why this priority**: Cumplimiento ético y legal estricto de accesibilidad (WCAG 2.1 AA) y salvaguarda de la experiencia de usuario en todo el espectro de dispositivos.

**Independent Test**: Activar en el sistema operativo la opción "Reducir movimiento" (`prefers-reduced-motion: reduce`) y recargar la página: constatar que todo el contenido aparece instantáneamente sin transiciones, sin parallax y sin línea animada. En un dispositivo táctil, comprobar que el scroll se mantiene a 60 fps estables sin tirones.

**Acceptance Scenarios**:

1. **Given** que el sistema operativo o navegador tiene activada la preferencia `prefers-reduced-motion: reduce`, **When** el usuario navega por cualquier sección de la página de inicio, **Then** se desactivan de inmediato todos los efectos de parallax, entradas escalonadas, desplazamientos transformacionales y animaciones de línea, presentando todo el contenido visible de forma estática e instantánea.
2. **Given** un dispositivo móvil o pantalla táctil (`(hover: none) and (pointer: coarse)` o ancho menor a 1024px), **When** el usuario realiza scroll, **Then** todos los efectos de parallax (en imagen del Hero, iconos de beneficios y números de paso) se encuentran completamente deshabilitados, ejecutándose exclusivamente las transiciones de revelado escalonado con bajo consumo de CPU/GPU (< 8ms por frame) y remoción obligatoria de `will-change` al término de cada transición vía evento `transitionend` o desvinculación del observador.
3. **Given** cualquier estado del encabezado (transparente en reposo o al 85% con sombra en scroll) y cualquier tema activo (modo oscuro o modo claro), **When** se evalúa el contraste cromático de los enlaces de navegación, el logotipo y los botones interactivos, **Then** se cumple el estándar WCAG AA con un ratio de contraste mínimo de 4.5:1 respecto al fondo.
4. **Given** la navegación interactiva mediante teclado (`Tab`, `Shift+Tab`), **When** el usuario recorre los elementos del encabezado y llamados a la acción, **Then** el indicador de foco (`:focus-visible`) permanece nítido, visible y accesible en todo momento.
5. **Given** la estructura del documento y los componentes de navegación, **When** el usuario navega con lectores de pantalla o mediante el teclado, **Then** el encabezado principal DEBE contar con `role="banner"`, el contenedor de navegación DEBE implementar `role="navigation"` con atributo `aria-labelledby` referenciando al título o etiqueta del menú, las secciones DEBEN implementar `aria-labelledby` vinculado a sus encabezados correspondientes, y el enlace de salto accesible (`.skip-link` hacia `#main-content`) DEBE permanecer completamente funcional, haciéndose visible de inmediato al recibir foco inicial (`:focus` / `:focus-visible`).

---

### Edge Cases

- **Carga de página con scroll preexistente (F5 o ancla en URL)**: Si el usuario refresca la página estando a mitad del documento (`scrollY > 50px`), o accede mediante un ancla directa (`/#drop-activo`), el encabezado debe inicializarse inmediatamente en su estado scrolled al 85% sin parpadear como transparente antes de transicionar.
- **Conmutación dinámica de tema durante el scroll**: Si el usuario pulsa el `ThemeToggle` mientras el encabezado se encuentra en estado scrolled sobre cualquier sección, los tokens cromáticos (`--color-canvas-base`, `--color-border-subtle`, sombras de texto y contraste de isologos) deben adaptarse en tiempo real sin requerir recarga ni dejar artefactos visuales.
- **Desplazamiento ultrarrápido (Fling / Scroll inercial violento)**: Los detectores de scroll gobernados por `requestAnimationFrame` con detectores pasivos (`{ passive: true }`) deben garantizar que el hilo principal no se bloquee ni pierda frames, garantizando que todos los elementos que crucen el viewport queden marcados con su estado visible definitivo sin quedar congelados a mitad de transición.
- **Apertura del menú móvil en estado transparente**: Si el usuario despliega el menú hamburguesa móvil estando en `scrollY = 0`, el cajón de navegación debe desplegarse con un fondo opaco o semitransparente completo que asegure la lectura de los enlaces sin que el contenido del Hero interfiera visualmente.
- **Redimensionamiento dinámico de ventana (Resize de móvil a escritorio o viceversa)**: Al rotar una tablet o cambiar el tamaño de ventana del navegador, los observadores y cálculos de parallax deben reajustarse o desactivarse según las media queries activas sin duplicar escuchas de eventos.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El encabezado (`Header.astro`) en la página de inicio DEBE renderizarse completamente transparente (`background: transparent; border: none; box-shadow: none`) cuando la posición vertical de desplazamiento sea igual a cero (`scrollY = 0`).
- **FR-002**: El encabezado DEBE transicionar suavemente hacia un estado con fondo semitransparente al 85% (`color-mix(in srgb, var(--color-canvas-base) 85%, transparent)`), borde inferior de 1px (`var(--color-border-subtle)`) y sombra sutil (`box-shadow: 0 1px 3px rgba(0,0,0,0.15)`) cuando el scroll vertical supere los 50 píxeles (`scrollY > 50px`), aplicando una duración de 250ms con aceleración suavizada (`transition: background-color 250ms ease, box-shadow 250ms ease`).
- **FR-003**: En estado scrolled, los elementos textuales y de marca del encabezado DEBEN incorporar una sombra de texto tenue (`text-shadow: 0 1px 2px rgba(0,0,0,0.3)`) para maximizar la legibilidad sobre fondos heterogéneos de secciones posteriores.
- **FR-004**: En navegadores sin soporte para `color-mix()`, el sistema DEBE aplicar una degradación elegante aplicando fondo opaco `var(--color-canvas-base)` en estado scrolled.
- **FR-005**: La sección Hero (`Hero.astro`) DEBE coreografiar la entrada inicial de sus 5 elementos de contenido (badge, título, lead, botón CTA y tira de prueba social) con un escalonado progresivo de 100ms por elemento mediante opacidad (0 a 1) y elevación (`translateY(20px)` a 0) en 600ms con curva `cubic-bezier(0.22, 1, 0.36, 1)`.
- **FR-006**: La imagen de la prenda en el Hero DEBE ejecutar un efecto de desplazamiento parallax al 15% de la velocidad de scroll (`translateY(-scrollY * 0.15)`) exclusivamente en dispositivos de escritorio (`>= 1024px`) con soporte de puntero fino.
- **FR-007**: La sección Tagline Reveal (`TaglineReveal.astro`) DEBE activar su observador con un `rootMargin` ajustado a `'0px 0px -20% 0px'` y una duración de transición de 600ms para cada palabra individual (`span.reveal-word`).
- **FR-008**: Cada palabra revelada en el Tagline Reveal DEBE ser desvinculada del observador (`unobserve`) inmediatamente después de su activación para garantizar cero sobrecosto en desplazamientos posteriores.
- **FR-009**: La sección de beneficios (`BenefitsSection.astro`) DEBE revelar sus tarjetas en cascada escalonada (retraso de 120ms multiplicado por el índice de tarjeta) al cruzar el umbral del observador (`rootMargin: '0px 0px -15% 0px'`, `threshold: 0.1`).
- **FR-010**: Las cajas de iconos de la sección de beneficios (`.benefit-icon-box`) DEBEN aplicar un micro-parallax al 5% de la velocidad del scroll (`translateY(-scrollY * 0.05)`) únicamente en pantallas de escritorio (`>= 1024px`).
- **FR-011**: La sección "Cómo funciona" (`HowItWorksSection.astro`) DEBE trazar una línea de progreso vertical continua a lo largo del eje central entre los tres números de paso (01, 02, 03) mediante un pseudo-elemento CSS en `.how-grid` (`::before` o elemento track dedicado `.progress-line-track::after`) animado exclusivamente con `transform: scaleY()` gobernado por la propiedad `--scroll-progress` (descartando SVG inline para garantizar 0 sobrecoste en el árbol DOM y máxima aceleración GPU), sincronizándose al desplazamiento hasta alcanzar el 100% (`scaleY(1)`) cuando el último paso entra plenamente en el viewport.
- **FR-012**: Las tarjetas de paso en "Cómo funciona" DEBEN revelarse al cruzar el 50% del viewport alternando su dirección de entrada horizontal (impares de izquierda a derecha con `translateX(-20px)` a 0; pares de derecha a izquierda con `translateX(20px)` a 0) con opacidad en 500ms.
- **FR-013**: Los indicadores numéricos de paso (01, 02, 03) DEBEN exhibir un micro-parallax al 10% de la velocidad del scroll (`translateY(-scrollY * 0.1)`) exclusivamente en dispositivos de escritorio.
- **FR-014**: La orquestación de la línea de progreso y las tarjetas de la sección "Cómo funciona" DEBE gestionarse mediante un único observador de intersección en el contenedor `.how-grid` con `rootMargin: '0px 0px -25% 0px'`.
- **FR-015**: Ante la directiva de accesibilidad `prefers-reduced-motion: reduce`, el sistema DEBE anular instantáneamente todo movimiento de parallax, escalonados de tiempo y transiciones cinéticas, mostrando todo el contenido de forma estática inmediata.
- **FR-016**: En dispositivos móviles y táctiles (`(hover: none) and (pointer: coarse)` o pantallas `< 1024px`), el sistema DEBE desactivar por completo todos los cálculos de parallax, manteniendo únicamente los revelados escalonados optimizados con aceleración por hardware.
- **FR-017**: La implementación DEBE ser estrictamente nativa de la plataforma web (Astro, CSS moderno, IntersectionObserver, requestAnimationFrame) sin dependencias ni librerías de animación externas (GSAP, Framer Motion, Lenis, AOS u otras). La promoción de capas de renderizado en GPU mediante la propiedad `will-change: transform, opacity` DEBE aplicarse de forma estrictamente dinámica únicamente al inicio de una animación o desplazamiento cinético activo, y DEBE removerse de inmediato (`will-change: auto`) al concluir la transición escuchando el evento `transitionend` o mediante el ciclo de vida del IntersectionObserver, previniendo la saturación de memoria de capas compuestas.
- **FR-018**: Las animaciones e interacciones preexistentes (micro-interacciones hover en tarjetas y botones, conmutación de tema claro/oscuro, menú hamburguesa móvil y telemetría de clics y profundidad de scroll) DEBEN permanecer 100% operativas sin regresiones.
- **FR-019**: El alcance de la experiencia inmersiva y el encabezado flotante DEBE restringirse exclusivamente a la página principal de INICIO (`/`), preservando el comportamiento estándar en el resto de páginas del Storefront a menos que se especifique en el futuro.
- **FR-020**: El sistema DEBE garantizar la semántica de accesibilidad estructural manteniendo `role="banner"` en el encabezado principal, `role="navigation"` con atributo `aria-labelledby` en la barra de navegación, `aria-labelledby` en los títulos de sección vinculados a sus encabezados correspondientes, y la plena operatividad del enlace de salto directo al contenido principal (enlace `.skip-link` con destino `#main-content`), el cual debe volverse inmediatamente visible al recibir foco de teclado (`:focus` / `:focus-visible`).

### Key Entities

- **ScrollNavigationState**: Entidad conceptual de estado que representa la posición relativa de visualización vertical (`scrollY`) del usuario en la página, categorizada en modo "en reposo en Hero" (`scrollY <= 50px`) y modo "scrolled con respaldo" (`scrollY > 50px`).
- **SectionVisibilityContext**: Registro de intersección y visibilidad de los componentes clave de la página de inicio (Hero, Manifiesto, Beneficios, Cómo funciona), determinando qué elementos han entrado en la zona activa de lectura para detonar sus clases de visibilidad (`is-visible`, `is-active`) de manera irreversible y desobservar sus detectores.
- **ParallaxLayer**: Capa de profundidad visual aplicada a elementos específicos en pantallas de escritorio (imagen del Hero al 15%, iconos de beneficios al 5%, números de paso al 10%), calculada mediante transformaciones aceleradas por hardware (`translateY`) sin afectar el flujo del documento.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Rendimiento de desplazamiento sostenido a 60 fotogramas por segundo (tiempo de frame inferior a 16.6ms en escritorio y menor a 8ms en dispositivos móviles) a lo largo de toda la página de inicio.
- **SC-002**: El 100% de los textos y elementos interactivos del encabezado cumplen con el ratio de contraste de accesibilidad WCAG AA (mínimo 4.5:1 para texto normal y 3:1 para elementos gráficos y estados de foco) en ambos estados visuales (transparente y scrolled) tanto en modo oscuro como claro.
- **SC-003**: La coreografía completa de entrada escalonada del contenido del Hero culmina en menos de 1.1 segundos desde la carga inicial, asegurando disponibilidad inmediata del botón de llamado a la acción primario sin bloqueo de interacción.
- **SC-004**: En presencia de la preferencia `prefers-reduced-motion: reduce`, el 100% del contenido de la página aparece en 0 milisegundos sin retrasos escalonados ni desplazamientos animados.
- **SC-005**: 0 kilobytes de incremento en el peso del paquete de dependencias externas por librerías de terceros (cero dependencias externas añadidas).
- **SC-006**: 0 regresiones en los eventos de telemetría existentes: los eventos `cta_click` y los hitos de profundidad de scroll (`scroll_depth` al 25%, 50%, 75% y 100%) se registran con una precisión del 100%.
- **SC-007**: 0 errores en consola de JavaScript relacionados con APIs de observadores o bucles de animación durante todo el recorrido de la página.

## Assumptions

- **Aislamiento de página**: La experiencia inmersiva de scroll y el encabezado flotante aplican exclusivamente a la ruta de inicio (`/`). El componente `Header.astro` detecta si se encuentra en la página de inicio mediante la propiedad `currentPath` para activar la clase flotante o conservar su estilo estándar en otras rutas.
- **Compatibilidad con navegadores**: Se asume soporte nativo generalizado de `IntersectionObserver` y `requestAnimationFrame` en los navegadores objetivo (Chrome, Firefox, Safari, Edge modernos). Para entornos legacy, el contenido se degrada mostrando todos los elementos visibles de inmediato.
- **Paleta y tokens visuales**: Los fondos y bordes del encabezado scrolled y las secciones emplean exclusivamente las variables semánticas existentes del sistema de diseño ZAVEN (`--color-canvas-base`, `--color-canvas-subtle`, `--color-border-subtle`, `--color-action`, `--color-text-primary`, `--color-text-secondary`) respetando el atributo `data-theme`.
- **Estructura HTML preexistente**: Las secciones Hero, TaglineReveal, BenefitsSection y HowItWorksSection conservan sus textos y semántica estructural actual, enriqueciéndose exclusivamente con atributos, clases de estado y estilos para la coreografía de movimiento.
