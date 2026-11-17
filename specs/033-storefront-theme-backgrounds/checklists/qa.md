# QA Requirements Quality Gate Checklist: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Purpose**: Compuerta formal de aseguramiento de calidad y rigor de especificación (Quality Gate) para evaluar completitud, claridad, consistencia, medibilidad, seguridad y no regresión de los requisitos de gestión de fondos por tema en los módulos del Storefront antes de la fase de planificación técnica e implementación.  
**Created**: 2026-11-16  
**Feature**: [spec.md](../spec.md)  
**Target Audience**: Revisores de Arquitectura, Tech Leads & Control de Calidad (QA)  
**Rigor Level**: Exhaustivo / Formal Quality Gate  

**Note**: Esta lista personalizada de chequeo es generada por el comando `/speckit-checklist` a partir del contexto del feature y las directrices de la Constitución de ZAVEN.  
**Review Ownership**: Este artefacto pertenece al revisor/QA para auditar la calidad de la redacción de los requisitos. Marque un ítem con `[x]` únicamente cuando determine que el criterio de calidad del requisito ha sido satisfecho en la especificación.  
**Marker Semantics**: `[x]` significa que el requisito está completamente redactado, es inequívoco, consistente y verificable. NO significa que el código o la implementación estén terminados.

---

## 1. Completitud de Requisitos (Requirement Completeness)

- [x] CHK001 ¿Están explícitamente enumerados los seis módulos del Storefront (Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ, CTA Final) sobre los que aplica la administración de fondos por tema? [Completitud, Spec §FR-001] [Ref: Spec FR-001 - Enumera explícitamente los seis módulos: Tagline Reveal, Beneficios, Cómo Funciona, Prueba Social, FAQ y CTA Final]
- [x] CHK002 ¿Se definen con exhaustividad los dos controles independientes (Tema Claro y Tema Oscuro) requeridos para cada uno de los seis módulos en la interfaz administrativa? [Completitud, Spec §FR-002] [Ref: Spec FR-002 - Define dos bloques de control individualizados para Tema Claro y Tema Oscuro en cada módulo]
- [x] CHK003 ¿Se encuentran documentadas todas las operaciones esenciales del selector administrativo (cargar archivo local, asignar URL, previsualizar en vivo, reemplazar y eliminar/restablecer)? [Completitud, Spec §FR-003] [Ref: Spec FR-003 - Documenta las cinco operaciones: cargar archivo, especificar URL, previsualizar, reemplazar y eliminar/restablecer]
- [x] CHK004 ¿Están completamente especificados los campos de datos opcionales (`background_image_light` y `background_image_dark`) para cada uno de los seis esquemas de configuración en el backend? [Completitud, Spec §FR-004] [Ref: Spec FR-004 - Especifica campos opcionales background_image_light y dark de tipo MediaRef | None en los seis esquemas SettingsIn]
- [x] CHK005 ¿Se detallan con claridad los formatos MIME permitidos (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) y las restricciones dimensionales y de peso para la carga directa? [Completitud, Spec §FR-006] [Ref: Spec FR-006 - Detalla formatos MIME permitidos, peso <= 10 MB y límites dimensionales 8192x8192 px / 32 MP]
- [x] CHK006 ¿Están especificados los requisitos de entrega concurrente de las URLs de ambos temas en el contrato de respuesta de la API pública del Storefront en una sola petición? [Completitud, Spec §FR-008] [Ref: Spec FR-008 - Exige que GET /v1/storefront exponga concurrentemente las URLs de fondo claro y oscuro en una sola carga útil]
- [x] CHK007 ¿Se definen de manera completa las tres subcapas visuales requeridas en cada componente del Storefront (capa fondo claro, capa fondo oscuro y capa scrim de atenuación)? [Completitud, Spec §FR-009] [Ref: Spec FR-009 - Define capas adaptativas duales (--light, --dark) y capa atenuadora scrim overlay en los seis componentes]

## 2. Claridad y Precisión de Requisitos (Requirement Clarity)

- [x] CHK008 ¿Está precisada sin ambigüedades la regla de conmutación visual en tiempo de ejecución gobernada por el atributo `data-theme` en `<html>` sin recargar la página? [Claridad, Spec §FR-010] [Ref: Spec FR-010 - Precisa control de visibilidad y opacidad gobernado por atributo data-theme en html en tiempo de ejecución]
- [x] CHK009 ¿Se cuantifica con exactitud temporal la duración del fundido cruzado (*crossfade* de 300 ms) y la excepción inmediata (0 ms) ante `prefers-reduced-motion: reduce`? [Claridad, Spec §FR-010] [Ref: Spec FR-010 - Cuantifica crossfade a 300 ms y transición inmediata a 0 ms ante prefers-reduced-motion: reduce]
- [x] CHK010 ¿Está definido con precisión técnica el ajuste espacial de los fondos (`background-size: cover; background-position: center;`) para evitar desbordes o deformaciones en diferentes resoluciones? [Claridad, Spec §User Story 2, Spec §Edge Cases] [Ref: Spec Edge Cases - Fija position: absolute; inset: 0; background-size: cover; background-position: center; para contención visual]
- [x] CHK011 ¿Se define con exactitud el comportamiento ante un fondo no configurado (heredar color estructural base del tema activo) distinguiéndolo del caso de Hero que usa imágenes fijas del repositorio? [Claridad, Spec §FR-011, Spec §Assumptions] [Ref: Spec Assumptions - Define preservación de color estructural base distinguiéndolo del respaldo WebP obligatorio de HERO]
- [x] CHK012 ¿Está delimitada la política de sanitización estricta de SVG suprimiendo `<script>`, `<foreignObject>` y manejadores en línea `on*`? [Claridad, Spec §FR-006] [Ref: Spec FR-006 - Fija supresión obligatoria de script, foreignObject y manejadores on* en archivos SVG]

## 3. Consistencia y Coherencia de Requisitos (Requirement Consistency)

- [x] CHK013 ¿Existe coherencia total entre los límites de carga directa definidos en la especificación (máx. 10 MB) y las restricciones constitucionales de descompresión multimedia de ADR-0007? [Consistencia, Spec §FR-006, Constitución §IV] [Ref: Spec FR-006 - Alinea límite de subida directa <= 10 MB (10,485,760 bytes) y dimensiones con ADR-0007]
- [x] CHK014 ¿Guardan consistencia los tipos de datos Pydantic `MediaRef | None` y su inmutabilidad (`frozen=True`, `extra="forbid"`) con el principio constitucional de integridad de esquemas administrativos? [Consistencia, Spec §FR-004, Constitución §I, §III] [Ref: Spec FR-004 - Exige tipo MediaRef | None bajo modelos Pydantic inmutables con frozen=True y extra='forbid']
- [x] CHK015 ¿Son consistentes los requisitos de entrega unificada en la API pública con el requerimiento de navegación instantánea que prohíbe emitir peticiones adicionales de red al conmutar temas? [Consistencia, Spec §FR-008, Spec §User Story 3] [Ref: Spec FR-008 - Entrega concurrente en payload público garantiza conmutación instantánea sin peticiones de red adicionales]
- [x] CHK016 ¿Se alinea la arquitectura del selector de fondos en los seis módulos con la implementación previa de Hero para evitar duplicación de componentes de interfaz? [Consistencia, Spec §FR-005, Spec §Assumptions] [Ref: Spec FR-005 - Prescribe reutilización de HeroBackgroundSelector.astro o análogo evitando duplicar componentes]
- [x] CHK017 ¿Existe alineación entre la exigencia de cero efectos colaterales entre módulos y el aislamiento transaccional por clave de sección en `zaven.storefront_settings`? [Consistencia, Spec §FR-007, Spec §SC-003] [Ref: Spec FR-007 - Establece persistencia atómica aislada en draft_payload de zaven.storefront_settings por sección]

## 4. Calidad y Verificabilidad de Criterios de Aceptación (Acceptance Criteria & Measurability)

- [x] CHK018 ¿Es objetivamente medible el criterio de que el 100% de los seis módulos permitan gestionar fondos de manera autónoma sin errores de persistencia? [Medibilidad, Spec §SC-001, Spec §SC-002] [Ref: Spec SC-001 - Fija métrica del 100% de módulos operativos y recuperación íntegra tras recargas en SC-002]
- [x] CHK019 ¿Se establece un método auditable y medible para certificar que la variación de diseño acumulado (Cumulative Layout Shift - CLS) se mantiene estrictamente en 0.00? [Medibilidad, Spec §SC-006] [Ref: Spec SC-006 - Cuantifica estrictamente que la métrica de Cumulative Layout Shift debe ser 0 durante carga y cambio de tema]
- [x] CHK020 ¿Puede verificarse de forma empírica que el contraste tipográfico sobre las imágenes de fondo cumple con el estándar WCAG 2.1 AA (mínimo 4.5:1 para texto normal y 3:1 para texto grande)? [Medibilidad, Spec §SC-007, Spec §FR-009] [Ref: Spec FR-009, Spec SC-007 - Fija contraste mínimo de 4.5:1 para texto normal y 3.0:1 para elementos interactivos según WCAG 2.1 AA]
- [x] CHK021 ¿Es verificable sin ambigüedades la métrica de transición visual completada en 300 ms en condiciones normales y en 0 ms con reducción de movimiento? [Medibilidad, Spec §SC-005] [Ref: Spec SC-005 - Define métrica verificable de transición en 300 ms y 0 ms bajo prefers-reduced-motion]
- [x] CHK022 ¿Están todos los escenarios de aceptación redactados en formato estructurado `Given-When-Then` con estados observables independientes de la implementación? [Aceptación, Spec §User Stories 1-5] [Ref: Spec User Stories 1-5 - Los 19 escenarios de aceptación emplean la estructura formal Given-When-Then]

## 5. Cobertura de Escenarios y Casos de Borde (Scenario & Edge Case Coverage)

- [x] CHK023 ¿Se definen los requisitos de respuesta y fallback visual cuando un módulo tiene asignada una imagen para un tema pero el otro tema queda sin configurar (configuración asimétrica)? [Cobertura, Spec §User Story 4, Spec §Edge Cases] [Ref: Spec User Story 4 - Scenario 1 - Define comportamiento ante configuración asimétrica aplicando fondo de respaldo]
- [x] CHK024 ¿Están especificados los requisitos de comportamiento ante conmutaciones repetitivas y de alta frecuencia del selector de tema para evitar parpadeos visuales o carreras de estado? [Cobertura, Spec §User Story 3, Spec §Edge Cases] [Ref: Spec User Story 3 - Scenario 3 - Regula alternancia rápida encadenando transiciones sin parpadeos ni carreras]
- [x] CHK025 ¿Se documenta el flujo de excepción cuando una URL remota de imagen resulta inaccesible, devuelve error 404/500 o sufre lentitud extrema de red? [Cobertura, Spec §User Story 4, Spec §FR-011] [Ref: Spec User Story 4 - Scenario 2 - Documenta flujo de respaldo determinista ante URL inaccesible o error de red]
- [x] CHK026 ¿Se definen los requisitos de validación y rechazo atómico ante archivos que sobrepasen el tamaño máximo, excedan 8192×8192 px o contengan cargas políglotas? [Cobertura, Spec §FR-006, Spec §Edge Cases] [Ref: Spec Edge Cases - Establece rechazo con mensaje explícito ante exceso de peso, dimensiones o políglotas]
- [x] CHK027 ¿Están contemplados los requisitos de control de concurrencia optimista (`revision_id` UUID) ante intentos de edición simultánea por múltiples operadores? [Cobertura, Spec §Edge Cases, Constitución §III] [Ref: Spec Edge Cases - Contempla concurrencia optimista vía revision_id (UUID) retornando HTTP 409]
- [x] CHK028 ¿Se definen los requisitos de adaptación responsiva del fondo en módulos con contenidos de altura variable en dispositivos móviles? [Cobertura, Spec §Edge Cases] [Ref: Spec Edge Cases - Define adaptación automática a altura dinámica en móviles con position: absolute; inset: 0]

## 6. Resiliencia, Seguridad y No Regresión Arquitectónica (Non-Functional Quality Gate)

- [x] CHK029 ¿Se exige de manera explícita y auditable la no regresión funcional y visual sobre el módulo HERO preexistente? [No Regresión, Spec §FR-013, Spec §SC-004] [Ref: Spec FR-013 - Exige preservar al 100% la persistencia y apariencia del módulo HERO sin regresiones]
- [x] CHK030 ¿Se especifican las directrices de no interferencia con las animaciones existentes (scroll-driven animations en Tagline Reveal, carruseles en Beneficios/Prueba Social, acordiones en FAQ)? [No Regresión, Spec §FR-012] [Ref: Spec FR-012 - Prohíbe alterar animaciones scroll-driven, disposición o comportamiento funcional interno]
- [x] CHK031 ¿Se contemplan los requisitos de auditoría previa de publicación (*Preflight Audit*) para registrar formalmente los *diffs* de los campos de fondo modificados? [Gobernanza, Spec §User Story 5, Spec §Key Entities] [Ref: Spec User Story 5 - Scenario 1 - Contempla cálculo de diffs en Preflight Audit reconociendo cambios en fondos]
- [x] CHK032 ¿Se exige cobertura integral de pruebas automatizadas (pruebas unitarias y de integración en backend y frontend) certificando el contrato y la alternancia de temas? [Calidad, Spec §FR-014, Spec §SC-008] [Ref: Spec FR-014 - Exige pruebas unitarias y de integración en backend (pytest) y frontend (vitest)]

---

## Notes

- Mark items `[x]` only after review confirms the requirement-quality criterion is satisfied.
- Leave items unchecked when they still require clarification, correction, or reviewer evaluation.
- `/speckit-implement` reads checklist checkbox state as a gate and must not modify markers.
- `checklists/requirements.md` has a separate built-in lifecycle maintained by `/speckit-specify` and `/speckit-clarify`.
- Add comments or findings inline as reviews proceed.
- Items are numbered sequentially (CHK001 a CHK032) for easy reference and traceability.

---

## Hallazgos de Auditoría - 2026-11-16T19:07:14-05:00

### Estado de Hallazgos

- **CHK020** [SUBSANADO en sesión de clarificación]: Incorporados ratios numéricos de contraste 4.5:1 (texto estándar) y 3.0:1 (texto grande y componentes interactivos) en `spec.md` (§FR-009 y §SC-007).
- **Hallazgos pendientes**: NINGUNO. 32/32 ítems satisfechos.
