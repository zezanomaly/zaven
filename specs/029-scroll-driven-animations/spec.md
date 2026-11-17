# Feature Specification: Scroll-Driven Animations en Secciones de Conversión (Storefront)

**Feature Branch**: `029-scroll-driven-animations`

**Created**: 2026-11-15

**Status**: Ready for Implementation

**Input**: User description: "/speckit-specify # Análisis e implementación de Scroll Animations en secciones específicas de la interfaz - PRUEBA SOCIAL (Horizontal Scroll con CSS View Timeline), FAQ, CTA y CTA FINAL"

## Clarifications

### Session 2026-11-15

- Q: ¿Cómo debe formalizarse en la especificación el cálculo geométrico del desplazamiento horizontal y la jerarquía de apilamiento z-index para la sección de Prueba Social? (CHK002, CHK020) → A: Fórmula dinámica de traslación horizontal `calc(-100% + 100vw)` sobre un contenedor con ancho intrínseco `max-content`, altura de pista proporcional calculada en `calc(100vh + var(--scroll-distance))` y marco sticky asignado con `z-index: 10` para operar subordinado al header flotante (`z-index: 50`).
- Q: ¿Cómo debe resolverse el cálculo del estado y la posición de las animaciones cuando el usuario navega directamente a un ancla (#drop-activo, #faq) o recarga la página con un deep-link sin scroll lineal previo? (CHK028) → A: Sincronización determinista inmediata a 0ms en el ciclo de carga (DOMContentLoaded / window.onload) que evalúa window.scrollY y aplica el estado estático exacto de cada pista sticky y elemento sin animaciones intermedias.
- Q: ¿Qué rangos de activación CSS (animation-range) y valores de micro-desplazamiento deben fijarse para el revelado en cascada de FAQ y la flecha del botón CTA? (CHK005, CHK008) → A: animation-range: entry 10% entry 40% con micro-elevación translateY(16px) a 0 para cada acordeón de FAQ, y micro-traslación vertical de translateY(3px) en el rango cover 35% cover 65% para el icono de flecha del botón primario del CTA (#final-primary-cta).
- Q: ¿Cómo deben blindarse formalmente en la especificación el área táctil mínima y la visibilidad del foco accesible en todas las secciones animadas? (CHK014, CHK015) → A: Exigencia dimensional estricta de min-width y min-height de 44px (token --min-touch-target) en todos los controles interactivos (botones, chevrons y checkboxes), con anillo de foco visible outline: 2px solid var(--color-focus) y margen de guarda perimetral para evitar recortes visuales por overflow o contain: paint.
- Q: ¿Cómo deben especificarse la estabilidad del formulario ante teclados virtuales móviles, la integridad del campo señuelo honeypot y la compuerta de no regresión sobre las suites de pruebas existentes? (CHK027, CHK031, CHK032) → A: Adopción obligatoria de unidades de altura dinámica dvh/svh con desconexión de movimiento en :focus-within, preservación estricta de atributos del campo señuelo honeypot (website, aria-hidden="true", tabindex="-1") y compuerta de no regresión del 100% de pruebas pasando en frontend/src/tests/.
- Q: ¿Qué cota de desplazamiento vertical debe estandarizarse para la elevación de entrada del bloque de captación de leads en el CTA Final? (US4 / FR-007) → A: Estandarizar en `translate3d(0, 16px, 0)` a `0`, alineándose al token `--spacing-md` (16px) y a los contratos técnicos del sistema.
- Q: ¿Qué estado del ciclo de vida documental debe reflejar la cabecera de la especificación tras haber superado la auditoría formal y contar con el plan técnico aprobado? → A: Actualizar a `Ready for Implementation`, reflejando que los requisitos, la arquitectura y las tareas están completamente validados y congelados para codificación.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Desplazamiento Horizontal Inmersivo en Prueba Social mediante CSS View Timeline (Priority: P1)

Como visitante o cliente potencial que navega por el storefront tras explorar el catálogo de prendas, quiero experimentar un recorrido horizontal fluido y continuo de la prueba social (métricas de respaldo y testimonios verificados de creativos colombianos) sincronizado de forma natural con mi desplazamiento vertical, para interiorizar la validación social y la exclusividad del proyecto sin fricciones ni desbordamientos inesperados.

**Why this priority**: Es la sección con requerimiento técnico explícito (`view-timeline`) y el ancla emocional que certifica la calidad de los 100 ejemplares de autor antes de que el usuario entre a la resolución de dudas (FAQ) y al cierre de compra.

**Independent Test**: Puede validarse de forma independiente cargando la página principal y haciendo scroll vertical hasta la sección de Prueba Social:
1. En navegadores con soporte CSS Scroll-Driven Animations (`@supports (animation-timeline: view())`), el contenedor vertical se transforma en una pista con anclaje sticky donde el contenido (estadísticas y tarjetas de testimonios) se desplaza horizontalmente sobre el eje X en estricta proporción 1:1 con el avance del scroll.
2. Al finalizar el recorrido de las tarjetas, el scroll retoma su curso vertical natural hacia la sección FAQ sin saltos ni bloqueos.
3. En navegadores sin soporte o bajo `prefers-reduced-motion: reduce`, la sección se presenta como un grid responsivo estático o carrusel táctil nativo sin fijación ni transformaciones de scroll-jacking.

**Acceptance Scenarios**:

1. **Given** un visitante en un navegador moderno (Chrome/Edge 115+) con soporte CSS Scroll-Driven Animations, **When** la sección de Prueba Social ingresa al viewport, **Then** el desplazamiento vertical de la página impulsa el desplazamiento horizontal continuo de las tarjetas de testimonios y barra de estadísticas mediante `view-timeline` y `animation-range: contain 0% contain 100%`, con aceleración por GPU (`transform: translate3d`) a 60 fps estables.
2. **Given** un usuario que navega en dispositivo móvil con pantalla táctil, **When** interactúa con la sección, **Then** la experiencia se adapta mediante gestos táctiles naturales o desplazamiento de carrusel accesible con scroll-snap, impidiendo el bloqueo del scroll vertical nativo del sistema operativo.
3. **Given** un usuario con la preferencia del sistema operativo configurada en `prefers-reduced-motion: reduce`, **When** desciende a la sección, **Then** las animaciones de desplazamiento horizontal se neutralizan por completo, mostrando los testimonios y métricas en su disposición tipográfica legible y accesible sin transiciones automáticas de posición.

---

### User Story 2 - Revelado Escalonado y Foco Óptico en Acordeones de FAQ (Priority: P2)

Como comprador interesado con inquietudes sobre el tallaje oversize, serigrafía de alto gramaje o proceso de compra asistida por WhatsApp, quiero que las preguntas frecuentes se revelen de forma progresiva y armónica a medida que desciendo, destacando sutilmente la tarjeta activa sin movimientos bruscos que dificulten la lectura ni interfieran con la interacción de los acordeones.

**Why this priority**: La sección FAQ cumple una función crítica de remoción de fricción cognitiva y manejo de objeciones. Un efecto visual invasivo arruinaría la usabilidad de lectura y el acceso a las respuestas.

**Independent Test**: Puede validarse haciendo scroll descendente a lo largo de la lista de 8 acordeones FAQ:
1. El encabezado de la sección entra con una transición sutil de elevación y opacidad (fade-up).
2. Cada elemento `<details class="faq-item">` se revela progresivamente en cascada a medida que su borde superior cruza el umbral de entrada (`view-timeline` individual o umbral de intersección).
3. La interacción de apertura/cierre de cada acordeón (`<summary>`) permanece 100% reactiva y accesible mediante teclado (`Enter`/`Espacio`), sin recalcular estilos costosos ni provocar repintados de layout.

**Acceptance Scenarios**:

1. **Given** un usuario que hace scroll hacia el bloque de FAQ, **When** cada acordeón entra en el 15% inferior de la pantalla, **Then** se activa una transición de opacidad (`0` a `1`) y micro-elevación (`translateY(16px)` a `0`) gobernada por su propia línea de tiempo de visualización con la curva institucional `cubic-bezier(0.22, 1, 0.36, 1)`.
2. **Given** un usuario que pulsa o presiona `Enter` sobre un elemento `<summary>`, **When** el acordeón conmuta su atributo `[open]`, **Then** el chevron Phosphor rota suavemente 180° y el contenido de la respuesta se expande fluidamente sin colisionar con la animación vinculada al scroll.
3. **Given** navegación con lectores de pantalla o teclado, **When** se tabula entre preguntas, **Then** el anillo de foco (`--color-focus`) se posiciona con precisión geométrica y la tarjeta activa se sitúa en el viewport sin saltos forzados.

---

### User Story 3 - Focalización Magnética y Resonancia Visual en el Bloque CTA Principal (Priority: P2)

Como usuario convencido del valor de la prenda tras revisar testimonios y resolver dudas, quiero que el llamado a la acción principal ("El arte gráfico no espera a nadie" / "Explorar colección") resalte con una presencia magnética y una escala envolvente a medida que llega al centro de mi visión, guiándome de forma inequívoca al drop activo.

**Why this priority**: Es el catalizador de conversión comercial directa para la audiencia lista para comprar, reconduciendo al catálogo con certeza y energía visual.

**Independent Test**: Puede validarse desplazando la vista hasta el bloque superior de la sección de cierre:
1. Al entrar en el viewport, la tarjeta contenedora incrementa suavemente su escala desde `0.96` hasta `1.0` en sincronía con el avance de scroll.
2. Al situarse en el centro óptico (entre 35% y 65% del viewport), el botón primario `#final-primary-cta` despliega un sutil halo dinámico perimetral basado en el token `--color-action`.
3. Al hacer clic, se ejecuta el desplazamiento suave al ancla `#drop-activo` y se despacha el evento de telemetría sin latencia.

**Acceptance Scenarios**:

1. **Given** el usuario que desciende hacia el CTA, **When** la tarjeta del CTA entra al viewport, **Then** la animación vinculada al scroll interpola la escala del contenedor de `0.96` a `1.0` y la opacidad de `0.8` a `1.0` sin generar desbordamiento horizontal (`overflow-x: hidden`).
2. **Given** el botón primario "Explorar colección", **When** la sección alcanza el centro de pantalla, **Then** el icono de flecha interior realiza un sutil desplazamiento vectorial vertical de invitación al scroll sin sacudir el texto del botón.

---

### User Story 4 - Elevación Atmosférica y Estabilidad Interactiva en CTA Final / Lead Capture (Priority: P2)

Como visitante que contempla ingresar a la comunidad de acceso prioritario para futuros drops, quiero que el formulario de suscripción VIP se presente con una transición de elevación atmosférica suave y permanezca perfectamente estático y estable durante la escritura y el envío, garantizando una interacción sin distracciones ni errores de pulsación.

**Why this priority**: Es el último punto de contacto y captura de valor de la página. Protege la retención de prospectos y exige máxima estabilidad para inputs táctiles, selección de checkboxes legales y confirmación de consentimiento bajo la Ley 1581 (Habeas Data).

**Independent Test**: Puede validarse haciendo scroll hasta la base de la tarjeta final:
1. El divisor "O únete a la comunidad de acceso prioritario" y el contenedor `LeadCaptureForm` se revelan con un ligero retraso diferencial respecto a la cabecera del CTA.
2. Una vez en reposo, el campo de correo y el checkbox no sufren transformaciones ni oscilaciones de scroll que desvíen el cursor o el foco táctil.
3. El envío del formulario despacha la solicitud asíncrona a la API manteniendo accesibles los estados de carga y confirmación.

**Acceptance Scenarios**:

1. **Given** el bloque de captación de leads en el CTA Final, **When** ingresa al tercio inferior del viewport, **Then** se produce un suave desvanecimiento ascendente (`opacity: 0` a `1`, `translate3d(0, 16px, 0)` a `0` alineado con `--spacing-md`) que concluye antes de que el usuario interactúe con el formulario.
2. **Given** un usuario que interactúa con el input de correo o el checkbox de Habeas Data, **When** el elemento recibe el foco (`:focus-visible`), **Then** se desactivan transiciones de movimiento para evitar vibraciones en la entrada de texto en dispositivos móviles y de escritorio.

---

## Edge Cases

- **Navegadores sin soporte de CSS Scroll-Driven Animations**: Firefox o versiones de Safari que no implementan `view-timeline` se degradan automáticamente al motor de respaldo determinista por rAF (`has-js-scroll-timeline`) o a un layout fluido sin anclajes forzados, manteniendo el 100% del contenido legible y operable.
- **Preferencia `prefers-reduced-motion: reduce`**: Todas las propiedades animadas (`transform`, `opacity`, `scale`) se fijan en su estado final natural (`transform: none`, `opacity: 1`), desactivando pistas extensas y tiempos de espera.
- **Dispositivos móviles de ancho ultra-estrecho (320px - 375px)**: El recorrido horizontal de Prueba Social evita desbordamientos no deseados en el documento (`overflow-x: clip` en el contenedor padre) y adopta snapping táctil de alta fidelidad.
- **Redimensionamiento dinámico de ventana (Resize / Orientación)**: Al alternar entre vertical y horizontal en tablets/móviles, las cotas de la pista se recalculan sin desalinear las tarjetas ni dejar espacios en blanco.
- **Navegación secuencial por teclado (Tab / Shift+Tab)**: Al tabular hacia elementos interactivos dentro del scroll horizontal o acordeones, la vista asiste el foco automáticamente desplazando el elemento enfocado al área visible sin saltos bruscos.
- **Aterrizaje directo por ancla (#drop-activo, #faq) o recarga con deep-link**: El sistema DEBE ejecutar una pasada síncrona de re-sincronización determinista de posición sobre `window.scrollY` en el ciclo de carga (`DOMContentLoaded` / `window.onload`), aplicando de forma inmediata las transformaciones espaciales calculadas sin tiempos de transición (`0ms`), asegurando que las pistas sticky, tarjetas horizontales y acordeones en la cota de aterrizaje se sitúen en su estado visual exacto antes del primer frame de renderizado sin saltos ni bloqueos.
- **Impacto del teclado virtual móvil en formulario de captación**: La sección de cierre y el contenedor `LeadCaptureForm` DEBEN dimensionarse empleando unidades de altura dinámicas (`dvh`/`svh` en lugar de `vh` rígidos) y aplicar la regla de desacoplamiento estático inmediato `:focus-within { transform: none !important; }` para neutralizar oscilaciones, vibraciones o pérdidas de foco cuando el teclado en pantalla se despliega en dispositivos iOS y Android.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La sección **Prueba Social** (`SocialProofSection.astro`) DEBE estructurarse mediante una pista vertical `.social-proof-track` y un marco sticky `.social-proof-sticky-frame` asignado con capa de apilamiento `z-index: 10` (estrictamente subordinado a `--z-layer-4-header: 50`) que vincule el desplazamiento horizontal de las tarjetas de testimonios y métricas al progreso de visualización de la sección mediante CSS `view-timeline` y `animation-timeline`.
- **FR-002**: El recorrido horizontal de Prueba Social DEBE gobernar su traslación sobre el eje X mediante la fórmula determinista `transform: translate3d(calc(-100% + 100vw), 0, 0)` aplicada sobre un escenario deslizable de ancho dinámico `max-content`, alojado dentro de una pista con altura calculada en `calc(100vh + var(--scroll-distance))`, garantizando que la primera tarjeta inicie alineada con el contenedor y la última tarjeta sea completamente visible antes de que el marco sticky abandone el viewport.
- **FR-003**: En dispositivos táctiles y pantallas con ancho menor a 768px, la sección de Prueba Social DEBE ofrecer una alternativa accesible basada en scroll-snap nativo o flujo continuo táctil, evitando bloqueos del gesto de deslizamiento vertical.
- **FR-004**: La sección **FAQ** (`FaqSection.astro`) DEBE implementar una coreografía de revelado progresivo (*staggered view-timeline reveal*) delimitada mediante `animation-range: entry 10% entry 40%` sobre la línea de tiempo de visualización de cada elemento `<details>`, animando de forma independiente su entrada exclusivamente mediante `opacity` (`0` a `1`) y micro-elevación `transform: translateY(16px)` a `0` sin provocar repintados de diseño ni colisionar con la rotación del chevron.
- **FR-005**: La animación de FAQ NO DEBE interferir con el comportamiento semántico nativo de los elementos `<details>` y `<summary>`, preservando la rotación fluida del chevron y la accesibilidad de foco por teclado.
- **FR-006**: El bloque **CTA** (llamado a la acción directo de compra / "Asegura tu pieza") DEBE aplicar una transición de escala magnética progresiva (`scale(0.96)` a `scale(1.0)`) y opacidad (`0.8` a `1.0`) en la tarjeta contenedora al cruzar el centro óptico, acompañada de una micro-traslación vertical de `translateY(3px)` en la flecha del botón primario `#final-primary-cta` sincronizada en el rango `cover 35% cover 65%` del viewport.
- **FR-007**: El bloque **CTA FINAL** (captación VIP de leads y suscripción) DEBE sincronizar su entrada con una elevación atmosférica suave y estabilizarse completamente en el momento en que sus controles (`input`, `checkbox`, `button`) reciban foco o interacción del usuario (`:focus-within`), garantizando que las transformaciones o estilos de animación preserven inalterada la invisibilidad e inaccesibilidad del campo señuelo honeypot anti-spam (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`).
- **FR-008**: Todas las animaciones vinculadas al scroll DEBEN gobernarse mediante la curva cúbica institucional `cubic-bezier(0.22, 1, 0.36, 1)`, utilizar exclusivamente los tokens semánticos definidos en `src/styles/tokens/`, y garantizar que todo control interactivo (botones, chevrons de acordeones y checkboxes) preserve un área táctil mínima de 44px (`--min-touch-target`) con un anillo de foco visible (`outline: 2px solid var(--color-focus)`) protegido mediante margen perimetral seguro para impedir recortes por propiedades de contención de desbordamiento (`overflow` o `contain`).
- **FR-009**: El sistema DEBE proveer un mecanismo de detección de capacidades para CSS Scroll-Driven Animations (`CSS.supports('animation-timeline', 'view()')`), activando la clase `.has-css-view-timeline` o delegando en el orquestador de respaldo cinemático sin duplicar ejecuciones.
- **FR-010**: El sistema DEBE neutralizar de forma absoluta toda animación de desplazamiento o escala cuando la consulta de medios `prefers-reduced-motion: reduce` esté activa en el sistema del usuario.

### Key Entities

- **ScrollTimelineContext**: Entidad que describe la geometría de la pista (altura total calculada mediante `100vh + var(--scroll-distance)`, distancia de viaje horizontal `--scroll-distance`, offset de entrada y salida) y el progreso normalizado (0.0 a 1.0) de la sección respecto a la ventana de visualización.
- **HorizontalScrollTrack**: Componente de pista de desplazamiento horizontal compuesto por el marco fijado (`.social-proof-sticky-frame`, `z-index: 10`), la tira deslizable (`.social-proof-stage`, `width: max-content`, `transform: translate3d(calc(-100% + 100vw), 0, 0)`) y la colección de tarjetas de métricas y testimonios.
- **StaggeredRevealItem**: Entidad representativa de cada elemento de contenido animable que declara sus rangos de activación específicos: acordeón FAQ con `animation-range: entry 10% entry 40%` o tarjeta CTA con `animation-range: cover 35% cover 65%` para su transformación visual en función del desplazamiento.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Rendimiento de animación sostenido a 60 fps (tiempo de frame inferior a 16.6ms) durante el scroll vertical continuo a través de las 4 secciones en dispositivos de gama media y alta.
- **SC-002**: Cero repintados de diseño (*Zero Layout Shifts*, CLS = 0) provocados por la activación o progreso de las animaciones vinculadas al scroll.
- **SC-003**: Tiempo de respuesta interactiva (*Interaction to Next Paint* - INP) inferior a 100ms al interactuar con cualquier acordeón de FAQ o input del formulario durante o después del scroll.
- **SC-004**: Tasa de éxito del 100% en la neutralización de movimiento para usuarios con `prefers-reduced-motion: reduce`, visualizando el 100% del contenido de forma inmediata sin transiciones de posición.
- **SC-005**: Cobertura de compatibilidad cruzada del 100% de la información: ningún usuario experimenta contenido oculto, truncado o inaccesible con independencia del soporte nativo de `view-timeline`.
- **SC-006**: Preservación del 100% de los estándares de accesibilidad WCAG 2.1 AA en navegación por teclado, área táctil mínima de 44px (`--min-touch-target`) en controles interactivos y contraste del anillo de foco visible sin recortes en contenedores animados.
- **SC-007**: Tasa de aprobación del 100% en la ejecución de la suite de pruebas unitarias y de integración en `frontend/src/tests/` tras la incorporación de las animaciones de scroll, certificando cero regresiones en componentes e interacciones de la interfaz.

---

## Assumptions

- Se mantiene la arquitectura visual existente de ZAVEN y sus tokens de diseño (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`), tipografía Montserrat y paleta institucional (Asfalto, Marfil Cálido, Naranja Señal, Concreto).
- Las secciones continúan ubicadas en la página principal (`frontend/src/pages/index.astro`) respetando el flujo narrativo posterior a la exhibición del drop activo (`#drop-activo`).
- No se introducen librerías externas de animación pesadas (como GSAP, ScrollMagic o Framer Motion para React); se maximiza el uso de CSS nativo Scroll-Driven Animations (`view-timeline`) y la infraestructura TypeScript/rAF existente en el proyecto.
- Los bloques CTA y CTA Final residen coordinadamente dentro de `FinalCtaSection.astro` y pueden enriquecerse con micro-interacciones desacopladas que respetan su rol respectivo (conversión inmediata a drop vs captación de lista prioritaria).
- Se establece una compuerta estricta de no regresión del 100% sobre la suite de pruebas automatizadas preexistentes en `frontend/src/tests/`, garantizando que la incorporación de las animaciones de scroll no modifique aserciones existentes ni degrade la estabilidad de las pruebas.
