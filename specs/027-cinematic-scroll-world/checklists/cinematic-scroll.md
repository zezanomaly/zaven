# Cinematic Scroll Experience Checklist: Storefront ZAVEN INICIO

**Purpose**: Validar la exhaustividad, claridad, consistencia y robustez de los requisitos para la experiencia de scroll cinemático "Pantalla Estática, Mundo en Movimiento" (Rama `027-cinematic-scroll-world`).  
**Created**: 2026-11-10  
**Feature**: [spec.md](../spec.md)  

**Note**: Este checklist personalizado es un artefacto de aseguramiento de calidad de requisitos generado mediante el comando `/speckit.checklist`.  
**Review Ownership**: Este checklist pertenece a los revisores de especificación técnica y arquitectura. Marca un ítem con `[x]` exclusivamente cuando el revisor determine y verifique que el criterio de calidad del requisito ha sido plenamente satisfecho en la documentación.  
**Marker Semantics**: `[x]` certifica que el requisito está claramente redactado, acotado y listo para desarrollo. NO indica que la implementación de software esté terminada.  

---

## 1. Completitud de Requisitos (Requirement Completeness)

- [x] CHK001 - ¿Están definidos con exactitud los límites de activación, recorrido y liberación de anclaje (`position: sticky`) para cada una de las 4 escenas cinemáticas? [Completeness, Spec §FR-001, §FR-002, §FR-004, §FR-008] [Ref: Spec FR-024, FR-002, FR-004, FR-006, FR-008 / Spec Matriz de Delimitación - límites exactos de activación, recorridos normativos en dvh y liberación para las 4 escenas]
- [x] CHK002 - ¿Se especifican las duraciones de transición, funciones de sincronización (*easing curves*) y retardos escalonados para las animaciones de entrada y salida de cada escena? [Completeness, Spec §FR-002, §FR-005, §FR-011] [Ref: Spec FR-002, FR-005, FR-011 / Spec US1.1, US4.3 - Curva Hero cubic-bezier(0.16, 1, 0.3, 1) con timings Tagline 0ms/600ms, Título 150ms/700ms, Subtítulo 300ms/600ms, CTA 450ms/600ms (total 1050ms < 1.1s) y salidas suaves cubic-bezier(0.4, 0, 0.2, 1)]
- [x] CHK003 - ¿Están definidos los requisitos visuales del `Header` para ambos estados (transparente en reposo vs. semitransparente al 85% tras 50px de scroll) tanto en modo oscuro como en modo claro? [Completeness, Spec §FR-013, §Constitution Nivel 1] [Ref: Spec FR-013, FR-028 / Spec US5.2-3 - Header en Layer 3 (z-index: 45) con backdrop-filter: blur(12px), borde var(--color-border-subtle) (#292926 dark / #DDD6CA light) y sombras de elevación rgba(0,0,0,0.45) dark / rgba(17,17,16,0.08) light]
- [x] CHK004 - ¿Se especifican de forma unívoca el texto, jerarquía visual y metadatos de telemetría del botón de llamado a la acción primario del Hero (`cta_click` hacia `#drop-activo`)? [Completeness, Spec §FR-022, §SC-006] [Ref: Spec FR-022, SC-006 / Spec US1.1 - Copy literal 'EXPLORAR PIEZAS', variante Button variant='primary' y payload estructurado { event: 'cta_click', cta_text: 'EXPLORAR PIEZAS', cta_target: '#drop-activo', section: 'hero', timestamp: '<iso>' }]
- [x] CHK005 - ¿Están documentadas las dimensiones exactas (grosor, color de trazado, resplandor) y reglas de centrado para la línea continua en "Cómo funciona"? [Completeness, Spec §FR-008, §FR-011] [Ref: Spec FR-008, FR-011, FR-025 / Spec US4 Escenarios 1, 2, 3 - grosor nominal 2px centrado al 50%, tokens var(--color-border-divider), var(--color-action) y resplandor var(--color-focus)]

## 2. Claridad y Mensurabilidad (Clarity & Measurability)

- [x] CHK006 - ¿Está cuantificado con coordenadas de scroll superior e inferior el tramo de anclaje de "~40 vh" correspondiente a la salida en grúa del Hero? [Clarity, Spec §FR-002] [Ref: Spec FR-002, FR-024 / Spec US1 Escenario 2 / Spec Matriz de Delimitación - tramo normativo cuantificado exactamente entre 10dvh y 40dvh con liberación inmediata en scrollY >= 40dvh]
- [x] CHK007 - ¿Está acotada con precisión medible la pausa de lectura de "~15 vh" tras completarse la revelación de la frase del Manifiesto antes del desvanecimiento de salida? [Clarity, Spec §FR-005] [Ref: Spec FR-005, FR-024 / Spec US2 Escenario 2 / Spec Matriz de Delimitación - pausa de confort visual acotada exactamente entre 70dvh y 85dvh (scrollProgress 0.70 a 0.85) antes de la salida de 15dvh]
- [x] CHK008 - ¿Puede verificarse de manera objetiva y cuantitativa la "micro-rotación axial de 5° a 0°" y la "profundidad espacial virtual" de las tarjetas de Beneficios sin ambigüedad visual? [Measurability, Spec §FR-006] [Ref: Spec FR-006 / Spec US3 Escenario 1 / Spec Matriz de Delimitación - parámetros cuantitativos exactos perspective: 1000px, translateZ(-150px) a 0px y rotateY(5deg) a 0deg]
- [x] CHK009 - ¿Se define con una curva de transición CSS específica o función matemática el "desvanecimiento suave con ligera reducción de escala a 0.98" al culminar "Cómo funciona"? [Clarity, Spec §FR-011] [Ref: Spec FR-011 / Spec US4.3 - Curva de transición cubic-bezier(0.4, 0, 0.2, 1) y función matemática de interpolación con t_out normalizado entre 99dvh y 110dvh, escala de 1.0 a 0.98 y opacidad de 1.0 a 0.0]
- [x] CHK010 - ¿Es objetivamente auditable bajo condiciones estándar de DevTools el presupuesto de fotogramas a 60 FPS (< 16.6ms en escritorio y < 8ms en móviles) a lo largo de todo el recorrido? [Measurability, Spec §SC-001] [Ref: Spec FR-032, SC-001 / Spec US6.3 - Protocolo oficial en Chrome DevTools Performance Panel: emulación móvil CPU 4x slowdown a 600 px/s y escritorio a 800 px/s, fotogramas < 16.6ms / < 8.0ms, INP <= 100ms y CLS <= 0.02]
- [x] CHK011 - ¿Está especificada la metodología de comprobación del ratio de contraste (≥ 4.5:1 texto, ≥ 3:1 componentes) para el encabezado sobre fondos dinámicos y cambiantes? [Measurability, Spec §SC-005] [Ref: Spec FR-013, SC-005 / Spec US5.2 - Metodología worst-case baseline garantizada por backdrop-filter: blur(12px), borde sutil y sombras diferenciadas, certificando contraste >= 4.5:1 para texto y >= 3:1 para logomarca e iconos]

## 3. Consistencia de Requisitos (Requirement Consistency)

- [x] CHK012 - ¿Utilizan todas las especificaciones de anclaje de escena unidades de viewport dinámicas (`100dvh`, `100svh`) de forma uniforme y coherente? [Consistency, Spec §FR-017] [Ref: Spec FR-017, FR-008, FR-024 / Spec US1, US2, US4 - política normativa que distingue altura 100dvh de recorridos de scroll en dvh y erradica vh no cualificado]
- [x] CHK013 - ¿Son consistentes entre sí los criterios de suspensión de efectos cinemáticos para dispositivos móviles (< 768px, puntero grueso) descritos en US1, US3 y FR-016? [Consistency, Spec §US1.3, §US3.3, §FR-016] [Ref: Spec FR-016, FR-026 / Spec US1.3, US3.3-4 / Spec Matriz Responsive - delimitación estricta de tablet (768px-1023px) 2D plana, separación de puntero coarse y jerarquía de precedencia]
- [x] CHK014 - ¿Están alineados los niveles de apilamiento (`z-index`) entre el Hero en reposo, escenas ancladas, cajón de navegación móvil y catálogo en flujo normal? [Consistency, Spec §FR-013, §FR-014, §Edge Cases] [Ref: Spec FR-013, FR-014, FR-028 / Spec US1.1, US5.2-3, US6.2 - Matriz normativa de estratificación de apilamiento en FR-028: Layers 0 (doc flow), 1 (escenas: 10-13), 2 (header reposo: 40), 3 (header scrolled: 45), 4 (skip-link: 50), 5 (backdrop: 55), 6 (drawer menú: 60)]
- [x] CHK015 - ¿Se mantiene estricta coherencia en la prohibición de librerías externas de animación (0 kB) y de cualquier técnica de scroll-jacking a lo largo de todos los requerimientos y criterios de éxito? [Consistency, Spec §FR-019, §FR-020, §SC-003, §Constitution III] [Ref: Spec FR-019, FR-020, SC-003 - Prohibición uniforme de librerías externas (0 kB) y scroll-jacking / preventDefault en todos los requisitos]

## 4. Cobertura de Escenarios y Estados (Scenario & State Coverage)

- [x] CHK016 - ¿Se definen los requisitos de estado visual cuando el usuario detiene el scroll a medio camino durante la revelación del Manifiesto o el trazado de un paso? [Coverage, Spec §FR-004, §FR-009] [Ref: Spec FR-009 / Spec US4.2 - La posición horizontal y barrido visual de cada paso están estrictamente ligados al valor continuo de scrollProgress; al pausar el scroll en cualquier coordenada, la tarjeta se mantiene estática en su posición física calculada por la ecuación determinista]
- [x] CHK017 - ¿Están especificados los requisitos para el desplazamiento en reversa (scroll ascendente desde el paso 03 hacia el Hero) asegurando que no haya bloqueos cinéticos ni saltos de contenido? [Coverage, Spec §US4, §Edge Cases] [Ref: Spec FR-027 / Spec US1.4, US2.5, US3.4, US4.5 - principio Path Independence, modelo clamp de scrollProgress y reversibilidad continua de las 4 escenas]
- [x] CHK018 - ¿Se garantiza que los estados interactivos `:hover` y `:active` de las tarjetas de Beneficios coexistan armónicamente sin ser anulados por transformaciones cinéticas de scroll? [Coverage, Spec §US3.2] [Ref: Spec FR-006 / Spec US3.2 - Coexistencia armónica de micro-interacciones :hover (translateY(-4px)) y :active (scale(0.98) translateY(-2px), iluminación var(--color-action-pressed) y sombra 0 4px 10px rgba(0,0,0,0.20) en 100ms ease-out) conviviendo sobre matrices 3D de scroll]
- [x] CHK019 - ¿Están descritas las reglas de navegación secuencial por teclado (`Tab`, `Shift+Tab`) a través de enlaces y botones mientras las escenas se encuentran ancladas? [Coverage, Spec §US6.2] [Ref: Spec FR-029 / Spec US6.2 - Regla de auto-scroll suave element.scrollIntoView({ block: 'center', behavior: 'smooth' }) al enfocar elementos interactivos dentro de escenas ancladas, con indicador :focus-visible de 2px var(--color-focus) con contraste >= 3:1]
- [x] CHK020 - ¿Se documenta de forma explícita el comportamiento y destino del enlace de salto accesible (`.skip-link` a `#main-content` vs `#drop-activo`) para navegación asistida? [Coverage, Gap, Spec §US6.2] [Ref: Spec FR-029 / Spec US6.2 - Destino unificado e inequívoco a #drop-activo en Layer 4 (z-index: 50) como primer elemento interactivo del DOM (.skip-link), permitiendo saltar directamente al catálogo omitiendo las escenas ancladas]

## 5. Casos Límite y Rutas de Degradación (Edge Cases & Graceful Degradation)

- [x] CHK021 - ¿Se especifican requisitos claros para la sincronización inmediata del estado de escenas ante recarga de página (F5) o anclas directas (`/#drop-activo`) en mitad del documento? [Edge Cases, Spec §Edge Cases, §Assumptions] [Ref: Spec Edge Cases y Assumptions §Scroll Restaurado Determinista - cálculo inmediato de estado sin animaciones en retroceso y history.scrollRestoration = 'manual']
- [x] CHK022 - ¿Están definidos los requisitos de re-cálculo y adaptación ante redimensionamiento súbito de ventana o rotación de pantalla en tabletas/móviles? [Edge Cases, Spec §Edge Cases] [Ref: Spec Edge Cases §Redimensionamiento abrupto y Spec FR-017 - reevaluación de dimensiones dvh/svh/lvh y adaptación de pinning y efectos 3D sin superposiciones]
- [x] CHK023 - ¿Se contempla el manejo de desplazamientos inerciales ultrarrápidos (*fling* en trackpads o ruedas de giro libre) garantizando que `requestAnimationFrame` actualice al estado final sin fotogramas fantasma? [Edge Cases, Spec §Edge Cases] [Ref: Spec Edge Cases §Scroll inercial acelerado y Spec SC-007 - controladores rAF procesan estado final sin textos atenuados a medio camino ni llamadas pendientes]
- [x] CHK024 - ¿Está especificada con suficiente detalle técnico y funcional la ruta de degradación progresiva para navegadores sin soporte de `animation-timeline: scroll()`? [Degradation, Spec §FR-019, §Assumptions] [Ref: Spec FR-031, Assumptions / Spec US6.3, Edge Cases - Estrategia técnica de detección bifásica: @supports (animation-timeline: scroll()) en CSS y feature detection JavaScript en <head>, aplicando clases .has-css-scroll-timeline o .has-js-scroll-timeline para conmutación hacia rAF]
- [x] CHK025 - ¿Se detallan los requisitos de opacidad de fondo (`var(--color-canvas-base)`), elevación e interceptación táctil cuando se despliega el menú hamburguesa móvil sobre una escena anclada? [Edge Cases, Spec §FR-014, §Edge Cases] [Ref: Spec FR-014, FR-028 / Spec US5.3, Edge Cases - Menú en Layer 6 (z-index: 60) con backdrop en Layer 5 (z-index: 55) con touch-action: none. Inyección de pointer-events: none e inert='true' a escenas subyacentes mientras el menú esté abierto (aria-expanded='true'), preservando la física de scroll]

## 6. Accesibilidad y Salud Vestibular (Accessibility & Safety)

- [x] CHK026 - ¿Se exige la anulación inmediata (0ms) de todo pinning, traslación tridimensional y escala ante la directiva `prefers-reduced-motion: reduce`? [Accessibility, Spec §FR-015, §SC-004] [Ref: Spec FR-015, SC-004, US6 Acceptance Scenarios 1 - anulación categórica inmediata en 0ms de pinning, parallax, traslaciones y escalas]
- [x] CHK027 - ¿Están especificados los estados de presentación estática limpia para cada una de las 4 escenas bajo movimiento reducido garantizando la lectura íntegra sin pérdidas de contexto? [Completeness, Spec §US6.1, §FR-015] [Ref: Spec FR-015 / Spec US1.3, US2.3, US3.3, US4.4 / Spec Matriz de Delimitación - presentación estática sin anclajes, texto 100% visible, cuadrícula plana y línea continua estática con 3 pasos visibles sin desfases]
- [x] CHK028 - ¿Se documentan los requisitos de accesibilidad con lectores de pantalla (atributos ARIA y anunciado continuo) para la revelación progresiva de palabras en el Manifiesto? [Accessibility, Gap, Spec §FR-004] [Ref: Spec FR-023 / Spec US2 Escenario 4 - separación estricta de capa visual con aria-hidden="true" y texto completo accesible continuo en .visually-hidden sin anuncios aria-live]
- [x] CHK029 - ¿Se especifica el cumplimiento del área táctil mínima de 44×44px (`--min-touch-target`) para todos los elementos accionables dentro de las escenas cinemáticas? [Accessibility, Gap, Constitution §IV] [Ref: Spec FR-030 / Spec US6.2 - Requisito normativo en FR-030 imponiendo superficie táctil mínima de 44x44px (min-width: 44px; min-height: 44px; o padding expandido) conforme a WCAG 2.1 AA (2.5.5 / 2.5.8) y token --min-touch-target en todos los controles]

## 7. Rendimiento Gráfico y Presupuesto de Capas (Performance & Composition Budgets)

- [x] CHK030 - ¿Está especificado el ciclo de vida de promoción y despromoción de aceleración por hardware (`will-change: transform, opacity` activado durante el tramo de movimiento y restaurado a `auto`) para no saturar memoria en GPU? [Performance, Spec §FR-018, §Key Entities] [Ref: Spec FR-018 y Key Entities §LayerCompositionBudget - promoción estricta de will-change durante movimiento activo y restauración inmediata a auto al finalizar]
- [x] CHK031 - ¿Están fijadas las directivas de contención de renderizado (`contain: paint` o `content-visibility: auto`) para aislar los repintados de cada acto cinemático? [Performance, Spec §FR-018, §Key Entities] [Ref: Spec FR-018 y Key Entities §LayerCompositionBudget - aislamiento mandatorio de repintado de escenas ancladas mediante contain: paint]
- [x] CHK032 - ¿Es objetivamente verificable mediante scripts de análisis de tamaño de paquete el presupuesto estricto de 0 kB de dependencias externas añadidas? [Traceability, Spec §SC-003, §Constitution III] [Ref: Spec FR-019, SC-003 / Spec US6.3, Assumptions - Procedimiento de verificación automatizada en pipeline de CI mediante el comando 'npm ls --prod --json' y análisis de dependencias de package.json, certificando 0 kB de dependencias externas añadidas]
- [x] CHK033 - ¿Están documentadas las restricciones de no-bloqueo y despacho asíncrono para los eventos de telemetría de profundidad de scroll (`scroll_depth` al 25%, 50%, 75%, 100%)? [Traceability, Spec §FR-022] [Ref: Spec FR-022, FR-032 / Spec US1.1, US6.3 - Restricción mandatoria de despacho asíncrono para eventos de scroll_depth (25%, 50%, 75%, 100%) y clics mediante navigator.sendBeacon o window.requestIdleCallback, asegurando 0 ms de bloqueo del hilo principal]

---

## Notes

- Marca los ítems con `[x]` únicamente tras confirmar mediante revisión técnica que el criterio de calidad del requisito está plenamente satisfecho en la documentación.
- Deja los ítems sin marcar (`[ ]`) mientras requieran aclaración, corrección de redacción o aprobación formal por el revisor.
- `/speckit.implement` evalúa el estado de las casillas como compuerta de aprobación y NO debe alterar los marcadores.
- `checklists/requirements.md` mantiene un ciclo de vida propio administrado por `/speckit.specify` y `/speckit.clarify`.
- Añade comentarios, observaciones o referencias específicas en línea al auditar cada criterio.

---

## Hallazgos de Auditoría - 2026-11-10T19:24:49

- **CHK001 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-002`, `FR-004`, `FR-006` y `FR-008`.
  - **Deficiencia:** Ausencia de límites numéricos exactos de activación, recorrido en scroll y liberación de anclaje para las 4 escenas cinemáticas; se emplean rangos indefinidos ("100 a 120 vh"), aproximaciones ("~40 vh") y en la escena de Beneficios se omite por completo la altura de anclaje del contenedor.
  - **Acción correctiva:** Definir de manera unívoca para cada una de las 4 escenas la altura total de desplazamiento del contenedor en unidades dinámicas (`dvh`) y las coordenadas de inicio y fin de fijación en el viewport.

- **CHK002 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-002`, `FR-005`, `FR-011` y `US1 Acceptance Scenarios 1`.
  - **Deficiencia:** No se especifican las funciones de sincronización (`easing curves`), duraciones de transición ni retardos escalonados para las animaciones de entrada del Hero ni las salidas suaves de Tagline y Cómo funciona.
  - **Acción correctiva:** Declarar explícitamente las curvas de transición CSS (`cubic-bezier` o tokens de easing), duraciones en milisegundos y retardos por elemento para cada animación de entrada y salida.

- **CHK003 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013` y `SC-005`.
  - **Deficiencia:** No se definen los parámetros específicos de sombra (`box-shadow`), grosor ni color de borde inferior para el estado scrolled del Header diferenciados entre modo oscuro y modo claro.
  - **Acción correctiva:** Incorporar las definiciones formales de tokens semánticos para el borde inferior y la sombra de elevación del encabezado en ambos modos cromáticos.

- **CHK004 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-022` y `SC-006`.
  - **Deficiencia:** Falta la especificación del texto literal del botón de llamado a la acción primario del Hero, su variante de jerarquía visual y el esquema de metadatos/payload para el evento de telemetría `cta_click`.
  - **Acción correctiva:** Documentar el copy exacto del botón, la clase/variante de diseño del componente y los atributos clave-valor del payload del evento analítico.

- **CHK005 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-008` y `FR-011`.
  - **Deficiencia:** Ausencia de especificación métrica de dimensiones (grosor en píxeles, color de trazado inactivo y activo) y parámetros del resplandor de 200 ms (blur, spread, color) para la línea central de "Cómo funciona".
  - **Acción correctiva:** Establecer el ancho en px de la línea guía, tokens cromáticos de avance y las propiedades de sombra o filtro (`drop-shadow` / `box-shadow`) para el destello final.

- **CHK006 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-002` y `US1 Acceptance Scenarios 2`.
  - **Deficiencia:** Empleo de una expresión aproximada ("~40 vh") sin delimitación superior e inferior exacta para el tramo de salida en grúa cinematográfica del Hero.
  - **Acción correctiva:** Sustituir la aproximación por un intervalo cerrado medible (ej. `0dvh` a `40dvh`), especificando la coordenada exacta donde culmina el desvanecimiento y se desacopla el sticky.

- **CHK007 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-005` y `US2 Acceptance Scenarios 2`.
  - **Deficiencia:** Uso de expresión aproximada ("aproximadamente 15 vh" / "~15 vh") para la pausa de confort visual del Manifiesto antes del fade-out.
  - **Acción correctiva:** Acotar la pausa de lectura mediante coordenadas exactas basadas en porcentaje o unidades dinámicas (`dvh`), indicando el inicio y fin de la meseta de visibilidad plena.

- **CHK008 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-006` y `US3 Acceptance Scenarios 1`.
  - **Deficiencia:** La "profundidad espacial virtual" carece de parámetros métricos (distancia en eje Z, perspectiva del contenedor) y no se explicita el eje de rotación de la micro-rotación axial (5° a 0°).
  - **Acción correctiva:** Especificar la perspectiva CSS del contenedor (ej. `perspective: 1000px`), el eje rotacional (`rotateY` o `rotateX`) y el rango métrico de traslación espacial (ej. `translateZ(-150px)` a `0px`).

- **CHK009 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-011` y `US4 Acceptance Scenarios 3`.
  - **Deficiencia:** Se describe un "desvanecimiento suave con ligera reducción de escala a 0.98" sin función matemática, duración en ms ni curva de transición CSS.
  - **Acción correctiva:** Definir la curva de transición (ej. `ease-out`), duración temporal o el tramo de scroll dedicado al desvanecimiento y reducción de escala final.

- **CHK010 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-001` y `US6 Acceptance Scenarios 3`.
  - **Deficiencia:** Se establecen umbrales cuantitativos de fotogramas (< 16.6ms / < 8ms) sin definir el protocolo o condiciones de auditoría estandarizadas en DevTools (perfil de CPU throttling, resolución y velocidad de desplazamiento).
  - **Acción correctiva:** Documentar el perfil de emulación (ej. CPU 4x slowdown en móvil) y el método o script de scroll uniforme para verificar objetivamente la tasa de fotogramas.

- **CHK011 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-005` y `US5 Acceptance Scenarios 2`.
  - **Deficiencia:** Ausencia de una metodología documental de verificación del ratio de contraste sobre fondos semitransparentes dinámicos que se desplazan bajo el Header.
  - **Acción correctiva:** Definir el procedimiento de validación en el peor caso cromático (*worst-case baseline*) o prescribir una capa de desenfoque (`backdrop-filter: blur(...)`) que asegure el contraste mínimo de 4.5:1.

- **CHK012 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-008`, `FR-017` y `US4`.
  - **Deficiencia:** Inconsistencia documental en unidades de viewport: `FR-017` exige unidades dinámicas (`100dvh`, `100svh`, `100lvh`), mientras que `FR-008` y `US4` utilizan unidades convencionales `vh` ("100 a 120 vh").
  - **Acción correctiva:** Reemplazar el rango en `vh` de `FR-008` y `US4` por unidades dinámicas de viewport (`dvh`/`svh`) consistentes con `FR-017`.

- **CHK013 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-003`, `FR-016`, `US1 Acceptance Scenarios 3` y `US3 Acceptance Scenarios 3`.
  - **Deficiencia:** Inconsistencia y ambigüedad en los criterios de suspensión responsive: existe un vacío entre 768px y 1024px (tablets), y discrepancia entre suspender el anclaje estático completo vs. únicamente "anclajes tridimensionales complejos".
  - **Acción correctiva:** Unificar los breakpoints y media queries (`max-width: 767px` y `min-width: 1024px`), aclarando explícitamente el comportamiento exacto de anclaje para pantallas medianas (768px a 1023px).

- **CHK014 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013`, `FR-014` y `Edge Cases`.
  - **Deficiencia:** Únicamente se define `z-index: 50` para el menú móvil desplegado; no existe una escala estratificada de capas para las escenas ancladas entre sí y el Header en sus distintos estados.
  - **Acción correctiva:** Documentar la matriz o escala de tokens de `z-index` para todos los componentes de la experiencia (escenas base, elementos sticky, Header y menú).

- **CHK016 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-004`, `FR-009` y `US4 Acceptance Scenarios 2`.
  - **Deficiencia:** No se describe el estado estático de las tarjetas de paso de "Cómo funciona" si el usuario detiene el scroll sobre el umbral de activación (si permanecen a mitad del barrido o completan su animación).
  - **Acción correctiva:** Clarificar si las revelaciones de paso son animaciones discretas disparadas al cruce de umbral o si su posición horizontal está estrictamente ligada al valor instantáneo de scroll.

- **CHK017 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-008`, `US4` y `Edge Cases`.
  - **Deficiencia:** Ausencia total de requisitos para el desplazamiento interactivo en reversa (scroll ascendente continuo desde el paso 03 hacia el Hero), omitiendo si las escenas se re-anclan o si las animaciones retroceden de forma continua.
  - **Acción correctiva:** Definir los requisitos de cinemática inversa bidireccional determinista para todas las escenas durante el scroll ascendente.

- **CHK018 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US3 Acceptance Scenarios 2`.
  - **Deficiencia:** Se contempla la micro-interacción `:hover` para las tarjetas de Beneficios, pero el pseudo-estado interactivo `:active` no se menciona ni se preserva documentalmente.
  - **Acción correctiva:** Incorporar los requisitos de coexistencia de estilos para el estado `:active` en interacción táctil o clic sobre las tarjetas.

- **CHK019 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Faltan las reglas de navegación secuencial por teclado (`Tab`, `Shift+Tab`) cuando el foco ingresa a elementos dentro de contenedores anclados (si se fuerza scroll automático para mantener visible el foco).
  - **Acción correctiva:** Establecer la regla de auto-scroll o ajuste de viewport para garantizar que cualquier elemento que reciba foco dentro de una escena anclada sea plenamente visible.

- **CHK020 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-012` y `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Ambigüedad en el destino del enlace de salto accesible: `US6.2` referencia `#main-content`, mientras que el contenido comercial no anclado comienza en `#drop-activo`.
  - **Acción correctiva:** Unificar el identificador de ancla del skip-link o aclarar si `#main-content` contiene un mecanismo de bypass directo al catálogo.

- **CHK024 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019`, `Edge Cases` y `Assumptions §Compatibilidad Progresiva`.
  - **Deficiencia:** No se especifica la estrategia técnica de detección de soporte (`@supports (animation-timeline: scroll())` vs. feature detection en JavaScript) para conmutar limpiamente entre CSS scroll y el respaldo con `rAF`.
  - **Acción correctiva:** Detallar el mecanismo de detección y la aplicación de selectores o clases condicionales en el elemento raíz para la conmutación de motores.

- **CHK025 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-014`, `FR-020` y `Edge Cases`.
  - **Deficiencia:** No se especifican las directivas de control táctil o puntero (`touch-action`, `pointer-events`) para aislar el scroll de fondo cuando el menú móvil está abierto, considerando que `overflow: hidden` está prohibido por `FR-020`.
  - **Acción correctiva:** Definir el mecanismo no intrusivo para suspender temporalmente la interacción con las escenas subyacentes mientras el cajón de navegación permanezca visible.

- **CHK027 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-015`, `US4` y `US6 Acceptance Scenarios 1`.
  - **Deficiencia:** No se define el estado de presentación estática limpia para la línea central continua ni para los tres pasos de "Cómo funciona" bajo la directiva `prefers-reduced-motion: reduce`.
  - **Acción correctiva:** Especificar documentalmente si la línea se oculta o se presenta al 100% de trazado y fijar que las tres tarjetas de paso se muestren inmediatamente visibles en flujo vertical.

- **CHK028 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-004` y `US2`.
  - **Deficiencia:** Omisión absoluta de requisitos de accesibilidad con lectores de pantalla (atributos ARIA, anunciado continuo sin rupturas sintácticas) para la revelación progresiva de palabras en el Manifiesto.
  - **Acción correctiva:** Exigir que la frase completa esté disponible en un contenedor accesible continuo para tecnologías de asistencia y aplicar `aria-hidden="true"` a los `span.reveal-word` visuales.

- **CHK029 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-013`, `FR-022` y `Key Entities`.
  - **Deficiencia:** Ausencia de especificación de área táctil mínima (44×44px / `--min-touch-target`) para botones y enlaces dentro de las escenas cinematográficas en `spec.md`.
  - **Acción correctiva:** Incorporar un requerimiento funcional de accesibilidad táctil que imponga dimensiones mínimas de 44×44px conforme a WCAG 2.1 AA para todos los elementos interactivos.

- **CHK032 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019` y `SC-003`.
  - **Deficiencia:** No se define la metodología documental o script de build para verificar de manera objetiva y automatizada el presupuesto estricto de 0 kB de librerías externas añadidas.
  - **Acción correctiva:** Documentar el comando o verificación automatizada en CI (ej. auditoría de dependencias en `package.json` o análisis de artefactos) para auditar la regla.

- **CHK033 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-022`.
  - **Deficiencia:** Se listan los eventos analíticos pero se omiten las restricciones de no-bloqueo y despacho asíncrono (ej. `navigator.sendBeacon` o `requestIdleCallback`) para evitar degradación de FPS en el hilo principal durante el scroll.
  - **Acción correctiva:** Documentar la obligatoriedad de despacho asíncrono y no bloqueante para los eventos de telemetría de profundidad de desplazamiento.

---

## Seguimiento de Remediación - 2026-11-10T19:42:07

- **CHK001**
  - **Estado:** SUBSANADO
  - **Sección de spec.md modificada:** `FR-002`, `FR-004`, `FR-005`, `FR-006`, `FR-008`, `FR-024`, `US1.2`, `US2.1-2`, `US3.1`, `US4.1-3` y `Matriz de Delimitación y Contrato de Anclaje de Escenas`.
  - **Descripción de la corrección:** Se formalizó la Matriz de Delimitación y Contrato de Anclaje de Escenas, definiendo de manera unívoca los puntos de activación, posición fija (`top: 0`), alturas de pista y recorridos normativos en `dvh` (Hero: 40dvh, Tagline: 100dvh, Beneficios: 120dvh, Cómo funciona: 110dvh), fases internas y condiciones exactas de liberación y sucesión consecutiva para las 4 escenas cinemáticas.
  - **Referencias documentales:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-024`, `FR-002`, `FR-004`, `FR-006`, `FR-008` y tabla `Matriz de Delimitación y Contrato de Anclaje de Escenas`.

- **CHK012**
  - **Estado:** SUBSANADO
  - **Sección de spec.md modificada:** `FR-002`, `FR-005`, `FR-008`, `FR-017`, `FR-024`, `US1.1-2`, `US2.1-2`, `US4.1,3`, `US6.1`.
  - **Descripción de la corrección:** Se estableció en `FR-017` la política normativa de unidades de viewport dinámicas que diferencia conceptualmente la altura física del contenedor anclado (`100dvh`) de las distancias de desplazamiento de scroll (`dvh`), eliminando rangos indeterminados ("100 a 120 vh") y expresiones aproximadas ("~40 vh", "~15 vh") en toda la especificación.
  - **Referencias documentales:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-017`, `FR-008`, `FR-024` y `Matriz de Delimitación y Contrato de Anclaje de Escenas`.

- **CHK028**
  - **Estado:** SUBSANADO
  - **Sección de spec.md modificada:** `FR-004`, `FR-023`, `US2 Acceptance Scenarios 4` y `US6 Acceptance Scenarios 4`.
  - **Descripción de la corrección:** Se incorporó el requisito funcional `FR-023` que establece la separación estricta entre la capa de presentación visual animada (`span.reveal-word` con `aria-hidden="true"`) y la capa de contenido accesible (frase completa continua en `<p class="visually-hidden">`), garantizando lectura continua en lectores de pantalla sin fragmentaciones y prohibiendo explícitamente regiones o anuncios repetitivos con `aria-live`.
  - **Referencias documentales:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-023`, `US2.4` y `US6.4`.

---

## Hallazgos de Auditoría - 2026-11-10T19:49:44

- **CHK002 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-002`, `FR-005`, `FR-011` y `US1 Acceptance Scenarios 1`.
  - **Deficiencia:** Ausencia de definición explícita de curvas de sincronización (`cubic-bezier` o tokens de easing) y retardos escalonados individuales para las animaciones de entrada y salida de las escenas.
  - **Acción correctiva:** Documentar las curvas de aceleración/desaceleración y la cadencia milimétrica de retardo por elemento para cada transición.

- **CHK003 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013` y `SC-005`.
  - **Deficiencia:** No se definen los parámetros específicos de sombra (`box-shadow`), grosor ni color de borde inferior para el estado scrolled del Header diferenciados entre modo oscuro y modo claro.
  - **Acción correctiva:** Incorporar las definiciones formales de tokens semánticos para el borde inferior y la sombra de elevación del encabezado en ambos temas.

- **CHK004 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-022` y `SC-006`.
  - **Deficiencia:** Falta la especificación del texto literal del botón de llamado a la acción primario del Hero, su variante de jerarquía visual y el esquema de metadatos/payload para el evento de telemetría `cta_click`.
  - **Acción correctiva:** Documentar el copy exacto del botón, la variante de diseño del componente y los atributos clave-valor del payload analítico.

- **CHK005 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-008` y `FR-011`.
  - **Deficiencia:** Ausencia de especificación métrica de dimensiones físicas (grosor de línea en píxeles, tokens de color inactivo y activo) para la línea central de "Cómo funciona".
  - **Acción correctiva:** Establecer el ancho en píxeles de la línea guía central y los tokens cromáticos correspondientes al trazado inactivo y al avance activo.

- **CHK009 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-011` y `US4 Acceptance Scenarios 3`.
  - **Deficiencia:** Se describe un desvanecimiento suave con ligera reducción de escala a 0.98 sin función matemática ni curva de transición CSS específica.
  - **Acción correctiva:** Definir la curva de transición (ej. `ease-out`) o función de interpolación formal aplicada a la escala y opacidad en el tramo de salida.

- **CHK010 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-001` y `US6 Acceptance Scenarios 3`.
  - **Deficiencia:** Se fijan umbrales cuantitativos de fotogramas (< 16.6ms / < 8ms) sin definir el protocolo o condiciones de auditoría estandarizadas en DevTools (perfil de CPU throttling, resolución y velocidad de desplazamiento).
  - **Acción correctiva:** Documentar el perfil de emulación (ej. CPU 4x slowdown en móvil) y el método o script de scroll uniforme para verificar objetivamente la tasa de fotogramas.

- **CHK011 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-005` y `US5 Acceptance Scenarios 2`.
  - **Deficiencia:** Ausencia de una metodología documental de verificación del ratio de contraste sobre fondos semitransparentes dinámicos que se desplazan bajo el Header.
  - **Acción correctiva:** Definir el procedimiento de validación en el peor caso cromático (*worst-case baseline*) o prescribir una capa de desenfoque (`backdrop-filter: blur(...)`) que asegure el contraste mínimo de 4.5:1.

- **CHK013 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-003`, `FR-016`, `US1 Acceptance Scenarios 3` y `US3 Acceptance Scenarios 3`.
  - **Deficiencia:** Inconsistencia y ambigüedad en los criterios de suspensión responsive: existe un vacío entre 768px y 1024px (tablets), y discrepancia entre suspender el anclaje estático completo vs. únicamente "anclajes tridimensionales complejos".
  - **Acción correctiva:** Unificar los breakpoints y media queries (`max-width: 767px` y `min-width: 1024px`), aclarando explícitamente el comportamiento exacto de anclaje para pantallas medianas (768px a 1023px).

- **CHK014 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013`, `FR-014` y `Edge Cases`.
  - **Deficiencia:** Únicamente se define `z-index: 50` para el menú móvil desplegado; no existe una escala estratificada de capas para las escenas ancladas entre sí y el Header en sus distintos estados.
  - **Acción correctiva:** Documentar la matriz o escala de tokens de `z-index` para todos los componentes de la experiencia (escenas base, elementos sticky, Header y menú).

- **CHK016 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-004`, `FR-009` y `US4 Acceptance Scenarios 2`.
  - **Deficiencia:** No se describe el estado estático de las tarjetas de paso de "Cómo funciona" si el usuario detiene el scroll sobre el umbral de activación (si permanecen a mitad del barrido o completan su animación).
  - **Acción correctiva:** Clarificar si las revelaciones de paso son animaciones discretas disparadas al cruce de umbral o si su posición horizontal está estrictamente ligada al valor instantáneo de scroll.

- **CHK017 – Bloqueante**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-008`, `US4` y `Edge Cases`.
  - **Deficiencia:** Ausencia total de requisitos para el desplazamiento interactivo en reversa (scroll ascendente continuo desde el paso 03 hacia el Hero), omitiendo si las escenas se re-anclan o si las animaciones retroceden de forma continua.
  - **Acción correctiva:** Definir los requisitos de cinemática inversa bidireccional determinista para todas las escenas durante el scroll ascendente.

- **CHK018 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US3 Acceptance Scenarios 2`.
  - **Deficiencia:** Se menciona la micro-interacción active en las tarjetas de Beneficios, pero sus propiedades visuales concretas (transformaciones o estilos) no están delimitadas.
  - **Acción correctiva:** Incorporar los valores o tokens de estilo específicos para la interacción `:active` en las tarjetas.

- **CHK019 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Faltan las reglas de navegación secuencial por teclado (`Tab`, `Shift+Tab`) cuando el foco ingresa a elementos dentro de contenedores anclados (si se fuerza scroll automático para mantener visible el foco).
  - **Acción correctiva:** Establecer la regla de auto-scroll o ajuste de viewport para garantizar que cualquier elemento que reciba foco dentro de una escena anclada sea plenamente visible.

- **CHK020 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-012` y `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Ambigüedad en el destino del enlace de salto accesible: `US6.2` referencia `#main-content`, mientras que el contenido comercial no anclado comienza en `#drop-activo`.
  - **Acción correctiva:** Unificar el identificador de ancla del skip-link o aclarar si `#main-content` contiene un mecanismo de bypass directo al catálogo.

- **CHK024 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019`, `Edge Cases` y `Assumptions §Compatibilidad Progresiva`.
  - **Deficiencia:** No se especifica la estrategia técnica de detección de soporte (`@supports (animation-timeline: scroll())` vs. feature detection en JavaScript) para conmutar limpiamente entre CSS scroll y el respaldo con `rAF`.
  - **Acción correctiva:** Detallar el mecanismo de detección y la aplicación de selectores o clases condicionales en el elemento raíz para la conmutación de motores.

- **CHK025 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-014`, `FR-020` y `Edge Cases`.
  - **Deficiencia:** No se especifican las directivas de control táctil o puntero (`touch-action`, `pointer-events`) para aislar el scroll de fondo cuando el menú móvil está abierto, considerando que `overflow: hidden` está prohibido por `FR-020`.
  - **Acción correctiva:** Definir el mecanismo no intrusivo para suspender temporalmente la interacción con las escenas subyacentes mientras el cajón de navegación permanezca visible.

- **CHK029 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-013`, `FR-022` y `Key Entities`.
  - **Deficiencia:** Ausencia de especificación de área táctil mínima (44×44px / `--min-touch-target`) para botones y enlaces dentro de las escenas cinematográficas en `spec.md`.
  - **Acción correctiva:** Incorporar un requerimiento funcional de accesibilidad táctil que imponga dimensiones mínimas de 44×44px conforme a WCAG 2.1 AA para todos los elementos interactivos.

- **CHK032 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019` y `SC-003`.
  - **Deficiencia:** No se define la metodología documental o script de build para verificar de manera objetiva y automatizada el presupuesto estricto de 0 kB de librerías externas añadidas.
  - **Acción correctiva:** Documentar el comando o verificación automatizada en CI (ej. auditoría de dependencias en `package.json` o análisis de artefactos) para auditar la regla.

- **CHK033 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-022`.
  - **Deficiencia:** Se listan los eventos analíticos pero se omiten las restricciones de no-bloqueo y despacho asíncrono (ej. `navigator.sendBeacon` o `requestIdleCallback`) para evitar degradación de FPS en el hilo principal durante el scroll.
  - **Acción correctiva:** Documentar la obligatoriedad de despacho asíncrono y no bloqueante para los eventos de telemetría de profundidad de desplazamiento.

## Seguimiento de Remediación - 2026-11-10T20:06:40

### Resumen de Estado de Auditoría

- **Total de Criterios**: 33
- **Criterios Aprobados y Marcados**: 17 / 33 (52%)
- **Criterios Pendientes**: 16 / 33 (48%)
- **Hallazgos Bloqueantes Resueltos en esta Sesión**: 3 de 3 (100%)
- **Hallazgos Bloqueantes Activos Restantes**: 0

### Detalle de Criterios Subsanados

#### CHK005 – Grosor, tokens de trazado y resplandor de línea en Cómo funciona
- **Estado:** SUBSANADO.
- **Acción Realizada:** Se definieron en `FR-008`, `FR-011`, `FR-025` y en los Escenarios de Aceptación de `US4` las dimensiones geométricas exactas de la línea guía central: grosor nominal estricto de `2px`, anclaje centrado con `left: 50%` y `transform: translateX(-50%)`, tokens de color canónicos de ZAVEN (`var(--color-border-divider)` inactivo, `var(--color-action)` activo, insignias en `var(--color-surface-card)`), umbrales exactos de paso (0.20, 0.50, 0.80) y resplandor final gobernado por `var(--color-focus)` con `box-shadow: 0 0 12px 2px var(--color-focus)` durante 200ms `ease-out`.

#### CHK013 – Matriz normativa de adaptación responsive y perfiles de tablet
- **Estado:** SUBSANADO.
- **Acción Realizada:** Se incorporó en `FR-016`, `FR-026`, en los Escenarios de Aceptación de `US1` y `US3`, y en la Matriz de Delimitación y Contrato de Anclaje de Escenas, una diferenciación exhaustiva entre dimensiones de pantalla (móvil `< 768px`, tablet `768px` a `1023px`, escritorio `>= 1024px`) y capacidades de puntero (`(pointer: coarse)` vs `(pointer: fine)`). Se definió el perfil específico de tablet como experiencia bidimensional (2D) plana con pinning selectivo en Hero, Tagline y Cómo funciona, pero cuadrícula 2x2 sin anclaje en Beneficios, estableciendo además la jerarquía estricta de precedencia normativa encabezada por `prefers-reduced-motion`.

#### CHK017 – Cinemática determinista en desplazamiento reverso y Path Independence
- **Estado:** SUBSANADO.
- **Acción Realizada:** Se formuló en `FR-027`, en las Reglas de Continuidad entre Escenas y en los Escenarios de Aceptación de `US1`, `US2`, `US3` y `US4` el Principio de Path Independence, estableciendo que el estado visual de cada escena depende unívocamente de `scrollProgress = clamp((scrollY - sceneStartY) / (sceneEndY - sceneStartY), 0.0, 1.0)`. Se prescribió la reversibilidad continua y simétrica del desplazamiento ascendente (desandado de línea, repliegue horizontal de pasos 03->02->01, reposicionamiento espacial de tarjetas y restitución del Hero), prohibiendo expresamente banderas unidireccionales (`isCompleted = true`) o inercias que rompan la simetría bidireccional.

---

## Hallazgos de Auditoría - 2026-11-10T20:15:06

- **CHK002 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-002`, `FR-005`, `FR-011` y `US1 Acceptance Scenarios 1`.
  - **Deficiencia:** Ausencia de definición explícita de curvas de sincronización (`cubic-bezier` o tokens de easing) y retardos escalonados individuales para las animaciones de entrada y salida de las escenas.
  - **Acción correctiva:** Documentar las curvas de aceleración/desaceleración y la cadencia milimétrica de retardo por elemento para cada transición.

- **CHK003 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013` y `SC-005`.
  - **Deficiencia:** No se definen los parámetros específicos de sombra (`box-shadow`), grosor ni color de borde inferior para el estado scrolled del Header diferenciados entre modo oscuro y modo claro.
  - **Acción correctiva:** Incorporar las definiciones formales de tokens semánticos para el borde inferior y la sombra de elevación del encabezado en ambos temas.

- **CHK004 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-022` y `SC-006`.
  - **Deficiencia:** Falta la especificación del texto literal del botón de llamado a la acción primario del Hero, su variante de jerarquía visual y el esquema de metadatos/payload para el evento de telemetría `cta_click`.
  - **Acción correctiva:** Documentar el copy exacto del botón, la variante de diseño del componente y los atributos clave-valor del payload analítico.

- **CHK009 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-011` y `US4 Acceptance Scenarios 3`.
  - **Deficiencia:** Se describe un desvanecimiento suave con reducción de escala a 0.98 entre `99dvh` y `110dvh` sin función matemática ni curva de transición CSS específica.
  - **Acción correctiva:** Definir la curva de transición (ej. `ease-out`) o función de interpolación formal aplicada a la escala y opacidad en el tramo de salida de la escena.

- **CHK010 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-001` y `US6 Acceptance Scenarios 3`.
  - **Deficiencia:** Se fijan umbrales cuantitativos de fotogramas (< 16.6ms / < 8ms) sin definir el protocolo o condiciones de auditoría estandarizadas en DevTools (perfil de CPU throttling, resolución y velocidad de desplazamiento).
  - **Acción correctiva:** Documentar el perfil de emulación (ej. CPU 4x slowdown en móvil) y el método o script de scroll uniforme para verificar objetivamente la tasa de fotogramas.

- **CHK011 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `SC-005` y `US5 Acceptance Scenarios 2`.
  - **Deficiencia:** Ausencia de una metodología documental de verificación del ratio de contraste sobre fondos semitransparentes dinámicos que se desplazan bajo el Header.
  - **Acción correctiva:** Definir el procedimiento de validación en el peor caso cromático (*worst-case baseline*) o prescribir una capa de desenfoque (`backdrop-filter: blur(...)`) que asegure el contraste mínimo de 4.5:1.

- **CHK014 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-013`, `FR-014` y `Edge Cases`.
  - **Deficiencia:** Únicamente se define `z-index: 50` para el menú móvil desplegado; no existe una escala estratificada de capas para las escenas ancladas entre sí y el Header en sus distintos estados.
  - **Acción correctiva:** Documentar la matriz o escala de tokens de `z-index` para todos los componentes de la experiencia (escenas base, elementos sticky, Header y menú).

- **CHK016 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-004`, `FR-009` y `US4 Acceptance Scenarios 2`.
  - **Deficiencia:** No se describe explícitamente el estado estático de las tarjetas de paso de "Cómo funciona" si el usuario detiene el scroll sobre el umbral de activación (si permanecen a mitad del barrido o completan su animación).
  - **Acción correctiva:** Clarificar si las revelaciones de paso son animaciones discretas disparadas al cruce de umbral o si su posición horizontal está estrictamente ligada al valor instantáneo de scroll.

- **CHK018 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US3 Acceptance Scenarios 2`.
  - **Deficiencia:** Se menciona la micro-interacción active en las tarjetas de Beneficios, pero sus propiedades visuales concretas (transformaciones o estilos) no están delimitadas.
  - **Acción correctiva:** Incorporar los valores o tokens de estilo específicos para la interacción `:active` en las tarjetas.

- **CHK019 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Faltan las reglas de navegación secuencial por teclado (`Tab`, `Shift+Tab`) cuando el foco ingresa a elementos dentro de contenedores anclados (si se fuerza scroll automático para mantener visible el foco).
  - **Acción correctiva:** Establecer la regla de auto-scroll o ajuste de viewport para garantizar que cualquier elemento que reciba foco dentro de una escena anclada sea plenamente visible.

- **CHK020 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-001`, `FR-012` y `US6 Acceptance Scenarios 2`.
  - **Deficiencia:** Ambigüedad en el destino del enlace de salto accesible: `US6.2` referencia `#main-content`, mientras que el contenido comercial no anclado comienza en `#drop-activo`.
  - **Acción correctiva:** Unificar el identificador de ancla del skip-link o aclarar si `#main-content` contiene un mecanismo de bypass directo al catálogo.

- **CHK024 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019`, `Edge Cases` y `Assumptions §Compatibilidad Progresiva`.
  - **Deficiencia:** No se especifica la estrategia técnica de detección de soporte (`@supports (animation-timeline: scroll())` vs. feature detection en JavaScript) para conmutar limpiamente entre CSS scroll y el respaldo con `rAF`.
  - **Acción correctiva:** Detallar el mecanismo de detección y la aplicación de selectores o clases condicionales en el elemento raíz para la conmutación de motores.

- **CHK025 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-014`, `FR-020` y `Edge Cases`.
  - **Deficiencia:** No se especifican las directivas de control táctil o puntero (`touch-action`, `pointer-events`) para aislar el scroll de fondo cuando el menú móvil está abierto, considerando que `overflow: hidden` está prohibido por `FR-020`.
  - **Acción correctiva:** Definir el mecanismo no intrusivo para suspender temporalmente la interacción con las escenas subyacentes mientras el cajón de navegación permanezca visible.

- **CHK029 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-013`, `FR-022` y `Key Entities`.
  - **Deficiencia:** Ausencia de especificación de área táctil mínima (44×44px / `--min-touch-target`) para botones y enlaces dentro de las escenas cinematográficas en `spec.md`.
  - **Acción correctiva:** Incorporar un requerimiento funcional de accesibilidad táctil que imponga dimensiones mínimas de 44×44px conforme a WCAG 2.1 AA para todos los elementos interactivos.

- **CHK032 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – secciones `FR-019` y `SC-003`.
  - **Deficiencia:** No se define la metodología documental o script de build para verificar de manera objetiva y automatizada el presupuesto estricto de 0 kB de librerías externas añadidas.
  - **Acción correctiva:** Documentar el comando o verificación automatizada en CI (ej. auditoría de dependencias en `package.json` o análisis de artefactos) para auditar la regla.

- **CHK033 – Recomendado**
  - **Ubicación a corregir:** `specs/027-cinematic-scroll-world/spec.md` – sección `FR-022`.
  - **Deficiencia:** Se listan los eventos analíticos pero se omiten las restricciones de no-bloqueo y despacho asíncrono (ej. `navigator.sendBeacon` o `requestIdleCallback`) para evitar degradación de FPS en el hilo principal durante el scroll.
  - **Acción correctiva:** Documentar la obligatoriedad de despacho asíncrono y no bloqueante para los eventos de telemetría de profundidad de desplazamiento.

---

## Historial de Remediación - 2026-11-10T20:20:08

### Resumen de Estado de Auditoría

- **Total de Criterios**: 33
- **Criterios Aprobados y Marcados**: 33 / 33 (100%)
- **Criterios Pendientes**: 0 / 33 (0%)
- **Hallazgos Subsanados en esta Sesión**: 16 de 16 (100%)
- **Hallazgos Bloqueantes Activos**: 0
- **Hallazgos Recomendados Activos**: 0

### Detalle de Criterios Subsanados

#### CHK002 – Curvas de sincronización y retardos escalonados
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-002`, `FR-005`, `FR-011`, `US1 Acceptance Scenarios 1`, `US4 Acceptance Scenarios 3` y tabla de trazabilidad.
- **Descripción de la corrección:** Se incorporaron formalmente las funciones de sincronización y retardos individuales: la secuencia de apertura del Hero opera bajo `cubic-bezier(0.16, 1, 0.3, 1)` con timings escalonados (Tagline 0ms / 600ms, Título 150ms / 700ms, Subtítulo 300ms / 600ms, CTA 450ms / 600ms, culminando en 1050ms < 1.1s). Las transiciones de salida del Hero, Tagline y Cómo funciona se gobiernan deterministamente bajo `cubic-bezier(0.4, 0, 0.2, 1)`.

#### CHK003 – Parámetros visuales del Header en modos oscuro y claro
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-013`, `FR-028`, `US5 Acceptance Scenarios 2 y 3` y tabla de trazabilidad.
- **Descripción de la corrección:** Se definieron los parámetros exactos del Header en estado scrolled: ubicado en Layer 3 (`z-index: 45`), con capa mandatoria `backdrop-filter: blur(12px)`, borde inferior de 1px en `var(--color-border-subtle)` (`#292926` dark / `#DDD6CA` light) y sombras de elevación `0 4px 20px -2px rgba(0, 0, 0, 0.45)` en dark y `0 4px 20px -2px rgba(17, 17, 16, 0.08)` en light, asegurando contraste ≥ 4.5:1 sobre cualquier fondo.

#### CHK004 – Copy literal y telemetría del botón primario del Hero
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-022`, `SC-006`, `US1 Acceptance Scenarios 1` y tabla de trazabilidad.
- **Descripción de la corrección:** Se formalizó normativamente el copy literal `"EXPLORAR PIEZAS"`, la jerarquía visual `Button variant="primary"` con destino a `#drop-activo`, y el esquema analítico estructurado `{ event: 'cta_click', cta_text: 'EXPLORAR PIEZAS', cta_target: '#drop-activo', section: 'hero', timestamp: '<iso_timestamp>' }`.

#### CHK009 – Función matemática y curva de salida de Cómo funciona
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-011`, `US4 Acceptance Scenarios 3` y tabla de trazabilidad.
- **Descripción de la corrección:** Se especificó la función matemática de interpolación con parámetro normalizado $t_{out} = \frac{\text{scrollProgress} - 0.90}{0.10}$ entre `99dvh` y `110dvh`, gobernada por la curva `cubic-bezier(0.4, 0, 0.2, 1)` con compresión de escala a 0.98 ($\text{scale} = 1.0 - (0.02 \times t_{out})$) y desvanecimiento a opacidad 0.0 ($\text{opacity} = 1.0 - t_{out}$).

#### CHK010 – Protocolo estandarizado de auditoría en Chrome DevTools a 60 FPS
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-032`, `SC-001`, `US6 Acceptance Scenarios 3` y tabla de trazabilidad.
- **Descripción de la corrección:** Se estableció el protocolo oficial en el Performance Panel de DevTools: perfil móvil con emulación de gama media y CPU 4x slowdown a 600 px/s; perfil escritorio sin throttling a 800 px/s. Se auditan tiempos de frame (< 16.6ms escritorio / < 8.0ms móvil), cero Long Tasks (> 50ms), INP ≤ 100ms y CLS ≤ 0.02.

#### CHK011 – Metodología de verificación de contraste en fondos dinámicos
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-013`, `SC-005`, `US5 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se incorporó el procedimiento de verificación *worst-case baseline* sobre fondos cinemáticos en movimiento, garantizado mediante la difusión física de `backdrop-filter: blur(12px)`, el borde de separación `var(--color-border-subtle)` y sombras de elevación, certificando un ratio ≥ 4.5:1 en tipografía y ≥ 3:1 en logomarca e iconos en ambos modos.

#### CHK014 – Matriz y jerarquía normativa de capas (z-index)
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-013`, `FR-014`, `FR-028`, `US1.1`, `US5.2-3`, `US6.2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se añadió `FR-028` estructurando los 7 niveles de apilamiento: Layer 0 (Document Flow: 0), Layer 1 (Escenas cinemáticas: 10-13), Layer 2 (Header reposo: 40), Layer 3 (Header scrolled: 45), Layer 4 (Skip-Link enfocado: 50), Layer 5 (Mobile Menu Backdrop: 55) y Layer 6 (Mobile Menu Drawer: 60).

#### CHK016 – Estado estático de tarjetas de paso ante scroll pausado
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-009`, `US4 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se aclaró documentalmente que la posición horizontal y barrido de cada paso están gobernados en forma continua por `scrollProgress`; si el usuario detiene el scroll en cualquier coordenada, la tarjeta se mantiene estática en la posición física proporcional calculada por la ecuación de interpolación, sin saltar discrecionalmente ni congelarse fuera de sincronía.

#### CHK018 – Coexistencia armónica de micro-interacción :active en Beneficios
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-006`, `US3 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se definieron formalmente las propiedades del estado interactivo `:active`: `transform: scale(0.98) translateY(-2px)`, iluminación de borde en `var(--color-action-pressed)` y sombra `0 4px 10px rgba(0,0,0,0.20)` en 100ms `ease-out`, conviviendo armónicamente sobre las matrices de traslación 3D `translateZ` y rotación `rotateY`.

#### CHK019 – Navegación secuencial por teclado y auto-scroll en escenas ancladas
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-029`, `US6 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se incorporó `FR-029` prescribiendo que al recorrer con `Tab` / `Shift+Tab` controles interactivos dentro de escenas fijas, se activa un ajuste suave mediante `element.scrollIntoView({ block: 'center', behavior: 'smooth' })`, acompañado de anillo `:focus-visible` de 2px `var(--color-focus)` con offset de 2px y ratio ≥ 3:1.

#### CHK020 – Destino unificado y comportamiento del skip-link accesible
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-029`, `US6 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se unificó documentalmente el destino del enlace de salto accesible a `#drop-activo` en Layer 4 (`z-index: 50`) como primer elemento interactivo del DOM (`<a href="#drop-activo" class="skip-link">`), garantizando a usuarios con tecnologías de asistencia omitir directamente los 470dvh de experiencia cinemática.

#### CHK024 – Estrategia técnica de detección bifásica de scroll-timeline
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-031`, `Assumptions`, `US6 Acceptance Scenarios 3`, `Edge Cases` y tabla de trazabilidad.
- **Descripción de la corrección:** Se formalizó en `FR-031` la arquitectura bifásica: `@supports (animation-timeline: scroll())` en CSS y feature detection JS en `<head>` inyectando `.has-css-scroll-timeline` o `.has-js-scroll-timeline`, conmutando limpiamente hacia despachadores nativos `requestAnimationFrame` e `IntersectionObserver` con paridad visual idéntica.

#### CHK025 – Aislamiento táctil del menú móvil sin overflow:hidden
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-014`, `FR-028`, `US5 Acceptance Scenarios 3`, `Edge Cases` y tabla de trazabilidad.
- **Descripción de la corrección:** Se prescribió el cajón móvil en Layer 6 (`z-index: 60`) con backdrop en Layer 5 (`z-index: 55`) bajo `touch-action: none; overscroll-behavior: contain`. Para aislar el scroll de fondo en cumplimiento estricto de `FR-020`, se inyecta temporalmente `pointer-events: none` y el atributo `inert="true"` a todas las escenas cinematográficas subyacentes mientras el menú esté abierto.

#### CHK029 – Área táctil mínima de 44×44px en elementos interactivos
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-030`, `US6 Acceptance Scenarios 2` y tabla de trazabilidad.
- **Descripción de la corrección:** Se añadió el requisito normativo `FR-030` imponiendo una superficie táctil mínima física o computable de 44×44px (`min-width: 44px; min-height: 44px;` o padding expandido) conforme a WCAG 2.1 AA (2.5.5 / 2.5.8) y al token canónico `--min-touch-target` para todos los controles interactivos de la portada.

#### CHK032 – Auditoría automatizada de 0 kB de dependencias externas en CI
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-019`, `SC-003`, `US6 Acceptance Scenarios 3`, `Assumptions` y tabla de trazabilidad.
- **Descripción de la corrección:** Se documentó el protocolo de verificación automatizada en pipeline de CI mediante el comando `npm ls --prod --json` y análisis de bundles, comprobando 0 librerías externas de animación y 0 kB de dependencias añadidas en `package.json`.

#### CHK033 – Restricciones de despacho asíncrono no bloqueante para telemetría
- **Estado:** SUBSANADO.
- **Sección de spec.md modificada:** `FR-022`, `FR-032`, `US1 Acceptance Scenarios 1`, `US6 Acceptance Scenarios 3` y tabla de trazabilidad.
- **Descripción de la corrección:** Se prescribió la obligatoriedad de despacho asíncrono y no bloqueante para los eventos de profundidad de desplazamiento (`scroll_depth` al 25%, 50%, 75%, 100%) y clics analíticos mediante `navigator.sendBeacon` o `window.requestIdleCallback`, asegurando 0 ms de interferencia sobre el hilo de renderizado principal.

---

## Resultado de Auditoría de Calidad de Requisitos - 2026-11-10T20:32:20

### Dictamen de Auditoría

- **Total de Criterios Auditados**: 33 / 33
- **Criterios Aprobados y Conformes**: 33 / 33 (100%)
- **Criterios No Aprobados**: 0 / 33 (0%)
- **Hallazgos Bloqueantes Identificados**: 0
- **Hallazgos Recomendados Identificados**: 0
- **Calificación Global de Calidad de Requisitos**: 100% (Aprobación Plena)
- **Estado de la Especificación**: LISTA PARA IMPLEMENTACIÓN (`READY FOR IMPLEMENTATION`)

### Certificación de Calidad Documental

La especificación `specs/027-cinematic-scroll-world/spec.md` satisface rigurosamente el principio **"Unit Tests for English"** en todos sus actos cinematográficos, contratos geométricos y temporales, directivas de accesibilidad WCAG 2.1 AA, presupuesto de fotogramas, aislamiento óptico de componentes, arquitectura de capas `z-index`, estrategia técnica de detección de soporte y telemetría no bloqueante. Dos desarrolladores independientes disponen de especificaciones unívocas, deterministas y cuantitativamente verificables para construir la experiencia sin margen de ambigüedad funcional.

