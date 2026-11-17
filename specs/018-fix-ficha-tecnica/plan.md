# Implementation Plan: Ficha Técnica de Piezas (ZAVEN)

**Branch**: `018-fix-ficha-tecnica` | **Date**: 2026-10-31 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/018-fix-ficha-tecnica/spec.md)

**Input**: Feature specification from `specs/018-fix-ficha-tecnica/spec.md`, checklist formal auditado al 100% en `specs/018-fix-ficha-tecnica/checklists/ficha-tecnica.md`, e investigación técnica en `specs/018-fix-ficha-tecnica/research.md`.

---

## Summary

Resolver y subsanar integralmente los 4 defectos funcionales identificados en el módulo de Ficha Técnica de Piezas (`/admin/products/[code]` y `/admin/products/detail?code=[code]`) del panel de administración ZAVEN:
1. **Datos Generales**: Corregir el rechazo HTTP 422 / 404 mediante la alineación estricta del payload frontend con el esquema Pydantic `ProductPatch` (`name: title`, resolución de `collection_slug`, omisión de campos no reconocidos) y el uso exclusivo del identificador canónico `code` en la ruta `/admin/v1/products/{code}`.
2. **Gestión de Variantes**: Eliminar la falla silenciosa de envío en el selector de color removiendo la restricción HTML5 inválida en inputs ocultos (`type="hidden"`), implementar validación programática en cliente, y habilitar controles interactivos en la tabla para alternar activación (`is_active`) y umbral de stock bajo mediante `PATCH /admin/v1/variants/{sku}` con refresco reactivo.
3. **Galería y Portadas**: Fortalecer el manejo de excepciones de integración con Cloudinary en backend (mapeo a HTTP 503 si faltan credenciales o HTTP 502 ante fallos de red), presentar banners de alerta no bloqueantes en frontend eliminando llamadas nativas `window.alert()`, y desacoplar la desvinculación de imágenes en la prenda de la destrucción física en la nube.
4. **Guía de Tallas**: Exponer en la interfaz de Astro un modal accesible y botón `+ Nueva Plantilla` para crear tablas de medidas personalizadas vía `POST /admin/v1/size-charts` e integrarlas de inmediato a la pieza mediante `PATCH /admin/v1/products/{code}`.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend API), TypeScript 5.x / Node.js 20+ (Frontend Astro Backoffice).

**Primary Dependencies**: 
- Backend: FastAPI 0.115+, Pydantic v2 (esquemas `In` con `extra="forbid"`, `str_strip_whitespace=True`), psycopg 3 (`psycopg_pool`), Cloudinary SDK v2.
- Frontend: Astro 5.x, TypeScript (modo estricto), componentes vanilla con arquitectura CSS modular en `@layer`.

**Storage**: PostgreSQL 16 (esquemas relacionales `zaven` y `audit`), Cloudinary API (almacenamiento de objetos multimedia en carpeta `zaven/`).

**Testing**: `pytest` con `pytest-asyncio` en backend (`backend/api/tests/test_admin_catalog.py`), `vitest` en frontend (`frontend/src/scripts/product-detail.test.ts`), pruebas de contrato OpenAPI contra `openapi.json`.

**Target Platform**: Contenedores Linux Docker Compose (`api`, `web`, `db`) / Navegadores modernos de escritorio y móviles (ES2022, cumplimiento WCAG 2.1 AA con touch targets $\ge 44$ px).

**Project Type**: Fullstack Web Application (Microservicios desacoplados: FastAPI REST API + Astro 5 Backoffice).

**Performance Goals**: Tiempo de respuesta de endpoints administrativos $< 200$ ms p95; carga de multimedia asíncrona sin congelamiento de UI; cero diálogos modales nativos bloqueantes (`window.alert()`).

**Constraints**:
- Adherencia total a la Constitución ZAVEN v1.2.0.
- Validación Pydantic estricta con `extra="forbid"`.
- Migración SQL con placeholders `%s` y `RETURNING id` centralizada en `app.db.Database` / `database_config.py`.
- Enrutamiento canónico exclusivo por código semántico de producto (`code`) y SKU de variante (`sku`).
- Cero secretos o credenciales expuestos en repositorios, código o trazas de logs.

**Scale/Scope**: Módulo Backoffice de Ficha Técnica de Catálogo ZAVEN (administración de productos, variantes, asignación de multimedia y guías de tallas).

---

## Constitution Check

*GATE: Evaluado previamente en Fase 0 y re-verificado tras el diseño de Fase 1. Todos los criterios en estado PASS.*

| Principio Constitucional | Estado | Justificación y Cumplimiento en el Diseño |
|---|:---:|---|
| **I. Integridad y Autoridad del Motor de BD e Inmutabilidad** | **PASS** | Todas las restricciones de clave foránea, triggers de inmutabilidad (`tg_immutable_columns()`) y esquemas relacionales de `zaven.products`, `zaven.product_variants`, `zaven.media_assets` y `zaven.size_charts` se preservan íntegros. Los modelos de entrada Pydantic heredan de `In` con `extra="forbid"`. Transacciones administradas con `async with db.admin(actor)`. |
| **II. Desarrollo Guiado por Pruebas (TDD) y Evidencia Empírica** | **PASS** | Se diseñaron contratos OpenAPI rigurosos (`contracts/`) y escenarios de prueba unitaria/integración en `quickstart.md`. Las suites de `pytest` y `vitest` cubren casos felices, de borde y de error (422, 404, 502, 503). |
| **III. Simplicidad, Mantenibilidad y Diseño Limpio (Clean Code & SOLID)** | **PASS** | No se introducen capas intermedias innecesarias (KISS/YAGNI). Se erradican por completo las llamadas bloqueantes `window.alert()` reemplazándolas por componentes semánticos y accesibles `Toast` / `AlertBanner`. Estructura CSS modular bajo `@layer`. |
| **IV. Seguridad, Privacidad y Habeas Data Estricto** | **PASS** | Las credenciales de Cloudinary se consumen de forma segura desde variables de entorno oficiales (`CLOUDINARY_*`) gestionadas mediante secretos Docker. Cero exposición de API keys en frontend o logs. |
| **V. Estándares de PostgreSQL, Conectividad y Migraciones** | **PASS** | Todas las consultas SQL mantienen placeholders `%s`, cláusulas `RETURNING id` y se ejecutan exclusivamente a través del singleton `Database` con rol `zaven_admin`. |

### Verificación de Quality Gates

- **QG-1 (Criterios Funcionales)**: PASS — El plan cubre el 100% de los requisitos funcionales FR-001 a FR-029 y criterios de éxito SC-001 a SC-010 de `spec.md`.
- **QG-2 (Pruebas Automatizadas)**: PASS — Cobertura definida con pruebas unitarias y de integración en `pytest` y `vitest`.
- **QG-3 (Análisis Estático y Build)**: PASS — Tipado estricto en TypeScript sin `any` suelto y modelos tipados en Pydantic.
- **QG-4 (Integridad de Esquema)**: PASS — Cero drift de base de datos; la funcionalidad reutiliza el esquema de PostgreSQL existente sin requerir migraciones de base de datos.
- **QG-5 (Seguridad y Privacidad)**: PASS — Cero secretos versionados; enrutamiento administrativo auditado con `actor`.
- **QG-6 (Documentación Sincronizada)**: PASS — Especificación, checklist (100% auditado), research, data-model, quickstart y contratos OpenAPI completamente generados.

---

## Project Structure

### Documentation (this feature)

```text
specs/018-fix-ficha-tecnica/
├── spec.md              # Especificación funcional auditada (FR-001 a FR-029)
├── checklists/
│   ├── ficha-tecnica.md # Checklist de calidad de requisitos (34/34 aprobados, 100%)
│   └── requirements.md  # Checklist de verificación funcional
├── research.md          # Fase 0: Análisis de causa raíz y decisiones técnicas
├── data-model.md        # Fase 1: Entidades, esquemas Pydantic e interfaces TypeScript
├── quickstart.md        # Fase 1: Guía de validación y escenarios de prueba
├── contracts/           # Fase 1: Contratos OpenAPI JSON
│   ├── admin-products-api.contract.json
│   ├── admin-media-api.contract.json
│   └── admin-size-charts-api.contract.json
├── plan.md              # Este plan de implementación
└── tasks.md             # Fase 2: Tareas cronológicas generadas por /speckit-tasks
```

### Source Code (repository root)

```text
backend/api/
├── app/
│   ├── routers/
│   │   └── admin/
│   │       ├── catalog.py              # Endpoint PATCH /products/{code}, variantes, media, size-charts
│   │       └── catalog.test.py         # Pruebas automatizadas de catálogo admin
│   ├── schemas_admin.py                # Modelos Pydantic ProductPatch, VariantCreate, VariantPatch
│   └── services/
│       ├── catalog_service.py          # Lógica de dominio y acceso SQL centralizado
│       └── cloudinary_service.py       # Servicio de integración multimedia resiliente
└── tests/
    └── test_admin_catalog.py           # Suite de integración backend

frontend/
├── src/
│   ├── components/
│   │   └── admin/
│   │       ├── ColorPicker.astro       # Selector de color (corrección de input hidden required)
│   │       └── AdminAlert.astro        # Componente de alertas y banners accesible existente
│   ├── lib/
│   │   └── api.ts                      # Cliente API (enrutamiento por code/sku, patchVariant, sizeCharts)
│   ├── pages/
│   │   └── admin/
│   │       └── products/
│   │           ├── [code].astro        # Vista principal ficha técnica (modal size charts, UI)
│   │           └── detail.astro        # Redirección canónica a [code].astro
│   ├── scripts/
│   │   ├── product-detail.ts           # Controlador del formulario, eventos submit, variantes, Toast
│   │   └── product-detail.test.ts      # Suite Vitest para validaciones y mapeos de UI
│   └── styles/
│       └── tokens/                     # Tokens de diseño y estilos modulares
└── package.json
```

**Structure Decision**: Aplicación web desacoplada existente en el repositorio:
- `backend/api`: Servicio FastAPI que provee la API REST administrativa bajo `/admin/v1/`.
- `frontend`: Aplicación Astro 5 que renderiza el panel de administración bajo `/admin/` consumiendo la API mediante `frontend/src/lib/api.ts` y scripts de cliente hidratados.
- Se mantienen las rutas y convenciones vigentes sin introducir dependencias o frameworks adicionales.

---

## Complexity Tracking

> **Violaciones a la Constitución**: NINGUNA. Todas las modificaciones se ajustan de manera estricta a los patrones y principios de ZAVEN v1.2.0.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| *Ninguna* | N/A | N/A |
