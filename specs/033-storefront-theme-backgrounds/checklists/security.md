# Security & ADR-0007 Requirements Quality Checklist: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Purpose**: Compuerta formal de aseguramiento de calidad de requisitos de seguridad, blindaje multimedia (ADR-0007), integridad de datos y defensas contra vectores adversariales en la gestión de imágenes de fondo por tema del Storefront.  
**Created**: 2026-11-16  
**Feature**: [spec.md](../spec.md)  
**Target Audience**: Revisores de Seguridad, Ingenieros de Arquitectura & Tech Leads  
**Rigor Level**: Especializado y Exhaustivo / Security Quality Gate  

**Note**: Esta lista personalizada de chequeo es generada por el comando `/speckit-checklist` a partir del contexto del feature y las directrices de seguridad de la Constitución de ZAVEN (§IV y ADR-0007).  
**Review Ownership**: Este artefacto pertenece al revisor de seguridad y arquitectura para auditar la calidad, completitud y blindaje de la redacción de los requisitos. Marque un ítem con `[x]` únicamente cuando determine que el criterio de calidad del requisito ha sido satisfecho en la especificación.  
**Marker Semantics**: `[x]` significa que el requisito de seguridad está completamente especificado, es inequívoco, no negociable y testeable. NO significa que el código o la implementación estén completados.

---

## 1. Completitud de Requisitos de Seguridad (Requirement Completeness)

- [x] CHK001 ¿Están completamente especificados los tipos MIME admitidos (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) para las imágenes de fondo en los seis módulos? [Completitud, Spec §FR-006] [Ref: Spec FR-006 - Especifica los cinco formatos MIME permitidos: WebP, AVIF, JPEG, PNG y SVG]
- [x] CHK002 ¿Se define explícitamente el límite máximo de tamaño de archivo (10 MB = 10,485,760 bytes) para la carga directa en el servicio de medios? [Completitud, Spec §FR-006] [Ref: Spec FR-006 - Fija el peso máximo de 10 MB explicitando 10,485,760 bytes en subida directa]
- [x] CHK003 ¿Están documentados todos los límites dimensionales duros de ADR-0007 (ancho máx. 8192 px, alto máx. 8192 px, área máx. 32 MP / 33,554,432 píxeles)? [Completitud, Spec §FR-006, Constitución §IV] [Ref: Spec FR-006 - Documenta límites dimensionales de ADR-0007: 8192x8192 px y área de 32 MP / 33,554,432 px]
- [x] CHK004 ¿Se especifican con exhaustividad los elementos prohibidos en archivos SVG (`<script>`, `<foreignObject>`, manejadores en línea `on*`, referencias a DTD externas)? [Completitud, Spec §FR-006] [Ref: Spec FR-006 - Prohíbe declaraciones DTD externas y entidades XML en SVG, y purga script, foreignObject y on*]
- [x] CHK005 ¿Se definen los requisitos de validación previa en streaming antes de iniciar la decodificación de cualquier activo gráfico? [Completitud, Spec §FR-006, Constitución §IV] [Ref: Spec FR-006 - Exige validación de cabeceras y dimensiones en streaming antes de decodificar en memoria]
- [x] CHK006 ¿Están documentados los requisitos de autorización y roles (`zaven_admin` vs `zaven_web`) para la manipulación y consulta de las referencias de imagen? [Completitud, Spec §FR-007, Spec §FR-008, Constitución §V] [Ref: Spec FR-007, Spec FR-008 - Segrega permisos: zaven_admin con actor de auditoría y zaven_web de solo lectura]

## 2. Claridad y Rigor de Criterios de Seguridad (Requirement Clarity)

- [x] CHK007 ¿Está delimitado de forma inequívoca el concepto de "archivo políglota" y el criterio para su detección (cabeceras mágicas no coincidentes, payloads ejecutables incrustados)? [Claridad, Spec §FR-006] [Ref: Spec FR-006 - Define inspección obligatoria de magic bytes confrontados contra el Content-Type declarado]
- [x] CHK008 ¿Se define con precisión la política de rechazo atómico ante fallos de validación (abortar de inmediato la carga sin almacenar estados parciales en disco o base de datos)? [Claridad, Spec §User Story 1 - Scenario 5, Spec §Edge Cases] [Ref: Spec FR-006, Spec Edge Cases - Fija aborto atómico inmediato sin almacenar estados parciales en disco ni base de datos]
- [x] CHK009 ¿Está especificado el comportamiento ante bombas de descompresión (rechazo si el ratio descomprimido/comprimido supera 100:1 o si la profundidad de color excede 16 bits/canal)? [Claridad, Constitución §IV, Spec §FR-006] [Ref: Spec FR-006 - Exige límites ADR-0007: ratio de descompresión máx. 100:1, profundidad máx. 16 bits/canal y 300 frames]
- [x] CHK010 ¿Se cuantifica con exactitud la longitud máxima y formato permitido para URLs externas o remotas en el modelo `MediaRef` (HTTPS estricto, máx. 2048 caracteres)? [Claridad, Spec §Key Entities, Spec §Edge Cases] [Ref: Spec Edge Cases - Exige URL HTTPS segura en MediaRef con longitud máxima de 2048 caracteres]
- [x] CHK011 ¿Está definida sin ambigüedades la sanitización obligatoria de cadenas de texto y URLs (`str_strip_whitespace=True`) antes de su validación Pydantic? [Claridad, Spec §FR-004, Constitución §III] [Ref: Spec FR-004 - Exige configuración Pydantic con str_strip_whitespace=True y cadenas vacías a None]

## 3. Consistencia con la Constitución de Seguridad ZAVEN (Requirement Consistency)

- [x] CHK012 ¿Existe coherencia total entre las validaciones de carga de los seis módulos y la prohibición constitucional de almacenar binarios gráficos en la base de datos PostgreSQL? [Consistencia, Spec §Assumptions, Constitución §IV, §V] [Ref: Spec FR-007, Spec Assumptions - Prohíbe expresamente el almacenamiento de binarios de imagen en PostgreSQL]
- [x] CHK013 ¿Son consistentes los requisitos de deduplicación de activos multimedia mediante hash `checksum_sha256` en `zaven.media_assets` con la reutilización de imágenes entre módulos? [Consistencia, Spec §Key Entities, Constitución §IV] [Ref: Spec FR-007, Spec Assumptions - Especifica deduplicación de activos multimedia por checksum_sha256 en zaven.media_assets]
- [x] CHK014 ¿Guardan consistencia las políticas de transporte de credenciales con la obligatoriedad de cookies administrativas `HttpOnly; Secure; SameSite=Lax` y la prohibición de exponer tokens en URLs? [Consistencia, Spec §Assumptions, Constitución §IV] [Ref: Spec Assumptions - Especifica transporte de sesión administrativa mediante cookies HttpOnly; Secure; SameSite=Lax]
- [x] CHK015 ¿Coinciden las directrices de inmutabilidad de Value Objects en Pydantic (`frozen=True`, `extra="forbid"`) con los principios de defensa en profundidad contra contaminación de prototipos? [Consistencia, Spec §FR-004, Constitución §I, §III] [Ref: Spec FR-004 - Fija modelos Pydantic congelados frozen=True y extra='forbid' como defensa contra contaminación de prototipos]
- [x] CHK016 ¿Se alinean los requisitos de tasa de solicitudes (rate limiting) en endpoints administrativos con las directrices anti-spoofing de IP basadas en proxies de confianza? [Consistencia, Constitución §IV, Spec §FR-003] [Ref: Spec Assumptions - Exige limitación de tasa contra spoofing de IP en subidas de medios]

## 4. Verificabilidad de Criterios de Aceptación de Seguridad (Measurability & Testability)

- [x] CHK017 ¿Es objetivamente verificable mediante pruebas automatizadas el rechazo del 100% de archivos SVG que contengan código script o atributos de ejecución dinámica? [Medibilidad, Spec §FR-006, Spec §FR-014] [Ref: Spec FR-014 - Exige pruebas automatizadas específicas para certificar el rechazo de SVGs con scripts o entidades maliciosas]
- [x] CHK018 ¿Puede comprobarse de manera cuantitativa el rechazo de archivos que superen los 10,485,760 bytes exactos en la capa de subida directa? [Medibilidad, Spec §FR-006] [Ref: Spec FR-006 - Fija el umbral cuantitativo verificable de peso máximo en exactamente 10,485,760 bytes]
- [x] CHK019 ¿Es empíricamente auditable que ninguna imagen cargada contamine o sobreescriba los activos de otros módulos ni del módulo HERO? [Medibilidad, Spec §SC-003, Spec §SC-004] [Ref: Spec SC-003 - SC-003 fija 0 efectos colaterales sobre otros módulos y SC-004 preserva el 100% de HERO]
- [x] CHK020 ¿Está definido un escenario de prueba observable para certificar que el endpoint `POST /admin/v1/media/upload` responde con código de error HTTP descriptivo sin exponer trazas internas del servidor ni datos de infraestructura? [Medibilidad, Spec §User Story 1, Constitución §III] [Ref: Spec FR-006, Spec Edge Cases - Exige retornar error HTTP descriptivo sin exponer trazas internas ni datos de infraestructura]
- [x] CHK021 ¿Son testeables los escenarios de fallo de validación bajo la suite de pruebas adversariales del proyecto (fuzzing con Hypothesis y entradas anómalas)? [Medibilidad, Spec §FR-014, Constitución §II, §QG-7] [Ref: Spec FR-014 - Incorpora pruebas de robustez en la suite adversarial con Hypothesis en tests/adversarial/]

## 5. Cobertura de Escenarios Adversariales y Casos de Borde (Scenario & Edge Case Coverage)

- [x] CHK022 ¿Se definen los requisitos ante intentos de carga de archivos con extensiones engañosas (ej. archivo `.php` o `.exe` renombrado a `.webp`)? [Cobertura, Spec §Edge Cases, Constitución §IV] [Ref: Spec FR-006, Spec Edge Cases - Exige rechazo categórico de discrepancias entre extensión y contenido (ej. .php o .exe camuflados)]
- [x] CHK023 ¿Están especificados los requisitos de manejo de imágenes SVG con entidades externas o ataques de inyección XML (XXE / XML Entity Expansion)? [Cobertura, Spec §FR-006, Constitución §IV] [Ref: Spec FR-006 - Deshabilita resolución de entidades XML y prohíbe declaraciones DTD externas para neutralizar ataques XXE]
- [x] CHK024 ¿Se documenta el comportamiento ante peticiones masivas o concurrentes de subida desde una misma sesión administrativa? [Cobertura, Spec §Edge Cases, Constitución §IV] [Ref: Spec Edge Cases, Spec Assumptions - Contempla control de concurrencia y limitación de tasa por sesión]
- [x] CHK025 ¿Están cubiertos los flujos de rechazo ante imágenes políglotas GIF/HTML o JPEG/JavaScript diseñadas para eludir filtros de contenido enriquecido? [Cobertura, Spec §FR-006, Constitución §IV] [Ref: Spec FR-006, Spec Edge Cases - Exige rechazo categórico de archivos híbridos y políglotas (ej. GIF/HTML o JPEG/JS)]
- [x] CHK026 ¿Se define el comportamiento de seguridad cuando se introducen URLs externas maliciosas que apunten a direcciones IP privadas o de bucle local (SSRF)? [Cobertura, Spec §Edge Cases, Gap] [Ref: Spec FR-003, Spec Edge Cases - Exige protección anti-SSRF denegando IPs privadas RFC 1918, loopback y metadatos cloud 169.254.169.254]
- [x] CHK027 ¿Se establecen requisitos de protección contra DOM Clobbering y Mutation XSS en los atributos `alt_text` de las imágenes renderizadas en el frontend? [Cobertura, Spec §Key Entities, Constitución §IV] [Ref: Spec FR-009 - Exige sanitización determinista y escape HTML en alt_text contra Mutation XSS y DOM Clobbering]

## 6. Gobernanza y Resiliencia No Funcional (Governance & Non-Functional Security)

- [x] CHK028 ¿Se exige que las conexiones a base de datos para registrar activos y configuraciones se ejecuten bajo el rol segregado `zaven_admin` con auditoría de actor (`set_config('zaven.actor', ...)` )? [Gobernanza, Spec §Key Entities, Constitución §V] [Ref: Spec FR-007 - Exige mutaciones bajo rol zaven_admin con actor de auditoría fijado vía SELECT set_config('zaven.actor', %s, true)]
- [x] CHK029 ¿Se establece que las consultas públicas desde el Storefront operen bajo rol de solo lectura `zaven_web` en aislamiento `REPEATABLE READ`? [Gobernanza, Spec §FR-008, Constitución §V] [Ref: Spec FR-008 - Exige que la API pública opere bajo rol zaven_web en aislamiento REPEATABLE READ, READ ONLY]
- [x] CHK030 ¿Está documentada la prohibición de registrar secretos de Cloudinary, credenciales de base de datos o tokens de sesión en los logs de la aplicación? [Gobernanza, Spec §Assumptions, Constitución §IV] [Ref: Spec Assumptions - Fija directriz expresa de enmascaramiento de secretos de conexión en logs]
- [x] CHK031 ¿Se contemplan requisitos de revocación o eliminación segura de referencias a imágenes que hayan sido catalogadas como vulnerables o retiradas de la biblioteca? [Gobernanza, Spec §FR-003, Spec §Edge Cases] [Ref: Spec FR-003 - Contempla operación de eliminación/restablecimiento seguro de referencias hacia estado neutro/nulo]
- [x] CHK032 ¿Se definen directrices para preservar la inmutabilidad de la auditoría en `audit.change_log` ante cada actualización o publicación de fondos de sección? [Gobernanza, Spec §FR-007, Constitución §I] [Ref: Spec FR-007 - Exige registro inmutable de alteraciones en audit.change_log para cada actualización o publicación]

---

## Notes

- Mark items `[x]` only after review confirms the security requirements-quality criterion is satisfied.
- Leave items unchecked when they still require clarification, correction, or reviewer evaluation.
- `/speckit-implement` reads checklist checkbox state as a gate and must not modify markers.
- `checklists/requirements.md` has a separate built-in lifecycle maintained by `/speckit-specify` and `/speckit-clarify`.
- Add comments or findings inline as security reviews proceed.
- Items are numbered sequentially (CHK001 a CHK032) for easy reference and traceability.

---

## Hallazgos de Auditoría - 2026-11-16T19:07:14-05:00

### Estado de Hallazgos

- **CHK004** [SUBSANADO en sesión de clarificación]: Prohibición estricta de DTD externas (`<!DOCTYPE`, `<!ENTITY>`) y entidades XML (anti-XXE) en `spec.md` (§FR-006).
- **CHK005** [SUBSANADO en sesión de clarificación]: Validación de cabeceras y dimensiones en streaming antes de decodificar en memoria incorporada en `spec.md` (§FR-006).
- **CHK006** [SUBSANADO en sesión de clarificación]: Segregación explícita de roles `zaven_admin` y `zaven_web` en `spec.md` (§FR-007, §FR-008).
- **CHK007** [SUBSANADO en sesión de clarificación]: Definición de inspección obligatoria de magic bytes vs Content-Type incorporada en `spec.md` (§FR-006).
- **CHK008** [SUBSANADO en sesión de clarificación]: Aborto atómico en streaming sin persistencia de fragmentos parciales en disco ni base de datos en `spec.md` (§FR-006, §Edge Cases).
- **CHK009** [SUBSANADO en sesión de clarificación]: Límites duros contra bombas de descompresión (ratio 100:1, profundidad máx. 16 bits/canal, 300 frames) incorporados en `spec.md` (§FR-006).
- **CHK011** [SUBSANADO en sesión de clarificación]: Parámetro estricto `str_strip_whitespace=True` en esquemas Pydantic incorporado en `spec.md` (§FR-004).
- **CHK012** [SUBSANADO en sesión de clarificación]: Prohibición expresa de almacenar binarios en PostgreSQL incorporada en `spec.md` (§FR-007, §Assumptions).
- **CHK013** [SUBSANADO en sesión de clarificación]: Deduplicación de activos por `checksum_sha256` en `zaven.media_assets` documentada en `spec.md` (§FR-007, §Assumptions).
- **CHK014** [SUBSANADO en sesión de clarificación]: Cookies de sesión con banderas `HttpOnly; Secure; SameSite=Lax` documentadas en `spec.md` (§Assumptions).
- **CHK015** [SUBSANADO en sesión de clarificación]: Inmutabilidad `frozen=True` y `extra="forbid"` justificada contra contaminación de prototipos en `spec.md` (§FR-004).
- **CHK016** [SUBSANADO en sesión de clarificación]: Rate limiting contra spoofing de IP en subidas documentado en `spec.md` (§Assumptions).
- **CHK017** [SUBSANADO en sesión de clarificación]: Pruebas automatizadas específicas de rechazo SVG malicioso incorporadas en `spec.md` (§FR-014).
- **CHK020** [SUBSANADO en sesión de clarificación]: Respuestas de error seguras sin divulgar trazas internas ni infraestructura en `spec.md` (§FR-006, §Edge Cases).
- **CHK021** [SUBSANADO en sesión de clarificación]: Pruebas de robustez en la suite adversarial con Hypothesis incorporadas en `spec.md` (§FR-014).
- **CHK022** [SUBSANADO en sesión de clarificación]: Rechazo de discrepancias de extensión camuflada (.php/.exe renombrados a .webp) en `spec.md` (§FR-006, §Edge Cases).
- **CHK023** [SUBSANADO en sesión de clarificación]: Bloqueo de ataques XXE / Entity Expansion incorporado en `spec.md` (§FR-006).
- **CHK024** [SUBSANADO en sesión de clarificación]: Control de concurrencia y limitación de tasa por sesión en `spec.md` (§Edge Cases, §Assumptions).
- **CHK025** [SUBSANADO en sesión de clarificación]: Rechazo de políglotas híbridos GIF/HTML y JPEG/JS en `spec.md` (§FR-006, §Edge Cases).
- **CHK026** [SUBSANADO en sesión de clarificación]: Mitigación anti-SSRF denegando IPs privadas RFC 1918, loopback y metadatos cloud en `spec.md` (§FR-003, §Edge Cases).
- **CHK027** [SUBSANADO en sesión de clarificación]: Escape y sanitización de `alt_text` contra DOM Clobbering y mXSS en `spec.md` (§FR-009).
- **CHK028** [SUBSANADO en sesión de clarificación]: Fijación de actor de auditoría `set_config('zaven.actor', ...)` en `spec.md` (§FR-007).
- **CHK029** [SUBSANADO en sesión de clarificación]: Nivel de aislamiento `REPEATABLE READ, READ ONLY` para `zaven_web` en `spec.md` (§FR-008).
- **CHK030** [SUBSANADO en sesión de clarificación]: Enmascaramiento y prohibición de logging de secretos en `spec.md` (§Assumptions).
- **CHK031** [SUBSANADO en sesión de clarificación]: Eliminación/restablecimiento seguro de referencias en `spec.md` (§FR-003).
- **CHK032** [SUBSANADO en sesión de clarificación]: Registro inmutable de alteraciones en `audit.change_log` en `spec.md` (§FR-007).
- **Hallazgos pendientes**: NINGUNO. 32/32 ítems satisfechos con evidencia irrefutable.
