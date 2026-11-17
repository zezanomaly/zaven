# Ficha Técnica Requirements Quality Checklist: Corrección y Gestión Dinámica

**Purpose**: Validación exhaustiva de la completitud, claridad, consistencia y verificabilidad de los requerimientos de la ficha técnica (colección de pertenencia, catálogos administrables, plantilla de cuidado y auditoría Criterio 8) previo a la fase de planificación y codificación.  
**Created**: 2026-11-01  
**Feature**: [spec.md](../spec.md)  
**Audience**: Desarrollador / Autor (Autoverificación de requisitos antes de implementar)  
**Depth Level**: Exhaustiva (Auditoría profunda: inmutabilidad, resiliencia ante fallos, contratos OpenAPI y no regresión)  

**Review Ownership**: This custom checklist is a reviewer-owned requirements-quality review artifact. Mark an item `[x]` only when the reviewer determines the requirements-quality criterion is satisfied.  
**Marker Semantics**: `[x]` means the criterion has been reviewed and satisfied for requirements quality. It does not mean implementation work is complete.  

---

## 1. Requirement Completeness: Colección de Pertenencia & Persistencia

- [x] CHK001 - ¿Están explícitamente definidos los nombres y formatos exactos de los campos del payload para la colección en la actualización parcial? [Completeness, Spec §FR-001] [Ref: §FR-001 - Define explícitamente la clave collection_id: integer en el payload de PATCH con soporte retrocompatible de collection_slug]
- [x] CHK002 - ¿Se especifica el comportamiento exacto del backend cuando se envía una colección inexistente o con formato de identificador inválido? [Completeness, Spec §FR-002] [Ref: §FR-002 - Especifica HTTP 404 (collection_not_found) ante inexistencia y HTTP 422 (invalid_collection_id) ante formato inválido]
- [x] CHK003 - ¿Está documentado si la consulta de detalle de producto retorna tanto el identificador numérico (`collection_id`) como el slug canónico (`collection_slug`) y título? [Clarity, Spec §FR-003] [Ref: §FR-003 - Especifica explícitamente el retorno de collection_id, collection_slug y título en GET /admin/v1/products/{code}]
- [x] CHK004 - ¿Se define formalmente la semántica de no alteración cuando el payload de actualización omite la clave de colección? [Completeness, Spec §FR-004, Spec §US1] [Ref: §FR-004 - Define que PATCH sin modificar la colección mantiene intacta la relación collection_id sin pasarla a nulo]
- [x] CHK005 - ¿Están definidos los requisitos de respuesta y códigos de estado HTTP ante fallos de integridad referencial de colección? [Coverage, Gap] [Ref: §FR-002 - Define códigos HTTP 404/422 y formato JSON canónico de error ante fallos de integridad de colección]

---

## 2. Requirement Completeness: Catálogos Dinámicos de Atributos

- [x] CHK006 - ¿Están detallados los atributos y restricciones de esquema para las cuatro entidades de catálogo (Categorías, Corte/Fit, Técnica de Impresión, Composición Textil)? [Completeness, Spec §FR-005, Spec §FR-006] [Ref: §FR-006 - Detalla atributos mínimos obligatorios y entidades clave para las 4 tablas de catálogo]
- [x] CHK007 - ¿Se especifican las reglas de unicidad (por código alfanumérico y denominación textual) para evitar registros duplicados en cada catálogo? [Completeness, Spec §FR-007, Spec §US3] [Ref: §FR-007 - Establece control de unicidad obligatorio y HTTP 409 para evitar duplicados por código o nombre]
- [x] CHK008 - ¿Está estipulado el mecanismo de baja lógica (`is_active = false`) en lugar de eliminación física destructiva para preservar relaciones históricas? [Consistency, Spec §FR-009, Spec §A-002] [Ref: §A-002 - Estipula conmutar a estado inactivo is_active=false en vez de DELETE físico para preservar trazabilidad]
- [x] CHK009 - ¿Se define cómo deben responder los formularios de edición de piezas existentes cuando la opción actualmente asignada ha sido marcada como inactiva en el catálogo? [Coverage, Edge Case, Spec §Edge Cases] [Ref: §Edge Cases - Define que opciones inactivas se renderizan con distintivo [Inactivo] y deshabilitadas para nuevas asignaciones]
- [x] CHK010 - ¿Están especificados los contratos API (métodos HTTP, rutas de consulta, creación y actualización) para la administración dinámica de los cuatro catálogos? [Completeness, Spec §FR-007] [Ref: §Contratos API - Especifica rutas REST completas, métodos HTTP, esquemas de payload y respuestas para los 4 catálogos]
- [x] CHK011 - ¿Se especifica el modelo de migración o normalización para datos históricos de Categoría y Composición Textil que antes no poseían tabla relacional? [Completeness, Gap, Spec §FR-010] [Ref: §Migración y Backfill - Detalla esquema DDL, semillas iniciales, mapeo de texto libre y verificación atómica]

---

## 3. Requirement Completeness: Plantilla Asistida de Lavado y Cuidado

- [x] CHK012 - ¿Está documentado el texto base exacto o estructura mínima de la plantilla inicial para evitar invenciones arbitrarias de cuidado? [Clarity, Spec §FR-011, Spec §A-003] [Ref: §A-003 - Documenta la estructura mínima de recomendaciones estándar de cuidado (lavado en frío, secado en sombra, planchado al revés, sin blanqueador)]
- [x] CHK013 - ¿Se delimita inequívocamente la condición de activación de la plantilla (solo en creación o cuando el valor persistido sea estrictamente nulo o vacío)? [Clarity, Spec §FR-012, Spec §US4] [Ref: §FR-012 - Delimita inserción únicamente ante campo sin datos previos (creación o valor nulo/vacío)]
- [x] CHK014 - ¿Está formalizada la regla de precedencia que prohíbe sobreescribir o concatenar la plantilla cuando ya existan instrucciones personalizadas en base de datos? [Consistency, Spec §FR-013, Spec §US4] [Ref: §FR-013 - Formaliza que si existen datos previos se despliega el texto almacenado sin sobreescribir ni concatenar la plantilla]
- [x] CHK015 - ¿Se contemplan requisitos de validación para longitud máxima (1.000 caracteres), saltos de línea y sanitización UTF-8? [Coverage, Spec §FR-014, Spec §Edge Cases] [Ref: §FR-014 - Establece límite de 1.000 caracteres UTF-8 y soporte de saltos de línea y viñetas sin truncamiento]
- [x] CHK016 - ¿Se especifica el comportamiento si el usuario borra intencionalmente el contenido de cuidado y guarda un texto vacío? [Edge Case, Spec §US4.4] [Ref: §US4.4 - Especifica que si el usuario borra el contenido se respeta el texto vacío sin reimponer la plantilla]

---

## 4. Requirement Completeness: Auditoría de Publicación (Criterio 8)

- [x] CHK017 - ¿Está definido de manera no ambigua qué constituye un "color activo" que requiera representación en la auditoría? [Clarity, Spec §FR-015, Spec §A-004] [Ref: §A-004 - Define color activo como aquel asociado a variantes con is_active = true]
- [x] CHK018 - ¿Se especifica la regla de validación cuando una pieza posee variantes en un solo color frente a múltiples colores? [Coverage, Spec §Edge Cases] [Ref: §Edge Cases - Especifica validación exacta para prendas de un solo color vs múltiples colores activos]
- [x] CHK019 - ¿Está documentado cómo debe tratarse una portada general (sin color asignado) cuando la pieza posee variantes con colores específicos? [Consistency, Spec §US2.4] [Ref: §US2.4 - Documenta que una portada genérica no aprueba el criterio cuando existen colores específicos activos]
- [x] CHK020 - ¿Se define la condición de atomicidad y degradación a `gallery` al designar una nueva portada para un color con portada preexistente? [Completeness, Spec §FR-017] [Ref: §FR-017 - Define persistencia atómica de la nueva portada y degradación a gallery de portadas previas del mismo color]
- [x] CHK021 - ¿Están armonizadas las condiciones de aprobación del Criterio 8 entre la función de integridad en PostgreSQL y la evaluación visual en el cliente? [Consistency, Spec §FR-016, Spec §FR-018] [Ref: §FR-018 - Armoniza idénticamente la regla entre cliente y zaven.product_publication_issues diferida al COMMIT con issue cover_image_missing_per_color]
- [x] CHK022 - ¿Se especifica el manejo de tipos y resolución de identificadores en el cliente tanto en modo conectado a API como en modo demostración (`DemoStorage`)? [Consistency, Spec §FR-019] [Ref: §FR-019 - Especifica consistencia de tipos e identificadores entre API y DemoStorage para prevenir falsos negativos]

---

## 5. Requirement Clarity & Precision

- [x] CHK023 - ¿Está claramente diferenciada la responsabilidad entre el rol `cover` por color y otros roles multimedia complementarios (`gallery`, `detail`)? [Clarity, Spec §US2.3, Spec §Key Entities] [Ref: §US2.3 - Diferencia taxativamente el rol cover respecto a roles complementarios como gallery y print_detail]
- [x] CHK024 - ¿Es precisa la regla de validación de gramaje textil y su relación de obligatoriedad con la composición textil? [Clarity, Spec §FR-010, Spec §Key Entities] [Ref: §FR-010 - Cuantifica rango de 1 a 1.000 g/m2 vía ck_products_fabric_weight_gsm_range y define obligatoriedad para publicación]
- [x] CHK025 - ¿Se encuentra libre de ambigüedades el criterio para determinar si una imagen asociada proviene de un activo multimedia válido en Cloudinary o almacenamiento central? [Clarity, Spec §US2.5] [Ref: §US2.5 - Define criterios técnicos de validez: storage_key no nulo, hash SHA-256 verificado y alt_text o decorativo]
- [x] CHK026 - ¿Están cuantitativamente definidos los límites de caracteres para códigos de catálogos, nombres y descripciones técnicas? [Clarity, Spec §FR-006, Spec §Edge Cases] [Ref: §FR-006 - Cuantifica longitudes exactas: code 2 a 30 caracteres bajo regex y name 1 a 100 caracteres]

---

## 6. Requirement Consistency & Non-Regression

- [x] CHK027 - ¿Son consistentes los estados de ciclo de vida del producto (`draft`, `published`, `archived`) con las reglas de publicación diferida al COMMIT? [Consistency, Constitution §I, Spec §Key Entities] [Ref: §Key Entities - Formaliza que la transición a published desencadena validaciones de integridad diferidas al COMMIT]
- [x] CHK028 - ¿Se garantiza que la actualización de datos generales no afecte ni reinicie los estados de verificación humana (`specs_verified_at`) ni las guías de tallas vinculadas? [Consistency, Spec §FR-004] [Ref: §FR-004 - Garantiza explícitamente que PATCH no altera ni reinicia specs_verified_at ni size_chart_id]
- [x] CHK029 - ¿Alinean los esquemas de transferencia de datos de FastAPI con las representaciones tipadas en TypeScript del frontend sin pérdida de campos? [Consistency, Spec §FR-001, Spec §FR-003, Spec §FR-019] [Ref: §FR-020 - Exige alineación campo por campo entre modelos Pydantic v2 de FastAPI e interfaces TypeScript del frontend]
- [x] CHK030 - ¿Existe coherencia total entre las pruebas de aceptación de cada User Story y los requerimientos funcionales correspondientes? [Traceability, Spec §US1..US4, Spec §FR-001..FR-019] [Ref: §US1..US4 - Coherencia total entre los escenarios de aceptación Given-When-Then y los requerimientos FR-001 a FR-020]

---

## 7. Scenario & Edge Case Coverage

- [x] CHK031 - ¿Están definidos los requisitos ante caídas temporales de red o indisponibilidad del servicio de catálogos al cargar la ficha técnica? [Coverage, Exception Flow, Spec §SC-006] [Ref: §Edge Cases - Define despliegue de banner de alerta con botón de reintento ante caídas de red o HTTP 5xx]
- [x] CHK032 - ¿Se contemplan requisitos de respuesta ante colisiones concurrentes al modificar portadas o asignar códigos duplicados en catálogos? [Coverage, Concurrency Flow, Spec §Edge Cases] [Ref: §Edge Cases - Contempla resolución de transición concurrente de portadas mediante restricciones atómicas y notificación de reemplazo]
- [x] CHK033 - ¿Están especificados los requisitos de despliegue de los 4 estados obligatorios de interfaz (loading, success, empty, error) en los nuevos selectores dinámicos? [Coverage, Constitution §Architecture] [Ref: §FR-008 - Especifica taxativamente los cuatro estados obligatorios: loading, success, empty y error en selectores dinámicos]
- [x] CHK034 - ¿Se definen los flujos de recuperación o reversión cuando falla la persistencia de una portada tras la carga de un archivo en Cloudinary? [Coverage, Recovery Flow, Gap] [Ref: §Edge Cases - Define flujo de compensación: preservación en media_assets, alerta visual no bloqueante y reintento sin huérfanos]

---

## 8. Measurability & Acceptance Criteria Quality

- [x] CHK035 - ¿Es objetivamente medible el criterio de éxito del 100% de persistencia en la conservación de colecciones (SC-001)? [Measurability, Spec §SC-001] [Ref: §SC-001 - Métrica cuantitativa del 100% verificable mediante pruebas de guardado y recarga]
- [x] CHK036 - ¿Puede verificarse de manera automatizada la ausencia de opciones estáticas en el frontend para los cuatro catálogos (SC-002)? [Measurability, Spec §SC-002] [Ref: §SC-002 - Objetivo cuantificado de 4/4 catálogos dinámicos con erradicación de opciones hardcodeadas]
- [x] CHK037 - ¿Cuenta el Criterio 8 de auditoría con un indicador de aprobación/rechazo binario e inequívoco cuantificable en pruebas de regresión (SC-005)? [Measurability, Spec §SC-005] [Ref: §SC-005 - Criterio binario e inequívoco cuantificado al 100% para aprobación o estado pendiente]
- [x] CHK038 - ¿Está estipulado el umbral máximo de latencia (<250 ms) para la consulta de catálogos y cálculo de auditoría en condiciones controladas (SC-006)? [Measurability, Spec §SC-006] [Ref: §SC-006 - Estipula explícitamente un umbral máximo de latencia inferior a 250 ms]

---

## 9. Constitutional & Architectural Compliance

- [x] CHK039 - ¿Están explícitamente formulados los requerimientos para que las restricciones de negocio críticas y unicidad residan en PostgreSQL y no solo en lógica cliente? [Compliance, Constitution §I] [Ref: §A-001 - Exige que PostgreSQL 16 aloje los catálogos aplicando llaves foráneas y restricciones de integridad]
- [x] CHK040 - ¿Se especifica la inmutabilidad de Value Objects mediante modelos Pydantic congelados (`frozen=True`) en la capa backend de FastAPI? [Compliance, Constitution §I] [Ref: §FR-020 - Exige modelos Pydantic v2 congelados frozen=True para todos los Value Objects en FastAPI]
- [x] CHK041 - ¿Se contemplan requisitos de accesibilidad WCAG 2.1 AA (área táctil mínima 44px, `:focus-visible`, soporte de alto contraste y lectores de pantalla) para los nuevos componentes de administración de catálogos? [Compliance, Constitution §Architecture] [Ref: §A-005 - Contempla área táctil mínima de 44x44px, :focus-visible y atributos ARIA bajo WCAG 2.1 AA]
- [x] CHK042 - ¿Se preserva la regla constitucional de no almacenar binarios de imágenes en PostgreSQL, conservando únicamente identificadores y metadatos de Cloudinary? [Compliance, Constitution §Architecture] [Ref: §FR-017 - Prohíbe estrictamente el almacenamiento de binarios de imágenes en base de datos, restringiendo a metadatos]

---

## Notes

- Cada ítem representa una prueba unitaria sobre la redacción y calidad de los requerimientos en `spec.md`, no una verificación del código ejecutable.
- Marque `[x]` únicamente cuando la evaluación confirme que el requisito correspondiente está completamente definido, claro, consistente y sin ambigüedades.
- Los ítems identificados con `[Gap]` señalan requerimientos faltantes que deben incorporarse o resolverse en la especificación o en el plan de arquitectura (`/speckit-plan`).
- El comando `/speckit-implement` interpretará esta lista como puerta de calidad antes de considerar completada la implementación.

---

## Hallazgos de Auditoría - 2026-11-01T10:49:47-05:00

### Bloqueantes
- Ninguno. Todos los requerimientos bloqueantes previamente identificados (CHK001, CHK010, CHK011, CHK021) han sido incorporados con precisión contractual en `spec.md`.

### Recomendados
- Ninguno. Todos los criterios recomendados de calidad de requisitos, casos de borde, contratos OpenAPI/TypeScript, accesibilidad y gobernanza arquitectónica han quedado explícitamente documentados y justificados con evidencia directa.
