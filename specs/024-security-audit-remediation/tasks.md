# Tasks: Remediación Integral de Auditoría de Seguridad (Security Hardening)

**Input**: Design documents from `/specs/024-security-audit-remediation/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/security-api.yaml](./contracts/security-api.yaml)  
**Tests**: Se incluyen pruebas TDD automatizadas y scripts de validación conforme al Principio II de la Constitución de ZAVEN.  
**Organization**: Tareas agrupadas por historia de usuario para permitir implementación, prueba y entrega incremental independiente.

---

## Format: `[ID] [P?] [Story] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias previas activas)
- **[Story]**: Historia de usuario a la que pertenece ([US1], [US2], [US3], [US4])
- Cada descripción contiene rutas exactas y restricciones explícitas del modelo

---

## Phase 1: Setup (Shared Infrastructure & Settings)

**Purpose**: Inicialización de configuraciones de seguridad, modelos Pydantic y constantes tipadas compartidas.

- [X] T001 Añadir variables de configuración de seguridad `trusted_proxies`, `max_media_size_mb` y `legacy_media_endpoint` en `backend/api/app/config.py`
- [X] T002 Actualizar mapeo de errores tipados HTTP 400 `invalid_path`, HTTP 401 `SESSION_INVALID`, HTTP 409 `storage_key_conflict`, HTTP 413 `payload_too_large`, HTTP 415 `unsupported_media_type` y HTTP 429 en `backend/api/app/errors.py`
- [X] T003 [P] Definir esquemas Pydantic inmutables (`frozen=True`) para `RevokedTokenRecord`, `SecurityAuditEvent` y `MediaConfinementRule` en `backend/api/app/schemas_admin.py`

---

## Phase 2: Foundational (Database & Shared Utilities)

**Purpose**: Infraestructura central que DEBE completarse antes de que cualquier historia de usuario pueda implementarse.

**⚠️ CRITICAL**: Ninguna tarea de historia de usuario puede iniciar hasta completar esta fase.

- [X] T004 Crear migración SQL `backend/db/0012_revoked_tokens.up.sql` con tabla `zaven.revoked_tokens`, constraints de longitud (64 chars) y expiración, índice `ix_revoked_tokens_expires_at` y permisos segregados (`GRANT` a `zaven_admin`, `REVOKE` a `zaven_web`)
- [X] T005 [P] Crear script de reversión SQL `backend/db/0012_revoked_tokens.down.sql` con eliminación limpia `DROP TABLE IF EXISTS zaven.revoked_tokens CASCADE`
- [X] T006 [P] Crear módulo de seguridad multimedia `backend/api/app/media_security.py` con validación regex `^[a-z0-9._-]+(\/[a-z0-9._-]+)*$`, decodificación recursiva unquote (máx 3 iteraciones), normalización POSIX y verificación canónica `realpath prefix-match`
- [X] T007 [P] Implementar detector de magic bytes (`<?xml` + `<svg`) y motor de sanitización XML eliminando `<script>`, `on*`, enlaces remotos y declaraciones `<?xml-stylesheet?>` en `backend/api/app/media_security.py`

**Checkpoint**: Base de datos y utilitarios compartidos listos — la implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Entrega Confinada y Segura de Activos Multimedia (Priority: P1) 🎯 MVP

**Goal**: Confinar estrictamente la entrega y escritura de medios en `/media/*`, neutralizando vulnerabilidades de Path Traversal multiplataforma (Windows y Linux).

**Independent Test**: Invocar `/media/C:/Windows/win.ini`, `/media/%252e%252e%252f.env` y `/media/legitimate.webp`; certificar bloqueo inmediato con HTTP 400 sin revelar rutas de disco y entrega exitosa para activos válidos.

### Tests for User Story 1 🧪
- [X] T008 [P] [US1] Escribir pruebas unitarias y de seguridad para confinamiento de rutas, secuencias de escape y letras de unidad Windows en `backend/api/tests/test_media_traversal.py`

### Implementation for User Story 1
- [X] T009 [US1] Refactorizar endpoint `GET /media/{storage_key:path}` en `backend/api/app/main.py` integrando validación sintáctica de `media_security.py` y `realpath prefix-match` contra `settings.uploads_dir`
- [X] T010 [US1] Implementar validación previa contra colisiones (HTTP 409 `storage_key_conflict`) y escritura atómica con archivo temporal `.tmp.<uuid>` en `backend/api/app/media_security.py`
- [X] T011 [US1] Añadir registro estructurado de auditoría `media.write` con `storage_key`, `sha256`, `size` y `operator_id` en `backend/api/app/services/catalog_service.py`

**Checkpoint**: User Story 1 completamente funcional y verificable de forma independiente (MVP de seguridad).

---

## Phase 4: User Story 2 - Aislamiento y Neutralización de Contenido Activo en Archivos Visuales (Priority: P2)

**Goal**: Prohibir Stored XSS mediante forzado estricto de descarga (`attachment`), cabeceras CSP completas para SVG y sanitización pre-persistencia.

**Independent Test**: Cargar un archivo SVG con `<script>alert(1)</script>` y comprobar que el endpoint `/media/{key}` fuerce `Content-Disposition: attachment`, CSP `default-src 'none'`, `nosniff`, y neutralice scripts ejecutables.

### Tests for User Story 2 🧪
- [X] T012 [P] [US2] Escribir pruebas de seguridad para sanitización de SVG, detección por magic bytes y cabeceras de aislamiento en `backend/api/tests/test_svg_security.py`

### Implementation for User Story 2
- [X] T013 [US2] Configurar cabeceras obligatorias en respuestas SVG (`Content-Security-Policy: default-src 'none'; sandbox; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment; filename="<name>.svg"`, `CORP`, `COEP`) en `backend/api/app/main.py`
- [X] T014 [US2] Integrar validación de magic bytes real, desinfección obligatoria de SVG y límite de 10 MB (`MAX_MEDIA_SIZE_MB`) con HTTP 415 y HTTP 413 en `backend/api/app/routers/admin/catalog.py`
- [X] T015 [US2] Implementar endpoint legacy condicional `/media/v1/{storage_key:path}` bajo bandera `LEGACY_MEDIA_ENDPOINT=true` con expiración a 90 días en `backend/api/app/main.py`

**Checkpoint**: User Stories 1 y 2 operan de forma independiente y complementaria.

---

## Phase 5: User Story 3 - Identificación Confiable de Origen y Blindaje de Rate Limiting (Priority: P3)

**Goal**: Prevenir evasión de rate limiting por suplantación de IP (`X-Forwarded-For`), asegurando 7 superficies protegidas con respuestas HTTP 429 estandarizadas.

**Independent Test**: Enviar ráfagas de 15 solicitudes con cabeceras `X-Forwarded-For` rotativas desde una IP no declarada en `TRUSTED_PROXIES`; certificar que el bloqueo aplique a la IP de transporte directo a partir de la petición 11 y devuelva HTTP 429 con cabeceras `Retry-After` y `X-RateLimit-*`.

### Tests for User Story 3 🧪
- [X] T016 [P] [US3] Escribir pruebas unitarias y de concurrencia para resolución CIDR de IP confiable, precedencia RFC 7239 y rate limiting en `backend/api/tests/test_ratelimit_security.py`

### Implementation for User Story 3
- [X] T017 [US3] Implementar parseo fail-fast de `TRUSTED_PROXIES` en `backend/api/app/config.py` y actualizar función `client_ip()` en `backend/api/app/ratelimit.py` con algoritmo derecha-a-izquierda y precedencia `Forwarded > X-Forwarded-For > X-Real-IP`
- [X] T018 [US3] Definir limitadores independientes para las 7 superficies normativas y actualizar `enforce()` en `backend/api/app/ratelimit.py` para emitir cabeceras `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining: 0`, `X-RateLimit-Reset` y body JSON
- [X] T019 [US3] Enlazar limitadores específicos en endpoints críticos (`/auth/login`, `/auth/logout`, `/media/*`, `/api/admin/*`, `/api/public/*`) en `backend/api/app/main.py`, `backend/api/app/routers/admin/auth.py` y `backend/api/app/routers/admin/catalog.py`
- [X] T020 [P] [US3] Implementar script automatizado de k6 para verificación de anti-spoofing con 5 vectores de ataque concurrentes (SC-003) en `backend/api/tests/load/k6_spoofing_test.js`

**Checkpoint**: Rate limiting blindado y verificado frente a suplantación en todas las superficies.

---

## Phase 6: User Story 4 - Invalidación Efectiva y Revocación de Sesiones Administrativas (Priority: P4)

**Goal**: Garantizar la revocación del lado servidor de tokens JWT en el logout, impidiendo su reutilización y detectando intentos de replay con auditoría estructurada.

**Independent Test**: Obtener un token JWT de sesión válido, ejecutar `POST /auth/logout`, y verificar que solicitudes subsecuentes con ese mismo token sean denegadas de inmediato con HTTP 401 `SESSION_INVALID` tanto en API como en pestañas concurrentes.

### Tests for User Story 4 🧪
- [X] T021 [P] [US4] Escribir pruebas de integración para revocación en logout, denegación inmediata post-logout, caché LRU fail-closed y auditoría estructurada en `backend/api/tests/test_session_revocation.py`

### Implementation for User Story 4
- [X] T022 [US4] Implementar `SessionService` en `backend/api/app/services/session_service.py` con métodos para registrar revocación en `zaven.revoked_tokens`, verificar revocación con caché local LRU (10,000 entradas, TTL 5m) y circuito de purga periódica
- [X] T023 [US4] Modificar `authenticate()` en `backend/api/app/security.py` para consultar `session_service.is_revoked()`, aplicando política fail-closed (HTTP 401 `session_unavailable`) y emitiendo evento JSON `session_replay_attempt` ante reutilizaciones
- [X] T024 [US4] Actualizar endpoint `POST /auth/logout` en `backend/api/app/routers/admin/auth.py` para insertar el hash SHA-256 del token en `zaven.revoked_tokens` de forma atómica antes de eliminar la cookie
- [X] T025 [US4] Estandarizar respuesta unificada HTTP 401 con body `{"error": "unauthorized", "code": "SESSION_INVALID", "message": "Credenciales inválidas o expiradas"}` y cabecera `WWW-Authenticate` en `backend/api/app/errors.py` y `backend/api/app/security.py`
- [X] T026 [P] [US4] Actualizar cliente de frontend en `frontend/src/` para capturar HTTP 401 `SESSION_INVALID`, propagar redirección a `/login?expired=1` y presentar alerta accesible en `#login-alert` con `role="alert"`

**Checkpoint**: Ciclo de vida de sesión completamente blindado del lado servidor con soporte multi-pestaña.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación de rendimiento, documentación y aseguramiento de no regresiones.

- [X] T027 [P] Implementar y ejecutar script de k6 para verificación de latencia p95 ≤ 5% sobre baseline previo (SC-005) en `backend/api/tests/load/k6_latency_baseline.js`
- [X] T028 [P] Documentar matriz de compatibilidad de navegadores y aislamiento en `docs/browser-support.md` (CHK030)
- [X] T029 Ejecutar suite completa de pruebas en backend `pytest backend/api/tests` y certificar 100% de aserciones en verde (Principio II de la Constitución)
- [X] T030 Ejecutar escenarios de verificación de extremo a extremo documentados en `specs/024-security-audit-remediation/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> P3[Phase 3: User Story 1 - Confinamiento de Medios MVP]
    P2 --> P4[Phase 4: User Story 2 - Aislamiento SVG]
    P2 --> P5[Phase 5: User Story 3 - Rate Limiting Anti-Spoofing]
    P2 --> P6[Phase 6: User Story 4 - Revocación de Sesiones]
    P3 --> P7[Phase 7: Polish & Validación E2E]
    P4 --> P7
    P5 --> P7
    P6 --> P7
```

### User Story Dependencies
- **User Story 1 (P1)**: Depende de Phase 2. No tiene dependencias de otras historias.
- **User Story 2 (P2)**: Depende de Phase 2 y utiliza utilitarios de `media_security.py` (creados en Phase 2).
- **User Story 3 (P3)**: Depende de Phase 2. Puede desarrollarse en paralelo con US1 y US2.
- **User Story 4 (P4)**: Depende de la migración de base de datos de Phase 2 (T004). Puede desarrollarse en paralelo con US1, US2 y US3.

### Parallel Opportunities

- **Fase 1**: T003 puede ejecutarse en paralelo con T001 y T002.
- **Fase 2**: T005, T006 y T007 pueden ejecutarse en paralelo una vez iniciado T004.
- **Fases 3 a 6**: Una vez completada la Fase 2 (Foundational), las 4 historias de usuario son técnicamente independientes y pueden implementarse en paralelo o de forma secuencial en orden de prioridad (P1 → P2 → P3 → P4).
- **Pruebas TDD**: Todas las tareas de pruebas marcadas con `[P]` (T008, T012, T016, T021) pueden redactarse en paralelo antes de la implementación de cada historia.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar **Phase 1: Setup** (T001 a T003).
2. Completar **Phase 2: Foundational** (T004 a T007).
3. Completar **Phase 3: User Story 1** (T008 a T011).
4. **Validar MVP**: Ejecutar `pytest backend/api/tests/test_media_traversal.py` y verificar que el hallazgo crítico ZAV-SEC-01 esté completamente cerrado.

### Incremental Delivery
1. **Incremento 1**: Cierre de Path Traversal (US1) -> Riesgo crítico neutralizado.
2. **Incremento 2**: Aislamiento SVG (US2) -> Riesgo de Stored XSS eliminado.
3. **Incremento 3**: Blindaje de Red (US3) -> Anti-spoofing activo en 7 superficies.
4. **Incremento 4**: Revocación en Servidor (US4) -> Cierre de sesión efectivo y auditado.
5. **Incremento 5**: Polish y benchmarks k6 (Fase 7) -> Certificación de latencia p95 ≤ 5% y documentación.

---

## Phase 8: Convergence

- [X] T031 Enlazar dependencias/middleware para `admin_api_limiter` (60 req/min) y `public_api_limiter` (100 req/min) con bypass para testclient per FR-006 (partial)
- [X] T032 Configurar script de ejecución automatizada `test:load` en package.json para la suite k6_spoofing_test.js per SC-003 (partial)

