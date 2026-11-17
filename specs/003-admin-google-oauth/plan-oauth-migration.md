# Plan de Diseño: Migración de Autenticación de Administrador a Google OAuth 2.0 (OIDC) + PKCE

**Feature**: `003-admin-google-oauth`  
**Estado**: Diseño Técnico Detallado (Fase 2)  
**Autor**: Arquitecto de Seguridad Senior + Fullstack  
**Fecha**: 2026-10-27  
**Alineación**: ZAVEN Constitution (Principios I, II, III, IV, V)

---

## 1. Diagrama de Flujo de Autenticación

El flujo implementa **Authorization Code Flow con PKCE (RFC 7636)** conectando el frontend estático (Astro) y el backend de servicios (FastAPI).

```mermaid
sequenceDiagram
    autonumber
    actor Operador as Operador Admin
    participant Astro as Frontend Astro (/admin/login)
    participant FastAPI as Backend FastAPI (/auth/google/*)
    participant Google as Google Identity (OAuth 2.0 / OIDC)
    participant DB as PostgreSQL (audit.change_log)

    Operador->>Astro: Navega a /admin/login
    Operador->>Astro: Clic en "Iniciar sesión con Google"
    Astro->>FastAPI: GET /auth/google/start?next=/admin/dashboard
    Note over FastAPI: 1. Genera code_verifier (aleatorio 64 bytes urlsafe)<br/>2. Calcula code_challenge = S256(code_verifier)<br/>3. Genera state criptográfico firmado (con next + exp 300s)<br/>4. Guarda estado PKCE efímero
    FastAPI-->>Operador: 302 Redirect a accounts.google.com/o/oauth2/v2/auth
    
    Operador->>Google: Autenticación en cuenta corporativa + Consentimiento
    Google-->>Operador: 302 Redirect a /auth/google/callback?code=AUTH_CODE&state=STATE
    
    Operador->>FastAPI: GET /auth/google/callback?code=AUTH_CODE&state=STATE
    Note over FastAPI: 1. Valida firma y vigencia del state (<= 300s)<br/>2. Recupera code_verifier asociado<br/>3. POST a oauth2.googleapis.com/token (code + code_verifier + secret)<br/>4. Recibe id_token y access_token
    FastAPI->>Google: POST /token (Intercambio Server-to-Server)
    Google-->>FastAPI: 200 OK (id_token, access_token)
    
    Note over FastAPI: 5. Valida id_token: iss, aud, exp, email_verified=true<br/>6. Verifica email contra lista blanca (ADMIN_ALLOWED_*)<br/>7. Si no está en lista: 302 a /admin/login?error=forbidden_account<br/>8. Si es válido: genera token de sesión ZAVEN (JWT firmado)<br/>9. Emite Set-Cookie: zaven_admin_session=JWT; HttpOnly; Secure; SameSite=Lax; Path=/
    FastAPI-->>Operador: 302 Redirect a /admin/dashboard (Limpio, sin tokens en URL)
    
    Operador->>Astro: Carga /admin/dashboard
    Note over Astro: AdminLayout / SessionManager:<br/>GET /auth/me (credentials: 'include')<br/>Hidrata contexto del operador en sessionStorage para UI
    Astro->>FastAPI: GET /auth/me (Cookie zaven_admin_session)
    FastAPI-->>Astro: 200 OK { email, actor, authenticated: true }

    Note over Operador,DB: Operación posterior en panel:
    Operador->>Astro: Realiza acción protegida (ej. crear producto)
    Astro->>FastAPI: POST /admin/v1/products (Cookie zaven_admin_session, credentials: 'include')
    Note over FastAPI: require_admin valida cookie de sesión -> Actor(google:email)
    FastAPI->>DB: SELECT set_config('zaven.actor', 'google:email', true)
    FastAPI->>DB: INSERT / UPDATE con trazabilidad auditada
    FastAPI-->>Astro: 200 OK
```

### Paso a Paso Detallado

1. **Inicio de Flujo**:
   - El operador ingresa a `/admin/login`. Al pulsar "Iniciar sesión con Google", el navegador navega a `${BACKEND_URL}/auth/google/start?next=${encodeURIComponent(targetUrl)}`.
2. **Generación Criptográfica en Servidor**:
   - FastAPI genera un `code_verifier` criptográficamente seguro (usando `secrets.token_urlsafe(64)`).
   - Computa `code_challenge = base64url(sha256(code_verifier))`. Para el método S256, el `code_challenge` se calculará como: BASE64URL-ENCODE(SHA256(ASCII(code_verifier))) **sin caracteres de relleno `=`**, sin `+` ni `/`, utilizando `-` y `_` en su lugar, tal como establece RFC 7636.
   - Genera un `state` firmado con HMAC que encapsula: `nonce`, `timestamp` y el parámetro sanitizado `next`.
   - Almacena el `code_verifier` temporalmente en memoria protegida (con TTL de 300 segundos) indexado por el identificador del `state`.
   - Responde con redirección HTTP 302/307 hacia `https://accounts.google.com/o/oauth2/v2/auth`.
3. **Interacción con Google**:
   - Google solicita credenciales y aprobación de scopes (`openid email profile`).
   - Tras el consentimiento, Google redirige al `GOOGLE_REDIRECT_URI` registrado: `${BACKEND_URL}/auth/google/callback`.
4. **Validación e Intercambio Seguro**:
   - FastAPI valida que el `state` devuelto sea válido, corresponda a la firma interna y no haya expirado (`now - timestamp <= 300s`).
   - FastAPI efectúa una petición HTTP `POST` directa y aislada hacia `https://oauth2.googleapis.com/token` enviando: `code`, `client_id`, `client_secret`, `redirect_uri`, `code_verifier` y `grant_type=authorization_code`.
   - Google verifica que `S256(code_verifier) == code_challenge` y entrega el `id_token`.
5. **Comprobación de Identidad y Autorización**:
   - FastAPI valida el `id_token` (firma con JWKS oficiales de Google, `iss`, `aud == GOOGLE_CLIENT_ID`, `exp > now`, `email_verified == True`).
   - Extrae el correo verificado (`email`).
   - **Filtro de Lista Blanca**:
     Antes de realizar cualquier comparación contra `ADMIN_ALLOWED_EMAILS` o `ADMIN_ALLOWED_DOMAIN`, tanto el correo extraído del ID Token como los valores definidos en las variables de entorno DEBERÁN ser normalizados:
     - Eliminar espacios en blanco con `.strip()`
     - Convertir a minúsculas con `.toLowerCase()` (case-insensitive)
     - Ignorar valores vacíos tras normalización
     La comparación únicamente podrá realizarse tras aplicar estas transformaciones. Si el correo no figura en la lista autorizada, **se deniega inmediatamente el acceso**, emitiendo una redirección a `/admin/login?error=forbidden_account` (HTTP 403 genérico) sin revelar si el correo existe o no.
6. **Entrega Segura de Sesión mediante Cookie HttpOnly**:
   - FastAPI emite un token de sesión firmado propio (ZAVEN Admin Session JWT) con expiración de 8 horas, conteniendo `{sub: email, actor: "google:" + email, role: "admin"}`.
   - FastAPI añade la cabecera `Set-Cookie` a la respuesta:
     `Set-Cookie: zaven_admin_session=<JWT>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`
     *(En desarrollo con orígenes cruzados entre Astro y FastAPI, se documenta y aplica `SameSite=None; Secure` junto con `Access-Control-Allow-Credentials: true`).*
   - Redirige al navegador mediante HTTP 302 hacia `${FRONTEND_BASE_URL}${sanitizeNextUrl(next)}` (por defecto `/admin/dashboard`) **sin exponer ningún token, código o dato sensible en la query string ni en el fragmento `#`**.
7. **Sincronización e Hidratación en Frontend**:
   - Al cargar el layout administrativo o inicializar la navegación, `SessionManager` ejecuta `GET /auth/me` con `fetch` utilizando `credentials: 'include'`.
   - El endpoint verifica la cookie `zaven_admin_session` y devuelve `{ email, actor, authenticated: true, role: "admin" }`.
   - `SessionManager` sincroniza en `sessionStorage` los metadatos para consumo visual de la interfaz (`zaven_session_operator = email`), manteniendo compatibilidad total sin recibir credenciales desde la URL.

---

## 2. Contratos de API (FastAPI)

### 2.1. `GET /auth/google/start`
Inicia el flujo de autenticación generando parámetros PKCE y estado CSRF.

- **Desafío PKCE**: Para el método S256, el `code_challenge` se calculará como: BASE64URL-ENCODE(SHA256(ASCII(code_verifier))) **sin caracteres de relleno `=`**, sin `+` ni `/`, utilizando `-` y `_` en su lugar, tal como establece RFC 7636.
- **Query Parameters**:
  - `next` (opcional, string): Ruta relativa de destino en `/admin/*` tras completar el inicio de sesión.
- **Cabeceras de Respuesta**:
  - `Location`: `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=...&redirect_uri=...&scope=openid%20email%20profile&state=...&code_challenge=...&code_challenge_method=S256`
- **Códigos de Estado**:
  - `307 Temporary Redirect`: Redirección al proveedor de identidad.

---

### 2.2. `GET /auth/google/callback`
Recibe la redirección de Google con el código de autorización, efectúa el intercambio por tokens, autoriza al administrador y emite la cookie de sesión.

- **Validaciones Obligatorias Previas a la Emisión de Sesión**:
  1. `state`: Verificación de firma criptográfica y expiración (ventana <= 300s).
  2. PKCE: Asociación unívoca con el `code_verifier` almacenado en memoria efímera para el `code_challenge` (S256).
  3. Intercambio Server-to-Server: Petición `POST` a `https://oauth2.googleapis.com/token` enviando `code`, `client_id`, `client_secret` y `code_verifier`.
  4. `id_token`: Verificación de emisor (`iss`), audiencia (`aud == GOOGLE_CLIENT_ID`), vigencia (`exp`) y confirmación de que `email_verified == True`.
  5. Lista Blanca: Comprobación estricta de que el correo electrónico figure en `ADMIN_ALLOWED_EMAILS` o pertenezca a `ADMIN_ALLOWED_DOMAIN`. Antes de realizar cualquier comparación contra `ADMIN_ALLOWED_EMAILS` o `ADMIN_ALLOWED_DOMAIN`, tanto el correo extraído del ID Token como los valores definidos en las variables de entorno DEBERÁN ser normalizados:
     - Eliminar espacios en blanco con `.strip()`
     - Convertir a minúsculas con `.toLowerCase()` (case-insensitive)
     - Ignorar valores vacíos tras normalización
     La comparación únicamente podrá realizarse tras aplicar estas transformaciones. La respuesta ante correo no autorizado DEBE seguir siendo genérica (HTTP 403) sin revelar si el correo existe o no.

### 2.2.1. Validación de firma del ID Token - JWKS
Para garantizar la autenticidad e integridad del `id_token`, el backend DEBE implementar la siguiente política de verificación y gestión de claves:
- **Origen**: Las claves públicas DEBEN obtenerse exclusivamente desde `https://www.googleapis.com/oauth2/v3/certs`.
- **Selección por kid**: El backend DEBE utilizar el `kid` presente en el header JWT para seleccionar la clave pública correcta.
- **Caché con TTL**: Las claves JWKS DEBEN almacenarse en caché con un TTL razonable (recomendado 3600 segundos).
- **Refresco inteligente**: Si el `kid` del ID Token no se encuentra en el caché actual, el backend DEBE forzar una re-solicitud a las JWKS de Google antes de rechazar la petición.
- **Respeto a cabeceras**: Se deberá tener en cuenta `Cache-Control` / `Expires` de la respuesta de Google cuando sea viable.
- **Resiliencia**: En caso de fallo temporal al obtener JWKS, se deberá aplicar un manejo controlado con timeout y sin exponer detalles internos.
- **Seguridad**: Únicamente se aceptarán claves obtenidas por HTTPS desde el dominio oficial de Google.

- **Query Parameters de Entrada**:
  - `code` (string, condicional): Código de autorización temporal emitido por Google.
  - `state` (string, obligatorio): Token de estado para mitigación de CSRF y correlación de PKCE.
  - `error` (string, condicional): Código de error de Google si el usuario cancela o deniega permisos.

- **Códigos de Estado y Respuestas**:
  - `302 Found` (Éxito de Autenticación y Autorización):
    - `Set-Cookie`: `zaven_admin_session=<JWT>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`
      *(En desarrollo con orígenes cruzados entre Astro [puerto 4321] y FastAPI [puerto 8000], se utiliza de forma justificada `SameSite=None; Secure` junto con `Access-Control-Allow-Credentials: true` en CORS).*
    - `Location`: `${FRONTEND_BASE_URL}${sanitizeNextUrl(next)}` (por defecto `/admin/dashboard`).
    - **Garantía de Seguridad**: Redirección limpia **sin ningún token, código o dato sensible en la query string ni en el fragmento `#`**.
  - `302 Found` (Usuario Denegado por Lista Blanca - HTTP 403 Semántico):
    - `Location`: `${FRONTEND_BASE_URL}/admin/login?error=forbidden_account`
  - `302 Found` (Error en Proveedor o Cancelación por el Usuario):
    - `Location`: `${FRONTEND_BASE_URL}/admin/login?error=auth_cancelled`
  - `302 Found` (CSRF o Estado Inválido / Expirado):
    - `Location`: `${FRONTEND_BASE_URL}/admin/login?error=invalid_state`

---

### 2.3. `GET /auth/me` (Sincronización de sesión con el frontend)
Endpoint protegido por la cookie de sesión emitida, utilizado por el cliente para hidratar el contexto del operador.

- **Mecanismo de Autenticación**:
  - Extrae y valida el JWT desde la cookie `zaven_admin_session` enviada automáticamente por el navegador. En entorno de tests/dev, admite alternativamente la cabecera `Authorization: Bearer <token>` cuando `allow_legacy_api_key=True`.
- **Invocación desde Cliente**:
  - `SessionManager` en el frontend invoca este endpoint mediante `fetch` con `credentials: 'include'` al cargar `AdminLayout.astro` o inicializar la sesión, eliminando cualquier necesidad de parsear `window.location.hash`.
- **Trazabilidad en Base de Datos**:
  - Confirma la identidad del actor que se inyectará en PostgreSQL mediante `zaven.actor = google:{email}`.
- **Respuesta Exitosa (HTTP 200 OK)**:
  ```json
  {
    "email": "operador@zaven.co",
    "actor": "google:operador@zaven.co",
    "authenticated": true,
    "role": "admin",
    "expires_at": 1730073600
  }
  ```
- **Respuesta No Autenticado (HTTP 401 Unauthorized)**:
  ```json
  {
    "error": {
      "code": "unauthorized",
      "message": "Sesión no válida o expirada."
    },
    "request_id": "auth_401"
  }
  ```

---

### 2.4. `POST /auth/logout`
Cierra la sesión administrativa en el servidor invalidando la cookie de sesión.

- **Cabeceras de Respuesta**:
  - `Set-Cookie`: `zaven_admin_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
- **Respuesta (HTTP 200 OK)**:
  ```json
  {
    "status": "logged_out"
  }
  ```
- **Comportamiento en Cliente**:
  - Purgado simultáneo de `sessionStorage` (`zaven_session_*`) y redirección a `/admin/login`.

---

## 3. Variables de Entorno y Configuración

### 3.1. Nuevas Variables Requeridas

| Variable | Tipo | Entornos | Descripción |
| :--- | :--- | :--- | :--- |
| `ZAVEN_GOOGLE_CLIENT_ID` | String | dev, test, prod | ID de cliente OAuth 2.0 registrado en Google Cloud Console. |
| `ZAVEN_GOOGLE_CLIENT_SECRET` | String (Secreto) | dev, test, prod | Secreto de cliente OAuth 2.0. **SOLO backend**. Jamás exponer en frontend. |
| `ZAVEN_GOOGLE_REDIRECT_URI` | String (URL) | dev, test, prod | URI absoluta del callback: `http://localhost:8000/auth/google/callback` (dev) o `https://api.zaven.co/auth/google/callback` (prod). |
| `ZAVEN_ADMIN_ALLOWED_EMAILS` | String (CSV) | dev, test, prod | Lista blanca de correos autorizados separados por coma (ej. `admin@zaven.co,director@zaven.co`). |
| `ZAVEN_ADMIN_ALLOWED_DOMAIN` | String | dev, test, prod | Dominio corporativo autorizado opcional (ej. `zaven.co`). |
| `ZAVEN_OAUTH_STATE_TTL_SECONDS`| Entero | dev, test, prod | Tiempo de vida de validación del estado CSRF y PKCE (por defecto: `300`). |
| `ZAVEN_ALLOW_LEGACY_API_KEY` | Booleano | dev, test, prod | Flag de compatibilidad: `true` en dev/test para suites de test; **estrictamente `false` en prod**. |
| `ZAVEN_SESSION_SECRET` | String (Secreto) | dev, test, prod | Clave secreta para firmar tokens JWT de sesión de administración emitidos por ZAVEN. |

### 3.2. Actualización de `.env.example`

```bash
# -----------------------------------------------------------------------------
# Google OAuth 2.0 & OpenID Connect (Autenticación de Administrador)
# -----------------------------------------------------------------------------
# Credenciales de Google Cloud Console (Tipo: Aplicación Web)
ZAVEN_GOOGLE_CLIENT_ID=zaven-admin.apps.googleusercontent.com
# SEGURIDAD: Nunca exponga este secreto al frontend ni lo versione en git
ZAVEN_GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxxxxxxxxx
# URI autorizada en Google Cloud Console:
ZAVEN_GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

# Lista blanca obligatoria de acceso al rol Administrador (separar correos con coma)
ZAVEN_ADMIN_ALLOWED_EMAILS=admin@zaven.co,operador@zaven.co
# Dominio autorizado opcional para permitir cualquier cuenta verificada de la organización:
ZAVEN_ADMIN_ALLOWED_DOMAIN=zaven.co

# Tiempo de vida máximo del desafío PKCE y state CSRF (segundos)
ZAVEN_OAUTH_STATE_TTL_SECONDS=300

# Secreto para firma criptográfica de sesiones ZAVEN Admin (mínimo 32 caracteres)
ZAVEN_SESSION_SECRET=zaven_dev_session_secret_key_change_in_production_32chars

# Compatibilidad con pruebas automatizadas (Legacy API Key):
# En producción DEBE ser false. En dev/test permite ejecutar la suite de pruebas sin Google real.
ZAVEN_ALLOW_LEGACY_API_KEY=false
```

---

## 4. Adaptación a Sesión, Auditoría y Almacenamiento

### 4.1. Formato de Sesión y Compatibilidad
La fuente canónica de autorización reside exclusivamente en la cookie segura `zaven_admin_session` (`HttpOnly; Secure; SameSite=Lax`).
Para mantener compatibilidad estricta con la interfaz existente y el renderizado del sidebar:
- `sessionStorage` se utiliza **únicamente para consumo interno del `SessionManager` en el cliente**, nunca para recibir el token desde la URL.
- `sessionStorage.getItem('zaven_session_operator')`: Almacena el correo verificado del operador tras la llamada de sincronización a `GET /auth/me`.
- `sessionStorage.getItem('zaven_session_token')`: Contiene un marcador interno de sesión activa para que métodos síncronos de compatibilidad en `SessionManager.isAuthenticated()` operen de inmediato sin latencia de red.
- `sessionStorage.getItem('zaven_demo_active')`: Preservado intacto exclusivamente para el Modo Demostración.

### 4.2. Trazabilidad de Auditoría en PostgreSQL (`zaven.actor`)
- En el backend, al validar la sesión proveniente de la cookie o token de sesión, la clase `Actor` se construye como:
  ```python
  @dataclass(frozen=True)
  class Actor:
      name: str          # operador@zaven.co
      source: str = "google"

      @property
      def audit_name(self) -> str:
          return f"{self.source}:{self.name}"  # google:operador@zaven.co
  ```
- Al ejecutar cualquier mutación administrativa en base de datos:
  ```python
  async with db.admin(actor.audit_name) as conn:
      # Ejecuta: SELECT set_config('zaven.actor', 'google:operador@zaven.co', true)
  ```
- **Compatibilidad con Esquema**: La columna `actor` en `audit.change_log` y `created_by` en `inventory_movements` es de tipo `text`, por lo que almacena valores como `google:admin@zaven.co` sin requerir modificaciones ni migraciones en PostgreSQL.

### 4.3. Justificación Arquitectónica: Adopción de Cookies HttpOnly

Se adopta formalmente el esquema de **Cookies `HttpOnly`, `Secure` y `SameSite`** como mecanismo soberano de sesión, justificado por los siguientes imperativos de seguridad:

1. **Blindaje Absoluto contra Robo de Credenciales vía XSS**:
   - Al marcar la cookie como `HttpOnly`, ningún script en ejecución en el navegador (incluyendo posibles inyecciones XSS o librerías de terceros) puede acceder a la credencial mediante `document.cookie`.
2. **Erradicación de Fugas en URLs y Logs (Cero Tokens en URL)**:
   - Se elimina por completo la transferencia de tokens en query parameters o fragmentos hash (`#`). Las redirecciones del navegador son 100% limpias (`/admin/dashboard`), impidiendo que credenciales de acceso se registren en el historial de navegación, herramientas de analítica, proxies de red o cabeceras `Referer`.
3. **Configuración de Atributos de Cookie**:
   - `HttpOnly`: Bloquea lectura desde JavaScript.
   - `Secure`: Transmisión forzada únicamente sobre conexiones cifradas HTTPS (excepto excepciones estándar para `localhost` en desarrollo).
   - `SameSite=Lax`: Política por defecto en producción que previene el envío involuntario de la cookie en peticiones CSRF entre sitios cruzados, permitiendo únicamente navegación segura de nivel superior.
   - `Path=/`: Asegura disponibilidad uniforme para todas las rutas de la API.
   - `Max-Age=28800`: Ventana de expiración fija de 8 horas acorde a la jornada laboral operativa.
4. **Desarrollo con Orígenes Cruzados (Astro :4321 <-> FastAPI :8000)**:
   - En desarrollo local desacoplado, los navegadores imponen aislamiento entre puertos distintos de localhost. Para permitir la navegación fluida, se documenta y aplica `SameSite=None; Secure` junto con `Access-Control-Allow-Credentials: true` en la configuración CORS de FastAPI, restringido a orígenes explícitos (`ZAVEN_CORS_ORIGINS=["http://localhost:4321"]`).
5. **Preservación Inmaculada del Modo Demostración**:
   - El Modo Demostración (`demo-storage.ts`, `session.test.ts`) continúa operando de forma 100% autónoma en `sessionStorage` (`zaven_demo_active = true`), prescindiendo de cookies de red y permitiendo la evaluación del panel sin backend.

---

## 5. Compatibilidad con Tests Automatizados y Entorno Dev

Para no quebrar la suite existente de pruebas unitarias y de integración de FastAPI (`conftest.py`, `common.test.py`, `catalog.test.py`, `inventory.test.py`, `ops.test.py`, `people.test.py`) que dependen de la clave de prueba `zvn_test_key_not_a_secret`:

### 5.1. Regla de Aislamiento de Clave API Legada
1. Se añade el parámetro de configuración `allow_legacy_api_key: bool = False`.
2. En `Settings._prod_guards` (`config.py`):
   ```python
   if self.env == "prod" and self.allow_legacy_api_key:
       raise ValueError("PROHIBIDO: 'ZAVEN_ALLOW_LEGACY_API_KEY' no puede ser True en entorno de producción.")
   ```
3. En la función de autenticación (`security.py`):
   - **Paso 1**: Intentar validar como sesión JWT / Google OAuth.
   - **Paso 2**: Solo si el Paso 1 falla, y **únicamente** si `settings.allow_legacy_api_key is True` y `settings.env != "prod"`:
     - Evaluar la clave API contra `settings.admin_key_map()`.
     - Si coincide, emitir `Actor(name=actor_name, source="legacy_api")`.
   - **Paso 3**: Si ambas vías fallan (o si `allow_legacy_api_key` es `False`), registrar fallo en el rate limiter y lanzar HTTP 401 Unauthorized.

### 5.2. Estrategia para `backend/api/conftest.py`
En el fixture de configuración para pruebas:
```python
@pytest.fixture(scope="session")
def settings(database) -> Settings:
    return Settings(
        env="test",
        allow_legacy_api_key=True,  # Habilita compatibilidad exclusiva para tests
        admin_api_keys=f"test-admin:{hash_key(ADMIN_KEY)}",
        google_client_id="test-client-id",
        google_client_secret="test-client-secret",
        admin_allowed_emails="admin@zaven.co,test-admin@zaven.co",
        ...
    )
```
Esto garantiza que:
- **En Producción**: Las claves API están 100% extintas e inhabilitadas a nivel de validación de arranque.
- **En Pruebas**: El 100% de la pirámide de pruebas existente pasa en verde sin modificaciones destructivas.
- **Nuevas Pruebas**: Se incorporará una suite dedicada `oauth.test.py` que evaluará el flujo completo de Google OAuth, PKCE, verificación de tokens y lista blanca.

---

## 6. Checklist de Seguridad

- [x] **PKCE Obligatorio**: Uso de `code_challenge_method=S256`. Prohibido el uso de método `plain`.
- [x] **State Criptográfico y Efímero**: `state` generado con entropía criptográfica (`secrets.token_urlsafe`), firmado y con tiempo de expiración estricto de 300 segundos para impedir repeticiones o CSRF.
- [x] **Verificación Integral OIDC**:
  - `iss` verificado contra `https://accounts.google.com` o `accounts.google.com`.
  - `aud` verificado estrictamente contra `GOOGLE_CLIENT_ID`.
  - `exp` verificado para rechazar tokens caducados.
  - `email_verified` verificado obligatoriamente en `true`.
- [x] **Lista Blanca Fail-Closed**: Si `ADMIN_ALLOWED_EMAILS` y `ADMIN_ALLOWED_DOMAIN` están vacíos o no coinciden con el correo autenticado, el acceso es denegado de forma tajante (HTTP 403) sin revelar si la cuenta existe en la organización.
- [x] **Cero Exposición de Secretos**: `GOOGLE_CLIENT_SECRET` reside exclusivamente en las variables de entorno del contenedor backend. No se compila en el frontend ni se registra en logs.
- [x] **Exposición de Sesión en URL Mitigada**: Erradicación total de tokens en URL. La sesión se emite exclusivamente vía cookie `HttpOnly; Secure; SameSite=Lax; Path=/` con redirección limpia sin query strings ni fragmentos `#`.
- [x] **Gestión de CORS con Credenciales**: Configuración estricta de `allow_credentials=True` con orígenes explícitos (`ZAVEN_CORS_ORIGINS`) en FastAPI para peticiones fetch con `credentials: 'include'`.
- [x] **Redirección Abierta Mitigada**: El parámetro `next` es validado obligatoriamente por `SessionManager.sanitizeNextUrl()` asegurando que solo redirija a rutas relativas internas bajo `/admin/` (previene Open Redirect).
- [x] **HTTPS Obligatorio en Producción**: Las URIs de redirección fuera de `localhost` deben exigir esquema `https://`.
- [x] **Aislamiento del Modo Demostración**: El modo demo opera íntegramente en memoria de navegador (`sessionStorage`) sin emitir peticiones hacia Google ni hacia la API de backend.

---

## 7. Plan de Implementación por Archivos

### Archivos a Crear
1. `backend/api/app/oauth.py`:
   - Lógica de utilidades OAuth 2.0 y PKCE (generación de desafíos S256, emisión y validación de `state` temporal, verificación de ID tokens y llamadas a Google OAuth API).
2. `backend/api/app/routers/admin/auth.py`:
   - Endpoints `/auth/google/start`, `/auth/google/callback` (con emisión de cookie `zaven_admin_session`), `GET /auth/me` y `POST /auth/logout`.
3. `backend/api/tests/oauth.test.py`:
   - Pruebas automatizadas de inicio de flujo PKCE, callback exitoso con lista blanca, emisión de cookie HttpOnly, rechazo de correo no autorizado (403), state manipulado (CSRF) y sincronización con `/auth/me`.

### Archivos a Modificar
1. `backend/api/requirements.txt`:
   - Promover `httpx` desde dev a producción para llamadas HTTP asíncronas seguras a los endpoints de Google (`/token` y certs).
2. `backend/api/app/config.py`:
   - Añadir campos Pydantic para `google_client_id`, `google_client_secret`, `google_redirect_uri`, `admin_allowed_emails`, `admin_allowed_domain`, `oauth_state_ttl_seconds`, `allow_legacy_api_key`, `session_secret`.
   - Incluir guardia de producción `_prod_guards` que prohíba `allow_legacy_api_key=True` en `env == "prod"`.
3. `backend/api/app/security.py`:
   - Modificar `authenticate()` y `require_admin()` para priorizar la validación de la sesión proveniente de la cookie `zaven_admin_session` (o Bearer token en dev/test) y delegar en la clave API únicamente bajo las condiciones aisladas de dev/test.
4. `backend/api/app/main.py`:
   - Registrar el nuevo router de autenticación (`/auth`).
   - Configurar `CORSMiddleware` con `allow_credentials=True` y orígenes estrictos.
5. `frontend/src/lib/api.ts`:
   - Asegurar que todas las peticiones `fetch` incluyan `credentials: 'include'` para transmitir automáticamente la cookie de sesión en llamadas entre orígenes.
6. `frontend/src/lib/session.ts` y `frontend/src/layouts/AdminLayout.astro`:
   - Actualizar `SessionManager` para hidratar la sesión invocando `GET /auth/me` con `credentials: 'include'` y poblar `sessionStorage` para consumo interno de la UI.
7. `frontend/src/pages/admin/login.astro`:
   - Reemplazar el contenedor antiguo de Google Identity Services por el botón estilizado editorial ZAVEN que dirija al endpoint `/auth/google/start`.
   - Mantener el contenedor accesible `#login-alert` (`role="alert"`), el botón de Modo Demostración (`#btn-demo-mode`) y el formulario colapsable de desarrollo.
8. `frontend/src/scripts/login.ts`:
   - Capturar errores de autenticación desde query parameters (`?error=forbidden_account`, `?error=invalid_state`, `?expired=1`) y presentarlos en `#login-alert`.
   - Eliminar por completo cualquier lógica de parseo de fragmento hash (`#`).
9. `.env` y `.env.example`:
   - Añadir las variables de configuración de Google OAuth documentadas en la Sección 3.

### Archivos a Eliminar / Retirar Lógica
- Retirar la etiqueta `<script src="https://accounts.google.com/gsi/client">` en `login.astro`.
- Retirar los identificadores obsoletos de GIS (`g_id_onload`, `g_id_signin`).
- Retirar el callback global `window.handleGoogleCredentialResponse` en `login.ts`.
