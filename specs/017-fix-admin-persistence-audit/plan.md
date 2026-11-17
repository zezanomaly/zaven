# Implementation Plan: Corrección de Persistencia y Auditoría Integral de Módulos Administrativos

**Branch**: `017-fix-admin-persistence-audit` | **Date**: 2026-10-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/017-fix-admin-persistence-audit/spec.md`

## Summary

Corregir la causa raíz del error HTTP 500 (`SQLSTATE 42703 undefined_column`) en la creación y edición de colecciones (`POST /admin/v1/collections`, `PATCH /admin/v1/collections/{slug}`), derivado de la presencia del atributo `title` en el modelo Pydantic que no existe como columna en `zaven.collections`. La solución implementa una estrategia de defensa en profundidad: (1) normalización y saneamiento semántico de alias (`title` -> `name`) en `catalog_service.py`, (2) blindaje defensivo con lista blanca inmutable de columnas (`TABLE_COLUMNS`) en `sqlutil.py` para erradicar cualquier inyección de campos no modelados en sentencias SQL dinámicas, (3) matriz exhaustiva de traducción entre códigos SQLSTATE de PostgreSQL y respuestas HTTP tipadas en `errors.py`, (4) persistencia atómica multi-tabla para prendas con variantes y multimedia, y (5) blindaje mediante pruebas automatizadas de regresión en los 5 módulos administrativos y verificación de contratos OpenAPI.

## Technical Context

**Language/Version**: Python 3.12 (Backend API FastAPI) / TypeScript 5.6 & Node 20 (Frontend Astro)

**Primary Dependencies**:
- Backend: FastAPI 0.115, Pydantic v2 (`In(BaseModel)`, `Out(BaseModel)` con `extra="forbid"`), Psycopg 3 (`psycopg_pool`)
- Frontend: Astro 5 (`output: 'static'`), TypeScript 5.6

**Storage**: PostgreSQL 16 (contenedor `zaven-db-1`), esquemas `zaven` y `audit`. Conexiones agrupadas y resilientes vía `app.db.Database` / `database_config.py`.

**Testing**:
- Backend: `pytest backend/api/app/routers/admin/` (unitarias, integración real con PostgreSQL y contrato OpenAPI)
- Frontend: `vitest` / `npm test --prefix frontend` (unitarias de clientes de API y scripts de modal)

**Target Platform**: Servidor Docker / Navegadores web modernos (WCAG 2.1 AA)

**Project Type**: Aplicación web desacoplada (FastAPI backend + Astro 5 backoffice administrativo)

**Performance Goals**:
- Tiempo de respuesta de endpoints administrativos < 500 ms en el 95% de las transacciones (SC-004).
- 0% de ocurrencias de error SQLSTATE 42703 o HTTP 500 no controlado en persistencia administrativa (SC-001).

**Constraints**:
- Cumplimiento irrestricto de los Principios I y V de la Constitución de ZAVEN (inmutabilidad, libro mayor append-only, centralización en `Database`, cero placeholders `?`, uso exclusivo de `%s` y `psycopg.sql.Identifier`, cláusulas `RETURNING`).
- No relajar ni desactivar restricciones relacionales en PostgreSQL para facilitar pruebas.
- Cero advertencias de deriva de esquema con `scripts/check_drift.sh` (QG-4) y 100% en pruebas de contrato con `openapi.json` (QG-6).

**Scale/Scope**:
- 5 módulos administrativos auditados:
  1. Colecciones (`/admin/collections`)
  2. Piezas / Productos (`/admin/products`, ficha técnica)
  3. Inventario (`/admin/inventory`)
  4. Interesados (`/admin/leads`)
  5. Auditoría (`/admin/audit`)

## Constitution Check

*GATE: Evaluado antes de Fase 0 (Research) y ratificado tras Fase 1 (Design).*

| Principio Constitucional | Estado | Justificación / Evidencia |
|---|---|---|
| **I. Integridad y Autoridad de BD** | **PASSED** | La base de datos PostgreSQL mantiene la autoridad suprema de validación. La solución no altera el esquema relacional normalizado; sanea la capa de servicio y generador SQL para que respete con exactitud las columnas reales. Se garantiza atomicidad multi-tabla en prendas y libro mayor inmutable en inventario. |
| **II. Test-First y Evidencia Empírica** | **PASSED** | Se incorporan pruebas unitarias y de integración en `catalog.test.py` que reproducen y verifican la creación de colecciones con `title` y `name`, control de duplicados, transiciones de estado y persistencia multi-tabla. |
| **III. Clean Code y SOLID** | **PASSED** | Separación clara de responsabilidades: `catalog_service.py` unifica dominio y alias; `sqlutil.py` protege la construcción SQL con listas blancas inmutables; `errors.py` traduce explícitamente excepciones de PostgreSQL a `ApiError`. |
| **IV. Seguridad y Privacidad** | **PASSED** | Todas las rutas administrativas exigen `require_admin`. Los identificadores numéricos internos permanecen aislados de las URLs públicas. Supresión de datos en interesados vía stored procedures auditables bajo Habeas Data. |
| **V. PostgreSQL y Conectividad** | **PASSED** | Centralización absoluta en `Database` / `database_config.py`. Parámetros obligatorios `%s` y `psycopg.sql.Identifier`. Prohibición expresa de marcadores legados `?`. Uso estricto de cláusulas `RETURNING *` y `RETURNING id`. |

## Project Structure

### Documentation (this feature)

```text
specs/017-fix-admin-persistence-audit/
├── spec.md              # Especificación funcional de requerimientos
├── checklists/
│   ├── requirements.md  # Checklist de calidad de especificación (16/16)
│   └── persistence.md   # Checklist de calidad de persistencia SQL (Unit tests for English - 32/32)
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Causa raíz técnica y decisiones de arquitectura
├── data-model.md        # Fase 1: Modelos de datos y mapeo Pydantic vs PostgreSQL
├── quickstart.md        # Fase 1: Guía de validación y escenarios ejecutables
└── contracts/           # Fase 1: Contratos OpenAPI de endpoints y mapeo de errores
    ├── admin-collections.contract.json
    ├── admin-error-mapping.contract.json
    └── admin-products-persistence.contract.json
```

### Source Code Impacted

```text
backend/api/app/
├── sqlutil.py                   # Lista blanca TABLE_COLUMNS y filtrado defensivo en insert_row / update_row
├── errors.py                    # Matriz de traducción de excepciones SQLSTATE a ApiError tipados
├── schemas_admin.py             # Normalización de CollectionCreate / CollectionPatch
├── services/
│   └── catalog_service.py       # Saneamiento de dominio _clean_collection_data y persistencia atómica multi-tabla
└── routers/admin/
    ├── catalog.py               # Enrutador administrativo de colecciones y prendas
    └── catalog.test.py          # Pruebas de regresión para colecciones y persistencia multi-tabla

backend/api/
└── openapi.json                 # Esquema formal sincronizado tras alineación de modelos

frontend/src/
└── scripts/
    └── collections.ts           # Verificación de compatibilidad con payload title/name
```

## Complexity Tracking

| Componente | Razón de Necesidad | Alternativa más Simple Rechazada |
|---|---|---|
| **Lista blanca `TABLE_COLUMNS` en `sqlutil.py`** | Defensa en profundidad para evitar que adiciones futuras en Pydantic provoquen errores SQLSTATE 42703 en runtime. | Confiar únicamente en saneamiento manual en cada router; rechazado por riesgo de regresión silenciosa en nuevos endpoints. |
| **Matriz formal de SQLSTATE en `errors.py`** | Evita que excepciones de PostgreSQL caigan en el fallback genérico 500 no controlado. | Bloques `try/except` dispersos en cada endpoint; rechazado por violación de DRY y principio III de la Constitución. |
