# Implementation Plan: Corrección Integral del Proceso de Auditoría y Ficha Técnica de Piezas

**Branch**: `022-piece-audit-remediation` | **Date**: 2026-11-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/022-piece-audit-remediation/spec.md`

## Summary

Corregir integralmente las causas raíz que provocan inconsistencias y falsos rechazos en la opción "Auditar una pieza" del sitio administrador de ZAVEN. La solución aborda dos frentes complementarios:

1. **Ficha Técnica (Datos Generales)**: Incorpora en la interfaz ([`detail.astro`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/pages/admin/products/detail.astro)) los cinco campos faltantes (Corte/Fit, Técnica de Impresión Gráfica, Composición Textil, Gramaje e Instrucciones de Cuidado) junto con el mecanismo de certificación de Verificación Técnica Humana, consumiendo el catálogo oficial de referencias (`GET /admin/v1/reference`) mediante [`api.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/lib/api.ts), persistiendo a través de [`forms.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail/forms.ts) / [`state.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail/state.ts) y rehidratando fielmente en [`render.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/product-detail/render.ts).
2. **Auditoría de Publicación**: Corrige la orquestación de consultas asíncronas concurrentes en [`publish/init.ts`](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/scripts/publish/init.ts) (`loadData`), trayendo en paralelo la ficha de la prenda, variantes activas (`api.getVariants`), multimedia (`api.getProductMedia`) y guías de tallas con medidas (`api.getSizeCharts`). Asimismo, refactoriza la función de evaluación pura `evaluateRequirements()` para aplicar las 9 reglas de auditoría definitivas (validando variantes con SKU canónico, cobertura de portada por cada color activo y medidas completas por talla activa).

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 & Node 20 (Frontend Backoffice)

**Primary Dependencies**:
- Backend: FastAPI 0.115, Pydantic v2 (modelos inmutables `frozen=True` y `extra="forbid"`), Psycopg 3 (`psycopg_pool`)
- Frontend: Astro 5 (`output: 'static'`), TypeScript 5.6, Vitest 2.1

**Storage**: PostgreSQL 16 (contenedor `zaven-db-1`), esquemas `zaven` y `audit`. Tablas principales: `products`, `fit_types`, `print_techniques`, `product_variants`, `product_media`, `size_charts`, `size_chart_measurements` y vista `v_admin_product_readiness`. `sessionStorage` para modo demo aislado.

**Testing**:
- Backend: `pytest backend/api/` (pruebas unitarias, integración PostgreSQL y contratos OpenAPI).
- Frontend: `vitest` / `npm test --prefix frontend` (pruebas colocalizadas en `src/scripts/*.test.ts`).

**Target Platform**: Servidor Linux / Docker Compose, navegadores modernos de escritorio (WCAG 2.1 AA).

**Project Type**: Aplicación web desacoplada (FastAPI backend + Astro 5 backoffice administrativo).

**Performance Goals**:
- Carga y evaluación completa de la auditoría en < 1.0 segundo tras recibir los datos (§SC-006).
- Despacho 100% asíncrono y no bloqueante sobre el pool de conexiones `psycopg 3`.

**Constraints**:
- Adherencia estricta a la Constitución de ZAVEN: inmutabilidad de SKUs, segregación de roles de BD (`zaven_admin`), cero secretos, parámetros posicionales `%s` en consultas SQL.
- Política de cero duplicación de endpoints: reutilización obligatoria de `GET /admin/v1/reference`.
- Las columnas en PostgreSQL ya existen; cero migraciones destructivas ni modificaciones de esquema innecesarias.

**Scale/Scope**:
- Módulos administrativos impactados: Ficha Técnica (`/admin/products/detail?code=...`), Auditoría de Publicación (`/admin/products/publish?code=...`) y Catálogo (`/admin/products`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación / Evidencia |
|---|---|---|
| **I. Integridad y Autoridad de BD** | **PASSED** | Las reglas de negocio, integridad de publicación diferida (`ctg_products_published_integrity`) y estados de prendas residen en PostgreSQL. El backend ejecuta rollback atómico y mapea excepciones al `COMMIT` a HTTP `422 Unprocessable Entity` sin estados parciales. |
| **II. Test-First y Evidencia Empírica** | **PASSED** | Se proyecta la creación previa de pruebas unitarias (`publish.test.ts`, extensión de `product-detail.test.ts` y `catalog.test.py`). Se exige evidencia empírica verificable de ejecución de pruebas antes de aprobar la entrega. |
| **III. Clean Code y SOLID** | **PASSED** | Separación estricta entre presentación Astro, controladores modulares en TypeScript y esquemas Pydantic v2 congelados (`extra="forbid"`, `str_strip_whitespace=True`). Cero duplicación de código ni mutaciones *in-place*. |
| **IV. Seguridad y Privacidad** | **PASSED** | Rutas administrativas protegidas mediante dependencia `require_admin`. Aislamiento total de identificadores numéricos internos (`id`, `product_id`, `variant_id`), exponiendo exclusivamente códigos alfanuméricos públicos (`code`, `slug`, `sku`). |
| **V. PostgreSQL y Conectividad** | **PASSED** | Conexiones centralizadas mediante `app.db.Database`. Sentencias con parámetros `%s`. Cero derivas en el snapshot de base de datos (`check_drift.sh`). |

## Project Structure

### Documentation (this feature)

```text
specs/022-piece-audit-remediation/
├── spec.md              # Especificación formal de requisitos aprobada
├── checklists/
│   ├── requirements.md  # Checklist de calidad de especificación (completado)
│   ├── audit.md         # Checklist de auditoría y reglas de publicación (26/26 - 100%)
│   └── contracts.md     # Checklist de contratos e integridad de datos (25/25 - 100%)
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Decisiones de ingeniería inversa y justificación técnica
├── data-model.md        # Fase 1: Entidades, atributos, validaciones y máquinas de estado
├── quickstart.md        # Fase 1: Guía paso a paso de verificación y casos de prueba
└── contracts/           # Fase 1: Contratos OpenAPI y tipado TypeScript
    ├── admin-catalog-references.contract.json
    └── frontend-audit.contract.ts
```

### Source Code Impacted

```text
backend/api/
├── app/
│   ├── routers/admin/
│   │   ├── catalog.py                  # Endpoint GET /admin/v1/reference ya operativo; verificación de ProductPatch
│   │   └── catalog.test.py             # Pruebas de contrato para PATCH /products/{code} con especificaciones completas
│   ├── schemas_admin.py                # Verificación de ProductFields, ProductPatch y ProductOut
│   └── services/
│       └── catalog_service.py          # Verificación de resolución de referencias y bandera specs_verified

frontend/src/
├── lib/
│   └── api.ts                          # Añadir getReference() consumiendo GET /admin/v1/reference; tipado
├── pages/admin/products/
│   ├── detail.astro                    # Inclusión visual de los 5 campos y control de verificación humana
│   └── publish.astro                   # Estado visual de auditoría y enlaces de corrección directa con anclas
├── scripts/
│   ├── product-detail/
│   │   ├── forms.ts                    # Captura de campos técnicos y specs_verified en submit
│   │   ├── state.ts                    # buildProductPatchPayload con validación de rangos y gramaje
│   │   ├── render.ts                   # Rehidratación de los 5 campos en inputs al consultar prenda
│   │   └── init.ts                     # Carga de referencias al inicializar la ficha técnica
│   ├── product-detail.test.ts          # Pruebas unitarias de validación y persistencia de especificaciones
│   ├── publish/
│   │   ├── init.ts                     # loadData con Promise.allSettled exhaustivo y evaluateRequirements refactorizado
│   │   ├── render.ts                   # Actualización de tarjetas con checks ✓ y ✗ e iconos
│   │   └── state.ts                    # Estado local de variantes, media y guías en auditoría
│   └── publish.test.ts                 # Nueva suite de pruebas unitarias para los 9 criterios de auditoría
└── types/
    └── catalog.ts                      # Interfaces de ReferenceData, FitType, PrintTechnique y Product ampliado
```

**Structure Decision**: Arquitectura web desacoplada existente en ZAVEN (`backend/` FastAPI + `frontend/` Astro 5). La intervención respeta la modularización de scripts introducida en la arquitectura modular reciente (`src/scripts/product-detail/` y `src/scripts/publish/`).

## Complexity Tracking

> Cero violaciones a los principios constitucionales. No se introducen dependencias externas nuevas, tablas adicionales ni patrones especulativos.
