---

description: "Lista de tareas ordenada por dependencias e historias de usuario para 034-storefront-pages-cms"
---

# Tasks: CMS de Páginas Institucionales, Comerciales y Legales del Storefront

**Input**: Documentos de diseño en `/specs/034-storefront-pages-cms/`  
**Prerequisites**: `plan.md` (requerido), `spec.md` (requerido), `research.md`, `data-model.md`, `contracts/` (`admin-pages-api.yaml`, `public-pages-api.yaml`, `inline-rich-text-grammar.md`), `quickstart.md`

**Tests (Obligatorios por Constitución ZAVEN — Principio II TDD)**: Todas las fases fundacionales y de historias de usuario siguen estrictamente el ciclo **Red → Green → Refactor**; las tareas de prueba deben escribirse y fallar por la causa esperada antes de implementar el código productivo.

**Organization**: Tareas agrupadas por Historia de Usuario (`US1`–`US6`) para permitir entrega incremental verificable de forma independiente (MVP = Fase 1 + Fase 2 + Fase 3 `US1`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas).
- **[Story]**: Historia de usuario asociada (`[US1]` a `[US6]`); omitida en Setup, Foundational y Polish.
- Todas las tareas especifican rutas exactas de archivo y restricciones literales del modelo de datos.

## Path Conventions

- **Base de datos**: `backend/db/migrations/` y `backend/db/audit/`
- **Backend API**: `backend/api/app/`
- **Frontend (Backoffice y Storefront)**: `frontend/src/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Crear y aplicar la migración versionada PostgreSQL 16 con invariante `#retracto` en motor, sincronizar snapshot de esquema (`check_drift.sh`), tipos compartidos TypeScript y semillas institucionales sin regresión.

- [X] T001 Create versioned PostgreSQL migration `backend/db/migrations/0014_storefront_pages.up.sql` defining immutable function `zaven.has_valid_retracto_section(jsonb)` (with `SET search_path = zaven, pg_temp` and cast-safe `jsonb_typeof(sec -> 'is_protected') = 'boolean' AND (sec -> 'is_protected') = 'true'::jsonb`), table `zaven.storefront_pages` (`page_key` PK in `('nosotros', 'contacto', 'preguntas_frecuentes', 'politica_de_privacidad', 'terminos_y_condiciones')`, `draft_payload jsonb NOT NULL`, `published_payload jsonb NOT NULL`, `has_pending_draft boolean NOT NULL DEFAULT false`, `revision_id uuid NOT NULL DEFAULT gen_random_uuid()`, `published_at timestamptz`, `published_by text`, `updated_at timestamptz NOT NULL DEFAULT clock_timestamp()`, `updated_by text NOT NULL DEFAULT 'system'`, constraints `ck_storefront_pages_valid_page_key`, `ck_storefront_pages_json_objects`, `ck_storefront_pages_retracto_protected`), partial index `ix_storefront_pages_pending`, audit trigger `trg_storefront_pages_audit` (`audit.tg_log_change('page_key')`), security-barrier view `zaven.v_public_storefront_pages`, strict `REVOKE`/`GRANT` for `zaven_admin` and `zaven_web`, Spanish `COMMENT ON`, and exact non-regression seeds for all 5 pages (including `#cuidados` on `preguntas_frecuentes`, `last_updated_date: "2026-10-30"` on legal docs, and clause 5 `anchor_id: "retracto"` + `is_protected: true` on `terminos_y_condiciones`)
- [X] T002 [P] Create clean rollback migration `backend/db/migrations/0014_storefront_pages.down.sql` dropping `zaven.v_public_storefront_pages`, `trg_storefront_pages_audit`, `zaven.storefront_pages`, and `zaven.has_valid_retracto_section(jsonb)` for dev/test environments
- [X] T003 Apply migration `0014_storefront_pages.up.sql` via `bash backend/scripts/migrate.sh`, update expected schema snapshot `backend/db/audit/expected_schema.json` via `bash backend/scripts/check_drift.sh --update`, and confirm zero drift with `bash backend/scripts/check_drift.sh` before Phase 2/3 integration tests
- [X] T004 [P] Create TypeScript CMS page types (`StorefrontPageKey`, `PageEditorialStatus`, `AboutPagePayload`, `ContactPagePayload`, `FaqPagePayload`, `LegalPagePayload`, `StorefrontPageOut`, `StorefrontPagesResponse`, `StorefrontPagesPreflightAuditOut`, `PublicStorefrontPageOut`, `PublicStorefrontPagesOut`) in `frontend/src/types/pages.ts` and add `'storefront_pages'` to `AuditedTable` in `frontend/src/types/api.ts`
- [X] T005 [P] Create exact institutional fallback and demo seeds (`INITIAL_PAGES_CONTENT`, `DEFAULT_OFFICIAL_WHATSAPP_PHONE = '573009876543'`, `buildInitialStorefrontPagesSettings()`) matching the live content of all 5 pages (including `#retracto` and `#cuidados`) in `frontend/src/lib/pages-seeds.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Construir validadores puros, parser anti-XSS de gramática cerrada, esquemas Pydantic estrictos, servicio transaccional con concurrencia optimista obligatoria, enrutadores `/admin/v1/pages` y `/v1/pages`, adaptadores cliente/DemoStorage y estructura base de `/admin/pages`.

**⚠️ CRITICAL**: Ninguna historia de usuario puede comenzar antes de completar esta fase.

### Tests Fundacionales (TDD — Escribir y verificar fallo RED primero) ⚠️

- [X] T006 [P] Write failing unit and Hypothesis property-based tests in `backend/api/app/services/page_validators.test.py` (using configurable Hypothesis settings: local `max_examples=500, deadline=None` and full support for Constitution Principle II `adversarial-ci` profile `max_examples >= 10000, deadline=None, suppress_health_check=[HealthCheck.too_slow]`) validating Colombian mobile phone (`^3\d{9}$` or `^573\d{9}$`, spaces/hyphens normalization, max 20 chars), email (`max 254`, no whitespace), allowed link schemes (`/`, `#`, `https://`, `mailto:`, rejecting `//`, `http://`, `javascript:`, `data:`, `vbscript:`), anchor regex (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, `2..50`, uniqueness, closed reserved list `top`/`window`/`document`/`location`/`self`/`parent`/`frames`/`history`/`navigator`/`main-content`/`header`/`footer`/`constructor`/`prototype`/`__proto__`/`toString`/`valueOf`), closed rich-text grammar (`bold_only`, `legal`), ISO legal date (`YYYY-MM-DD`), and `#retracto` protection
- [X] T007 [P] Write failing unit and `fast-check` anti-XSS/mXSS/ReDoS/DOM-Clobbering tests in `frontend/src/lib/safe-rich-text.test.ts` (configured per Constitution Principle II with `numRuns: process.env.CI ? 10000 : 2000`) validating `parseSafeRichText`, `renderSafeRichTextToFragment` (zero `innerHTML`, `target="_blank" rel="noopener noreferrer"` on `https://`, linear `O(n)` timing bound, Prototype Pollution & DOM Clobbering immunity), `renderSafeRichTextToHtml`, `validateSafeLinkDestination`, `validateAnchorId`, and timezone-safe `formatLegalDateEs("2026-10-30") === "30 de octubre de 2026"`

### Implementación Fundacional (GREEN)

- [X] T008 Implement pure domain validators (`validate_colombian_mobile_phone`, `validate_email_254`, `validate_safe_link_destination`, `validate_anchor_id`, `validate_unique_anchors`, `validate_rich_text`, `validate_retracto_section`) in `backend/api/app/services/page_validators.py` making `T006` pass
- [X] T009 [P] Implement linear `O(n)` closed-grammar rich-text parser (`**texto**`, `` `código` ``, `[texto](destino)`), safe DOM fragment renderer (zero `innerHTML`), escaped SSR renderer, link/anchor validators, and timezone-safe `formatLegalDateEs` in `frontend/src/lib/safe-rich-text.ts` making `T007` pass
- [X] T010 Create strict Pydantic v2 models (`In(extra="forbid", str_strip_whitespace=True)` and `Out(frozen=True)`) in `backend/api/app/schemas_pages.py` for `PageSeoIn`, `AboutPagePayloadIn`, `ContactPagePayloadIn` (declaring `whatsapp.phone_e164: str | None = None` for clean `GET → PUT` round-trip and always re-deriving `phone_e164` deterministically from `phone_display` in `model_validator`), `FaqPagePayloadIn`, `LegalPagePayloadIn` (forbidding `is_protected=True` on `politica_de_privacidad`), `TermsPagePayloadIn` (requiring exactly one `anchor_id == "retracto"` with `is_protected=True` and forbidding `is_protected=True` on other clauses), `PAGE_SCHEMA_MAP`, `StorefrontPageDraftUpdateIn` (`expected_revision_id` required), `StorefrontPagePublishIn` (requiring `expected_revision_id` for single-page or `expected_revisions` for bulk), `StorefrontPageDiscardIn` (requiring `expected_revision_id` for single-page or `expected_revisions` for bulk), `StorefrontPageOut`, `StorefrontPagesResponse`, `StorefrontPagesPreflightAuditOut`, `PublicStorefrontPageOut`, and `PublicStorefrontPagesOut` enforcing every field length, cardinality, and conditional constraint from `data-model.md`
- [X] T011 Implement transactional CMS persistence service in `backend/api/app/services/pages_service.py` using parameterized `%s` SQL and `RETURNING` (`get_all_admin_pages`, `get_admin_page`, `save_page_draft`, `audit_pages_preflight`, `publish_pages`, `discard_page_draft`, `get_public_pages`, `get_public_page` with derived `official_whatsapp_phone` fallback `'573009876543'`, mandatory `SELECT ... FOR UPDATE` optimistic concurrency across save/publish/discard raising HTTP `409 concurrency_conflict` with `details.page_key`/`details.current_revision_id`, and automatic `has_pending_draft = (cleaned_payload != published_payload)`)
- [X] T012 Implement admin router `/admin/v1/pages` (`GET ""`, `GET "/{page_key}"`, `PUT "/{page_key}/draft"`, `GET "/publish/preflight"`, `POST "/publish"`, `POST "/draft/discard"` under `require_admin` and `db.admin(actor.audit_name)`) in `backend/api/app/routers/admin/pages.py` and register it in `backend/api/app/routers/admin/__init__.py`
- [X] T013 [P] Implement public read-only router `/v1/pages` (`GET ""`, `GET "/{page_key}"` under `db.web()` with `Cache-Control: public, max-age=60, s-maxage=300`) in `backend/api/app/routers/public/pages.py` and register it in `backend/api/app/routers/public/__init__.py`
- [X] T014 [P] Add public and admin page CMS client methods in `frontend/src/lib/public-api.ts` (`getPublicPages`, `getPublicPage`), `frontend/src/lib/api.ts` (`getStorefrontPages`, `getStorefrontPage`, `saveStorefrontPageDraft`, `getStorefrontPagesPreflight`, `publishStorefrontPages`, `discardStorefrontPageDraft` always passing `expected_revision_id`/`expected_revisions`), and isolated Demo Mode persistence (`zaven:demo:storefront_pages` with CRUD, mandatory optimistic concurrency, preflight, publish, discard, and `storefront_pages` audit entries) in `frontend/src/lib/demo-storage.ts`
- [X] T015 Add dedicated sidebar navigation entry **"Páginas"** (`/admin/pages`, `activeNav="pages"`) separate from **"Storefront"** in `frontend/src/layouts/AdminLayout.astro` and scaffold workspace markup/styles in `frontend/src/pages/admin/pages.astro` (5 page tabs + dedicated `Derecho de Retracto (#retracto)` shortcut, 3-state status indicators, 4 UI states `loading`/`success`/`empty`/`error`, WCAG 2.1 AA `44×44 px` controls, and modals: Preview Claro/Oscuro, Preflight Audit, Discard Confirmation, Unsaved Changes, Concurrency Conflict, `#cuidados` Warning)
- [X] T016 Implement shared admin state/UX modules: 3-state editorial store + per-operator session recovery (`zaven:pages:recovery:{email}` with cross-account/logout purge) in `frontend/src/scripts/pages/state.ts`, guided non-technical rich-text toolbar (`**negrita**`, `` `código` ``, link modal with live destination validation) in `frontend/src/scripts/pages/rich-text-toolbar.ts`, and Light/Dark structured draft preview shell in `frontend/src/scripts/pages/preview.ts`

**Checkpoint**: Base de datos migrada con 0 drift, API admin/pública, parser anti-XSS, Modo Demo y estructura `/admin/pages` listos; las historias de usuario pueden desarrollarse en orden de prioridad o en paralelo.

---

## Phase 3: User Story 1 — Gestión Dinámica de la Página Nosotros y Flujo Seguro de Publicación (Priority: P1) 🎯 MVP

**Goal**: Administrar de extremo a extremo la página **Nosotros** (`/nosotros`) con flujo completo de 3 estados (`Publicado`, `Cambios locales sin guardar`, `Borrador pendiente de publicar`), vista previa en claro/oscuro, verificación previa, descarte y reflejo en vivo sin modificar código fuente.

**Independent Test**: Editar encabezado, párrafos con negrita, tarjeta destacada `240g`, pilares éticos (crear/reordenar/eliminar manteniendo mín. 1), cita y CTA en `/admin/pages`, previsualizar en claro/oscuro, guardar borrador (confirmando `/nosotros` intacta), publicar (confirmando actualización inmediata en `/nosotros` con numeración `01..0N` y diseño intacto), y descartar un borrador posterior.

### Tests para User Story 1 (TDD — RED primero) ⚠️

- [X] T017 [P] [US1] Write failing backend integration tests in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py` covering `nosotros` CRUD (`seo` 100/220, `hero` 40/100/350, `story.paragraphs` 1..6 × 600 with `bold_only`, `feature_card` 20/50/200, `ethics.pillars` 1..6 × 60/350, `manifesto` 320/80, `cta` primary + conditional secondary), draft→preflight→publish flow, auto-return to `has_pending_draft=false` when draft equals published, and discard
- [X] T018 [P] [US1] Write failing frontend tests in `frontend/src/scripts/pages/pages.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` covering `nosotros` CRUD controls, 3-state transitions, ≥90% character-limit warning, Light/Dark preview rendering, auto-save draft before publish, discard modal, and `/nosotros` live hydration preserving Astro CSS scope (`data-astro-cid-*`)

### Implementación para User Story 1

- [X] T019 [US1] Implement `nosotros` editor renderer and structured Light/Dark preview in `frontend/src/scripts/pages/render.ts` and `frontend/src/scripts/pages/preview.ts` (SEO, hero, story paragraphs CRUD + reorder with `bold_only` toolbar, feature card, ethics pillars CRUD + reorder with automatic `01..06` badges, manifesto, primary + optional secondary CTA, live character counters with ≥90% alert)
- [X] T020 [US1] Implement core `/admin/pages` lifecycle controller (`loadStorefrontPages`, tab switching with unsaved-changes guard, `saveDraft`, `openDraftPreview`, `openPreflightAndPublish` with auto-save of unsaved local edits, `discardDraft`, `nosotros` listeners, and cross-tab `zaven:pages:published_at` notification) in `frontend/src/scripts/pages/init.ts` and entry point `frontend/src/scripts/pages/index.ts`
- [X] T021 [US1] Implement `applyAboutPageContent` and `initPublicPageLiveSync` (`cache: 'no-store'`, `DemoStorage` support, Astro scope stamping, `renderSafeRichTextToFragment` zero-`innerHTML`) in `frontend/src/lib/pages-hydrator.ts`
- [X] T022 [US1] Update `frontend/src/pages/nosotros.astro` to fetch published `nosotros` content at SSG build with fallback to `INITIAL_PAGES_CONTENT.nosotros`, render bold-safe story paragraphs, replace nested `<main id="main-content">` with `<div class="about-page">`, and initialize `initPublicPageLiveSync('nosotros')`

**Checkpoint**: MVP completo y verificable de extremo a extremo para `/nosotros` + arquitectura editorial de 3 estados en `/admin/pages`.

---

## Phase 4: User Story 2 — Gestión Dinámica de Canales Oficiales en la Página Contacto y Propagación Global de WhatsApp (Priority: P1)

**Goal**: Administrar todos los canales de **Contacto** (`/contacto`) y propagar dinámicamente el número oficial de WhatsApp publicado hacia **Contacto**, **Preguntas Frecuentes** y los botones de compra asistida en **fichas de producto** del catálogo (`SC-004`).

**Independent Test**: Actualizar número móvil colombiano oficial de WhatsApp, horario, mensaje precargado, canales secundarios de correo (crear/editar/reordenar/eliminar mín. 1) y tarjeta `Origen de la Marca` en `/admin/pages`, verificar el aviso discreto sobre menciones telefónicas en prosa legal, publicar y comprobar que `/contacto`, `/preguntas-frecuentes` y `/productos/camiseta-totem` enlazan automáticamente al nuevo número normalizado `573XXXXXXXXX`.

### Tests para User Story 2 (TDD — RED primero) ⚠️

- [X] T023 [P] [US2] Write failing backend integration tests in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py` covering `contacto` validations (Colombian mobile starting with `3`, 10 digits or `+57`, max 20 chars, derived `phone_e164`, email max 254, separate label 40 / value 120 limits, `secondary_channels` 1..6, conditional `shortcut_destination` and `info_card`) and `official_whatsapp_phone` propagation on `GET /v1/pages` and `GET /v1/pages/{page_key}`
- [X] T024 [P] [US2] Write failing frontend tests in `frontend/src/lib/whatsapp-sync.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` validating aligned `DEFAULT_ZAVEN_PHONE = '573009876543'`, live propagation of `official_whatsapp_phone` to `/contacto`, `/preguntas-frecuentes`, and `VariantSelector.astro`, and legal-prose reminder banner when changing official phone

### Implementación para User Story 2

- [X] T025 [US2] Update `frontend/src/lib/whatsapp.ts` (`DEFAULT_ZAVEN_PHONE = '573009876543'`, strict Colombian mobile normalization starting with `3`), align default-phone assertion in `frontend/src/tests/product-detail.test.ts` (L42) to `'573009876543'`, and create `frontend/src/lib/whatsapp-sync.ts` (`getOfficialWhatsAppPhone`, `syncOfficialWhatsAppPhone`, `WHATSAPP_PHONE_UPDATED_EVENT`, cross-tab `storage` subscription, Demo Mode support)
- [X] T026 [US2] Implement `contacto` editor renderer, preview, client-side validation feedback, and event listeners (including discreet reminder banner when official phone changes noting legal-prose phone mentions are independent) in `frontend/src/scripts/pages/render.ts`, `frontend/src/scripts/pages/preview.ts`, and `frontend/src/scripts/pages/init.ts`
- [X] T027 [US2] Implement `applyContactPageContent` in `frontend/src/lib/pages-hydrator.ts` and update `frontend/src/pages/contacto.astro` to fetch published `contacto` at SSG with fallback, build live `wa.me` link from `whatsapp.phone_e164` + `prefilled_message`, replace nested `<main id="main-content">` with `<div class="contact-page">`, and bind `initPublicPageLiveSync('contacto')`
- [X] T028 [US2] Update `frontend/src/components/public/VariantSelector.astro` and `frontend/src/pages/productos/[slug].astro` to consume `syncOfficialWhatsAppPhone()` / `getOfficialWhatsAppPhone()` and refresh `#btn-whatsapp-action` `href` dynamically on load, variant change, and `zaven:whatsapp-phone-updated` while preserving product name, SKU, color, and size context

**Checkpoint**: `/contacto` 100% administrable y número oficial de WhatsApp unificado en todo el Storefront sin discrepancias comerciales.

---

## Phase 5: User Story 3 — Gestión Dinámica del Centro de Ayuda en Preguntas Frecuentes (Priority: P1)

**Goal**: Administrar independientemente de la portada `/` el centro de ayuda categorizado de **Preguntas Frecuentes** (`/preguntas-frecuentes`) con CRUD de categorías y preguntas, reasignación entre categorías, advertencia modal al alterar `#cuidados`, sincronización de `FAQPage` JSON-LD (solo publicado) y botón WhatsApp vinculado al número oficial.

**Independent Test**: Crear categoría con ancla, añadir/reordenar preguntas y reasignar una pregunta a otra categoría, intentar modificar el ancla `cuidados` verificando modal de advertencia por enlace del pie de página, publicar y comprobar acordeones, desplazamiento limpio a `/preguntas-frecuentes#cuidados`, JSON-LD `FAQPage` sin borradores e independencia total de la sección FAQ en `/`.

### Tests para User Story 3 (TDD — RED primero) ⚠️

- [X] T029 [P] [US3] Write failing backend integration tests in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py` for `preguntas_frecuentes` CRUD (`categories` 1..15 × name 80 + optional unique safe `anchor_id` 2..50, `items` 1..30 × question 200 / answer 1200, empty category rejection `422`, CTA fields, and non-interference with `zaven.storefront_settings` `faq`)
- [X] T030 [P] [US3] Write failing frontend tests in `frontend/src/scripts/pages/pages.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` covering two-level FAQ CRUD, cross-category question reassignment (blocking leaving origin category empty on publish), `#cuidados` warning/confirmation modal, `FAQPage` JSON-LD sync (published/fallback only, zero drafts), WhatsApp CTA phone sync, and post-hydration `#cuidados` scroll

### Implementación para User Story 3

- [X] T031 [US3] Implement `preguntas_frecuentes` two-level CRUD editor, category/question reorder controls, cross-category question reassignment selector, `#cuidados` alteration/deletion warning modal confirmation, and structured Light/Dark preview in `frontend/src/scripts/pages/render.ts`, `frontend/src/scripts/pages/preview.ts`, and `frontend/src/scripts/pages/init.ts`
- [X] T032 [US3] Implement `applyFaqPageContent`, `buildFaqPageSchema` JSON-LD synchronization (exact published order or institutional fallback, zero drafts), and `scrollToActiveHash` helper in `frontend/src/lib/pages-hydrator.ts`
- [X] T033 [US3] Update `frontend/src/pages/preguntas-frecuentes.astro` to fetch published `preguntas_frecuentes` and `official_whatsapp_phone` at SSG with fallback, emit `id={cat.anchor_id || undefined}` (fixing `#cuidados`), pass `FAQPage` `schemaData` to `PublicLayout`, replace nested `<main id="main-content">` with `<div class="faq-page">`, and bind `initPublicPageLiveSync('preguntas_frecuentes')`

**Checkpoint**: `/preguntas-frecuentes` y `/preguntas-frecuentes#cuidados` completamente dinámicos, accesibles y sincronizados con SEO `FAQPage` y WhatsApp oficial.

---

## Phase 6: User Story 4 — Gestión Dinámica de Términos y Condiciones y Sección Protegida de Derecho de Retracto (Priority: P1)

**Goal**: Administrar **Términos y Condiciones** (`/terminos-y-condiciones`) con fecha calendario `AAAA-MM-DD`, numeración secuencial automática, aviso de referencias internas y protección inquebrantable de **Derecho de Retracto** (`/terminos-y-condiciones#retracto`) como sección integrada única con acceso directo desde `/admin/pages`.

**Independent Test**: Usar el acceso directo **"Derecho de Retracto (#retracto)"** en `/admin/pages`, editar sus párrafos y lista de condiciones, verificar imposibilidad de eliminarla o alterar su ancla `retracto` (en UI, API y motor PostgreSQL), reordenar otra cláusula verificando aviso de referencias internas, cambiar la fecha calendario, publicar y abrir `/terminos-y-condiciones#retracto` confirmando desplazamiento directo, fecha en español y numeración correlativa `1.`, `2.`, ....

### Tests para User Story 4 (TDD — RED primero) ⚠️

- [X] T034 [P] [US4] Write failing backend integration tests in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py` verifying triple-layer `#retracto` protection (`422 protected_section_violation` on deletion, anchor change, duplicate `retracto`, `is_protected=false`, or empty retracto clause; plus direct PostgreSQL `ck_storefront_pages_retracto_protected` enforcement including non-boolean `is_protected`), ISO date validation (`YYYY-MM-DD`, rejecting `2026-02-30`), legal rich-text validation (`bold`, `code`, `safe links`), and clause CRUD `1..25`
- [X] T035 [P] [US4] Write failing frontend tests in `frontend/src/scripts/pages/pages.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` covering **"Derecho de Retracto (#retracto)"** shortcut focusing the single-source clause inside `terminos_y_condiciones`, locked anchor + absent delete button, renumbering cross-reference warning notice, Spanish date formatting (`30 de octubre de 2026`), legal rich-text rendering, and `/terminos-y-condiciones#retracto` fragment scroll

### Implementación para User Story 4

- [X] T036 [US4] Implement reusable legal document editor & Light/Dark preview (`header.last_updated_date` `<input type="date">`, clauses CRUD `1..25` with automatic `1.`, `2.` numbering, paragraphs `0..15` × `1..1500` & items `0..20` × label `0..80`/content `1..1000` with `legal` rich-text toolbar, renumbering cross-reference notice banner, protected `#retracto` lock badge/readonly anchor/no-delete button, and **"Derecho de Retracto (#retracto)"** shortcut focus handler) in `frontend/src/scripts/pages/render.ts`, `frontend/src/scripts/pages/preview.ts`, and `frontend/src/scripts/pages/init.ts`
- [X] T037 [US4] Implement `applyLegalPageContent` (automatic `1.`, `2.` numbering, `id={section.anchor_id}`, `formatLegalDateEs`, `renderSafeRichTextToFragment` zero-`innerHTML`, post-hydration `#retracto` hash scroll) in `frontend/src/lib/pages-hydrator.ts`
- [X] T038 [US4] Update `frontend/src/pages/terminos-y-condiciones.astro` to fetch published `terminos_y_condiciones` at SSG with fallback, emit `id={section.anchor_id || undefined}` (fixing `#retracto`), format date in Spanish, render safe rich text (`<strong>`, `<code>`, `<a>`), replace nested `<main id="main-content">` with `<div class="legal-page">`, and bind `initPublicPageLiveSync('terminos_y_condiciones')`

**Checkpoint**: `/terminos-y-condiciones` y `/terminos-y-condiciones#retracto` 100% administrables, legalmente blindados y con única fuente de verdad.

---

## Phase 7: User Story 5 — Gestión Dinámica de Política de Privacidad (Priority: P2)

**Goal**: Administrar **Política de Privacidad** (`/politica-de-privacidad`) reutilizando el editor legal seguro con fecha estructurada, negrita, notación técnica en línea (`` `anonymize_ip: true` ``), enlaces `mailto:` y preservación de todos los enlaces entrantes desde formularios de consentimiento (Ley 1581).

**Independent Test**: Editar fecha calendario, modificar correo de privacidad con el botón guiado de enlace, añadir cláusula con párrafo + lista de ítems con etiqueta destacada y notación técnica, revisar vista previa claro/oscuro, publicar y comprobar `/politica-de-privacidad` desde el enlace de un formulario de suscripción.

### Tests para User Story 5 (TDD — RED primero) ⚠️

- [X] T039 [P] [US5] Write failing backend integration tests in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py` covering `politica_de_privacidad` CRUD (ISO date, clauses `1..25`, min 1 paragraph or item per clause, `legal` rich-text validation with inline code and `mailto:` links, rejecting `javascript:`/`http://` and reserved anchors)
- [X] T040 [P] [US5] Write failing frontend tests in `frontend/src/scripts/pages/pages.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` covering `politica_de_privacidad` editor, inline code + link toolbar insertion, Light/Dark preview, and `/politica-de-privacidad` live hydration

### Implementación para User Story 5

- [X] T041 [US5] Wire `politica_de_privacidad` tab to the shared legal document editor, `legal` rich-text toolbar, renumbering cross-reference notice, and Light/Dark preview in `frontend/src/scripts/pages/render.ts`, `frontend/src/scripts/pages/preview.ts`, and `frontend/src/scripts/pages/init.ts`
- [X] T042 [US5] Update `frontend/src/pages/politica-de-privacidad.astro` to fetch published `politica_de_privacidad` at SSG with fallback, format `last_updated_date` in Spanish, render safe rich text (`<strong>`, `<code>`, `<a>`) and dynamic clauses with automatic numbering, replace nested `<main id="main-content">` with `<div class="legal-page">`, and bind `initPublicPageLiveSync('politica_de_privacidad')`

**Checkpoint**: Las 5 páginas públicas y la sección `#retracto` son completamente dinámicas de extremo a extremo.

---

## Phase 8: User Story 6 — Control de Acceso, Auditoría, Concurrencia Optimista, Recuperación y Resiliencia (Priority: P2)

**Goal**: Certificar control de acceso administrativo, bitácora inmutable en `/admin/audit`, resolución segura de conflictos `409` en guardar/descartar/publicar, recuperación de sesión por operador con purga cruzada, aislamiento modular de fallos en Storefront y Modo Demostración completo.

**Independent Test**: Intentar acceso sin autenticación (`401`), provocar conflicto `409` en 2 pestañas verificando preservación local y confirmación de recarga, verificar eventos `storefront_pages` en `/admin/audit`, simular caducidad de sesión (mismo usuario vs. otro usuario), simular caída de API verificando respaldo institucional por página y probar flujo completo en Modo Demostración sin tráfico de red.

### Tests para User Story 6 (TDD — RED primero) ⚠️

- [X] T043 [P] [US6] Write failing backend security & governance integration tests in `backend/api/app/routers/admin/pages.test.py` verifying HTTP `401` for unauthenticated/revoked sessions, `Cache-Control: no-store` on `/admin/v1/pages`, HTTP `422` when `expected_revision_id`/`expected_revisions` is omitted and HTTP `409 concurrency_conflict` on stale revision across `save`, `discard`, and `publish`, immutable `audit.change_log` rows (`table_name='storefront_pages'`, `actor`, PostgreSQL columns `old_data`/`new_data` exposed as `old_values`/`new_values` via `/admin/v1/audit/events`), and zero draft/internal-ID leakage in `/v1/pages`
- [X] T044 [P] [US6] Write failing frontend tests in `frontend/src/scripts/pages/pages.test.ts` and `frontend/src/lib/pages-hydrator.test.ts` covering `409` concurrency modal (local edits preserved intact + explicit confirmation required to reload), `zaven:auth-expired` recovery for same operator + immediate purge on different account or logout, cross-tab `storage` + `bfcache` `pageshow` live sync, modular per-page fallback on network/corrupt payload error, and zero-network Demo Mode isolation

### Implementación para User Story 6

- [X] T045 [US6] Implement `409 concurrency_conflict` handler (keeping local edits visible without auto-discard and requiring explicit modal confirmation to reload server state) and per-operator `sessionStorage` recovery/purge (`zaven:auth-expired` listener, same-operator restore, cross-account/logout purge) in `frontend/src/scripts/pages/init.ts` and `frontend/src/scripts/pages/state.ts`
- [X] T046 [US6] Add `'storefront_pages'` human-readable table label (`"Páginas del Storefront"`) and filter option in `frontend/src/pages/admin/audit.astro` and `frontend/src/scripts/audit/render.ts`
- [X] T047 [US6] Harden modular per-page fallback isolation, `AbortSignal.timeout(8000)`, defensive payload validation, `storage` cross-tab sync (`zaven:pages:published_at` / `zaven:demo:storefront_pages`), and `pageshow` (`bfcache`) re-hydration in `frontend/src/lib/pages-hydrator.ts` and `frontend/src/lib/whatsapp-sync.ts`

**Checkpoint**: Seguridad, auditoría, concurrencia optimista, recuperación de sesión, respaldo modular y Modo Demostración verificados integralmente.

---

## Phase 9: Polish, OpenAPI Contract & Quality Gates (`QG-1`–`QG-7`)

**Purpose**: Sincronizar contrato OpenAPI, certificar accesibilidad WCAG 2.1 AA / multitema / responsive / estabilidad visual (`CLS < 0.05`), actualizar documentación técnica y ejecutar todas las compuertas de calidad (incluyendo 3 corridas consecutivas limpias `QG-7`) con evidencia literal.

- [X] T048 [P] Regenerate `backend/api/openapi.json` via `python backend/api/scripts/export_openapi.py` and validate contract parity with `python backend/api/scripts/export_openapi.py --check`
- [X] T049 [P] Audit and refine WCAG 2.1 AA compliance (contrast 4.5:1 / 3:1, `44×44 px` touch targets via `--min-touch-target`, `:focus-visible`, keyboard navigation), Dark/Light theme tokens, word-wrap overflow protection, responsive layouts (360 px, 768 px, 1280 px+), and visual stability (`CLS < 0.05`, pre-rendered SSG dimensions with no empty-container flash before hydration) in `frontend/src/pages/admin/pages.astro` and the 5 public pages (`nosotros.astro`, `contacto.astro`, `preguntas-frecuentes.astro`, `politica-de-privacidad.astro`, `terminos-y-condiciones.astro`)
- [X] T050 [P] Update technical documentation (`README.md` and `AGENT.md`) to document migration `0014_storefront_pages`, `/admin/v1/pages`, `/v1/pages`, and `/admin/pages` (`QG-6`)
- [X] T051 Execute full backend & database quality gates (`bash backend/scripts/check_drift.sh`, full `pytest` suite including `pages.test.py` and `page_validators.test.py`, **3 consecutive clean runs** of the security/property suite `page_validators.test.py` per `QG-7`, and `pyright backend/api`) verifying 100% green (`QG-2`, `QG-3`, `QG-4`, `QG-7`)
- [X] T052 Execute full frontend quality gates (`npm test --prefix frontend`, **3 consecutive clean runs** of `safe-rich-text.test.ts` anti-XSS `fast-check` suite per `QG-7`, `npx --prefix frontend astro check`, `npm run build --prefix frontend`) and run all end-to-end validation scenarios including `CLS < 0.05` check from `specs/034-storefront-pages-cms/quickstart.md` verifying 0 regressions (`QG-1`, `QG-2`, `QG-3`, `QG-5`, `QG-7`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup — `T001`–`T005`)**: Sin dependencias; `T003` aplica migración y actualiza `expected_schema.json` antes de Phase 2/3.
- **Phase 2 (Foundational — `T006`–`T016`)**: Depende de Phase 1; **BLOQUEA** todas las historias de usuario (`US1`–`US6`).
- **Phase 3 (`US1` — `T017`–`T022`)**: Depende de Phase 2. Entregable MVP autónomo.
- **Phase 4 (`US2` — `T023`–`T028`)**: Depende de Phase 2 (y usa `init.ts`/`pages-hydrator.ts` base de `US1` o puede integrarse incrementalmente).
- **Phase 5 (`US3` — `T029`–`T033`)**: Depende de Phase 2 y consume `whatsapp-sync.ts` de `US2` (`T025`) para el botón de WhatsApp en FAQ.
- **Phase 6 (`US4` — `T034`–`T038`)**: Depende de Phase 2 (crea el editor y renderizador legal compartido).
- **Phase 7 (`US5` — `T039`–`T042`)**: Depende de `US4` (`T036`, `T037`) para reutilizar sin duplicación el editor y renderizador legal.
- **Phase 8 (`US6` — `T043`–`T047`)**: Depende de Phase 2 y consolida concurrencia, sesión, auditoría y resiliencia sobre las 5 páginas.
- **Phase 9 (Polish — `T048`–`T052`)**: Depende de la finalización de todas las historias de usuario.

### Parallel Execution Examples

```bash
# Phase 1 — En paralelo tras crear T001:
Task T002: backend/db/migrations/0014_storefront_pages.down.sql
Task T004: frontend/src/types/pages.ts & frontend/src/types/api.ts
Task T005: frontend/src/lib/pages-seeds.ts

# Phase 2 — TDD RED en paralelo (Backend + Frontend):
Task T006: backend/api/app/services/page_validators.test.py
Task T007: frontend/src/lib/safe-rich-text.test.ts

# Phase 3 (US1) — Pruebas RED en paralelo antes de implementar:
Task T017: backend/api/app/routers/admin/pages.test.py & public/pages.test.py (nosotros)
Task T018: frontend/src/scripts/pages/pages.test.ts & frontend/src/lib/pages-hydrator.test.ts (nosotros)

# Phase 9 (Polish) — Tareas independientes en paralelo antes de gates finales:
Task T048: backend/api/openapi.json
Task T049: Auditoría WCAG 2.1 AA / multitema / responsive / CLS < 0.05
Task T050: README.md & AGENT.md
```

---

## Implementation Strategy

### MVP First (Phase 1 + Phase 2 + User Story 1)
1. Completar **Phase 1** (`T001`–`T005`, incluyendo `migrate.sh` y `check_drift.sh --update`) y **Phase 2** (`T006`–`T016`) verificando pruebas de validadores y parser anti-XSS en verde.
2. Completar **Phase 3 (`US1` — Nosotros)** (`T017`–`T022`) y validar de extremo a extremo el ciclo completo de 3 estados, vista previa claro/oscuro, preflight, publicación, descarte e hidratación en `/nosotros`.

### Incremental Delivery (P1 → P2 → Polish)
3. Añadir **Phase 4 (`US2` — Contacto + WhatsApp global)** (`T023`–`T028`) y validar sincronización en `/contacto` y `/productos/[slug]`.
4. Añadir **Phase 5 (`US3` — Preguntas Frecuentes + `#cuidados` + `FAQPage`)** (`T029`–`T033`).
5. Añadir **Phase 6 (`US4` — Términos y Condiciones + `#retracto`)** (`T034`–`T038`) y **Phase 7 (`US5` — Política de Privacidad)** (`T039`–`T042`).
6. Consolidar **Phase 8 (`US6` — Seguridad, Auditoría, Concurrencia y Resiliencia)** (`T043`–`T047`) y cerrar con **Phase 9 (`T048`–`T052`)** ejecutando todas las compuertas constitucionales `QG-1`–`QG-7` (incluyendo 3 corridas consecutivas).

---

## Notes

- Toda tarea TDD (`T006`, `T007`, `T017`, `T018`, `T023`, `T024`, `T029`, `T030`, `T034`, `T035`, `T039`, `T040`, `T043`, `T044`) debe ejecutarse primero en rojo antes de implementar el código productivo.
- Cero placeholders `?` o `cursor.lastrowid` en consultas SQL; usar exclusivamente `%s` y `RETURNING`.
- Cero `innerHTML` sobre contenido administrado en Storefront o Vista Previa del backoffice.
- Detenerse en cada **Checkpoint** de historia para verificar independencia y cero regresiones.


---

## Phase 10: Convergence

- [X] T053 CRITICAL: Apply migration `0014_storefront_pages.up.sql` against live PostgreSQL 16 (`bash backend/scripts/migrate.sh up`), regenerate `backend/db/audit/expected_schema.json` (`bash backend/scripts/check_drift.sh --update`), confirm zero drift (`bash backend/scripts/check_drift.sh`), and execute all 6 real-PostgreSQL integration tests (`test_pg_*` in `backend/api/app/routers/admin/pages.test.py` and `backend/api/app/routers/public/pages.test.py`) with 100% pass rate per Constitution QG-4, Constitution II, plan: expected_schema.json (missing)
- [X] T054 Add `pageshow` (`ev.persisted`) bfcache re-synchronization listener calling `syncOfficialWhatsAppPhone(true)` in `frontend/src/lib/whatsapp-sync.ts` so `/productos/[slug]` refreshes `#btn-whatsapp-action` after browser history navigation, and add Vitest regression test in `frontend/src/lib/whatsapp-sync.test.ts` per FR-014, SC-004 (partial)
- [X] T055 Execute all live browser E2E, WCAG 2.1 AA responsive/multitheme (360 px, 768 px, 1280 px+, Light/Dark), and DevTools `CLS < 0.05` verification scenarios from `specs/034-storefront-pages-cms/quickstart.md` across `/admin/pages` and the 5 public Storefront pages, recording literal empirical evidence per SC-007, SC-010, Constitution II (partial)
- [X] T056 Expand `DemoStorage.validateDemoPagePayload` in `frontend/src/lib/demo-storage.ts` for full validation parity in Demo Mode (`nosotros` bounds/required fields/safe CTA destinations, `contacto` safe `shortcut_destination` and conditional `info_card`, legal ISO calendar date `YYYY-MM-DD`, non-empty clauses, and closed-grammar link destinations) with Vitest coverage in `frontend/src/scripts/pages/pages.test.ts` per FR-012, FR-014 (partial)
- [X] T057 Add WAI-ARIA tablist keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), intercept `#admin-sidebar a.nav-item` clicks with `#modal-pages-unsaved` when `hasUnsavedChanges()` is true, and eliminate the `ts(6385)` deprecation warning on `beforeunload` in `frontend/src/scripts/pages/init.ts` per FR-001, FR-003, FR-014 (partial)
