# Feature Specification: Implementación de Scroll Animation Stacking Cards en Secciones de Conversión

**Feature Branch**: `030-stacking-cards-animation`

**Created**: 2026-11-15

**Status**: Draft

**Input**: User description: "Implementación de Scroll Animation Stacking Cards. Actúa como un diseñador gráfico web sénior, especialista en UX/UI, motion design y desarrollo frontend, con experiencia en la creación de experiencias web interactivas y animaciones vinculadas al desplazamiento. Quiero implementar el efecto Stacking Cards Scroll Down to See the Effect en las siguientes secciones de la interfaz: PRUEBA SOCIAL, FAQ, CTA y CTA FINAL."

---

## Clarifications

### Session 2026-11-15

- Q: ¿Qué valores numéricos exactos de escala decreciente y atenuación de profundidad deben formalizarse para las tarjetas que van quedando subyacentes en la pila? (CHK002, FR-003) → A: Escala escalonada a `0.95` para la tarjeta subyacente inmediata y tope de `0.90` para capas inferiores, con atenuación lumínica del 10% y sombra difusa de 16px, conservando el desfase superior visible de ~24px.
- Q: ¿Cómo debe formalizarse el comportamiento de la tarjeta de captación en CTA Final ante la apertura del teclado virtual móvil para prevenir saltos de layout? (CHK016, FR-009) → A: Adopción obligatoria de unidades de altura dinámicas (`min-height: 100dvh` / `100svh`) y desconexión inmediata de transformaciones de scroll ante interacción o foco interno (`:focus-within { transform: none !important; }`).
- Q: ¿Qué requisitos cuantitativos de contraste cromático deben certificarse sobre las cabeceras expuestas de las tarjetas subyacentes al aplicar atenuación en la pila? (CHK009, SC-004) → A: Exigencia explícita de ratio de contraste no menor a `4.5:1` para texto estándar y `3.0:1` para elementos tipográficos grandes sobre los bordes superiores visibles (~24px) de todas las tarjetas acumuladas en el fondo.
- Q: ¿Qué atributos de accesibilidad y seguridad deben salvaguardarse expresamente en el campo señuelo honeypot del formulario de captación durante el apilamiento? (CHK021, FR-006) → A: Preservación obligatoria de `name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"` y exclusión absoluta del árbol de accesibilidad y foco interactivo.
- Q: ¿Cómo deben formalizarse los mecanismos de sincronización determinista ante enlaces ancla directos, los tokens semánticos institucionales y las restricciones de dependencias externas? (CHK017, CHK027, CHK030) → A: Sincronización determinista inmediata a 0ms en carga/deep-links, uso exclusivo de tokens semánticos institucionales (`--color-surface-card`, `--color-border-subtle`, `--color-action`), preservación de telemetría de scroll depth (`25%`, `50%`, `75%`, `100%`), desbordamiento accesible en FAQ extensas (`overflow-y: auto`) con supresión de puntero en flick scrolling, y prohibición taxativa de librerías externas de animación pesadas (GSAP, ScrollMagic, Framer Motion).

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Experiencia de Apilamiento Progresivo (Stacking Cards) en Prueba Social (Priority: P1)

Como visitante o cliente potencial que explora la página de ZAVEN tras conocer la propuesta de valor y las prendas de autor, quiero que los testimonios reales y las métricas de la marca se presenten mediante un efecto táctil de tarjetas que se apilan progresivamente al hacer scroll hacia abajo, para experimentar la acumulación de confianza, exclusividad y respaldo comunitario de forma cinematográfica y ordenada.

**Why this priority**: La Prueba Social es el núcleo de credibilidad previa a la decisión de compra. El apilamiento visual tangible refuerza la percepción de volumen y calidad de la comunidad creativa de ZAVEN sin exigir scroll lateral forzado ni saturar el espacio vertical.

**Independent Test**: Puede validarse de forma independiente navegando hacia la sección de Prueba Social y realizando desplazamiento vertical:
1. La primera tarjeta (introducción y métricas institucionales de tiraje de 100 piezas, 240g y 4.9/5) ingresa al viewport y se fija en la parte superior.
2. Al continuar el scroll descendente, la segunda tarjeta (Testimonio de Mateo Cifuentes) asciende y se superpone sobre la primera, la cual reduce sutilmente su escala y proyecta una sombra de profundidad, dejando visible su cabecera superior.
3. Las tarjetas subsecuentes (Juliana Vargas y Daniel Restrepo) repiten el comportamiento de apilamiento secuencial hasta conformar una pila de 4 capas perfectamente escalonadas.
4. Al culminar el recorrido de la sección, toda la pila se libera suavemente permitiendo la entrada natural de la siguiente sección.

**Acceptance Scenarios**:

1. **Given** un usuario que desciende verticalmente hacia Prueba Social, **When** la tarjeta de métricas institucionales alcanza la línea de anclaje superior de la sección, **Then** permanece fija en el viewport mientras el scroll continúa alimentando el avance visual.
2. **Given** la tarjeta activa fijada, **When** el usuario avanza el scroll y una nueva tarjeta de testimonio entra en escena, **Then** la nueva tarjeta se superpone en una capa visual superior, mientras la tarjeta precedente reduce su escala a `0.95` (con atenuación de luminosidad del 10% y sombra difusa de 16px) y las capas más profundas descienden hasta un tope de `0.90`, conservando una separación visual armónica de ~24px en su borde superior visible para dar protagonismo absoluto a la tarjeta en foco.
3. **Given** un usuario que hace scroll hacia arriba (scroll inverso), **When** retrocede en la sección, **Then** las tarjetas se desapilan en orden inverso con total fidelidad cinemática, retornando a su estado y dimensiones originales sin saltos bruscos.

---

### User Story 2 - Exploración Dinámica por Capas de Preguntas Frecuentes (FAQ Stacking Cards) (Priority: P1)

Como comprador interesado con posibles dudas sobre materiales, compras asistidas o envíos, quiero que el bloque de Preguntas Frecuentes se organice en tarjetas temáticas apilables por desplazamiento, para digerir la información en bloques compactos y enfocados sin sentir abrumamiento por una lista interminable de acordeones.

**Why this priority**: El manejo de objeciones es indispensable para la conversión. Presentar las respuestas en tarjetas apilables organizadas reduce la carga cognitiva, mantiene la atención enfocada en una categoría a la vez y enriquece la interactividad de la página.

**Independent Test**: Puede validarse haciendo scroll descendente a través de la sección de FAQ:
1. Cada tarjeta temática (Tirajes y Exclusividad, Compra Asistida y Medios de Pago, Envíos y Tallas Oversize, Cuidados Textiles y Garantías) se apila progresivamente sobre la anterior al alcanzar el tope del contenedor.
2. Los controles interactivos de apertura y cierre de preguntas dentro de la tarjeta activa conservan total respuesta inmediata y accesibilidad al hacer clic o pulsar mediante teclado.
3. El apilamiento respeta la legibilidad: la tarjeta en primer plano retiene el 100% de nitidez y contraste, y la interacción con un acordeón largo ajusta la tarjeta sin desbordar el contenedor ni romper la física del scroll.

**Acceptance Scenarios**:

1. **Given** la sección de FAQ visible, **When** el usuario hace scroll hacia abajo, **Then** cada tarjeta temática asciende y se posiciona sobre la anterior, revelando su cabecera y preguntas con una transición fluida y un desfase vertical proporcionado.
2. **Given** la tarjeta temática en foco activo, **When** el usuario activa una pregunta desplegable (`<details>`), **Then** la respuesta se despliega suavemente sin alterar la posición relativa de las tarjetas previamente apiladas en el fondo.
3. **Given** navegación mediante teclado (Tab / Shift+Tab), **When** el foco interactivo avanza a la siguiente tarjeta temática, **Then** la tarjeta receptora del foco asciende automáticamente a la capa activa con visibilidad completa de su anillo de enfoque.

---

### User Story 3 - Transición y Superposición Secuencial en Bloques de Conversión (CTA y CTA Final) (Priority: P2)

Como usuario que ha validado testimonios y resuelto objeciones, quiero experimentar un cierre de página donde la tarjeta de llamado a la acción directa del catálogo (CTA Primario) y la tarjeta de captación prioritaria para próximos drops (CTA Final) se apilen de forma elegante y cohesionada, para elegir mi vía de conversión ideal con máxima claridad visual.

**Why this priority**: Representa el clímax de conversión del embudo. La transición apilada entre el impulso de compra inmediata del drop actual y la suscripción VIP para futuros lanzamientos maximiza la retención de valor sin duplicar secciones dispersas.

**Independent Test**: Puede validarse desplazándose hacia el cierre de la página:
1. La tarjeta del CTA Primario ("El arte gráfico no espera a nadie" con botón hacia el drop activo) entra y se fija con prestancia central.
2. Al continuar el desplazamiento, la tarjeta del CTA Final ("Sé el primero en acceder al próximo drop" con el formulario de captación) emerge desde la parte inferior y se superpone limpiamente sobre la primera tarjeta, ocupando el protagonismo total.
3. El formulario permanece completamente estático y libre de vibraciones o transformaciones durante el llenado de datos y el envío.

**Acceptance Scenarios**:

1. **Given** el usuario que desciende hacia el final de la landing page, **When** la tarjeta del CTA Primario se sitúa en la zona focal, **Then** adquiere su escala completa con llamada a la acción hacia `#drop-activo`.
2. **Given** la tarjeta del CTA Primario fijada, **When** el usuario prosigue el scroll descendente, **Then** la tarjeta del CTA Final asciende, superponiéndose suavemente y fijándose sobre la anterior con un desfase de solapamiento estético.
3. **Given** el cursor o foco ubicado en cualquier campo del formulario de captación (correo o checkbox legal), **When** el usuario interactúa o teclea, **Then** el efecto de animación se estabiliza de inmediato (puesta a tierra), previniendo cualquier movimiento accidental que desplace el cursor.

---

### User Story 4 - Resiliencia Móvil, Desconexión Accesible y Estabilidad en Foco (Priority: P2)

Como usuario que navega desde un dispositivo móvil o que tiene activada la preferencia de reducción de movimiento, quiero experimentar una navegación natural, cómoda y accesible en las cuatro secciones, sin bloqueos de scroll (scroll-jacking), sin solapamientos que tapen textos clave y sin animaciones que provoquen mareo o distracciones.

**Why this priority**: Garantiza inclusión total, cumplimiento riguroso de normativas de accesibilidad (WCAG 2.1 AA) y una experiencia móvil impecable sin frustración para usuarios táctiles.

**Independent Test**: Puede validarse en dos entornos:
1. En un dispositivo móvil o viewport estrecho (< 768px): Las tarjetas adaptan su escala, márgenes y área visible de manera que ninguna tarjeta tape información esencial, manteniendo áreas táctiles mínimas de 44px.
2. Activando la preferencia de reducción de movimiento (`prefers-reduced-motion: reduce`): Las animaciones de traslación y escala vinculadas al desplazamiento se desactivan automáticamente, presentando las tarjetas en una disposición vertical estática, pulcra y legible.

**Acceptance Scenarios**:

1. **Given** un dispositivo con ancho menor a 768px o interacción táctil, **When** el usuario hace scroll a través de las secciones, **Then** el apilamiento de tarjetas adapta sus desfases a proporciones compactas para mantener visible el contenido de la tarjeta activa sin desbordamiento horizontal.
2. **Given** un usuario con preferencia de sistema `prefers-reduced-motion: reduce`, **When** visita el sitio y navega por las cuatro secciones, **Then** todas las tarjetas se muestran en su flujo vertical estándar sin transiciones forzadas de transformación ni efectos de profundidad en escala.
3. **Given** la interacción con cualquier botón, enlace o campo de entrada dentro de las tarjetas apiladas, **When** recibe el foco de navegación, **Then** el anillo de foco se muestra nítido en todo su perímetro sin ser recortado por contenedores con desbordamiento oculto.

---

### Edge Cases

- **Navegación directa por enlace ancla (#drop-activo, #faq, #final-cta-showcase)**: Cuando el usuario carga la página o pulsa un enlace que salta directamente a una sección intermedia, el sistema DEBE aplicar una sincronización determinista inmediata a 0ms en el ciclo de carga (`DOMContentLoaded`/`load`), evaluando la posición de desplazamiento y asentando el estado estático exacto de cada tarjeta apilada sin transiciones intermedias ni parpadeos.
- **Redimensionamiento de pantalla (Resize / Cambio de orientación)**: Al rotar un dispositivo móvil o redimensionar la ventana del navegador, las alturas de las pistas de apilamiento y los desfases superiores deben recalcularse dinámicamente sin causar solapamientos indebidos ni pérdida de tarjetas.
- **Apertura de acordeones con respuestas extensas**: Si una respuesta de FAQ se despliega y su contenido sobrepasa la altura disponible de la tarjeta en la pila, la tarjeta activa debe aplicar un ajuste elástico hasta el límite del viewport con desplazamiento interno vertical (`overflow-y: auto`) accesible sin empujar ni romper las demás tarjetas de la pila.
- **Interacción con teclado virtual móvil en CTA Final**: Al abrirse el teclado virtual para ingresar el correo en el formulario de captación, la tarjeta debe permanecer inmóvil y visible en el área de visualización disponible mediante unidades dinámicas de viewport (`dvh`/`svh`) y desacoplamiento inmediato de animación (`:focus-within { transform: none !important; }`), evitando saltos provocados por el cambio súbito de altura.
- **Desplazamiento a alta velocidad (Flick / Momentum Scrolling)**: Si el usuario realiza un gesto de scroll rápido, la pila debe transicionar coherentemente a su estado terminal suprimiendo transitoriamente los eventos de puntero (`pointer-events: none`) durante el movimiento de alta velocidad para prevenir activaciones involuntarias en botones o enlaces.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE estructurar las secciones de **Prueba Social, FAQ, CTA y CTA Final** mediante el patrón de apilamiento progresivo (*Stacking Cards*), donde cada tarjeta se desplaza verticalmente y se superpone sobre la anterior al avanzar el scroll descendente.
- **FR-002**: Cada tarjeta en la pila DEBE conservar una posición visual coherente y anclarse en la parte superior con un desfase acumulativo visible (*fanned stack offset*), permitiendo percibir las capas precedentes en el fondo de la composición.
- **FR-003**: Al apilarse una nueva tarjeta, las tarjetas anteriores DEBEN modular su escala de manera decreciente y escalonada a `0.95` para la tarjeta subyacente inmediata y hasta un límite de `0.90` para capas más profundas, aplicando una atenuación de luminosidad del 10% y sombra difusa de 16px que garantice en todo momento un ratio de contraste accesible mínimo de `4.5:1` para texto estándar (y `3.0:1` para elementos grandes) en las cabeceras expuestas de ~24px, otorgando protagonismo absoluto a la tarjeta activa sin ocultar la continuidad del conjunto.
- **FR-004**: En la sección de **Prueba Social**, la pila DEBE componerse de la tarjeta de presentación y métricas institucionales más las tres tarjetas de testimonios reales de creativos, preservando íntegramente sus calificaciones en estrellas, citas textuales y metadatos de autoría.
- **FR-005**: En la sección de **FAQ**, las preguntas y respuestas DEBEN organizarse en tarjetas temáticas apilables, manteniendo la funcionalidad interactiva de acordeón desplegable (`<details>/<summary>`) accesible en cada una de ellas.
- **FR-006**: En las secciones de **CTA y CTA Final**, el sistema DEBE presentar de forma secuencial y apilada la tarjeta de llamado al catálogo del drop activo y, a continuación, la tarjeta de captación prioritaria con formulario VIP, preservando intactos los atributos de accesibilidad y defensa anti-bot del campo señuelo honeypot (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`), garantizando la total independencia de acción para el usuario.
- **FR-007**: La animación de apilamiento DEBE finalizar limpiamente al agotar las tarjetas de cada sección, liberando el contenedor para que el usuario continúe su recorrido natural por la página sin sensaciones de traba o rebote forzado.
- **FR-008**: El sistema DEBE garantizar que la interacción con cualquier elemento editable o botón (apertura de FAQ, clic en enlace a drop, entrada de texto en formulario) aplique una estabilización inmediata del movimiento (*interaction grounding*), anulando cualquier transformación activa mediante `:focus-within { transform: none !important; }` para mantener la tarjeta completamente inmóvil mientras el usuario interactúa.
- **FR-009**: Todas las tarjetas apilables DEBEN adaptarse a diferentes anchos de pantalla (de 320px a 2560px), asegurando que en resoluciones móviles (< 768px) los desfases y escalas preserven la legibilidad, eviten desbordamientos horizontales y adopten unidades dinámicas de altura (`min-height: 100dvh` / `100svh`) para aislar el layout ante la apertura del teclado virtual móvil.
- **FR-010**: El sistema DEBE respetar la preferencia de accesibilidad `prefers-reduced-motion: reduce`, desactivando los efectos de escala, traslación acumulada y anclajes fijos en favor de una disposición vertical estática tradicional.
- **FR-011**: Todos los controles interactivos dentro de las tarjetas apiladas DEBEN conservar un área de pulsación mínima de 44px por 44px y un anillo de foco visible (`outline`) de al menos 2px sin recortes causados por contenedores con desbordamiento restringido.
- **FR-012**: El diseño de las tarjetas DEBE estructurarse exclusivamente mediante tokens semánticos institucionales (`--color-surface-card`, `--color-border-subtle`, `--color-action`), radios de curvatura de 8px, tipografía y jerarquía visual existentes en el sistema de diseño de ZAVEN, prohibiendo de forma taxativa la incorporación de librerías externas de animación pesadas (GSAP, ScrollMagic, Framer Motion) en favor de CSS Scroll-Driven y TypeScript nativo.

---

### Key Entities

- **Stacking Track (Pista de Apilamiento)**: Contenedor estructural que define la altura total del recorrido de desplazamiento requerida para desplegar la secuencia completa de tarjetas de la sección y liberar el flujo al terminar.
- **Stacking Card (Tarjeta Apilable)**: Unidad atómica de contenido visual y textual (testimonio, bloque temático de preguntas, acción comercial o formulario de captura) con jerarquía de superposición de capas, radios, bordes y fondo que reacciona proporcionalmente a la posición de scroll.
- **Stack Layer Geometry (Geometría de Capas)**: Conjunto de parámetros visuales que gobiernan la separación vertical acumulativa (offset de cabecera de ~24px), el factor de reducción de escala proporcional (`1.0` a `0.95` y piso en `0.90`) y la sombra difusa/atenuación lumínica del 10% que comunican profundidad física entre tarjetas superpuestas.
- **Interaction Grounding State (Estado de Estabilización Interactiva)**: Mecanismo de seguridad que suspende transitoriamente cualquier desplazamiento o transformación activa sobre una tarjeta cuando el usuario interactúa con un elemento de formulario o control interactivo.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La experiencia de desplazamiento a lo largo de las cuatro secciones apiladas mantiene una fluidez visual continua de 60 cuadros por segundo (60 fps) en dispositivos de escritorio y móviles contemporáneos, sin caídas de cuadros perceptibles (*jank*).
- **SC-002**: El 100% de los elementos informativos críticos (textos de testimonios, preguntas, respuestas, botones de conversión e inputs de formulario) permanece completamente visible y legible sin truncamientos indebidos en cualquier punto del recorrido de apilamiento.
- **SC-003**: El tiempo de adaptación visual al navegar directamente a cualquier ancla de sección (#social-proof-showcase, #faq, #final-cta-showcase) o al recargar la página con scroll previo es inferior a 100 milisegundos, asentando la tarjeta correspondiente en su estado exacto sin parpadeos.
- **SC-004**: Cumplimiento del 100% de las pautas de accesibilidad WCAG 2.1 nivel AA en las cuatro secciones, certificando objetivos táctiles no menores a 44px, navegación completa por teclado, anulación total de movimiento dinámico bajo `prefers-reduced-motion: reduce` y ratio de contraste estricto no inferior a `4.5:1` (`3.0:1` en texto grande) en tarjetas activas y bordes superiores expuestos de la pila.
- **SC-005**: 0 píxeles de desbordamiento horizontal en todo el rango de resoluciones comprendido entre 320px y 2560px de ancho de pantalla (cero desplazamiento lateral involuntario).
- **SC-006**: 100% de las pruebas automatizadas del storefront pasando de forma consistente sin regresiones funcionales ni visuales en las suites de verificación del sistema.

---

## Assumptions

- **Contenido y copia existentes**: Se preservan los textos, métricas y testimonios vigentes en la landing page sin alteraciones de redacción ni invención de datos ficticios.
- **Estructura de FAQ**: Las 8 preguntas frecuentes existentes se consolidan en 4 tarjetas temáticas apilables (2 preguntas por tarjeta) para garantizar un recorrido de scroll equilibrado, evitando una pila excesivamente densa de 8 niveles que comprometería la visibilidad en pantallas medianas y móviles.
- **Secuencia de Conversión**: Las secciones de CTA (invitación al drop activo) y CTA Final (captación para comunidad VIP) operan como una secuencia continua de apilamiento coordinada de 2 tarjetas al cierre de la página, ofreciendo una narrativa comercial sin fisuras.
- **Comportamiento en pantallas táctiles y móviles**: En pantallas menores a 768px, el efecto de apilamiento aplica desfases compactos optimizados para no saturar la altura visible del viewport, garantizando que el usuario siempre pueda interactuar con comodidad sin bloqueos en el avance vertical.
- **Persistencia de telemetría y formularios**: La instrumentación de eventos de analítica (clicks en CTA, profundidad de scroll en sus 4 umbrales del 25%, 50%, 75% y 100%) y la protección contra bots en formularios (campo señuelo honeypot con `name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"` y validación legal de Habeas Data) permanecen intactas e inmunes al apilamiento.
- **Cero dependencias externas de animación**: Se prohíbe de manera estricta el uso de librerías de animación de terceros (GSAP, ScrollMagic, Framer Motion), resolviendo el efecto de apilamiento exclusivamente con estándares web nativos del navegador conforme al Principio III de la Constitución de ZAVEN.
