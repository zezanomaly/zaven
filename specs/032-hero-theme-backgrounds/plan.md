# Implementation Plan: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Branch**: `032-hero-theme-backgrounds` | **Date**: 2026-11-16 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/spec.md)

**Input**: Feature specification from `/specs/032-hero-theme-backgrounds/spec.md`

## Summary

Implementar la gestión administrativa y el renderizado adaptativo en storefront de imágenes de fondo diferenciadas para la sección HERO según el tema visual activo (`light` y `dark`):
1. **Administración Backoffice (`/admin/storefront`)**: Dos campos independientes en la sección HERO para fondos Light y Dark, con soporte de carga local directa y selección desde la biblioteca centralizada de Cloudinary (`zaven.media_assets`).
2. **Validación y Seguridad Multimedia**: Validación estricta de tipos MIME (`webp`, `avif`, `jpeg`, `png`, `svg+xml`), tamaño máximo de 10 MB, límites duros ADR-0007 (máx. 8192×8192 px y 32 MP), desinfección estricta de SVG (stripping de `<script>`, `on*`, `<foreignObject>`) y rechazo atómico de archivos políglotas.
3. **Persistencia y Entrega de API**: Persistencia atómica de referencias en `zaven.storefront_settings` (sección `'hero'`) con control de concurrencia optimista (`revision_id`) y exposición concurrente de ambas URLs en `GET /v1/storefront` bajo rol `zaven_web`, inyectando fallbacks estáticos por defecto del sistema ante valores no configurados.
4. **Renderizado Responsivo y Conmutación en Storefront**: Dos capas de fondo superpuestas en `Hero.astro` gobernadas por `data-theme` con transición suave por fundido cruzado (crossfade de 300 ms), precarga de recursos, conmutación instantánea (0 ms) ante `prefers-reduced-motion: reduce`, capa atenuadora para contraste WCAG AA (>= 4.5:1), estabilidad dimensional estricta (`CLS = 0.00`) y degradación grácil ante fallos de red.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend API FastAPI) / TypeScript 5.6 + Astro 5.0 (Frontend Storefront y Backoffice).

**Primary Dependencies**: 
- Backend: FastAPI 0.115, psycopg 3 (con pools duales asíncronos resilientes), Pydantic v2 (`frozen=True`), Cloudinary SDK, defusedxml.
- Frontend: Astro 5, TypeScript 5.6, Phosphor Icons.

**Storage**: 
- PostgreSQL 16 (esquema `zaven` con tabla `storefront_settings` y vista `v_public_storefront_settings`; trazabilidad en `audit.change_log`).
- Almacenamiento multimedia: Cloudinary (`zaven.media_assets`).

**Testing**: 
- Backend: `pytest` + `pytest-asyncio` con PostgreSQL real en contenedor Docker; validación de esquemas y tests unitarios de sanitización.
- Frontend: `vitest` + `@astrojs/check` para renderizado condicional, conmutación de temas y accesibilidad.

**Target Platform**: 
- Servidores y contenedores Linux Docker (Docker Compose).
- Navegadores web modernos de escritorio y móviles (Chrome, Safari, Firefox, Edge).

**Project Type**: Web Application (Storefront público + Panel Administrativo Backoffice).

**Performance Goals**: 
- Respuesta pública de API `GET /v1/storefront` en p95 < 50 ms.
- Conmutación visual entre fondos en < 100 ms tras alternar el selector de tema.
- Métrica estricta de Cumulative Layout Shift: **CLS = 0.00**.
- Cero peticiones HTTP adicionales al alternar de tema (1 sola petición inicial).

**Constraints**: 
- Cero binarios en PostgreSQL (almacenamiento exclusivo de metadatos y URLs en `media_assets`).
- Límites duros multimedia ADR-0007 (máx 10 MB en subida directa, máx 8192×8192 px, máx 32 MP, ratio descompresión < 100:1).
- Blindaje contra Stored XSS y rechazo categórico de archivos políglotas.
- Accesibilidad WCAG 2.1 AA (ratio de contraste mínimo 4.5:1 en textos superpuestos).
- Respeto a directivas de accesibilidad `prefers-reduced-motion`.

**Scale/Scope**: 
- 2 campos independientes de configuración de fondo (Light / Dark).
- 1 sección del storefront (HERO).
- 2 modos cromáticos dinámicos (`light` y `dark`).

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación / Evidencia |
|---|---|---|
| **I. Integridad & Autoridad en BD (PostgreSQL 16)** | **PASS** | Persistencia atómica de ambas referencias en `zaven.storefront_settings` con control de concurrencia optimista (`revision_id`) y auditoría en `audit.change_log`. Capa delgada en FastAPI con esquemas Pydantic congelados (`frozen=True`). |
| **II. TDD & Verificación Empírica** | **PASS** | Cobertura integral con pruebas unitarias y de integración en backend (`pytest`) y frontend (`vitest`). Validación estricta del contrato de la API pública. |
| **III. Simplicidad, Mantenibilidad & CSS Modular** | **PASS** | Cero duplicación de componentes visuales; conmutación gobernada puramente por tokens semánticos CSS y el atributo `data-theme`. Arquitectura en capas `@layer`. |
| **IV. Seguridad, Privacidad & Límites Multimedia (ADR-0007)** | **PASS** | Validación estricta de tipo MIME, tamaño (10 MB) y dimensiones (8192 px / 32 MP). Sanitización de SVG (stripping de `<script>`, `on*`, `<foreignObject>`) y rechazo categórico de archivos políglotas. Sesión administrativa autenticada por cookie OIDC segura. |
| **V. Estándares PostgreSQL, Pools & Migraciones** | **PASS** | Segregación de roles (`zaven_admin` para mutaciones con auditoría, `zaven_web` en aislamiento `REPEATABLE READ, READ ONLY` para storefront). Reutilización de pools centralizados `psycopg_pool`. |

*Resultado de la Evaluación*: **TODAS LAS COMPUERTAS APROBADAS (0 VIOLACIONES)**.

---

## Project Structure

### Documentation (this feature)

```text
specs/032-hero-theme-backgrounds/
├── spec.md              # Especificación funcional validada y clarificada
├── plan.md              # Este plan de implementación (/speckit-plan)
├── research.md          # Investigación y decisiones técnicas (Phase 0)
├── data-model.md        # Modelos Pydantic, DDL y esquemas TypeScript (Phase 1)
├── quickstart.md        # Guía de validación y escenarios de prueba (Phase 1)
├── checklists/
│   ├── requirements.md  # Checklist de calidad de requisitos
│   └── qa.md            # Quality gate de aseguramiento de calidad (100% aprobado)
└── contracts/
    ├── admin-hero-theme-api.yaml   # Contrato OpenAPI administrativo
    └── public-hero-theme-api.yaml  # Contrato OpenAPI público para Storefront
```

### Source Code (repository root)

```text
backend/
├── api/
│   └── app/
│       ├── schemas/
│       │   └── storefront.py          # Extensión de HeroSettingsIn y PublicHeroOut
│       ├── routers/
│       │   ├── admin_storefront.py    # Endpoint de actualización de borrador Hero
│       │   └── public_storefront.py   # Serialización pública con fallbacks inyectados
│       └── services/
│           └── media_sanitizer.py     # Desinfección estricta de SVG y anti-políglotas
└── tests/
    ├── unit/
    │   └── test_hero_background_validation.py  # Tests de límites ADR-0007 y SVG XSS
    ├── integration/
    │   └── test_admin_hero_backgrounds.py     # Tests de persistencia atómica en BD
    └── contract/
        └── test_public_storefront_hero_contract.py  # Verificación de contrato OpenAPI

frontend/
├── src/
│   ├── components/
│   │   └── home/
│   │       └── Hero.astro             # Componente Hero con doble capa de fondo y crossfade
│   ├── styles/
│   │   └── components/
│   │       └── hero.css               # Estilos conmutados por data-theme y scrim overlay
│   └── pages/
│       └── admin/
│           └── storefront.astro       # Interfaz de backoffice con campos Light/Dark y preview
└── tests/
    └── hero-background.test.ts        # Tests de renderizado, accesibilidad y CLS = 0
```

**Structure Decision**: Web application estándar con backend FastAPI modularizado y frontend Astro basado en islas y componentes semánticos, desacoplados mediante contratos OpenAPI tipados.

---

## Complexity Tracking

> **Sin violaciones ni excepciones arquitectónicas requeridas.**

| Violación | Por Qué se Requiere | Alternativa Más Simple Descartada |
|---|---|---|
| *Ninguna* | N/A | N/A |
