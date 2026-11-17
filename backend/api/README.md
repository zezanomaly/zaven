# ZAVEN API · Capa de Aplicación FastAPI

Capa delgada de orquestación backend construida sobre **FastAPI**, **Python 3.12** y **psycopg 3 asíncrono**, gobernada por la [Constitución del proyecto (v1.2.0)](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md).

La API actúa como orquestador ligero para validación de esquemas, mapeo de excepciones HTTP, despacho asíncrono de tareas, autenticación administrativa con Google OIDC + PKCE y gestión de activos multimedia en Cloudinary. **Las reglas de negocio críticas y la integridad relacional son garantizadas por el motor PostgreSQL 16**.

Documentación de diseño: [`backend/docs/15-api-fastapi.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/docs/15-api-fastapi.md). Contrato OpenAPI 3.1: [`openapi.json`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/openapi.json).

---

## 1. Superficies y Seguridad

| Superficie | Prefijo | Rol de BD | Nivel de Aislamiento | Mecanismo de Autenticación |
|---|---|---|---|---|
| **Pública** | `/v1` | `zaven_web` | `REPEATABLE READ, READ ONLY` | Ninguna; protección anti-spam honeypot + rate limit por IP (5 req/min). |
| **Autenticación** | `/auth` | N/A | Transaccional | Google OAuth 2.0 (OIDC) + PKCE (`S256`), state HMAC-SHA256, emisión de cookie `zaven_admin_session`. |
| **Administración** | `/admin/v1` | `zaven_admin` | `READ COMMITTED` | Cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`). Claves Bearer legadas prohibidas en `prod`. Fija `zaven.actor`. |
| **Operación** | `/healthz`, `/readyz` | Dual | Inspección de pools | Ninguna. `/healthz` (liveness sin dependencia PG); `/readyz` (readiness con pools activos; 503 degradado con `Retry-After: 2` en dev). |

---

## 2. Puesta en Marcha

### 2.1 Entorno Virtual e Instalación
```bash
python -m venv .venv

# Linux / macOS:
source .venv/bin/activate
# Windows (PowerShell):
.venv\Scripts\Activate.ps1

pip install -r requirements.txt
cp .env.example .env
```

### 2.2 Configuración y Servidor de Desarrollo
Configure en `.env` las credenciales de base de datos (`ZAVEN_DATABASE_URL_WEB` y `ZAVEN_DATABASE_URL_ADMIN`), credenciales de Google OAuth y de Cloudinary.

```bash
# Iniciar Uvicorn con auto-recarga
uvicorn app.main:app_factory --factory --reload --port 8000
```

- API Base: `http://localhost:8000`
- Documentación OpenAPI Swagger: `http://localhost:8000/docs` (activa en `dev`/`test`, desactivada en `prod`)
- Liveness check: `http://localhost:8000/healthz`
- Readiness check: `http://localhost:8000/readyz`

### 2.3 Generación del Contrato OpenAPI
```bash
# Exportar y verificar que openapi.json esté sincronizado con el código
python scripts/export_openapi.py --check
```

---

## 3. Pruebas Automatizadas

```bash
# Ejecutar suite completa con pytest (pruebas de integración contra PostgreSQL real)
python -m pytest

# Ejecutar con análisis de cobertura
pytest --cov=app tests/

# Pruebas de contrato OpenAPI
pytest tests/test_contract.py
```

Las pruebas de integración construyen el catálogo mediante la API de administración, validan la publicación diferida al `COMMIT`, ejercitan el doble opt-in asíncrono, la prevención de saldo negativo de inventario bajo concurrencia y la propagación inmutable de `zaven.actor` a `audit.change_log`.

---

## 4. Endpoints de la API

### 4.1 Endpoints Públicos (`/v1`)
Consumidos por el Storefront público en Astro. No exponen identificadores internos (`id`, `product_id`, `variant_id`) ni existencias numéricas (solo disponibilidad semántica: `available`, `low_stock`, `sold_out`).

- `GET /v1/collections`: Listado de colecciones activas (`live` o `upcoming`) ordenadas por fecha de drop.
- `GET /v1/collections/{slug}/products`: Catálogo de prendas de una colección activa (404 si la colección es teaser aún no lanzada).
- `GET /v1/products`: Búsqueda facetada (`q`, `collection`, `size`, `fit`, `min_price`, `max_price`, `only_available`).
- `GET /v1/products/{slug}`: Ficha técnica detallada: variantes, imágenes, guía de medidas de corte y disponibilidad.
- `POST /v1/leads`: Registro de interesados ("avísame"). Incluye campo señuelo honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), limitación de tasa por IP, despacho de correo en segundo plano vía `BackgroundTasks` (< 200 ms) y respuesta uniforme `202 Accepted` para evitar ataques de enumeración de usuarios.
- `POST /v1/subscriptions/confirm`: Confirmación de suscripción por doble opt-in mediante digest SHA-256 recibido en correo. Exige método `POST` (nunca `GET`).
- `POST /v1/subscriptions/unsubscribe`: Baja de suscripción inmediata e idempotente mediante el identificador público `lead_id` (UUID).

### 4.2 Endpoints de Autenticación (`/auth`)
- `GET /auth/google/start`: Inicia flujo Authorization Code con PKCE (`S256`), emite `state` firmado (TTL 300s) y redirige a Google.
- `GET /auth/google/callback`: Valida PKCE, intercambia código por tokens, valida criptográficamente el `id_token` contra JWKS de Google, aplica filtro *fail-closed* contra lista blanca (`ZAVEN_ADMIN_ALLOWED_EMAILS` / `ZAVEN_ADMIN_ALLOWED_DOMAIN`) y emite la sesión en cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`).
- `GET /auth/me`: Sincroniza e hidrata los datos del operador autenticado para el cliente frontend.
- `POST /auth/logout`: Revoca la sesión e invalida la cookie del operador.

### 4.3 Endpoints Administrativos (`/admin/v1`)
Requieren cookie de sesión válida `zaven_admin_session` (o token Bearer legado únicamente en `dev`/`test`).

- **Multimedia y Almacenamiento (Cloudinary):**
  - `POST /admin/v1/media/upload`: Carga de imágenes (`multipart/form-data`, máx. 10 MB = 10,485,760 bytes, formatos `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) hacia la carpeta `zaven/` en Cloudinary. Deduplicación por hash SHA-256 en `zaven.media_assets` y validación de `alt_text` obligatorio o `is_decorative=true`.
  - `POST /admin/v1/media-assets`: Registro manual de metadatos de imágenes.
- **Catálogo:**
  - `GET /admin/v1/reference`: Diccionarios de referencia (tallas, colores, cortes, técnicas).
  - `POST /admin/v1/colors`, `PATCH /admin/v1/colors/{code}`: Creación y edición de colores del catálogo.
  - `POST /admin/v1/collections`, `PATCH /admin/v1/collections/{slug}`: Creación y actualización de colecciones.
  - `POST /admin/v1/products`, `PATCH /admin/v1/products/{code}`: Creación y modificación de prendas (publicación validada al `COMMIT`).
  - `POST /admin/v1/products/{code}/variants`, `PATCH /admin/v1/variants/{sku}`: Variantes y SKU inmutable (`ZVN-{PIEZA}-{COLOR}-{TALLA}`).
  - `POST /admin/v1/products/{code}/media`: Asociación de fotos y portadas por color.
  - `POST /admin/v1/size-charts`, `PUT /admin/v1/size-charts/{id}/measurements`: Guías de medidas técnicas.
- **Inventario Contable (Append-Only):**
  - `GET /admin/v1/inventory`: Existencias actuales con filtros y alertas de bajo stock.
  - `POST /admin/v1/inventory/movements`: Registro de entradas, mermas o ajustes (actualiza `inventory_levels` vía trigger con bloqueo pesimista `FOR UPDATE`).
  - `GET /admin/v1/inventory/{sku}/history`: Historial contable inmutable de una variante.
- **Interesados y Habeas Data (Ley 1581):**
  - `GET /admin/v1/collections/{slug}/launch-list`: Lista de interesados confirmados para drop.
  - `POST /admin/v1/leads/{public_id}/anonymize`: Supresión a petición del titular con registro probatorio y redacción en bitácora.
- **Operaciones y Auditoría:**
  - `GET /admin/v1/ops/readiness`: Diagnóstico detallado de condiciones faltantes para publicar una prenda.
  - `GET /admin/v1/ops/integrity`: Verificación de invariantes complejas en el catálogo.
  - `GET /admin/v1/audit/records/{table}/{record_id}`: Historial de modificaciones de un registro.

---

## 5. Directrices Técnicas y Reglas de Desarrollo

1. **Inmutabilidad en capa de aplicación**: Value Objects, esquemas de configuración ([`Settings`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/config.py)) y contextos de seguridad ([`Actor`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/security.py)) deben definirse con Pydantic v2 congelados (`frozen=True`).
2. **Validación estricta de entrada**: Todos los esquemas de entrada administrativa deben heredar de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`.
3. **Pureza funcional**: Las funciones de dominio y transformadores evitan mutaciones globales, prescinden de I/O no inyectado y nunca mutan argumentos *in-place*.
4. **Manejo de transacciones**: NUNCA utilizar dependencias con `yield` para transacciones de escritura. Deben ejecutarse mediante bloques explícitos `async with db.admin(...)` dentro de las rutas para capturar fallos de restricciones diferidas al `COMMIT` y traducirlos a HTTP `422`.
5. **Regla de migración SQL**: Al adaptar o migrar consultas SQL, reemplazar siempre `?` por `%s` (o `%(param)s`), `cursor.lastrowid` por `RETURNING id`, y centralizar el acceso en el adaptador único [`app.db.Database`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/db.py).
6. **Mapeo explícito de excepciones**: Toda excepción previsible debe capturarse y transformarse en una instancia tipada de [`ApiError`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/errors.py). Prohibido silenciar con `except Exception: pass`.
