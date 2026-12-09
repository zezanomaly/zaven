# Implementation Plan: Persistencia de Selección de Corte / Fit y Técnica de Impresión Gráfica en Edición de Piezas

**Branch**: `038-fix-fit-print-persistence` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/038-fix-fit-print-persistence/spec.md`

## Summary

Eliminar la pérdida silenciosa de las selecciones obligatorias **"Corte / Fit"** y **"Técnica de Impresión Gráfica"** al guardar datos generales de una pieza en el backoffice de ZAVEN, coordinando la corrección en ambas capas con defensa en profundidad:

1. **Backend (FastAPI + psycopg 3)**: Centralizar la resolución dual (`fit_type_id`/`fit_type_code` y `print_technique_id`/`print_technique_code`) en `catalog_service.py` con bloqueo `FOR UPDATE` por pieza, validando formato estricto en Pydantic (`schemas_admin.py`), existencia, vigencia (`is_active`, preservando asignaciones históricas), rechazo atómico ante conflictos entre identificador y código distintos, limpieza explícita controlada en `draft`/`archived`, bloqueo atómico de vaciado en `published` y mensajes objetivos en español sin tecnicismos (`errors.py`).
2. **Frontend (Astro 5 + TypeScript)**: Eliminar el envío de códigos nulos contradictorios en `product-detail/forms.ts` y `product-detail/state.ts`, deshabilitar y omitir del payload cualquier desplegable cuyo catálogo esté en estado `loading`, `error` o `empty` (`catalogs.ts`, `init.ts`), actualizar inmediatamente el resumen de auditoría de publicación y control `#btn-publish-flow` en pantalla (`<= 2 s` sin recarga manual) en `detail.astro`/`render.ts`, añadir timeout de `10 s` y manejo explícito de `401`/`403` en `api.ts`, garantizar accesibilidad WCAG 2.1 AA y replicar paridad en Modo Demostración (`demo-storage.ts`).

## Technical Context

**Language/Version**: Python 3.12 (backend API) · TypeScript 5.x / Astro 5 (frontend backoffice)  
**Primary Dependencies**: FastAPI, Pydantic v2 (`frozen=True` / `extra="forbid"`), `psycopg 3` asíncrono (`psycopg_pool`), Astro 5, Vitest, Pytest, Hypothesis, `fast-check`  
**Storage**: PostgreSQL 16 (esquemas `zaven` y `audit`, sin nuevas migraciones SQL) · `sessionStorage` para Modo Demostración aislado  
**Testing**: `pytest` (unitarias, integración PostgreSQL real, contrato OpenAPI y adversariales Hypothesis) · `vitest` (unitarias, DOM/UI y adversariales `fast-check`) · `pyright` · `astro check`  
**Target Platform**: Servidor Linux/Windows (FastAPI ASGI) y navegadores de escritorio modernos (Backoffice Admin Web)  
**Project Type**: Web application (fullstack `backend/` + `frontend/`)  
**Performance Goals**: Sincronización visible de auditoría tras guardado en `<= 2 segundos` sin recarga manual (`SC-002`); flujo completo del operador en `< 30 segundos` (`SC-005`); lectura de auditoría post-`COMMIT` con 0 ms de retardo lógico (`Assumptions`)  
**Constraints**: Timeout de solicitud HTTP en cliente `10 segundos` (`FR-015`); área táctil mínima `44×44 px` y WCAG 2.1 AA (`FR-014`); atomicidad integral (`FR-011`) y concurrencia por última escritura atómica serializada (`FR-017`); 0 migraciones destructivas y 0 relajación de restricciones PostgreSQL  
**Scale/Scope**: Acotado al flujo de edición administrativa de datos generales de piezas (`detail.astro`, `product-detail/*`, `api.ts`, `demo-storage.ts`) y servicio/esquemas de productos en backend (`catalog_service.py`, `schemas_admin.py`, `errors.py`), cubriendo simétricamente creación inicial y consumidores duales en servidor; excluye cambios o validaciones de renderizado en el storefront público

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Evaluación Pre-Design y Post-Design

| Principio / Compuerta | Estado Pre-Design | Estado Post-Design | Evidencia de Cumplimiento |
|---|---|---|---|
| **I. Integridad y Autoridad DB e Inmutabilidad** | PASS | PASS | Se preservan intactas todas las FK (`fk_products_fit_type_id`, `fk_products_print_technique_id`), restricciones `CHECK` (`ck_products_status_valid`, `ck_products_published_requires_datasheet`), `v_admin_product_readiness` y triggers de `audit.change_log`. Se añade `SELECT ... FOR UPDATE` dentro de `async with db.admin(actor.audit_name)` para serialización atómica sin estados parciales. |
| **II. TDD y Verificación Empírica** | PASS | PASS | Ciclo Red-Green-Refactor obligatorio sobre pruebas unitarias (`pytest` + `vitest`), integración PostgreSQL real, contrato OpenAPI y suites adversariales (`Hypothesis` + `fast-check`) con compuerta de 3 corridas consecutivas limpias (QG-7). |
| **III. Simplicidad, Mantenibilidad y Clean Code** | PASS | PASS | Helper único cohesivo `_resolve_ref_field` sin duplicación ni código muerto; Pydantic `In(BaseModel)` con `extra="forbid"`; funciones puras en `product-detail/state.ts`; mensajes en español profesional; cero duplicación CSS (uso de tokens y `--min-touch-target`). |
| **IV. Seguridad, Privacidad y Sesiones** | PASS | PASS | Autenticación administrativa (`require_admin`) intacta; manejo explícito de `401`/`403` sin filtrar detalles internos ni trazas SQL; sanitización HTML (`escapeHtml`) preservada en renderizado de feedback y auditoría. |
| **V. Estándares PostgreSQL y Conectividad** | PASS | PASS | Consultas parametrizadas exclusivamente con `%s` mediante `app.db.Database` / `sqlutil`; transacciones de escritura gestionadas con `async with db.admin(...)` (nunca `yield`); cero migraciones destructivas. |
| **QG-1..QG-7 (Quality Gates)** | PASS | PASS | Plan contempla verificación empírica de `pytest`, `vitest`, `pyright`, `astro check`, `npm run build --prefix frontend`, sincronización de `openapi.json` (QG-6) y 3 corridas consecutivas adversariales (QG-7). |

## Project Structure

### Documentation (this feature)

```text
specs/038-fix-fit-print-persistence/
├── plan.md                                     # Este plan de implementación
├── research.md                                 # Decisiones técnicas y diagnóstico verificado (Phase 0)
├── data-model.md                               # Entidades, matriz de precedencia y estado UI (Phase 1)
├── quickstart.md                               # Guía ejecutable de validación y QGs (Phase 1)
├── contracts/
│   └── admin-product-fit-print-api.md          # Contrato API y UI/DemoStorage (Phase 1)
├── checklists/
│   ├── requirements.md                         # Checklist interno de calidad de spec (16/16)
│   └── release-gate.md                         # Puerta formal de calidad de requisitos (35/35)
└── tasks.md                                    # Pendiente: generado por /speckit-tasks
```

### Source Code (repository root)

```text
backend/
└── api/
    ├── app/
    │   ├── schemas_admin.py                    # Validación estricta de fit_type_* y print_technique_*
    │   ├── errors.py                           # Traducción objetiva en español (validación + published)
    │   ├── services/
    │   │   └── catalog_service.py              # _resolve_ref_field, _resolve_product_refs, patch_product (FOR UPDATE)
    │   └── routers/
    │       └── admin/
    │           └── catalog.py                  # Contrato PATCH/POST /admin/v1/products (verificación/openapi)
    └── tests/
        ├── admin/
        │   └── test_catalog_service.py         # Pruebas unitarias e integración de precedencia/vigencia/published
        └── test_admin_catalogs.py              # Pruebas HTTP/contrato de edición y creación de productos

tests/
└── adversarial/
    └── catalog_write/
        └── test_fit_print_dual_refs.py         # Pruebas adversariales Hypothesis sobre escritura dual de catálogo

frontend/
└── src/
    ├── pages/
    │   └── admin/
    │       └── products/
    │           └── detail.astro                # #product-readiness-summary, #form-datos-alert, aria-describedby, 44px
    ├── lib/
    │   ├── api.ts                              # Timeout 10s (AbortController) y diferenciación 401/403/timeout
    │   └── demo-storage.ts                     # Paridad de precedencia, vigencia, published y readiness en Modo Demo
    ├── scripts/
    │   ├── product-detail.test.ts              # Integración DOM de forms/render/auditoría/sesión/timeout
    │   └── product-detail/
    │       ├── state.ts                        # Tracking CatalogLoadState + buildProductPatchPayload limpio
    │       ├── state.test.ts                   # Pruebas unitarias de payload limpio, omisión y limpieza explícita
    │       ├── catalogs.ts                     # renderCatalogStatus (disabled en empty/error/loading + ARIA)
    │       ├── catalogs.test.ts                # Pruebas unitarias de estados de catálogo y [Inactivo]
    │       ├── init.ts                         # Registro de CatalogLoadState al cargar catálogos
    │       ├── forms.ts                        # Omisión segura si catálogo no listo, doble clic, foco y preservación
    │       └── render.ts                       # Actualización inmediata de #product-readiness-summary y #btn-publish-flow
    └── tests/
        └── product-fit-print-adversarial.test.ts  # Pruebas adversariales fast-check sobre buildProductPatchPayload y flujo
```

**Structure Decision**: Se mantiene la arquitectura web fullstack existente (`backend/api/` + `frontend/src/`) sin introducir nuevas capas, servicios ni migraciones de base de datos, modificando exclusivamente los módulos directamente implicados en el flujo de edición de datos generales de piezas y sus pruebas asociadas.

## Complexity Tracking

> Sin violaciones constitucionales detectadas; no se requieren justificaciones de complejidad excepcional.
