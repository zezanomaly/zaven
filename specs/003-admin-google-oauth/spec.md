# Feature Specification: Migración de Autenticación de Administrador a Google OAuth 2.0 (OIDC) con PKCE

**Feature Branch**: `003-admin-google-oauth`

**Created**: 2026-10-27

**Status**: Draft

**Input**: User description: "Migrar el mecanismo de autenticación del Panel Administrador ZAVEN desde clave API estática hacia Google OAuth 2.0 (OpenID Connect) mediante Authorization Code Flow con PKCE, restringiendo el acceso exclusivamente a cuentas autorizadas en lista blanca para el rol de Administrador, manteniendo la trazabilidad constitucional en PostgreSQL y preservando intacto el Modo Demostración."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticación Segura de Administrador vía Google OAuth 2.0 con PKCE (Priority: P1)

Como operador administrativo o director de lanzamientos de ZAVEN, quiero iniciar sesión en el panel backoffice autenticándome a través de mi cuenta corporativa de Google mediante un flujo de código de autorización con PKCE, para que el sistema valide mi identidad y permisos de administrador sin exponer secretos ni depender de claves API estáticas.

**Why this priority**: Es el flujo central y mandatorio de autenticación para la operación de backoffice en entornos de producción y staging. Elimina el riesgo de fuga y uso indebido de claves de API estáticas compartidas.

**Independent Test**: Puede probarse de manera autónoma haciendo clic en "Iniciar sesión con Google", verificando la generación del desafío PKCE (`code_challenge` S256) y parámetro `state`, completando la autenticación en Google, y confirmando la recepción del código en `/auth/google/callback`, el intercambio exitoso por tokens y la emisión de sesión `zaven_session_*` con acceso al panel administrativo.

**Acceptance Scenarios**:

1. **Given** que un operador no autenticado visita `/admin/login`, **When** presiona el botón principal "Iniciar sesión con Google", **Then** el navegador es redirigido al endpoint de autorización de Google con parámetros PKCE válidos (`code_challenge_method=S256`), scope `openid email profile`, y un `state` aleatorio y firmado con tiempo de vida corto.
2. **Given** que el operador autoriza la aplicación en Google y su correo figura en la lista blanca de administradores (`ADMIN_ALLOWED_EMAILS` o `ADMIN_ALLOWED_DOMAIN`), **When** el callback procesa el intercambio de código y valida la firma, emisor, audiencia y vigencia del ID Token, **Then** se inicializa la sesión en `sessionStorage` (`zaven_session_token`, `zaven_session_operator`) y se redirige al destino seguro solicitado (`sanitizeNextUrl`).
3. **Given** que un usuario con cuenta Google válida intenta acceder pero su correo NO está autorizado en la lista blanca de administradores, **When** el callback valida la identidad contra la lista blanca, **Then** se deniega el acceso con error HTTP 403 Forbidden, no se crea sesión y se muestra un mensaje informativo accesible en la pantalla de login sin filtrar detalles sensibles.

---

### User Story 2 - Conservación Plena del Modo Demostración (Priority: P2)

Como evaluador, auditor o diseñador que examina la plataforma ZAVEN en un entorno sin conectividad a Google ni credenciales activas, quiero utilizar el Modo Demostración de forma autónoma en el navegador, para interactuar con la interfaz del catálogo, bitácora e inventario con datos ficticios.

**Why this priority**: Permite presentaciones comerciales, pruebas de diseño y testing de interfaz sin requerir interacción con APIs externas ni conexión a internet.

**Independent Test**: Puede validarse pulsando directamente "Activar Modo Demostración" en `/admin/login` y verificando que se inicializan las claves `zaven_demo_*` en `sessionStorage` y se navega hacia `/admin/dashboard` sin emitir peticiones a Google ni a endpoints protegidos de la API.

**Acceptance Scenarios**:

1. **Given** que un usuario se encuentra en `/admin/login`, **When** pulsa el botón "Activar Modo Demostración", **Then** el sistema asigna el estado demo en `sessionStorage` (`zaven_demo_active = true`), preserva el operador demo (`demo@zaven.co`) y navega al panel principal con el banner de advertencia demo visible.
2. **Given** que el Modo Demostración está activo, **When** se navega por cualquier sección del panel (`/admin/inventory`, `/admin/collections`, `/admin/audit`), **Then** la aplicación opera exclusivamente contra `demo-storage.ts` sin invocar endpoints OAuth ni generar errores de autorización.

---

### User Story 3 - Expiración de Sesión y Renovación Transparente (Priority: P3)

Como administrador trabajando en una sesión prolongada o tras un tiempo de inactividad, quiero que el sistema detecte la caducidad del token y me solicite reautenticarme de manera segura sin perder el contexto de navegación ni cambios no guardados.

**Why this priority**: Garantiza el cumplimiento de políticas de expiración y revocación sin provocar bloqueos inesperados ni navegación errática.

**Independent Test**: Puede probarse simulando un token vencido o una respuesta HTTP 401 desde la API y verificando que el modal in-situ de reautenticación o la redirección hacia `/admin/login?expired=1` se active con el mensaje de advertencia accesible.

**Acceptance Scenarios**:

1. **Given** que un operador ejecuta una acción con una sesión o token caducado, **When** el backend responde HTTP 401 Unauthorized, **Then** se limpia la sesión local, se captura el evento de expiración y se presenta la alerta accesible (`role="alert"`, ID `login-alert`) al redirigir con `?expired=1`.
2. **Given** que el operador reautentica exitosamente tras una expiración, **When** concluye el flujo OAuth, **Then** es redirigido de vuelta a la URL que estaba operando (`next`).

---

## Edge Cases

- **Ataque de suplantación o CSRF (Manipulación del parámetro `state`)**: Si la respuesta en el callback contiene un `state` ausente, modificado o expirado (ventana > 10 minutos), el sistema DEBE rechazar la petición inmediatamente, purgar cualquier estado temporal y mostrar un mensaje de error accesible en `/admin/login`.
- **Fallo o rechazo del consentimiento en Google (`error=access_denied`)**: Si el operador cancela el diálogo de Google o niega los permisos, Google redirige con parámetro de error. La interfaz DEBE capturar el error y mostrar una alerta amigable sin redirección cíclica.
- **Correo Google no verificado (`email_verified = false`)**: Si la cuenta de Google no tiene el correo electrónico formalmente verificado por Google, la autenticación DEBE ser rechazada de inmediato por razones de seguridad.
- **Acceso en modo desarrollo local (Entorno sin credenciales Google Client ID/Secret)**: En modo `dev` o `test`, el sistema debe permitir un mecanismo de prueba aislado (Mock OAuth o Dev Token explícitamente inhabilitado en `prod`) sin alterar el flujo estricto de producción.
- **Conectividad degradada con Google OAuth API**: Si la comunicación servidor a servidor con Google falla durante el intercambio de código, el sistema DEBE retornar un error HTTP 502/503 controlado sin exponer stack traces ni detalles de red.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE implementar el flujo de código de autorización (**Authorization Code Flow**) de Google OAuth 2.0 con **PKCE** (Proof Key for Code Exchange) utilizando el método criptográfico `S256`. Queda terminantemente prohibido el uso del flujo implícito (Implicit Flow).
- **FR-002**: El inicio del flujo DEBE generar un `code_verifier` aleatorio de alta entropía (mínimo 43 caracteres urlsafe), computar el `code_challenge` SHA-256 codificado en Base64URL, y generar un parámetro `state` criptográfico de un solo uso con expiración.
- **FR-003**: El intercambio del código de autorización por tokens DEBE realizarse mediante comunicación segura en el servidor, utilizando `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (inyectados mediante variables de entorno seguras), garantizando que el `client_secret` jamás se transmita al cliente web.
- **FR-004**: El sistema DEBE validar de forma exhaustiva el `id_token` de Google:
  1. Firma criptográfica válida contra las claves públicas rotativas de Google (`https://www.googleapis.com/oauth2/v3/certs`).
  2. Emisor (`iss`) correspondiente a `accounts.google.com` o `https://accounts.google.com`.
  3. Audiencia (`aud`) coincidente exactamente con el `GOOGLE_CLIENT_ID` configurado.
  4. Tiempo de vigencia (`exp` y `iat`) dentro de márgenes temporales válidos.
  5. Campo `email_verified` en `true`.
- **FR-005**: El acceso administrativo DEBE restringirse mediante una lista blanca obligatoria configurada por variables de entorno (`ADMIN_ALLOWED_EMAILS` o `ADMIN_ALLOWED_DOMAIN`). Si el correo extraído no coincide con la lista blanca, la petición DEBE ser rechazada con código HTTP 403 Forbidden.
- **FR-006**: Tras la autenticación y autorización exitosa, el sistema DEBE emitir la sesión administrativa y conservarla en `sessionStorage` bajo los identificadores canónicos `zaven_session_token` y `zaven_session_operator`, preservando la compatibilidad con los guards de cliente y el componente `AdminLayout.astro`.
- **FR-007**: El cierre de sesión DEBE purgar todas las claves `zaven_session_*` de `sessionStorage` y redirigir al operador a la pantalla de login (`/admin/login`).
- **FR-008**: La identidad del operador autenticado DEBE transmitirse a la base de datos PostgreSQL mediante el parámetro `zaven.actor` (`google:<email>`) al ejecutar transacciones de escritura administrativa, garantizando la inmutabilidad de la auditoría conforme al Principio I y V de la Constitución.
- **FR-009**: La interfaz de `/admin/login` DEBE actualizar su acción principal para presentar el botón "Iniciar sesión con Google", manteniendo intactos los identificadores de fallback y accesibilidad (`login-alert`, `btn-demo-mode`), los tokens visuales oficiales de ZAVEN y el contraste WCAG AA.
- **FR-010**: El Modo Demostración (`zaven_demo_*`) DEBE mantenerse 100% operativo e independiente de los servicios de Google o conectividad externa.
- **FR-011**: El mecanismo anterior de autenticación basado en clave de API estática (`ZAVEN_ADMIN_API_KEYS`, `zvn_*`) DEBE ser retirado de las rutas de administración de producción de manera controlada y sin regresiones. En entorno `test`/`dev`, se mantendrá soporte de simulación aislado para pruebas automatizadas.

---

### Key Entities

- **Google OAuth Session**: Parámetros de sesión que comprenden el token de autorización emitido, correo verificado del operador y tiempo de expiración.
- **PKCE Context**: Par compuesto por `code_verifier` y `code_challenge` (S256), asociado a un identificador `state` transitorio.
- **Admin Allowlist**: Lista de correos corporativos o dominio oficial autorizados para desempeñar el rol de Administrador.
- **Actor de Auditoría**: Identificador de trazabilidad (`google:email`) propagado a `zaven.actor` en PostgreSQL para registrar movimientos de inventario y cambios de catálogo.

---

## Assumptions

1. El proyecto cuenta con un proyecto en Google Cloud Console configurado con credenciales de OAuth 2.0 (Client ID y Client Secret para aplicación web) y URIs de redirección autorizadas para desarrollo (`http://localhost:4321/auth/google/callback` y `http://localhost:8000/auth/google/callback`) y producción.
2. Los correos administrativos pertenecen al dominio oficial de la empresa o a una lista explícita de correos designados.
3. El frontend continúa siendo una aplicación estática Astro consumiendo la API FastAPI, manteniendo la segregación entre interfaz de usuario y lógica de autorización del servidor.
