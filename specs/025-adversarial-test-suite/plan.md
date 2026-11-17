# Implementation Plan: Suite Integral de Pruebas Adversariales (Adversarial Testing Program)

**Branch**: `025-adversarial-test-suite` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/025-adversarial-test-suite/spec.md`

---

## Summary

Implementar la suite completa de pruebas adversariales y fuzzing guiado por propiedades en `tests/adversarial/` para los 7 flujos críticos identificados en `docs/adversarial/`:
1. **01-auth**: Ataques criptográficos a tokens JWT (confusión de algoritmo `alg != RS256`, inyección de `kid`, escalación de roles, replay de refresh tokens y canal lateral de tiempo).
2. **02-media**: Vulnerabilidades de ingestión multimedia (archivos políglotas, límites duros contra bombas de descompresión según ADR-0007, escape de rutas y bloqueo de SSRF).
3. **03-catalog-write**: Inyecciones SQL, XSS persistente, límites numéricos de catálogo, colisiones concurrentes de SKU y prevención de ciclos en categorías.
4. **04-inventory**: Invariantes del libro mayor de inventario bajo alta concurrencia, prevención estricta de saldos negativos, consistencia matemática de costo promedio ponderado (WAC) e inmutabilidad histórica.
5. **05-public-catalog**: Denegación de servicio por paginación masiva, inyecciones de filtros, neutralización de ReDoS y protección anti-abuso en captación con honeypot.
6. **06-ratelimit**: Ataques de evasión de límite de tasa mediante spoofing de IP en cabeceras de reenvío, ataques distribuidos y contabilidad atómica de cuotas.
7. **07-html-sanitizer**: Fuzzing de sanitización en frontend contra Mutation XSS, CSS injection, prototype pollution y DOM Clobbering.

La ejecución se estructura de forma modular, con workflows dedicados e independientes en CI por flujo, exigiendo 3 corridas consecutivas limpias (0 falsos positivos) y trazabilidad obligatoria de cualquier vulnerabilidad en `ADVERSARIAL_FINDINGS.md`.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend) y TypeScript / Node.js 20+ (Frontend)  
**Primary Dependencies**: 
- Backend: `hypothesis>=6.92.0`, `pytest-hypothesis`, `pyjwt`, `psycopg>=3.1` (`psycopg_pool`), orquestación asíncrona nativa con `asyncio` y `httpx.AsyncClient` (herramientas como `locust` / `k6` reservadas como opcionales para pruebas de carga volumétrica externa en staging)
- Frontend: `fast-check>=3.17.0`, `jsdom>=24.0.0`, `@types/jsdom>=21.1.0`, Vitest  
**Storage**: PostgreSQL 16 (esquemas `zaven` y `audit`) en entorno de prueba aislado; sistema de archivos local (`tests/adversarial/`) para corpus de pruebas  
**Testing**: `pytest` con plugins `pytest-asyncio`, `pytest-timeout`, `pytest-hypothesis` en backend; Vitest con `fast-check` en frontend  
**Target Platform**: Linux (CI runners en GitHub Actions) y Windows / macOS (entorno local de desarrollo de pruebas)  
**Project Type**: Suite de pruebas de seguridad y resiliencia (automatización de calidad de software)  
**Performance Goals**: 
- ≥ 10,000 iteraciones evaluadas en pruebas generativas basadas en propiedades críticas (SC-002).
- Suite completa de backend ejecutada en < 30 minutos (SC-005).
- Suite de frontend ejecutada en < 15 minutos (SC-005).
- Varianza temporal en endpoints de autenticación < 5 ms (p95) bajo 100 req/s sostenidas.  
**Constraints**: 
- CERO modificaciones a código de producción existente en `backend/api/app/` ni `frontend/src/` (FR-020, SC-007).
- CERO modificaciones o alteraciones a pruebas unitarias preexistentes en `backend/api/tests/` o `frontend/src/tests/` (FR-020).
- Ejecución incremental y secuencial, flujo por flujo (01 a 07), sin avanzar al siguiente hasta que el actual esté 100% verde y estable en 3 ejecuciones consecutivas (SC-004).
- Toda vulnerabilidad descubierta debe registrarse de forma transparente en `ADVERSARIAL_FINDINGS.md` conforme al esquema `contracts/adversarial-findings-schema.json`.  
**Scale/Scope**: 7 flujos críticos, 35+ escenarios adversariales obligatorios, 7 workflows CI independientes en `.github/workflows/`.  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación y Cumplimiento |
|--------------------------|--------|------------------------------|
| **I. Integridad de BD e Inmutabilidad** | **PASS** | Las pruebas del Flujo 04 validan empíricamente las reglas duras de PostgreSQL: inventario append-only (`zaven.inventory_movements`), bloqueo de fila en `zaven.inventory_levels`, rollback atómico al `COMMIT` y disparadores de inmutabilidad (`audit.change_log`). |
| **II. Test-First y Evidencia Empírica** | **PASS** | La suite constituye el pináculo de la pirámide de pruebas empíricas de ZAVEN: property-based testing generativo (Hypothesis/fast-check), aserciones de invariantes y exigencia no negociable de 3 corridas consecutivas limpias antes de marcar un flujo completado. |
| **III. Clean Code y SOLID** | **PASS** | Estructura modular y desacoplada en `tests/adversarial/`: cero dependencias cruzadas entre flujos, centralización de generadores en `adversarial_fixtures.py`, cero código spaghetti y manejo riguroso de fixtures compartidos en `conftest.py`. |
| **IV. Seguridad, Privacidad y Habeas Data** | **PASS** | La suite hostil valida directamente el cumplimiento de la Ley 1581 (no enumeración de leads en Flujo 05), blindaje contra algorithm confusion (Flujo 01 con RS256 exclusivo y Google JWKS), protección contra spoofing de IP en limitadores de tasa (Flujo 06) y sanitización de DOM (Flujo 07). |
| **V. Estándares PostgreSQL y Migraciones** | **PASS** | Los fixtures de prueba consumen exclusivamente conexiones centralizadas vía `app.db.Database` / `database_config.py` con roles segregados (`zaven_admin` y `zaven_web`), parámetros posicionales `%s` y sin dependencias espurias de SQLite. |

*Resultado*: **5/5 Gates Aprobados sin excepciones ni violaciones.**

---

## Project Structure

### Documentation (this feature)

```text
specs/025-adversarial-test-suite/
├── plan.md              # Plan de implementación técnica (este archivo)
├── research.md          # Fase 0: Decisiones arquitecturales de Hypothesis, fast-check y CI
├── data-model.md        # Fase 1: Entidades del programa adversarial y ciclo de hallazgos
├── quickstart.md        # Fase 1: Guía de ejecución local, comandos y runbook de CI
├── contracts/           # Fase 1: Contratos y esquemas de validación formal
│   ├── adversarial-findings-schema.json  # JSON Schema para ADVERSARIAL_FINDINGS.md
│   └── ci-workflow-contract.yaml         # Contrato estandarizado de jobs en GitHub Actions
└── checklists/
    ├── requirements.md  # Checklist de calidad de requisitos (16/16 aprobado)
    └── security.md      # Compuerta formal de seguridad (29/29 gestionado)
```

### Source Code & Test Layout (repository root)

```text
tests/
├── adversarial/
│   ├── conftest.py                  # Fixtures compartidas (tokens, clients, DB pool)
│   ├── adversarial_fixtures.py      # Generadores estocásticos Hypothesis reutilizables
│   ├── auth/                        # Flujo 01: Autenticación y Autorización
│   │   ├── test_jwt_algo_confusion.py
│   │   ├── test_kid_injection.py
│   │   ├── test_scope_escalation.py
│   │   ├── test_refresh_replay.py
│   │   └── test_timing_attack.py
│   ├── media/                       # Flujo 02: Subida y Manejo Multimedia
│   │   ├── test_public_id_traversal.py
│   │   ├── test_polyglots.py
│   │   ├── test_ssrf_fetch.py
│   │   ├── test_pixel_bomb.py
│   │   └── test_exif_stripping.py
│   ├── catalog_write/               # Flujo 03: Catálogo y Escritura Admin
│   │   ├── test_sql_injection.py
│   │   ├── test_xss_persistent.py
│   │   ├── test_price_stock_bounds.py
│   │   ├── test_sku_race_condition.py
│   │   └── test_hierarchy_cycles.py
│   ├── inventory/                   # Flujo 04: Inventario y Concurrencia
│   │   ├── test_overselling_concurrency.py
│   │   ├── test_wac_manipulation.py
│   │   ├── test_reservation_race.py
│   │   ├── test_state_transitions.py
│   │   └── test_transfer_conservation.py
│   ├── public_catalog/              # Flujo 05: Catálogo Público y Leads
│   │   ├── test_dos_pagination.py
│   │   ├── test_filter_injection.py
│   │   ├── test_redos_search.py
│   │   ├── test_enumeration_timing.py
│   │   ├── test_xss_reflected.py
│   │   └── test_leads_abuse.py
│   ├── ratelimit/                   # Flujo 06: Límite de Tasa y Abuso
│   │   ├── test_ip_spoofing.py
│   │   ├── test_distributed_attack.py
│   │   ├── test_slowloris.py
│   │   ├── test_bypass_endpoints.py
│   │   └── test_redis_race_condition.py
│   └── html_sanitizer/              # Flujo 07: Sanitización en Frontend
│       ├── test_mutation_xss.test.ts
│       ├── test_css_injection.test.ts
│       ├── test_prototype_pollution.test.ts
│       ├── test_dom_clobbering.test.ts
│       ├── test_svg_xss.test.ts
│       └── property-based.test.ts

.github/
└── workflows/
    ├── adversarial-01-auth.yml
    ├── adversarial-02-media.yml
    ├── adversarial-03-catalog.yml
    ├── adversarial-04-inventory.yml
    ├── adversarial-05-public-catalog.yml
    ├── adversarial-06-ratelimit.yml
    └── adversarial-07-html-sanitizer.yml

ADVERSARIAL_FINDINGS.md              # Registro centralizado de vulnerabilidades descubiertas
```

---

## Phases & Execution Milestones

### Phase 0: Outline & Research
- [x] Análisis y resolución de técnicas generativas (Hypothesis en Python, fast-check en TS).
- [x] Estrategia de concurrencia real contra PostgreSQL sin mocks de base de datos.
- [x] Definición de corpus para bombas de descompresión y archivos políglotas (ADR-0007).
- [x] Arquitectura de CI desacoplada en 7 workflows independientes con SLA de tiempo estricto.
- **Artefacto Entregado**: [`specs/025-adversarial-test-suite/research.md`](./research.md)

### Phase 1: Design & Contracts
- [x] Modelado de entidades del programa (`AdversarialFinding`, `AdversarialTestCase`, `CIExecutionRun`).
- [x] Definición del contrato formal de hallazgos en JSON Schema (`contracts/adversarial-findings-schema.json`).
- [x] Especificación del contrato de workflows de GitHub Actions (`contracts/ci-workflow-contract.yaml`).
- [x] Guía rápida de ejecución local y runbook de verificación de 3 pasadas (`quickstart.md`).
- **Artefactos Entregados**: [`data-model.md`](./data-model.md), [`contracts/`](./contracts/), [`quickstart.md`](./quickstart.md).

### Phase 2: Implementation Order (Scheduled for `/speckit-tasks`)
1. **Paso Base**: Crear infraestructura compartida (`tests/adversarial/conftest.py`, `adversarial_fixtures.py`, `ADVERSARIAL_FINDINGS.md`).
2. **Milestone 1**: Flujo 01 (Auth) implementado y verde en 3 corridas CI (`adversarial-01-auth.yml`).
3. **Milestone 2**: Flujo 02 (Media) implementado y verde en 3 corridas CI (`adversarial-02-media.yml`).
4. **Milestone 3**: Flujo 03 (Catalog Write) implementado y verde en 3 corridas CI (`adversarial-03-catalog.yml`).
5. **Milestone 4**: Flujo 04 (Inventory) implementado y verde en 3 corridas CI (`adversarial-04-inventory.yml`).
6. **Milestone 5**: Flujo 05 (Public Catalog) implementado y verde en 3 corridas CI (`adversarial-05-public-catalog.yml`).
7. **Milestone 6**: Flujo 06 (Rate Limit) implementado y verde en 3 corridas CI (`adversarial-06-ratelimit.yml`).
8. **Milestone 7**: Flujo 07 (HTML Sanitizer) implementado y verde en 3 corridas CI (`adversarial-07-html-sanitizer.yml`).
