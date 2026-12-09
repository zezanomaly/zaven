# ZAVEN · Plataforma de Moda Urbana Ilustrada

> **Estado del proyecto:** En desarrollo activo y gobernado por la [Constitución v1.3.0](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md).  
> **Backend y Base de Datos (Implementado):** Arquitectura de datos PostgreSQL 16 (`backend/db/`, 17 migraciones versionadas), capa de aplicación FastAPI (`backend/api/`) con pools duales resilientes, autenticación Google OAuth 2.0 (OIDC) + PKCE con RBAC `admin`/`marketing`, almacenamiento de activos en Cloudinary, control de inventario append-only, motor transaccional de pedidos (`/v1/cart/validate`, `/v1/checkout/whatsapp`, `/admin/v1/orders`), captación endurecida de leads con enfriamiento anti-*mail bombing* (`0017_leads_confirmation_cooldown`, taxonomía cerrada y auditoría sin PII) e integración de Email Marketing con Brevo API v3 (`/admin/v1/marketing/*`, `/v1/webhooks/brevo`).  
> **Frontend y Experiencia de Usuario (Implementado):** Aplicación Astro 5 (`frontend/`) con arquitectura híbrida SSG + Islas de cliente para el Storefront público, carrito persistente multi-pestaña con checkout asistido por WhatsApp (`ZVN-XXXXXXXX`), panel administrativo (Backoffice) accesible (`/admin/orders`, `/admin/pages`, etc.), sistema unificado de temas (Dark/Light) con mitigación anti-FOUC y Modo Demostración autónomo.  
> **Pasarelas de pago en línea automatizadas:** Desacopladas estructuralmente en `zaven.orders` (`payment_method`, `payment_status`, `payment_intent_id`, `paid_at`) y diferidas para fases futuras.

---

## 1. Presentación del proyecto

**ZAVEN** es una marca colombiana de moda urbana conceptual e ilustrada, centrada en colecciones de camisetas con identidad artística propia y producción limitada ("drops"). La plataforma web combina una experiencia visual inmersiva para el comprador final, un riguroso motor relacional donde las reglas de negocio críticas son invariantes de base de datos, y un backoffice administrativo integral con protección estricta de datos personales (Habeas Data / Ley 1581 de 2012 de Colombia).

### 1.1 Objetivo principal
Construir una plataforma digital modular, confiable y de alto rendimiento que combine:
1. **Storefront Público Híbrido**: Pre-renderizado estático (SSG) de ultra alto rendimiento con hidratación selectiva bajo demanda (`client:visible` / `client:load`), sincronización fluida de variantes en URL (`?color=...&talla=...`) y canal de conversión comercial mediante compra asistida en WhatsApp con mensajes contextuales estructurados.
2. **Modelo de datos con integridad en motor**: Invariantes de catálogo, publicación diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`), libro mayor de existencias append-only (`inventory_movements`), anonimización irreversible y auditoría transaccional garantizados por PostgreSQL 16.
3. **Backend desacoplado y seguro**: API FastAPI delgada sobre `psycopg 3` asíncrono con modelos inmutables Pydantic (`frozen=True`), contratos OpenAPI 3.1 estrictos, autenticación administrativa Google OIDC con PKCE (`S256`) y sesiones seguras en cookies `HttpOnly`.
4. **Backoffice administrativo integral**: Interfaz construida en Astro 5 y TypeScript tipado, con auditoría asistida de publicación, trazabilidad de inventario, analítica de lanzamiento y Modo Demostración sin red externa.

### 1.2 Alcance funcional de la versión actual

| Área / Funcionalidad | Estado de desarrollo | Detalle técnico en el repositorio |
|---|---|---|
| **Modelo de datos y restricciones** | **Implementado y verificado** | 17 migraciones versionadas en PostgreSQL 16 (`0001`–`0017`), esquemas `zaven` y `audit`, triggers diferidos de publicación, inventario por libro mayor inmutable (`cart_confirm`/`cart_cancel`), enfriamiento de confirmación de leads (`15 min` / máx. `3` despachos en `48 h`), máquina de estados de pedidos, tablas de Email Marketing/outbox cifrado AEAD/auditoría sin PII y vistas `security_barrier`. |
| **API REST Backend (FastAPI)** | **Implementado y verificado** | Superficie pública `/v1` (catálogo, páginas, leads, carrito y checkout WhatsApp), administrativa `/admin/v1` (catálogo, inventario, pedidos, páginas, ops), autenticación `/auth`, pools duales resilientes `psycopg_pool` y modelos Pydantic `frozen=True`. |
| **Autenticación Administrativa (OIDC + PKCE)** | **Implementado y verificado** | Google OAuth 2.0 Authorization Code Flow con PKCE (`S256`), validación de `state` HMAC-SHA256, verificación JWKS, cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`) y lista blanca de correos/dominios. |
| **Gestión Multimedia y Cloudinary** | **Implementado y verificado** | Carga vía `POST /admin/v1/media/upload` (máx. 10 MB, WebP/AVIF/JPEG/PNG/SVG) hacia Cloudinary, deduplicación transparente por hash SHA-256 en `zaven.media_assets` y `alt_text` obligatorio. |
| **Catálogo e inventario contable** | **Implementado y verificado** | Colecciones, piezas, variantes (color × talla), SKU inmutable (`ZVN-{PIEZA}-{COLOR}-{TALLA}`), fichas técnicas, medidas y movimientos append-only con bloqueo pesimista. |
| **Captación de interesados (Leads)** | **Implementado y verificado** | Doble opt-in con digest SHA-256 (48 h), enfriamiento atómico anti-*mail bombing* (`15 min` / tope `3` despachos, migración `0017`), protección anti-spam con honeypot accesible, limitación de tasa anti-spoofing (`5 req/min`), despacho asíncrono con reintentos exponenciales (`1m/5m/15m`) vía `BackgroundTasks` (< 200 ms), taxonomía cerrada (`VALIDATION_ERROR`, `RATE_LIMITED`, `TEMPORARY_UNAVAILABLE`) sin fuga interna, auditoría estructurada sin PII (`lead_audit.py`), timeout cliente `10 s`, 4 estados WCAG 2.1 AA y respuesta uniforme `202 Accepted` (anti-enumeración). |
| **Habeas Data y Auditoría (Ley 1581)** | **Implementado y verificado** | Bitácora en `audit.change_log` con instantáneas `jsonb`, captura de operador (`zaven.actor`), redacción de datos sensibles y supresión irreversible mediante `anonymize_lead()`. |
| **Storefront Público (Astro 5 SSG + Islas)** | **Implementado y verificado** | Páginas públicas (`/`, `/colecciones`, `/productos/[slug]`, `/confirmar`), galería interactiva de drops (`DropGallery`), selector reactivo de variantes y ficha técnica completa. |
| **Canal comercial vía WhatsApp** | **Implementado y verificado** | Enlace contextual asistido (`wa.me`) con mensaje preestructurado que codifica la prenda, variante de color y talla seleccionada por el cliente. |
| **Panel Administrativo (Backoffice Astro)** | **Implementado y verificado** | Vistas en `frontend/src/pages/admin/` (dashboard, colecciones, productos, inventario, leads, storefront, páginas `/admin/pages`, auditoría, colores), accesibilidad WCAG 2.1 AA y 4 estados de UI (loading, success, empty, error). |
| **Carrito de Compras, Checkout WhatsApp y Pedidos (`035`)** | **Implementado y verificado** | Carrito persistente en Storefront (`localStorage` `zaven:cart:v1`, sincronización multi-pestaña, drawer `<dialog>` nativo), validación y checkout autoritativo en servidor (`POST /v1/cart/validate`, `POST /v1/checkout/whatsapp` con código `ZVN-XXXXXXXX`, `wa.me` ≤ 2000 chars, idempotencia 60s, rate limit 5 req/min y honeypot) y gestión administrativa en `/admin/orders` (`/admin/v1/orders`) con descuento atómico (`cart_confirm`), reintegro condicional (`cart_cancel`), sincronización de pagos desacoplados y anonimización de notas Ley 1581. |
| **Campañas de Email Marketing con Brevo (`036`)** | **Implementado y verificado** | Módulo administrativo `/admin/marketing/campaigns` (migración `0016_brevo_email_campaigns`, `/admin/v1/marketing/*`, `POST /v1/webhooks/brevo`) con RBAC *fail-closed* `admin`/`marketing`, creación en borrador/inmediato con bloqueo `FOR UPDATE` (`409`), programación en `America/Bogota` (`UTC-5`, `>= 5 min`), sincronización asíncrona por lotes filtrada por finalidad Ley 1581, webhook nativo Bearer (`unsubscribed` + `bounced`), outbox cifrado AEAD Fernet (`FR-019`), métricas en tiempo real con semáforos KPI, Modo Demostración (`zaven:demo:marketing:*`) y guía en `docs/admin/brevo-campaigns.md`. |
| **CMS de Páginas del Storefront (`034`)** | **Implementado y verificado** | Gestión CRUD integral en `/admin/pages` (migración `0014_storefront_pages`, `/admin/v1/pages`, `/v1/pages`) para Nosotros, Contacto (con propagación global de WhatsApp), Preguntas Frecuentes (`#cuidados` + `FAQPage` JSON-LD), Política de Privacidad y Términos y Condiciones con triple blindaje de `#retracto` (UI + API + PostgreSQL `CHECK`), concurrencia optimista obligatoria y parser anti-XSS `O(n)`. |
| **Sistema Unificado de Temas** | **Implementado y verificado** | Conmutación dinámica Dark/Light gobernada por atributo `data-theme` en `<html>`, persistencia en `localStorage`, sincronización multi-pestaña y script bloqueante anti-FOUC en `<head>`. |
| **Modo Demostración Autónomo** | **Implementado y verificado** | Simulación completa de operaciones y endpoints en cliente vía `sessionStorage` (`zaven:demo:*`) sin dependencias de red activa. |
| **Pasarela de pago y checkout automatizado** | **Fuera de alcance v1** | Deliberadamente postergado a fases futuras; ventas canalizadas por compra asistida. |

---

## 2. Arquitectura tecnológica

La arquitectura se diseñó bajo el principio constitucional de **Integridad antes que comodidad (Integrity First)**: las reglas de negocio no descansan en la memoria de los clientes; el motor de base de datos las impone como invariantes matemáticas.

```mermaid
flowchart TD
    subgraph Clientes["Clientes y Consumidores"]
        NavPub["Navegador Web<br/>(Storefront Público)"]
        NavAdmin["Navegador Web<br/>(Backoffice Operador)"]
        WApp["WhatsApp Comercial<br/>(Compra Asistida)"]
    end

    subgraph Frontend["Frontend Unificado (Astro 5 + TypeScript)"]
        Storefront["Storefront Público SSG + Islas<br/>(Catálogo, DropGallery, Leads, Variantes)"]
        Backoffice["Panel Administrador Backoffice<br/>(Catálogo, Stock, Auditoría, Publicación)"]
        ThemeEngine["Sistema de Temas Unificado<br/>(data-theme, Anti-FOUC, Tokens CSS)"]
        DemoEngine["Modo Demostración<br/>(sessionStorage zaven:demo:*)"]
    end

    subgraph AuthMedia["Servicios Externos Integrados"]
        GoogleOIDC["Google OAuth 2.0 / OIDC<br/>(PKCE S256 + JWKS)"]
        CloudinarySvc["Cloudinary Object Storage<br/>(Optimización f_auto,q_auto)"]
    end

    subgraph Backend["Capa de Aplicación (FastAPI)"]
        APIPub["Router Público /v1<br/>(Catálogo, Leads, Doble Opt-in)"]
        APIAuth["Router Autenticación /auth<br/>(Google Start, Callback, Cookie HttpOnly)"]
        APIAdmin["Router Admin /admin/v1<br/>(Catálogo, Inventario, Upload, Ops)"]
        APISec["Seguridad y Rate Limiting<br/>(Honeypot, Cookies Seguras, Anti-Spam)"]
        Mailer["Servicio de Correo Asíncrono<br/>(BackgroundTasks < 200ms)"]
    end

    subgraph DB["Capa de Persistencia (PostgreSQL 16)"]
        PoolWeb[("Pool zaven_web<br/>REPEATABLE READ / READ ONLY")]
        PoolAdmin[("Pool zaven_admin<br/>DML, zaven.actor, Vistas Admin")]
        SchemaZaven["Esquema zaven<br/>(collections, products, variants, inventory, leads)"]
        SchemaAudit["Esquema audit<br/>(change_log append-only)"]
    end

    NavPub --> Storefront
    NavPub -.-> WApp
    NavAdmin --> Backoffice
    Storefront --> ThemeEngine
    Backoffice --> ThemeEngine
    Backoffice -. Demo .-> DemoEngine

    Storefront -->|HTTP GET/POST| APIPub
    Backoffice -->|Cookie HttpOnly| APIAdmin
    Backoffice -->|OIDC Flow| APIAuth
    APIAuth <--> GoogleOIDC
    APIAdmin <--> CloudinarySvc

    APIPub --> APISec
    APIAdmin --> APISec
    APIPub --> Mailer

    APIPub --> PoolWeb
    APIAdmin --> PoolAdmin

    PoolWeb --> SchemaZaven
    PoolAdmin --> SchemaZaven
    PoolAdmin --> SchemaAudit
    SchemaZaven -. Triggers .-> SchemaAudit
```

### 2.1 Responsabilidad de los componentes

1. **Base de Datos (PostgreSQL 16):**
   - Fuente de verdad definitiva e inviolable.
   - Aplica comprobaciones de dominio (`CHECK`), claves primarias sustitutas `id` (`bigint GENERATED ALWAYS AS IDENTITY`) y unicidad estricta.
   - Impone la **integridad diferida de publicación** al confirmar transacciones (`CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED`): ninguna prenda se publica sin ficha técnica, medidas, variante activa y portada. Ante error, se produce un rollback integral mapeado a HTTP `422`.
   - Gestiona el inventario como un **libro mayor inmutable append-only** (`inventory_movements` solo admite `INSERT`; `inventory_levels` es calculado exclusivamente por trigger con bloqueo pesimista de fila).
   - Registra auditoría genérica en `audit.change_log` con instantáneas `jsonb` de valores anteriores y nuevos, asociando el operador mediante `zaven.actor` (`google:{email}` o `key:{name}`) y redactando datos personales automáticamente.
   - Implementa segregación de privilegios en dos esquemas (`zaven` y `audit`) y roles dedicados (`zaven_owner`, `zaven_web`, `zaven_admin`, `zaven_analyst`).

2. **Backend API (FastAPI):**
   - Capa delgada de aplicación construida sobre Python 3.12 y `psycopg 3` asíncrono con pools duales resilientes (`psycopg_pool`).
   - Inmutabilidad en memoria: modelos Pydantic v2 congelados (`frozen=True`) para Value Objects, esquemas de configuración y contextos de seguridad; esquemas de entrada con `extra="forbid"` y `str_strip_whitespace=True`.
   - Traduce excepciones de base de datos a respuestas HTTP tipadas (`ApiError`), censurando detalles internos en la superficie pública.
   - Autenticación OIDC moderna: Google OAuth 2.0 con PKCE (`S256` sin relleno), validación de `state` firmado con HMAC-SHA256 (TTL 300s) y emisión exclusiva de sesión en cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`). Claves Bearer legadas bloqueadas en producción.
   - Subida multimedia a Cloudinary (`POST /admin/v1/media/upload`) con deduplicación por hash SHA-256, metadatos y `alt_text` obligatorio.
   - Protección anti-spam con honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), limitación de tasa por IP y despacho asíncrono de correo de doble opt-in vía `BackgroundTasks` respondiendo en menos de 200 ms.

3. **Frontend (Astro 5 + TypeScript):**
   - **Storefront Público Híbrido**: Renderizado estático (SSG) de máximo rendimiento con islas interactivas (`DropGallery` con WebGL/Three.js, filtros de catálogo, selector de variantes), enlace directo a WhatsApp con compra asistida y formularios de suscripción conformes a Ley 1581.
   - **Panel Administrativo (Backoffice)**: Interfaz estructurada sin frameworks reactivos pesados, manipulación DOM tipada en TypeScript, 4 estados obligatorios de vista (loading, success, empty, error), área táctil mínima de 44px (`--min-touch-target`) y navegación por teclado (WCAG 2.1 AA).
   - **Sistema Unificado de Temas**: Conmutación Dark/Light gobernada por el atributo `data-theme` en `<html>`, script inline bloqueante anti-FOUC en `<head>`, cero duplicación de componentes visuales y tokens semánticos CSS en `@layer`.

---

## 3. Estructura del repositorio

```text
ZAVEN/
├── .agents/                 # Habilidades y agentes para flujos de trabajo asistidos
├── .github/
│   └── workflows/
│       └── ci.yml           # Pipeline de CI (PostgreSQL 16, migraciones y pruebas)
├── .opencode/               # Configuración y comandos de automatización OpenCode
├── .specify/                # Especificaciones, templates y constitución del sistema
│   └── memory/
│       └── constitution.md  # Constitución del proyecto ZAVEN (v1.2.0)
├── backend/                 # Implementación de datos y backend API
│   ├── api/                 # Capa de aplicación FastAPI
│   │   ├── app/
│   │   │   ├── routers/
│   │   │   │   ├── admin/   # Endpoints de administración (/admin/v1)
│   │   │   │   │   ├── auth.py       # Google OAuth 2.0 (OIDC) + PKCE y sesión
│   │   │   │   │   ├── catalog.py    # Catálogo, piezas, variantes, upload multimedia
│   │   │   │   │   ├── common.py     # Dependencias y helpers comunes
│   │   │   │   │   ├── inventory.py  # Consulta y movimientos de stock
│   │   │   │   │   ├── ops.py        # Readiness de publicación y auditoría
│   │   │   │   │   └── people.py     # Lista de lanzamiento y supresión Habeas Data
│   │   │   │   └── public/  # Endpoints públicos (/v1)
│   │   │   │       ├── catalog.py    # Consulta de catálogo, colecciones y fichas
│   │   │   │       └── leads.py      # Captura de interesados y doble confirmación
│   │   │   ├── services/    # Servicios de dominio e integraciones externas
│   │   │   │   ├── catalog_service.py    # Lógica de dominio para catálogo
│   │   │   │   └── cloudinary_service.py # Cliente de subida y optimización Cloudinary
│   │   │   ├── cli.py       # Herramientas de CLI (generación de claves dev)
│   │   │   ├── config.py    # Configuración por entorno y secretos (Settings frozen=True)
│   │   │   ├── db.py        # Adaptador centralizado de pools psycopg_pool
│   │   │   ├── errors.py    # Mapeo de errores de PostgreSQL a ApiError HTTP
│   │   │   ├── mailer.py    # Adaptador de correo (consola dev / SMTP prod)
│   │   │   ├── main.py      # Fábrica FastAPI, middlewares, CORS y ciclo de vida
│   │   │   ├── oauth.py     # Criptografía OIDC, PKCE, validación JWKS y cookies
│   │   │   ├── ratelimit.py # Limitador de tasa en memoria por IP
│   │   │   ├── schemas_admin.py  # Modelos Pydantic administrativos (In extra='forbid')
│   │   │   ├── schemas_public.py # Modelos Pydantic públicos (sin IDs internos)
│   │   │   ├── security.py  # Seguridad, resolución de actores y dependencias
│   │   │   └── sqlutil.py   # Helpers para SQL parametrizado
│   │   ├── scripts/
│   │   │   └── export_openapi.py # Exportador y verificador del contrato OpenAPI
│   │   ├── tests/           # Suite de pruebas automatizadas con pytest
│   │   ├── Dockerfile       # Definición de contenedor de producción para la API
│   │   ├── openapi.json     # Contrato OpenAPI 3.1 generado y versionado
│   │   ├── pyrightconfig.json # Configuración de análisis estático Pyright
│   │   └── requirements.txt # Dependencias de producción y desarrollo
│   ├── db/                  # Arquitectura de datos PostgreSQL 16
│   │   ├── audit/           # Esquema esperado y scripts de auditoría de deriva
│   │   ├── bootstrap/       # Script inicial de roles de clúster (00_roles.sql)
│   │   ├── migrations/      # 10 migraciones versionadas (0001 a 0010, up y down)
│   │   ├── queries/         # Catálogo de 34 consultas SQL con rol y parámetros
│   │   ├── seeds/           # Datos semilla para desarrollo y benchmarks
│   │   └── tests/           # Pruebas SQL de restricciones, integridad y concurrencia
│   ├── diagrams/            # Diagramas de arquitectura y modelos de datos
│   ├── docs/                # Documentación técnica completa (01 a 15 y diccionario de datos)
│   ├── scripts/             # Automatización en Bash y Python (migrate, test, drift)
│   └── Makefile             # Atajos de ejecución de tareas frecuentes
├── data_zaven/              # Activos conceptuales y manuales de marca
│   └── identidad/
│       ├── matriz_copywriting.md            # Textos estratégicos y estructura
│       ├── ZAVEN_design_language.md         # Tokens de diseño, fuentes y medidas
│       └── zaven-manual-identidad-visual.md # Manual de marca y personalidad
├── frontend/                # Frontend unificado Astro 5 + TypeScript
│   ├── src/
│   │   ├── components/      # Componentes UI (Storefront público, Admin y Common)
│   │   ├── layouts/         # Layouts de página (PublicLayout.astro, AdminLayout.astro)
│   │   ├── lib/             # Clientes de API, demo storage, sanitizadores, WhatsApp
│   │   ├── pages/           # Rutas públicas (/, colecciones, productos) y admin (/admin/*)
│   │   ├── scripts/         # Controladores Vanilla TypeScript por módulo
│   │   ├── styles/          # Arquitectura CSS modular (@layer, tokens, tipografía)
│   │   │   ├── global.css   # Orquestador @layer (máximo 80 líneas)
│   │   │   ├── tokens.css   # Orquestador de importaciones (máximo 25 líneas)
│   │   │   └── tokens/      # _primitives, _semantic-dark, _semantic-light, _aliases
│   │   └── tests/           # Suite de pruebas unitarias y de integración con Vitest
│   ├── astro.config.mjs     # Configuración de Astro 5 (output: 'static')
│   ├── package.json         # Dependencias y scripts de Astro y Vitest
│   └── tsconfig.json        # Configuración TypeScript estricta
├── secrets/                 # Directorio de Docker Secrets para producción (gitignored)
│   └── README.md            # Guía detallada de gestión criptográfica de secretos
├── AGENT.md                 # Instrucciones y restricciones vinculantes para agentes de IA
└── README.md                # Documentación principal del repositorio
```

---

## 4. Requisitos previos

| Herramienta | Versión mínima | Propósito | Dónde se especifica |
|---|---|---|---|
| **Python** | `3.11` (recomendado `3.12`) | Entorno backend FastAPI y scripts de verificación | `backend/api/pyrightconfig.json`, `backend/api/Dockerfile` |
| **PostgreSQL** | `16` (mínimo `15`) | Servidor de base de datos relacional | `backend/docs/05`, `.specify/memory/constitution.md` |
| **Node.js** | `20.x+` (npm `10.x+`) | Compilación y ejecución de Astro 5 y Vitest | `frontend/package.json` |
| **psql** | Compatible con PG 15+ | Cliente SQL de línea de comandos para migraciones | `backend/scripts/migrate.sh`, `backend/scripts/run_tests.sh` |
| **jq** | `1.6+` | Procesamiento JSON en scripts de mantenimiento | `.github/workflows/ci.yml`, `backend/scripts/audit_schema.sh` |
| **Bash** | `4.0+` | Intérprete para los scripts de automatización | Linux, macOS o WSL en Windows |

---

## 5. Instalación y puesta en marcha

### 5.1 Base de datos (PostgreSQL 16)

1. **Creación de roles de clúster y base de datos:**  
   Con un superusuario de PostgreSQL (ej. `postgres`):
   ```bash
   # 1. Crear roles de grupo y usuario propietario
   psql -U postgres -d postgres -f backend/db/bootstrap/00_roles.sql

   # 2. Asignar contraseña a zaven_owner
   psql -U postgres -d postgres -c "ALTER ROLE zaven_owner WITH LOGIN PASSWORD 'clave_propietario';"

   # 3. Crear base de datos
   psql -U postgres -d postgres -c "CREATE DATABASE zaven OWNER zaven_owner ENCODING 'UTF8' TEMPLATE template0;"

   # 4. Asignar permisos iniciales de conexión
   psql -U postgres -d zaven -c "REVOKE ALL ON DATABASE zaven FROM PUBLIC;"
   psql -U postgres -d zaven -c "GRANT CONNECT ON DATABASE zaven TO zaven_web, zaven_admin, zaven_analyst;"

   # 5. Crear usuarios de servicio de la API
   psql -U postgres -d zaven -c "CREATE ROLE api_public LOGIN PASSWORD 'clave_public' IN ROLE zaven_web;"
   psql -U postgres -d zaven -c "CREATE ROLE api_admin LOGIN PASSWORD 'clave_admin' IN ROLE zaven_admin;"
   ```

2. **Ejecución y verificación de migraciones:**
   ```bash
   cd backend
   export DATABASE_URL="postgresql://zaven_owner:clave_propietario@localhost:5432/zaven"

   # Aplicar todas las migraciones
   scripts/migrate.sh up

   # Verificar integridad del ledger y checksums
   scripts/migrate.sh verify
   ```

3. **Carga opcional de datos semilla para desarrollo:**
   ```bash
   PGOPTIONS="-c zaven.allow_dev_seed=on" psql "$DATABASE_URL" -f db/seeds/dev_sample_data.sql
   ```

### 5.2 Backend API (FastAPI)

1. **Crear y activar entorno virtual:**
   ```bash
   cd backend/api
   python -m venv .venv

   # Linux / macOS:
   source .venv/bin/activate
   # Windows (PowerShell):
   .venv\Scripts\Activate.ps1
   ```

2. **Instalar dependencias:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configurar variables de entorno:**
   ```bash
   cp .env.example .env
   ```
   Edite `.env` con las credenciales de base de datos, Google OAuth y Cloudinary.

4. **Iniciar el servidor de desarrollo:**
   ```bash
   uvicorn app.main:app_factory --factory --reload --port 8000
   ```
   - API raíz: `http://localhost:8000`
   - Documentación Swagger interactiva: `http://localhost:8000/docs` (activa en `dev`/`test`)
   - Verificación de liveness: `http://localhost:8000/healthz`
   - Verificación de readiness con pool: `http://localhost:8000/readyz`

### 5.3 Frontend (Astro 5 + TypeScript)

1. **Instalación de dependencias:**
   ```bash
   cd frontend
   npm install
   ```

2. **Servidor de desarrollo:**
   ```bash
   npm run dev
   ```
   - Storefront público: `http://localhost:4321`
   - Panel de administración: `http://localhost:4321/admin/login`

3. **Verificación estática y pruebas unitarias:**
   ```bash
   npm run check    # Verificación estática con 0 errores TypeScript/Astro
   npm test         # Suite completa de pruebas con Vitest
   npm run build    # Compilación estática de producción (frontend/dist/)
   ```

---

## 6. Variables de entorno

La configuración de la API FastAPI se centraliza en [`backend/api/app/config.py`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/backend/api/app/config.py) mediante Pydantic Settings inmutable (`frozen=True`). Todas las variables utilizan el prefijo `ZAVEN_` o variables estándar de servicios cloud (`CLOUDINARY_*`).

| Variable | Tipo | Requerida | Valor por defecto | Descripción |
|---|---|:---:|---|---|
| `ZAVEN_ENV` | `dev \| test \| prod` | No | `dev` | Entorno de ejecución. En `prod` desactiva `/docs`, exige SMTP real, Google OIDC y bloquea claves legacy. |
| `ZAVEN_DATABASE_URL_WEB` | Cadena DSN | **Sí** | - | Conexión con rol público `zaven_web` (`REPEATABLE READ, READ ONLY`). Solo vistas públicas y 3 funciones. |
| `ZAVEN_DATABASE_URL_ADMIN` | Cadena DSN | **Sí** | - | Conexión con rol administrativo `zaven_admin`. Admite DML sobre catálogo, inventario y fija `zaven.actor`. |
| `ZAVEN_CONSENT_POLICY_VERSION` | Cadena (1-64) | **Sí** | `politica-v1` | Identificador de la versión de la política de privacidad aceptada por el titular (Ley 1581). |
| `ZAVEN_CONFIRMATION_TTL_HOURS` | Entero (1-168) | No | `48` | Horas de vigencia del enlace de doble opt-in antes de caducar. |
| `ZAVEN_FRONTEND_BASE_URL` | URL | No | `http://localhost:3000` | URL base para construir enlaces transaccionales de confirmación. |
| `ZAVEN_CORS_ORIGINS` | Lista JSON | No | `[]` | Lista de orígenes autorizados para peticiones cruzadas CORS. |
| `ZAVEN_GOOGLE_CLIENT_ID` | Cadena | En `prod` | `""` | Identificador de cliente OAuth 2.0 de Google. |
| `ZAVEN_GOOGLE_CLIENT_SECRET` | Cadena / Secreto | En `prod` | `""` | Secreto de cliente Google OAuth (secreto Docker en prod). |
| `ZAVEN_GOOGLE_REDIRECT_URI` | URL | No | `http://localhost:8000/auth/google/callback` | URI de redirección registrada en la consola de Google. |
| `ZAVEN_ADMIN_ALLOWED_EMAILS` | Cadena (CSV) | En `prod` (o domain) | `""` | Lista blanca de correos autorizados para operar el panel. |
| `ZAVEN_ADMIN_ALLOWED_DOMAIN` | Cadena | En `prod` (o emails) | `""` | Dominio corporativo autorizado para acceso administrativo. |
| `ZAVEN_OAUTH_STATE_TTL_SECONDS`| Entero | No | `300` | TTL en segundos para el parámetro `state` anti-CSRF con PKCE. |
| `ZAVEN_SESSION_SECRET` | Cadena (≥32 car.) | En `prod` | `""` | Llave secreta para firmar cookies `zaven_admin_session`. |
| `ZAVEN_ALLOW_LEGACY_API_KEY` | Booleano | No | `false` | Permite claves Bearer legadas en dev/test. **Prohibido en prod.** |
| `ZAVEN_ADMIN_API_KEYS` | Cadena | En dev/test | `""` | Pares `actor:sha256hex` para pruebas locales sin Google OIDC. |
| `CLOUDINARY_CLOUD_NAME` | Cadena | En `prod` | `""` | Nombre del cloud de Cloudinary para almacenamiento multimedia. |
| `CLOUDINARY_API_KEY` | Cadena | En `prod` | `""` | API Key de Cloudinary. |
| `CLOUDINARY_API_SECRET` | Cadena / Secreto | En `prod` | `""` | API Secret de Cloudinary (secreto Docker en prod). |
| `ZAVEN_API_MEDIA_BASE_URL` | URL | No | `http://localhost:8000` | URL base para resolución de activos multimedia locales/fallback. |
| `ZAVEN_MAIL_BACKEND` | `console \| smtp` | No | `console` | Transporte de correo. `console` prohibido en `prod`. |
| `ZAVEN_SMTP_HOST` | Cadena | Con `smtp` | `""` | Servidor SMTP para despacho de correos transaccionales. |
| `ZAVEN_SMTP_PORT` | Entero | No | `587` | Puerto del servidor SMTP. |
| `ZAVEN_SMTP_USER` | Cadena | No | `""` | Usuario de autenticación SMTP. |
| `ZAVEN_SMTP_PASSWORD` | Cadena / Secreto | No | `""` | Contraseña SMTP (secreto Docker en prod). |
| `ZAVEN_POOL_MIN_SIZE` | Entero | No | `1` | Conexiones mínimas abiertas en cada pool (`<= min(max_web, max_admin)`). |
| `ZAVEN_POOL_MAX_WEB` | Entero | No | `10` | Conexiones máximas para el pool público. |
| `ZAVEN_POOL_MAX_ADMIN` | Entero | No | `3` | Conexiones máximas para el pool administrativo. |
| `ZAVEN_POOL_OPEN_TIMEOUT_S` | Float (1.0 - 60.0) | No | `10.0` | Tiempo límite en segundos para apertura inicial de conexiones. |
| `ZAVEN_POOL_OPEN_RETRIES` | Entero (0 - 5) | No | `2` | Reintentos de apertura inicial con backoff exponencial (1.0s, 2.0s). |
| `ZAVEN_STATEMENT_TIMEOUT_MS` | Entero | No | `5000` | Tiempo máximo en ms para una consulta SQL antes de cancelarla. |
| `ZAVEN_LEAD_RATE_LIMIT` | Entero | No | `5` | Límite de peticiones de registro de leads por minuto por IP. |
| `ZAVEN_PUBLIC_CACHE_SECONDS` | Entero | No | `30` | Segundos para la cabecera `Cache-Control` en catálogo público. |

---

## 7. Base de datos y migraciones

El esquema relacional de ZAVEN está compuesto por dos esquemas lógicos:
1. `zaven`: Catálogo, variantes, libro mayor de existencias, leads y suscripciones.
2. `audit`: Tabla append-only `audit.change_log` para trazabilidad integral y automática.

### 7.1 Migraciones existentes (`backend/db/migrations/`)
Las migraciones son archivos SQL puros, ordenados numéricamente con par `.up.sql` y `.down.sql`:
1. `0001_baseline`: Esquemas `zaven` y `audit`, funciones de utilidad (`current_actor`, `tg_immutable_columns`).
2. `0002_reference_tables`: Tablas maestras `sizes`, `colors`, `fit_types`, `print_techniques`.
3. `0003_catalog`: `media_assets`, `collections`, `size_charts`, `products`, `product_variants`, `product_media`.
4. `0004_inventory`: `inventory_levels` y `inventory_movements` (trigger con bloqueo pesimista).
5. `0005_leads`: `leads`, `subscriptions`, funciones de doble opt-in y anonimización conforme a Ley 1581.
6. `0006_audit`: `audit.change_log` y disparador de auditoría con redacción de datos sensibles.
7. `0007_publication_integrity`: Triggers diferidos (`DEFERRABLE INITIALLY DEFERRED`) de publicación.
8. `0008_views`: Vistas públicas (`v_public_*`), administrativas (`v_admin_*`) y analíticas.
9. `0009_grants`: Matriz de permisos de mínimo privilegio para los roles de base de datos.
10. `0010_reference_data`: Datos semilla indispensables de referencia.

### 7.2 Comandos del runner de migraciones (`backend/scripts/migrate.sh`)
```bash
# Consultar estado del ledger
scripts/migrate.sh status

# Aplicar migraciones pendientes
scripts/migrate.sh up

# Verificar integridad del ledger y ausencia de derivas
scripts/migrate.sh verify

# Revertir migraciones (exclusivo para desarrollo local)
scripts/migrate.sh down 1
```

> [!WARNING]
> En entornos de producción **queda estrictamente prohibido ejecutar `down`**. Los cambios de esquema se corrigen hacia adelante (*forward-fix*) mediante el patrón expandir y contraer (*expand & contract*).

---

## 8. Contratos de la API

### 8.1 Superficie Pública (`/v1`)
Sin autenticación requerida. Diseñada para consumo por el Storefront público. No expone identificadores internos de base de datos (`id`, `product_id`) ni cantidades numéricas de existencias.

- `GET /v1/collections`: Listado de colecciones publicadas (`live` o `upcoming`).
- `GET /v1/collections/{slug}/products`: Prendas de una colección activa (404 si la colección es teaser).
- `GET /v1/products`: Búsqueda de prendas con filtros combinables (`q`, `collection`, `size`, `fit`, `min_price`, `max_price`, `only_available`).
- `GET /v1/products/{slug}`: Ficha detallada de la prenda: variantes, imágenes, guía de medidas y disponibilidad semántica (`available`, `low_stock`, `sold_out`).
- `POST /v1/leads`: Registro de interesados ("avísame"). Incorpora campo señuelo honeypot accesible (`aria-hidden="true"`, `tabindex="-1"`), limitación de tasa por IP (máx. 5 req/min), despacho asíncrono vía `BackgroundTasks` (< 200 ms) y respuesta uniforme `202 Accepted` (anti-enumeración).
- `POST /v1/subscriptions/confirm`: Confirmación de suscripción por token de correo. Invoca método `POST` (nunca `GET`).
- `POST /v1/subscriptions/unsubscribe`: Revocación inmediata de suscripción mediante el UUID público `lead_id`.

### 8.2 Superficie de Autenticación (`/auth`)
- `GET /auth/google/start`: Inicia el flujo Authorization Code con PKCE (`S256`), emite `state` firmado (TTL 300s) y redirige a Google.
- `GET /auth/google/callback`: Intercambia el código, valida PKCE y `state`, verifica `id_token` criptográficamente contra JWKS de Google, comprueba lista blanca y emite cookie `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`).
- `GET /auth/me`: Retorna los datos del operador autenticado para hidratación de sesión en el frontend.
- `POST /auth/logout`: Invalida la sesión y limpia la cookie de autenticación.

### 8.3 Superficie Administrativa (`/admin/v1`)
Requiere sesión válida por cookie `zaven_admin_session` (o Bearer legado con `ZAVEN_ALLOW_LEGACY_API_KEY=true` solo en `dev`/`test`). Cada transacción fija `zaven.actor` para auditoría inmutable.

- **Catálogo y Contenido:**
  - `GET /admin/v1/reference`: Datos maestros (tallas, colores, cortes, técnicas).
  - `POST /admin/v1/media/upload`: Carga de activos multimedia (`multipart/form-data`, máx. 10 MB, WebP/AVIF/JPEG/PNG/SVG) hacia Cloudinary con deduplicación SHA-256 y `alt_text` obligatorio.
  - `POST /admin/v1/media-assets`: Registro manual de metadatos de imágenes.
  - `POST /admin/v1/collections`, `PATCH /admin/v1/collections/{slug}`: Gestión de colecciones.
  - `POST /admin/v1/products`, `PATCH /admin/v1/products/{code}`: Creación y modificación de prendas.
  - `POST /admin/v1/products/{code}/variants`, `PATCH /admin/v1/variants/{sku}`: Variantes e inventario inicial.
  - `POST /admin/v1/products/{code}/media`: Asociación de imágenes y portadas por variante.
  - `POST /admin/v1/size-charts`, `PUT /admin/v1/size-charts/{id}/measurements`: Guías de medidas.
- **Inventario:**
  - `GET /admin/v1/inventory`: Existencias contables actuales con filtros y alertas.
  - `POST /admin/v1/inventory/movements`: Registro de entradas, ajustes o mermas (actualiza saldo append-only por trigger).
  - `GET /admin/v1/inventory/{sku}/history`: Trazabilidad inmutable de movimientos de una variante.
- **Interesados y Habeas Data:**
  - `GET /admin/v1/collections/{slug}/launch-list`: Lista de correos autorizados para notificación de lanzamiento.
  - `POST /admin/v1/leads/{public_id}/anonymize`: Anonimización irreversible conforme a Ley 1581.
- **Operaciones y Auditoría:**
  - `GET /admin/v1/ops/readiness`: Verificación de condiciones de publicación diferida.
  - `GET /admin/v1/ops/integrity`: Comprobación de invariantes de catálogo.
  - `GET /admin/v1/audit/records/{table}/{record_id}`: Historial de modificaciones de una entidad.

---

## 9. Estándares de ingeniería de software y compuertas de calidad

Todo desarrollo en ZAVEN se rige estrictamente por los principios consagrados en la [Constitución](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md):

### 9.1 Principios de diseño y código limpio
- **KISS y YAGNI**: Cero abstracciones especulativas o patrones prematuros.
- **Pureza funcional**: Funciones de dominio puras, sin mutación *in-place* sobre argumentos y desacoplamiento de estado mutable.
- **Inmutabilidad en capa de aplicación**: Value Objects y contextos Pydantic congelados (`frozen=True`).
- **Arquitectura CSS modular y cero duplicación**: `global.css` (máximo 80 líneas) y `tokens.css` (máximo 25 líneas) actúan exclusivamente como orquestadores de `@layer` e `@import`. Variación Dark/Light gobernada por tokens semánticos y `data-theme`. Prohibida la duplicación de componentes visuales.
- **Regla de migración SQL**: Al migrar o adaptar sentencias SQL, reemplazar `?` por `%s` (o `%(param)s`), `cursor.lastrowid` por `RETURNING id`, y centralizar el acceso a datos en el adaptador único del proyecto (`app.db.Database` / `database_config.py`).

### 9.2 Quality Gates obligatorias (QG-1 a QG-6)

Ningún cambio es admisible en el repositorio sin superar el 100% de las siguientes compuertas:

| Quality Gate | Condición de Aprobación Obligatoria |
|---|---|
| **QG-1: Criterios Funcionales** | Cumplimiento del 100% de los criterios de aceptación y especificaciones del requerimiento. |
| **QG-2: Pruebas Automatizadas** | 100% de pruebas en verde (`pytest` en backend y `npm test` con Vitest en frontend). Cero pruebas desactivadas o alteradas. |
| **QG-3: Análisis Estático y Build** | Cero errores en `pyright` (backend) y en `astro check` / `npm run build` (frontend). |
| **QG-4: Integridad de Esquema** | Deriva cero contra `expected_schema.json` verificado por `scripts/check_drift.sh`. |
| **QG-5: Seguridad y Privacidad** | Cero credenciales en código o logs, modelos públicos libres de identificadores internos, cookies administrativas `HttpOnly` y cumplimiento de Ley 1581. |
| **QG-6: Documentación Sincronizada** | Documentación técnica (`README.md`, `AGENT.md`, OpenAPI) rigurosamente actualizada. |

### 9.3 Verificación empírica no negociable
Queda prohibido dar por funcional cualquier componente sin haber ejecutado los comandos respectivos y presentar su salida literal bajo la taxonomía:
1. **Validación ejecutada y aprobada**
2. **Validación ejecutada y fallida**
3. **Validación pendiente**
4. **Validación no disponible en el entorno**

---

## 10. Despliegue y gestión de secretos

El proyecto cuenta con orquestación mediante **Docker Compose**:
- **Desarrollo local**: Utiliza `docker-compose.yml` combinado con `docker-compose.override.yml`, montando el código fuente con live reload y variables en `.env`.
- **Producción**: Utiliza `docker-compose.yml` en modo endurecido, imagen inmutable con usuario no privilegiado (`uid: 10001`), y credenciales inyectadas exclusivamente como **Docker Secrets** montados en `/run/secrets/`.

Para instrucciones completas sobre generación de contraseñas y configuración de secretos criptográficos en producción, consulte [`secrets/README.md`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/secrets/README.md).
