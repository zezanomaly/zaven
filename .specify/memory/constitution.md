<!--
Sync Impact Report:
- Version change: 1.2.0 -> 1.3.0
- List of modified principles:
  - II. Desarrollo Guiado por Pruebas y Verificación Empírica (Test-First & Evidence) -> Incorporación obligatoria de la Suite de Pruebas Adversariales, fuzzing basado en propiedades (Hypothesis >= 10,000 iteraciones / fast-check), compuerta de estabilidad de 3 corridas consecutivas y presupuestos de tiempo en CI.
  - IV. Seguridad, Privacidad y Habeas Data Estricto (Security & Privacy by Design) -> Incorporación de blindaje criptográfico estricto de JWT (RS256 exclusivo, Google JWKS autorizado, rechazo jku/x5u, anti-timing < 5ms p95), límites duros de procesamiento multimedia y bombas de descompresión según ADR-0007 (8192px / 32 MP / 25 MB / ratio 100:1 / 300 frames), defensa contra spoofing de IP en limitadores de tasa e inmunidad frontend (mXSS, contaminación de prototipos y DOM Clobbering).
- Added sections:
  - QG-7: Suite Hostil y Resiliencia Adversarial (Adversarial Quality Gate) en Quality Gates y Flujo de Verificación.
  - Directrices de Gobernanza y Trazabilidad de Hallazgos en ADVERSARIAL_FINDINGS.md validados por JSON Schema.
- Removed sections:
  - None
- Follow-up TODOs: None
-->

# ZAVEN Constitution

## Core Principles

### I. Integridad y Autoridad del Motor de Base de Datos e Inmutabilidad (Integrity First)
Las reglas de negocio críticas, la consistencia de inventario y la inmutabilidad de registros son impuestas estrictamente por el motor de base de datos PostgreSQL, anteponiendo la integridad a la comodidad:
- **Restricciones en motor**: Saldos no negativos, integridad diferida de publicación al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), estados y claves foráneas DEBEN ser garantizados por la base de datos. Ante fallos de restricciones diferidas al `COMMIT`, el backend DEBE ejecutar rollback atómico integral y mapear el error a HTTP `422 Unprocessable Entity` sin estados parciales.
- **Inventario append-only**: Queda prohibido ejecutar `UPDATE` directo sobre saldos de inventario (`inventory_levels`). Toda alteración de existencias DEBE realizarse mediante `INSERT` en `inventory_movements`, actualizando saldos vía triggers con bloqueo pesimista de fila y garantizando el cálculo inmutable del costo promedio ponderado (WAC).
- **Inmutabilidad de auditoría**: Las columnas de trazabilidad histórica, SKUs, códigos y hashes DEBEN estar protegidas mediante disparadores de inmutabilidad (`tg_immutable_columns()`).
- **Inmutabilidad en capa de aplicación**: Los Value Objects, esquemas de configuración y contextos de seguridad en FastAPI DEBEN utilizar modelos Pydantic congelados (`frozen=True`) para garantizar inmutabilidad en memoria.
- **Capas delgadas**: La API FastAPI actúa como orquestador ligero para validación de esquemas, mapeo de excepciones HTTP y despacho de tareas en segundo plano. La interfaz frontend NO DEBE contener lógica de negocio crítica ni sensible.
*Justificación*: Asegura consistencia de datos irreversible frente a fallos de red o errores lógicos en capas cliente o servidor.

### II. Desarrollo Guiado por Pruebas y Verificación Empírica (Test-First & Evidence)
Todo cambio funcional o corrección de defectos DEBE regirse estrictamente por la metodología Test-Driven Development (TDD) y respaldarse con evidencia verificable de ejecución:
- **Ciclo Red-Green-Refactor**: Ninguna implementación de código de producción puede comenzar sin una prueba automatizada previa que falle por la causa esperada.
- **Pirámide de pruebas obligatoria**: Toda entrega DEBE incorporar pruebas unitarias aisladas (`pytest` en backend y `vitest` en frontend), pruebas de integración contra PostgreSQL real, pruebas de contrato OpenAPI (`openapi.json`), pruebas de límites/casos negativos y suites de no regresión.
- **Pruebas adversariales y fuzzing basado en propiedades**: Los 7 flujos críticos del sistema DEBEN estar cubiertos por pruebas adversariales en `tests/adversarial/` utilizando Hypothesis en backend (perfil `adversarial-ci` con `max_examples >= 10000`, `deadline=None`, `suppress_health_check=[too_slow]`) y `fast-check` en frontend (≥ 2,000 iteraciones en local y ≥ 10,000 en CI).
- **Compuerta de estabilidad consecutiva (Zero False Positives)**: Antes de considerar completada o lista para merge cualquier suite de seguridad o funcionalidad crítica, DEBE demostrar una tasa de aprobación del 100% a lo largo de 3 corridas consecutivas sin fallos intermitentes ni falsos positivos.
- **Congelamiento de código durante auditoría hostil**: La implementación de suites adversariales DEBE respetar el congelamiento estricto (*code freeze*) de código productivo existente (`backend/api/app/`, `frontend/src/`) y pruebas unitarias preexistentes.
- **Pruebas de mutación (`mutmut`)**: Módulos críticos (inventario, publicación diferida, Habeas Data y autenticación) DEBEN ser validados contra mutantes intencionales para certificar la solidez de las aserciones.
- **Verificación empírica no negociable**: Ningún componente o prueba se considerará funcional sin la ejecución real del comando y la presentación de su salida literal clasificada bajo la taxonomía: (1) Ejecutada y aprobada, (2) Ejecutada y fallida, (3) Pendiente, o (4) No disponible en el entorno. Queda prohibido afirmar éxito sin evidencia o desactivar/alterar pruebas para aparentar cumplimiento.
*Justificación*: Previene la introducción de regresiones silenciosas, blinda el sistema contra vectores estocásticos y garantiza software robusto, resiliente y auditable.

### III. Simplicidad, Mantenibilidad y Diseño Limpio (Clean Code & SOLID)
El código DEBE ser autoexplicativo, mantenible, libre de complejidad innecesaria y apegado a principios reconocidos de ingeniería de software:
- **KISS y YAGNI**: Queda prohibida la introducción de abstracciones especulativas, capas intermedias artificiales, patrones prematuros o deuda técnica temporal.
- **Alta cohesión y bajo acoplamiento (SOLID)**: Separación estricta de responsabilidades entre enrutadores, esquemas y adaptadores de acceso a datos. Inyección de dependencias mediante `Depends(...)` en FastAPI.
- **Pureza funcional**: Las funciones de dominio y transformadores DEBEN evitar la mutación de variables globales o de módulo, prescindir de I/O no inyectado, evitar mutaciones *in-place* sobre argumentos y retornar nuevas instancias o copias profundas derivadas.
- **Gestión explícita de excepciones**: Capturar únicamente excepciones previsibles y traducirlas a errores tipados (`ApiError`). Queda prohibido silenciar excepciones con `except Exception: pass`.
- **Validación estricta de entrada**: Todos los esquemas de entrada administrativa en Pydantic DEBEN heredar de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`.
- **Arquitectura CSS modular y cero duplicación**: En el frontend, `global.css` (máximo 80 líneas) y `tokens.css` (máximo 25 líneas) DEBEN actuar exclusivamente como orquestadores de `@layer` e `@import`. Queda prohibido duplicar vistas o componentes para soportar temas claro y oscuro; la variación cromática DEBE gestionarse exclusivamente mediante tokens semánticos CSS y el atributo `data-theme`.
- **Convenciones lingüísticas**: Identificadores de código (tablas, columnas, variables, módulos) en inglés `snake_case`. Comentarios, documentación técnica, mensajes de usuario y cláusulas `COMMENT ON` en español claro, profesional y neutro. Tablas en plural sin prefijos `tbl_`, claves primarias `id` de tipo `bigint GENERATED ALWAYS AS IDENTITY`.
*Justificación*: Facilita la legibilidad y predictibilidad del código base, evitando colisiones de especificidad y reduciendo costos de mantenimiento.

### IV. Seguridad, Privacidad y Habeas Data Estricto (Security & Privacy by Design)
La protección de datos personales, la criptografía defensiva y el blindaje de acceso son requerimientos operativos y legales de máximo rango:
- **Cumplimiento Ley 1581 de 2012 (Colombia)**: Protección rigurosa de datos personales. Queda prohibida la enumeración de usuarios: `POST /v1/leads` DEBE responder idénticamente con `202 Accepted` ante correos nuevos, duplicados o pendientes.
- **Protección anti-spam y captación asíncrona**: Los formularios públicos de captación DEBEN incluir un campo señuelo (*honeypot*) transparente y accesible (`aria-hidden="true"`, `tabindex="-1"`) y limitación de tasa por IP (máximo 5 solicitudes/minuto). El envío del correo de confirmación de doble opt-in DEBE procesarse en segundo plano mediante `BackgroundTasks` respondiendo en menos de 200 ms.
- **Doble opt-in y vigencia**: Toda captación pública nace en estado `pending` y exige confirmación de suscripción en una ventana máxima de 48 horas mediante petición `POST` (nunca `GET`).
- **Hashing de tokens**: Los tokens de confirmación NUNCA deben almacenarse en texto claro; se almacena únicamente su digest SHA-256 binario (`bytea`).
- **Derecho al olvido y anonimización**: Las solicitudes de supresión de datos DEBEN ejecutarse mediante la función de base de datos `anonymize_lead(public_id)` conservando el registro probatorio de consentimiento, con redacción automática en `audit.change_log`.
- **Autenticación OIDC + PKCE y sesiones seguras**: El acceso administrativo DEBE emplear Google OAuth 2.0 Authorization Code Flow con PKCE (`S256` sin relleno `=`), validación de `state` firmado con HMAC-SHA256 (TTL 300s), verificación criptográfica de `id_token` contra JWKS de Google y filtrado *fail-closed* por lista blanca (`ZAVEN_ADMIN_ALLOWED_EMAILS` / `ZAVEN_ADMIN_ALLOWED_DOMAIN`). La sesión se emite exclusivamente en cookie `zaven_admin_session` con banderas `HttpOnly; Secure; SameSite=Lax` (prohibido exponer tokens en URLs). El uso de claves Bearer legadas (`ZAVEN_ALLOW_LEGACY_API_KEY=true`) queda restringido a `dev`/`test` y bloquea el arranque en `prod`.
- **Blindaje criptográfico de algoritmos JWT**: El sistema DEBE rechazar categóricamente cualquier credencial JWT cuyo header contenga un algoritmo distinto de `RS256` (prohibición explícita de `none`, `HS256`, `HS384`, `HS512`, `RS384`, `RS512`, `ES*`, `PS*`). La validación del `kid` DEBE realizarse exclusivamente contra el JWKS oficial de Google en caché (TTL 3600s, máx 1 refresco bajo demanda) denegando cabeceras `jku`/`x5u`.
- **Mitigación de ataques de canal lateral (Timing Attacks)**: La varianza temporal de respuesta p95 en validación de credenciales no DEBE exceder 5 ms bajo carga de 100 req/s, empleando comparaciones de tiempo constante o blinding criptográfico.
- **Límites duros contra bombas de descompresión multimedia (ADR-0007)**: Todo activo multimedia cargado DEBE ser validado antes de su decodificación en streaming, rechazando dimensiones > 8192×8192 px, área > 32 MP (33,554,432 px), tamaño > 25 MB o profundidad de color > 16 bits/canal. Se DEBE abortar de inmediato la descompresión si el ratio descomprimido/comprimido supera 100:1 o si formatos animados exceden 300 frames. Los archivos políglotas con scripts incrustados DEBEN ser rechazados.
- **Protección de rate limiting contra IP Spoofing**: El limitador de tasa DEBE ignorar cabeceras `X-Forwarded-For` de orígenes o proxies no autorizados, contabilizando la cuota exclusivamente sobre la conexión física de red o proxy de confianza registrado (`parsed_trusted_proxies`).
- **Inmunidad en frontend y sanitización de marcado rico**: Todo contenido enriquecido o renderizado en cliente DEBE neutralizar de forma determinista Mutation XSS (mXSS), contaminación de prototipos (`__proto__`, `constructor`) y suplantación de variables globales del documento (DOM Clobbering).
- **Aislamiento de identificadores internos**: Las columnas numéricas `id`, `product_id`, `variant_id` y existencias numéricas nunca se exponen al público. Únicamente se expone `public_id` (`uuid`).
- **Gestión segura de credenciales**: Cero secretos en repositorios, archivos versionados o trazas de logs. Toda configuración sensible DEBE inyectarse mediante variables de entorno prefijadas con `ZAVEN_` y toda cadena de conexión en logs DEBE enmascarar contraseñas (`postgresql://<user>:***@<host>:<port>/<db>`).
*Justificación*: Garantiza el cumplimiento normativo legal colombiano de privacidad y blinda la plataforma contra ataques CSRF, XSS, enumeración, descompresiones expansivas, canales laterales y fuga de credenciales.

### V. Estándares de PostgreSQL, Conectividad y Migraciones SQL
El acceso a datos, la migración de consultas y la estructuración del motor de base de datos DEBEN regirse por estándares uniformes y centralizados:
- **Centralización obligatoria de conexiones**: Toda interacción con la base de datos DEBE centralizarse mediante el adaptador unificado del proyecto (`app.db.Database` / `database_config.py`).
- **Reglas de migración SQL**: Al adaptar o migrar sentencias SQL (como transiciones desde SQLite hacia PostgreSQL):
  1. Los placeholders posicionales `?` DEBEN reemplazarse por `%s` (o parámetros nombrados `%(param)s`).
  2. Las referencias a `cursor.lastrowid` DEBEN reemplazarse por cláusulas `RETURNING id` en sentencias de inserción.
- **Resiliencia de pools (`psycopg_pool`) y observabilidad**:
  1. `Database.open()` DEBE ejecutar hasta `pool_open_retries=2` reintentos con retroceso exponencial (`1.0s` y `2.0s`) dentro de `pool_open_timeout_s=10.0s`, cerrando simétricamente cualquier pool hermano si la apertura resulta parcial.
  2. En producción (`prod`), el fallo de conexión al arranque DEBE terminar el proceso de inmediato (*fail-fast*); en `dev`/`test`, DEBE arrancar en modo degradado respondiendo HTTP `503` con cabecera `Retry-After: 2` en `/readyz` y manteniendo `/healthz` en HTTP `200` sin dependencia de PostgreSQL.
  3. `Database.close()` DEBE ser idempotente y aplicar `timeout=2.0` segundos por pool para evitar trabajadores asíncronos huérfanos.
  4. En entornos Docker Compose, la API DEBE conectarse mediante el hostname interno `db` condicionado a `service_healthy`.
- **Transacciones de escritura asíncronas**: NUNCA utilizar dependencias con `yield` para transacciones de escritura. DEBEN gestionarse mediante bloques `async with db.admin(...)` dentro de las rutas para capturar excepciones al `COMMIT` y traducirlas a HTTP `422`.
- **Segregación de roles y pools de conexión**:
  - Peticiones públicas: `async with db.web() as conn` (rol `zaven_web`, en aislamiento `REPEATABLE READ, READ ONLY`).
  - Peticiones administrativas: `async with db.admin(actor.audit_name) as conn` (rol `zaven_admin`, ejecutando `SELECT set_config('zaven.actor', %s, true)` con identidad `google:{email}` o `key:{name}`).
- **Nomenclatura y restricciones de base de datos**: Prefijos obligatorios `pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_`, `ctg_`, `tg_`. Máquinas de estado en columnas `text` con restricciones `CHECK` (evitando tipos `ENUM`). Funciones `SECURITY DEFINER` DEBEN fijar explícitamente `search_path = zaven, pg_temp`.
- **Migraciones versionadas**: Todo cambio de esquema DEBE componerse de pares `NNNN_nombre.up.sql` y `NNNN_nombre.down.sql` de 4 dígitos, con permisos `GRANT`/`REVOKE`, descripciones `COMMENT ON`, y ser ejecutadas mediante `scripts/migrate.sh`.
*Justificación*: Previene la dispersión en la conectividad, asegura la compatibilidad estricta con PostgreSQL, garantiza arranques y cierres limpios en contenedores y preserva la auditoría transaccional.

## Arquitectura y Restricciones Tecnológicas

- **Topología del Sistema**:
  - **Base de Datos (PostgreSQL 16)**: Modelada en `backend/db/` con esquemas `zaven` y `audit`, triggers diferidos de publicación, inventario por libro mayor inmutable y vistas `security_barrier`.
  - **Backend API (FastAPI)**: Implementado en `backend/api/app/` como capa delgada sobre `psycopg 3` asíncrono con pools duales resilientes, modelos Pydantic v2 congelados (`frozen=True`) para objetos inmutables, autenticación Google OAuth 2.0 (OIDC) + PKCE y gestión de activos en la nube.
  - **Frontend Backoffice y Storefront Público (Astro 5 + TypeScript)**:
    - *Backoffice*: Panel administrativo implementado en `frontend/` con arquitectura de hojas de estilo por capas (`@layer`), hidratación de sesión segura (`credentials: 'include'`), 4 estados obligatorios de interfaz (loading, success, empty, error), accesibilidad WCAG 2.1 AA (área táctil mínima de `44px` vía `--min-touch-target`, `:focus-visible` y soporte `prefers-reduced-motion`) y Modo Demostración aislado en `sessionStorage` (`zaven:demo:*`) sin tráfico de red externo.
    - *Storefront Público*: Pre-renderizado estático híbrido (SSG) con islas de cliente hidratadas bajo demanda (`client:visible` / `client:load`). Sincronización de variantes de prenda (color y talla) en URL (`?color=...&talla=...`) vía `history.replaceState` sin recarga. Canal de conversión comercial mediante compra asistida en WhatsApp con deeplink estructurado codificado en URI.
    - *Sistema Unificado de Temas*: Conmutación dinámica entre Dark Mode y Light Mode gobernada por el atributo `data-theme` en `<html>`, persistencia en `localStorage`, sincronización multi-pestaña mediante evento `storage` y script inline bloqueante anti-FOUC en `<head>`. Prohibida la bifurcación o duplicación de componentes visuales.
  - **Gestión Multimedia y Almacenamiento de Objetos (Cloudinary)**: Prohibido almacenar binarios de imágenes en PostgreSQL. La carga se realiza vía `POST /admin/v1/media/upload` (`multipart/form-data`, máximo 10 MB = 10,485,760 bytes en subida directa, formatos `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) hacia la carpeta `zaven/` en Cloudinary, con límites duros ADR-0007 (máx 25 MB, 8192px, 32 MP, ratio 100:1), deduplicación por hash `checksum_sha256` en `zaven.media_assets`, obligatoriedad de `alt_text` o `is_decorative=true` (`ck_media_assets_alt_text_or_decorative`) y ciclo de vida desacoplado.
  - **Sistema Visual, Tematización y Colores Dinámicos**:
    - Nivel 1 (Identidad Global): Colores estructurales obligatorios Asfalto (`#171717`), Marfil Cálido (`#F1ECE4`), Naranja Señal (`#EF4B23`) y Concreto (`#777770`), tipografía `Montserrat` y tokens modulares en `frontend/src/styles/tokens/` (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`) alineados con `data_zaven/identidad/ZAVEN_design_language.md`.
    - Nivel 2 (Gestión Dinámica de Colores): Soporte de paletas dinámicas administradas en backoffice con códigos hexadecimales normalizados, nombres semánticos e integración con selectores visuales de prendas sin CSS arbitrario hardcodeado.
- **Restricciones Expresas de Implementación**:
  - Prohibido inventar endpoints, modelos o dependencias que no correspondan a especificaciones aprobadas.
  - Prohibido almacenar binarios de imágenes en base de datos (únicamente metadatos, `storage_key` y `checksum_sha256`).
  - Prohibido ejecutar migraciones `down` en entornos de producción (únicamente corrección hacia adelante *forward-fix*).
  - Prohibido relajar o eliminar restricciones de integridad (`CHECK`, `NOT NULL`, llaves foráneas o triggers) para facilitar pruebas.
  - Prohibido realizar refactorizaciones no solicitadas en archivos ajenos a la tarea asignada.
  - Prohibido modificar código de producción durante el desarrollo o ejecución de suites adversariales (*code freeze*).

## Quality Gates y Flujo de Verificación

Toda intervención en el repositorio DEBE superar satisfactoriamente las siguientes compuertas de calidad antes de considerarse completa:

| Quality Gate | Condición de Aprobación Obligatoria |
|---|---|
| **QG-1: Criterios Funcionales** | La funcionalidad satisface el 100% de los criterios de aceptación y especificaciones del requerimiento. |
| **QG-2: Pruebas Automatizadas** | 100% de las pruebas aplicables pasan en verde (`pytest` en backend y `npm test --prefix frontend` con Vitest). Cero pruebas desactivadas, comentadas o silenciadas. |
| **QG-3: Análisis Estático y Build** | Cero errores de tipado reportados por `pyright` en backend y por `astro check` / `npm run build --prefix frontend` en frontend. |
| **QG-4: Integridad de Esquema** | Si se modifica la base de datos, `scripts/check_drift.sh` reporta cero diferencias con el snapshot esperado. |
| **QG-5: Seguridad y Privacidad** | Cero credenciales o secretos en código o logs, modelos públicos libres de identificadores internos numéricos, cookies administrativas `HttpOnly` y cumplimiento estricto de la Ley 1581 con protección anti-spam. |
| **QG-6: Documentación Sincronizada** | Documentación técnica (`README.md`, `AGENT.md`, diccionarios de datos y `openapi.json`) actualizada y sincronizada con los cambios realizados. |
| **QG-7: Resiliencia Hostil (Adversarial Gate)** | La suite adversarial de los 7 flujos críticos DEBE pasar al 100% en 3 corridas consecutivas limpias (0 falsos positivos) en CI, manteniendo los presupuestos de tiempo (< 30 min backend, < 15 min frontend) y registrando formalmente cualquier anomalía en `ADVERSARIAL_FINDINGS.md` validado contra su esquema JSON formal. |

## Governance

Esta constitución constituye la norma técnica suprema para el desarrollo y evolución de la plataforma ZAVEN:
- **Supremacía Constitucional**: Sus principios y directrices prevalecen sobre cualquier preferencia de implementación informal, atajo o práctica externa.
- **Procedimiento de Enmienda**: Cualquier modificación a los principios, directrices o compuertas de calidad requiere:
  1. Propuesta formal fundamentada y justificación técnica de impacto.
  2. Actualización simétrica del archivo `AGENT.md` y documentos de referencia en `backend/docs/`.
  3. Incremento del número de versión conforme a Semantic Versioning:
     - **MAJOR**: Remoción o redefinición retroincompatible de principios o políticas de gobernanza.
     - **MINOR**: Incorporación de un nuevo principio, sección o directriz materialmente expandida.
     - **PATCH**: Correcciones de redacción, erratas, aclaraciones o ajustes no semánticos.
- **Auditoría y Cumplimiento**: Todas las revisiones de código, pull requests y tareas ejecutadas por agentes de IA DEBEN certificar la adherencia a esta constitución antes de fusionar cambios a ramas principales.

**Version**: 1.3.0 | **Ratified**: 2026-10-25 | **Last Amended**: 2026-11-10
