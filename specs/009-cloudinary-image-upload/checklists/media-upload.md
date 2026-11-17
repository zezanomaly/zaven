# Media Upload & Cloud Integration Checklist: Integración de Cloudinary para Carga de Imágenes

**Purpose**: Validar la completitud, claridad, consistencia y verificabilidad de los requisitos funcionales, de seguridad, accesibilidad y experiencia de usuario para la carga y gestión de activos multimedia antes de la aprobación técnica de la arquitectura y el código.
**Created**: 2026-10-28
**Feature**: [spec.md](../spec.md)

**Note**: Esta checklist personalizada evalúa la calidad y rigor de la especificación técnica de requisitos ("Unit Tests for English"). No verifica la ejecución del código ni sustituye los planes de prueba.
**Review Ownership**: Este artefacto pertenece al revisor técnico (Peer Reviewer / Tech Lead). Marcar un ítem como `[x]` únicamente cuando el revisor certifique que el criterio de calidad del requisito está completamente satisfecho y sin ambigüedades en la documentación.
**Marker Semantics**: `[x]` significa que el requisito ha sido redactado con precisión, sin vacíos ni contradicciones. No indica que la tarea de implementación esté finalizada.

---

## 1. Completitud de Requisitos de API y Almacenamiento Cloud

- [x] CHK001 - ¿Está explícitamente especificado el endpoint de backend, su método HTTP (`POST /admin/v1/media/upload`) y el tipo de contenido admitido (`multipart/form-data`)? [Completitud, Spec §FR-001]  [Ref: §FR-001 - Especifica explícitamente el endpoint POST /admin/v1/media/upload y el tipo de contenido multipart/form-data]
- [x] CHK002 - ¿Se detallan todos los metadatos requeridos que la respuesta de carga debe devolver al cliente (identificador, clave de almacenamiento, URL pública HTTPS, dimensiones en píxeles, peso en bytes, checksum y tipo MIME)? [Completitud, Spec §FR-006, §FR-007]  [Ref: §FR-007 - Detalla el payload JSON de respuesta con id, storage_key, public_url, mime_type, dimensiones, byte_size y checksum_sha256]
- [x] CHK003 - ¿Está explícitamente documentada la prohibición de almacenar binarios de imagen en la base de datos relacional conforme a la Constitución del proyecto? [Completitud, Consistencia, Spec §FR-006]  [Ref: §FR-006 - Prohíbe expresamente almacenar binarios de imagen en la base de datos relacional, limitando la persistencia a metadatos]
- [x] CHK004 - ¿Se especifica la estructura de carpetas o prefijos de aislamiento en el almacenamiento de objetos (`zaven/`) para evitar colisiones de archivos entre proyectos? [Completitud, Supuesto, Spec §US1.1]  [Ref: §US1.1, §FR-005 - Especifica el prefijo de aislamiento en la nube zaven/ para evitar colisiones de archivos]
- [x] CHK005 - ¿Se definen con precisión las directivas de transformación automática de calidad y formato dinámico (`fetch_format: auto`, `quality: auto:good`) que deben solicitarse al proveedor cloud? [Completitud, Spec §FR-005]  [Ref: §FR-005 - Define con precisión las directivas fetch_format: auto, quality: auto:good y secure: true]
- [x] CHK006 - ¿Está completamente definido el procedimiento de cálculo y validación de la huella digital criptográfica (SHA-256) antes de la confirmación del registro? [Completitud, Spec §FR-004]  [Ref: §FR-004 - Define el cálculo de resumen criptográfico SHA-256 para validar integridad antes de registrar el activo]

---

## 2. Claridad y Validación de Entrada (Seguridad y Límites)

- [x] CHK007 - ¿Está cuantificado con exactitud binaria el tamaño máximo permitido por archivo (10 MB = 10,485,760 bytes)? [Claridad, Spec §FR-003]  [Ref: §FR-003 - Cuantifica el límite máximo permitido en 10 MB = 10,485,760 bytes exactos]
- [x] CHK008 - ¿Se especifica una lista exhaustiva y cerrada de los tipos MIME autorizados (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) sin comodines ambiguos como `image/*`? [Claridad, Spec §FR-002]  [Ref: §FR-002 - Especifica lista cerrada y exhaustiva de tipos MIME autorizados: image/webp, image/avif, image/jpeg, image/png e image/svg+xml]
- [x] CHK009 - ¿Se definen códigos de estado HTTP y códigos de error normalizados para cada condición de rechazo (413 para tamaño excesivo, 422 para MIME inválido, 422 para texto alternativo faltante)? [Claridad, Spec §EdgeCases]  [Ref: §EdgeCases, §FR-016 - Define códigos HTTP 413 (file_too_large), 422 (invalid_mime), 422 (missing_alt_text), 400 (corrupt_file) y 502/503]
- [x] CHK010 - ¿Se documenta de forma inequívoca el mecanismo de inyección y aislamiento de credenciales (`CLOUDINARY_*`) a través de variables de entorno de servidor sin exposición en el cliente? [Claridad, Seguridad, Spec §FR-014]  [Ref: §FR-014 - Nombra las variables CLOUDINARY_* en el servidor con validación al arranque y sin exposición en cliente]
- [x] CHK011 - ¿Está especificado el comportamiento esperado si el archivo recibido está truncado, dañado o es rechazado por el procesador de imágenes en la nube? [Claridad, Caso de Borde, Spec §EdgeCases]  [Ref: §EdgeCases - Especifica que si el archivo está corrupto o truncado, el procesamiento cloud lo rechaza y la transacción se aborta limpiamente sin filas huérfanas]

---

## 3. Requisitos de Experiencia de Usuario y Carga Múltiple (Frontend)

- [x] CHK012 - ¿Está especificada la sustitución del antiguo campo de texto manual de URL por un control nativo de selección de archivos con soporte para selección múltiple? [Completitud, Spec §FR-008]  [Ref: §FR-001, §FR-008 - Especifica reemplazar la introducción manual de URLs por un selector de archivos con soporte de selección múltiple]
- [x] CHK013 - ¿Se especifica el comportamiento secuencial de la carga por lotes para garantizar que el fallo de un archivo no aborte ni invalide las imágenes que ya cargaron exitosamente? [Claridad, Resiliencia, Spec §FR-009, §US2.2]  [Ref: §FR-009, §US2.2 - Especifica procesamiento secuencial y ordenado de lotes donde archivos válidos se asocian aun si un elemento presenta error]
- [x] CHK014 - ¿Están definidos los estados obligatorios de la interfaz de usuario durante la carga (indicador de progreso/carga, mensaje de éxito, estado de error detallado por archivo)? [Cobertura, UX, Spec §US2.2]  [Ref: §US2.2, §FR-017 - Define estados de interfaz uploading (progreso), success (toast individual) y error detallado por archivo]
- [x] CHK015 - ¿Se especifica el comportamiento de restablecimiento del formulario (limpieza del selector de archivos y del campo de texto alternativo) tras una carga exitosa? [Claridad, UX, Spec §US2.1]  [Ref: §US2.1, §FR-017 - Especifica restablecimiento automático del formulario limpiando el selector de archivos y campo alt_text]

---

## 4. Reglas de Negocio de Catálogo y Asociación de Galería

- [x] CHK016 - ¿Está formalmente establecida la regla de negocio para la portada: la primera imagen asociada a un color asume el rol de portada (`cover`) y las siguientes el de galería (`gallery`)? [Consistencia, Regla de Negocio, Spec §FR-011]  [Ref: §FR-011 - Establece formalmente que la primera imagen asociada a un color asume rol de portada y las subsecuentes de galería]
- [x] CHK017 - ¿Se especifica cómo se gestiona la asociación de imágenes a un color particular frente a imágenes globales de la prenda (código de color nulo o general)? [Completitud, Spec §FR-010, §Key Entities]  [Ref: §FR-010, §Key Entities - Especifica la vinculación a un color específico de variante o como imagen de uso global]
- [x] CHK018 - ¿Se define claramente si la carga de nuevas imágenes para un color con portada existente debe preservar la portada actual o brindar opción de reemplazo? [Claridad, Spec §US2.3]  [Ref: §US2.3 - Define que nuevas imágenes para un color con portada existente se incorporan como galería sin sobrescribir la portada]
- [x] CHK019 - ¿Está especificada la restricción de integridad diferida que impide desasociar o eliminar la imagen de portada de una variante de color si la prenda ya se encuentra publicada? [Consistencia, Integridad, Spec §FR-015, §EdgeCases]  [Ref: §FR-015, §EdgeCases - Exige impedir desasociar o eliminar la imagen de portada de una variante si la prenda está publicada]

---

## 5. Accesibilidad Universal y Metadatos Obligatorios (WCAG AA)

- [x] CHK020 - ¿Es inequívoca y no ambigua la obligatoriedad del texto alternativo (`alt_text`) para toda imagen informativa cargada al sistema? [Claridad, Accesibilidad, Spec §FR-012]  [Ref: §FR-012, §US3.1 - Define como obligatorio un texto alternativo no vacío de hasta 300 caracteres para toda imagen no decorativa]
- [x] CHK021 - ¿Se especifica el límite de caracteres máximo permitido para el texto alternativo (hasta 300 caracteres) en consonancia con la restricción de base de datos? [Consistencia, Spec §FR-012]  [Ref: §FR-012 - Especifica el límite máximo de hasta 300 caracteres para el texto descriptivo alternativo]
- [x] CHK022 - ¿Se contempla el mecanismo explícito para marcar imágenes puramente decorativas (`is_decorative = true`) satisfaciendo la restricción `ck_media_assets_alt_text_or_decorative`? [Consistencia, Cobertura, Spec §US3.1, §Key Entities]  [Ref: §US3.1, §FR-012 - Define control interactivo de casilla decorativa (is_decorative = true) cumpliendo restricción ck_media_assets_alt_text_or_decorative]
- [x] CHK023 - ¿Se definen los requisitos de validación de doble capa (cliente en el formulario y servidor en el servicio) para prevenir cadenas compuestas únicamente por espacios en blanco? [Claridad, Validación, Spec §US3.2]  [Ref: §US3.1, §US3.2 - Define validación dual: bloqueo en formulario de interfaz y rechazo en servicio ante cadenas de solo espacios en blanco]

---

## 6. Modo Demostración y Funcionamiento Autónomo

- [x] CHK024 - ¿Está especificado el comportamiento del Modo Demostración para simular la subida y persistencia de imágenes en el navegador sin requerir backend real ni conexión cloud? [Completitud, Spec §FR-013, §US4]  [Ref: §FR-013, §US4 - Especifica simulación completa de carga y persistencia en sesión en Modo Demostración sin backend ni cloud]
- [x] CHK025 - ¿Se define el origen y formato de los activos visuales estáticos simulados que deben presentarse en la galería durante la ejecución en Modo Demo? [Claridad, Spec §US4.1, §Assumptions]  [Ref: §US4.1, §FR-018, §Assumptions - Define origen en public/demo-media/ (/assets/prototipo_zaven.jpeg en WebP o PNG)]
- [x] CHK026 - ¿Se especifica la persistencia de las asociaciones de medios de prueba en el almacenamiento de sesión del navegador para mantener coherencia al navegar entre pestañas? [Claridad, Spec §US4.2]  [Ref: §US4.2 - Especifica que las imágenes simuladas persisten en el almacenamiento de sesión del navegador al navegar entre pestañas]

---

## 7. Verificabilidad y Calidad de Criterios de Éxito

- [x] CHK027 - ¿Es medible y verificable objetivamente el criterio SC-001 de tiempo de carga individual (< 3 segundos para 5 MB bajo 10 Mbps de subida)? [Medibilidad, Spec §SC-001]  [Ref: §SC-001 - Define métrica cuantitativa verificable de carga individual: < 3 segundos para archivo de 5 MB bajo 10 Mbps]
- [x] CHK028 - ¿Se define un método objetivo para verificar que el 100% de las imágenes sean entregadas en formatos optimizados modernos (WebP/AVIF) mediante HTTPS? [Medibilidad, Spec §SC-002]  [Ref: §SC-002 - Define método de verificación mediante auditoría automatizada de cabeceras Content-Type: image/webp o image/avif bajo HTTPS]
- [x] CHK029 - ¿El criterio de accesibilidad SC-003 (100% de imágenes informativas con descripción alternativa válida) puede auditarse de forma automática? [Medibilidad, Spec §SC-003]  [Ref: §SC-003 - Cuantifica al 100% las imágenes informativas que deben contar con descripción alternativa válida]
- [x] CHK030 - ¿Los escenarios de aceptación en las historias US1 a US4 están estructurados en formato Given/When/Then sin acoplarse a detalles de implementación interna? [Criterios de Aceptación, Spec §US1, §US2, §US3, §US4]  [Ref: §US1, §US2, §US3, §US4 - Todos los escenarios de aceptación siguen formato Given/When/Then desacoplados de detalles internos]

---

## 8. Gestión de Supuestos, Dependencias y Casos de Borde

- [x] CHK031 - ¿Están validados los supuestos relativos a la compatibilidad de navegadores de los operadores con selección múltiple y transmisión binaria multipart? [Supuesto, Spec §Assumptions]  [Ref: §Assumptions - Documenta el supuesto de navegadores modernos con soporte para selección múltiple y multipart/form-data]
- [x] CHK032 - ¿Se definen requisitos claros para el escenario de interrupción de conectividad hacia el proveedor cloud durante una subida? [Caso de Borde, Resiliencia, Spec §EdgeCases]  [Ref: §EdgeCases - Define captura de fallo de conectividad externa con registro técnico, aborto de transacción y mensaje claro al usuario]

---

## Notes

- Esta checklist consta de 32 criterios organizados en 8 dimensiones de calidad de requisitos.
- Todos los ítems fueron diseñados como "Unit Tests for English" evaluando completitud, claridad, consistencia, cobertura y verificabilidad de la especificación técnica.
- El estado `[ ]` debe ser gestionado exclusivamente por el revisor técnico para certificar la calidad antes de proceder a la fase de implementación (`/speckit-implement`).

