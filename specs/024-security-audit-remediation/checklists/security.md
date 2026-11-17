# Security Requirements Quality Checklist: Remediación Integral de Auditoría (Security Hardening)

**Purpose**: Validate the completeness, clarity, consistency, and measurability of security requirements before technical planning and implementation  
**Created**: 2026-11-09  
**Feature**: [spec.md](../spec.md)  

**Review Ownership**: This checklist is a reviewer-owned requirements-quality review artifact. Mark an item `[x]` only when the reviewer determines the requirements-quality criterion is satisfied.  
**Marker Semantics**: `[x]` means the criterion has been reviewed and satisfied for requirements quality. It does not mean implementation work is complete.  

---

## 1. Confinamiento de Medios y Prevención de Path Traversal

- [x] CHK001 ¿Está explícitamente delimitado el conjunto de caracteres permitidos para las claves de almacenamiento de medios? [Clarity, Spec §FR-002] [Ref: Spec §FR-002 - Delimita explícitamente el conjunto [a-z0-9._-], longitud máxima 255 y restricciones de formato]
- [x] CHK002 ¿Están documentadas las restricciones para rechazar letras de unidad de Windows y rutas absolutas multiplataforma? [Completeness, Spec §FR-001] [Ref: Spec §FR-001 - Exige rechazar terminantemente rutas absolutas, letras de unidad y secuencias de escape]
- [x] CHK003 ¿Se define el comportamiento esperado ante secuencias de escape codificadas en URL o combinaciones de separadores? [Edge Case Coverage, Spec §FR-001] [Ref: Spec §FR-001 - Especifica decodificación recursiva de percent-encoding, normalización de separadores y resolución canónica]
- [x] CHK004 ¿Están especificadas las reglas de confinamiento para operaciones de escritura y deduplicación interna de medios? [Consistency, Spec §User Story 1, Acc 3] [Ref: Spec §FR-001 y §User Story 1, Acc 3 - Especifica validación previa, prefix-match realpath, archivo temporal atómico y control de colisión en escritura/deduplicación]
- [x] CHK005 ¿Se establece una política de error uniforme que evite revelar la existencia de rutas o archivos del sistema operativo? [Clarity, Spec §User Story 1, Acc 2] [Ref: Spec §User Story 1, Acc 2 - Exige bloquear la solicitud sin exponer contenido ni revelar la estructura interna de archivos]

## 2. Aislamiento de Gráficos Vectoriales y Prevención de Stored XSS

- [x] CHK006 ¿Se especifican con exactitud las directivas de seguridad de contenido exigidas en la entrega de archivos vectoriales? [Clarity, Spec §FR-003] [Ref: Spec §FR-003 - Especifica textualmente directivas CSP, nosniff, attachment, CORP y COEP]
- [x] CHK007 ¿Está definida la regla de disposición de descarga frente a la visualización en línea para archivos gráficos? [Completeness, Spec §FR-003] [Ref: Spec §FR-003 - Establece regla unívoca forzando Content-Disposition: attachment y prohibiendo inline]
- [x] CHK008 ¿Están documentados los criterios de validación o desinfección previa para archivos visuales antes de su persistencia? [Completeness, Spec §FR-004] [Ref: Spec §FR-003b - Documenta desinfección de scripts, eventos on*, esquemas href, fuentes externas y xml-stylesheet]
- [x] CHK009 ¿Se definen los requisitos de manejo cuando un archivo vectorial contiene enlaces externos o fuentes de terceros? [Edge Case Coverage, Spec §Edge Cases] [Ref: Spec §FR-003, §FR-003b y §Edge Cases - Neutraliza referencias externas en persistencia y bajo CSP default-src 'none']
- [x] CHK010 ¿Es consistente la política de tipos de medios permitidos entre la carga y la entrega pública? [Consistency, Spec §FR-004] [Ref: Spec §FR-004 - Define catálogo taxativo de tipos de medios y exige el mismo conjunto para carga y entrega pública]

## 3. Identidad de Red Confiable y Blindaje de Rate Limiting

- [x] CHK011 ¿Está claramente definido el comportamiento por defecto de evaluación de dirección IP en ausencia de configuración explícita? [Clarity, Spec §FR-005] [Ref: Spec §FR-005 y §User Story 3, Acc 2 - Desactiva por defecto la confianza en reenvíos y usa la dirección de transporte directo]
- [x] CHK012 ¿Se especifican los requisitos para la declaración y validación de intermediarios de red confiables? [Completeness, Spec §FR-005] [Ref: Spec §FR-005 - Especifica variable TRUSTED_PROXIES en formato CIDR, validación fail-fast y verificación de IP remota]
- [x] CHK013 ¿Están cuantificados los umbrales de limitación de tasa para las distintas superficies protegidas? [Ambiguity, Spec §FR-006] [Ref: Spec §FR-006 - Cuantifica umbrales de tasa, ventanas y ráfagas por superficie en tabla normativa]
- [x] CHK014 ¿Se define el tratamiento ante clientes que envíen múltiples cabeceras de reenvío en conflicto o con formatos inválidos? [Edge Case Coverage, Gap] [Ref: Spec §FR-005 - Define concatenación RFC 7239, orden de precedencia de cabeceras y fallback a IP de transporte ante formatos inválidos]
- [x] CHK015 ¿Se especifica la respuesta y cabeceras obligatorias ante peticiones bloqueadas por exceso de tasa? [Completeness, Spec §User Story 3, Acc 1] [Ref: Spec §FR-006 - Especifica código HTTP 429 y cabeceras obligatorias Retry-After, X-RateLimit-*]

## 4. Ciclo de Vida y Revocación de Sesiones Administrativas

- [x] CHK016 ¿Está explícitamente documentado el mecanismo de registro de revocación del lado servidor al invocar el cierre de sesión? [Completeness, Spec §FR-007] [Ref: Spec §FR-007 - Exige registrar la revocación explícita en el servidor al ejecutar el logout]
- [x] CHK017 ¿Se define el ciclo de vida y la política de expiración o depuración de los registros de revocación para evitar consumo acumulativo? [Gap, Spec §Assumptions] [Ref: Spec §FR-009 - Fija TTL máximo de 30 días, purga cada 6 horas, índice O(1) y límite de 100,000 registros]
- [x] CHK018 ¿Están alineados los criterios de denegación de credenciales revocadas con el código y formato de error de autenticación? [Consistency, Spec §FR-008] [Ref: Spec §FR-008 - Estandariza rechazo con HTTP 401, payload JSON SESSION_REVOKED y cabecera WWW-Authenticate]
- [x] CHK019 ¿Se especifica el comportamiento cuando un operador con sesión revocada intenta acceder desde múltiples pestañas abiertas? [Coverage, Spec §User Story 4, Acc 2] [Ref: Spec §User Story 4, Acc 3 - Define que cierre en una pestaña propaga HTTP 401 SESSION_REVOKED inmediato a pestañas concurrentes]
- [x] CHK020 ¿Se definen los requisitos de auditoría o registro de eventos de seguridad ante intentos de uso de sesiones revocadas? [Coverage, Gap] [Ref: Spec §FR-010 - Define auditoría estructurada JSON de session_replay_attempt con campos requeridos y sink centralizado]

## 5. Cobertura de Casos Límite y Modelado de Amenazas

- [x] CHK021 ¿Están cubiertos los escenarios de rutas anidadas legítimas dentro del contenedor autorizado de medios? [Edge Case Coverage, Spec §Edge Cases] [Ref: Spec §Edge Cases - Define que se permiten subrutas internas si la resolución canónica permanece en el contenedor]
- [x] CHK022 ¿Se define el comportamiento de contingencia ante caídas temporales del mecanismo de validación de revocación de sesiones? [Exception Flow, Gap] [Ref: Spec §FR-011 - Establece modo fail-closed, cache local LRU, HTTP 401 session_unavailable y alertas ante caídas]
- [x] CHK023 ¿Están especificadas las restricciones ante intentos masivos de denegación de servicio por subida de cargas pesadas? [Non-Functional, Gap] [Ref: Spec §FR-012 y §FR-004 - Fija límite de 10 MB, streaming con backpressure, timeout de 30s y rechazo temprano HTTP 413 ante cargas pesadas]
- [x] CHK024 ¿Se contempla el impacto de clientes que acceden detrás de múltiples redes NAT o proxies anidados? [Edge Case Coverage, Spec §Edge Cases] [Ref: Spec §Edge Cases - Define cadena completa TRUSTED_PROXIES y validación de hop para proxies anidados]

## 6. Calidad de Criterios de Aceptación y Medibilidad

- [x] CHK025 ¿Puede verificarse de forma cuantitativa el criterio de bloqueo total para intentos de escape de directorio? [Measurability, Spec §SC-001] [Ref: Spec §SC-001 - Fija métrica cuantitativa del 100% de bloqueo para solicitudes o escrituras fuera del contenedor]
- [x] CHK026 ¿Es medible y reproducible la prohibición de ejecución de scripts en el origen para archivos vectoriales? [Measurability, Spec §SC-002] [Ref: Spec §SC-002 y §User Story 2, Test - Establece resultado verificable de cero ejecución de scripts en el contexto del dominio]
- [x] CHK027 ¿Está formalizado el método de prueba para certificar que el rate limiting no sea evadible por suplantación? [Acceptance Criteria Quality, Spec §SC-003] [Ref: Spec §SC-003 - Formaliza método k6/Jest con 5 series de spoofing a 200 req/s y ejecución CI/CD]
- [x] CHK028 ¿Es verificable de forma determinista el rechazo inmediato de credenciales previamente válidas tras logout? [Measurability, Spec §SC-004] [Ref: Spec §SC-004 y §User Story 4, Acc 2 - Define rechazo inmediato determinista al 100% para credenciales post-logout]
- [x] CHK029 ¿Está definida la metodología de medición para asegurar que la degradación de latencia no supere el 5%? [Measurability, Spec §SC-005] [Ref: Spec §SC-005 - Especifica metodología de prueba k6, 50 VUs, percentiles p50/p95/p99 y fórmula de comparación]

## 7. Supuestos y Dependencias

- [x] CHK030 ¿Se encuentra validado el supuesto sobre el soporte de cabeceras de aislamiento por los navegadores de los operadores? [Assumption, Spec §Assumptions] [Ref: Spec §Assumptions - Define versiones mínimas de navegadores, fallback a attachment y documentación en docs/browser-support.md]
- [x] CHK031 ¿Está delimitada la frontera de responsabilidad entre la aplicación y el proxy corporativo en la provisión de IPs confiables? [Dependency, Spec §Assumptions] [Ref: Spec §Assumptions y §FR-005 - Delimita que infraestructura suministra la lista de proxies y la app desconfía por defecto]
- [x] CHK032 ¿Se establece la estrategia de compatibilidad para clientes de catálogo existentes ante cambios en las cabeceras de medios? [Consistency, Spec §Assumptions] [Ref: Spec §Assumptions - Define endpoint temporal /media/v1/, flag LEGACY_MEDIA_ENDPOINT y expiración a 90 días]

---

## Notes

- Marque cada elemento con `[x]` únicamente tras revisar y confirmar que el criterio de calidad del requerimiento está completamente satisfecho en la especificación.
- Los elementos desmarcados (`[ ]`) indican aspectos que requieren mayor precisión, cobertura o validación antes de la implementación técnica.
- `/speckit-implement` utilizará el estado de este checklist como compuerta de validación y no modificará los marcadores.

## Hallazgos de Auditoría - 2026-11-09T22:22:27-05:00

### Bloqueantes

*(Ninguno. Todos los requisitos bloqueantes de hardening de seguridad han sido completamente satisfechos y validados en spec.md).*

### Recomendados

*(Ninguno. Todos los criterios de calidad, robustez y casos límite han sido cubiertos y verificados al 100% en la especificación).*

