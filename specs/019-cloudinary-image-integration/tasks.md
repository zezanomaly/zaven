---
description: "Task list for Cloudinary Storefront Image Integration & Delivery"
---

# Tasks: Cloudinary Storefront Image Integration & Delivery

**Input**: Design documents from `specs/019-cloudinary-image-integration/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [research.md](./research.md), [quickstart.md](./quickstart.md)  
**Tests**: Automated tests with `pytest` (backend) and `vitest` (frontend) following Constitution Principle II.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Every task includes the exact file path

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, environment validation, and Astro remote pattern configuration.

- [X] T001 [P] Verify Cloudinary configuration variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) and fail-fast validation in `backend/api/app/config.py`
- [X] T002 [P] Configure `image.remotePatterns` for `https://res.cloudinary.com/**` in `frontend/astro.config.mjs` and declare CSP directive `img-src 'self' data: https://res.cloudinary.com;` in `frontend/src/layouts/PublicLayout.astro`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core DTO schemas, TypeScript contracts, and shared components that MUST be complete before any user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 [P] Add `cover_public_url: str | None = None` to `ProductCardOut` and `public_url: str` to `MediaOut` in `backend/api/app/schemas_public.py`
- [X] T004 [P] Synchronize TypeScript interfaces `ProductCardOut` and `MediaOut` with backend contract in `frontend/src/types/storefront.ts`
- [X] T005 Implement canonical Cloudinary URL resolution helper with `f_auto,q_auto,w_<width>,c_limit` in `backend/api/app/routers/public/catalog.py`
- [X] T006 Implement reusable responsive image component with Tailwind CSS and aspect-ratio wrappers in `frontend/src/components/common/CloudinaryImage.astro`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel.

---

## Phase 3: User Story 1 - Visualización fluida y sin enlaces rotos en el catálogo público (Priority: P1) 🎯 MVP

**Goal**: Deliver seamless, responsive cover image rendering across home page and collection catalogs without 404 errors.

**Independent Test**: Navigate to `/` and `/colecciones`; every product card displays its real Cloudinary cover image preserving `aspect-[4/5]` without 404s.

### Tests for User Story 1

- [X] T007 [P] [US1] Write contract test verifying `cover_public_url` in `/v1/products` and `/v1/collections/{slug}/products` in `backend/api/tests/test_public_catalog_media.py`
- [X] T008 [P] [US1] Write Vitest component test for `ProductCard.astro` and `CloudinaryImage.astro` in `frontend/tests/cloudinary-image.test.ts`

### Implementation for User Story 1

- [X] T009 [US1] Update `search_products` and `products_of_collection` endpoints to populate `cover_public_url` using `%s` queries in `backend/api/app/routers/public/catalog.py`
- [X] T010 [US1] Refactor `frontend/src/components/public/ProductCard.astro` to use `<CloudinaryImage />` and eliminate hardcoded `demo` cloud name
- [X] T011 [US1] Verify and adjust product grid container classes (`aspect-[4/5]`) in `frontend/src/pages/index.astro`

**Checkpoint**: At this point, User Story 1 (MVP) is fully functional and testable independently.

---

## Phase 4: User Story 2 - Inspección detallada del arte en la ficha técnica de producto (Priority: P1)

**Goal**: Deliver high-resolution editorial photos, detail gallery, and accessible art zoom modal in the product detail view (`/productos/[slug]`).

**Independent Test**: Open `/productos/[slug]`; main image and print detail gallery render via canonical Cloudinary URLs, and zoom modal supports keyboard focus and `Escape`.

### Tests for User Story 2

- [X] T012 [P] [US2] Write contract test verifying `public_url` for gallery items in `/v1/products/{slug}` in `backend/api/tests/test_product_detail_media.py`
- [X] T013 [P] [US2] Write Vitest tests for PDP gallery rendering and keyboard accessibility in `frontend/tests/product-detail-media.test.ts`

### Implementation for User Story 2

- [X] T014 [US2] Update `product_detail` endpoint to populate `public_url` on all `media` items in `backend/api/app/routers/public/catalog.py`
- [X] T015 [US2] Refactor main image and gallery thumbnails in `frontend/src/pages/productos/[slug].astro` to consume canonical URLs via `<CloudinaryImage />`
- [X] T016 [US2] Implement keyboard accessibility (`Escape` key, focus trapping, `role="dialog"`, `aria-modal="true"`) in `frontend/src/components/public/ArtZoomModal.astro`
- [X] T017 [US2] Update `resolveMediaPublicUrl` in `frontend/src/scripts/product-detail.ts` to prioritize `item.public_url` over `localhost:8000/media`

**Checkpoint**: User Stories 1 AND 2 are both functional and testable independently.

---

## Phase 5: User Story 3 - Visualización resiliente y estados de respaldo ante contingencias (Priority: P2)

**Goal**: Provide elegant fallback states when assets are unassigned or when network/CDN requests fail.

**Independent Test**: Configure a product with `cover_storage_key: null` or simulate offline network; UI renders `/assets/prototipo_zaven.jpeg` within 100ms without layout shift.

### Tests for User Story 3

- [X] T018 [P] [US3] Write unit test verifying `onerror` fallback and null-asset safety in `frontend/tests/media-fallback.test.ts`

### Implementation for User Story 3

- [X] T019 [US3] Ensure null safety in `backend/api/app/routers/public/catalog.py` returning `cover_public_url: null` when `cover_storage_key` is null
- [X] T020 [US3] Implement client-side `onerror` fallback to `/assets/prototipo_zaven.jpeg` with non-blocking console diagnostic warning in `frontend/src/components/common/CloudinaryImage.astro`

**Checkpoint**: Resilient fallback verified across both backend and frontend layers.

---

## Phase 6: User Story 4 - Sincronización entre carga administrativa y visualización pública (Priority: P3)

**Goal**: Guarantee seamless transition from administrative upload to public display with strict credential isolation and database governance.

**Independent Test**: Upload an asset via backoffice, associate it as cover, and verify that public catalog reflects the canonical URL immediately without secret leakage.

### Tests for User Story 4

- [X] T021 [P] [US4] Write integration test verifying administrative upload to public catalog display in `backend/api/tests/test_admin_to_public_media.py`

### Implementation for User Story 4

- [X] T022 [US4] Enforce secret isolation ensuring `CLOUDINARY_API_SECRET` is never exposed in client bundles or public endpoints in `backend/api/app/config.py`
- [X] T023 [US4] Ensure administrative media persistence strictly uses `%s` placeholders and `RETURNING id` clauses via `backend/api/app/database_config.py`

**Checkpoint**: End-to-end media pipeline secured and aligned with PostgreSQL standards.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: SEO enhancement, caching headers, performance audit, and full quickstart validation.

- [X] T024 [P] Update OpenGraph (`og:image`), Twitter Card, and Schema.org JSON-LD to inject canonical Cloudinary URLs in `frontend/src/lib/seo.ts`
- [X] T025 [P] Add `Cache-Control: public, max-age=30` headers to public catalog endpoints in `backend/api/app/routers/public/catalog.py`
- [X] T026 Execute all 4 verification scenarios defined in `specs/019-cloudinary-image-integration/quickstart.md`
- [X] T027 Conduct zero-404 visual audit in browser across `/`, `/colecciones`, and `/productos/[slug]`

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    P1[Phase 1: Setup] --> P2[Phase 2: Foundational]
    P2 --> P3[Phase 3: US1 - Catálogo Público MVP]
    P2 --> P4[Phase 4: US2 - Ficha Técnica & Zoom]
    P2 --> P5[Phase 5: US3 - Resiliencia & Fallback]
    P2 --> P6[Phase 6: US4 - Sincronización & Seguridad]
    P3 --> P7[Phase 7: Polish & E2E Validation]
    P4 --> P7
    P5 --> P7
    P6 --> P7
```

### User Story Dependencies

- **User Story 1 (P1)**: Depends only on Foundational (Phase 2). Can be delivered as the initial MVP increment.
- **User Story 2 (P1)**: Depends on Foundational (Phase 2). Reuses `CloudinaryImage.astro` from Phase 2.
- **User Story 3 (P2)**: Extends `CloudinaryImage.astro` with `onerror` fallbacks and tests null-safety.
- **User Story 4 (P3)**: Validates backoffice-to-storefront persistence integrity and credential isolation.

### Parallel Opportunities

- **Setup Phase**: T001 (`config.py`) and T002 (`astro.config.mjs`) can run concurrently.
- **Foundational Phase**: T003 (`schemas_public.py`) and T004 (`storefront.ts`) can run concurrently.
- **User Story Tests**: T007, T008, T012, T013, T018, and T021 can be authored in parallel before implementation.
- **User Story Implementation**: Once Phase 2 is complete, US1 (T009-T011) and US2 (T014-T017) can be executed in parallel by different developers.

---

## Parallel Example: User Story 1

```bash
# Launch contract and component tests in parallel:
Task T007: "Write contract test verifying cover_public_url in backend/api/tests/test_public_catalog_media.py"
Task T008: "Write Vitest component test for ProductCard.astro in frontend/tests/cloudinary-image.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001, T002).
2. Complete Phase 2: Foundational (T003, T004, T005, T006).
3. Complete Phase 3: User Story 1 (T007, T008, T009, T010, T011).
4. **STOP and VALIDATE**: Verify that product cards on `/` and `/colecciones` render Cloudinary images without 404s.
5. Deploy MVP increment.

### Incremental Delivery

1. Setup + Foundational -> Core contract and `<CloudinaryImage />` ready.
2. User Story 1 -> Catálogo público reparado (MVP listo para clientes).
3. User Story 2 -> Ficha técnica `/productos/[slug]` y visor de arte en alta resolución.
4. User Story 3 -> Resiliencia y fallback transparente ante fallos de red.
5. User Story 4 -> Seguridad, gobierno de credenciales y auditoría PostgreSQL.
6. Polish -> Metadatos SEO (OpenGraph, Schema.org) y validación quickstart completa.
