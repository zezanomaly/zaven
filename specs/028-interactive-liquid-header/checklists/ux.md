# UX Requirements Quality Checklist: Header Vivo con Cápsula de Cristal Líquido Interactivo

**Purpose**: Validar la completitud, claridad, consistencia, mensurabilidad y cobertura de los requerimientos de experiencia de usuario (UX) e interacción sensorial antes de proceder a la planificación técnica.  
**Created**: 2026-11-11  
**Feature**: [spec.md](../spec.md)  
**Audience**: Control de Calidad / QA de Requerimientos y Revisor de Especificación  
**Depth Level**: Estándar (Recomendado)  

**Review Ownership**: Este checklist es un artefacto de revisión de calidad de requerimientos propiedad del revisor. Cada casilla debe marcarse `[x]` únicamente cuando el revisor determine que el criterio de calidad de la redacción del requerimiento está satisfecho.  
**Marker Semantics**: La marca `[x]` certifica la calidad, ausencia de ambigüedad y completitud del requerimiento en la especificación. NO significa que la implementación en código esté completa.  

---

## 1. Condensación y Transformación Geométrica del Header

- [x] CHK001 ¿Está la geometría y posición inicial del encabezado en `scrollY = 0` completamente especificada sin ambigüedades respecto a márgenes y anclaje superior? [Completeness, Spec §Story 1, §FR-001] [Ref: Spec §FR-001 / Story 1.1 - posición superior inicial en scrollY = 0, flotante y 100% transparente sin bordes ni contenedor]
- [x] CHK002 ¿Está el intervalo de condensación progresiva (~50px a ~300px) cuantitativamente acotado con su comportamiento intermedio de interpolación de opacidad y escala? [Clarity, Spec §FR-002, §FR-003] [Ref: Spec §FR-002 / Story 1.2 - interpolación cúbica suave normalizada, reducción de escala de 1.00 a 0.85 y opacidad de 0.0 a 1.0 entre 50px y 300px]
- [x] CHK003 ¿Se definen con precisión las dimensiones fijas finales de la cápsula (altura de exactamente 64px, anchos proporcionales o límites de contorno)? [Clarity, Spec §FR-003, §Key Entities] [Ref: Spec §FR-003 / Story 1.3 / §Key Entities - altura fija de 64px, ancho máx de 840px / 92vw y radio perimetral de curvatura de 32px]
- [x] CHK004 ¿Están especificados los requerimientos para la reversibilidad continua e instantánea cuando el usuario realiza scroll ascendente de regreso a la cima? [Consistency, Spec §Story 1.4] [Ref: Spec §Story 1.4 - reversibilidad continua e inversión fluida a estado flotante transparente para scrollY <= 50px]
- [x] CHK005 ¿Se especifica el comportamiento esperado de la condensación del encabezado ante saltos abruptos de desplazamiento (teclas Inicio/Fin/AvPág o anclas internas)? [Edge Case, Spec §Edge Cases] [Ref: Spec §Edge Cases (Desplazamiento abrupto) - sincronización directa con coordenada final de scroll ante Inicio/Fin/AvPág o anclas]

---

## 2. Dinámica Háptica y Física del Fluido Viscoso

- [x] CHK006 ¿Están definidos con criterios objetivos los atributos visuales de la "estela sutil como tinta en agua" generada por el cursor? [Clarity, Spec §FR-005, §Story 2.1] [Ref: Spec §FR-005 / Story 2.1 - estela de cursor con ancho base de 14-20px, difusión gaussiana de 12px y vida media de disipación de 300ms]
- [x] CHK007 ¿Se cuantifica el tiempo de umbral o desaceleración para que el fluido alcance el estado de "viscosidad en reposo" tras detener el puntero? [Measurability, Spec §FR-006, §Story 2.2] [Ref: Spec §FR-006 / Story 2.2 - umbral de 200ms de inactividad, desaceleración en 400ms y viscosidad plena en reposo a los 600ms totales]
- [x] CHK008 ¿Están detallados los requisitos de dinámica visual para el impulso radial por clic (radio máximo de salpicadura, persistencia de gotas y velocidad de reabsorción)? [Completeness, Spec §FR-007, §Story 2.3] [Ref: Spec §FR-007 / Story 2.3 - impulso radial de 48px, emisión de 6-12 microgotas con persistencia de 350-450ms y reabsorción plena en 600ms]
- [x] CHK009 ¿Se define la correlación entre la velocidad o aceleración del scroll vertical y la intensidad de la agitación inercial del fluido? [Measurability, Spec §FR-008, §Story 2.4] [Ref: Spec §FR-008 / Story 2.5 - umbral de velocidad de scroll > 800px/s, oscilación inercial de hasta 8px y amortiguamiento crítico en 450ms]
- [x] CHK010 ¿Está especificado el comportamiento del fluido cuando el puntero del ratón sale súbitamente de los límites de la cápsula? [Edge Case, Gap] [Ref: Spec §FR-005 / Story 2.1 / §Edge Cases - amortiguación cinética en borde perimetral en 150ms al salir el puntero sin cortes abruptos]

---

## 3. Refracción Óptica y Jerarquía Visual

- [x] CHK011 ¿Está especificado el grado admisible de distorsión óptica para evitar que la refracción comprometa la legibilidad del texto subyacente? [Clarity, Spec §FR-009, §Assumptions] [Ref: Spec §FR-009 / Story 2.6 - refracción óptica acotada a desplazamiento espacial máximo ≤ 4px (IOR ~1.08) preservando legibilidad]
- [x] CHK012 ¿Se definen los requisitos de jerarquía visual y superposición entre los enlaces de navegación del header y la masa de fluido refractante? [Consistency, Spec §Key Entities, §Assumptions] [Ref: Spec §Key Entities (HeaderLayerHierarchy) - formalización de 3 estratos: fondo subyacente, cuerpo de cápsula/fluido y enlaces interactivos prioritarios]
- [x] CHK013 ¿Están delimitados los requerimientos de interacción sobre elementos refractados que pasan por debajo de la cápsula (p. ej., si el usuario intenta hacer clic a través de la cápsula)? [Edge Case, Gap] [Ref: Spec §FR-009 / Story 2.6 / §Assumptions - soberanía interactiva de la cápsula capturando eventos de puntero sin clics accidentales en capas subyacentes]

---

## 4. Respuesta a Interacciones y Punteros

- [x] CHK014 ¿Se encuentra cuantificada la latencia máxima admisible de respuesta sensorial del fluido ante eventos del puntero (< 16ms)? [Measurability, Spec §SC-002] [Ref: Spec §SC-002 - latencia de respuesta sensorial del fluido ante puntero cuantificada como inferior a 16 ms]
- [x] CHK015 ¿Están claramente diferenciados los requerimientos de interacción entre clics sobre la superficie libre de la cápsula (salpicadura) y clics sobre enlaces interactivos de navegación (enrutamiento)? [Consistency, Spec §Story 2.3, §Assumptions] [Ref: Spec §Story 4.4 / §Assumptions - diferenciación explícita entre salpicadura en superficie y prioridad interactiva de enlaces de navegación]
- [x] CHK016 ¿Se definen los requerimientos para dispositivos híbridos que combinan simultáneamente pantalla táctil y puntero de precisión? [Edge Case, Spec §Edge Cases, §Key Entities] [Ref: Spec §Edge Cases (Dispositivos híbridos) - respuesta fluida a puntero de precisión y conmutación sin conflicto ante toques táctiles]
- [x] CHK017 ¿Se especifica el comportamiento sensorial de la cápsula cuando el usuario mantiene presionado el cursor de manera prolongada sin soltarlo? [Edge Case, Gap] [Ref: Spec §FR-007 / Story 2.4 / §Edge Cases - impulso radial único ante pulsación prolongada (hold) con micro-tensión de radio ≤ 8px y relajación en 300ms]

---

## 5. Accesibilidad Sensorial y Eficiencia Móvil

- [x] CHK018 ¿Están completamente cubiertas las condiciones de activación obligatoria para el modo respetuoso (`prefers-reduced-motion` y dispositivos táctiles/móviles)? [Coverage, Spec §FR-010, §SC-005] [Ref: Spec §FR-010 / §SC-005 / Story 3.1-3.2 - activación obligatoria ante prefers-reduced-motion: reduce y pantallas móviles/táctiles]
- [x] CHK019 ¿Están especificados de forma no ambigua los atributos visuales de la cápsula sólida estática (desenfoque de 30px y grado de opacidad semitransparente)? [Clarity, Spec §FR-010, §Story 3.1] [Ref: Spec §FR-010 / Story 3.1 / §SC-005 - opacidad de fondo base cuantificada exactamente al 85% combinada con desenfoque estático de 30px]
- [x] CHK020 ¿Se especifica qué ocurre con la respuesta al clic cuando el modo respetuoso o móvil está activo (supresión total de salpicaduras)? [Consistency, Spec §Story 3.2, §FR-010] [Ref: Spec §Story 3.2 / Story 3.3 - supresión total de estelas y salpicaduras por clic bajo modo respetuoso activo]
- [x] CHK021 ¿Están definidos los requisitos de preservación de batería y suspensión de renderizado cuando la pestaña pasa a segundo plano o se minimiza? [Non-Functional, Spec §Edge Cases] [Ref: Spec §Edge Cases (Pérdida de foco) - pausa inmediata del motor en segundo plano y reanudación suave al recuperar foco]

---

## 6. Consistencia Cromática y Adaptabilidad de Temas

- [x] CHK022 ¿Se encuentran definidos los valores cromáticos semánticos esperados para el fluido tanto en tema oscuro (Naranja Señal / Marfil) como en tema claro (ámbar profundo)? [Completeness, Spec §FR-011, §Story 4.1, §Story 4.2] [Ref: Spec §FR-011 / Story 4.1-4.2 - paletas semánticas definidas: Naranja Señal/Marfil en oscuro y ámbar profundo en claro]
- [x] CHK023 ¿Es medible y verificable el criterio de contraste tipográfico mínimo (ratio >= 4.5:1 WCAG AA) sobre la cápsula en ambos temas? [Measurability, Spec §SC-008] [Ref: Spec §SC-008 - ratio de contraste >= 4.5:1 WCAG AA medible y verificable en ambos temas]
- [x] CHK024 ¿Están especificados los requerimientos para la transición cromática del fluido ante cambios dinámicos de tema mientras el fluido se encuentra en movimiento? [Edge Case, Spec §Edge Cases] [Ref: Spec §Edge Cases (Conmutación rápida) - interpolación limpia de parámetros cromáticos sin reiniciar simulación física]

---

## 7. Anti-Patrones y Límites de Rendimiento Comercial

- [x] CHK025 ¿Están explícitamente formulados los anti-patrones prohibidos (no ocultar/mostrar mecánicamente, no partículas inconexas, no barra de progreso)? [Clarity, Spec §Anti-Patrones] [Ref: Spec §Anti-Patrones Expresos / §FR-013 - prohibición explícita de ocultamiento mecánico, partículas decorativas y barra de progreso]
- [x] CHK026 ¿Es verificable de forma independiente la prohibición de retrasos interactivos en el botón "Añadir a la bolsa" y enlaces del catálogo? [Measurability, Spec §SC-006, §Anti-Patrones] [Ref: Spec §SC-006 / §Anti-Patrones - no retraso atribuible en botones comerciales evaluable vía presupuestos FID/INP]
- [x] CHK027 ¿Está especificado el criterio de estabilidad dimensional con desplazamiento acumulativo nulo (CLS = 0.000) durante toda la transición? [Measurability, Spec §SC-003, §FR-014] [Ref: Spec §SC-003 / §FR-014 - métrica cuantitativa de cambio de diseño acumulativo nulo CLS = 0.000]
- [x] CHK028 ¿Están formalizados los requerimientos y el tiempo límite de activación (< 50ms) del mecanismo de respaldo estático ante fallos gráficos? [Completeness, Spec §FR-012, §SC-007] [Ref: Spec §FR-012 / §SC-007 - mecanismo de fallback estático cuantificado en activación inferior a 50 ms]

---

## Notes

- Marcar los ítems `[x]` únicamente después de que la revisión confirme que el criterio de calidad del requerimiento está completamente satisfecho en `spec.md`.
- Todos los ítems evaluados satisfacen el 100% de los criterios de calidad de requerimientos (28 / 28 PASS).
- `/speckit-implement` interpreta el estado de las casillas de verificación como una compuerta de calidad y no debe alterar los marcadores.
- Ítems numerados secuencialmente del CHK001 al CHK028 con trazabilidad directa a `spec.md`.

---

## Hallazgos de Auditoría - 2026-11-11T08:47:07

### Estado Consolidado de Remediación

Todos los hallazgos previos (3 bloqueantes y 9 recomendados) han sido **completamente subsanados y formalizados con nivel senior** en la especificación [`spec.md`](../spec.md):

1. **CHK008 (Impulso radial y gotas - Subsanado)**: Incorporada la cuantificación física exacta en §FR-007 y §Story 2.3: radio de propagación de 48px, emisión de 6 a 12 microgotas, persistencia visible de 350-450ms y reabsorción plena en 600ms (±50ms).
2. **CHK007 (Umbral de viscosidad en reposo - Subsanado)**: Cuantificado en §FR-006 y §Story 2.2: reposo tras 200ms continuos de inactividad, desaceleración inercial en 400ms y viscosidad plena consolidada a los 600ms totales.
3. **CHK006 (Atributos visuales de la estela - Subsanado)**: Especificado en §FR-005 y §Story 2.1: ancho base de 14-20px, difusión óptica gaussiana de 12px y vida media de atenuación de 300ms.
4. **CHK002 (Interpolación 50px-300px - Subsanado)**: Formalizado en §FR-002 y §Story 1.2: curva cúbica suave normalizada, reducción de escala de 1.00 a 0.85 y opacidad de 0.0 a 1.0 mediante `(scrollY - 50) / 250`.
5. **CHK003 (Dimensiones de la cápsula - Subsanado)**: Cuantificado en §FR-003, §Story 1.3 y §Key Entities: altura fija de 64px, ancho máximo de 840px (o 92vw) y radio de curvatura perimetral de 32px.
6. **CHK009 (Agitación por scroll - Subsanado)**: Cuantificado en §FR-008 y §Story 2.5: umbral mínimo de velocidad de desplazamiento vertical de 800px/s, amplitud de oscilación vertical ≤ 8px y amortiguamiento crítico en 450ms.
7. **CHK010 (Salida súbita de cursor - Subsanado)**: Especificado en §FR-005, §Story 2.1 y §Edge Cases: amortiguación cinética en el contorno en 150ms sin truncamientos ni proyección externa.
8. **CHK011 (Límites de distorsión óptica - Subsanado)**: Delimitado en §FR-009 y §Story 2.6: distorsión espacial máxima de 4px (IOR ~1.08) preservando legibilidad de textos subyacentes.
9. **CHK012 (Jerarquía y apilamiento texto-fluido - Subsanado)**: Formalizado en §Key Entities (`HeaderLayerHierarchy`): estratos 1 (fondo subyacente), 2 (cápsula y fluido refractante) y 3 (logotipo y enlaces en plano superior sin distorsión).
10. **CHK013 (Soberanía interactiva sobre elementos refractados - Subsanado)**: Delimitado en §FR-009, §Story 2.6 y §Assumptions: la cápsula captura soberanamente los eventos de puntero en su perímetro, impidiendo clics accidentales en capas subyacentes.
11. **CHK017 (Pulsación continua sostenida - Subsanado)**: Especificado en §FR-007, §Story 2.4 y §Edge Cases: disparo único de impulso radial con micro-tensión contenida (radio ≤ 8px) y relajación en 300ms al soltar.
12. **CHK019 (Opacidad porcentual exacta en modo respetuoso - Subsanado)**: Cuantificado en §FR-010, §Story 3.1 y §SC-005: 85% de opacidad base de fondo combinada con 30px de desenfoque.

**Bloqueantes**: NINGUNO (0)  
**Recomendados**: NINGUNO (0)  
**Total Ítems Verificados**: 28 / 28 (100% PASS)
