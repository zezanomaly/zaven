# QA Requirements Quality Gate Checklist: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Purpose**: Compuerta formal de aseguramiento de calidad y rigor de especificación (Quality Gate) para evaluar completitud, claridad, consistencia, medibilidad y resiliencia de los requisitos antes de la fase de planificación e implementación.  
**Created**: 2026-11-16  
**Feature**: [spec.md](../spec.md)  
**Target Audience**: QA / Control de Calidad & Revisores de Arquitectura  
**Rigor Level**: Exhaustivo / Formal Gate  

**Note**: Esta lista personalizada de chequeo es generada por el comando `/speckit-checklist` a partir del contexto del feature y las directrices del proyecto.  
**Review Ownership**: Este artefacto pertenece al revisor/QA para auditar la calidad de la redacción de los requisitos. Marque un ítem con `[x]` únicamente cuando determine que el criterio de calidad del requisito ha sido satisfecho en la especificación.  
**Marker Semantics**: `[x]` significa que el requisito está completamente redactado, es inequívoco y verificable. NO significa que el código o la implementación estén terminados.

---

## 1. Completitud de Requisitos (Requirement Completeness)

- [x] CHK001 ¿Están completamente especificados los requisitos funcionales para los dos campos de selección independiente de imagen (Light y Dark) en la interfaz de administración? [Completitud, Spec §FR-001] [Ref: Spec FR-001 - Especifica dos campos independientes y rotulados para fondos Light y Dark en administración]
- [x] CHK002 ¿Se encuentran documentados con exhaustividad los dos métodos permitidos de asignación de activos gráficos (subida directa local vs. selección desde la biblioteca de medios)? [Completitud, Spec §FR-002] [Ref: Spec FR-002 - Define explícitamente carga directa local y selección desde biblioteca multimedia]
- [x] CHK003 ¿Están definidos todos los tipos de archivo MIME permitidos y los límites dimensionales y de peso máximo para las imágenes de fondo? [Completitud, Spec §FR-003] [Ref: Spec FR-003, SC-005 - Define tipos MIME, límite de 10 MB y límites dimensionales ADR-0007 (8192×8192 px, 32 MP)]
- [x] CHK004 ¿Se especifican de manera integral los requisitos de persistencia atómica de identificadores y URLs asociadas a cada tema en la configuración del HERO? [Completitud, Spec §FR-004] [Ref: Spec FR-004 - Exige persistencia atómica de identificadores y URLs asociados a cada tema]
- [x] CHK005 ¿Están detallados los requisitos del contrato de API pública del storefront para entregar concurrentemente ambas URLs en una sola carga útil? [Completitud, Spec §FR-005] [Ref: Spec FR-005 - Detalla entrega concurrente de URLs de ambos temas en un solo payload]
- [x] CHK006 ¿Se especifican las reglas de negocio para inyectar automáticamente activos visuales por defecto del sistema cuando falta configurar uno o ambos temas? [Completitud, Spec §FR-006] [Ref: Spec FR-006 - Define inyección automática de imagen por defecto ante valores no configurados o nulos]

## 2. Claridad y Precisión de Requisitos (Requirement Clarity)

- [x] CHK007 ¿Está precisado sin ambigüedades el ajuste visual de fondo exigido para el contenedor HERO (`background-size: cover; background-position: center;`)? [Claridad, Spec §FR-007] [Ref: Spec FR-007 - Precisa explícitamente estilos de cobertura y centrado (cover, center)]
- [x] CHK008 ¿Se describe con exactitud operativa la conmutación dinámica en tiempo de ejecución gobernada por el atributo `data-theme` sin recargar la página? [Claridad, Spec §FR-008] [Ref: Spec FR-008 - Establece conmutación dinámica inmediata en tiempo de ejecución sin recarga]
- [x] CHK009 ¿Está especificado de manera inequívoca el estándar de contraste y legibilidad mínima (WCAG AA ratio 4.5:1) mediante capa atenuadora o degradado semántico? [Claridad, Spec §FR-009] [Ref: Spec FR-009 - Fija capa de atenuación para cumplimiento de contraste WCAG AA 4.5:1]
- [x] CHK010 ¿Está definido con precisión el comportamiento visual de fallback cuando ocurre una falla de red o la imagen remota configurada es inaccesible? [Claridad, Spec §FR-010] [Ref: Spec FR-010 - Define fallback visual basado en colores base del tema ante error de red]
- [x] CHK011 ¿Se cuantifica de forma estricta la tolerancia máxima de variación de diseño acumulado (CLS = 0.00) durante la carga y la alternancia de temas? [Claridad, Spec §FR-011] [Ref: Spec FR-011 - Cuantifica estrictamente la tolerancia de variación de diseño en CLS = 0.00]

## 3. Consistencia y Coherencia de Requisitos (Requirement Consistency)

- [x] CHK012 ¿Existe coherencia total entre las validaciones de archivo en administración y los límites duros de descompresión multimedia de la arquitectura (ADR-0007 / máx 10 MB)? [Consistencia, Spec §FR-003] [Ref: Spec FR-003 - Coherente con el límite de subida directa de 10 MB y formatos admitidos de la arquitectura]
- [x] CHK013 ¿Son consistentes los requisitos de persistencia en backend con el requerimiento del storefront de no emitir llamadas adicionales a la API al cambiar de tema? [Consistencia, Spec §FR-004, Spec §FR-005] [Ref: Spec FR-004, FR-005 - Persistencia dual y entrega en un payload garantizan cero peticiones al cambiar tema]
- [x] CHK014 ¿Guardan consistencia mutua los escenarios de aceptación de User Story 3 con los requisitos de renderizado responsivo y ausencia de saltos visuales? [Consistencia, Spec §User Story 3, Spec §FR-007, Spec §FR-011] [Ref: Spec User Story 3, FR-007, FR-011 - Alineación total en cobertura cover/center, conmutación y CLS = 0]
- [x] CHK015 ¿Se alinean los nombres y responsabilidades de las entidades clave (`HeroThemeBackgrounds`, `StorefrontHeroPayload`) con el modelo de datos existente del storefront? [Consistencia, Spec §Key Entities] [Ref: Spec Key Entities - Define entidades alineadas a la configuración, medios y payload del storefront]

## 4. Calidad y Verificabilidad de Criterios de Aceptación (Acceptance Criteria & Measurability)

- [x] CHK016 ¿Es objetivamente medible el tiempo máximo de 60 segundos estipulado para la configuración y persistencia de fondos desde el panel de control? [Medibilidad, Spec §SC-001] [Ref: Spec SC-001 - Fija métrica objetiva de configuración y guardado en menos de 60 segundos]
- [x] CHK017 ¿Puede verificarse de manera unívoca mediante instrumentación en navegador el umbral de latencia (< 100 ms) en la conmutación visual de fondo? [Medibilidad, Spec §SC-002] [Ref: Spec SC-002 - Define umbral de latencia verificable de conmutación en menos de 100 ms]
- [x] CHK018 ¿Es medible y auditable el criterio de entrega de ambos recursos en exactamente una (1) petición HTTP sin llamadas secundarias por tema? [Medibilidad, Spec §SC-003] [Ref: Spec SC-003 - Establece entrega en 1 sola petición HTTP auditable por red]
- [x] CHK019 ¿Se define un procedimiento claro para certificar que el valor de Cumulative Layout Shift (CLS) es exactamente 0.00 en herramientas de medición estándar? [Medibilidad, Spec §SC-004] [Ref: Spec SC-004, FR-011 - Fija meta medible y auditable de CLS = 0.00 en mediciones de rendimiento]
- [x] CHK020 ¿Es empíricamente verificable el 100% de efectividad del fallback visual garantizando contraste >= 4.5:1 ante cualquier imagen o fallo de red? [Medibilidad, Spec §SC-006] [Ref: Spec SC-006 - Exige verificación empírica de contraste >= 4.5:1 en 100% de sesiones con fallback]
- [x] CHK021 ¿Están todos los escenarios de aceptación redactados en formato estructurado (Given-When-Then) con entradas y salidas observables sin depender de código? [Aceptación, Spec §User Story 1, 2, 3, 4] [Ref: Spec User Story 1, 2, 3, 4 - Todos los escenarios usan Given-When-Then sin detalles de código]

## 5. Cobertura de Escenarios y Casos de Borde (Scenario & Edge Case Coverage)

- [x] CHK022 ¿Se encuentran detallados los requisitos para el escenario de configuración asimétrica (imagen configurada únicamente en Dark o únicamente en Light)? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases - Detalla soporte para configuración asimétrica con fallback por tema]
- [x] CHK023 ¿Están contemplados los requisitos para conmutaciones de tema ultrarrápidas y sucesivas (prevención de condiciones de carrera y parpadeos visuales)? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases - Contempla conmutación rápida evitando carreras y parpadeos visuales]
- [x] CHK024 ¿Se especifican las reglas del sistema si una imagen previamente asignada como fondo es eliminada de la biblioteca de medios centralizada? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases - Especifica conmutación a imagen por defecto o fallback si se elimina el activo]
- [x] CHK025 ¿Se detallan los requisitos de renderizado inmediato con colores estructurales de base ante conexiones lentas mientras se descarga la imagen pesada? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases - Exige renderizado inmediato de color base en conexiones lentas]
- [x] CHK026 ¿Están cubiertos los flujos de rechazo inmediato y feedback al usuario cuando un archivo no supera las validaciones de extensión o tamaño? [Cobertura, Spec §User Story 1] [Ref: Spec User Story 1 - Scenario 5 - Cubre rechazo inmediato y mensaje descriptivo ante archivos inválidos]

## 6. Resiliencia, Seguridad y Arquitectura (Non-Functional Quality Gate)

- [x] CHK027 ¿Se especifican los requisitos de rechazo categórico de archivos políglotas o con scripts incrustados de acuerdo a los principios constitucionales de seguridad? [Seguridad, Spec §FR-003, Constitución §IV] [Ref: Spec FR-003, User Story 1 - Scenario 5 - Exige sanitización estricta de SVG y rechazo categórico de archivos políglotas]
- [x] CHK028 ¿Están documentados los requisitos de desacoplamiento entre el almacenamiento físico de binarios en Cloudinary y la persistencia de metadatos en base de datos? [Arquitectura, Spec §Key Entities, Constitución §IV] [Ref: Spec Key Entities, FR-004 - Documenta persistencia exclusiva de referencias y URLs desacopladas del almacenamiento]
- [x] CHK029 ¿Se exige cobertura de pruebas automatizadas a nivel unitario y de integración para validar el contrato del endpoint y la alternancia de temas? [Calidad, Spec §FR-012, Spec §SC-007] [Ref: Spec FR-012, SC-007 - Exige pruebas unitarias y de integración en backend y frontend]
- [x] CHK030 ¿Se especifica si la conmutación entre fondos debe incorporar una transición gradual de opacidad o conmutación síncrona sin retardo? [Claridad, Brecha/Gap] [Ref: Spec FR-008, User Story 3 - Scenario 2 - Fija transición gradual crossfade de 300 ms con fallback a 0 ms por prefers-reduced-motion]

## 7. Dependencias y Supuestos (Dependencies & Assumptions)

- [x] CHK031 ¿Está formalizado el supuesto de que el selector global de temas gobierna el atributo `data-theme` en la etiqueta raíz `<html>`? [Supuesto, Spec §Assumptions] [Ref: Spec Assumptions - Formaliza gobernanza del atributo data-theme en la etiqueta raíz html]
- [x] CHK032 ¿Se encuentran explícitamente documentadas las dependencias con el módulo de administración Storefront (`/admin/storefront`) y la biblioteca multimedia? [Dependencia, Spec §Assumptions] [Ref: Spec Assumptions - Documenta dependencia con /admin/storefront y zaven.media_assets/Cloudinary]
- [x] CHK033 ¿Están especificadas la procedencia y el formato de las imágenes por defecto del sistema (estáticos optimizados provistos en repositorio/CDN)? [Supuesto, Spec §Assumptions] [Ref: Spec Assumptions - Especifica procedencia como activos estáticos inmutables en repositorio/CDN]

---

## Notes

- Marque los ítems con `[x]` únicamente después de que el revisor de QA confirme que la redacción del requisito satisface el criterio de calidad.
- Deje los ítems desmarcados `[ ]` cuando un requisito aún requiera clarificación, corrección o consenso del equipo.
- El comando `/speckit-implement` toma el estado de estas compuertas como referencia de completitud de requisitos y no modifica los marcadores.
- Los ítems están numerados secuencialmente desde CHK001 hasta CHK033 para facilitar su trazabilidad en revisiones de diseño y pull requests.

## Hallazgos de Auditoría - 2026-11-16T10:15:18-05:00

### 1. CHK003 - Restricciones dimensionales delegadas sin especificación cuantitativa
- **Clasificación**: Bloqueante
- **Estado**: Subsanado (2026-11-16)
- **Ubicación corregida**: `spec.md` (§FR-003, §SC-005, §Clarifications)
- **Razón concisa**: La especificación validaba tipos MIME y tamaño máximo (10 MB), pero delegaba las restricciones dimensionales ("establecidas en el proyecto") sin cuantificar resolución máxima en píxeles (ancho x alto), límite en megapíxeles (MP) ni resolución recomendada para el HERO.
- **Acción correctiva implementada**: Se modificó `FR-003` y `SC-005` incorporando límites cuantitativos duros según ADR-0007 (máximo 8192×8192 px, 32 MP, 10 MB) y fijando la resolución recomendada de 1920×1080 px (16:9).

### 2. CHK027 - Omisión de blindaje contra archivos políglotas y scripts incrustados en SVG
- **Clasificación**: Bloqueante
- **Estado**: Subsanado (2026-11-16)
- **Ubicación corregida**: `spec.md` (§FR-003, §User Story 1 - Scenario 5, §Clarifications)
- **Razón concisa**: Se admitía el formato vectorial `image/svg+xml` sin especificar requisitos obligatorios de rechazo de archivos políglotas ni sanitización de scripts incrustados (`<script>`, manejadores de eventos en línea), contraviniendo el principio constitucional de seguridad (Constitución §IV).
- **Acción correctiva implementada**: Se incorporó en `FR-003` y en el escenario 5 de User Story 1 la desinfección estricta obligatoria de SVG (stripping de `<script>`, `on*`, `<foreignObject>`, referencias externas) y el rechazo categórico atómico de archivos políglotas.

### 3. CHK030 - Indefinición del mecanismo de conmutación visual (síncrona vs. transición gradual)
- **Clasificación**: Bloqueante
- **Estado**: Subsanado (2026-11-16)
- **Ubicación corregida**: `spec.md` (§FR-008, §User Story 3 - Scenario 2, §Edge Cases, §Clarifications)
- **Razón concisa**: La especificación exigía conmutación "inmediata y sin recargar la página" en < 100 ms, pero no definía si el cambio visual debía realizarse mediante reemplazo síncrono instantáneo o mediante una transición suave de opacidad (crossfade), lo que generaba ambigüedad técnica y riesgo de parpadeos visuales en el storefront.
- **Acción correctiva implementada**: Se formalizó en `FR-008`, User Story 3 y Edge Cases una transición gradual de fundido cruzado (crossfade de 300 ms) con precarga de activos, alternando a conmutación instantánea (0 ms) ante la preferencia `prefers-reduced-motion: reduce`.

## Hallazgos de Auditoría - 2026-11-16T10:28:49-05:00

- **Hallazgos Bloqueantes**: NINGUNO (33/33 ítems verificados y aprobados con evidencia explícita en `spec.md`).
- **Hallazgos Recomendados**: NINGUNO.
