---
description: "Task list for feature 025-adversarial-test-suite: Suite Integral de Pruebas Adversariales"
---

# Tasks: Suite Integral de Pruebas Adversariales (Adversarial Testing Program)

**Input**: Design documents from `/specs/025-adversarial-test-suite/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  
**Constitution Check**: 5/5 Gates Approved  

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin colisiones de dependencias)
- **[Story]**: Historia de usuario correspondiente ([US1] a [US6])
- Rutas exactas en todas las descripciones

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización del entorno de pruebas adversariales y artefactos compartidos

- [X] T001 Crear estructura de directorios en `tests/adversarial/` con subdirectorios `auth`, `media`, `catalog_write`, `inventory`, `public_catalog`, `ratelimit` y `html_sanitizer`
- [X] T002 Crear configuración de fixtures compartidos y aislamiento transaccional de PostgreSQL en `tests/adversarial/conftest.py`
- [X] T003 [P] Implementar generadores estocásticos y estrategias reutilizables de Hypothesis en `tests/adversarial/adversarial_fixtures.py`
- [X] T004 [P] Inicializar bitácora centralizada de hallazgos en `ADVERSARIAL_FINDINGS.md` conforme al contrato `specs/025-adversarial-test-suite/contracts/adversarial-findings-schema.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Configuración de perfiles generativos, emuladores y runners de concurrencia necesarios para todas las historias

- [X] T005 Configurar perfil de Hypothesis `adversarial-ci` (`max_examples=10000`, `deadline=None`, `suppress_health_check=[too_slow]`) en `tests/adversarial/conftest.py`
- [X] T006 [P] Implementar generador sintético de tokens JWT (algoritmos no permitidos, `none`, confusión HS256 con clave pública, `kid` arbitrarios y URLs `jku`/`x5u`) en `tests/adversarial/adversarial_fixtures.py`
- [X] T007 [P] Implementar generador de binarios multimedia hostiles (pixel bombs > 8192px/32MP, bombas de compresión ratio > 100:1, políglotas PNG+HTML) según ADR-0007 en `tests/adversarial/adversarial_fixtures.py`
- [X] T008 [P] Implementar orquestador de concurrencia asíncrona pesada (`asyncio.gather` con 100 corrutinas y pool PostgreSQL) para pruebas de condiciones de carrera en `tests/adversarial/adversarial_fixtures.py`

**Checkpoint**: Infraestructura base y generadores completados. La implementación de suites por flujo puede comenzar.

---

## Phase 3: User Story 1 - Verificación Hostil de Autenticación y Autorización (Priority: P1)

**Goal**: Someter los mecanismos de autenticación y autorización a ataques de confusión de algoritmos JWT (`alg != RS256`), inyección de `kid`, escalación de privilegios, replay de tokens de refresco y canales laterales de temporización.

**Independent Test**: `pytest tests/adversarial/auth/ -v --hypothesis-verbosity=verbose` (100% de aserciones pasando y 0 falsos positivos en 3 pasadas).

### Implementation for User Story 1

- [X] T009 [P] [US1] Implementar escenario de confusión de algoritmo rechazando `none`, `HS256`, `ES256`, `PS256` y aceptando solo `RS256` en `tests/adversarial/auth/test_jwt_algo_confusion.py` (FR-001)
- [X] T010 [P] [US1] Implementar escenario de inyección de `kid` validando exclusivamente contra Google JWKS con TTL 3600s y rechazando `jku`/`x5u` en `tests/adversarial/auth/test_kid_injection.py` (FR-002)
- [X] T011 [P] [US1] Implementar escenario de escalación de roles en claims manipulados validando permisos reales en base de datos en `tests/adversarial/auth/test_scope_escalation.py` (FR-003)
- [X] T012 [P] [US1] Implementar escenario de detección de reuso de refresh tokens y revocación en cascada en `tests/adversarial/auth/test_refresh_replay.py` (FR-004)
- [X] T013 [P] [US1] Implementar prueba de medición de varianza temporal de login (< 5 ms p95 bajo 100 req/s sostenidas) en `tests/adversarial/auth/test_timing_attack.py` (FR-005)
- [X] T014 [US1] Configurar workflow de integración continua `.github/workflows/adversarial-01-auth.yml` conforme a `contracts/ci-workflow-contract.yaml`
- [X] T015 [US1] Ejecutar ciclo de verificación empírica de 3 corridas consecutivas para Flujo 01 y registrar anomalías en `ADVERSARIAL_FINDINGS.md`

**Checkpoint**: Flujo 01 completado y verificado de forma autónoma.

---

## Phase 4: User Story 2 - Blindaje y Verificación de Carga Multimedia (Priority: P1)

**Goal**: Someter el procesamiento de archivos multimedia a ataques de evasión de rutas de almacenamiento, archivos políglotas híbridos, bombas de descompresión (ADR-0007), despojo de metadatos sensibles y SSRF hacia redes privadas.

**Independent Test**: `pytest tests/adversarial/media/ -v --hypothesis-verbosity=verbose` (rechazo temprano en streaming y 0 excepciones de memoria no controladas).

### Implementation for User Story 2

- [X] T016 [P] [US2] Implementar prueba de confinamiento estricto de rutas de almacenamiento y secuencias de escape en `tests/adversarial/media/test_public_id_traversal.py` (FR-008)
- [X] T017 [P] [US2] Implementar prueba de rechazo de binarios híbridos políglotas (PNG+HTML, GIF+JS) con scripts incrustados en `tests/adversarial/media/test_polyglots.py` (FR-006)
- [X] T018 [P] [US2] Implementar prueba de bloqueo SSRF hacia direcciones IP privadas o metadatos cloud en `tests/adversarial/media/test_ssrf_fetch.py` (FR-008)
- [X] T019 [P] [US2] Implementar prueba de bombas de descompresión y pixel bombs validando límites ADR-0007 (máx 8192px, 32MP, 25MB, ratio 100:1, 300 frames, 16 bpc) en `tests/adversarial/media/test_pixel_bomb.py` (FR-006, FR-007)
- [X] T020 [P] [US2] Implementar prueba de despojo de metadatos EXIF no gráficos en archivos cargados en `tests/adversarial/media/test_exif_stripping.py` (FR-006)
- [X] T021 [US2] Configurar workflow de integración continua `.github/workflows/adversarial-02-media.yml` conforme a `contracts/ci-workflow-contract.yaml`
- [X] T022 [US2] Ejecutar ciclo de verificación empírica de 3 corridas consecutivas para Flujo 02 y registrar anomalías en `ADVERSARIAL_FINDINGS.md`

**Checkpoint**: Flujo 02 completado y verificado de forma autónoma.

---

## Phase 5: User Story 3 - Integridad Transaccional de Catálogo e Invariantes de Inventario (Priority: P1)

**Goal**: Someter la escritura de productos y el libro mayor de existencias a pruebas de concurrencia masiva (prevención de sobreventa, inmutabilidad de movimientos, consistencia de costo ponderado, colisión de SKUs y prevención de ciclos jerárquicos).

**Independent Test**: `pytest tests/adversarial/catalog_write/ tests/adversarial/inventory/ -v --hypothesis-verbosity=verbose` (invariante de saldo no negativo cumplido al 100%).

### Implementation for User Story 3

- [X] T023 [P] [US3] Implementar fuzzing de inyección SQL en campos de metadatos de producto en `tests/adversarial/catalog_write/test_sql_injection.py` (FR-009)
- [X] T024 [P] [US3] Implementar pruebas de XSS persistente en descripciones enriquecidas de catálogo en `tests/adversarial/catalog_write/test_xss_persistent.py` (FR-009)
- [X] T025 [P] [US3] Implementar validación de fronteras de precios y rechazo de existencias negativas en `tests/adversarial/catalog_write/test_price_stock_bounds.py` (FR-009)
- [X] T026 [P] [US3] Implementar prueba de colisión concurrente de SKUs verificando resolución determinista única en `tests/adversarial/catalog_write/test_sku_race_condition.py` (FR-009)
- [X] T027 [P] [US3] Implementar prueba de detección y bloqueo de ciclos jerárquicos en categorías en `tests/adversarial/catalog_write/test_hierarchy_cycles.py` (FR-009)
- [X] T028 [P] [US3] Implementar prueba de concurrencia masiva de sobreventa afirmando invariante de balance no negativo en `tests/adversarial/inventory/test_overselling_concurrency.py` (FR-010)
- [X] T029 [P] [US3] Implementar prueba de manipulación concurrente de costo promedio ponderado (WAC) en `tests/adversarial/inventory/test_wac_manipulation.py` (FR-011)
- [X] T030 [P] [US3] Implementar prueba de condiciones de carrera en reserva y vencimiento de stock en `tests/adversarial/inventory/test_reservation_race.py` (FR-010)
- [X] T031 [P] [US3] Implementar máquina de estados Hypothesis (`RuleBasedStateMachine`) para transiciones inválidas de inventario en `tests/adversarial/inventory/test_state_transitions.py` (FR-010)
- [X] T032 [P] [US3] Implementar prueba de conservación matemática en transferencias de stock entre almacenes en `tests/adversarial/inventory/test_transfer_conservation.py` (FR-010, FR-011)
- [X] T033 [US3] Configurar workflows de integración continua `.github/workflows/adversarial-03-catalog.yml` y `.github/workflows/adversarial-04-inventory.yml` conforme a `contracts/ci-workflow-contract.yaml`
- [X] T034 [US3] Ejecutar ciclo de verificación empírica de 3 corridas consecutivas para Flujos 03 y 04 y registrar anomalías en `ADVERSARIAL_FINDINGS.md`

**Checkpoint**: Flujos 03 y 04 completados y verificados de forma autónoma.

---

## Phase 6: User Story 4 - Resiliencia del Catálogo Público y Protección Anti-Abuso (Priority: P2)

**Goal**: Proteger las superficies públicas y de captación de clientes frente a saturación por paginación abusiva, expresiones regulares catastróficas (ReDoS), spoofing de IP en limitadores de tasa y abuso de formularios.

**Independent Test**: `pytest tests/adversarial/public_catalog/ tests/adversarial/ratelimit/ -v --hypothesis-verbosity=verbose` (acotamiento estricto de respuestas y bloqueo temporal por IP real).

### Implementation for User Story 4

- [X] T035 [P] [US4] Implementar prueba de denegación de servicio por paginación masiva no acotada en `tests/adversarial/public_catalog/test_dos_pagination.py` (FR-012)
- [X] T036 [P] [US4] Implementar prueba de inyecciones en filtros públicos de catálogo en `tests/adversarial/public_catalog/test_filter_injection.py` (FR-012)
- [X] T037 [P] [US4] Implementar prueba de términos de búsqueda con patrones ReDoS catastróficos en `tests/adversarial/public_catalog/test_redos_search.py` (FR-012)
- [X] T038 [P] [US4] Implementar prueba de indistinguibilidad temporal y anti-enumeración en `tests/adversarial/public_catalog/test_enumeration_timing.py` (FR-012, FR-014)
- [X] T039 [P] [US4] Implementar prueba de XSS reflejado en parámetros de búsqueda y filtros en `tests/adversarial/public_catalog/test_xss_reflected.py` (FR-012)
- [X] T040 [P] [US4] Implementar prueba de abuso de campos trampa (honeypot) y captación asíncrona de leads en `tests/adversarial/public_catalog/test_leads_abuse.py` (FR-014)
- [X] T041 [P] [US4] Implementar prueba de evasión de rate limiting mediante spoofing de cabecera `X-Forwarded-For` en `tests/adversarial/ratelimit/test_ip_spoofing.py` (FR-013)
- [X] T042 [P] [US4] Implementar prueba de saturación volumétrica distribuida contra endpoints de catálogo en `tests/adversarial/ratelimit/test_distributed_attack.py` (FR-013)
- [X] T043 [P] [US4] Implementar prueba de retención de conexiones incompletas (slowloris) en `tests/adversarial/ratelimit/test_slowloris.py` (FR-013)
- [X] T044 [P] [US4] Implementar prueba de bypass de limitador mediante normalización de rutas en `tests/adversarial/ratelimit/test_bypass_endpoints.py` (FR-013)
- [X] T045 [P] [US4] Implementar prueba de condición de carrera en contadores atómicos de tasa bajo concurrencia en `tests/adversarial/ratelimit/test_redis_race_condition.py` (FR-013)
- [X] T046 [US4] Configurar workflows de integración continua `.github/workflows/adversarial-05-public-catalog.yml` y `.github/workflows/adversarial-06-ratelimit.yml` conforme a `contracts/ci-workflow-contract.yaml`
- [X] T047 [US4] Ejecutar ciclo de verificación empírica de 3 corridas consecutivas para Flujos 05 y 06 y registrar anomalías en `ADVERSARIAL_FINDINGS.md`

**Checkpoint**: Flujos 05 y 06 completados y verificados de forma autónoma.

---

## Phase 7: User Story 5 - Inmunidad de Renderizado y Sanitización de Contenido Enriquecido (Priority: P2)

**Goal**: Garantizar que el motor de sanitización de marcado rico en frontend neutralice de forma determinista ataques de Mutation XSS (mXSS), contaminación de prototipos, DOM Clobbering y scripts en elementos vectoriales SVG.

**Independent Test**: `npm test --prefix frontend tests/adversarial/html_sanitizer` (100% suites Vitest con fast-check pasando).

### Implementation for User Story 5

- [X] T048 [P] [US5] Implementar suite de prueba para Mutation XSS (mXSS) en `tests/adversarial/html_sanitizer/test_mutation_xss.test.ts` (FR-015)
- [X] T049 [P] [US5] Implementar suite de prueba de inyección de estilos CSS y atributos inline en `tests/adversarial/html_sanitizer/test_css_injection.test.ts` (FR-015)
- [X] T050 [P] [US5] Implementar suite de prueba de contaminación de prototipos (`__proto__`, `constructor`) en `tests/adversarial/html_sanitizer/test_prototype_pollution.test.ts` (FR-015)
- [X] T051 [P] [US5] Implementar suite de prueba de suplantación de variables globales (DOM Clobbering) en `tests/adversarial/html_sanitizer/test_dom_clobbering.test.ts` (FR-015)
- [X] T052 [P] [US5] Implementar suite de prueba de scripts incrustados en elementos vectoriales SVG en `tests/adversarial/html_sanitizer/test_svg_xss.test.ts` (FR-015)
- [X] T053 [P] [US5] Implementar fuzzing generativo basado en propiedades con `fast-check` (10,000 iteraciones) en `tests/adversarial/html_sanitizer/property-based.test.ts` (FR-015, FR-016)
- [X] T054 [US5] Configurar workflow de integración continua `.github/workflows/adversarial-07-html-sanitizer.yml` conforme a `contracts/ci-workflow-contract.yaml`
- [X] T055 [US5] Ejecutar ciclo de verificación empírica de 3 corridas consecutivas para Flujo 07 y registrar anomalías en `ADVERSARIAL_FINDINGS.md`

**Checkpoint**: Flujo 07 completado y verificado de forma autónoma.

---

## Phase 8: User Story 6 - Registro Transparente de Hallazgos y Aseguramiento Continuo en Integración (Priority: P3)

**Goal**: Garantizar la gobernanza integral del programa de pruebas, validación automática de contratos de esquemas de hallazgos y verificación del SLA de tiempo en pipelines.

**Independent Test**: Validación exitosa del JSON Schema de `ADVERSARIAL_FINDINGS.md` y ejecución secuencial automatizada sin errores de formato.

### Implementation for User Story 6

- [X] T056 [P] [US6] Implementar script de validación de esquema para `ADVERSARIAL_FINDINGS.md` contra `specs/025-adversarial-test-suite/contracts/adversarial-findings-schema.json` en `scripts/validate_findings.py`
- [X] T057 [P] [US6] Implementar script de ejecución automatizada de 3 pasadas de estabilidad en `scripts/verify_adversarial_stability.sh`
- [X] T058 [US6] Auditar consistencia de los 7 archivos de workflow en `.github/workflows/` contra `contracts/ci-workflow-contract.yaml`
- [X] T059 [US6] Actualizar checklist de seguimiento del programa en `docs/adversarial/README.md` reflejando el estado de los 7 flujos

**Checkpoint**: Marco de gobernanza, auditoría de hallazgos y automatización de CI completamente integrados.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verificaciones de preservación, no regresión y cumplimiento estricto de restricciones globales

- [X] T060 [P] Ejecutar suite de regresión completa de backend (`pytest backend/api/tests/ -q`) certificando cero regresiones en pruebas existentes
- [X] T061 [P] Ejecutar suite de regresión completa de frontend (`npm test --prefix frontend`) certificando cero regresiones en pruebas existentes
- [X] T062 Verificar mediante `git status` que no se ha modificado ningún archivo de código de producción en `backend/api/app/` ni `frontend/src/` (FR-020, SC-007)
- [X] T063 Medir y certificar que los tiempos de ejecución en CI cumplen los presupuestos (< 30 min backend, < 15 min frontend) conforme a `quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
1. **Setup (Phase 1)**: Sin dependencias previas; inicializa carpetas y fixtures.
2. **Foundational (Phase 2)**: Depende de Phase 1; BLOQUEA el inicio de las historias de usuario.
3. **User Stories (Phases 3 a 8)**: Dependen de Phase 2. Se ejecutan estrictamente en orden secuencial según mandato del proyecto:
   $$\text{US1 (Auth)} \rightarrow \text{US2 (Media)} \rightarrow \text{US3 (Catalog/Inv)} \rightarrow \text{US4 (Public)} \rightarrow \text{US5 (Sanitizer)} \rightarrow \text{US6 (Governance)}$$
4. **Polish (Phase 9)**: Depende de que todas las historias de usuario anteriores hayan completado sus 3 corridas verdes.

### Parallel Opportunities Within Phases
- En **Phase 1**: T003 y T004 pueden ejecutarse en paralelo tras T001.
- En **Phase 2**: T006, T007 y T008 pueden ejecutarse en paralelo tras T005.
- En **Phase 3 (US1)**: T009, T010, T011, T012 y T013 operan sobre archivos independientes y pueden desarrollarse en paralelo antes de T014.
- En **Phase 4 (US2)**: T016, T017, T018, T019 y T020 operan sobre archivos independientes y pueden desarrollarse en paralelo antes de T021.
- En **Phase 5 (US3)**: T023 a T032 operan sobre archivos separados de catálogo e inventario y pueden codificarse en paralelo antes de T033.
- En **Phase 6 (US4)**: T035 a T045 pueden desarrollarse en paralelo antes de T046.
- En **Phase 7 (US5)**: T048 a T053 operan sobre archivos de prueba independientes en frontend y pueden desarrollarse en paralelo antes de T054.

---

## Implementation Strategy (Incremental Delivery)

1. **Paso 1: MVP (Flujo 01 Auth)**
   - Completar Setup (Phase 1) y Foundational (Phase 2).
   - Implementar y verificar US1 (Phase 3).
   - **Validación**: 3 pasadas consecutivas verdes en CI para `adversarial-01-auth.yml`.
2. **Paso 2: Medios e Integridad de Negocio (Flujos 02, 03, 04)**
   - Implementar secuencialmente US2 (Media) y US3 (Catalog & Inventory).
   - Validar invariantes atómicas de inventario en PostgreSQL real.
3. **Paso 3: Superficie Pública y Sanitización (Flujos 05, 06, 07)**
   - Implementar US4 (Public Catalog & Rate Limit) y US5 (HTML Sanitizer en TS).
4. **Paso 4: Consolidación y Certificación Final (Phase 8 y 9)**
   - Validar schema de `ADVERSARIAL_FINDINGS.md`, verificar no regresión en código base y certificar cumplimiento del 100% de la Definition of Done.
