---
description: "Task list for Google OAuth 2.0 (OIDC) + PKCE Admin Authentication Migration"
---

# Tasks: Migración Autenticación de Administrador a Google OAuth 2.0 (OIDC) con PKCE

**Input**: Design documents from `/specs/003-admin-google-oauth/` (`spec.md`, `plan.md`, `plan-oauth-migration.md`, `checklists/security.md`)  
**Prerequisites**: `spec.md`, `plan.md`, `constitution.md`  
**Constitutional Compliance**: Principle I (PostgreSQL Integrity), Principle II (Test-First & Evidence), Principle IV (Security & Privacy by Design)  

---

## Phase 1: Setup & Environment (Shared Infrastructure)

**Purpose**: Preparación de dependencias y configuración de variables de entorno para Google OAuth 2.0 y sesiones HttpOnly.

- [X] T001 Promover dependencia HTTP asíncrona httpx>=0.27,<0.28 a dependencias de producción en backend/api/requirements.txt
- [X] T002 [P] Declarar variables de entorno de Google OAuth, PKCE, lista blanca y sesión HttpOnly con comentarios de seguridad en .env.example
- [X] T003 [P] Configurar variables de desarrollo local para Google OAuth con valores de prueba y flag de compatibilidad en .env

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura criptográfica, esquemas y adaptadores de seguridad en backend que bloquean la implementación de las historias de usuario.

**⚠️ CRITICAL**: Ninguna historia de usuario puede comenzar hasta que esta fase esté 100% completada y verificada.

- [X] T004 Implementar configuración Pydantic con validación _prod_guards que prohíba ZAVEN_ALLOW_LEGACY_API_KEY=True en producción en backend/api/app/config.py
- [X] T005 [P] Implementar módulo de utilidades OAuth con generación PKCE S256 sin relleno, firma de state HMAC y caché TTL para JWKS de Google en backend/api/app/oauth.py
- [X] T006 [P] Definir esquemas Pydantic para endpoints de autenticación y sesión administrativa en backend/api/app/schemas_admin.py
- [X] T007 Adaptar dependencia de autenticación require_admin para validar cookie zaven_admin_session y aislar clave API legada para pruebas en backend/api/app/security.py
- [X] T008 Configurar middleware CORS con allow_credentials=True y orígenes explícitos en backend/api/app/main.py
- [X] T009 Actualizar fixture de configuración en backend/api/conftest.py para aislar allow_legacy_api_key=True y permitir ejecución de la suite de pruebas existente

**Checkpoint**: Base de seguridad y configuración lista. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Autenticación Segura de Administrador vía Google OAuth 2.0 (Priority: P1) 🎯 MVP

**Goal**: Permitir al operador administrativo iniciar sesión a través de Google OAuth 2.0 mediante Authorization Code Flow con PKCE (S256 sin relleno), emitiendo una cookie HttpOnly limpia y validando estrictamente contra la lista blanca con trazabilidad en PostgreSQL (`zaven.actor`).

**Independent Test**: Navegar a `/admin/login`, hacer clic en "Iniciar sesión con Google", verificar redirección hacia Google con parámetros PKCE válidos, simular intercambio de código en `/auth/google/callback` con cuenta autorizada, confirmar emisión de cookie `zaven_admin_session`, redirección limpia a `/admin/dashboard`, hidratación exitosa vía `GET /auth/me` y registro de `google:{email}` en `audit.change_log`.

### Tests for User Story 1 (TDD Mandatory - Principle II) ⚠️
> **NOTA: Escribir estas pruebas PRIMERO y confirmar que FALLAN antes de implementar el código de producción.**

- [X] T010 [P] [US1] Escribir pruebas automatizadas para inicio de flujo PKCE S256, intercambio de código, validación de ID Token JWKS y rechazo 403 por lista blanca en backend/api/tests/oauth.test.py

### Implementation for User Story 1

- [X] T011 [US1] Implementar endpoint GET /auth/google/start con generación de desafío PKCE S256 y state firmado HMAC en backend/api/app/routers/admin/auth.py
- [X] T012 [US1] Implementar endpoint GET /auth/google/callback con intercambio server-to-server, normalización de correos, lista blanca y emisión de cookie HttpOnly en backend/api/app/routers/admin/auth.py
- [X] T013 [US1] Implementar endpoint GET /auth/me protegido por cookie para sincronización e hidratación del operador en backend/api/app/routers/admin/auth.py
- [X] T014 [US1] Registrar router de autenticación /auth en la aplicación FastAPI en backend/api/app/main.py
- [X] T015 [P] [US1] Actualizar SessionManager para hidratar la sesión llamando a GET /auth/me con credentials: 'include' en frontend/src/lib/session.ts
- [X] T016 [P] [US1] Configurar cliente API para enviar credentials: 'include' en todas las peticiones a /admin/v1/* en frontend/src/lib/api.ts
- [X] T017 [US1] Actualizar login.astro sustituyendo scripts de GIS por botón editorial ZAVEN hacia /auth/google/start con alerta accesible #login-alert en frontend/src/pages/admin/login.astro
- [X] T018 [US1] Actualizar script de login para gestionar redirección hacia Google y errores de lista blanca sin parseo de fragmento hash en frontend/src/scripts/login.ts

**Checkpoint**: En este punto, User Story 1 está 100% operativa y puede ser probada de forma autónoma como Producto Mínimo Viable (MVP).

---

## Phase 4: User Story 2 - Conservación Plena del Modo Demostración (Priority: P2)

**Goal**: Garantizar que evaluadores y diseñadores puedan usar el Modo Demostración de forma totalmente autónoma en el navegador, operando contra `demo-storage.ts` sin interactuar con Google ni con la API.

**Independent Test**: Pulsar "Activar Modo Demostración" en `/admin/login`, verificar que se asigna `zaven_demo_active = true` en `sessionStorage`, navegar por `/admin/inventory`, `/admin/collections` y `/admin/audit` confirmando cero llamadas de red a endpoints protegidos o servicios de Google.

### Tests for User Story 2

- [X] T019 [P] [US2] Actualizar pruebas unitarias en vitest para verificar aislamiento e inmunidad del Modo Demostración frente a cookies en frontend/tests/session.test.ts

### Implementation for User Story 2

- [X] T020 [US2] Garantizar que SessionManager.isDemoActive() inhiba llamadas de red a /auth/me y preserve operador demo@zaven.co en frontend/src/lib/session.ts
- [X] T021 [US2] Verificar y blindar banner de advertencia y restablecimiento de datos demo en frontend/src/layouts/AdminLayout.astro

**Checkpoint**: User Stories 1 y 2 funcionan de manera independiente sin interferencias cruzadas.

---

## Phase 5: User Story 3 - Expiración de Sesión y Renovación Transparente (Priority: P3)

**Goal**: Detectar la caducidad de la cookie de sesión, purgar el estado local ante respuestas HTTP 401, redirigir a `/admin/login?expired=1` con alerta accesible y permitir el cierre de sesión voluntario en servidor y cliente.

**Independent Test**: Simular caducidad de cookie (HTTP 401 en `/admin/v1/products`), verificar redirección a `/admin/login?expired=1` con mensaje accesible en `#login-alert`, y verificar que el botón "Cerrar sesión" invoque `POST /auth/logout` invalidando la cookie con `Max-Age=0`.

### Tests for User Story 3

- [X] T022 [P] [US3] Escribir pruebas automatizadas para endpoint POST /auth/logout y expiración de sesión por cookie en backend/api/tests/oauth.test.py

### Implementation for User Story 3

- [X] T023 [US3] Implementar endpoint POST /auth/logout con invalidación de cookie Set-Cookie: zaven_admin_session=; Max-Age=0 en backend/api/app/routers/admin/auth.py
- [X] T024 [US3] Conectar botón de cierre de sesión en barra lateral para invocar POST /auth/logout y purgar sessionStorage en frontend/src/layouts/AdminLayout.astro
- [X] T025 [US3] Actualizar interceptor de errores en cliente API para capturar HTTP 401 y redirigir con parámetro ?expired=1 en frontend/src/lib/api.ts

**Checkpoint**: Todas las historias de usuario (US1, US2, US3) están completadas e integradas.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Limpieza de código legado, verificación estricta de no regresión y actualización de documentación de arquitectura.

- [X] T026 [P] Eliminar dependencias residuales de Google Identity Services y handler obsoleto handleGoogleCredentialResponse en frontend/src/scripts/login.ts
- [X] T027 Ejecutar suite de pruebas de regresión de backend con pytest confirmando 100% de pruebas en verde en backend/api/tests/
- [X] T028 [P] Ejecutar verificación estática con astro check y pruebas de vitest en frontend/
- [X] T029 Generar resumen de migración y guía operativa post-migración en specs/003-admin-google-oauth/MIGRATION_AUTH_SUMMARY.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas. Puede iniciar de inmediato.
- **Foundational (Phase 2)**: Depende de Phase 1. **BLOQUEA** todas las historias de usuario.
- **User Story 1 (Phase 3 - MVP)**: Depende de Phase 2. No depende de US2 ni US3.
- **User Story 2 (Phase 4)**: Depende de Phase 2. Puede ejecutarse en paralelo o tras US1.
- **User Story 3 (Phase 5)**: Depende de Phase 3 (requiere endpoints de auth y layouts).
- **Polish (Phase 6)**: Depende de la finalización de US1, US2 y US3.

### Within Each User Story

1. Escribir pruebas automatizadas primero y verificar que fallen (TDD - Principio II).
2. Implementar utilidades, modelos y esquemas.
3. Implementar endpoints de backend.
4. Implementar adaptaciones en cliente frontend (SessionManager, layouts, páginas).
5. Validar criterios de prueba independiente antes de avanzar a la siguiente historia.

### Parallel Opportunities

- **Phase 1**: T002 y T003 pueden ejecutarse en paralelo.
- **Phase 2**: T005 y T006 pueden ejecutarse en paralelo una vez iniciado T004.
- **Phase 3**: T010 (tests) se escribe primero; T015 y T016 (frontend lib) pueden avanzar en paralelo a T011-T013 (backend endpoints).
- **Phase 4**: T019 puede avanzar en paralelo con T020.
- **Phase 5**: T022 puede ejecutarse en paralelo con T023.
- **Phase 6**: T026, T027 y T028 pueden ejecutarse en paralelo.

---

## Parallel Example: User Story 1 (P1 - MVP)

```bash
# Lanzar implementación de endpoints backend en paralelo a adaptaciones frontend:
Task T011: "GET /auth/google/start en backend/api/app/routers/admin/auth.py"
Task T015: "SessionManager hidratación en frontend/src/lib/session.ts"
Task T016: "ApiClient credentials: 'include' en frontend/src/lib/api.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar **Phase 1: Setup** (T001 - T003).
2. Completar **Phase 2: Foundational** (T004 - T009).
3. Completar **Phase 3: User Story 1** (T010 - T018).
4. **DETENER Y VALIDAR**: Probar el flujo completo de Google OAuth con PKCE y cookie HttpOnly contra cuenta en lista blanca.
5. Una vez validado el MVP, proceder incrementalmente con Modo Demo (US2) y Expiración/Logout (US3).

### Incremental Delivery

- **Incremento 1 (MVP)**: Setup + Foundational + User Story 1 -> Panel accesible exclusivamente vía Google OAuth con cookie HttpOnly y lista blanca.
- **Incremento 2**: User Story 2 -> Modo Demostración 100% blindado e independiente sin conectividad externa.
- **Incremento 3**: User Story 3 -> Manejo robusto de expiración HTTP 401, modal y logout seguro en backend (`Max-Age=0`).
- **Incremento 4**: Polish -> Limpieza de código legado de GIS y ejecución de compuertas de calidad.
