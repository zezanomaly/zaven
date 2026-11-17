# Implementation Plan: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas

**Branch**: `011-fix-ficha-tecnica-auditoria` | **Date**: 2026-10-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-fix-ficha-tecnica-auditoria/spec.md`

## Summary

Resolver la causa raíz técnica del falso estado 404 ("Prenda no encontrada") tras la creación de nuevas prendas y el fallo de consulta en la Auditoría de Publicación. La solución implementa el endpoint faltante `GET /admin/v1/size-charts` en FastAPI, desacopla la carga concurrente de datos en el cliente mediante resiliencia granular frente a servicios auxiliares, diferencia los estados de error HTTP 404 (recurso no hallado) vs 405/5xx (error de servicio), erradica el uso de diálogos nativos `window.alert()` y asegura el enlace dinámico del parámetro de código entre la Ficha Técnica y la Auditoría.

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 & Node 20 (Frontend Backoffice)

**Primary Dependencies**:
- Backend: FastAPI 0.115, Pydantic v2, Psycopg 3 (`psycopg_pool`)
- Frontend: Astro 5 (`output: 'static'`), Vitest 2.1

**Storage**: PostgreSQL 16 (contenedor `zaven-db-1`), esquemas `zaven` y `audit`. `sessionStorage` aislado para modo demo.

**Testing**:
- Backend: `pytest backend/api/` (unitarias, integración PostgreSQL y contrato OpenAPI)
- Frontend: `vitest` / `npm test --prefix frontend` (unitarias, mocks de API y controladores de tabla). *Nota de estructura*: Se adopta una convención híbrida intencional en frontend donde conviven tests colocalizados (`src/scripts/*.test.ts`) y tests en carpeta raíz (`tests/*.test.ts`); Vitest los descubre y ejecuta en ambas ubicaciones sin necesidad de reorganizarlos.

**Target Platform**: Servidor Docker / Navegadores web modernos (WCAG 2.1 AA)

**Project Type**: Aplicación web desacoplada (FastAPI backend + Astro 5 backoffice administrativo)

**Performance Goals**:
- Carga completa de la Ficha Técnica y Auditoría en < 2.0 segundos en condiciones normales de red.
- Cero cuadros de diálogo modales bloqueantes (`window.alert()`).

**Constraints**:
- Cumplimiento estricto de la Constitución de ZAVEN (inmutabilidad, pools centralizados, cero secretos).
- Arquitectura CSS modular por capas (`@layer`), cero colores arbitrarios hardcodeados fuera de tokens.
- No relajar restricciones de integridad de la base de datos para facilitar pruebas.

**Scale/Scope**:
- Módulos administrativos: Catálogo (`/admin/products`), Ficha Técnica (`/admin/products/detail?code=...`) y Auditoría (`/admin/products/publish?code=...`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación / Evidencia |
|---|---|---|
| **I. Integridad y Autoridad de BD** | **PASSED** | La persistencia de prendas en `zaven.products` y las reglas de publicación en `zaven.product_publication_issues` residen en PostgreSQL. El nuevo endpoint `GET /admin/v1/size-charts` consulta `zaven.size_charts` y `zaven.size_chart_measurements` respetando claves foráneas y ordenamiento estricto. |
| **II. Test-First y Evidencia Empírica** | **PASSED** | Se definen pruebas unitarias previas en `catalog.test.py` (`test_list_size_charts`) y en frontend (`product-detail.test.ts`, `publish.test.ts`). Se exige evidencia de ejecución con comando y salida literal clasificada. |
| **III. Clean Code y SOLID** | **PASSED** | Esquema tipado con Pydantic (`AdminSizeChartOut`). Mapeo explícito de excepciones. Eliminación de alertas nativas intrusivas `alert()`. Mensajes en español neutro. |
| **IV. Seguridad y Privacidad** | **PASSED** | Rutas administrativas protegidas mediante dependencia `require_admin`. Los identificadores numéricos internos de producto no se exponen al cliente; se emplea el código unívoco `code`. |
| **V. PostgreSQL y Conectividad** | **PASSED** | Conexiones centralizadas mediante `db.admin(actor.audit_name)`. Parámetros posicionales `%s` en consultas SQL. Sincronización del contrato OpenAPI con `scripts/export_openapi.py`. |

## Project Structure

### Documentation (this feature)

```text
specs/011-fix-ficha-tecnica-auditoria/
├── spec.md              # Especificación funcional de requerimientos
├── checklists/
│   ├── requirements.md  # Checklist de calidad de especificación
│   ├── integration.md   # Checklist integral de requisitos (Unit tests for English - 30/30)
│   └── qa-testing.md    # Checklist de aseguramiento QA & Testing (15/15)
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Hallazgos de ingeniería inversa y decisiones
├── data-model.md        # Fase 1: Modelos de datos y máquinas de estados UI
├── quickstart.md        # Fase 1: Guía de validación y escenarios de prueba
├── contracts/           # Fase 1: Contratos de API OpenAPI y cliente frontend
│   ├── admin-size-charts.contract.json
│   └── frontend-api-client.contract.ts
└── tasks.md             # Fase 2: Tareas de ejecución (/speckit-tasks)
```

### Source Code Impacted

```text
backend/api/
├── app/
│   ├── routers/
│   │   └── admin/
│   │       ├── catalog.py          # Agregar endpoint GET /admin/v1/size-charts
│   │       └── catalog.test.py     # Test para GET /admin/v1/size-charts
│   └── schemas_admin.py            # AdminSizeChartOut y MeasurementOut ya disponibles
├── openapi.json                    # Exportación sincronizada de OpenAPI
└── scripts/
    └── export_openapi.py           # Generador de esquema de contrato

frontend/src/
├── lib/
│   └── api.ts                      # getSizeCharts() y alineación de variantes/media con code
├── pages/admin/products/
│   ├── detail.astro                # Enlace dinámico temprano para Auditar Publicación
│   └── publish.astro               # Eliminación de alertas nativas y estado controlado
└── scripts/
    ├── product-detail.ts           # Resiliencia granular en Promise.all y distinción 404 vs 5xx
    ├── product-detail.test.ts      # Tests unitarios para discriminación de estados de error
    ├── publish.ts                  # Reemplazo de window.alert por tarjeta informativa
    └── publish.test.ts             # Tests para carga sin parámetros y manejo de errores
```

## Complexity Tracking

*No se detectan violaciones a las compuertas de la Constitución.*

---

## Plan Phases

### Phase 0: Outline & Research *(Completed)*
- Extracción de causas raíz a partir de logs reales de Docker (`zaven-api-1`) y evidencias de pantalla.
- Análisis de la cascada de error originada por el HTTP 405 en `GET /admin/v1/size-charts`.
- Registro formal de decisiones arquitectónicas en [`research.md`](./research.md).

### Phase 1: Design & Contracts *(Completed)*
- Formalización del modelo de datos de guías de tallas y máquinas de estado de UI en [`data-model.md`](./data-model.md).
- Especificación del contrato OpenAPI para guías de tallas en [`contracts/admin-size-charts.contract.json`](./contracts/admin-size-charts.contract.json).
- Definición de interfaces cliente frontend en [`contracts/frontend-api-client.contract.ts`](./contracts/frontend-api-client.contract.ts).
- Elaboración de la guía de verificación end-to-end y pruebas en [`quickstart.md`](./quickstart.md).
- Re-evaluación exitosa de las compuertas de la Constitución de ZAVEN.
