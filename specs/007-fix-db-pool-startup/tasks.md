# Tasks: Recuperación de conexión a PostgreSQL en el arranque de la API y modo degradado

**Input**: Design documents from `/specs/007-fix-db-pool-startup/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `research.md`, `quickstart.md`)  
**Prerequisites**: `plan.md` y `spec.md` aprobados  
**Organization**: Tareas agrupadas por historia de usuario para permitir implementación y verificación incremental e independiente.  

---

## Format: `[ID] [P?] [Story] Description with exact file path`

- **[P]**: Ejecutable en paralelo (archivos independientes sin bloqueos de precedencia).
- **[Story]**: Etiqueta de historia de usuario (`[US1]`, `[US2]`, `[US3]`, `[US4]`).
- Cada tarea incluye la ruta absoluta o relativa al proyecto exacta del archivo a intervenir.

---

## Phase 1: Setup (Shared Infrastructure & Test Fixtures)

**Purpose**: Preparación de infraestructura de pruebas y utilidades de ciclo de vida del pool.

- [X] T001 Crear el archivo de pruebas asíncronas de ciclo de vida de conexión en `backend/api/tests/test_db_lifecycle.py`
- [X] T002 [P] Configurar fixtures para simulación de latencia y fallo transitorio de conexión a PostgreSQL en `backend/api/tests/conftest.py`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal de configuración tipada que bloquea a todas las historias de usuario.

> **CRÍTICO**: No puede iniciarse la implementación de las historias de usuario hasta completar esta fase.

- [X] T003 Incorporar los parámetros tipados de resiliencia `pool_open_timeout_s` (10.0s, rango 1-60s), `pool_open_retries` (2, rango 0-5) y `pool_acquire_timeout_s` (5.0s, rango 0.5-30s) en `backend/api/app/config.py`
- [X] T004 Implementar la validación cruzada temprana que verifique `pool_min_size <= min(pool_max_web, pool_max_admin)` en `backend/api/app/config.py`
- [X] T005 [P] Crear pruebas unitarias que certifiquen el rechazo de configuraciones de pool inconsistentes o tiempos negativos en `backend/api/tests/test_config_pool.py`

**Checkpoint**: Configuración tipada y validada en Pydantic. Las historias de usuario pueden implementarse en paralelo o secuencialmente.

---

## Phase 3: User Story 1 - Sincronización continua de inventario y arranque resiliente (Priority: P1) 🎯 MVP

**Goal**: Permitir que la API arranque y se recupere ante demoras en frío de PostgreSQL, ejecutando reintentos automáticos con backoff exponencial antes de declarar fallo.

**Independent Test**: Levantar la API mientras PostgreSQL inicia con demora transitoria; constatar que la API completa los reintentos, conecta ambos pools y sirve `/admin/v1/inventory` con HTTP 200 en menos de 2.0 segundos.

### Tests for User Story 1 (TDD) ⚠️
> **Escribir las pruebas primero y verificar que fallen antes de implementar.**

- [X] T006 [P] [US1] Escribir prueba de reintentos en `Database.open()` con absorción exitosa de cold start en `backend/api/tests/test_db_lifecycle.py`
- [X] T007 [P] [US1] Escribir prueba de apertura asimétrica (fallo en pool complementario aborta y limpia el pool hermano) en `backend/api/tests/test_db_lifecycle.py`

### Implementation for User Story 1

- [X] T008 [US1] Implementar el bucle de reintentos con retroceso exponencial (esperas de 1.0s y 2.0s según `pool_open_retries`) en `Database.open()` en `backend/api/app/db.py`
- [X] T009 [US1] Implementar la limpieza inmediata del pool activo si el pool hermano complementario falla al abrirse en `backend/api/app/db.py`
- [X] T010 [US1] Integrar la gestión de reintentos en la rutina `lifespan` de la aplicación en `backend/api/app/main.py`

**Checkpoint**: User Story 1 completamente funcional e independientemente verificable (MVP alcanzado).

---

## Phase 4: User Story 2 - Detección estricta en producción, modo degradado y sondas de salud (Priority: P2)

**Goal**: Garantizar que en producción la API termine con error fatal si la base de datos no está disponible, mientras que en desarrollo degrade ordenadamente exponiendo HTTP 503 en `/readyz` y HTTP 200 en `/healthz`.

**Independent Test**: Configurar `ZAVEN_ENV=prod` sin base de datos y verificar que el proceso falla inmediatamente con código != 0; en desarrollo (`ZAVEN_ENV=dev`), verificar que `/readyz` responde 503 con `Retry-After: 2` y `/healthz` responde 200 sin consultar la base de datos.

### Tests for User Story 2 (TDD) ⚠️

- [X] T011 [P] [US2] Escribir prueba de contrato para `/readyz` (HTTP 200 con DB vs HTTP 503 en modo degradado) en `backend/api/tests/test_health_contracts.py`
- [X] T012 [P] [US2] Escribir prueba de contrato para `/healthz` (HTTP 200 garantizado sin tocar DB) en `backend/api/tests/test_health_contracts.py`
- [X] T013 [P] [US2] Escribir prueba de terminación fail-fast con excepción en entorno productivo (`prod`/`production`) en `backend/api/tests/test_db_lifecycle.py`

### Implementation for User Story 2

- [X] T014 [US2] Implementar el relanzamiento de excepción fatal en `prod` y asignación de `app.state.degraded = True` con log censurado en desarrollo en `backend/api/app/main.py`
- [X] T015 [US2] Implementar la respuesta HTTP 503 con cabecera `Retry-After: 2` y cuerpo tipado `ApiError(code="busy")` en `GET /readyz` en `backend/api/app/main.py`
- [X] T016 [US2] Actualizar el manejador de errores de `PoolTimeout` y pools cerrados para emitir la cabecera `Retry-After: 2` en `backend/api/app/errors.py`
- [X] T017 [US2] Asegurar que la ruta `GET /healthz` responda inmediatamente HTTP 200 sin depender de `app.state.db` en `backend/api/app/main.py`

**Checkpoint**: Sondas operacionales y contención de entornos completamente operativas.

---

## Phase 5: User Story 3 - Cierre limpio y sin advertencias de tareas bloqueadas (Priority: P3)

**Goal**: Erradicar las advertencias `couldn't stop task 'pool-1-worker-0' within 5.0 seconds` durante el apagado de la aplicación y tolerar cierres parciales de forma idempotente en menos de 2.0 segundos.

**Independent Test**: Iniciar la API en modo degradado o parcial, enviar `SIGINT` (Ctrl+C) y verificar en los registros que el proceso se detiene en `< 2.0s` con código 0 y cero advertencias de workers atascados.

### Tests for User Story 3 (TDD) ⚠️

- [X] T018 [P] [US3] Escribir prueba de cierre limpio con pools no abiertos o parcialmente inicializados en `backend/api/tests/test_db_lifecycle.py`
- [X] T019 [P] [US3] Escribir prueba de interrupción abrupta (`SIGINT`/`SIGTERM`) durante el ciclo de reintento de conexión en `backend/api/tests/test_db_lifecycle.py`

### Implementation for User Story 3

- [X] T020 [US3] Configurar `timeout=2.0` y verificación condicional de estado de apertura en `Database.close()` en `backend/api/app/db.py`
- [X] T021 [US3] Implementar la cancelación inmediata de tareas asíncronas de conexión pendientes ante señales `SIGINT` y `SIGTERM` en `backend/api/app/main.py`

**Checkpoint**: Cierre idempotente y ordenado certificado.

---

## Phase 6: User Story 4 - Resiliencia y retroalimentación transparente en la interfaz administrativa (Priority: P4)

**Goal**: Proveer retroalimentación visual accionable al operador en la vista de inventario, diferenciando HTTP 503 de caídas de red, deshabilitando el botón durante el reintento y preservando el filtro de búsqueda de SKU.

**Independent Test**: Navegar a `/admin/inventory` con API degradada, validar que el banner indique servicio no disponible, ingresar un texto en el buscador de SKU, presionar "Reintentar" (verificando estado "Sincronizando..." deshabilitado) y constatar que al recuperarse la base de datos las tablas se renderizan con el filtro aplicado.

### Tests for User Story 4 (UI & Client Specs) ⚠️

- [X] T022 [P] [US4] Crear pruebas unitarias del cliente de inventario simulando respuestas 503 vs fallos de red en `frontend/src/scripts/inventory.test.ts`

### Implementation for User Story 4

- [X] T023 [US4] Implementar discriminación de error (HTTP 503 `"Base de datos temporalmente no disponible..."` vs error de red `"Error de red: no fue posible comunicarse con el servidor."`) en `frontend/src/scripts/inventory.ts`
- [X] T024 [US4] Implementar el bloqueo interactivo (`disabled=true`) y texto de carga `"Sincronizando..."` en `#btn-retry-inventory` durante la petición en `frontend/src/scripts/inventory.ts`
- [X] T025 [US4] Implementar la preservación del valor del campo `#input-search-sku` y re-aplicación del filtro tras completar la sincronización en `frontend/src/scripts/inventory.ts`

**Checkpoint**: Experiencia de usuario en inventario resiliente y conforme a los contratos de interfaz.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral, análisis estático de tipos y pruebas de regresión.

- [X] T026 [P] Ejecutar la suite completa de pruebas automatizadas de backend (`pytest backend/api/tests/`)
- [X] T027 [P] Ejecutar el análisis estático de tipado estricto sin errores con `pyright` en `backend/api/app/`
- [X] T028 [P] Ejecutar la comprobación de tipos y empaquetado del frontend (`npm run build` en `frontend/`)
- [X] T029 Ejecutar la verificación end-to-end de los 5 escenarios documentados en `specs/007-fix-db-pool-startup/quickstart.md`
- [X] T030 [P] Actualizar la documentación de configuración y variables de entorno en `README.md` y `AGENT.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1["Phase 1: Setup"] --> P2["Phase 2: Foundational (Settings & Validation)"]
    P2 --> P3["Phase 3: User Story 1 (DB Retries - MVP)"]
    P2 --> P4["Phase 4: User Story 2 (Prod Fail-Fast & Probes)"]
    P2 --> P5["Phase 5: User Story 3 (Clean Close & Worker Stop)"]
    P2 --> P6["Phase 6: User Story 4 (Inventory UI Resilience)"]
    P3 --> P7["Phase 7: Polish & Verification"]
    P4 --> P7
    P5 --> P7
    P6 --> P7
```

### User Story Dependencies

- **User Story 1 (P1)**: Depende de Phase 2. No tiene dependencias de otras historias.
- **User Story 2 (P2)**: Depende de Phase 2. Puede implementarse en paralelo con US1.
- **User Story 3 (P3)**: Depende de Phase 2 y se integra con la rutina de cierre de US1.
- **User Story 4 (P4)**: Depende de Phase 2 (contratos de error 503 definidos en US2).

### Parallel Opportunities

- **Phase 1**: `T002` puede correr en paralelo con `T001`.
- **Phase 2**: `T005` (tests de config) puede correr en paralelo con `T003` y `T004`.
- **Phase 3 (US1)**: `T006` y `T007` (tests de TDD) pueden correr en paralelo.
- **Phase 4 (US2)**: `T011`, `T012` y `T013` pueden correr en paralelo.
- **Phase 5 (US3)**: `T018` y `T019` pueden correr en paralelo.
- **Phase 6 (US4)**: `T022` puede correr en paralelo con las tareas de backend.
- **Phase 7 (Polish)**: `T026`, `T027`, `T028` y `T030` pueden correr en paralelo.

---

## Implementation Strategy

### MVP Scope (User Story 1 Only)
1. Completar **Phase 1: Setup** (`T001`, `T002`).
2. Completar **Phase 2: Foundational** (`T003`, `T004`, `T005`).
3. Completar **Phase 3: User Story 1** (`T006` a `T010`).
4. **Validación**: Comprobar que la API absorbe demoras en el arranque de PostgreSQL y abre los pools de forma transparente.

### Entrega Incremental
- **Incremento 1 (MVP)**: Arranque resiliente con reintentos y validación de `Settings`.
- **Incremento 2**: Contención estricta en producción y desacoplamiento de `/readyz` y `/healthz`.
- **Incremento 3**: Cierre ordenado de pools en `< 2.0s` eliminando warnings de workers.
- **Incremento 4**: Banner diferenciado, botón deshabilitado y preservación de búsqueda en inventario.
- **Incremento 5**: Verificación integral y documentación sincronizada.
