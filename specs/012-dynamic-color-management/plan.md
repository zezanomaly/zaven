# Implementation Plan: Gestión Dinámica de Colores para Variantes de Prendas

**Branch**: `012-dynamic-color-management` | **Date**: 2026-10-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-dynamic-color-management/spec.md`

## Summary

Desterrar los valores cromáticos rígidos (*hardcodeados*) en la Ficha Técnica de prendas del Sitio Administrador e implementar una solución integral de gestión dinámica de colores. La arquitectura abarca: (1) endpoints de servicio completos en FastAPI para el ciclo de vida de colores (`GET /admin/v1/colors`, `POST`, `PATCH`, `DELETE` con control de integridad referencial `ON DELETE RESTRICT` y auditoría en `audit.change_log`); (2) un nuevo módulo administrativo centralizado `/admin/colors` para consultar, crear, editar y desactivar colores; (3) un componente visual interactivo **Color Picker** con swatches accesibles, bordes de contraste y modal de alta rápida in situ; (4) la erradicación total de opciones fijas en los formularios de variantes y galería de `detail.astro` y `[code].astro`; y (5) soporte simétrico en el Modo Demostración (`demo-storage.ts`) para garantizar resiliencia offline.

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 & Node 20 (Frontend Backoffice)

**Primary Dependencies**:
- Backend: FastAPI 0.115, Pydantic v2, Psycopg 3 (`psycopg_pool`)
- Frontend: Astro 5 (`output: 'static'`), Vitest 2.1

**Storage**: PostgreSQL 16 (contenedor `zaven-db-1`), esquemas `zaven` (tabla preexistente `zaven.colors`) y `audit` (`audit.change_log`). `sessionStorage` para Modo Demo.

**Testing**:
- Backend: `pytest backend/api/` (unitarias, integración PostgreSQL y contrato OpenAPI)
- Frontend: `vitest` / `npm test --prefix frontend` (unitarias, mocks de API, Color Picker y controladores de tabla).

**Target Platform**: Servidor Docker / Navegadores web modernos (cumplimiento WCAG 2.1 AA)

**Project Type**: Aplicación web desacoplada (FastAPI backend + Astro 5 backoffice administrativo)

**Performance Goals**:
- Renderizado de swatches y resolución de colores en el Color Picker en < 100ms.
- Flujo completo de creación de color y asignación de nueva variante en < 60 segundos.
- Timeout de resiliencia con degradación elegante ante fallo de servicio a los 5.0 segundos.

**Constraints**:
- Cumplimiento estricto de la Constitución de ZAVEN: inmutabilidad de columna `code`, llaves foráneas `ON DELETE RESTRICT`, pools duales `db.admin(actor.audit_name)`.
- Arquitectura CSS modular por capas (`@layer`), cero valores hexadecimales arbitrarios hardcodeados fuera de base de datos o tokens.
- Accesibilidad visual y táctil: área táctil mínima de 44px (`--min-touch-target`), navegación por teclado (`:focus-visible`), borde perimetral de contraste de 1px (`--color-border-subtle`).
- Conexiones y consultas SQL centralizadas en `Database` con placeholders `%s` y cláusulas `RETURNING`.

**Scale/Scope**:
- Módulos administrativos: Catálogo General de Colores (`/admin/colors`), Ficha Técnica (`/admin/products/detail?code=...` y `/admin/products/[code].astro`, pestañas Variantes y Galería), cliente API (`frontend/src/lib/api.ts`) y emulación Demo (`frontend/src/lib/demo-storage.ts`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación / Evidencia |
|---|---|---|
| **I. Integridad y Autoridad de BD** | **PASSED** | La tabla `zaven.colors` ya cuenta con restricciones de integridad de motor (`ck_colors_code_format`, `ck_colors_hex_code_format`, `uq_colors_code`, `uq_colors_name`) y disparador de inmutabilidad `trg_colors_before_update_immutable_code`. Las tablas dependientes `product_variants` y `product_media` imponen `ON DELETE RESTRICT`. |
| **II. Test-First y Evidencia Empírica** | **PASSED** | Se diseñan suites de pruebas automatizadas previas en backend (`catalog.test.py` para CRUD de colores y captura de 409 Conflict) y en frontend (`color-picker.test.ts`, `colors.test.ts`, `product-detail.test.ts`). Se exige ejecución empírica con salida literal. |
| **III. Clean Code y SOLID** | **PASSED** | Separación estricta entre modelos Pydantic (`ColorCreate`, `ColorPatch`, `AdminColorOut`), rutas REST en `catalog.py`, componente UI desacoplado `ColorPicker` y cliente tipado `api.ts`. Cero uso de `window.alert()`. |
| **IV. Seguridad y Privacidad** | **PASSED** | Todas las operaciones de mutación de colores se encuentran protegidas tras `require_admin`. Toda operación registra automáticamente en `audit.change_log` la identidad del actor (`google:{email}` o `key:{name}`). |
| **V. PostgreSQL y Conectividad** | **PASSED** | Transacciones asíncronas centralizadas mediante `async with db.admin(actor.audit_name) as conn`, consultas parametrizadas exclusivamente con `%s`, manejo tipado de excepciones de motor (`psycopg.errors.ForeignKeyViolation`). |

## Project Structure

### Documentation (this feature)

```text
specs/012-dynamic-color-management/
├── spec.md              # Especificación funcional de requerimientos (100% validada)
├── checklists/
│   ├── requirements.md  # Checklist de calidad de especificación (16/16)
│   └── color-management.md # Checklist de calidad de requisitos (28/28)
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Hallazgos de ingeniería inversa y decisiones de diseño
├── data-model.md        # Fase 1: Modelos de entidades, esquemas y máquinas de estado
├── quickstart.md        # Fase 1: Guía de validación y escenarios de prueba end-to-end
└── contracts/           # Fase 1: Contratos OpenAPI y cliente frontend
    ├── admin-colors.contract.json
    └── frontend-color-picker.contract.ts
```

### Source Code Impacted

```text
backend/api/
├── app/
│   ├── routers/
│   │   └── admin/
│   │       ├── catalog.py          # GET /colors (listado), DELETE /colors/{code} con 409 tipado
│   │       └── catalog.test.py     # Pruebas de contrato y restricciones de borrado
│   └── schemas_admin.py            # Esquemas de color (ColorCreate, ColorPatch, AdminColorOut)
└── openapi.json                    # Sincronización del contrato OpenAPI

frontend/src/
├── components/admin/
│   └── ColorPicker.astro           # Componente visual interactivo con swatches y modal rápido
├── layouts/
│   └── AdminLayout.astro           # Entrada de menú lateral "Colores" en la navegación principal
├── lib/
│   ├── api.ts                      # Métodos getColors(), createColor(), updateColor(), deleteColor()
│   ├── demo-seeds.ts               # Semillas iniciales de colores para modo demostración
│   └── demo-storage.ts             # CRUD de colores en sessionStorage para resiliencia offline
├── pages/admin/
│   ├── colors.astro                # Módulo administrativo centralizado de colores (/admin/colors)
│   └── products/
│       ├── [code].astro            # Reemplazo de selects hardcodeados por ColorPicker
│       └── detail.astro            # Reemplazo de selects hardcodeados por ColorPicker
└── scripts/
    ├── colors.ts                   # Controlador de la tabla y formulario modal de /admin/colors
    ├── colors.test.ts              # Pruebas unitarias del controlador de colores
    ├── product-detail.ts           # Integración del ColorPicker dinámico y modal in situ
    └── product-detail.test.ts      # Pruebas unitarias para selección cromática y SKU reactivo
```

## Complexity Tracking

> No se introducen excepciones ni violaciones a la Constitución de ZAVEN. El diseño reutiliza las tablas, pools y patrones arquitectónicos existentes.
