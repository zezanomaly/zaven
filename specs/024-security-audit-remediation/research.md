# Research & Technical Decisions: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Feature**: [spec.md](./spec.md) | **Branch**: `024-security-audit-remediation` | **Date**: 2026-11-09

---

## 1. Confinamiento de Rutas y Prevención de Path Traversal (ZAV-SEC-01 / ZAV-SEC-05)

### Contexto y Problema
En `backend/api/app/main.py:146-175`, la entrega de medios locales usa `clean_key = Path(storage_key).as_posix().lstrip("/")` y luego `target = upload_dir / clean_key`. En Windows, si `storage_key` contiene una letra de unidad como `C:/Windows/win.ini` o `D:/.../.env`, `Path(upload_dir) / Path("C:/...")` descarta `upload_dir` y resuelve directamente a la ruta raíz de la unidad solicitada, permitiendo lectura arbitraria de archivos a atacantes no autenticados.

### Decisión Técnica
1. **Validación Sintáctica Fail-Fast**:
   - `storage_key` debe cumplir la expresión regular estricta: `^[a-z0-9._-]+(\/[a-z0-9._-]+)*$` con longitud máxima de 255 caracteres.
   - Prohibición explícita de `:` (dos puntos), `\\` (barra invertida), secuencias `..`, o componentes vacíos antes de cualquier llamada a sistema de archivos.
2. **Decodificación URL Recursiva**:
   - Aplicar `urllib.parse.unquote` en bucle (máximo 3 iteraciones) para neutralizar dobles o triples codificaciones (`%252e%252e%252f`). Si tras la decodificación se detectan caracteres no permitidos, rechazar de inmediato con HTTP 400 `invalid_path`.
3. **Resolución Canónica y Prefix-Match**:
   - Resolver canónicamente el contenedor base (`upload_dir.resolve()`) y la ruta destino candidata (`(upload_dir / clean_key).resolve()`).
   - Validar confinamiento estricto mediante `os.path.commonpath([str(target), str(base_dir)]) == str(base_dir)`.
4. **Escritura Atómica y Prevención de Colisiones**:
   - Toda escritura en `/media/*` escribe primero en `.tmp.<uuid4>` dentro del contenedor y luego ejecuta `os.replace` atómico.
   - Si ya existe un archivo con la misma clave pero diferente `sha256`, se aborta con HTTP 409 `storage_key_conflict`.
5. **Política de Error Uniforme**:
   - Errores de validación devuelven HTTP 400 sin detallar la estructura interna del sistema de archivos. Rutas no encontradas devuelven HTTP 404 estándar.

### Alternativas Consideradas y Descartadas
- *Uso de `os.path.abspath` únicamente*: Descartado porque no resuelve enlaces simbólicos ni previene resolución de letras de unidad en Windows.
- *Prefijar ciegamente con un subdirectorio*: Descartado porque si `clean_key` contiene `C:...`, `Path` en Windows sigue descartando el prefijo.

---

## 2. Aislamiento de Archivos Vectoriales SVG y Prevención de Stored XSS (ZAV-SEC-02)

### Contexto y Problema
En `main.py:172-175` y `catalog.py:61`, se admiten y sirven archivos `image/svg+xml` con `Access-Control-Allow-Origin: *` sin `Content-Security-Policy` ni `Content-Disposition: attachment`. Si un archivo SVG incluye `<script>` o manejadores de eventos como `onload`, el navegador ejecuta JavaScript en el origen de la aplicación, exponiendo cookies y tokens de operadores.

### Decisión Técnica
1. **Entrega Forzada como Adjunto (Attachment)**:
   - Toda respuesta HTTP que entregue un archivo vectorial (`image/svg+xml`) DEBE incluir `Content-Disposition: attachment; filename="<sanitized_name>.svg"` y prohibir `inline`.
2. **Cabeceras Obligatorias de Aislamiento de Origen**:
   - `Content-Security-Policy: default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`
   - `X-Content-Type-Options: nosniff`
   - `Cross-Origin-Resource-Policy: same-origin`
   - `Cross-Origin-Embedder-Policy: require-corp`
   - `Content-Type: image/svg+xml; charset=utf-8`
3. **Validación y Sanitización Pre-Persistencia**:
   - Detección de tipo MIME real por magic bytes (`<?xml` y `<svg` en los primeros 512 bytes). Si el `Content-Type` declarado discrepa, rechazo inmediato con HTTP 415 `unsupported_media_type`.
   - Sanitización determinista eliminando: `<script>`, atributos de evento `on*`, referencias a fuentes externas (`<font-face>`, `<use xlink:href>`, `<image xlink:href>`), y declaraciones `<?xml-stylesheet?>`.
4. **Estrategia para Clientes Legacy**:
   - Endpoint temporal `/media/v1/{storage_key:path}` bajo bandera de características `LEGACY_MEDIA_ENDPOINT=true` (desactivada por defecto). Sirve sin directivas restrictivas de `sandbox` pero forzando **siempre** `attachment` y `nosniff`, con expiración hardcoded a 90 días.

### Alternativas Consideradas y Descartadas
- *Permitir SVG inline con CSP permisivo*: Descartado por alto riesgo de bypass de XSS en navegadores más antiguos o con soporte CSP incompleto.
- *Renderizar SVG a PNG en el servidor con ImageMagick*: Descartado por introducir dependencia binaria pesada y potenciales vulnerabilidades de desbordamiento de búfer.

---

## 3. Identidad de Red Confiable y Blindaje de Rate Limiting (ZAV-SEC-03)

### Contexto y Problema
En `docker-compose.yml:63` y `ratelimit.py:43-48`, la variable `ZAVEN_TRUST_FORWARDED_FOR` estaba activa por defecto, permitiendo a clientes maliciosos manipular la cabecera `X-Forwarded-For` para eludir límites de tasa e inundar endpoints de autenticación y captación de leads.

### Decisión Técnica
1. **Configuración Explícita `TRUSTED_PROXIES`**:
   - Eliminar `trust_forwarded_for: bool` y reemplazarla por `trusted_proxies: list[ip_network]` configurada mediante variable de entorno `ZAVEN_TRUSTED_PROXIES` (notación CIDR separada por comas, ej. `10.0.0.0/8,172.16.0.0/12,192.168.0.0/16`).
   - Validación fail-fast durante el arranque del servicio (`lifespan` en FastAPI).
2. **Algoritmo de Resolución de IP de Cliente**:
   - Si `request.client.host` no está dentro de ninguna de las redes declaradas en `TRUSTED_PROXIES`, la IP remota directa es la ÚNICA utilizada; se ignoran todas las cabeceras de reenvío (*fail-closed*).
   - Si la IP remota coincide con un proxy de confianza:
     - Prioridad de cabeceras: `Forwarded` (RFC 7239) > `X-Forwarded-For` > `X-Real-IP`.
     - Múltiples cabeceras se concatenan según RFC 7239.
     - Se itera la cadena de IPs de derecha a izquierda descartando los saltos confiables; la primera IP no perteneciente a `TRUSTED_PROXIES` se selecciona como IP de cliente.
     - Si hay errores de parseo, se descarta la cabecera, se registra log estructurado `warn: header_parsing_failed` y se utiliza la IP de transporte directo.
3. **Estructura Cuantitativa de Rate Limiting por Superficie**:
   - Instancias independientes de `RateLimiter` por superficie:
     - `/auth/login`, `/auth/callback`: 10 req/min, burst 5
     - `/auth/logout`: 20 req/min, burst 10
     - `/media/*` (GET/HEAD): 120 req/min, burst 30
     - `/media/*` (POST/PUT/DELETE): 20 req/min, burst 5
     - `/api/admin/*`: 60 req/min, burst 15
     - `/api/public/*`: 100 req/min, burst 25
     - Resto `/api/*`: 60 req/min, burst 15
4. **Respuesta Estandarizada HTTP 429**:
   - Cabeceras: `Retry-After: <seg>`, `X-RateLimit-Limit: <lim>`, `X-RateLimit-Remaining: 0`, `X-RateLimit-Reset: <epoch>`.
   - Payload JSON: `{"error": "rate_limited", "retry_after": <seg>}`.

### Alternativas Consideradas y Descartadas
- *Confianza ciega en el primer elemento de `X-Forwarded-For`*: Descartado porque el atacante puede inyectar cualquier valor a la izquierda.
- *Rate limiting con Redis*: Descartado para la capa de proceso individual por principio de simplicidad (KISS); el limitador en memoria `RateLimiter` con sliding window satisface los requerimientos dentro del contenedor, complementado por PostgreSQL para persistencia de revocaciones.

---

## 4. Revocación de Sesiones del Lado Servidor (ZAV-SEC-04)

### Contexto y Problema
En `auth.py:207-220` y `oauth.py:319-376`, el endpoint `/auth/logout` únicamente borraba la cookie en la respuesta HTTP. Como los JWTs de sesión tienen un TTL de 8 horas, cualquier token extraído antes del logout permanece válido hasta su expiración cronológica.

### Decisión Técnica
1. **Persistencia en PostgreSQL (`zaven.revoked_tokens`)**:
   - Al invocar `/auth/logout`, se calcula el hash SHA-256 del token actual (`session_id_hash`).
   - Se inserta en la tabla `zaven.revoked_tokens` de forma atómica:
     ```sql
     INSERT INTO zaven.revoked_tokens (session_id_hash, actor, expires_at)
     VALUES (%s, %s, to_timestamp(%s))
     ON CONFLICT (session_id_hash) DO NOTHING;
     ```
2. **Caché Local LRU en Memoria con Contingencia Fail-Closed**:
   - Para no sobrecargar la base de datos en cada petición autenticada, FastAPI mantiene un caché LRU local (máx 10,000 entradas, TTL 5 min) de hashes revocados recientemente.
   - En caso de falla o timeout (>500ms) de la base de datos, el sistema opera en modo **fail-closed**: si el token no está validado como no revocado, se deniega el acceso con HTTP 401 `session_unavailable` y se emite la métrica `auth.revocation_check.failed`.
3. **Depuración Automática y Circuit Breaker**:
   - TTL máximo de 30 días para registros de revocación.
   - Tarea programada (job cada 6 horas vía `pg_cron` o script de mantenimiento) para eliminar registros donde `expires_at < clock_timestamp()`.
   - Límite duro de 100,000 registros por instancia con alerta crítica si se supera.
4. **Estandarización de Respuesta y Auditoría de Seguridad**:
   - HTTP 401 idéntico para sesiones revocadas, expiradas o inexistentes:
     `{"error": "unauthorized", "code": "SESSION_INVALID", "message": "Credenciales inválidas o expiradas"}`
     Cabecera: `WWW-Authenticate: Bearer error="invalid_token", error_description="Session invalid"`
   - Detección de replay: Todo intento de uso de token revocado emite un log JSON estructurado con `event_type: "session_replay_attempt"`, `session_id_hash` truncado a 16 caracteres, IP y endpoint.

### Alternativas Consideradas y Descartadas
- *Tokens de sesión en Redis con TTL*: Descartado para evitar añadir una dependencia de infraestructura externa adicional a la arquitectura monolítica modular de PostgreSQL 16 estipulada en la Constitución (Art. V).
- *Invalidar tokens cambiando la clave secreta global*: Descartado porque desconectaría a todos los administradores simultáneamente.

---

## 5. Protección DoS en Cargas Pesadas de Medios (FR-012)

### Contexto y Problema
Subidas masivas o concurrentes de archivos pesados pueden agotar la memoria del servidor o saturar el ancho de banda.

### Decisión Técnica
1. **Rechazo Temprano por `Content-Length`**:
   - Validación previa al consumo del cuerpo: si `Content-Length > 10,485,760` bytes (10 MB), responder inmediatamente con HTTP 413 `payload_too_large` sin consumir el búfer.
2. **Lectura por Streaming con Backpressure y Timeout**:
   - Timeout de lectura de 30 segundos.
   - Límite diario de 500 subidas por operador; exceso responde HTTP 429 `quota_exceeded`.

---

## Resumen de Decisiones de Arquitectura

| Componente | Vulnerabilidad / Requisito | Solución Adoptada |
|------------|----------------------------|-------------------|
| **`/media/{storage_key:path}`** | ZAV-SEC-01 / Path Traversal | Regex `[a-z0-9._-]`, unquote recursivo, `realpath` prefix-match, HTTP 400/404 uniforme. |
| **Entrega SVG** | ZAV-SEC-02 / Stored XSS | `Content-Disposition: attachment`, CSP restrictivo `default-src 'none'`, `nosniff`, sanitización XML. |
| **`ratelimit.py` / Red** | ZAV-SEC-03 / IP Spoofing | `TRUSTED_PROXIES` en notación CIDR, fail-closed por defecto, tabla multi-superficie, cabeceras 429 completas. |
| **`/auth/logout` / Sesiones** | ZAV-SEC-04 / Token Replay | Tabla `zaven.revoked_tokens` en PostgreSQL 16, caché LRU fail-closed, log de auditoría `session_replay_attempt`. |
| **Subida Multimedia** | FR-012 / DoS en Uploads | Rechazo temprano HTTP 413, streaming con backpressure, timeout 30s, cuota 500/día. |
