# Implementation Plan: Corrección y Gestión Dinámica de Ficha Técnica

**Branch**: `023-fix-ficha-tecnica-data` | **Date**: 2026-11-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/023-fix-ficha-tecnica-data/spec.md`

---

## Summary

Este plan establece la arquitectura, modelo relacional e ingeniería de software para resolver cuatro problemas críticos en la Ficha Técnica del sitio administrador de ZAVEN:
1. **Colección de Pertenencia**: Asegurar la persistencia íntegra de la colección mediante payload explícito `collection_id: integer` en `PATCH /admin/v1/products/{code}`, lectura en `PRODUCT_SELECT` y sincronización con el selector de backoffice.
2. **Catálogos Dinámicos de Atributos**: Crear tablas dedicadas para Categorías (`zaven.categories`) y Composiciones Textiles (`zaven.fabric_compositions`), habilitar bajas lógicas (`is_active = false`) en Cortes (`zaven.fit_types`) y Técnicas (`zaven.print_techniques`), sembrar datos base y ejecutar backfill histórico con 0 nulos; exponer endpoints REST unificados `/admin/v1/reference/{catalog}`.
3. **Instrucciones de Lavado y Cuidado**: Proveer una plantilla editorial asistida de 5 viñetas estándar inyectada condicionalmente cuando el campo no contenga datos previos, respetando con fidelidad absoluta los textos personalizados.
4. **Auditoría de Publicación (Criterio 8)**: Corregir `set_cover_product_media` en backend para persistir atómicamente `color_id`, reparar la resolución de identificadores en `DemoStorage`, actualizar las semillas de prueba en `dev_sample_data.sql` y armonizar la función `zaven.product_publication_issues` en PostgreSQL con restricción diferida al `COMMIT`.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend), TypeScript 5.4+ / Node.js 20+ (Frontend), SQL (PostgreSQL 16)  
**Primary Dependencies**: FastAPI, Pydantic v2, psycopg 3 (asíncrono con pool dual resiliente), Astro 5  
**Storage**: PostgreSQL 16 (esquemas relacionales `zaven` y `audit`), Cloudinary (almacenamiento de activos de medios desacoplado)  
**Testing**: `pytest` (backend unit/integration/contract), `vitest` (frontend unit/DOM), `scripts/check_drift.sh` (integridad de esquemas SQL)  
**Target Platform**: Linux Server / Docker Compose, Navegadores modernos (Desktop/Tablet, WCAG 2.1 AA)  
**Project Type**: Web Application & RESTful Service (FastAPI + Astro 5)  
**Performance Goals**: Latencia inferior a 250 ms en consultas de catálogo y auditoría (SC-006)  
**Constraints**:
- Atomicidad estricta y validación diferida al `COMMIT` (`DEFERRABLE INITIALLY DEFERRED`).
- Inmutabilidad de Value Objects con Pydantic `frozen=True` y `extra="forbid"`.
- Prohibición estricta de binarios en PostgreSQL (solo metadatos y referencias Cloudinary).
- Cero eliminación física destructiva (`DELETE`) de opciones de catálogo en uso; únicamente bajas lógicas (`is_active = false`).
- Parámetros de consulta SQL utilizando `%s` (o `%(param)s`), cláusulas `RETURNING id`, centralización en `app.db.Database` / `database_config.py`.  
**Scale/Scope**: Módulos de ficha técnica (`/admin/products/detail`) y auditoría (`/admin/products/publish`), afectando 4 problemas delimitados, 2 tablas nuevas, 3 tablas alteradas, 2 routers FastAPI y 4 scripts frontend.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación y Evidencia en Diseño |
|---|---|---|
| **I. Integridad en Base de Datos & Inmutabilidad** | **PASS** | Las reglas de portada por color y campos de ficha técnica son validadas por PostgreSQL al `COMMIT` en `zaven.product_publication_issues`. Códigos de catálogos inmutables vía disparador `tg_immutable_columns('code')`. Modelos Pydantic v2 congelados (`frozen=True`). |
| **II. TDD & Verificación Empírica** | **PASS** | El flujo exige pruebas automatizadas unitarias e integrales en `pytest` y `vitest` previas a la implementación, con verificación empírica de resultados literales. |
| **III. Clean Code & SOLID** | **PASS** | Capas delgadas en FastAPI (`routers/admin/catalog.py`), lógica de acceso en `catalog_service.py`, validación estricta con esquemas Pydantic `In(BaseModel)`. Cero duplicación de componentes en Astro. |
| **IV. Seguridad & Privacidad** | **PASS** | Endpoints administrativos protegidos por `require_admin` (Google OAuth 2.0 PKCE + cookies `HttpOnly; Secure; SameSite=Lax`). Identificadores internos aislados. |
| **V. Estándares PostgreSQL & Migraciones** | **PASS** | Migración versionada de 4 dígitos `0011_reference_catalogs.up.sql` y `0011_reference_catalogs.down.sql`. Conexiones centralizadas en `Database`. Sentencias con placeholders `%s` y `RETURNING id`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/023-fix-ficha-tecnica-data/
├── spec.md              # Especificación funcional auditada y aprobada
├── plan.md              # Este plan de implementación arquitectónica
├── research.md          # Investigación técnica y decisiones de diseño (Fase 0)
├── data-model.md        # Modelado relacional, entidades y restricciones DDL (Fase 1)
├── quickstart.md        # Guía de verificación ejecutable y escenarios de prueba (Fase 1)
├── contracts/           # Contratos OpenAPI de interfaces de servicios (Fase 1)
│   ├── reference-catalogs.yaml
│   ├── products-patch.yaml
│   └── product-media-cover.yaml
├── checklists/
│   ├── requirements.md  # Checklist de calidad de requisitos
│   └── ficha-tecnica.md # Checklist de auditoría exhaustiva (42/42 aprobados)
└── tasks.md             # Tareas de desglose de ejecución (Fase 2 - speckit-tasks)
```

### Source Code (repository root)

```text
backend/
├── db/
│   ├── migrations/
│   │   ├── 0011_reference_catalogs.up.sql    # DDL: categories, fabric_compositions, is_active, FKs, issues
│   │   └── 0011_reference_catalogs.down.sql  # Reversión limpia de la migración
│   └── seeds/
│       └── dev_sample_data.sql               # Asignación de color_id en portadas de muestra
├── api/app/
│   ├── schemas_admin.py                      # Modelos ReferenceItem*, ProductPatch (collection_id), ProductOut
│   ├── services/
│   │   └── catalog_service.py                # CRUD catálogos dinámicos, set_cover_product_media con color_id
│   └── routers/admin/
│       └── catalog.py                        # Rutas /reference/{catalog}, actualización de /products/{code}
└── tests/                                    # Pruebas automatizadas de catálogos, productos y multimedia

frontend/
├── src/
│   ├── types/
│   │   └── catalog.ts                        # Interfaces TypeScript actualizadas con ReferenceItem y collection_id
│   ├── lib/
│   │   ├── api.ts                            # Endpoints de catálogos dinámicos y fix de DemoStorage.getProductMedia
│   │   └── demo-storage.ts                   # Resolución por código/ID en almacenamiento demo
│   ├── pages/admin/products/
│   │   └── detail.astro                      # Eliminación de options hardcodeados, selectores dinámicos
│   └── scripts/
│       ├── product-detail/
│       │   ├── state.ts                      # buildProductPatchPayload con collection_id explícito
│       │   ├── forms.ts                      # Validación de formularios y envío de payloads
│       │   ├── render.ts                     # Inyección de plantilla de cuidado asistida y estados dinámicos
│       │   └── init.ts                       # Carga concurrente y render de 4 estados ZAVEN
│       └── publish/
│           └── init.ts                       # Evaluación armonizada de Criterio 8 de auditoría
└── tests/                                    # Pruebas Vitest de ficha técnica y publicación
```

**Structure Decision**: Aplicación desacoplada existente: backend en FastAPI (`backend/api/app/`) con base de datos en PostgreSQL 16 (`backend/db/`), y frontend administrativo en Astro 5 (`frontend/`). No se introducen nuevas carpetas de alto nivel ni abstracciones especulativas.

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*Cero violaciones constitucionales identificadas. Todas las decisiones arquitectónicas respetan rigurosamente KISS, integridad en motor de base de datos y tipado estricto.*

---

## Phase 0 & Phase 1 Artifacts Summary

1. **Phase 0 Research**: Generado en [research.md](./research.md).
2. **Phase 1 Data Model**: Modelado en [data-model.md](./data-model.md).
3. **Phase 1 Contracts**:
   - [contracts/reference-catalogs.yaml](./contracts/reference-catalogs.yaml)
   - [contracts/products-patch.yaml](./contracts/products-patch.yaml)
   - [contracts/product-media-cover.yaml](./contracts/product-media-cover.yaml)
4. **Phase 1 Quickstart**: Especificado en [quickstart.md](./quickstart.md).