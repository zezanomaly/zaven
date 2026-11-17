# Release Gate Checklist: Panel Administrador ZAVEN

**Purpose**: Validar la exhaustividad, claridad, consistencia y rigor normativo de los requisitos de la especificación antes de iniciar la planificación técnica y la implementación.
**Created**: 2026-10-26
**Feature**: [spec.md](../spec.md)

**Note**: Esta lista de verificación personalizada fue generada por el comando `/speckit-checklist` a partir del contexto del dominio, la constitución de ZAVEN y la especificación funcional activa.
**Review Ownership**: Este artefacto de revisión de calidad de requisitos pertenece al revisor técnico / QA. Marque un elemento con `[x]` únicamente cuando el revisor determine que el criterio de calidad del requerimiento está satisfecho en la documentación.
**Marker Semantics**: `[x]` indica que el criterio de calidad y completitud de la especificación ha sido revisado y aprobado. NO significa que el código o la implementación estén completados.

## 1. Completitud de Requisitos Funcionales

- [x] CHK001 ¿Están completamente documentados los requisitos del flujo de autenticación con Google Identity Services y el mecanismo de respaldo para modo desarrollo? [Completeness, Spec §FR-001] [Ref: §FR-001 y §US-1 - Flujo OIDC y token manual documentados]
- [x] CHK002 ¿Se especifican todos los campos y criterios obligatorios exigidos para dar de alta una colección en sus cuatro estados operativos (`draft`, `upcoming`, `published`, `archived`)? [Completeness, Spec §FR-005] [Ref: §FR-005 y §US-3 - Campos y criterios de 4 estados especificados]
- [x] CHK003 ¿Están detallados exhaustivamente en la especificación los requisitos funcionales evaluados en el checklist previo a la publicación de una prenda? [Completeness, Spec §FR-009] [Ref: §FR-009 y §US-5 - 9 requisitos de publicación detallados]
- [x] CHK004 ¿Se documentan los 4 motivos permitidos de movimiento de inventario (`initial_stock`, `restock`, `adjustment`, `write_off`) y la obligatoriedad del campo de justificación? [Completeness, Spec §FR-011] [Ref: §FR-011 y §US-6 - 4 motivos y obligatoriedad de justificación definidos]
- [x] CHK005 ¿Están definidas todas las columnas y metadatos exportables en la lista de lanzamiento de interesados para campañas comerciales? [Completeness, Spec §FR-013] [Ref: §FR-013 y §US-7 - 5 columnas exactas ordenadas y obligatoriedad definidas]
- [x] CHK006 ¿Se especifica la lista completa de tablas, actores y eventos que deben ser consultables en la bitácora de auditoría histórica? [Completeness, Spec §FR-015] [Ref: §FR-015 y §US-8 - 10 tablas auditables, actores y operaciones INSERT/UPDATE/DELETE especificados]

## 2. Claridad, Precisión y Ausencia de Ambigüedades

- [x] CHK007 ¿Está cuantificado y formalizado el patrón exacto de derivación del SKU (`ZVN-{PIEZA}-{COLOR}-{TALLA}`) para evitar interpretaciones libres en su generación? [Clarity, Spec §FR-007] [Ref: §FR-007 y §US-4 - Patrón formal ZVN-{PIEZA}-{COLOR}-{TALLA} inmutable]
- [x] CHK008 ¿Se define con precisión inequívoca el mecanismo de neutralización de inyección de fórmulas CSV para los caracteres de riesgo (`=`, `+`, `-`, `@`)? [Clarity, Spec §FR-013] [Ref: §FR-013, §US-7 y §Edge Cases - Escape con apóstrofe para =, +, -, @]
- [x] CHK009 ¿Está formalizado con exactitud cómo debe estructurarse la respuesta ante un error HTTP 422 `publication_requirements_not_met` para desglosar los faltantes? [Clarity, Spec §FR-010] [Ref: §FR-010 y §US-5 - Esquema JSON error.details.missing y ejemplo canónico formalizados]
- [x] CHK010 ¿Se especifica sin ambigüedades qué campos personales exactos deben ser enmascarados en la pantalla de auditoría y bajo qué formato visual? [Clarity, Spec §FR-015] [Ref: §FR-015 y §Clarifications - Enmascaramiento semántico para correos, nombres y tokens]
- [x] CHK011 ¿Está definido con claridad el comportamiento de expiración de sesión y el criterio de limpieza y custodia exclusiva en `sessionStorage`? [Clarity, Spec §FR-002] [Ref: §FR-002, §US-1 y §Edge Cases - Purga y custodia exclusiva en sessionStorage]

## 3. Consistencia y Alineación de Dominio

- [x] CHK012 ¿Son consistentes los estados de colección descritos en la narrativa de usuario con los estados enumerados en las entidades clave? [Consistency, Spec §US-3 vs §Key Entities] [Ref: §FR-005, §US-3 y §Key Entities - Consistencia 1:1 en estados de colección]
- [x] CHK013 ¿Existe alineación estricta entre la regla de inventario de solo inserción de movimientos y la prohibición de edición manual directa en la interfaz? [Consistency, Spec §FR-011 vs §US-6] [Ref: §FR-011 y §US-6 - Alineación estricta de solo inserción de movimientos]
- [x] CHK014 ¿Coinciden los requisitos de atributos obligatorios de producto para publicación entre el checklist preventivo y las reglas de integridad del catálogo? [Consistency, Spec §FR-009 vs §US-5] [Ref: §FR-009 y §US-5 - Coincidencia exacta de requisitos de publicación]
- [x] CHK015 ¿Se mantiene coherencia entre la sincronización de pestañas por URL y la preservación del estado de filtros en el catálogo de piezas? [Consistency, Spec §FR-006] [Ref: §FR-006 y §US-4 - Sincronización de pestañas por URL y filtros]

## 4. Medibilidad de Criterios de Aceptación y Éxito

- [x] CHK016 ¿El criterio de éxito de respuesta ante errores de publicación en menos de 500 ms es objetivamente medible e independiente de la tecnología? [Measurability, Spec §SC-002] [Ref: §SC-002 - Métrica < 500 ms y 100% de intercepción verificable]
- [x] CHK017 ¿Se puede verificar objetivamente el cumplimiento del tiempo máximo de carga e interacción inicial inferior a 3 segundos? [Measurability, Spec §SC-001] [Ref: §SC-001 - Métrica < 3 s desde carga inicial medible]
- [x] CHK018 ¿Es verificable de forma unívoca el criterio de cero alteraciones no auditadas en los saldos de existencias? [Measurability, Spec §SC-003] [Ref: §SC-003 - Métrica binaria de cero alteraciones no auditadas]
- [x] CHK019 ¿Están definidos umbrales cuantitativos específicos para las alertas de inventario crítico en el tablero de control? [Clarity, Spec §FR-004] [Ref: §FR-004 y §Clarifications - Umbral dinámico low_stock_threshold o 5 por defecto]

## 5. Cobertura de Escenarios y Casos de Borde

- [x] CHK020 ¿Están definidos los requisitos de interfaz para el escenario de expiración de sesión mientras el operador tiene un formulario abierto con cambios no guardados? [Coverage, Edge Cases] [Ref: §Edge Cases y §Clarifications - Modal dialog in-situ para 401 en formulario abierto]
- [x] CHK021 ¿Se especifican los requisitos de comportamiento cuando dos operadores intentan descontar simultáneamente la última unidad de stock (concurrencia)? [Coverage, Edge Cases] [Ref: §Edge Cases - Manejo de concurrencia con 409 y actualización de saldo]
- [x] CHK022 ¿Están definidos los requisitos de validación cuando se añade una nueva variante de talla que carece de medidas en la tabla de tallas activa? [Coverage, Edge Cases] [Ref: §Edge Cases - Rechazo y alerta visual ante tallas sin medidas]
- [x] CHK023 ¿Se contemplan requisitos específicos para el manejo de colecciones archivadas y su impacto en las piezas vinculadas? [Coverage, Spec §FR-005] [Ref: §FR-005 y §Clarifications - Piezas señaladas como no disponibles comercialmente]
- [x] CHK024 ¿Están especificados los requisitos para estados de carga, ausencia de datos (estados vacíos) y fallos de conectividad en todas las 8 pantallas? [Coverage, Spec §US-4] [Ref: §FR-019 - Matriz exhaustiva de carga, vacío y error para las 8 pantallas]

## 6. Requisitos No Funcionales, Seguridad y Gobernanza

- [x] CHK025 ¿Están especificados formalmente los criterios de accesibilidad WCAG 2.1 AA (contraste, foco visible, diálogos `<dialog>`, áreas táctiles ≥ 44px)? [Completeness, Spec §FR-017] [Ref: §FR-017 y §SC-006 - Criterios WCAG 2.1 AA, dialog, foco y 44px definidos]
- [x] CHK026 ¿Se definen los requisitos de protección legal de datos personales (Habeas Data - Ley 1581 de Colombia) en el flujo de anonimización irreversible? [Completeness, Spec §FR-014] [Ref: §FR-014, §US-7 y §A-005 - Cumplimiento Ley 1581 y anonimización irreversible]
- [x] CHK027 ¿Están especificadas las restricciones de seguridad contra indexación pública (`<meta name="robots" content="noindex, nofollow">`) y prevención de XSS? [Completeness, Spec §FR-018] [Ref: §FR-018 - Directiva robots noindex, nofollow y escape XSS]
- [x] CHK028 ¿Están definidos los tokens de diseño y directrices de lenguaje visual de ZAVEN (Asfalto `#111110`, Marfil `#F3EEE5`, Naranja `#F4511E`, Montserrat 700/300) sin valores arbitrarios? [Completeness, Spec §FR-016] [Ref: §FR-016 - Tokens Asfalto, Marfil, Naranja y Montserrat sin arbitrariedad]
- [x] CHK029 ¿Se especifica el respeto a las preferencias de usuario del sistema operativo relativas a reducción de movimiento (`prefers-reduced-motion`)? [Completeness, Spec §FR-017] [Ref: §FR-017 - Respeto a preferencia prefers-reduced-motion]

## 7. Modo Demostración y Dependencias de Integración

- [x] CHK030 ¿Están especificados los requisitos de fidelidad de datos ficticios del Modo Demostración para reproducir fielmente los códigos de error 409 y 422? [Completeness, Spec §FR-003] [Ref: §FR-003 y §Clarifications - Dataset semilla que reproduce casos 409 y 422]
- [x] CHK031 ¿Se define la independencia y aislamiento del almacenamiento en `sessionStorage` entre el Modo Demostración y las sesiones con backend real? [Coverage, Spec §FR-002, §FR-003] [Ref: §FR-002 y §FR-003 - Espacios de nombres zaven_session_* y zaven_demo_* aislados en sessionStorage]
- [x] CHK032 ¿Están establecidos los supuestos de infraestructura y las fronteras de integración externa para almacenamiento de recursos multimedia? [Dependencies, Spec §A-003] [Ref: §A-003 y §Key Entities - Almacenamiento externo S3/R2 y registro de storage_key]

---

## Notes

- Marque los elementos `[x]` únicamente después de que la revisión confirme que el criterio de calidad del requerimiento está satisfecho en `spec.md`.
- Mantenga los elementos desmarcados mientras requieran aclaración, corrección o evaluación editorial.
- El comando `/speckit-implement` lee el estado de estas casillas como compuerta de paso y no debe modificar sus marcadores.
