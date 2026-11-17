# Implementation Plan: Auditoría Integral de Arquitectura e Inmutabilidad

**Branch**: `013-audit-immutability-architecture` | **Date**: 2026-10-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-audit-immutability-architecture/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Ejecutar una auditoría integral de ingeniería inversa con nivel Senior Experto sobre el 100% de los 30 módulos identificados en ZAVEN (PostgreSQL, FastAPI y Astro 5), evaluando el principio de inmutabilidad en memoria, estado reactivo, persistencia histórica y controles transaccionales. El enfoque técnico combina inspección estática de AST (Python y TypeScript), verificación de catálogo de PostgreSQL (triggers, roles, restricciones append-only), medición matemática de acoplamiento e inestabilidad ($Ce, Ca, I$), y formulación de una matriz de hallazgos clasificados por severidad con su correspondiente plan de remediación priorizado.

## Technical Context

**Language/Version**: Python 3.12 (Backend), TypeScript 5.7+ / Node.js 20+ (Frontend), SQL / PL/pgSQL (PostgreSQL 16).

**Primary Dependencies**: FastAPI 0.115+, Pydantic v2 (`pydantic-settings`, `ConfigDict`), `psycopg 3` (`psycopg_pool`), Astro 5.

**Storage**: PostgreSQL 16 (esquemas `zaven` y `audit`), `sessionStorage` (aislado para modo demostración en cliente).

**Testing**: `pytest` + `pytest-asyncio` (backend), `vitest` (frontend).

**Target Platform**: Linux (contenedor Docker) y Windows PowerShell (entorno de desarrollo local).

**Project Type**: Aplicación web completa (Full-stack Web App: API backend + SPA administrativa frontend + Persistencia relacional).

**Performance Goals**: Inspección estática y dinámica no destructiva completada en < 60 segundos sobre los 30 módulos; cero bloqueos de conexiones en pools; cero mutaciones de datos en producción.

**Constraints**:
- **Principio I de la Constitución**: La inmutabilidad de movimientos de inventario (`inventory_movements`) y columnas de trazabilidad (`tg_immutable_columns`) debe ser impuesta por el motor PostgreSQL.
- **Principio II de la Constitución**: Inspección basada en evidencia empírica verificable; ejecución de pruebas únicamente en modo lectura contra entornos locales.
- **Principio III de la Constitución**: Cumplimiento estricto de SOLID; DTOs de entrada con `extra="forbid"` y Value Objects inmutables con `frozen=True`.
- **Principio IV de la Constitución**: Anonimización estricta bajo Ley 1581 (Habeas Data) preservando el log probatorio inmutable.
- **Principio V de la Constitución**: Centralización de conexiones en `backend/api/app/db.py` / `database_config.py`, placeholders `%s` y `RETURNING id`.

**Scale/Scope**: Denominador formal de 30 módulos auditables distribuidos en: Persistencia (4), Backend Núcleo (8), Backend Servicios (6), Backend Enrutadores (3), Frontend Núcleo (5), Frontend Controladores (4).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado Gate | Justificación y Validación |
|:---|:---|:---|
| **I. Integridad y Autoridad del Motor de BD** | **PASS** | La auditoría verifica y no relaja restricciones de motor. Revisa disparadores `tg_immutable_columns`, restricciones append-only y atomicidad en transacciones compuestas. |
| **II. Pruebas y Verificación Empírica** | **PASS** | Todo hallazgo requiere archivo exacto, líneas de código y evidencia concreta. Las pruebas automáticas existentes se ejecutan exclusivamente en modo lectura sin alterar datos. |
| **III. Simplicidad, Clean Code y SOLID** | **PASS** | Se auditan violaciones de SRP por estado mutable promiscuo, inversión de dependencias hacia interfaces inmutables y métricas formales de inestabilidad ($I$). |
| **IV. Seguridad, Privacidad y Habeas Data** | **PASS** | Se audita que `anonymize_lead` garantice la supresión de datos personales manteniendo la inmutabilidad probatoria de `audit.change_log`. |
| **V. Estándares PostgreSQL y Conectividad** | **PASS** | Se audita la segregación de pools (`db.web` vs `db.admin`), timeouts de resiliencia (`10.0s`, `2.0s`) y centralización sin conexiones dispersas. |

## Project Structure

### Documentation (this feature)

```text
specs/013-audit-immutability-architecture/
├── spec.md              # Especificación funcional validada y blindada
├── plan.md              # Este archivo (Plan de implementación y arquitectura)
├── research.md          # Fase 0: Decisiones técnicas y criterios de pureza/inmutabilidad
├── data-model.md        # Fase 1: Modelo de entidades del informe, hallazgos y denominador
├── quickstart.md        # Fase 1: Guía de ejecución no destructiva paso a paso
├── contracts/           # Fase 1: Esquemas de informe y contratos de ejecución
│   ├── audit-report.schema.json
│   └── audit-runner.contract.md
├── checklists/
│   ├── requirements.md  # Checklist de calidad de especificación (16/16 aprobado)
│   └── immutability.md  # Quality gate de revisión de requisitos (32/32 aprobado)
└── tasks.md             # Fase 2: Tareas de ejecución (/speckit.tasks)
```

### Source Code (repository root)

```text
backend/
├── api/
│   ├── app/
│   │   ├── main.py              # [MOD-BK-01] Arranque, middlewares, ciclo de vida
│   │   ├── config.py            # [MOD-BK-02] Configuración pydantic-settings
│   │   ├── db.py                # [MOD-BK-03] Pool psycopg_pool, timeouts, roles
│   │   ├── errors.py            # [MOD-BK-04] ApiError inmutables
│   │   ├── oauth.py             # [MOD-BK-05] Criptografía OIDC PKCE S256
│   │   ├── security.py          # [MOD-BK-06] Hashing SHA-256, cookies HttpOnly
│   │   ├── sqlutil.py           # [MOD-BK-07] Composición segura de SQL
│   │   ├── ratelimit.py         # [MOD-BK-08] Memoria compartida de rate limit
│   │   ├── schemas_admin.py     # [MOD-BS-01] Modelos admin (frozen=True, DTOs)
│   │   ├── schemas_public.py    # [MOD-BS-02] Modelos públicos (extra="forbid")
│   │   ├── services/
│   │   │   ├── catalog.py       # [MOD-BS-03] Catálogo, pureza funcional
│   │   │   ├── inventory.py     # [MOD-BS-04] Movimientos ledger, bloqueos
│   │   │   ├── media.py         # [MOD-BS-05] Adaptador Cloudinary confinado
│   │   │   └── leads.py         # [MOD-BS-06] Anonimización Ley 1581
│   │   └── routers/
│   │       ├── public.py        # [MOD-BR-01] Endpoints públicos
│   │       ├── admin.py         # [MOD-BR-02] Endpoints admin, transacciones
│   │       └── auth.py          # [MOD-BR-03] Endpoints OAuth2/OIDC
│   └── tests/                   # Suites de backend (pytest)
└── db/
    └── migrations/              # [MOD-DB-01 a 04] DDL, triggers tg_immutable_columns, roles

frontend/
├── src/
│   ├── lib/
│   │   ├── api.ts               # [MOD-FC-01] Cliente HTTP, respuestas
│   │   ├── demo-storage.ts      # [MOD-FC-02] structuredClone, sessionStorage
│   │   ├── table-controller.ts  # [MOD-FC-03] Tablas inmutables, no mutación
│   │   ├── session.ts           # [MOD-FC-04] Estado de sesión en cliente
│   │   └── theme.ts             # [MOD-FC-05] Conmutación de tema visual
│   └── scripts/
│       ├── inventory.ts         # [MOD-FS-01] Controlador UI de inventario
│       ├── products.ts          # [MOD-FS-02] Controlador UI de catálogo
│       ├── product-detail.ts    # [MOD-FS-03] Controlador UI de edición/ficha
│       └── audit.ts             # [MOD-FS-04] Controlador UI de log de auditoría
└── tests/                       # Suites de frontend (Vitest)
```

**Structure Decision**: Se adopta la estructura web distribuida existente (`backend/` + `frontend/` + `specs/013-audit-immutability-architecture/`), mapeando formalmente cada uno de los 30 módulos identificados a su ruta física en el repositorio.

## Complexity Tracking

> *Cero violaciones constitucionales. Todos los Quality Gates han sido superados sin requerir excepciones.*

| Gate Constitucional | Decisión Técnica Adoptada | Justificación de Simplicidad |
|:---|:---|:---|
| **I. Integridad DB** | Inspección vía consultas de catálogo SQL | Reutiliza los mecanismos nativos de PostgreSQL sin introducir ORMs pesados. |
| **II. Evidencia** | Análisis de AST en Python y TypeScript nativos | Cero dependencias externas complejas; máxima velocidad y reproducibilidad. |
| **III. SOLID** | Métricas clásicas de Martin ($Ce, Ca, I$) | Cálculo determinístico directo a partir de los grafos de importación existentes. |
| **IV. Ley 1581** | Validación de función nativa `anonymize_lead` | Preserva el diseño criptográfico establecido sin duplicar lógica en capas cliente. |
