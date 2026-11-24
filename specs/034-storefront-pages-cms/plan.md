# Implementation Plan: CMS de Páginas Institucionales, Comerciales y Legales del Storefront

**Branch**: `034-storefront-pages-cms` | **Date**: 2026-11-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/034-storefront-pages-cms/spec.md`

## Summary

Convertir el Sitio Administrador de ZAVEN / ZEZ Anomaly en un CMS centralizado de extremo a extremo (**Sitio Administrador → Backend FastAPI → PostgreSQL 16 → Storefront Público**) para gestionar independientemente el contenido de 5 páginas públicas y su sección legal protegida sin editar código fuente:

1. **Páginas administradas**: **Nosotros** (`/nosotros`), **Contacto** (`/contacto`), **Preguntas Frecuentes** (`/preguntas-frecuentes`, independiente del FAQ de portada y con soporte de `#cuidados`), **Política de Privacidad** (`/politica-de-privacidad`), **Términos y Condiciones** (`/terminos-y-condiciones`) y acceso directo a la sección integrada y protegida **Derecho de Retracto** (`/terminos-y-condiciones#retracto`).
2. **Persistencia blindada en motor PostgreSQL 16**: Nueva migración versionada `0014_storefront_pages` con tabla `zaven.storefront_pages`, vista `security_barrier` `zaven.v_public_storefront_pages` bajo rol `zaven_web`, trigger inmutable `audit.tg_log_change('page_key')`, semillas iniciales exactas sin regresión y restricción `CHECK` en motor (`zaven.has_valid_retracto_section`) que impide eliminar, alterar o duplicar `#retracto`.
3. **API FastAPI desacoplada y segura**: Enrutadores dedicados `/admin/v1/pages` (bajo `require_admin`, `db.admin(actor.audit_name)`, esquemas Pydantic `In(extra="forbid")`, concurrencia optimista `expected_revision_id` en guardar, descartar y publicar) y `/v1/pages` (bajo `db.web()`, `Cache-Control: public, max-age=60, s-maxage=300`), más validador puro de teléfonos móviles colombianos, correos, anclas reservadas y gramática cerrada de formato enriquecido.
4. **Sección dedicada "Páginas" en Backoffice (`/admin/pages`)**: Nueva entrada en el menú lateral de `AdminLayout.astro` separada de **Storefront**, máquina explícita de 3 estados (`Publicado`, `Cambios locales sin guardar`, `Borrador pendiente de publicar`), 4 estados de UI (`loading`, `success`, `empty`, `error`), barra de herramientas guiada no técnica para formato enriquecido, vista previa estructurada en claro/oscuro, auditoría previa (`Preflight`), conflicto de concurrencia con preservación local, recuperación de sesión por operador y Modo Demostración aislado.
5. **Hidratación en vivo y propagación global de WhatsApp en Storefront**: Build SSG con respaldo institucional modular (`INITIAL_PAGES_CONTENT`), hidratación cliente en tiempo real (`pages-hydrator.ts`) preservando el alcance CSS de Astro y el desplazamiento a anclas (`#retracto`, `#cuidados`), sincronización JSON-LD `FAQPage` en `/preguntas-frecuentes` y propagación automática del número oficial de WhatsApp de Contacto hacia Contacto, Preguntas Frecuentes y compra asistida en fichas de producto (`VariantSelector.astro`).

## Technical Context

**Language/Version**: Python 3.12 (Backend API) / TypeScript 5.6 + Astro 5.0 (Frontend Backoffice y Storefront)

**Primary Dependencies**:
- Backend: FastAPI 0.115, `psycopg 3` (`psycopg_pool` asíncrono), Pydantic v2 (`In(extra="forbid")`, `Out(frozen=True)`), `pytest` + `pytest-asyncio` + `hypothesis`.
- Frontend: Astro 5 (modo `output: 'static'`), TypeScript 5.6, Vitest + `fast-check` + `@astrojs/check`.

**Storage**:
- PostgreSQL 16 (esquemas `zaven` y `audit`): tabla `zaven.storefront_pages`, vista `zaven.v_public_storefront_pages`, auditoría automática en `audit.change_log`.
- Modo Demostración aislado: `sessionStorage` (`zaven:demo:storefront_pages`) + respaldo `localStorage` para sincronización entre pestañas en modo demo.
- Recuperación temporal ante caducidad de sesión: `sessionStorage` indexado por operador (`zaven:pages:recovery:{email}`), purgado en cierre de sesión o cambio de cuenta.

**Testing**:
- Backend: `pytest` (unitarias de validadores/esquemas, integración contra PostgreSQL real, contrato OpenAPI `scripts/export_openapi.py --check`, propiedad/fuzzing Hypothesis para gramática enriquecida, teléfonos y anclas) + `pyright`.
- Frontend: `vitest` (pruebas unitarias y fuzzing `fast-check` anti-XSS/mXSS para `safe-rich-text.ts`, pruebas de hidratación `pages-hydrator.ts`, propagación `whatsapp-sync.ts`, máquina de 3 estados y Modo Demo en `scripts/pages/*`) + `astro check` + `npm run build --prefix frontend`.

**Target Platform**:
- Backend en contenedores Linux Docker (Docker Compose / Railway) sobre PostgreSQL 16.
- Frontend estático servido en CDN/edge para navegadores modernos de escritorio, tablet y móvil (360 px, 768 px, 1280 px+).

**Project Type**: Web Application (Storefront Público SSG con hidratación reactiva + Backoffice Administrativo + REST API FastAPI + PostgreSQL 16).

**Performance Goals**:
- `GET /v1/pages` y `GET /v1/pages/{page_key}` en p95 < 50 ms con `Cache-Control: public, max-age=60, s-maxage=300`.
- Reflejo de publicaciones en Storefront en < 1 minuto (inmediato en pestañas sincronizadas vía evento `storage` y `cache: 'no-store'`).
- Estabilidad visual en hidratación: Cumulative Layout Shift (`CLS`) < 0.05.
- Complejidad lineal `O(n)` en el parser de formato enriquecido (inmunidad ante ReDoS).

**Constraints**:
- Sin carga de fotografías nuevas dentro del cuerpo de las 5 páginas (Clarificación #3 / `A-005`).
- Sin historial restaurable en un clic de versiones históricas en esta fase (Clarificación #4 / `A-002`).
- Cero `innerHTML` sobre contenido administrado (construcción DOM segura / escape determinista).
- Cero placeholders `?` o `cursor.lastrowid` en SQL (exclusivamente `%s` y `RETURNING`).
- Cumplimiento estricto WCAG 2.1 AA (contraste 4.5:1 / 3:1, área táctil `44×44 px`, teclado, `:focus-visible`) en temas claro y oscuro sin duplicación de componentes.

**Scale/Scope**:
- 5 páginas públicas (`nosotros`, `contacto`, `preguntas_frecuentes`, `politica_de_privacidad`, `terminos_y_condiciones`) + 1 sección legal protegida con acceso directo (`#retracto`).
- Propagación de número oficial de WhatsApp hacia Contacto, Preguntas Frecuentes y fichas de producto (`VariantSelector.astro`).
- 1 nueva sección dedicada en el panel administrativo (`/admin/pages`, entrada lateral **"Páginas"**).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio / Gate Constitucional | Pre-Fase 0 | Post-Fase 1 | Evidencia de Cumplimiento en el Diseño |
|---|:---:|:---:|---|
| **I. Integridad y Autoridad del Motor DB e Inmutabilidad** | PASS | PASS | Tabla `zaven.storefront_pages` con `CHECK` de claves válidas, objetos JSONB y función inmutable `zaven.has_valid_retracto_section` protegiendo `#retracto` directamente en PostgreSQL. Auditoría automática inmutable mediante `trg_storefront_pages_audit`. Modelos Pydantic `Out(frozen=True)`. |
| **II. TDD y Verificación Empírica** | PASS | PASS | Plan de pruebas unitarias, integración real contra PostgreSQL, contrato OpenAPI (`openapi.json`), pruebas de propiedades Hypothesis + `fast-check` anti-XSS y validación `pyright`/`astro check`/`build`. |
| **III. Simplicidad, Mantenibilidad y Clean Code & SOLID** | PASS | PASS | Separación estricta entre `routers/admin/pages.py`, `routers/public/pages.py`, `services/pages_service.py`, `services/page_validators.py` y `schemas_pages.py`. Todos los esquemas de entrada heredan de `In(extra="forbid", str_strip_whitespace=True)`. Sin duplicar componentes claro/oscuro (solo tokens semánticos CSS). |
| **IV. Seguridad, Privacidad y Habeas Data Estricto** | PASS | PASS | Autenticación Google OAuth 2.0 OIDC + PKCE vía `require_admin` (`HttpOnly; Secure; SameSite=Lax`), `Cache-Control: no-store` en `/admin/v1/pages`, cero exposición de borradores o IDs internos en `/v1/pages`, parser `O(n)` anti-mXSS/prototype-pollution/DOM-Clobbering, lista cerrada de anclas reservadas y protocolos permitidos (`/`, `#`, `https://`, `mailto:`). |
| **V. Estándares PostgreSQL, Conectividad y Migraciones** | PASS | PASS | Conexiones centralizadas vía `db.admin(actor.audit_name)` y `db.web()` (`REPEATABLE READ, READ ONLY`). Consultas parametrizadas exclusivamente con `%s` y cláusulas `RETURNING`. Migración par `0014_storefront_pages.up.sql` / `.down.sql` con `GRANT`/`REVOKE`, `COMMENT ON` y prefijos reglamentarios (`pk_`, `ck_`, `ix_`, `trg_`). |
| **Quality Gates QG-1 a QG-7** | PASS | PASS | Todos los contratos, pruebas, chequeos de drift (`check_drift.sh`), tipado estático, seguridad y documentación (`openapi.json`) integrados en `quickstart.md`. |

## Project Structure

### Documentation (this feature)

```text
specs/034-storefront-pages-cms/
├── spec.md                                   # Especificación funcional aprobada (Ready for Planning)
├── plan.md                                   # Este documento (Plan maestro de implementación)
├── research.md                               # Fase 0: Decisiones técnicas y análisis de alternativas
├── data-model.md                             # Fase 1: DDL PostgreSQL, esquemas JSONB y máquina de estados
├── quickstart.md                             # Fase 1: Guía ejecutable de validación E2E y Quality Gates
├── contracts/                                # Fase 1: Contratos formales de API y gramática segura
│   ├── admin-pages-api.yaml                  # OpenAPI 3.1.0 (/admin/v1/pages)
│   ├── public-pages-api.yaml                 # OpenAPI 3.1.0 (/v1/pages)
│   └── inline-rich-text-grammar.md           # Gramática EBNF, saneamiento y barra guiada
├── checklists/
│   ├── requirements.md                       # Calidad de especificación (16/16)
│   └── pages-cms.md                          # Auditoría integral de requisitos (28/28)
└── tasks.md                                  # Fase 2 (generado por /speckit-tasks)
```

### Source Code (repository root)

```text
backend/
├── db/
│   ├── audit/
│   │   └── expected_schema.json                  # [MOD] Snapshot de esquema regenerado vía check_drift.sh --update tras 0014
│   └── migrations/
│       ├── 0014_storefront_pages.up.sql          # [NEW] Tabla storefront_pages, función retracto (jsonb_typeof + search_path), vista segura, trigger auditoría, grants y 5 semillas
│       └── 0014_storefront_pages.down.sql        # [NEW] Reversión ordenada en entornos dev/test
└── api/
    ├── openapi.json                              # [MOD] Regenerado con contratos /admin/v1/pages y /v1/pages
    └── app/
        ├── schemas_pages.py                      # [NEW] Esquemas Pydantic In/Out para las 5 páginas, preflight y respuestas públicas
        ├── services/
        │   ├── page_validators.py                # [NEW] Validación pura de teléfonos CO, correos, enlaces, anclas reservadas, gramática enriquecida y #retracto
        │   ├── page_validators.test.py           # [NEW] Pruebas unitarias + fuzzing Hypothesis de validadores
        │   └── pages_service.py                  # [NEW] CRUD de borradores, concurrencia optimista (save/discard/publish), preflight y consulta pública
        └── routers/
            ├── admin/
            │   ├── __init__.py                   # [MOD] Registrar módulo pages bajo /admin/v1
            │   ├── pages.py                      # [NEW] Enrutador /admin/v1/pages (require_admin + db.admin)
            │   └── pages.test.py                 # [NEW] Pruebas de integración PostgreSQL real (RBAC, CRUD, #retracto, 409, auditoría)
            └── public/
                ├── __init__.py                   # [MOD] Registrar módulo pages bajo /v1
                ├── pages.py                      # [NEW] Enrutador /v1/pages (db.web + Cache-Control)
                └── pages.test.py                 # [NEW] Pruebas de integración pública y propagación official_whatsapp_phone

frontend/
└── src/
    ├── types/
    │   ├── pages.ts                              # [NEW] Tipos TypeScript completos para las 5 páginas, estados editoriales y respuestas API
    │   └── api.ts                                # [MOD] Añadir 'storefront_pages' al tipo AuditedTable
    ├── lib/
    │   ├── safe-rich-text.ts                     # [NEW] Parser lineal O(n), renderizador DOM seguro (cero innerHTML), renderizador SSR escapado y formatLegalDateEs
    │   ├── safe-rich-text.test.ts                # [NEW] Pruebas unitarias + fuzzing fast-check anti-XSS/mXSS/ReDoS/DOM-Clobbering
    │   ├── pages-seeds.ts                        # [NEW] Semillas institucionales exactas de las 5 páginas para respaldo modular y Modo Demostración
    │   ├── pages-hydrator.ts                     # [NEW] Hidratación cliente en vivo, preservación de scope Astro, FAQPage JSON-LD y scroll a anclas (#retracto/#cuidados)
    │   ├── pages-hydrator.test.ts                # [NEW] Pruebas de hidratación, fallback modular, sincronización entre pestañas y JSON-LD
    │   ├── whatsapp.ts                           # [MOD] Alinear DEFAULT_ZAVEN_PHONE a '573009876543' y validar móvil colombiano (inicio en 3)
    │   ├── whatsapp-sync.ts                      # [NEW] Sincronización global del número oficial de WhatsApp hacia Contacto, FAQ y VariantSelector
    │   ├── whatsapp-sync.test.ts                 # [NEW] Pruebas de propagación y fallback del teléfono oficial
    │   ├── api.ts                                # [MOD] Añadir métodos cliente para /admin/v1/pages con soporte DemoStorage y manejo 401/409
    │   ├── public-api.ts                         # [MOD] Añadir getPublicPages() y getPublicPage(pageKey)
    │   └── demo-storage.ts                       # [MOD] Soporte completo aislado (zaven:demo:storefront_pages) para CRUD, concurrencia, preflight, publicar y descartar
    ├── layouts/
    │   └── AdminLayout.astro                     # [MOD] Añadir entrada lateral "Páginas" (/admin/pages, activeNav="pages")
    ├── components/
    │   └── public/
    │       └── VariantSelector.astro             # [MOD] Suscribir actualización dinámica del número oficial de WhatsApp en el botón de compra asistida
    ├── pages/
    │   ├── nosotros.astro                        # [MOD] Consumo SSG + fallback + hidratación cliente + limpieza de <main> anidado
    │   ├── contacto.astro                        # [MOD] Consumo SSG + fallback + hidratación cliente + WhatsApp dinámico + limpieza de <main> anidado
    │   ├── preguntas-frecuentes.astro            # [MOD] Consumo SSG + fallback + ancla #cuidados + FAQPage JSON-LD + hidratación cliente + limpieza de <main> anidado
    │   ├── politica-de-privacidad.astro          # [MOD] Consumo SSG + fallback + formato enriquecido seguro + fecha localizada + hidratación + limpieza de <main> anidado
    │   ├── terminos-y-condiciones.astro          # [MOD] Consumo SSG + fallback + ancla fija #retracto + formato enriquecido seguro + hidratación + limpieza de <main> anidado
    │   ├── productos/
    │   │   └── [slug].astro                      # [MOD] Resolución inicial e hidratación del número oficial de WhatsApp en compra asistida
    │   └── admin/
    │       ├── audit.astro                       # [MOD] Añadir filtro de entidad storefront_pages ("Páginas del Storefront")
    │       └── pages.astro                       # [NEW] Vista administrativa /admin/pages (5 páginas + acceso directo #retracto + modales Preview/Preflight/Discard/Concurrency/Unsaved)
    ├── scripts/
    │   ├── audit/
    │   │   └── render.ts                         # [MOD] Etiqueta legible "Páginas del Storefront" para table_name='storefront_pages'
    │   └── pages/
    │       ├── state.ts                          # [NEW] Store reactivo, máquina de 3 estados, dirty tracking y recuperación de sesión por operador
    │       ├── rich-text-toolbar.ts              # [NEW] Barra guiada no técnica (Negrita, Notación técnica, Insertar enlace validado)
    │       ├── preview.ts                        # [NEW] Renderizador de Vista Previa Estructurada en claro/oscuro
    │       ├── render.ts                         # [NEW] Editores CRUD para Nosotros, Contacto, FAQ (categorías + reasignación), Privacidad y Términos (#retracto protegido)
    │       ├── init.ts                           # [NEW] Eventos, validaciones al 90%, aviso #cuidados, aviso numeración legal, guardar/publicar/descartar y manejo 409/401
    │       ├── index.ts                          # [NEW] Punto de entrada del módulo /admin/pages
    │       └── pages.test.ts                     # [NEW] Pruebas Vitest de máquina de 3 estados, #retracto lock, #cuidados warning, concurrencia 409, sesión y Modo Demo
    └── tests/
        └── product-detail.test.ts                # [MOD] Alinear aserción de DEFAULT_ZAVEN_PHONE a '573009876543' tras sincronización con Contacto
```

**Structure Decision**: Se adopta la arquitectura web dual ya consolidada en el repositorio (`backend/db` + `backend/api/app` + `frontend/src`), creando módulos cohesivos y aislados (`schemas_pages.py`, `pages_service.py`, `routers/*/pages.py`, `pages/admin/pages.astro`, `scripts/pages/`, `lib/pages-hydrator.ts`, `lib/safe-rich-text.ts`, `lib/whatsapp-sync.ts`) para evitar sobrecargar `schemas_admin.py` (ya de 884 líneas) y `scripts/storefront/` (ya dedicado a las 9 secciones de portada), logrando cero riesgo de regresión sobre el CMS existente de portada (`031`/`032`/`033`).

## Complexity Tracking

Ninguna violación constitucional detectada. Todas las decisiones (tabla dedicada `zaven.storefront_pages`, parser `O(n)` sin dependencias externas, enrutadores `/admin/v1/pages` y `/v1/pages`, y módulo `/admin/pages`) cumplen estrictamente KISS, YAGNI, SOLID y los 5 Principios Constitucionales de ZAVEN.
