# Feature Specification: Rediseño Inmersivo de Drop Gallery (Storefront ZAVEN)

**Feature Branch**: `021-immersive-drop-gallery`

**Created**: 2026-10-31

**Status**: Draft

**Input**: User description: "Rediseño inmersivo de Drop Gallery Inicio del Storefront ZAVEN, transformando la exhibición de prendas individuales hacia un pasillo tridimensional centrado en las colecciones oficiales de ZAVEN, donde cada colección es representada visualmente por una pieza real seleccionada de manera aleatoria y estable, bajo la estética de la paleta Luxury y la tipografía institucional."

## Clarifications

### Session 2026-10-31
- Q: ¿Debe el pasillo tridimensional incluir únicamente colecciones con lanzamiento activo (`live`) o también admitir colecciones en prelanzamiento (`upcoming`)? → A: Solo colecciones activas (`live`): La Drop Gallery exhibe únicamente colecciones lanzadas con compra asistida disponible y catálogo con existencias comerciales.
- Q: ¿Dónde debe residir la persistencia de la pieza aleatoria seleccionada por colección para garantizar que no cambie durante la sesión de navegación del usuario? → A: `sessionStorage` por pestaña (`zaven:drop_gallery_selection`): La selección persiste mientras la pestaña esté abierta (incluso al navegar a la página de colección y volver), y se renueva al abrir una nueva pestaña o sesión limpia.
- Q: ¿Debe la sección Drop Gallery mantenerse siempre en la paleta oscura Luxury de alto contraste de forma permanente o debe reaccionar y conmutar sus colores si el usuario cambia el tema del sitio a modo claro (`light`)? → A: Caja negra inmersiva fija (Permanente Luxury): La sección se mantiene siempre oscura (`#0D0C0B`) con acento dorado (`#C4A672`) independientemente del tema global de la web, operando como un escaparate inmersivo autónomo.
- Q: ¿Cómo debe gestionarse la verificación automatizada de componentes WebGL e interfaces de observador en entornos de prueba headless (Vitest/JSDOM)? → A: Mocks y stubs deterministas de entorno: La suite de pruebas en Vitest aísla `HTMLCanvasElement.prototype.getContext('webgl')`, `IntersectionObserver`, `requestAnimationFrame` y `cancelAnimationFrame` mediante stubs declarativos ligeros, garantizando reproducibilidad sin requerir GPU física en CI.
- Q: ¿Debe `DropGallery.astro` conservar alguna dependencia de renderizado o importación con `ProductCard.astro`? → A: Desacoplamiento total: `DropGallery.astro` erradica el componente `ProductCard.astro`, implementando su propio canvas 3D y tarjetas editoriales dedicadas de colección en el modo degradado 2D, reservando `ProductCard` para el catálogo general.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recorrido inmersivo del pasillo tridimensional de colecciones (Priority: P1)

Como visitante del Storefront de ZAVEN, quiero explorar las colecciones de la marca recorriendo visualmente un pasillo tridimensional guiado por el desplazamiento vertical (*scroll*), para experimentar una exhibición de lujo envolvente que despierte mi interés por las propuestas editoriales de la marca.

**Why this priority**: Es la propuesta de valor central y el núcleo de la experiencia interactiva en la pantalla de inicio; sin este recorrido espacial, la galería carece de su identidad inmersiva fundamental.

**Independent Test**: Se puede verificar accediendo a la sección "Drop Activo / Drop Gallery" en la página de inicio y desplazando la pantalla verticalmente: la cámara avanza con fluidez por el pasillo y las colecciones ubicadas a ambos lados se revelan en perspectiva y profundidad.

**Acceptance Scenarios**:

1. **Given** que el usuario se encuentra en la sección Drop Gallery de la página de inicio, **When** realiza desplazamiento vertical hacia abajo (*scroll*), **Then** la cámara tridimensional avanza suavemente a lo largo del pasillo mostrando las colecciones distribuidas a izquierda y derecha con sensación realista de profundidad y perspectiva.
2. **Given** que el usuario se desplaza por el pasillo, **When** observa los elementos expuestos, **Then** cada posición de exhibición representa una colección de ZAVEN con su nombre y pieza representativa, sin mostrar marcas ni datos ficticios.
3. **Given** que el usuario llega al final del pasillo, **When** continúa desplazándose hacia abajo, **Then** el contenedor tridimensional se desancla (*unpinning*) de forma natural liberando el scroll global y permitiendo que la cámara cese su avance en Z sin saltos visuales bruscos, dando paso fluido a la siguiente sección del Storefront.

---

### User Story 2 - Representación visual auténtica y aleatoria por colección (Priority: P1)

Como comprador, quiero ver en cada elemento del pasillo una pieza real y de alta calidad perteneciente a cada colección de ZAVEN seleccionada aleatoriamente, para descubrir la variedad del catálogo sin percibir prendas genéricas o repetitivas.

**Why this priority**: Cumple la regla de negocio y diseño obligatoria: la unidad de exhibición es la colección, pero su manifestación visual es una prenda real con imagen auténtica, garantizando frescura y veracidad comercial.

**Independent Test**: Cargar la página y registrar qué prenda visualiza cada colección. Recorrer el pasillo repetidas veces en la misma sesión y constatar que la imagen elegida no cambia ni parpadea. Al recargar completamente la página (nueva sesión), verificar que se puede seleccionar una prenda distinta si la colección tiene varias disponibles.

**Acceptance Scenarios**:

1. **Given** una colección publicada con múltiples prendas activas que disponen de imágenes válidas, **When** se inicializa la experiencia en el navegador, **Then** el sistema selecciona aleatoriamente una sola pieza real de dicha colección como su estandarte visual en el pasillo, programando la carga diferida espacial (*spatial lazy loading*) de su textura para detonarse únicamente cuando la cámara se aproxime a una distancia longitudinal menor o igual a 8.0m en el eje Z respecto a la percha correspondiente, evitando la descarga simultánea de todo el pasillo en el arranque.
2. **Given** que la pieza representativa ha sido seleccionada al inicio de la sesión, **When** el usuario avanza, retrocede, interactúa, redimensiona la ventana o navega al detalle de una colección y regresa vía historial, **Then** la imagen elegida permanece estrictamente estable sin recargas ni alternancias inesperadas gracias a su persistencia en `sessionStorage`.
3. **Given** una colección sin prendas disponibles o sin imágenes válidas, **When** se monta la escena tridimensional, **Then** se exhibe un estado alternativo controlado y elegante que preserva la estética general sin inventar recursos ficticios ni tomar imágenes de otras colecciones.
4. **Given** que la imagen de la prenda se proyecta sobre el soporte tridimensional, **When** se visualiza desde cualquier ángulo del recorrido, **Then** la imagen conserva su proporción de aspecto original calculada mediante ajuste geométrico proporcional contenedor (*aspect-fit* centrado sobre el plano tridimensional de 1.85m x 1.85m) sin deformaciones, estiramientos ni distorsiones de textura.

---

### User Story 3 - Enfoque interactivo y ficha descriptiva de la colección (Priority: P1)

Como usuario interesado en una colección particular, quiero pulsar o hacer clic sobre su representación visual en el pasillo para que se desplace al centro de atención y se despliegue una ficha informativa con acceso directo a la página de la colección.

**Why this priority**: Cierra el ciclo de descubrimiento y conversión comercial, permitiendo pasar de la contemplación tridimensional a la consulta de información y la navegación hacia la compra.

**Independent Test**: Hacer clic sobre cualquier elemento del pasillo: la pieza seleccionada se traslada suavemente al centro, el entorno circundante se atenúa, se despliega la ficha lateral con el título y la descripción de la colección, y el botón principal conduce a la URL de la colección (no a la prenda aislada).

**Acceptance Scenarios**:

1. **Given** que el usuario hace clic o toca una colección durante el recorrido, **When** se activa la selección mediante detección por puntero (*raycasting* sobre la percha o pieza), **Then** la pieza representativa se traslada suavemente al centro del área de foco (coordenadas relativas X: 0.0, Y: 1.15, Z: -1.0 respecto a la cámara) y las demás colecciones disminuyen su intensidad visual reduciendo su opacidad y luminosidad en un factor del 70% (opacidad residual al 0.3).
2. **Given** una colección seleccionada, **When** se completa la animación de enfoque, **Then** emerge una ficha informativa superpuesta que exhibe el nombre de la colección, su concepto editorial, detalles disponibles y un botón de acción principal "Ver colección".
3. **Given** la ficha informativa abierta, **When** el usuario pulsa el botón "Ver colección", **Then** el navegador navega directamente a la ruta de detalle de la colección seleccionada (`/colecciones/[slug]`).
4. **Given** la ficha informativa abierta, **When** el usuario pulsa el botón de cierre dedicado, pulsa la tecla `Escape`, hace clic fuera de la ficha en el fondo o realiza un gesto de deslizamiento hacia abajo (*swipe down* de al menos 40px en móvil), Then la pieza regresa a su posición original en el riel, se restablece la iluminación general al 100%, se libera el bloqueo de scroll y se reanuda el recorrido libre del pasillo.
5. **Given** la ficha informativa abierta, **When** el usuario acciona los controles "Anterior" o "Siguiente", **Then** el foco se traslada secuencialmente a la colección adyacente actualizando la información de la ficha de forma coordinada; en los extremos (primera y última colección), los controles secuenciales no cíclicos se deshabilitan visual y funcionalmente (`disabled`) impidiendo saltos inválidos.

---

### User Story 4 - Navegación accesible, controles de teclado y soporte táctil (Priority: P2)

Como usuario que navega mediante teclado, pantalla táctil o lectores de asistencia, quiero disponer de controles accesibles (marcadores de salto, teclas de dirección y etiquetas descriptivas) para explorar las colecciones con la misma eficacia y autonomía.

**Why this priority**: Garantiza la conformidad con los principios de diseño universal y accesibilidad (WCAG 2.1 AA) exigidos por la plataforma ZAVEN.

**Independent Test**: Navegar por la sección exclusivamente con el tabulador y las teclas de flecha, verificando que los marcadores laterales reciben foco visible, anuncian la colección correspondiente y permiten abrir su ficha informativa sin requerir puntero de ratón.

**Acceptance Scenarios**:

1. **Given** un usuario que navega mediante teclado (`Tab` / flechas), **When** alcanza la sección Drop Gallery, **Then** el elemento `<canvas>` posee `tabindex="-1"` para evitar captura de foco y el foco se transfiere ordenadamente a los marcadores laterales interactivos (`role="tablist"` / `role="tab"`), recibiendo cada uno un anillo de foco visible (`:focus-visible`) con contraste mínimo de 3:1 y área de contacto mínima de 44px.
2. **Given** el foco posicionado en el marcador de una colección, **When** el usuario pulsa `Enter` o `Espacio`, **Then** la escena desplaza la vista hacia dicha colección y abre su ficha informativa modal (`role="dialog"`, `aria-modal="true"`), anunciando el título de la colección seleccionada mediante una región viva accesible (`aria-live="polite"`).
3. **Given** un dispositivo con pantalla táctil, **When** el usuario desliza vertical u horizontalmente sobre el área interactiva, **Then** el lienzo tridimensional aplica directiva CSS `touch-action: pan-y` y detectores pasivos de eventos para responder con gestos naturales de navegación sin provocar bloqueos de desplazamiento de página (*scroll hijacking*).
4. **Given** un usuario con la preferencia del sistema `prefers-reduced-motion` activa, **When** interactúa con el pasillo o abre fichas informativas, **Then** se deshabilitan por completo las interpolaciones continuas de cámara y aceleraciones, reemplazándolas por saltos directos instantáneos (duración 0ms) entre posiciones de colección y apertura inmediata de la ficha sin desplazamiento gradual.

---

### User Story 5 - Experiencia alternativa tolerante a fallos técnicos y rendimiento controlado (Priority: P2)

Como usuario en un dispositivo de bajos recursos o sin soporte para aceleración gráfica 3D (WebGL deshabilitado), quiero visualizar una galería alternativa clara, atractiva y funcional que me permita conocer las colecciones sin bloqueos ni errores en pantalla.

**Why this priority**: Evita la degradación de la experiencia de usuario y previene pantallas en blanco o caídas de rendimiento en navegadores restringidos.

**Independent Test**: Deshabilitar deliberadamente la aceleración por hardware o simular fallo de inicialización gráfica; constatar que la sección muestra inmediatamente una cuadrícula refinada con la misma paleta y datos de colecciones, sin arrojar excepciones no controladas.

**Acceptance Scenarios**:

1. **Given** un navegador o dispositivo sin soporte funcional de WebGL, **When** se carga la sección Drop Gallery, **Then** se renderiza un diseño de galería bidimensional alternativo, limpio y de alta fidelidad estética, que muestra las colecciones y sus piezas reales sin advertencias de error intrusivas.
2. **Given** que el usuario hace scroll fuera de la sección Drop Gallery, **When** la galería deja de ser visible en la ventana gráfica, **Then** el bucle de renderizado y el cálculo de animaciones se suspenden de inmediato para no consumir CPU ni batería innecesariamente.
3. **Given** que el usuario navega a otra página o desmonta la vista, **When** se destruye el componente, **Then** se liberan ordenadamente todas las geometrías, materiales y texturas en memoria evitando fugas de recursos.

---

### Edge Cases

- **Colección con cero productos asociados**: Se muestra un módulo de diseño controlado que presenta el nombre de la colección y su imagen de portada oficial (si existe) o un tratamiento tipográfico sobrio con la leyenda "Próximamente", sin generar huecos rotos en el pasillo ni colapsar la numeración de los marcadores.
- **Colección con productos pero sin imágenes en Cloudinary**: La selección aleatoria filtra y descarta ítems sin imagen. Si ninguna prenda posee imagen válida, se recurre a la portada de la colección; en su ausencia, se aplica una textura neutra sobria basada en los colores institucionales de ZAVEN, evitando imágenes externas o ficticias.
- **Conexión lenta o fallo al descargar una imagen**: Se muestra un indicador de carga transitorio (pulso sutil de opacidad al 50% con destello dorado en el soporte) mientras se completa la descarga; si la imagen falla de forma definitiva tras un timeout de 4.0s, se aplica un material neutro institucional (#14120F con borde latón) y la ficha informativa sigue siendo 100% interactiva.
- **Carga diferida espacial de texturas (*spatial lazy loading*)**: Las texturas de alta resolución de las prendas no se descargan en bloque al cargar la página; se gestionan mediante carga bajo demanda cuando la coordenada Z de la cámara se encuentra a ≤ 8.0m de la posición de la percha, manteniendo un búfer de precarga de máximo 2 colecciones contiguas para asegurar disponibilidad antes de entrar en foco.
- **Navegadores móviles con barra de navegación dinámica**: Las dimensiones del pasillo y el cálculo de la altura de la ventana gráfica deben adaptarse a unidades estables (`svh` / `dvh`), evitando saltos visuales o deformaciones de la cámara al ocultarse la barra del navegador.
- **Cambio de orientación de dispositivo (rotación portrait / landscape)**: La escena recalcula instantáneamente la relación de aspecto de la cámara y redistribuye los rieles y marcadores sin reiniciar el estado de selección del usuario.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La sección Drop Gallery en la pantalla INICIO DEBE estructurar su recorrido espacial e interactivo en torno a las colecciones publicadas de ZAVEN con lanzamiento activo (`launch_phase = 'live'`), erradicando la lógica previa centrada en camisetas individuales aisladas y desacoplándose por completo de `ProductCard.astro` tanto en el canvas tridimensional como en el modo degradado bidimensional.
- **FR-002**: Cada elemento tridimensional expuesto en el pasillo DEBE corresponder inequívocamente a una colección real y activa (`live`) de ZAVEN disponible en la plataforma para compra asistida.
- **FR-003**: Cada colección expuesta DEBE mostrar como representación visual una pieza real elegida aleatoriamente entre los productos pertenecientes a dicha colección que cuenten con recursos visuales válidos.
- **FR-004**: La selección aleatoria de la pieza DEBE efectuarse de manera independiente para cada colección durante la carga inicial de los datos de la experiencia.
- **FR-005**: La pieza seleccionada aleatoriamente DEBE mantenerse fija y estable a lo largo de toda la navegación del usuario en la pestaña mediante persistencia en `sessionStorage` (clave `zaven:drop_gallery_selection`), impidiendo parpadeos, mutaciones o sustituciones de imagen durante el scroll, re-renderizados, cambios de foco o navegación de ida y vuelta al detalle de una colección.
- **FR-006**: Las imágenes de las prendas representativas DEBEN obtenerse exclusivamente de los activos reales administrados en Cloudinary vinculados a ZAVEN. Queda prohibido el uso de imágenes ficticias, siluetas vectoriales genéricas, modelos demostrativos ajenos (incluyendo HILVÁN) o texturas incrustadas en Base64 procedentes del prototipo. Las texturas descargadas de Cloudinary DEBEN solicitarse con transformación de optimización obligatoria: formato automático de compresión moderna prioritario (`f_auto` entregando WebP o AVIF según compatibilidad de navegador), calidad equilibrada (`q_auto:good`) y resolución acotada a una dimensión máxima de 1024x1024 píxeles (`w_1024,h_1024,c_limit`), limitando la densidad de píxeles (DPR) del renderizador WebGL a un tope máximo de `Math.min(window.devicePixelRatio, 2.0)` para prevenir sobrecarga de textura en pantallas de ultra alta resolución.
- **FR-007**: Si una colección no cuenta con piezas vinculadas o ninguna tiene una imagen válida disponible, el sistema DEBE mostrar un estado alternativo controlado y armonioso que informe sobre la colección sin asociar productos de otras colecciones ni generar errores de carga.
- **FR-008**: La escena DEBE proyectar la imagen de la prenda preservando su proporción geométrica original, mediante un cálculo de ajuste proporcional contenedor (*aspect-fit* centrado sobre el plano tridimensional de 1.85m x 1.85m), evitando elongaciones, cortes impropios o aplanamientos en las superficies tridimensionales.
- **FR-009**: El desplazamiento del usuario (*scroll*) DEBE controlar el avance fluido y progresivo de la cámara a través del pasillo tridimensional bajo una cinemática lineal calibrada: el contenedor de recorrido (*track*) define una altura de 600vh (600svh en móvil), mapeando el progreso de scroll [0.0 a 1.0] a un desplazamiento de cámara en el eje Z desde Z = 5.0 (entrada) hasta Z = -18.0 (final). El pasillo establece parámetros espaciales de: separación longitudinal entre colecciones consecutivas de 2.15m en Z, altura de rieles en Y = 2.25m con soporte en X = ±2.0m, campo de visión angular de cámara de 54° (FOV) y niebla ambiental (*fog*) con inicio en 5.0m y límite de desvanecimiento total en 24.0m para prevenir cortes abruptos de horizonte.
- **FR-010**: Al seleccionar una colección mediante interacción directa por puntero (*raycasting* sobre colisionador de percha/pieza) o activación de marcadores, la pieza representativa DEBE animarse hacia el centro del campo de atención (traslación a coordenadas relativas X: 0.0, Y: 1.15, Z: -1.0 respecto a la cámara), mientras que las colecciones circundantes reducen su luminosidad y opacidad en un 70% (opacidad residual 0.3). La apertura de la ficha informativa DEBE pausar el avance de desplazamiento en el pasillo tridimensional mediante bloqueo temporal de scroll (*body scroll lock*).
- **FR-011**: Al activarse una colección, el sistema DEBE desplegar una ficha informativa que presente de manera jerárquica: campos obligatorios (nombre de la colección, resumen conceptual/descripción, badge de estado y botón de acción principal para explorar la colección) y campos opcionales con visualización condicional (lista de tallas disponibles cuando aplique y paleta de colores de referencia); si una colección carece de descripción conceptual, se mostrará como respaldo la leyenda editorial 'Colección de autor ZAVEN'.
- **FR-012**: El enlace de navegación principal de la ficha informativa DEBE dirigir exclusivamente a la página de detalle de la colección seleccionada (`/colecciones/[slug]`), nunca a la ficha individual de la prenda utilizada como representación visual.
- **FR-013**: La ficha informativa DEBE proveer múltiples mecanismos de cierre coordinados: botón dedicado 'X' con área táctil ≥44px, tecla `Escape`, clic fuera del contenedor en el área de lienzo y gesto táctil de deslizamiento vertical hacia abajo (*swipe down* ≥40px en móvil); al cerrarse, la cámara y la pieza se restablecen a su posición de riel y se libera el bloqueo de scroll, permitiendo al usuario continuar el recorrido del pasillo sin pérdida de contexto.
- **FR-014**: La ficha informativa DEBE incorporar controles de navegación secuencial ('Anterior' y 'Siguiente') que permitan transitar directamente entre las distintas colecciones exhibidas; al situarse en la primera colección el control 'Anterior' se deshabilita (`disabled`), y al situarse en la última colección el control 'Siguiente' se deshabilita (`disabled`), garantizando navegación secuencial acotada sin ciclos circulares involuntarios.
- **FR-015**: La estética visual y lumínica DEBE regirse por los valores de la paleta **CAPA LUXURY** mapeados estrictamente a los tokens semánticos oficiales del design system de ZAVEN, operando como un escaparate inmersivo oscuro permanente (*Dark Room Showcase* con contenedor fijo en `data-theme="dark"`) independientemente del tema global activo en la web:
  - Fondo y superficies oscuras: `--paper: #0D0C0B` (mapeado a `--color-surface-ground`) y `--paper-2: #14120F` (mapeado a `--color-surface-panel`).
  - Tipografías e iconografía clara: `--ink: #EDE6D6` (mapeado a `--color-text-primary`, ratio de contraste 14.8:1 sobre `--paper` superando ampliamente el estándar WCAG AA de 4.5:1), texto secundario `--ink-2: #A89F8E` (mapeado a `--color-text-secondary`, ratio 8.2:1) y terciario `--ink-3: #6F675A` (mapeado a `--color-text-muted`, ratio 4.6:1).
  - Acento dorado y latón arquitectónico: `--accent: #C4A672` (mapeado a `--color-brand-accent`) con contraste `--accent-ink: #14110C` (mapeado a `--color-brand-contrast`).
  - Líneas divisorias y marcos: `--line: rgba(237, 230, 214, 0.13)` (mapeado a `--color-border-subtle`).
  - Esquema lumínico tridimensional: luz ambiental cálida (#FFF6E8 a intensidad 1.0), luz hemisférica (#FFFAF0 / #CDBFA6 a 1.1) y luz direccional clave superior (#FFF1DC a 2.1 en posición X: 2, Y: 6, Z: 6) para proyectar matices dorados en rieles metálicos y sombras suaves de suelo.
- **FR-016**: La sección DEBE utilizar exclusivamente la familia tipográfica oficial de ZAVEN (`Montserrat`), prescribiendo los siguientes pesos y espaciados numéricos por jerarquía:
  - Títulos principales (nombre de pasillo y colección abierta): peso 300 (Light), tamaño clamp(1.8rem, 3.5vw, 2.7rem), letter-spacing: -0.015em.
  - Subtítulos y epígrafes (*eyebrow*): peso 500 (Medium), tamaño 0.68rem, letter-spacing: 0.28em, uppercase.
  - Cuerpo descriptivo de ficha: peso 400 (Regular), tamaño 0.92rem, line-height: 1.65, letter-spacing: 0.01em.
  - Botones y llamadas a la acción: peso 500 (Medium), tamaño 0.75rem, letter-spacing: 0.22em, uppercase.
  - Marcadores y contadores tabulares: peso 400 (Regular), tamaño 1.1rem, tabular-nums.
  Queda expresamente prohibida la importación o inyección de fuentes externas del prototipo como `Cormorant Garamond` o `Hanken Grotesk`.
- **FR-017**: La sección DEBE incluir marcadores laterales interactivos (`role="tablist"` con cada botón como `role="tab"`) que indiquen el avance relativo a lo largo del pasillo, permitan saltar directamente a cualquier colección y admitan navegación integral por teclado con teclas admitidas: `Tab` (foco secuencial), `Enter` o `Espacio` (selección y apertura), `Escape` (cierre de ficha), y flechas de dirección `Flecha Arriba`/`Flecha Izquierda` (colección anterior) y `Flecha Abajo`/`Flecha Derecha` (colección siguiente).
- **FR-018**: El diseño DEBE responder de forma adaptable estructurando la ficha informativa según el viewport:
  - Escritorio (ancho ≥ 1024px): ficha flotante lateral derecha con ancho máximo fijo de 390px, anclada verticalmente al centro (Y: 50%), padding de 26px y radio de 2px.
  - Dispositivos móviles (ancho < 820px): panel inferior modal (*bottom sheet*) con ancho del 100% menos 24px de margen lateral, altura máxima de 50vh con scroll interno y radio superior de 22px.
  - Breakpoints definidos: móvil compacto (<640px), tableta (640px - 1023px) y escritorio (≥1024px), ajustando el campo de visión (FOV) de 54° en desktop a 68° en móvil para preservar la amplitud del pasillo.
  - Accesibilidad táctil: todas las áreas interactivas (marcadores, botones de cierre, paginadores y CTA) DEBEN tener un tamaño de objetivo táctil mínimo de 44px x 44px con un anillo de foco `:focus-visible` de 2px en `--accent` con offset de 4px, alcanzando una relación de contraste ≥ 3:1.
- **FR-019**: El sistema DEBE ofrecer un modo degradado bidimensional elegante y completamente accesible en caso de que WebGL no se encuentre soportado o disponible en el entorno del usuario, compuesto por una cuadrícula editorial de 1 columna en móvil (<640px), 2 columnas en tableta (640px-1023px) y 3 columnas en escritorio (≥1024px), presentando en tarjetas sobrias de fondo `#14120F` con borde `#C4A672` la portada/prenda representativa, nombre de colección, descripción y botón de navegación directa a `/colecciones/[slug]`.
- **FR-020**: La gestión de recursos, ciclo de vida y suspensión de la escena DEBE cumplir con las siguientes directivas no funcionales estrictas:
  - **Suspensión y reactivación por visibilidad (*viewport* y pestaña)**: El motor visual DEBE suspender inmediatamente el bucle de renderizado (`requestAnimationFrame`) cuando la sección Drop Gallery salga del área de visualización activa detectada por un `IntersectionObserver` (margen de anticipación `rootMargin: '50px'`), y DEBE pausar de forma obligatoria el ciclo de cómputo cuando la pestaña pase a segundo plano o se minimice (`document.visibilityState === 'hidden'`). Al reingresar al viewport o reactivarse la pestaña (`document.visibilityState === 'visible'`), el bucle de animación DEBE reactivarse de manera instantánea en menos de 16ms y sin parpadeos visuales ni tirones de cuadro.
  - **Desconexión y destrucción en el ciclo de vida**: La escena Three.js DEBE destruirse limpiamente detonada por los eventos formales de ciclo de vida del cliente: desmontaje del Web Component/isla Astro (`disconnectedCallback`), transición de rutas SPA (`astro:before-swap`) y descarga de página (`pagehide`). En dicho momento, el componente DEBE: (1) cancelar y desregistrar el 100% de los detectores de eventos globales vinculados a `window` y `document` (`scroll`, `resize`, `keydown`, `touchstart`, `touchmove`, `touchend`, `pointermove`, `pointerdown`), (2) cancelar el `requestAnimationFrame` activo, y (3) liberar y destruir explícitamente (`dispose()`) la totalidad de geometrías, materiales, mapas de texturas, targets de renderizado y el contexto WebGL para evitar fugas de memoria y escuchadores huérfanos.
  - **Patrón de contexto WebGL único**: DEBE implementarse un patrón de instancia singleton o reutilización controlada de contexto por contenedor para prohibir la creación concurrente o duplicada de instancias de `WebGLRenderer` durante re-renderizados sucesivos, previniendo el error del navegador "Too many active WebGL contexts".
  - **Topes de VRAM, filtrado y consumo en reposo**: La asignación de memoria de vídeo (VRAM) para texturas tridimensionales no DEBE exceder un techo de 64MB concurrentes, limitando el filtrado anisotrópico a un máximo de 4x en dispositivos móviles y 8x en escritorio para salvaguardar GPUs modestas. Asimismo, el consumo admisible de CPU de la galería DEBE reducirse a menos del 2% (< 2% CPU) durante el estado de reposo estacionario cuando no exista desplazamiento activo ni interacción de puntero.

---

### Key Entities

- **Colección (Collection)**: Entidad primaria de exhibición y navegación. Define la identidad del espacio en el pasillo. Atributos clave: identificador, slug de navegación, nombre comercial, descripción conceptual, fecha/fase de lanzamiento (`launch_phase = 'live'`) y ruta de acceso público.
- **Pieza Representativa (Representative Item)**: Prenda real elegida de forma pseudoaleatoria y determinista durante la carga de la colección para personificar visualmente el concepto de la misma. Atributos clave: identificador de producto, nombre de la prenda, URL del activo multimedia en Cloudinary, texto alternativo descriptivo y paleta cromática propia.
- **Pasillo Tridimensional (3D Aisle Stage)**: Entorno virtual compuesto por perspectiva de cámara (FOV 54° desktop / 68° móvil), suelo de 1.0m de ancho texturizado a lo largo de un recorrido Z de 23.0m, rieles superiores dorados a altura Y = 2.25m separados en X = ±2.0m, iluminación de acento y perchas de exhibición suspendidas espaciadas a 2.15m en Z donde se ubican las colecciones.
- **Ficha de Colección (Collection Info Drawer)**: Componente de interfaz de usuario superpuesto que condensa los datos de la colección seleccionada, controles de paginación entre colecciones y la llamada a la acción hacia el catálogo específico.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los elementos visibles en el pasillo tridimensional representan colecciones reales y publicadas de ZAVEN, sin presencia alguna de marcas, camisetas o identificadores de demostración.
- **SC-002**: El 100% de las imágenes empleadas para ilustrar las colecciones corresponden a productos reales validados y alojados en la infraestructura multimedia de la marca.
- **SC-003**: La selección aleatoria de piezas mantiene un índice de estabilidad del 100% durante toda la sesión de navegación del usuario, registrando cero reemplazos indeseados de textura o imagen durante el desplazamiento.
- **SC-004**: Al activar una colección, el 100% de las navegaciones derivadas del botón principal conducen a la URL de la colección correspondiente, registrando cero desvíos a fichas de productos individuales.
- **SC-005**: La experiencia de recorrido alcanza una fluidez visual continua (tasa objetivo de 60 cuadros por segundo en equipos estándar y al menos 30 cuadros por segundo en dispositivos móviles representativos). Durante toda la interacción con el canvas y la ficha informativa, las métricas de Core Web Vitals DEBEN mantenerse en rangos óptimos: Interaction to Next Paint (INP) inferior a 200ms y Cumulative Layout Shift (CLS) estrictamente igual a 0 (cero desplazamientos acumulados). Si el rendimiento en tiempo real experimenta una caída sostenida por debajo de 24 FPS durante más de 2 segundos consecutivos, el sistema DEBE aplicar degradación visual dinámica automática reduciendo la densidad de píxeles (`devicePixelRatio = 1.0`) y desactivando sombras secundarias proyectadas hasta restablecer la tasa objetivo.
- **SC-006**: El tiempo de transición y despliegue de la ficha informativa tras hacer clic en una colección es inferior a 400 milisegundos, operando bajo una curva de aceleración suavizada `cubic-bezier(0.16, 1, 0.3, 1)` sin sobrepasos bruscos.
- **SC-007**: Los usuarios que navegan exclusivamente con teclado pueden recorrer, enfocar y acceder al 100% de las colecciones sin quedar atrapados en el lienzo interactivo.
- **SC-008**: En entornos con WebGL inhabilitado, el 100% de los usuarios accede a la información completa de las colecciones a través de la interfaz alternativa accesible, sin bloqueos de interfaz ni mensajes de error técnicos.

---

## Assumptions

- Las colecciones activas y sus productos asociados cuentan con datos consistentes y al menos una imagen de alta resolución publicada y accesible en Cloudinary.
- El catálogo de ZAVEN cuenta con un número mínimo de colecciones activas (al menos 2 a 8 colecciones) para poblar adecuadamente el pasillo y brindar la sensación de recorrido continuo.
- La identidad visual general del Storefront de ZAVEN permite que la sección Drop Gallery adopte la paleta oscura y sofisticada Luxury (`#0D0C0B`, `#C4A672`) como un bloque de exhibición de alto contraste permanente dentro de la arquitectura de la pantalla de inicio, operando como caja negra fija sin alternancia cromática si el usuario conmuta el sitio a modo claro.
- Los usuarios cuentan con navegadores modernos compatibles con características estándar de renderizado WebGL o, en su defecto, con renderizado CSS y HTML moderno para la vista alternativa.
- Los componentes y estilos adyacentes de la pantalla de inicio (como cabecera de navegación, hero inicial y pie de página) permanecen bajo su diseño y comportamiento actuales, delimitando la intervención estrictamente al contenedor de Drop Gallery.
- Las pruebas automatizadas unitarias y de integración se ejecutan bajo entornos headless (JSDOM/Node en Vitest) donde las interfaces de aceleración gráfica (`WebGLRenderingContext`), la sincronización de cuadros (`requestAnimationFrame` / `cancelAnimationFrame`) y los observadores de visibilidad (`IntersectionObserver`) se aíslan mediante stubs/mocks deterministas declarativos, asegurando que las suites de prueba certifiquen la lógica y matemáticas sin depender de GPUs físicas en CI.
