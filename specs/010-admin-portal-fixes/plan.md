# Implementation Plan: Auditoría Funcional y Mejoras del Sitio Administrador

**Branch**: `010-admin-portal-fixes` | **Date**: 2026-10-29 | **Spec**: [spec.md](./spec.md)

**Input**: Especificación funcional aprobada desde `specs/010-admin-portal-fixes/spec.md`.

## Summary

Subsanar de forma integral las inconsistencias funcionales detectadas en el Sitio Administrador de ZAVEN y desplegar las mejoras de experiencia de usuario requeridas:
1. **Navegación universal a Ficha Técnica**: Implementar la resolución dinámica de fichas técnicas para cualquier código de prenda (incluyendo `DIST` y códigos dinámicos `^[A-Z0-9_-]{3,30}$`) mediante una ruta estática desacoplada de listas cerradas (`/admin/products/detail?code=:code` con soporte retrocompatible y fallback 404).
2. **Registro de Movimiento de Inventario**: Habilitar el despliegue del modal interactivo tanto desde la cabecera general (con selector de variante) como desde cada fila de la tabla, con cálculo reactivo de saldo proyectado, bloqueo de saldos negativos y asentamiento en el libro mayor inmutable.
3. **Inspección de Diferencias (Diff) en Auditoría**: Proveer el endpoint administrativo `GET /admin/v1/audit/events` que retorne los eventos individuales con `old_values` y `new_values`, conectándolo con el botón "Ver Diff" y el modal comparativo con enmascaramiento de datos personales.
4. **Carga y Gestión Integral de Imágenes**: Añadir controles de selección y carga directa (con límite de 10 MB y formatos MIME válidos), texto alternativo descriptivo o marca decorativa, previsualización en miniatura en la tabla de piezas y soporte de subida por lotes con alerta ante fallos parciales.
5. **Paginación, Scroll, Filtros y Ordenamiento Multicolumna**: Incorporar en todas las tablas paginación configurable (10, 25, 50 con default 10), scroll horizontal responsivo, encabezados fijos (`sticky`), ordenamiento interactivo con `aria-sort`, persistencia de filtros en `URLSearchParams` y los 4 estados de tabla (carga, éxito, vacío y error).
6. **Tooltips y Badges Semánticos**: Implementar tooltips accesibles anti-desbordamiento y una paleta semántica estandarizada con contraste WCAG 2.1 AA (≥4.5:1) para estados y operaciones (`INSERT`, `UPDATE`, `DELETE`).

## Technical Context

**Language/Version**:
- Frontend: TypeScript 5.6.3 + Astro 5.0.0
- Backend: Python 3.12 + FastAPI

**Primary Dependencies**:
- Frontend: Astro 5, Vitest 2.1.3 (pruebas unitarias), CSS modular por capas (`@layer`)
- Backend: FastAPI, Pydantic v2, psycopg 3 (asíncrono con `AsyncConnectionPool`), Cloudinary SDK

**Storage**:
- PostgreSQL 16 (esquemas `zaven` y `audit`), tabla inmutable `audit.change_log`, libro mayor `inventory_movements`, existencias `inventory_levels`, activos `media_assets`
- Cloudinary para almacenamiento de objetos binarios de imágenes (carpeta `zaven/`)

**Testing**:
- Frontend: `npm test --prefix frontend` (Vitest) para scripts y componentes interactivos
- Backend: `pytest backend/` para validación de rutas y esquemas de auditoría e inventario

**Target Platform**:
- Navegadores modernos (Chromium, Firefox, Safari) compatibles con HTML5 `<dialog>`, CSS `@layer`, CSS Grid, Flexbox y `URLSearchParams`
- Contenedores Docker (red interna `db` y API FastAPI)

**Project Type**:
- Web application (Astro backoffice frontend + FastAPI REST backend)

**Performance Goals**:
- Actualización reactiva de filtros y ordenamientos en cliente en menos de 200 ms (`SC-006`)
- Carga de datos de catálogo e inventario sin bloqueos visuales mediante skeleton loaders

**Constraints**:
- Accesibilidad WCAG 2.1 AA: relación de contraste mínima de 4.5:1 en badges y texto (`FR-024`), soporte de teclado y puntero en tooltips (`FR-023`)
- Prohibido almacenar binarios en base de datos; solo metadatos y deduplicación por SHA-256
- Inventario append-only estricto (prohibido `UPDATE` directo sobre existencias)
- Minimización de datos sensibles y cumplimiento Habeas Data (Ley 1581) en la bitácora de auditoría

**Scale/Scope**:
- 5 pantallas administrativas principales: Colecciones, Piezas (Catálogo y Ficha Técnica), Inventario (Existencias y Libro Mayor), Interesados y Bitácora de Auditoría

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación / Alineación Técnica |
|---|:---:|---|
| **I. Integridad en Base de Datos** | **PASS** | El registro de inventario utiliza inserción en `inventory_movements` con cálculo y validación de saldo no negativo en motor. Auditoría protegida con disparadores de inmutabilidad. |
| **II. Test-First & Evidence** | **PASS** | Toda corrección y componente se valida con pruebas unitarias (`vitest` en frontend y `pytest` en backend). Cero aserciones sin ejecución empírica. |
| **III. Clean Code & CSS Modular** | **PASS** | Tooltips, badges y tablas utilizan variables semánticas de `tokens/_primitives.css` y capas `@layer` sin colisiones de especificidad ni selectores huérfanos. |
| **IV. Seguridad & Habeas Data** | **PASS** | El modal de diff y el endpoint de eventos aplican enmascaramiento estricto sobre datos de contacto (`[redacted]` y correos ofuscados). |
| **V. Conexiones PostgreSQL & API** | **PASS** | Consultas SQL de auditoría centralizadas mediante `app.db.Database` con parámetros `%s` y sin sentencias directas desacopladas. |
| **Gestión Multimedia en Nube** | **PASS** | Carga de imágenes hacia Cloudinary con límite de 10 MB (10,485,760 bytes), tipos MIME permitidos y `alt_text` obligatorio. |

## Project Structure

### Documentation (this feature)

```text
specs/010-admin-portal-fixes/
├── spec.md              # Especificación funcional aprobada
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Decisiones arquitectónicas y patrones
├── data-model.md        # Fase 1: Entidades, esquemas y estados
├── quickstart.md        # Fase 1: Guía de validación y pruebas end-to-end
├── contracts/           # Fase 1: Contratos de API y componentes UI
│   ├── audit-api.json   # Contrato OpenAPI para eventos detallados de auditoría
│   └── ui-contracts.md  # Contrato de interfaces para tablas, tooltips y modales
└── checklists/
    ├── requirements.md  # Lista de calidad de especificación (16/16)
    └── qa.md            # Lista de verificación QA & Testing (26/26)
```

### Source Code (repository root)

```text
backend/
├── api/app/
│   ├── schemas_admin.py               # Esquema ChangeLogEntryOut para eventos de auditoría
│   └── routers/admin/
│       └── ops.py                     # Endpoint GET /audit/events con soporte de paginación y diffs
└── db/queries/
    └── audit.sql                      # Consulta Q35_audit_events_paged con old_data y new_data

frontend/
├── src/
│   ├── components/
│   │   ├── admin/
│   │   │   ├── AdminTable.astro       # Tabla con soporte de scroll horizontal y encabezados fijos
│   │   │   ├── AdminPagination.astro  # Componente reusable de paginación accesible (10, 25, 50)
│   │   │   ├── AdminTooltip.astro     # Utilidad/estilo accesible de tooltip con detección de bordes
│   │   │   └── AdminBadge.astro       # Badges de colores semánticos normalizados (WCAG 4.5:1)
│   │   ├── ModalDialog.astro          # Diálogo nativo accesible HTML5
│   │   └── Toast.astro                # Notificaciones asertivas
│   ├── layouts/
│   │   └── AdminLayout.astro          # Contenedor global de layout administrativo
│   ├── lib/
│   │   ├── api.ts                     # Métodos getAuditEvents(), getProducts(), etc.
│   │   ├── demo-storage.ts            # Almacenamiento en sessionStorage para eventos simulados
│   │   ├── table-controller.ts        # Controlador agnóstico de paginación, scroll, ordenamiento y URL
│   │   └── tooltip.ts                 # Controlador accesible de posicionamiento de tooltips
│   ├── pages/
│   │   ├── 404.astro                  # Interceptor de rutas dinámicas /admin/products/:code -> detail
│   │   └── admin/
│   │       ├── products/
│   │       │   ├── index.astro        # Tabla con miniatura, modal con upload y enlaces a detail
│   │       │   ├── detail.astro       # Ficha técnica dinámica universal (desacoplada de getStaticPaths)
│   │       │   └── [code].astro       # Ruta estática con redirección transparente a detail
│   │       ├── inventory.astro        # Cabecera con botón + Movimiento y tabla con badges
│   │       ├── audit.astro            # Tabla con eventos detallados y modal con diff funcional
│   │       └── collections/
│   │           └── index.astro        # Paginación, ordenamiento y badges
│   └── scripts/
│       ├── products.ts                # Filtros, ordenamiento, carga de miniatura y paginación
│       ├── product-detail.ts          # Carga reactiva por código, galería multimedia y tabs
│       ├── inventory.ts               # Botón general y por fila, proyección de saldo y libro mayor
│       └── audit.ts                   # Carga de eventos con id, cálculo de diff visual y modal
```

**Structure Decision**: Arquitectura web desacoplada existente (`backend/` + `frontend/`). El frontend implementa controladores de interfaz reutilizables (`table-controller.ts`, `tooltip.ts`) integrados con componentes Astro, mientras que el backend expone la consulta de eventos individuales requerida para el visor de diferencias de auditoría.

## Complexity Tracking

> **Sin violaciones constitucionales.** Todas las decisiones se apegan a los principios de KISS, YAGNI, inmutabilidad transaccional y separación de capas de ZAVEN.
