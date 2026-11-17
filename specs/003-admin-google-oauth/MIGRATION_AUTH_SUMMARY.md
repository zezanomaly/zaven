# Resumen Ejecutivo de Migración: Google OAuth 2.0 (OIDC) + PKCE

**Feature**: `003-admin-google-oauth`  
**Estado**: Completado con éxito  
**Fecha**: 2026-10-27  
**Sistema**: ZAVEN Backoffice (FastAPI + Astro Estático)

---

## 1. Alcance y Objetivos Cumplidos

Se ha migrado de forma integral y sin tiempo de inactividad el mecanismo de autenticación del **Panel Administrador ZAVEN**, sustituyendo la validación legacy por clave de API fija (`ZAVEN_ADMIN_API_KEYS`) por un flujo moderno y robusto basado en **Google OAuth 2.0 Authorization Code Flow con PKCE (RFC 7636)** y **OpenID Connect (OIDC)**.

### Pilares Clave Implementados:
1. **Flujo PKCE S256 Estricto**:
   - Desafíos criptográficos calculados mediante `BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))` **sin caracteres de relleno `=`** (RFC 7636).
   - `code_verifier` efímero almacenado en memoria protegida del backend con desalojo automático por TTL (300s) y consumo de un solo uso (`single-use`).
2. **Mitigación CSRF con State Criptográfico**:
   - `state` serializado y firmado con HMAC-SHA256 (`nonce`, `timestamp`, `next`), validado en ventana estricta de 300 segundos.
3. **Erradicación de Tokens en URL y Adopción de Cookie HttpOnly**:
   - Se eliminó por completo el paso de tokens mediante URL, query strings o fragmentos `#session_token=...`.
   - Emisión de cookie soberana `zaven_admin_session` con banderas `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800` (8 horas).
4. **Verificación OIDC y Control de Acceso por Lista Blanca**:
   - Intercambio servidor a servidor (`POST /token`) y validación de `id_token` (`RS256` contra JWKS oficiales de Google con caché TTL y refresco bajo demanda).
   - Verificación de emisor (`iss`), audiencia (`aud`), expiración (`exp`) y correo verificado (`email_verified=true`).
   - Filtrado fail-closed con normalización obligatoria `.strip().lower()` contra `ZAVEN_ADMIN_ALLOWED_EMAILS` y `ZAVEN_ADMIN_ALLOWED_DOMAIN`. Cuentas no autorizadas reciben rechazo HTTP 403 semántico (`?error=forbidden_account`).
5. **Trazabilidad en PostgreSQL (`zaven.actor`)**:
   - Identidad persistida como `google:{email}` inyectada en cada transacción administrativa vía `SELECT set_config('zaven.actor', %s, true)`.
   - Transparencia total en `audit.change_log` e `inventory_movements` sin requerir modificaciones en el esquema SQL.
6. **Inmunidad y Conservación del Modo Demostración**:
   - El Modo Demo (`demo@zaven.co`) opera 100% aislado en el navegador (`sessionStorage`), inhibiendo cualquier llamada de red a `/auth/me` o servicios externos.
7. **Aislamiento de Claves Legadas para Pruebas**:
   - `ZAVEN_ALLOW_LEGACY_API_KEY=true` permitido únicamente en entornos `dev` y `test`.
   - Guardia estricta en producción (`_prod_guards`) que bloquea el arranque del sistema si este flag está activo en `prod`.

---

## 2. Mapa de Archivos Afectados

### Archivos Creados
- `backend/api/app/oauth.py`: Utilidades PKCE S256 sin relleno, firma/validación HMAC de state, almacenamiento efímero `PKCEStore`, caché JWKS con rotación y emisión/validación de sesión JWT HS256.
- `backend/api/app/routers/admin/auth.py`: Endpoints `/auth/google/start`, `/auth/google/callback`, `/auth/me`, `/auth/logout`.
- `backend/api/tests/oauth.test.py`: Suite de pruebas automatizadas TDD (PKCE, callback, cookie HttpOnly, whitelist, me, logout).
- `specs/003-admin-google-oauth/MIGRATION_AUTH_SUMMARY.md`: Esta documentación de cierre.

### Archivos Modificados
- `backend/api/requirements.txt`: Promovido `httpx` a dependencia de producción.
- `.env.example` y `backend/api/.env.example`: Declaradas variables OAuth 2.0 y aislamiento legado.
- `.env`: Actualizado con valores de desarrollo local.
- `backend/api/app/config.py`: Agregados campos Pydantic, normalizadores y validación `_prod_guards`.
- `backend/api/app/schemas_admin.py`: Agregados esquemas `AdminMeOut`, `AdminLogoutOut`, `AdminAuthCallbackError`.
- `backend/api/app/security.py`: Adaptada función `require_admin` para validar cookie `zaven_admin_session` y delegar a Bearer solo en dev/test.
- `backend/api/app/main.py`: Registrado router `/auth` y configurado `CORSMiddleware` con `allow_credentials=True`.
- `backend/api/conftest.py`: Adaptada fixture `settings` con `allow_legacy_api_key=True` y configuración de prueba.
- `backend/api/tests/contract.test.py`: Actualizado contrato OpenAPI para contemplar requerimiento de seguridad en `/auth/me`.
- `backend/api/openapi.json`: Regenerado para reflejar los nuevos endpoints `/auth/*`.
- `frontend/src/lib/session.ts`: Incorporado método `SessionManager.hydrateSession()` con `credentials: 'include'` y blindaje de modo demo.
- `frontend/src/lib/api.ts`: Añadido `credentials: 'include'` en peticiones `ApiClient` y captura de HTTP 401 con redirección `?expired=1`.
- `frontend/src/layouts/AdminLayout.astro`: Integrada hidratación de sesión al arrancar y logout remoto hacia `POST /auth/logout`.
- `frontend/src/pages/admin/login.astro`: Reemplazado GIS por botón editorial ZAVEN Google OAuth y alerta accesible `#login-alert`.
- `frontend/src/scripts/login.ts`: Eliminado handler global de GIS y añadida gestión dinámica de errores y redirección hacia `/auth/google/start`.
- `frontend/tests/session.test.ts`: Incorporadas pruebas unitarias vitest para `hydrateSession` y aislamiento demo.

---

## 3. Guía Operativa de Despliegue en Producción

### Variables de Entorno Requeridas en Producción
```bash
# Entorno
ZAVEN_ENV=prod

# Google Cloud Console (Tipo: Aplicación Web)
ZAVEN_GOOGLE_CLIENT_ID=<client_id>.apps.googleusercontent.com
ZAVEN_GOOGLE_CLIENT_SECRET=<client_secret>
ZAVEN_GOOGLE_REDIRECT_URI=https://api.zaven.co/auth/google/callback

# Control de Acceso y Lista Blanca
ZAVEN_ADMIN_ALLOWED_EMAILS=admin@zaven.co,director@zaven.co
ZAVEN_ADMIN_ALLOWED_DOMAIN=zaven.co

# Seguridad de Sesión
ZAVEN_SESSION_SECRET=<clave_aleatoria_minimo_32_caracteres_criptograficos>
ZAVEN_OAUTH_STATE_TTL_SECONDS=300

# Prohibición de Modo Legado (Guardia de arranque fail-fast)
ZAVEN_ALLOW_LEGACY_API_KEY=false
```

### Configuración en Google Cloud Console:
1. En **URIs de redireccionamiento autorizados**, registrar exactamente:
   - `https://api.zaven.co/auth/google/callback` (producción)
   - `http://localhost:8000/auth/google/callback` (desarrollo local)
2. En **Orígenes de JavaScript autorizados**, registrar:
   - `https://admin.zaven.co` (producción)
   - `http://localhost:4321` (desarrollo local)

---

## 4. Resultados de Verificación y Compilación

| Suite | Comando | Resultado | Estado |
|---|---|:---:|:---:|
| Backend OAuth & Contratos | `pytest backend/api/tests/` | 12 tests ejecutados | ✓ 100% PASS |
| Frontend Tests | `npm test --prefix frontend` | 24 tests ejecutados | ✓ 100% PASS |
| Tipos y Diagnósticos Astro | `npm run check --prefix frontend` | 44 archivos auditados | ✓ 0 errores / 0 advertencias |
