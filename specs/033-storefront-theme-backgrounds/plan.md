# Implementation Plan: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Branch**: `033-storefront-theme-backgrounds` | **Date**: 2026-11-16 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/spec.md)

**Input**: Especificación funcional desde `specs/033-storefront-theme-backgrounds/spec.md`

---

## Summary

Ampliar la capacidad de administración y renderizado de imágenes de fondo independientes por tema (*Light* y *Dark*) desde el módulo HERO hacia los restantes seis (6) módulos editoriales del Storefront de ZAVEN (`tagline`, `benefits`, `how_it_works`, `social_proof`, `faq`, `final_cta`).

El enfoque técnico reutiliza de forma homogénea los patrones y componentes probados de HERO:
1. **Backoffice**: Generalización modular de los selectores de fondo (`frontend/src/scripts/storefront/render.ts` e `init.ts`) para proporcionar en cada sección las 5 operaciones obligatorias (carga local directa, URL, previsualización interactiva con caja de contraste, reemplazo y eliminación/restablecimiento).
2. **Backend**: Incorporación de campos `background_image_light` y `background_image_dark` (`MediaRef | None = None`) en los 6 esquemas `*SettingsIn` de Pydantic v2 en `backend/api/app/schemas_admin.py` con `frozen=True` y `extra="forbid"`, integrados al flujo de auditoría `preflight_audit` en `storefront_service.py`.
3. **Persistencia y Entrega**: Persistencia atómica en `zaven.storefront_settings` (`draft_payload` JSONB) bajo rol `zaven_admin` con auditoría `zaven.actor`, y entrega pública unificada en `GET /v1/storefront` bajo rol `zaven_web` (`REPEATABLE READ, READ ONLY`).
4. **Storefront Público**: Renderizado estático dual en los 6 componentes Astro públicos mediante dos capas absolutas (`--light` y `--dark`) gobernadas por variables CSS y `html[data-theme]`, con fundido cruzado (*crossfade* de 300 ms, 0 ms con `prefers-reduced-motion`), capa de atenuación (*scrim overlay*) para contraste WCAG 2.1 AA (mínimo 4.5:1) y variación visual nula (**CLS = 0.00**).
5. **Blindaje Constitucional**: Cumplimiento de ADR-0007 (máx. 10 MB subida directa, 8192×8192 px, 32 MP, ratio 100:1), detección de magic bytes anti-políglotas, sanitización SVG anti-XXE/XSS y validación de direcciones anti-SSRF para URLs remotas.

---

## Technical Context

**Language/Version**:
- Backend: Python 3.12
- Frontend: TypeScript 5.6 / Node.js 20+

**Primary Dependencies**:
- Backend: FastAPI 0.115+, Pydantic v2.9+, psycopg 3.2+ (`psycopg_pool`), Pillow / python-magic / defusedxml
- Frontend: Astro 5+, Vitest

**Storage**:
- PostgreSQL 16: Tabla `zaven.storefront_settings` (columna `draft_payload` JSONB), tabla `zaven.media_assets`
- Cloudinary: Repositorio externo de objetos multimedia (`zaven/storefront/`)

**Testing**:
- Backend: `pytest` + `pytest-asyncio`
- Frontend: `vitest` + `playwright`

**Target Platform**:
- Producción: Linux (Contenedores Docker multi-stage)
- Desarrollo Local: Windows 11 / Linux / macOS

**Project Type**:
- Web Application (FastAPI backend + Astro frontend desacoplado)

**Performance Goals**:
- Latencia p95 < 200 ms en `PUT /admin/v1/storefront/sections/{section_key}` y `GET /v1/storefront`
- Conmutación visual instantánea en cliente con fundido suave de 300 ms (0 ms con `prefers-reduced-motion: reduce`)
- Cero peticiones de red adicionales al alternar de tema en el Storefront
- Estabilidad dimensional estricta: Cumulative Layout Shift (**CLS = 0.00**)

**Constraints**:
- Tamaño máximo de archivo subido: 10 MB (10,485,760 bytes)
- Dimensiones máximas: 8192×8192 px, 32 MP, ratio de descompresión 100:1
- Contraste WCAG 2.1 AA: mínimo 4.5:1 para texto estándar y 3.0:1 para texto grande o elementos interactivos
- Cero regresiones funcionales y estéticas sobre el módulo HERO

**Scale/Scope**:
- 6 módulos editoriales ampliados (`tagline`, `benefits`, `how_it_works`, `social_proof`, `faq`, `final_cta`)
- 1 módulo preexistente preservado (`hero`)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Estado | Evidencia de Cumplimiento Técnico |
|---|:---:|---|
| **I. Integridad del Motor de BD e Inmutabilidad** | **PASS** | Modelos Pydantic congelados (`frozen=True`, `extra="forbid"`). La persistencia se realiza mediante transacciones atómicas con bloqueo pesimista en `zaven.storefront_settings`. No se almacenan binarios en la BD. |
| **II. Desarrollo Guiado por Pruebas (TDD)** | **PASS** | El plan define pruebas unitarias, de integración y no-regresión previas a la implementación en backend (`pytest`) y frontend (`vitest`), con validación de contratos OpenAPI. |
| **III. Simplicidad, Mantenibilidad y Diseño Limpio (KISS/DRY)** | **PASS** | Reutilización modular de la arquitectura de selectores de `HeroBackgroundSelector.astro`. El renderizado por tema se resuelve con tokens CSS y `data-theme` sin duplicación de vistas ni DOM innecesario. |
| **IV. Seguridad, Privacidad y Habeas Data Estricto (ADR-0007)** | **PASS** | Límites duros de 10 MB, 8192px, 32 MP, ratio 100:1, magic bytes anti-políglotas, sanitización SVG anti-XXE/XSS, prevención anti-SSRF para URLs remotas y cookies administrativas `HttpOnly; Secure; SameSite=Lax`. |
| **V. Estándares PostgreSQL, Conectividad y Migraciones** | **PASS** | Conexiones centralizadas en `Database`. Sentencias con placeholders `%s` y `RETURNING id`. Segregación estricta de roles: `zaven_admin` con `set_config('zaven.actor', ...)` para escritura y `zaven_web` en `REPEATABLE READ, READ ONLY` para lectura pública. |

---

## Project Structure

### Documentation (this feature)

```text
specs/033-storefront-theme-backgrounds/
├── spec.md              # Especificación funcional completa y clarificada
├── plan.md              # Plan de implementación técnica (este archivo)
├── research.md          # Fase 0: Decisiones arquitectónicas y de diseño consolidadas
├── data-model.md        # Fase 1: Esquemas Pydantic v2, DDL PostgreSQL y tipos TypeScript
├── quickstart.md        # Fase 1: Guía ejecutable de validación end-to-end
├── contracts/           # Fase 1: Especificaciones de contratos OpenAPI
│   ├── admin-storefront-theme-backgrounds-api.yaml
│   └── public-storefront-theme-backgrounds-api.yaml
├── checklists/          # Listas de verificación de calidad y seguridad
│   ├── requirements.md  # 16/16 verificados (100%)
│   ├── qa.md            # 32/32 verificados (100%)
│   └── security.md      # 32/32 verificados (100%)
└── tasks.md             # Fase 2: Tareas de implementación desglosadas (generado por /speckit-tasks)
```

### Source Code (repository layout)

```text
backend/
├── api/
│   ├── app/
│   │   ├── schemas_admin.py               # Incorporación de background_image_light/dark en los 6 esquemas *SettingsIn
│   │   ├── routers/
│   │   │   ├── admin_storefront.py        # Enrutador administrativo de secciones
│   │   │   └── storefront.py              # Endpoint público GET /v1/storefront
│   │   └── services/
│   │       └── storefront_service.py      # Orquestación de persistencia y preflight_audit de changed_fields
│   └── tests/
│       ├── test_storefront_schemas.py     # Pruebas unitarias de validación Pydantic
│       ├── test_storefront_service.py     # Pruebas de integración de persistencia y concurrencia
│       └── test_media_upload.py           # Pruebas de límites ADR-0007 y anti-SSRF

frontend/
├── src/
│   ├── types/
│   │   └── storefront.ts                  # Interfaces TypeScript actualizadas con MediaRef en las 6 secciones
│   ├── scripts/
│   │   └── storefront/
│   │       ├── render.ts                  # Inyección modular de selectores de fondo por tema en los 6 módulos
│   │       └── init.ts                    # Cableado de eventos de carga, URL, reemplazo y eliminación
│   └── components/
│       ├── admin/
│       │   └── HeroBackgroundSelector.astro # Extensión o generalización modular compartida
│       └── public/
│           ├── TaglineReveal.astro        # Capas duales (--light, --dark) y scrim overlay
│           ├── BenefitsSection.astro      # Capas duales (--light, --dark) y scrim overlay
│           ├── HowItWorksSection.astro    # Capas duales (--light, --dark) y scrim overlay
│           ├── SocialProofSection.astro   # Capas duales (--light, --dark) y scrim overlay
│           ├── FaqSection.astro           # Capas duales (--light, --dark) y scrim overlay
│           └── FinalCtaSection.astro      # Capas duales (--light, --dark) y scrim overlay
└── tests/
    └── storefront/                        # Pruebas unitarias y de integración de UI con Vitest
```

**Structure Decision**: Aplicación desacoplada web existente compuesta por `backend/` (FastAPI) y `frontend/` (Astro + TypeScript). Se actualizan puntualmente los esquemas, servicios y componentes relevantes sin introducir estructuras o abstracciones ajenas a la arquitectura establecida.

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

*N/A - Cero violaciones constitucionales. El diseño se adhiere estrictamente a los patrones existentes sin introducir dependencias, abstracciones intermedias ni desviaciones arquitectónicas.*
