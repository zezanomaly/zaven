# Implementation Plan: Cloudinary Storefront Image Integration & Delivery

**Branch**: `019-cloudinary-image-integration` | **Date**: 2026-10-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/019-cloudinary-image-integration/spec.md`

---

## Summary

Subsanar la falla sistémica de visualización de imágenes de Cloudinary en el catálogo público de ZAVEN (Home, Colecciones y Ficha Técnica). La solución normaliza el contrato de API en FastAPI para entregar URLs canónicas resueltas (`cover_public_url`, `public_url`) con transformaciones automáticas (`f_auto,q_auto`), autoriza el dominio `res.cloudinary.com` en Astro 5 mediante `image.remotePatterns` y directivas CSP, implementa un componente nativo reutilizable `CloudinaryImage.astro` con Tailwind CSS y manejo de eventos `onerror`, y garantiza persistencia relacional en PostgreSQL cumpliendo con parámetros `%s` y cláusulas `RETURNING id`.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend FastAPI) / TypeScript 5.6 / Node.js 20+ (Frontend Astro 5)  
**Primary Dependencies**: FastAPI 0.115, Pydantic v2.7+, `psycopg[binary,pool]` 3.2, Astro 5.0, Tailwind CSS  
**Storage**: PostgreSQL 16 (`zaven.media_assets`, `zaven.v_public_products`, `zaven.v_public_product_media`), Cloudinary Object Storage  
**Testing**: `pytest` (pruebas de contrato y endpoints backend), `vitest` (pruebas de componentes Astro y utilidades de medios)  
**Target Platform**: Linux Docker / Windows local, Navegadores Web modernos (Chrome, Edge, Safari, Firefox)  
**Project Type**: Full-stack Web Application (API REST desacoplada + Frontend estático/híbrido)  
**Performance Goals**: Cumulative Layout Shift (CLS) < 0.05, TTFB < 200 ms en endpoints de catálogo, optimización de transferencia >= 40% (WebP/AVIF vs JPEG)  
**Constraints**: Cero credenciales secretas en cliente (`CLOUDINARY_API_SECRET` server-only), CSP `img-src 'self' data: https://res.cloudinary.com;`, parámetros `%s` y `RETURNING id` en PostgreSQL  
**Scale/Scope**: 5 a 50 piezas por drop, ~100 activos multimedia iniciales, 100% de imágenes sin errores HTTP 404  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Justificación de Cumplimiento |
| :--- | :---: | :--- |
| **I. Integridad y Autoridad de BD** | **PASS** | Modelos Pydantic v2 congelados (`frozen=True`) para DTOs públicos. Proyecciones públicas en vistas excluyen IDs numéricos internos. |
| **II. TDD y Verificación Empírica** | **PASS** | Plan de pruebas con Pytest para serialización de contratos y Vitest para renderizado de componentes Astro antes de merge. |
| **III. Clean Code & SOLID** | **PASS** | Arquitectura modular CSS intacta. Funciones de transformación puras sin mutación global. Componente Astro unificado reutilizable sin duplicación. |
| **IV. Seguridad y Privacidad** | **PASS** | `CLOUDINARY_API_SECRET` permanece exclusivamente en backend. Prefijo `PUBLIC_` para cliente. Declaración formal de CSP `img-src`. Endpoints admin protegidos con HTTP 401/403. |
| **V. PostgreSQL y Migraciones SQL** | **PASS** | Uso estricto de placeholders `%s`, cláusulas `RETURNING id` y conexiones centralizadas mediante `database_config.py` / `app.db.Database`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/019-cloudinary-image-integration/
├── spec.md              # Requerimientos funcionales y criterios de aceptación
├── plan.md              # Plan de implementación y contexto técnico (este archivo)
├── research.md          # Decisiones de arquitectura y alternativas evaluadas (Fase 0)
├── data-model.md        # Modelos Pydantic, DDL PostgreSQL y tipos TypeScript (Fase 1)
├── quickstart.md        # Guía de validación y escenarios ejecutables (Fase 1)
├── contracts/           # Esquemas JSON de contrato API y componente Astro (Fase 1)
│   ├── public-catalog-api.contract.json
│   └── cloudinary-image-component.contract.json
├── checklists/          # Checklists de revisión y compuertas de calidad
│   ├── requirements.md
│   ├── image-delivery.md
│   ├── api.md
│   └── security.md
└── tasks.md             # Tareas de implementación desglosadas (Fase 2 - /speckit-tasks)
```

### Source Code (repository root)

```text
backend/
├── api/
│   ├── app/
│   │   ├── config.py                   # Ajustes de Cloudinary y variables ZAVEN_
│   │   ├── database_config.py          # Centralización de conexión PostgreSQL
│   │   ├── schemas_public.py           # Modelos Pydantic con cover_public_url y public_url
│   │   ├── routers/public/catalog.py   # Ensamblado canónico de URLs hacia Cloudinary
│   │   └── services/cloudinary_service.py # Servicio de carga y destrucción
│   └── tests/                          # Pruebas automatizadas con pytest

frontend/
├── astro.config.mjs                    # Configuración de image.remotePatterns para Cloudinary
├── src/
│   ├── layouts/
│   │   └── PublicLayout.astro          # Declaración de directiva CSP img-src para Cloudinary
│   ├── components/
│   │   ├── common/
│   │   │   └── CloudinaryImage.astro  # Componente nativo responsivo con Tailwind y fallback
│   │   └── public/
│   │       └── ProductCard.astro       # Migración para consumir CloudinaryImage y eliminar demo
│   ├── pages/
│   │   ├── index.astro                 # Storefront Home
│   │   └── productos/[slug].astro      # PDP con visor de detalle y zoom
│   ├── lib/
│   │   └── seo.ts                      # Inyección de URLs canónicas en metadatos OpenGraph y Schema.org
│   └── types/
│       └── storefront.ts               # Tipos TypeScript alineados con schemas_public.py
└── tests/                              # Pruebas automatizadas con vitest
```

**Structure Decision**: Aplicación web desacoplada en dos capas principales (`backend/` y `frontend/`) compartiendo contratos de interfaz formales en JSON Schema.

---

## Complexity Tracking

> *Sin violaciones constitucionales. Todas las compuertas se encuentran aprobadas.*

| Regla / Compuerta | Justificación | Alternativa Evaluada y Descartada |
| :--- | :--- | :--- |
| **Componente Astro Nativo vs SDK** | Evita dependencias de terceros y fugas de variables | `astro-cloudinary` (acoplamiento innecesario y sobrecarga de bundle) |
| **Resolución Canónica en Backend** | Centraliza transformaciones (`f_auto,q_auto`) para cualquier cliente | Generación en cliente (provocó el hardcoding erróneo del cloud name `demo`) |
