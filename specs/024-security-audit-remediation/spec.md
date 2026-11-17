# Feature Specification: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Feature Branch**: `024-security-audit-remediation`

**Created**: 2026-11-09

**Status**: Draft

**Input**: User description: "acabo de realizar una auditoria de seguridad y este es el resumen del reporte: [CRÍTICA] Lectura Arbitraria de Archivos (Path Traversal) en /media/{storage_key:path}, [ALTA] Stored XSS por Servicio de Archivos SVG sin Aislamiento, [MEDIA] Evasión de Rate Limiting por Spoofing de IP (trust_forwarded_for), [MEDIA] Cierre de Sesión sin Revocación del Lado Servidor (/auth/logout)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Entrega Confinada y Segura de Activos Multimedia (Priority: P1)

Como visitante o cliente de la plataforma, necesito visualizar imágenes legítimas del catálogo público sin que ningún actor externo pueda manipular los identificadores de recursos para extraer archivos privados del servidor o del sistema operativo.

**Why this priority**: Es la vulnerabilidad más crítica reportada (ZAV-SEC-01 / ZAV-SEC-05). La exposición de archivos fuera del repositorio público compromete secretos del sistema, configuraciones de entorno y datos privados de la organización.

**Independent Test**: Se puede verificar de forma autónoma realizando solicitudes con identificadores de ruta que incluyan secuencias de escape, letras de unidad o rutas absolutas; el sistema debe rechazar o restringir cualquier solicitud que no apunte estrictamente al interior del contenedor de medios permitido.

**Acceptance Scenarios**:

1. **Given** un visitante anónimo que solicita una imagen legítima del catálogo mediante su identificador permitido, **When** el sistema procesa la solicitud, **Then** entrega el activo multimedia correspondiente con código de éxito.
2. **Given** un actor que intenta solicitar una ruta con letra de unidad o ruta absoluta del sistema operativo mediante el servicio de medios, **When** se evalúa la ruta solicitada, **Then** el sistema bloquea inmediatamente la solicitud sin exponer ningún contenido del sistema ni revelar la estructura interna de archivos.
3. **Given** un operador autenticado que intenta registrar o almacenar un archivo con una clave de almacenamiento con caracteres de escape o rutas externas, **When** se valida la clave del activo, **Then** la operación es rechazada garantizando confinamiento estricto.

---

### User Story 2 - Aislamiento y Neutralización de Contenido Activo en Archivos Visuales (Priority: P2)

Como administrador y visitante del sitio, necesito cargar y visualizar logotipos o gráficos vectoriales sin riesgo de que se ejecute código malicioso o scripts que puedan comprometer la sesión de otros usuarios.

**Why this priority**: Corresponde al hallazgo de severidad alta (ZAV-SEC-02). Los gráficos vectoriales con scripts incrustados pueden permitir ejecución de código en el navegador de los administradores o clientes (Stored XSS).

**Independent Test**: Cargar un archivo vectorial que contenga etiquetas ejecutables o directivas de script y comprobar que al ser solicitado por el navegador, el sistema impone políticas de aislamiento de contenido o fuerza su descarga como archivo adjunto, impidiendo la ejecución de scripts en el origen.

**Acceptance Scenarios**:

1. **Given** un operador que carga una imagen vectorial legítima, **When** se almacena y se solicita mediante el servicio de medios, **Then** el sistema aplica directivas estrictas de aislamiento de seguridad que impiden la ejecución de scripts en el navegador.
2. **Given** una solicitud directa a un recurso gráfico vectorial desde un navegador, **When** el recurso es entregado, **Then** el navegador recibe cabeceras que prohíben la interpretación de scripts y estilos no autorizados en el contexto del dominio.

---

### User Story 3 - Identificación Confiable de Origen y Blindaje de Límites de Peticiones (Priority: P3)

Como operador de la plataforma, necesito que las políticas de limitación de tasa (rate limiting) se apliquen de forma fidedigna y no puedan ser burladas mediante cabeceras de red falsificadas, garantizando la disponibilidad del servicio y la protección contra ataques de fuerza bruta.

**Why this priority**: Corresponde al hallazgo de severidad media (ZAV-SEC-03). La falsificación de identidad de red anula los mecanismos de defensa anti-abuso en formularios de captación y autenticación.

**Independent Test**: Emitir ráfagas de solicitudes contra endpoints protegidos alterando deliberadamente cabeceras de reenvío de red; el sistema debe basar la contabilidad de peticiones en la conexión de red confiable predeterminada e imponer el bloqueo temporal una vez alcanzado el umbral.

**Acceptance Scenarios**:

1. **Given** una secuencia repetitiva de solicitudes provenientes de un mismo cliente que envía cabeceras de dirección falsificadas, **When** el volumen supera el límite configurado por minuto, **Then** el sistema detecta la saturación y rechaza las solicitudes excedentes.
2. **Given** un despliegue en entorno donde no se ha configurado explícitamente un intermediario de red de confianza, **When** el sistema evalúa la dirección del cliente, **Then** utiliza por defecto la dirección de transporte directo evitando confiar ciegamente en cabeceras manipulables.

---

### User Story 4 - Invalidación Efectiva y Revocación de Sesiones Administrativas (Priority: P4)

Como administrador de seguridad, necesito que cuando un operador cierre su sesión en el panel de control, la credencial o pase de acceso quede completamente revocado e inútil, impidiendo que una copia previa pueda ser reutilizada.

**Why this priority**: Corresponde al hallazgo ZAV-SEC-04. Un token interceptado antes del cierre de sesión no debe permitir acceso posterior.

**Independent Test**: Iniciar sesión administrativa legítima, registrar una credencial de acceso temporal, ejecutar el procedimiento de cierre de sesión y verificar que cualquier intento posterior de usar esa credencial es denegado inmediatamente por el servidor.

**Acceptance Scenarios**:

1. **Given** un operador con sesión activa que presiona la opción de cerrar sesión, **When** se procesa la solicitud de logout, **Then** el sistema borra el identificador de sesión del cliente y registra la revocación en el servidor.
2. **Given** una credencial de acceso emitida antes del cierre de sesión, **When** se presenta en una solicitud posterior, **Then** el servidor rechaza la autenticación indicando que la sesión ya no es válida.
3. **Given** un operador con sesión activa en múltiples pestañas que cierra sesión en una, **When** las otras pestañas intentan cualquier acción autenticada (API o navegación), **Then** todas reciben HTTP 401 `SESSION_INVALID` inmediato, body JSON idéntico a FR-008, y redirigen a `/login?expired=1` con feedback accesible en `#login-alert` `role="alert"`: "Tu sesión ha expirado. Por favor, inicia sesión nuevamente."

---

### Edge Cases

- ¿Qué ocurre si un activo multimedia legítimo utiliza subdirectorios anidados permitidos (ej. `coleccion/prenda/foto.webp`)? El sistema debe permitir subrutas internas siempre y cuando la resolución canónica permanezca estrictamente dentro del contenedor asignado.
- ¿Qué ocurre si un archivo gráfico vectorial no contiene scripts pero incluye enlaces externos o fuentes remotas? Las políticas de seguridad del navegador deben neutralizar solicitudes externas no autorizadas desde el origen del servicio.
- ¿Qué ocurre si un intermediario o balanceador de carga institucional legítimo está presente? El sistema debe permitir la configuración controlada de listas de confianza de intermediarios de red sin activar la confianza indiscriminada global.
- ¿Qué ocurre si un cliente accede detrás de múltiples NATs/proxies anidados (ej. corporate proxy → CDN → load balancer)? La configuración `TRUSTED_PROXIES` DEBE incluir la **cadena completa** de IPs/CIDRs en orden de confianza (client → proxy1 → proxy2 → LB). El sistema validará que la IP remota inmediata coincida con el último hop declarado y consumirá el IP correspondiente en `X-Forwarded-For` (contando desde la derecha).
- ¿Qué ocurre si una sesión expira de forma natural por tiempo límite antes de que el usuario cierre sesión? El sistema debe considerar la sesión inválida tanto por expiración temporal como por estado de revocación activa.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE confinar la resolución de activos multimedia al contenedor de almacenamiento previsto, rechazando terminantemente rutas absolutas, letras de unidad, secuencias de escape de directorio o referencias externas. Adicionalmente, el sistema DEBE: (a) decodificar recursivamente percent-encoding (`%2e%2e%2f`, `%252e%252e%252f`, doble codificación) antes de validar; (b) normalizar separadores (`\`, `/`, `\\`) a `/` POSIX; (c) resolver `.` y `..` canónicamente; (d) rechazar si la ruta resultante escapa del contenedor base (comparación `realpath` prefix-match). En operaciones de escritura (POST/PUT `/media/*`) y deduplicación interna, el sistema DEBE: (a) validar `storage_key` contra FR-002 **antes** de tocar disco; (b) resolver ruta destino con `realpath` y verificar `prefix-match` estricto contra contenedor base; (c) rechazar si archivo ya existe con hash distinto (colisión) → no sobrescribir, retornar HTTP 409 `storage_key_conflict`; (d) escribir en archivo temporal `.tmp.<uuid>` + `rename` atómico; (e) registrar auditoría `media.write` con `storage_key`, `sha256`, `size`, `operator_id`.
- **FR-002**: El sistema DEBE validar que las claves de almacenamiento de medios (`storage_key`) contengan solo `[a-z0-9._-]` (minúsculas, dígitos, punto, `_`, `-`), máx 255 chars, sin `..`, sin componente vacío, y sin iniciar/terminar con separador. Cualquier desviación DEBE ser rechazada con HTTP 400 antes de cualquier operación de FS.
- **FR-003**: La entrega de SVG DEBE incluir cabeceras obligatorias:
  - `Content-Security-Policy: default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`
  - `X-Content-Type-Options: nosniff`
  - `Content-Disposition: attachment; filename="<sanitized_name>.svg"`
  - `Cross-Origin-Resource-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: require-corp`
  - `Content-Type: image/svg+xml; charset=utf-8`
  La entrega DEBE forzar descarga (`attachment`) y **nunca** `inline`.
- **FR-003b**: Pre-persistencia, sanitizar SVG eliminando/neutralizando: `<script>`, atributos de evento (`on*`), `href`/`xlink:href` con esquemas no `data:` ni `https:` aprobados, referencias a fuentes externas (`<font-face>`, `<use xlink:href>`, `<image xlink:href>`), y declaraciones `<?xml-stylesheet?>`. **Validar MIME real** (`magic bytes`: `<?xml` + `<svg`) vs `Content-Type` declarado. Rechazar si discrepancia. Idempotente, sin falsos negativos.
- **FR-004**: Tipos de archivo visual permitidos: `image/webp`, `image/png`, `image/jpeg`, `image/avif`, `image/svg+xml`. **Validación obligatoria pre-persistencia**: (a) MIME por magic bytes (no por extensión); (b) dimensiones máx 8192×8192 px; (c) tamaño máx 10 MB (configurable `MAX_MEDIA_SIZE_MB`); (d) SVG: pasar sanitización FR-003b. **Entrega pública**: mismo conjunto de tipos + mismas cabeceras FR-003 (consistencia carga/entrega). Rechazo HTTP 415 `unsupported_media_type` con detalle solo en logs.
- **FR-005**: El sistema DEBE desactivar por defecto la confianza en cabeceras de reenvío (`X-Forwarded-For`, `X-Real-IP`, `Forwarded`), exigiendo declaración explícita vía variable de entorno `TRUSTED_PROXIES` (CIDR comma-separated, ej. `10.0.0.0/8,192.168.1.0/24,172.16.0.0/12`). Validación obligatoria: (a) parse fail-fast al arranque; (b) verificar que la IP remota inmediata coincida con el último hop declarado; (c) consumir solo el primer IP de `X-Forwarded-For` (el más a la izquierda) cuando la cadena completa sea confiable; (d) ignorar cabeceras si la variable no está configurada. Manejo de cabeceras anómalas: (a) múltiples `X-Forwarded-For` → concatenar con `, ` (RFC 7239) y procesar cadena completa; (b) `X-Forwarded-For` + `X-Real-IP` + `Forwarded` coexistentes → prioridad: `Forwarded` (RFC 7239) > `X-Forwarded-For` > `X-Real-IP`; (c) formato inválido (no IP, no CIDR, parsing error) → ignorar cabecera completa y caer a IP transporte directo; (d) IP resultante debe validarse contra `TRUSTED_PROXIES` (FR-005); (e) log `warn` estructurado `header_parsing_failed` con cabecera raw truncada 200 chars.
- **FR-006**: Rate limiting basado en IP validada (FR-005), resistente a spoofing. Umbrales **mínimos obligatorios**:
  | Superficie / Endpoint              | Límite (req) | Ventana | Burst | Acción al exceder          |
  |------------------------------------|--------------|---------|-------|----------------------------|
  | `/auth/login`, `/auth/callback`    | 10           | 1 min   | 5     | HTTP 429 + `Retry-After`   |
  | `/auth/logout`                     | 20           | 1 min   | 10    | HTTP 429                   |
  | `/media/*` (GET/HEAD)              | 120          | 1 min   | 30    | HTTP 429                   |
  | `/media/*` (POST/PUT/DELETE)       | 20           | 1 min   | 5     | HTTP 429                   |
  | `/api/admin/*`                     | 60           | 1 min   | 15    | HTTP 429                   |
  | `/api/public/*`                    | 100          | 1 min   | 25    | HTTP 429                   |
  | Resto `/api/*`                     | 60           | 1 min   | 15    | HTTP 429                   |
  **Cabeceras obligatorias en toda respuesta 429**: `Retry-After` (segundos enteros), `X-RateLimit-Limit` (límite ventana), `X-RateLimit-Remaining` (0), `X-RateLimit-Reset` (timestamp Unix ventana siguiente), `Content-Type: application/json`, body: `{ "error": "rate_limited", "retry_after": <sec> }`. Sin `X-Powered-By`, `Server`, ni detalles internos. Conteo en IP de transporte validada (no `X-Forwarded-For` sin proxy de confianza declarado).
- **FR-007**: El sistema DEBE registrar la revocación explícita de sesiones en el servidor al ejecutarse el cierre de sesión administrativa, invalidando cualquier reutilización de la credencial antes de su expiración cronológica.
- **FR-008**: Solicitud con credencial revocada/expirada/inexistente DEBE ser rechazada con **HTTP 401** idéntico en los tres casos (no distinguir). Body JSON: `{ "error": "unauthorized", "code": "SESSION_INVALID", "message": "Credenciales inválidas o expiradas" }`. Header: `WWW-Authenticate: Bearer error="invalid_token", error_description="Session invalid"`. Sin `X-Session-Revoked`, `X-Revocation-Reason`, ni timestamps en respuesta.
- **FR-009**: El registro de revocación (token revocation list) DEBE tener: TTL máximo **30 días** desde revocación; purga automática job programado (cron/pg_cron) cada 6 horas; índice único sobre `session_id_hash` (SHA-256) para O(1); límite duro **100,000 registros** por instancia (circuit breaker: rechazar logout nuevo si se supera + alerta crítica). Persistencia atómica con logout.
- **FR-010**: Todo rechazo por sesión revocada DEBE emitir evento de auditoría de seguridad estructurado (JSON) con campos obligatorios: `timestamp` (ISO 8601 UTC), `event_type: "session_replay_attempt"`, `session_id_hash` (SHA-256 truncado a 16 chars), `ip_client` (validada per FR-005), `user_agent`, `endpoint`, `reason: "revoked"`, `severity: "high"`. Sink de logs centralizado: stdout JSONL o syslog centralizado, sin PII adicional.
- **FR-011**: Ante indisponibilidad temporal del almacén de revocación (timeout > 500ms, error conexión, circuit breaker abierto), el sistema DEBE operar en modo **fail-closed**: (a) cache local en memoria (LRU, máx 10,000 entradas, TTL 5 min) de revocaciones confirmadas; (b) rechazar cualquier sesión no presente en cache como "potencialmente revocada" (HTTP 401 `session_unavailable`); (c) métrica `auth.revocation_check.failed` y alerta PagerDuty/ops; (d) auto-recuperación con health check 30s cuando almacén vuelva sano.
- **FR-012**: Protección DoS en uploads (`POST/PUT /media/*`): (a) límite tamaño **10 MB** por archivo (`MAX_MEDIA_SIZE_MB`, configurable, máx 50 MB); (b) streaming upload con backpressure (no buffer completo en memoria); (c) timeout lectura cuerpo **30s**; (d) rate limit estricto por IP validada (FR-006 tabla: 20 req/min escritura); (e) rechazo temprano `Content-Length` > límite → HTTP 413 `payload_too_large` sin leer body; (f) cuota diaria por operador: 500 uploads/día (configurable), exceso → HTTP 429 `quota_exceeded`.

### Key Entities *(include if feature involves data)*

- **Activo Multimedia (Media Asset)**: Representa el recurso visual almacenado; posee identificador canónico, clave de almacenamiento relativa y tipo de contenido validado.
- **Contexto de Petición de Red (Network Request Context)**: Representa los atributos de conexión del cliente entrante; determina la procedencia confiable y los contadores de consumo de cuota de solicitudes.
- **Sesión de Operador (Operator Session)**: Representa la autorización temporal concedida a un administrador autenticado; posee identificador unívoco, marca de tiempo de emisión, vigencia máxima y estado de validez/revocación en el servidor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los intentos de solicitar o escribir archivos fuera del contenedor asignado de medios son bloqueados sin exponer datos del servidor.
- **SC-002**: Ningún archivo vectorial servido por la plataforma puede ejecutar scripts activos en el contexto de seguridad del dominio de la aplicación.
- **SC-003**: 100% pruebas suplantación cabeceras fallan en evadir límites. **Método obligatorio**: Suite automatizada (k6/Jest) en staging: (1) 200 req/s `X-Forwarded-For` rotando IPs; (2) 200 req/s `X-Real-IP` spoofing; (3) 200 req/s `Forwarded: for=1.2.3.4`; (4) 200 req/s múltiples `X-Forwarded-For` conflictivos; (5) 200 req/s IP real sin proxy (baseline). Pase: todas superan umbral → 429 en ventana; cero evaden. Ejecución CI/CD pre-merge.
- **SC-004**: Tras el cierre de sesión de un operador, el 100% de los intentos subsecuentes de utilizar la credencial previa son rechazados inmediatamente.
- **SC-005**: Degradación p95 ≤ 5% post-hardening. **Metodología**: (1) Baseline: 10 min carga sostenida (k6, 50 VUs, ramp 2 min) `/media/*` y `/auth/me` **antes** hardening; registrar p50/p95/p99/error rate. (2) Post-hardening: prueba idéntica (mismo seed, entorno, hora ± 2h). (3) Comparación: p95_post ≤ p95_baseline * 1.05. Entorno: staging réplica prod. Herramienta: k6 v0.50+, reporte JSON artefacto CI.

## Assumptions

- Los archivos multimedia legítimos se organizan dentro de una raíz designada en el sistema o servicio de almacenamiento y no requieren acceso a ubicaciones externas del host.
- Los clientes y navegadores modernos de los operadores respetan las cabeceras estándar de aislamiento de contenido y atributos de cookies de sesión.
- Navegadores objetivo (Chrome ≥ 119, Firefox ≥ 119, Safari ≥ 16.4, Edge ≥ 119) soportan `COOP: same-origin`, `COEP: require-corp`, `CORP: same-origin`. Sin soporte: SVG **solo** `Content-Disposition: attachment` (nunca inline). Matriz **a documentar en** `docs/browser-support.md` **(generada en T028, Fase 7)**.
- En despliegues donde opere un proxy inverso corporativo o CDN, la lista de direcciones del proxy será configurada expresamente por el equipo de infraestructura.
- La invalidación de sesiones administrativas mantiene un registro de revocación ligero de bajo consumo que no impacta negativamente la base de datos ni la latencia.
- Clientes legacy (WebViews, crawlers) sin tolerancia nuevas cabeceras CSP/CORP/COEP/COOP: endpoint temporal `/media/v1/` (feature flag `LEGACY_MEDIA_ENDPOINT=true`, default false) que sirve **siempre** con `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff` (sin `sandbox` ni `require-corp`). Expiración hardcoded 90 días → removal v2.0.
- Frontera responsabilidad IPs confiables: **Infraestructura** (DevOps/NetOps) declara `TRUSTED_PROXIES` (CIDR de proxies/CDN/LB bajo su control). **Aplicación** valida que IP remota inmediata coincida con último hop declarado y consume `X-Forwarded-For` contando desde la derecha. **No** es responsabilidad de la app validar topología de red, salud de proxies, ni cadena de confianza más allá del último hop configurado. Cambios en topología → actualización `TRUSTED_PROXIES` + reload app (sin deploy).
