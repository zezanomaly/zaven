# Requirements Quality Checklist: Stacking Cards Scroll Animation en Secciones de Conversión

**Purpose**: Validar la completitud, claridad, consistencia, accesibilidad y verificabilidad de los requisitos de Motion UX, Resiliencia Móvil y Calidad de Diseño para la implementación del efecto Stacking Cards en el Storefront de ZAVEN.
**Created**: 2026-11-15
**Feature**: [spec.md](../spec.md)
**Domain**: Motion UX, Accesibilidad WCAG 2.1 AA, Resiliencia Táctil/Móvil y Estabilidad Interactiva
**Audience**: Desarrollador / Autor de la Funcionalidad (Auto-revisión y guía TDD) y Revisor Técnico

**Review Ownership**: Este checklist es un artefacto de revisión de calidad de especificación de requisitos gobernado por el autor y el revisor técnico. Marca una casilla `[x]` exclusivamente cuando la revisión determine que el criterio de calidad del requisito está completamente satisfecho en la documentación.
**Marker Semantics**: `[x]` certifica la calidad, claridad y completitud del requisito en el texto de la especificación; NO significa que la implementación en código esté completada.

---

## 1. Completitud y Claridad de Motion UX (Diseño y Física de Apilamiento)

- [x] CHK001 ¿Se define con exactitud la geometría de capas y el desfase vertical acumulativo (*fanned stack offset*, e.g. ~24px-32px) que permite visualizar el borde superior de las tarjetas precedentes? [Claridad, Spec §FR-002, §US1] [Ref: Spec FR-002 y US1 Acceptance Scenario 2 - define desfase acumulativo visible fanned stack offset de ~24px en el borde superior]
- [x] CHK002 ¿Están cuantificados los factores de reducción de escala proporcional (e.g. 1.0 a 0.95/0.92) y las sombras o atenuaciones visuales para diferenciar la tarjeta activa de las capas de fondo? [Claridad, Spec §FR-003, §US1] [Ref: Spec FR-003, US1 y Clarifications - cuantifica escala escalonada a 0.95 y tope en 0.90 con atenuación lumínica del 10% y sombra de 16px]
- [x] CHK003 ¿Está especificado el comportamiento de liberación del contenedor sticky y la continuidad del flujo de scroll regular una vez que la última tarjeta de la sección ha terminado de apilarse? [Claridad, Spec §FR-007, §US1] [Ref: Spec FR-007 y US1 Independent Test 4 - especifica liberación del contenedor y continuidad de navegación al agotar las tarjetas]
- [x] CHK004 ¿Se define el comportamiento cinemático simétrico de desapilamiento gradual cuando el usuario realiza desplazamiento inverso hacia arriba (scroll ascendente)? [Completitud, Spec §US1] [Ref: Spec US1 Acceptance Scenario 3 - define desapilamiento simétrico en scroll ascendente con retorno a dimensiones originales]
- [x] CHK005 ¿Están formalmente documentadas las 4 tarjetas que integran la pila de Prueba Social (1 de métricas y 3 de testimonios), garantizando la integridad de citas, estrellas y datos de autoría? [Completitud, Spec §FR-004, §US1] [Ref: Spec FR-004 y US1 - documenta estructura de 4 tarjetas en Prueba Social preservando citas, estrellas y metadatos]
- [x] CHK006 ¿Se especifica la consolidación de las 8 preguntas frecuentes en 4 tarjetas temáticas apilables (2 preguntas por tarjeta), manteniendo intacta la funcionalidad de acordeón desplegable? [Claridad, Spec §FR-005, §US2] [Ref: Spec FR-005, US2 y Assumptions - especifica 4 tarjetas temáticas en FAQ de 2 preguntas c/u preservando acordeones]
- [x] CHK007 ¿Está documentada la relación de secuencia y solapamiento continuo entre la tarjeta de llamado al catálogo (CTA Primario) y la tarjeta de captación comunitaria (CTA Final)? [Consistencia, Spec §FR-006, §US3] [Ref: Spec FR-006, US3 y Assumptions - documenta secuencia continua y solapamiento entre CTA Primario y CTA Final]

---

## 2. Accesibilidad Universal y Control de Movimiento (WCAG 2.1 AA)

- [x] CHK008 ¿Se especifica la neutralización instantánea de traslaciones, escalas y anclajes fijos en favor de una disposición vertical estática limpia bajo `prefers-reduced-motion: reduce`? [Completitud, Spec §FR-010, §SC-004] [Ref: Spec FR-010, US4 y SC-004 - exige neutralización total hacia disposición vertical estática bajo prefers-reduced-motion: reduce]
- [x] CHK009 ¿Se garantizan contrastes de color conformes a WCAG 2.1 AA (mínimo 4.5:1 para texto normal) tanto en la tarjeta activa como en los bordes visibles de las tarjetas previas apiladas? [Claridad, Spec §FR-003, §US2] [Ref: Spec FR-003, SC-004 y Clarifications - fija ratio de contraste estricto mínimo de 4.5:1 para texto normal y 3.0:1 para grande en bordes visibles expuestos]
- [x] CHK010 ¿Está cuantificada y preservada la dimensión mínima de objetivo táctil de 44px por 44px en todos los botones, cabeceras de acordeón y enlaces interactivos de las tarjetas? [Mensurabilidad, Spec §FR-011, §SC-004] [Ref: Spec FR-011, US4 y SC-004 - cuantifica objetivo táctil mínimo de 44px por 44px en controles interactivos]
- [x] CHK011 ¿Se exige un anillo de foco visible (`outline` de al menos 2px) con guarda perimetral para evitar que contenedores con desbordamiento restringido recorten el indicador accesible? [Claridad, Spec §FR-011, §US4] [Ref: Spec FR-011 y US4 Acceptance Scenario 3 - exige anillo de foco outline de al menos 2px sin recortes perimetrales]
- [x] CHK012 ¿Están definidos los requisitos de navegación secuencial por teclado (Tab / Shift+Tab), asegurando que la tarjeta receptora del foco ascienda visualmente a la capa activa? [Cobertura, Spec §US2, §US4] [Ref: Spec US2 Acceptance Scenario 3 y SC-004 - define navegación por Tab/Shift+Tab con ascenso visual de la tarjeta receptora del foco]
- [x] CHK013 ¿Se especifica la accesibilidad semántica de los elementos interactivos `<details>` y `<summary>` en FAQ sin que el evento de scroll secuestre o cierre el contenido expandido? [Consistencia, Spec §FR-005, §US2] [Ref: Spec FR-005, FR-008 y US2 - especifica acordeones semánticos <details>/<summary> con estabilización que previene cierres por scroll]

---

## 3. Resiliencia Técnica Móvil y Estabilidad de Viewport

- [x] CHK014 ¿Están definidos los requisitos de adaptación dimensional y desfases compactos para pantallas estrechas (< 768px) para no canibalizar la altura útil de lectura? [Cobertura, Spec §FR-009, §US4] [Ref: Spec FR-009, US4 y Assumptions - define adaptación dimensional y desfases compactos en pantallas menores a 768px]
- [x] CHK015 ¿Se prohíbe de forma explícita el uso de bloqueos artificiales de desplazamiento (*scroll-jacking*) en dispositivos táctiles, permitiendo un avance fluido y sin resistencia forzada? [Claridad, Spec §US4, §Assumptions] [Ref: Spec US4, FR-007 y Assumptions - prohíbe bloqueos artificiales scroll-jacking garantizando navegación táctil natural]
- [x] CHK016 ¿Está contemplado el impacto de la apertura del teclado virtual móvil en CTA Final, exigiendo el uso de unidades dinámicas de viewport (`dvh`/`svh`) para evitar saltos de layout? [Edge Case, Spec §Edge Cases, §US4] [Ref: Spec FR-009, Edge Cases y Clarifications - exige unidades dinámicas min-height: 100dvh/100svh y :focus-within { transform: none !important; }]
- [x] CHK017 ¿Se define el mecanismo de sincronización determinista a 0ms para posicionar exactamente las tarjetas cuando el usuario carga o navega mediante enlaces ancla directos (#faq, #drop-activo)? [Edge Case, Spec §Edge Cases, §SC-003] [Ref: Spec Edge Cases y Clarifications - define sincronización determinista inmediata a 0ms en DOMContentLoaded/load para asentar tarjetas sin parpadeos]
- [x] CHK018 ¿Están especificados los recálculos necesarios ante eventos de redimensionamiento de ventana (*resize*) o cambio de orientación de pantalla (*portrait/landscape*)? [Edge Case, Spec §Edge Cases] [Ref: Spec Edge Cases - especifica recálculo dinámico de pistas y desfases ante eventos de resize y rotación de pantalla]
- [x] CHK019 ¿Se define el comportamiento de desbordamiento elástico o scroll interno cuando el texto desplegado de una respuesta de FAQ sobrepasa la altura vertical de la tarjeta? [Edge Case, Spec §Edge Cases] [Ref: Spec Edge Cases y Clarifications - define ajuste elástico con desplazamiento interno vertical accesible overflow-y: auto en respuestas largas]

---

## 4. Puesta a Tierra Interactiva (Interaction Grounding)

- [x] CHK020 ¿Se especifica la congelación inmediata del movimiento (*interaction grounding*) sobre la tarjeta activa cuando cualquier control o campo de formulario recibe foco o edición? [Completitud, Spec §FR-008, §US3] [Ref: Spec FR-008, US3 y Key Entities - especifica congelamiento inmediato interaction grounding al recibir foco o edición]
- [x] CHK021 ¿Está documentada la preservación rigurosa de los atributos del campo señuelo honeypot (`website`, `aria-hidden="true"`, `tabindex="-1"`) en el formulario de captación? [Consistencia, Spec §Assumptions] [Ref: Spec FR-006, Assumptions y Clarifications - exige preservación obligatoria de name="website", aria-hidden="true", tabindex="-1", autocomplete="off"]
- [x] CHK022 ¿Se especifican salvaguardas para prevenir activaciones accidentales de botones o enlaces durante gestos de desplazamiento a alta velocidad (*flick / momentum scrolling*)? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases y Clarifications - especifica supresión transitoria de pointer-events: none durante scroll de alta velocidad]

---

## 5. Mensurabilidad de Criterios de Rendimiento y Calidad

- [x] CHK023 ¿Está cuantificado el objetivo de rendimiento visual con un umbral verificable de 60 cuadros por segundo sostenidos durante el desplazamiento continuo? [Mensurabilidad, Spec §SC-001] [Ref: Spec SC-001 - cuantifica rendimiento visual sostenido a 60 cuadros por segundo sin caídas de frames jank]
- [x] CHK024 ¿Es verificable de manera objetiva la tasa del 100% de visibilidad y legibilidad de textos, calificaciones e inputs en todas las tarjetas de la pila? [Mensurabilidad, Spec §SC-002] [Ref: Spec SC-002 - establece criterio verificable del 100% de visibilidad y legibilidad sin truncamientos]
- [x] CHK025 ¿Está fijado un límite temporal cuantitativo inferior a 100 milisegundos para la adaptación estática ante navegación por deep-link o ancla directa? [Mensurabilidad, Spec §SC-003] [Ref: Spec SC-003 - fija límite temporal cuantitativo inferior a 100ms para adaptación en navegación por ancla directa]
- [x] CHK026 ¿Se define un criterio estricto de cero desbordamiento horizontal (`overflow-x: 0`) comprobable en todo el rango de 320px a 2560px de ancho de pantalla? [Mensurabilidad, Spec §SC-005] [Ref: Spec SC-005 - define criterio verificable de 0 píxeles de desbordamiento horizontal entre 320px y 2560px]

---

## 6. Alineación con el Sistema de Diseño y Constitución de ZAVEN

- [x] CHK027 ¿Se exige el uso exclusivo de tokens semánticos institucionales (`--color-surface-card`, `--color-border-subtle`, `--color-action`) y radio de curvatura de 8px según los lineamientos de ZAVEN? [Consistencia, Spec §FR-012, Constitución §Principio III] [Ref: Spec FR-012 y Clarifications - exige estructuración exclusiva mediante tokens semánticos institucionales y radios de 8px]
- [x] CHK028 ¿Está formalmente establecida la preservación de los eventos de telemetría de clicks en CTA y registro de profundidad de scroll (25%, 50%, 75%, 100%)? [Consistencia, Spec §Assumptions] [Ref: Spec Assumptions y Clarifications - preserva telemetría de clicks en CTA y umbrales de scroll depth de 25%, 50%, 75% y 100%]
- [x] CHK029 ¿Se establece como compuerta de calidad la no regresión del 100% de las pruebas automatizadas del storefront existentes en la suite de verificación? [Mensurabilidad, Spec §SC-006, Constitución §Principio II] [Ref: Spec SC-006 y Constitución §Principio II - establece compuerta del 100% de pruebas automatizadas del storefront sin regresiones]
- [x] CHK030 ¿Se prohíbe explícitamente la incorporación de librerías externas de animación pesadas (GSAP, ScrollMagic, Framer Motion), priorizando CSS y TypeScript nativo? [Consistencia, Spec §Assumptions, Constitución §Principio III] [Ref: Spec FR-012, Assumptions y Clarifications - prohíbe taxativamente GSAP, ScrollMagic y Framer Motion en favor de estándares web nativos]

---

## Notes

- Este artefacto es propiedad del autor y del revisor técnico para auditoría de calidad de requisitos durante el ciclo de vida de la funcionalidad.
- Las marcas `[x]` deben colocarse únicamente tras constatar que el requisito está completamente redactado, clarificado y libre de ambigüedades en la especificación (`spec.md`) o en el plan técnico (`plan.md`).
- `/speckit-implement` interpreta el estado de las casillas de este checklist como compuerta de aprobación de requisitos y NO modifica sus marcadores.
- Todos los ítems cuentan con identificador secuencial `CHK001` - `CHK030` y referencias explícitas de trazabilidad documental a la especificación funcional y principios constitucionales del proyecto.

---

## Hallazgos de Auditoría - 2026-11-15T22:50:35-05:00 (SUBSANADOS)

Todos los hallazgos bloqueantes y recomendados identificados durante la auditoría fueron subsanados e integrados formalmente en `spec.md` durante la sesión `/speckit-clarify` del 2026-11-15:
- **CHK002**: Cuantificado a escala decreciente de `0.95` (piso en `0.90`), atenuación del 10% y sombra difusa de 16px en §FR-003 y §US1.
- **CHK009**: Certificado con ratio de contraste accesible mínimo de `4.5:1` (`3.0:1` grande) en §FR-003 y §SC-004.
- **CHK016**: Exigidas unidades dinámicas `min-height: 100dvh` / `100svh` y desacoplamiento `:focus-within { transform: none !important; }` en §FR-008, §FR-009 y §Edge Cases.
- **CHK021**: Documentados atributos obligatorios `name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"` en §FR-006 y §Assumptions.
- **CHK017**: Especificada sincronización determinista a 0ms en ciclo `DOMContentLoaded`/`load` en §Edge Cases.
- **CHK019**: Definido ajuste elástico con desplazamiento interno accesible `overflow-y: auto` en §Edge Cases.
- **CHK022**: Fijada supresión de `pointer-events: none` durante momentum scroll en §Edge Cases.
- **CHK027**: Vinculación exclusiva a tokens institucionales (`--color-surface-card`, `--color-border-subtle`, `--color-action`) en §FR-012.
- **CHK028**: Confirmados los 4 umbrales de scroll depth (`25%`, `50%`, `75%`, `100%`) en §Assumptions.
- **CHK030**: Prohibición taxativa de librerías externas de animación (GSAP, ScrollMagic, Framer Motion) en §FR-012 y §Assumptions.
