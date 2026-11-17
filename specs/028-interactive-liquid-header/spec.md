# Feature Specification: Header Vivo con Cápsula de Cristal Líquido Interactivo (Storefront ZAVEN INICIO)

**Feature Branch**: `028-interactive-liquid-header`

**Created**: 2026-11-10

**Status**: Draft

**Input**: User description: "Historia de Usuario: Como visitante de ZAVEN, quiero que el header de la página de inicio se sienta vivo y reaccione a mi scroll y a mi cursor, para que la experiencia de marca comience antes de que haga clic en cualquier parte. Lo que espero que ocurra (sin jerga técnica): 1. Al aterrizar en / el logo y la navegación flotan sueltos sobre el hero, sin fondo, como si respiraran con la página. 2. Al bajar el scroll el texto y el isotipo se condensan progresivamente: se encogen, pierden opacidad y se funden en una cápsula de cristal líquido de 64px que se queda fija arriba. 3. Esa cápsula no es un cuadro estático su interior es un fluido viscoso, teñido en naranja ZAVEN, que me sigue si muevo el ratón por encima (estela sutil, como tinta en agua), se espesa cuando me quedo quieto (viscosidad), salpica si hago clic dentro (impulso radial que forma gotas que caen y se reabsorben), refracta lo que pasa debajo (hero, fotos, texto). 4. En móvil o si tengo prefers-reduced-motion la cápsula existe, pero es sólida y respetuosa: blur 30px, fondo semitransparente, sin simulación. Nada salta, nada consume batería. 5. En tema claro/oscuro el líquido adapta su tono: sobre fondo oscuro brilla naranja/marfil; sobre fondo claro se vuelve ámbar profundo. Siempre legible, siempre ZAVEN. Criterios de aceptación (lenguaje de negocio): 1. El header empieza transparente y flotante en /; 2. A los ~50px de scroll la cápsula ya se nota; 3. A los ~300px la cápsula está completa y fija; 4. Muevo el ratón sobre la cápsula: el líquido reacciona; 5. Hago clic en la cápsula: salpicadura visible; 6. Scroll rápido: el fluido se agita; 7. En móvil / reduced-motion: cero animación, cápsula sólida; 8. Cambio tema: el líquido cambia de personalidad; 9. No hay layout shift, no hay jank, LCP no se degrada; 10. Si falla la aceleración gráfica o el dispositivo no soporta funciones avanzadas: fallback inmediato. Lo que NO quiero: Un header que 'se esconde' al bajar y 'reaparece' al subir; Partículas decorativas que no responden a mí; Una barra de progreso disfrazada de fluido; Cualquier cosa que haga que el botón 'Añadir a la bolsa' tarde más en ser clickeable. Valor de negocio: La primera interacción con ZAVEN no es un clic. Es el scroll. Si el header respira conmigo, la marca ya me ha hablado antes de que lea una sola palabra."

---

## Strategic Context & User Value

En el comercio electrónico de lujo y moda de autor contemporánea, la cabecera de navegación suele ser un componente estático y utilitario que se percibe desconectado de la narrativa visual de la marca, o un elemento mecánico que aparece y desaparece bruscamente interrumpiendo la inmersión del visitante.

ZAVEN concibe la primera interacción con el usuario no como un clic transaccional, sino como el primer gesto de exploración táctil: el scroll y el movimiento del cursor:
- **Respiración y presencia orgánica**: En la parte superior de la página de inicio (`/`), el logotipo y la barra de navegación flotan libremente sobre el Hero sin barreras visuales, estableciendo una bienvenida etérea y cinematográfica.
- **Condensación continua en cápsula de cristal**: A medida que el visitante se desplaza, los elementos se transforman y condensan armónicamente en una cápsula compacta de 64 píxeles de altura, ancho máximo de 840 píxeles y curvatura de 32 píxeles que permanece anclada en el margen superior (a 16 píxeles del borde), garantizando accesibilidad y orientación sin sacrificar el refinamiento estético.
- **Fluido vivo reactivo**: La cápsula alberga un fluido viscoso dinámico con la impronta cromática de ZAVEN que no mide mecánicamente el avance como una barra de progreso artificial, sino que responde orgánicamente a la presencia humana: sigue sutilmente al puntero del ratón con estela calibrada, adquiere viscosidad en reposo tras 200 ms de inmovilidad, se agita ante desplazamientos veloces superiores a 800 px/s y reacciona con impulsos radiales de 48 px ante clics, mientras distorsiona con refracción óptica calibrada (≤ 4 px de desplazamiento) los elementos subyacentes.
- **Accesibilidad, sobriedad y resiliencia universal**: En dispositivos táctiles de mano, bajo preferencias de movimiento reducido o ante limitaciones de hardware gráfico, la experiencia transmuta inmediatamente a una cápsula sólida, respetuosa y elegante con 85% de opacidad y desenfoque estático de fondo (30 px), eliminando consumos innecesarios de batería, garantizando cero tirones de rendimiento (*zero jank*) y preservando la inmediatez de respuesta en los procesos comerciales del catálogo.

---

## Clarifications

### Session 2026-11-11

- Q: ¿Debe la experiencia del header con cápsula de cristal líquido limitarse exclusivamente a la página de inicio (`/`), o debe operar como el encabezado global en todas las páginas del Storefront? → A: Exclusivo de la página de inicio (`/`). La cápsula interactiva y su simulación de fluidos operan únicamente sobre la portada del Storefront; las páginas secundarias y transaccionales (catálogo, fichas de producto) conservan su encabezado estándar ligero sin simulación gráfica.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Header Flotante Inicial y Condensación Progresiva en Cápsula (Priority: P1)

Como visitante de la tienda ZAVEN que aterriza en la página de inicio, quiero que el encabezado comience de forma completamente transparente y flotante sobre el Hero, y que al desplazarme hacia abajo se condense progresivamente hasta formar una cápsula compacta de cristal anclada en la parte superior, para experimentar una transición elegante y natural entre la bienvenida editorial y la navegación persistente.

**Why this priority**: Define el impacto visual inicial de la marca y la estructura de navegación permanente en toda la página de inicio.

**Independent Test**: Cargar la página de inicio en `scrollY = 0` y verificar que el encabezado no posee contenedor delimitador, fondo opaco ni bordes. Al hacer scroll hacia abajo, constatar que a partir de aproximadamente 50px de recorrido la cápsula empieza a insinuarse visualmente y que a los 300px de recorrido se encuentra consolidada en una cápsula compacta de 64px de altura, 840px de ancho máximo y 32px de radio de curvatura fija en el borde superior, revirtiendo suavemente al regresar a la cima.

**Acceptance Scenarios**:

1. **Given** un visitante que carga la página de inicio en la posición superior inicial (`scrollY = 0`), **When** observa el encabezado de navegación, **Then** el logotipo, el isotipo y los enlaces flotan directamente sobre la imagen y tipografía del Hero, sin fondo contenedor, sin bordes perimetrales y sin sombras que delimiten una barra tradicional.
2. **Given** que el visitante inicia el desplazamiento vertical descendente, **When** el recorrido supera el umbral inicial de ~50 píxeles y avanza hacia los 300 píxeles, **Then** la condensación progresa siguiendo una función de interpolación cúbica suave (`cubic-bezier(0.25, 0.1, 0.25, 1.0)` / smoothstep cúbico normalizado), reduciendo la escala visual del isotipo y enlaces desde 1.00 hasta 0.85, mientras la presencia óptica y límites de la cápsula transicionan suavemente de opacidad 0.0 a 1.0 en función de `(scrollY - 50) / 250`.
3. **Given** que el usuario continúa el desplazamiento vertical y alcanza los ~300 píxeles de avance, **When** se evalúa el estado del encabezado, **Then** el isotipo y los textos de navegación han completado su condensación dimensional (escala 0.85) y se encuentran integrados dentro de una cápsula de cristal líquido con geometría fija de 64 píxeles de altura, ancho máximo acotado de 840 píxeles (o 92% del ancho en pantallas estrechas) y radio de curvatura perimetral de 32 píxeles, anclada a 16 píxeles del margen superior del viewport.
4. **Given** un usuario que realiza desplazamiento ascendente de retorno hacia el inicio (`scrollY <= 50px`), **When** se aproxima a la cima de la página, **Then** la cápsula se expande e invierte fluidamente su transición hasta disolverse de nuevo en el estado flotante y transparente sin saltos bruscos ni parpadeos.

---

### User Story 2 - Comportamiento Háptico del Fluido Viscoso y Refracción Óptica (Priority: P1)

Como visitante que interactúa con la cápsula fija, quiero que el fluido contenido en su interior responda dinámicamente al movimiento de mi ratón, a mis pulsaciones y al ritmo de mi desplazamiento, para percibir la interfaz como una entidad viva y reactiva que reconoce mi presencia antes de realizar cualquier compra.

**Why this priority**: Constituye el núcleo diferencial de la experiencia sensorial de marca, transformando un contenedor ordinario en una pieza interactiva de diseño de autor.

**Independent Test**: Posicionar el puntero sobre la cápsula consolidada y moverlo transversalmente: observar una estela fluida de 14 a 20 px de ancho con radio de difusión óptica de 12 px y vida media de 300 ms. Detener el cursor y verificar que tras 200 ms de inmovilidad el fluido desacelera y alcanza viscosidad densa en reposo a los 600 ms totales. Hacer clic dentro de la cápsula y comprobar un impulso radial de 48 px con emisión de 6 a 12 microgotas que persisten 350-450 ms y se reabsorben en 600 ms. Realizar un scroll veloz superior a 800 px/s y observar la agitación inercial interna del líquido (amplitud ≤ 8 px) mientras refracta el contenido subyacente con distorsión acotada ≤ 4 px.

**Acceptance Scenarios**:

1. **Given** la cápsula visible en pantalla, **When** el usuario mueve el puntero del cursor sobre su superficie, **Then** el fluido interno genera una estela continua orientada según la trayectoria del cursor con un ancho base de propagación de 14 px a 20 px, radio de difusión óptica lateral de 12 px con gradiente suave y una vida media de atenuación óptica de 300 ms. Si el puntero sale súbitamente de los límites de la cápsula, el vector de velocidad se amortigua suavemente en 150 ms en el borde sin desbordar ni cortarse de golpe.
2. **Given** que el usuario detiene por completo el movimiento del puntero dentro de la cápsula, **When** transcurren exactamente 200 ms continuos de inmovilidad, **Then** el fluido inicia una desaceleración inercial y aumento progresivo de viscosidad visual aparente a lo largo de 400 ms, consolidando el estado calmo de reposo absoluto a los 600 ms desde la detención.
3. **Given** un usuario que hace clic o presiona sobre la superficie libre de la cápsula, **When** se registra la pulsación, **Then** se genera un impulso de choque radial instantáneo con radio máximo de propagación de 48 píxeles desde el centro del clic, proyectando entre 6 y 12 microgotas fluidas visibles con persistencia de 350 ms a 450 ms, completando la caída por gravedad simulada y reabsorción plena dentro de la masa líquida en un tiempo total de 600 ms (±50 ms).
4. **Given** que el usuario mantiene presionado el botón del ratón de forma prolongada sin soltarlo (*hold*), **When** transcurre la interacción, **Then** el sistema emite el impulso radial inicial una única vez y sostiene una micro-oscilación de tensión superficial contenida (radio ≤ 8 px) en el punto de contacto sin disparar ráfagas repetitivas de gotas, relajando el fluido a reposo en 300 ms al liberar la pulsación.
5. **Given** que el usuario ejecuta un desplazamiento vertical rápido que supera un umbral de velocidad de 800 px/s, **When** la aceleración incide sobre la página, **Then** el fluido interno reacciona con una oscilación inercial vertical con amplitud proporcional a la velocidad (acotada entre 0 px y 8 px de amplitud máxima), retornando al reposo en 450 ms mediante amortiguamiento crítico.
6. **Given** que los elementos de contenido de la página (fotografías de prendas, bloques de texto del Hero y manifiesto) transitan por debajo de la cápsula fijada, **When** atraviesan su cuerpo, **Then** sufren una deformación óptica sutil producida por la refracción del cristal líquido con un desplazamiento espacial máximo acotado a 4 píxeles (equivalente a índice de refracción IOR sutil de ~1.08), preservando la legibilidad tipográfica y garantizando que los eventos de puntero sean capturados soberanamente por la cápsula sin fugas de clics accidentales hacia el contenido subyacente.

---

### User Story 3 - Modo Respetuoso de Accesibilidad y Eficiencia en Dispositivos Móviles (Priority: P2)

Como visitante que navega desde un dispositivo móvil o que tiene habilitada la reducción de movimiento en su sistema operativo, quiero que la cápsula se presente como un elemento refinado, sólido y estático con desenfoque de fondo respetuoso, para contar con una navegación limpia y cómoda que no consuma batería ni genere distracciones motrices.

**Why this priority**: Garantiza la inclusividad, el cumplimiento estricto de las directrices de accesibilidad (WCAG) y un rendimiento térmico y energético impecable en dispositivos portátiles.

**Independent Test**: Activar la preferencia del sistema `prefers-reduced-motion: reduce` o emular un dispositivo móvil: desplazarse por la página y verificar que la cápsula adopta una forma sólida con opacidad de fondo base del 85% y desenfoque de 30px, sin cálculo de simulaciones fluidas, sin ondas ni salpicaduras, manteniendo total legibilidad y fluidez.

**Acceptance Scenarios**:

1. **Given** un usuario que navega en un dispositivo móvil con pantalla táctil o pantalla reducida (< 768px), **When** se produce la transición del encabezado a cápsula, **Then** el sistema desactiva la simulación física de fluidos continuos y presenta una cápsula visual sólida con fondo base al 85% de opacidad y desenfoque estático de fondo de 30 píxeles, eliminando cálculos continuos de renderizado.
2. **Given** un usuario con la preferencia de sistema `prefers-reduced-motion: reduce` activada, **When** interactúa con el encabezado y la cápsula, **Then** se suprimen todas las animaciones dinámicas de fluidos, estelas de cursor y salpicaduras por clic, mostrando la cápsula en reposo estático al 85% de opacidad sin efectos cinéticos.
3. **Given** el modo respetuoso activo en cualquiera de sus condiciones, **When** el usuario hace scroll o pulsa sobre la cápsula, **Then** no se generan salpicaduras ni ondas, manteniéndose el consumo de procesamiento en niveles base de interfaz estática, sin calentamiento ni drenaje de batería.

---

### User Story 4 - Adaptabilidad Cromática a Temas y Resiliencia sin Degradación Comercial (Priority: P1)

Como comprador del catálogo de ZAVEN, quiero que el fluido del encabezado adapte su personalidad cromática al tema visual seleccionado y que la tienda funcione instantáneamente incluso si mi equipo no soporta aceleración gráfica avanzada, sin que ningún botón comercial sufra demoras de respuesta.

**Why this priority**: Protege el canal de conversión comercial y asegura que la experiencia estética se subordine siempre a la usabilidad y legibilidad de la marca.

**Independent Test**: Alternar entre el tema oscuro y el tema claro: verificar que el fluido transmuta entre una emisión naranja/marfil luminosa y un tono ámbar profundo con óptimo contraste. Simular la indisponibilidad de aceleración gráfica avanzada: comprobar que la interfaz recurre inmediatamente a una representación estática semitransparente sin errores en pantalla y constatar que el botón de añadir a la bolsa es interactivo al instante.

**Acceptance Scenarios**:

1. **Given** el sitio visualizado bajo el tema oscuro de ZAVEN, **When** se observa la cápsula activa, **Then** el fluido emite matices vibrantes de Naranja Señal y reflejos de Marfil Cálido, contrastando armónicamente sobre el lienzo profundo.
2. **Given** que el usuario o el sistema conmuta al tema claro de ZAVEN, **When** la cápsula se actualiza, **Then** el fluido transforma su tonalidad hacia un ámbar profundo y traslúcido, conservando el contraste estricto y la legibilidad plena de la tipografía y el isotipo.
3. **Given** un entorno de navegación donde las capacidades de aceleración gráfica por hardware no se encuentren disponibles o fallen al inicializarse, **When** se carga la página de inicio, **Then** el encabezado activa de inmediato un esquema de respaldo estático (cápsula sólida con 85% de opacidad y desenfoque de 30 px), sin provocar pantallas en blanco, mensajes de error ni bloqueo de la interfaz.
4. **Given** la presencia de la cápsula interactiva en cualquier estado de animación o agitación, **When** el usuario decide hacer clic en los enlaces de navegación, en el selector de prendas o en el botón "Añadir a la bolsa", **Then** la acción interactiva se ejecuta inmediatamente sin demoras perceptibles, priorizando el hilo de interacción del comprador por encima de cualquier cálculo visual.

---

### Edge Cases

- **Desplazamiento vertical abrupto o instantáneo**: Cuando el usuario pulsa las teclas `Inicio`, `Fin`, `AvPág` o hace clic en un ancla interna de la página (por ejemplo `#drop-activo`), el encabezado debe sincronizar su estado de condensación directamente con la coordenada final de scroll sin desfases cinéticos prolongados.
- **Conmutación rápida de temas durante estados de agitación**: Si el usuario pulsa repetidamente el selector de tema claro/oscuro mientras el fluido está en plena reacción a un clic o scroll rápido, los parámetros cromáticos del fluido deben interpolar limpiamente sin reiniciar abruptamente la simulación física.
- **Pérdida de foco y cambio de pestaña**: Al minimizar el navegador o cambiar a otra pestaña, el motor de animación del fluido debe pausar inmediatamente su ejecución para no consumir recursos en segundo plano, reanudándose de forma suave cuando la ventana recupera el foco.
- **Dispositivos híbridos (portátil con pantalla táctil y ratón)**: El sistema debe responder fluidamente a las interacciones del cursor cuando se use el puntero de precisión, y conmutar sin conflicto ni bloqueos ante toques táctiles eventuales.
- **Redimensionamiento súbito de la ventana del navegador**: Si el usuario redimensiona la ventana pasando de resolución de escritorio a móvil o viceversa, la geometría de la cápsula (64px de alto, 840px de ancho máx / 92vw, radio 32px) y la posición del fluido deben reajustarse de manera atómica sin desbordar los límites del encabezado ni generar desplazamientos acumulativos del diseño (*layout shift*).
- **Salida perimetral súbita del cursor**: Cuando el puntero abandona bruscamente los límites de la cápsula, el vector cinético se amortigua en el borde perimetral en 150 ms sin proyectar materia fuera de la geometría de cristal ni generar cortes gráficos truncados.
- **Pulsación continua sostenida (*hold*)**: Al mantener presionado el puntero sin liberar el clic, la cápsula emite el impulso radial inicial una sola vez y sostiene una micro-tensión superficial sin saturación de salpicaduras repetitivas, retornando a calma tras liberarse.
- **Soberanía de eventos en elementos subyacentes**: El contenedor de la cápsula actúa como barrera soberana de eventos de entrada; el contenido subyacente que transita bajo ella no recibe eventos de puntero accidentales mientras esté cubierto por la cápsula.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El encabezado DEBE inicializarse en estado flotante y 100% transparente en la posición superior de la página (`scrollY = 0`), sin fondos opacos, bordes divisorios ni sombras de caja.
- **FR-002**: El sistema DEBE iniciar la condensación progresiva de los elementos del encabezado (isotipo, textos de navegación y contorno) a partir de los ~50 píxeles de desplazamiento vertical descendente mediante una interpolación cúbica suave (`cubic-bezier(0.25, 0.1, 0.25, 1.0)` / smoothstep cúbico normalizado) que transiciona la escala de 1.00 a 0.85 y la opacidad del cristal de 0.0 a 1.0 proporcionalmente a `(scrollY - 50) / 250`.
- **FR-003**: El sistema DEBE consolidar completamente la transformación del encabezado en una cápsula compacta de cristal líquido con geometría fija de exactamente 64 píxeles de altura, ancho máximo de 840 píxeles (o 92% del viewport en pantallas estrechas) y radio de curvatura de 32 píxeles al alcanzar los ~300 píxeles de desplazamiento vertical, manteniéndola anclada a 16 píxeles del margen superior del viewport.
- **FR-004**: La cápsula de cristal DEBE albergar una simulación de fluido viscoso reactivo teñido con el color distintivo de la marca (Naranja ZAVEN).
- **FR-005**: El fluido interno DEBE generar una estela continua y reactiva que acompañe el movimiento del puntero del ratón con ancho base de 14 px a 20 px, radio de difusión óptica lateral de 12 px con gradiente suave y vida media de disipación óptica de 300 ms mientras el cursor permanezca dentro de la cápsula. Ante la salida súbita del puntero, el vector de velocidad DEBE amortiguarse en 150 ms en el contorno sin proyectar fluido fuera del cristal.
- **FR-006**: El fluido DEBE desacelerar gradualmente y aumentar su viscosidad aparente tras exactamente 200 ms continuos de inmovilidad del puntero, ejecutando la desaceleración a lo largo de 400 ms y alcanzando el reposo pleno a los 600 ms desde la detención.
- **FR-007**: El sistema DEBE generar un impulso radial visible de salpicadura de 48 píxeles de radio máximo con emisión de 6 a 12 microgotas fluidas (persistencia visible de 350 ms a 450 ms y reabsorción plena en 600 ms ±50 ms) al registrarse un clic en la superficie libre de la cápsula. Ante pulsación prolongada (*hold*), DEBE emitir el impulso una sola vez y sostener micro-tensión superficial contenida (radio ≤ 8 px) sin disparos repetitivos.
- **FR-008**: La simulación del fluido DEBE reaccionar a la aceleración y velocidad del desplazamiento vertical de la página cuando esta supere un umbral de 800 px/s, agitando su masa interna con oscilación vertical acotada entre 0 px y 8 px de amplitud máxima y amortiguamiento crítico en 450 ms.
- **FR-009**: La cápsula de cristal DEBE generar un efecto de refracción óptica sutil con distorsión espacial máxima acotada a 4 píxeles (equivalente a índice de refracción IOR sutil de ~1.08) sobre el contenido que transite por debajo de su posición anclada, preservando la legibilidad tipográfica y capturando soberanamente los eventos del puntero sin fugas hacia el contenido subyacente.
- **FR-010**: En dispositivos móviles, pantallas de ancho reducido (< 768px) o cuando se detecte la preferencia del sistema `prefers-reduced-motion: reduce`, el sistema DEBE desactivar la simulación continua de fluidos y presentar una cápsula sólida y respetuosa con acabado semitransparente al 85% de opacidad de fondo y desenfoque estático de 30 píxeles, suprimiendo estelas, salpicaduras y ondas cinéticas.
- **FR-011**: El fluido DEBE adaptar su esquema cromático según el tema visual activo: exhibiendo luminosidad Naranja Señal / Marfil en tema oscuro, y transmutando a un ámbar profundo en tema claro, garantizando contraste accesible sobre los textos.
- **FR-012**: El sistema DEBE disponer de un mecanismo de respaldo inmediato (*fallback*) que conmute automáticamente a la presentación estática de la cápsula (85% opacidad, blur 30px) en menos de 50 milisegundos en caso de indisponibilidad de aceleración gráfica por hardware.
- **FR-013**: La persistencia de la cápsula DEBE ser continua durante todo el avance de la página, manteniendo su anclaje superior sin ocultarse al bajar ni reaparecer al subir.
- **FR-014**: La ejecución del fluido y las transformaciones visuales del encabezado NO DEBEN degradar la métrica de desplazamiento acumulativo del diseño (Cumulative Layout Shift, CLS = 0.000) ni retrasar la respuesta a eventos de interacción del usuario.
- **FR-015**: El alcance de la cápsula de cristal líquido y su simulación de fluido DEBE circunscribirse exclusivamente a la página de inicio (`/`) del Storefront; las páginas secundarias y transaccionales (catálogo de piezas, fichas de producto, checkout) DEBEN renderizar el encabezado estático estándar sin inicializar motores de simulación física ni sobrecargas de procesamiento.

### Anti-Patrones Expresos ("Lo que NO se debe hacer")

- **NO a cabeceras que se ocultan y reaparecen mecánicamente**: Queda prohibido implementar el patrón tradicional de ocultar el header al hacer scroll hacia abajo y desplegarlo al hacer scroll hacia arriba. El header de ZAVEN vive en la página y se condensa en una cápsula permanente.
- **NO a partículas desconectadas o estáticas**: Queda prohibido el uso de sistemas de partículas decorativas flotantes que no respondan a los vectores reales del cursor, a los clics o a la velocidad del scroll.
- **NO a barras de progreso disfrazadas de líquido**: La cápsula no es un indicador de porcentaje de lectura; su masa fluida no debe actuar como un relleno proporcional al avance del documento, sino como una materia orgánica viva.
- **NO a retrasos en la interactividad comercial**: Ningún proceso de renderizado del fluido debe bloquear el hilo de interacción del navegador ni aplazar la disponibilidad de respuesta inmediata al interactuar con productos o agregarlos a la bolsa de compra.

### Key Entities

- **Estado de Navegación del Encabezado (HeaderScrollState)**: Modela el grado de progreso del desplazamiento vertical entre 0px y 300px, gobernando la transición desde el estado flotante abierto hasta la cápsula fija condensada de 64px de altura mediante curva cúbica normalizada `(scrollY - 50) / 250`.
- **Cápsula de Cristal Líquido (LiquidGlassCapsule)**: Define las propiedades visuales y geométricas del contenedor anclado: altura exacta de 64px, ancho máximo de 840px (o 92vw), margen superior de 16px, radio de curvatura de 32px en extremos, refracción óptica acotada a ≤ 4px de desplazamiento y desenfoque estático de 30px en modo respetuoso.
- **Simulación Dinámica de Fluido (FluidSimulationState)**: Encapsula el modelo físico interactivo (campo de velocidad, viscosidad en reposo a 200 ms / 600 ms, estela de arrastre de 14-20px de ancho con vida media de 300ms, amortiguación perimetral de 150ms, agitación por scroll > 800px/s con oscilación ≤ 8px, y dispersión radial de 48px con 6-12 gotas tras clics o micro-tensión ante pulsación continua).
- **Jerarquía de Estratos Visuales (HeaderLayerHierarchy)**: Formaliza la arquitectura de apilamiento en tres niveles locales en armonía con las capas globales del sistema de diseño (Layer 2 header floating, Layer 5 mobile backdrop, Layer 6 mobile drawer):
  - *Estrato 1 (Fondo Subyacente)*: Lienzo, fotografías del Hero y texto editorial que transitan por debajo y experimentan refracción óptica pasiva (≤ 4px).
  - *Estrato 2 (Cuerpo de Cápsula)*: Capa intermedia de cristal líquido y fluido que intercepta soberanamente eventos de puntero sobre su superficie libre, renderizada en slot de mejora progresiva (`data-liquid-canvas-slot`).
  - *Estrato 3 (Primer Plano Interactivo)*: Logotipo, isotipo y enlaces de navegación, renderizados en la capa superior sin distorsión óptica sobre su tipografía, con enlaces activos prioritarios y ratio de contraste ≥ 4.5:1.
- **Paleta Cromática de Identidad (FluidThemePalette)**: Gestiona la asignación cromática del fluido de acuerdo con el tema visual activo (Naranja Señal / Marfil en tema oscuro; ámbar profundo en tema claro) asegurando un ratio de contraste adecuado para la legibilidad.
- **Perfil de Capacidad y Accesibilidad (DeviceAccessibilityProfile)**: Identifica el tipo de entrada (puntero de precisión vs pantalla táctil), la preferencia de movimiento reducido (`prefers-reduced-motion`) y la disponibilidad de aceleración gráfica para seleccionar entre la simulación viva o la cápsula sólida estática al 85% de opacidad.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La cápsula completa su transición a 64px de altura, 840px de ancho máximo (o 92vw) y 32px de radio perimetral con anclaje superior fijo (a 16px del tope) de manera predecible al alcanzar exactamente los 300px de scroll vertical.
- **SC-002**: La latencia de respuesta del fluido ante el desplazamiento del puntero del ratón dentro de la cápsula es imperceptible (inferior a 16 milisegundos en condiciones estándar).
- **SC-003**: La transformación entre encabezado flotante y cápsula genera una métrica de cambio de diseño acumulativo nula (Cumulative Layout Shift, CLS = 0.000).
- **SC-004**: La tasa de cuadros de animación durante el desplazamiento y la interacción con el fluido se mantiene sostenida a 60 cuadros por segundo en equipos con soporte de aceleración gráfica, sin caídas apreciables (*jank-free*).
- **SC-005**: El 100% de los usuarios que naveguen con la preferencia `prefers-reduced-motion: reduce` activa o desde navegadores móviles reciben la cápsula sólida al 85% de opacidad de fondo con desenfoque estático de 30px sin ejecución de simulaciones físicas continuas ni salpicaduras.
- **SC-006**: La presencia del fluido no introduce ningún retraso atribuible en la interacción con botones comerciales clave (como "Añadir a la bolsa" o selección de variantes), manteniendo el tiempo de respuesta a la primera entrada (First Input Delay / Interaction to Next Paint) dentro de los presupuestos óptimos del sitio.
- **SC-007**: Ante la ausencia o fallo en la inicialización de la aceleración gráfica avanzada, el sistema conmuta al esquema de respaldo estático (85% opacidad, blur 30px) en menos de 50 milisegundos sin generar parpadeos ni discontinuidades visuales.
- **SC-008**: Los textos del menú de navegación y el isotipo mantienen un contraste visual igual o superior a 4.5:1 (conforme a los estándares WCAG 2.1 AA) tanto sobre el Hero como dentro de la cápsula en ambos temas (claro y oscuro).

---

## Assumptions

- Se asume que el ancho de la cápsula condensada se encuentra centrado horizontalmente en el viewport superior con un tope máximo de 840 píxeles y un margen superior de 16 píxeles, respetando las guías de estilo y márgenes de seguridad de ZAVEN.
- Se asume que la interacción de clic dentro de la cápsula sobre enlaces de navegación, logotipo o botones prioritarios ejecuta su acción de forma inmediata, mientras que los clics sobre la superficie libre del cristal disparan el impulso radial de salpicadura.
- Se asume que el efecto de refracción óptica se circunscribe a la superficie del cristal de la cápsula con desplazamiento máximo de 4 píxeles sobre el contenido subyacente, sin distorsionar el texto del propio encabezado ni el contenido fuera de su perímetro.
- Se asume que el contenedor de la cápsula intercepta soberanamente los eventos del puntero en su área física, impidiendo clics accidentales sobre el contenido de la página que transite transitoriamente por debajo de ella.
- Se asume que los dispositivos sin aceleración gráfica o de recursos energéticos limitados se benefician directamente del modo sólido estático al 85% de opacidad con desenfoque de 30 píxeles como comportamiento nativo previsto por el diseño.
- Se asume que la experiencia sensorial de fluido interactivo está acotada a la portada (`/`), permitiendo que las páginas de producto y catálogo mantengan una navegación ligera estándar orientada a la conversión comercial.
