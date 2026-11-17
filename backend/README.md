# ZAVEN · Arquitectura de Datos y Backend API

Arquitectura de persistencia relacional PostgreSQL 16 y capa de aplicación backend FastAPI para la plataforma **ZAVEN** (marca colombiana de moda urbana conceptual e ilustrada), gobernada por la [Constitución del proyecto (v1.2.0)](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md).

Este subsistema soporta integralmente tanto el **Storefront Público Híbrido** como el **Backoffice Administrativo**, imponiendo reglas de negocio estrictas en el motor de base de datos, garantizando protección de datos personales (Habeas Data / Ley 1581 de 2012) y gestionando activos multimedia con Cloudinary.

---

## 1. Principios Constitucionales Rectores

Toda intervención en la base de datos o en la API backend debe cumplir rigurosamente los siguientes principios:

### I. Integridad en Motor e Inmutabilidad (Integrity First)
- **Restricciones en motor**: Saldos de inventario no negativos, integridad de publicación diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), estados y claves foráneas son garantizados por PostgreSQL. Ante fallos de restricciones diferidas al `COMMIT`, la API ejecuta rollback atómico integral y mapea el error a HTTP `422 Unprocessable Entity` sin admitir estados parciales.
- **Inventario append-only**: Queda prohibido ejecutar `UPDATE` directo sobre existencias (`inventory_levels`). Toda alteración de existencias se realiza mediante `INSERT` en `inventory_movements`, recalculando saldos vía triggers con bloqueo pesimista de fila (`FOR UPDATE`).
- **Inmutabilidad de auditoría**: Columnas de trazabilidad histórica, SKUs (`ZVN-{PIEZA}-{COLOR}-{TALLA}`), códigos y hashes SHA-256 están protegidas mediante disparadores de inmutabilidad (`tg_immutable_columns()`).
- **Inmutabilidad en capa de aplicación**: Value Objects, esquemas de configuración ([`Settings`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/config.py)) y contextos de seguridad utilizan modelos Pydantic congelados (`frozen=True`).
- **Capa delgada**: La API FastAPI actúa como orquestador ligero para validación de esquemas, mapeo de excepciones HTTP y despacho de tareas en segundo plano.

### II. Estándares de PostgreSQL, Conectividad y Migraciones SQL
- **Centralización obligatoria de conexiones**: Toda interacción con la base de datos se centraliza mediante el adaptador unificado del proyecto ([`app.db.Database`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/db.py) / `database_config.py`).
- **Reglas de migración SQL vinculantes**:
  1. Los placeholders posicionales `?` DEBEN reemplazarse por `%s` (o parámetros nombrados `%(param)s`).
  2. Las referencias a `cursor.lastrowid` DEBEN reemplazarse por cláusulas `RETURNING id` en sentencias de inserción.
- **Resiliencia de pools (`psycopg_pool`)**:
  - `Database.open()` ejecuta hasta 2 reintentos con retroceso exponencial (`1.0s` y `2.0s`) dentro de `pool_open_timeout_s=10.0s`, cerrando simétricamente el pool hermano ante fallas parciales.
  - En `prod`, el fallo de conexión al arranque termina de inmediato (*fail-fast*); en `dev`/`test`, arranca en modo degradado respondiendo HTTP `503` con cabecera `Retry-After: 2` en `/readyz`, manteniendo `/healthz` en HTTP `200` sin dependencia de PostgreSQL.
  - `Database.close()` es idempotente y aplica `timeout=2.0` segundos por pool para evitar trabajadores asíncronos huérfanos.
  - En Docker Compose, la API se conecta mediante el hostname interno `db` condicionado a `service_healthy`.
- **Transacciones de escritura asíncronas**: NUNCA utilizar dependencias con `yield` para transacciones de escritura. Se gestionan mediante bloques `async with db.admin(...)` dentro de las rutas para capturar excepciones al `COMMIT`.
- **Segregación de roles y pools de conexión**:
  - Peticiones públicas: `async with db.web() as conn` (rol `zaven_web`, aislamiento `REPEATABLE READ, READ ONLY`).
  - Peticiones administrativas: `async with db.admin(actor.audit_name) as conn` (rol `zaven_admin`, ejecutando `SELECT set_config('zaven.actor', %s, true)` con identidad `google:{email}` o `key:{name}`).
- **Nomenclatura uniforme**: Prefijos obligatorios `pk_`, `fk_`, `uq_`, `ux_`, `ix_`, `ck_`, `trg_`, `ctg_`, `tg_`. Máquinas de estado en columnas `text` con restricciones `CHECK` (sin tipos `ENUM`). Funciones `SECURITY DEFINER` con `search_path = zaven, pg_temp`.
- **Migraciones versionadas**: Pares `NNNN_nombre.up.sql` y `NNNN_nombre.down.sql` de 4 dígitos, ejecutadas con [`scripts/migrate.sh`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/scripts/migrate.sh). Prohibido ejecutar `down` en producción.

### III. Simplicidad, Mantenibilidad y Pureza Funcional
- **KISS y YAGNI**: Cero abstracciones especulativas o patrones prematuros.
- **Pureza funcional**: Las funciones de dominio y transformadores evitan mutaciones de variables globales o de módulo, prescinden de I/O no inyectado, no realizan mutaciones *in-place* sobre argumentos y retornan nuevas instancias derivadas.
- **Validación estricta de entrada**: Todos los esquemas de entrada administrativa en Pydantic heredan de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`.
- **Gestión explícita de excepciones**: Capturar únicamente excepciones previsibles y traducirlas a errores tipados ([`ApiError`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/errors.py)). Prohibido silenciar con `except Exception: pass`.
- **Convenciones lingüísticas**: Identificadores de código (tablas, columnas, variables, módulos) en inglés `snake_case`. Comentarios, documentación, mensajes de error y cláusulas `COMMENT ON` en español claro, profesional y neutro. Tablas en plural sin prefijos `tbl_`, claves primarias `id` de tipo `bigint GENERATED ALWAYS AS IDENTITY`.

### IV. Seguridad, Privacidad y Habeas Data Estricto (Ley 1581 de 2012)
- **Anti-enumeración de usuarios**: `POST /v1/leads` responde idénticamente con `202 Accepted` ante correos nuevos, duplicados o pendientes.
- **Protección anti-spam y captación asíncrona**: Formularios con señuelo honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), limitación de tasa por IP (5 req/min) y envío de correo de confirmación de doble opt-in en segundo plano vía `BackgroundTasks` respondiendo en < 200 ms.
- **Doble opt-in y hashing de tokens**: Captación nace en estado `pending` (vigencia 48h) con confirmación obligatoria por `POST`. Tokens almacenados exclusivamente como digest binario SHA-256 (`bytea`).
- **Derecho al olvido**: Supresión vía `anonymize_lead(public_id)` conservando registro probatorio de consentimiento y redacción automática en `audit.change_log`.
- **Autenticación OIDC + PKCE**: Acceso administrativo mediante Google OAuth 2.0 Authorization Code Flow con PKCE (`S256` sin relleno `=`), `state` firmado con HMAC-SHA256 (TTL 300s), verificación JWKS contra Google y filtrado *fail-closed* por lista blanca (`ZAVEN_ADMIN_ALLOWED_EMAILS` / `ZAVEN_ADMIN_ALLOWED_DOMAIN`). Sesión emitida en cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`). Claves Bearer legadas prohibidas en `prod`.
- **Gestión multimedia**: Carga vía `POST /admin/v1/media/upload` (máx. 10 MB, WebP/AVIF/JPEG/PNG/SVG) hacia Cloudinary, deduplicación por SHA-256 en `zaven.media_assets` y `alt_text` obligatorio.
- **Aislamiento de identificadores internos**: Columnas `id`, `product_id`, `variant_id` y existencias numéricas nunca se exponen al público. Únicamente se expone `public_id` (`uuid`).

---

## 2. Índice de Entregables Técnicos

| # | Entregable | Ubicación en el repositorio |
|---|---|---|
| 1 | Requisitos de datos, supuestos y decisiones | [`docs/01-requisitos-de-datos.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/01-requisitos-de-datos.md) |
| 2 | Entidades del dominio y reglas de negocio | [`docs/02-entidades-y-reglas.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/02-entidades-y-reglas.md) |
| 3 | Convenciones de nombres de base de datos | [`docs/03-convenciones-de-nombres.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/03-convenciones-de-nombres.md) |
| 4 | Modelos conceptual, lógico y físico | [`docs/04-modelado-y-normalizacion.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/04-modelado-y-normalizacion.md), [`diagrams/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/diagrams) |
| 5 | Diagramas Entidad-Relación interactivos | [`docs/diagramas-er.html`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/diagramas-er.html), `diagrams/*.mmd`, `diagrams/svg/` |
| 6 | DDL completo y migraciones versionadas | [`db/migrations/0001` a `0010`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db/migrations), [`docs/diccionario-datos.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/diccionario-datos.md) |
| 7 | Política de índices y optimización de planes | [`docs/07-indices.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/07-indices.md), `docs/evidencia-indices.txt` |
| 8 | Catálogo de consultas SQL con rol y parámetros | [`db/queries/*.sql`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db/queries), [`docs/08-consultas.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/08-consultas.md) |
| 9 | Runner de migraciones e integridad de ledger | [`docs/09-migraciones.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/09-migraciones.md), [`scripts/migrate.sh`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/scripts/migrate.sh) |
| 10 | Auditoría de esquema y control de derivas | [`docs/10-auditoria-esquema.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/10-auditoria-esquema.md), [`db/audit/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db/audit), `scripts/audit_schema.sh`, `scripts/check_drift.sh` |
| 11 | Seguridad, Ley 1581, copias y operación | [`docs/11-seguridad-y-operacion.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/11-seguridad-y-operacion.md) |
| 12 | Criterios de aceptación y pruebas de motor | [`docs/12-pruebas-y-aceptacion.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/12-pruebas-y-aceptacion.md), [`db/tests/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/db/tests) |
| 13 | Decisiones de arquitectura y ADRs | [`docs/05-motor-y-arquitectura-backend.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/05-motor-y-arquitectura-backend.md), [`docs/13-decisiones-tecnicas-adr.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/13-decisiones-tecnicas-adr.md) |
| 14 | Evolución del backend y hoja de ruta | [`docs/14-evolucion-del-backend.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/14-evolucion-del-backend.md) |
| 15 | Capa de aplicación FastAPI y contratos | [`api/`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api), [`docs/15-api-fastapi.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/15-api-fastapi.md) |

---

## 3. Puesta en Marcha Rápida

### Requisitos del Sistema
- PostgreSQL 16 (mínimo 15)
- Python 3.12 (mínimo 3.11)
- `psql`, `jq` y `bash`

### 3.1 Inicialización de Roles y Base de Datos
```bash
# 1. Crear roles del clúster (con superusuario postgres)
psql -U postgres -d postgres -f db/bootstrap/00_roles.sql

# 2. Asignar contraseña al rol propietario zaven_owner
psql -U postgres -d postgres -c "ALTER ROLE zaven_owner WITH LOGIN PASSWORD 'clave_propietario';"

# 3. Crear base de datos asignando al propietario
psql -U postgres -d postgres -c "CREATE DATABASE zaven OWNER zaven_owner TEMPLATE template0 ENCODING 'UTF8';"

# 4. Configurar permisos iniciales de conexión
psql -U postgres -d zaven -c "REVOKE ALL ON DATABASE zaven FROM PUBLIC;"
psql -U postgres -d zaven -c "GRANT CONNECT ON DATABASE zaven TO zaven_web, zaven_admin, zaven_analyst;"

# 5. Crear usuarios de servicio para la API
psql -U postgres -d zaven -c "CREATE ROLE api_public LOGIN PASSWORD 'clave_public' IN ROLE zaven_web;"
psql -U postgres -d zaven -c "CREATE ROLE api_admin LOGIN PASSWORD 'clave_admin' IN ROLE zaven_admin;"
```

### 3.2 Aplicación de Migraciones
```bash
export DATABASE_URL="postgresql://zaven_owner:clave_propietario@localhost:5432/zaven"

# Aplicar y verificar migraciones
scripts/migrate.sh up
scripts/migrate.sh verify
```

### 3.3 Verificación Completa Automatizada
```bash
# Ejecuta suite SQL completa, concurrencia, ida y vuelta de migraciones y auditoría de esquema
SUPERUSER=postgres scripts/run_tests.sh
```

---

## 4. Estructura de Directorios

```text
backend/
├── api/             # Capa de aplicación FastAPI (ver api/README.md)
├── db/              # Motor de base de datos relacional PostgreSQL 16
│   ├── audit/       # Instantánea de esquema y control de deriva
│   ├── bootstrap/   # Script inicial de roles de clúster (00_roles.sql)
│   ├── migrations/  # Migraciones versionadas NNNN_nombre.up/down.sql (0001 a 0010)
│   ├── queries/     # 34 consultas SQL con rol, parámetros e índices asociados
│   ├── seeds/       # Datos muestra y benchmarks (dev_sample_data.sql)
│   └── tests/       # Pruebas SQL de restricciones, integridad diferida y concurrencia
├── diagrams/        # Fuentes Mermaid (.mmd) y diagramas SVG generados
├── docs/            # Documentación técnica completa (01 a 15 y diccionario de datos)
├── scripts/         # Automatización: migrate, run_tests, audit_schema, check_drift
└── Makefile         # Comandos abreviados para administración y pruebas
```

---

## 5. Aseguramiento de Calidad (QA) y Compuertas Constitucionales

Toda contribución en el backend debe superar satisfactoriamente las siguientes compuertas de calidad:
1. **QG-1 (Funcionalidad)**: 100% de criterios de aceptación cumplidos.
2. **QG-2 (Pruebas Automatizadas)**: 100% de pruebas en verde (`pytest` en `backend/api/` y `scripts/run_tests.sh` en `backend/db/`). Cero pruebas desactivadas o alteradas. Pruebas de mutación (`mutmut`) en inventario, leads y auth.
3. **QG-3 (Tipado Estricto)**: Cero errores de tipado en `pyright`.
4. **QG-4 (Integridad de Esquema)**: Cero diferencias reportadas por `scripts/check_drift.sh`.
5. **QG-5 (Seguridad)**: Cero credenciales en código, identificación transaccional mediante `zaven.actor`, cookies `HttpOnly` y cumplimiento estricto de la Ley 1581.
6. **QG-6 (Documentación)**: Sincronización estricta de diccionarios, diagramas y `openapi.json`.
