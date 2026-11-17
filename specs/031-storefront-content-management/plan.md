# Implementation Plan: Storefront Content Management System (CMS)

**Branch**: `031-storefront-content-management` | **Date**: 2026-11-16 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md)

**Input**: Feature specification from `/specs/031-storefront-content-management/spec.md`

## Summary

Habilitar desde el panel de administración de ZAVEN la gestión centralizada y desacoplada del contenido de la página de inicio del Storefront:
1. Administración independiente de logotipos para variantes **Dark** y **Light** aplicables al Header, Header flotante y Footer, con previsualización interactiva sobre fondos de contraste y conmutación automática anti-FOUC.
2. Gestión de textos e imágenes de las **8 secciones del inicio** (Hero, Tagline Reveal, Beneficios, Cómo Funciona, Drop Gallery, Prueba Social, FAQ y CTA Final) respetando su arquitectura y animaciones de scroll.
3. Flujo de trabajo con separación estricta de estados **Borrador (Draft)** y **Publicado (Published)** con opción de descarte, control de concurrencia optimista (`revision_id`) y trazabilidad de auditoría inmutable en `audit.change_log`.
4. Persistencia en PostgreSQL 16 mediante tabla modular `zaven.storefront_settings` y vista pública segura `zaven.v_public_storefront_settings` bajo rol `zaven_web`.
5. Degradación grácil (*graceful fallback*) a los valores estáticos institucionales existentes ante indisponibilidad de la base de datos o fallo en payloads de sección.
6. Soporte completo en Modo Demostración (`sessionStorage`) para evaluación aislada sin peticiones de red externas.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 + Astro 5.0 (Frontend Storefront y Backoffice)

**Primary Dependencies**: 
- Backend: FastAPI 0.115, psycopg 3 (asynchronous connection pooling), Pydantic v2, Cloudinary SDK.
- Frontend: Astro 5, TypeScript 5.6, Phosphor Icons (SVG).

**Storage**: 
- PostgreSQL 16 (esquema `zaven` y `audit`).
- Almacenamiento multimedia en la nube: Cloudinary (registrado en `zaven.media_assets`).
- Almacenamiento local para modo demostración: `sessionStorage` (`zaven:demo:storefront_settings`).

**Testing**: 
- Backend: `pytest` + `pytest-asyncio` con PostgreSQL real en contenedor Docker.
- Frontend: `vitest` + `@astrojs/check`.

**Target Platform**: 
- Servidores y Contenedores Linux Docker (Docker Compose).
- Navegadores web modernos de escritorio y móviles (Chrome, Safari, Firefox, Edge).

**Project Type**: Web Application (E-commerce Storefront público + Panel Administrativo Backoffice).

**Performance Goals**: 
- Respuesta de contenido público `GET /v1/storefront` en p95 < 50 ms (con cabeceras HTTP `Cache-Control: public, max-age=60, s-maxage=300`).
- Propagación de publicación reflejada en Storefront en < 1 minuto tras guardar.
- Cero Cumulative Layout Shift (CLS < 0.05) durante la hidratación de imágenes y textos dinámicos.

**Constraints**: 
- Cero binarios en PostgreSQL (únicamente metadatos y URLs en `media_assets`).
- Límites duros multimedia ADR-0007 (máx 10 MB en subida directa, formatos `image/svg+xml`, `image/webp`, `image/png`, `image/jpeg`, `image/avif`, magic bytes obligatorios y sanitización estricta de SVG).
- Blindaje contra Stored XSS, scripting malicioso, contaminación de prototipos y DOM Clobbering.
- Accesibilidad WCAG 2.1 AA (contraste mínimo 4.5:1 / 3:1, `:focus-visible`, área táctil mínima de 44px).

**Scale/Scope**: 
- 8 secciones de página de inicio + 3 componentes de cabecera/pie (Header, Floating Header, Footer).
- 2 variantes cromáticas (Dark y Light).
- 1 módulo nuevo de administración en `/admin/storefront`.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Evidencia de Cumplimiento Técnico |
|---|:---:|---|
| **I. Integridad y Motor DB** | **PASS** | Tabla `zaven.storefront_settings` con restricciones `CHECK` en claves de sección y validación de tipos JSON. Vista segura `zaven.v_public_storefront_settings` con `security_barrier = true`. Trazabilidad histórica protegida por trigger inmutable `audit.tg_change_log()`. Modelos Pydantic congelados (`frozen=True`) en respuestas. |
| **II. TDD y Verificación Empírica** | **PASS** | Cobertura con pruebas unitarias y de integración para endpoints administrativos y públicos. Pruebas de componentes en Vitest. Validación de esquemas y tipos sin errores. |
| **III. Clean Code & SOLID** | **PASS** | Controladores delgados en FastAPI (`routers/admin/storefront.py` y `routers/public/storefront.py`), servicio modular `services/storefront_service.py`. Modelos de entrada heredan de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`. CSS modular por capas sin bifurcar componentes. |
| **IV. Seguridad y Privacidad** | **PASS** | Autenticación administrativa protegida por Google OAuth 2.0 (OIDC) + PKCE con cookies `HttpOnly; Secure`. Límites duros de descompresión multimedia ADR-0007 (máx 10 MB, verificación de magic bytes y desinfección obligatoria de marcado XML/SVG). Sanitización determinista contra Stored XSS y mitigación de DOM Clobbering. |
| **V. PostgreSQL y Migraciones** | **PASS** | Centralización de conexiones en `Database` (`db.admin(actor)` para administración y `db.web()` para lectura pública). Sentencias SQL parametrizadas exclusivamente con `%s` (cero placeholders `?`). Migración versionada compuesta por `0013_storefront_content.up.sql` y `0013_storefront_content.down.sql`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/031-storefront-content-management/
├── spec.md                  # Especificación funcional aprobada
├── plan.md                  # Este documento (Plan maestro de implementación)
├── research.md              # Fase 0: Decisiones arquitectónicas y justificaciones
├── data-model.md            # Fase 1: DDL PostgreSQL, esquemas JSONB y modelos Pydantic
├── quickstart.md            # Fase 1: Guía de ejecución y validación de escenarios E2E
├── contracts/               # Fase 1: Especificaciones de interfaz OpenAPI 3.1.0
│   ├── admin-storefront-api.yaml
│   └── public-storefront-api.yaml
└── checklists/
    ├── requirements.md      # Lista de verificación de calidad de la especificación
    └── storefront-cms.md    # Auditoría de requisitos de seguridad y QA (30/30 aprobados)
```

### Source Code Layout

```text
backend/
├── api/
│   └── app/
│       ├── routers/
│       │   ├── admin/
│       │   │   ├── storefront.py           # Endpoints administrativos (/admin/v1/storefront)
│       │   │   └── storefront.test.py      # Pruebas de integración del enrutador admin
│       │   └── public/
│       │       ├── storefront.py           # Endpoint público (/v1/storefront)
│       │       └── storefront.test.py      # Pruebas del endpoint público
│       ├── schemas_admin.py                # Esquemas Pydantic In(BaseModel) para CMS
│       ├── schemas_public.py               # Esquemas Pydantic Out para entrega pública
│       └── services/
│           └── storefront_service.py       # Lógica transaccional, auditoría y consultas SQL (%s)
└── db/
    └── migrations/
        ├── 0013_storefront_content.up.sql  # DDL tabla, vista de seguridad, grants y semillas
        └── 0013_storefront_content.down.sql# Rollback limpio hacia adelante

frontend/
├── src/
│   ├── components/
│   │   └── public/                         # Actualización para consumo dinámico con fallback:
│   │       ├── Header.astro                # Consumo de logotipos Dark y Light dinámicos
│   │       ├── LiquidHeaderCapsule.astro   # Conmutación fluida en cápsula inmersiva
│   │       ├── Footer.astro                # Logotipos institucionales en pie
│   │       ├── Hero.astro                  # Títulos, lead, CTA y portada dinámica
│   │       ├── TaglineReveal.astro         # Manifiesto dinámico palabra por palabra
│   │       ├── BenefitsSection.astro       # Tarjetas de beneficios (hasta 4)
│   │       ├── HowItWorksSection.astro     # 3 pasos fijos del recorrido
│   │       ├── DropGallery.astro           # Eyebrow, pasillo y textos guía
│   │       ├── SocialProofSection.astro    # Métricas y testimonios dinámicos
│   │       ├── FaqSection.astro            # Preguntas y respuestas dinámicas
│   │       └── FinalCtaSection.astro       # Títulos de acción y textos de captación
│   ├── layouts/
│   │   └── AdminLayout.astro               # Enlace "Storefront" en barra de navegación lateral
│   ├── pages/
│   │   ├── index.astro                     # Suministro de datos CMS e inyección Schema.org FAQPage
│   │   └── admin/
│   │       └── storefront.astro            # Vista principal de gestión de contenidos (pestañas)
│   ├── scripts/
│   │   └── storefront/                     # Módulos de script del administrador:
│   │       ├── index.ts                    # Punto de entrada
│   │       ├── init.ts                     # Inicialización de listeners, modales y tabs
│   │       ├── render.ts                   # Renderizado de formularios, previews y badges
│   │       └── state.ts                    # Manejo de estado reactivo local y diffs
│   ├── lib/
│   │   ├── api.ts                          # Métodos admin: getSettings, saveDraft, publish, discard
│   │   ├── public-api.ts                   # Método público: getStorefrontContent
│   │   ├── demo-storage.ts                 # Soporte offline zaven:demo:storefront_settings
│   │   └── demo-seeds.ts                   # Semillas de contenido institucional por defecto
│   ├── types/
│   │   └── storefront.ts                   # Tipos TypeScript para CMS y contenido dinámico
│   └── tests/
│       └── storefront-cms.test.ts          # Pruebas unitarias de formularios, cliente API, renderizado y sincronización de temas
```

---

## Complexity Tracking

> **Violaciones a la Constitución**: **NINGUNA (0)**. Todos los componentes y patrones se adhieren estrictamente a la Constitución de ZAVEN v1.3.0.

| Criterio | Justificación Arquitectónica |
|---|---|
| **Estructura Modular por Sección** | Preferida frente a JSON monolítico para garantizar aislamiento de fallos modular y registrar diffs precisos en `audit.change_log`. |
| **Separación Borrador / Publicado** | Implementada mediante columnas `draft_payload` y `published_payload` en la misma tabla para evitar modelos redundantes y simplificar transacciones. |
