# Technical Research & Root Cause Resolution: 011-fix-ficha-tecnica-auditoria

**Feature**: Corrección y Resiliencia en Ficha Técnica y Auditoría de Prendas
**Branch**: `011-fix-ficha-tecnica-auditoria`
**Date**: 2026-10-30

---

## 1. Executive Summary & Diagnostic Evidence

During garment registration in the ZAVEN Backoffice, registering a new item (e.g., code `PRU`) caused an automatic redirection to `/admin/products/detail?code=PRU`. However, instead of displaying the garment data, the UI rendered a controlled error box:
```text
Prenda no encontrada: La prenda con código PRU no fue encontrada en el catálogo.
```
Furthermore, clicking on "AUDITAR PUBLICACIÓN" prompted a browser alert:
```text
localhost:4321 dice: Error al consultar los datos de la prenda.
```

### Forensic Root Cause Discovery
Inspection of the running Docker container logs (`zaven-api-1`) revealed:
```text
INFO: 172.20.0.1:55286 - "GET /admin/v1/products/PRU HTTP/1.1" 200 OK
INFO: 172.20.0.1:55302 - "GET /admin/v1/size-charts HTTP/1.1" 405 Method Not Allowed
```
1. **The product query SUCCEEDED (200 OK)**: The garment was inserted into PostgreSQL (`zaven.products`) and returned accurately by `GET /admin/v1/products/PRU`.
2. **Missing Backend Endpoint (`405 Method Not Allowed`)**: In `backend/api/app/routers/admin/catalog.py`, size charts had only `POST /size-charts`, `GET /size-charts/{chart_id}`, and `PUT /size-charts/{chart_id}/measurements`. There was **no route defined for `GET /admin/v1/size-charts`**.
3. **Cascading Failure in Frontend `Promise.all`**:
   In both `product-detail.ts` and `publish.ts`, screen initialization was wrapped in:
   ```typescript
   const [product, collections, charts] = await Promise.all([
     api.getProductByCode(currentCode),
     api.getCollections(),
     api.getSizeCharts()
   ]);
   ```
   When `api.getSizeCharts()` received HTTP 405 from FastAPI, the entire `Promise.all` rejected.
4. **Indiscriminate Error Masking**:
   - In `product-detail.ts`, the catch block called `renderNotFoundState(currentCode)`, assuming any error was a 404 "Prenda no encontrada", thereby falsely claiming the newly created product did not exist.
   - In `publish.ts`, the catch block called `alert('Error al consultar los datos de la prenda.')`, blocking the thread with a native modal dialog.
5. **Static Route Parameter Binding Gap**:
   In `detail.astro`, the button "Auditar Publicación" had a fallback `href="/admin/products/publish"`. Because the page initialization crashed in `Promise.all` before `renderHeader()` ran, the button's href was never dynamically updated with `?code=PRU`.

---

## 2. Research Decisions & Design Patterns

### Decision 1: Backend Endpoint Implementation (`GET /admin/v1/size-charts`)
- **Decision**: Implement `GET /admin/v1/size-charts` in `backend/api/app/routers/admin/catalog.py` returning `list[AdminSizeChartOut]`.
- **Rationale**:
  - The frontend client `api.getSizeCharts()` expects this endpoint.
  - The schema `AdminSizeChartOut` already exists in `schemas_admin.py` with `id`, `name`, `tolerance_cm`, `notes`, and `measurements: list[MeasurementOut]`.
  - Conforms to REST conventions and provides complete size chart data for garment specification.
- **Alternatives Considered**:
  - *Make size charts optional and omit backend endpoint*: Rejected. Operators must be able to assign size charts to garments in the backoffice.
  - *Fetch size charts one-by-one by ID*: Rejected. When creating or configuring a garment, the system does not know which size chart ID the user will pick; it needs the full list for the dropdown selector.

### Decision 2: Decoupled & Resilient Loading in Frontend (`Promise.allSettled` / Granular Handlers)
- **Decision**: Decouple the primary product fetch from auxiliary catalog lookups in `product-detail.ts` and `publish.ts`.
- **Rationale**:
  - `api.getProductByCode(code)` is the core entity requirement. If it succeeds, the product sheet MUST render.
  - Auxiliary requests (`api.getCollections()`, `api.getSizeCharts()`) should be loaded concurrently, but failure in an auxiliary request must not abort the rendering of the garment.
  - If `api.getSizeCharts()` fails, the UI should gracefully degrade the size charts dropdown (e.g., show an inline warning or retry in the "Guía de Tallas" tab), without hiding the whole product sheet.
- **Alternatives Considered**:
  - *Keep `Promise.all` with a single try-catch*: Rejected. A single failure in any secondary service would continue to break the entire screen.

### Decision 3: Error Classification & Elimination of False 404s
- **Decision**: Explicitly inspect the error code/status from `api.getProductByCode(code)`.
  - If error is `not_found` or HTTP 404: Render `renderNotFoundState(code)` ("Prenda no encontrada en el catálogo" + button to return to catalog).
  - If error is `network_error`, HTTP 405, 500, 502, 503: Render `renderServiceErrorState(code, error)` ("Error de comunicación con el servicio" + "Reintentar" button).
- **Rationale**: Operators must receive actionable and truthful diagnostics. Masking backend/network errors as "Prenda no encontrada" causes confusion and false bug reports.
- **Alternatives Considered**:
  - *Generic error message for all*: Rejected. Violates usability guidelines and specific acceptance criteria in Spec 011.

### Decision 4: Elimination of Native `window.alert()` in `publish.ts`
- **Decision**: Replace `alert(...)` in `publish.ts` with an inline error banner and controlled empty state.
- **Rationale**:
  - Conforms to Principle III of the ZAVEN Constitution (Clean Code, accessible UI) and Spec §SC-003.
  - Native alerts block the JavaScript thread and disrupt user experience.
  - If accessed without `code`, display a friendly empty card: "Selecciona una prenda para auditar" with a direct link to the catalog.
- **Alternatives Considered**:
  - *Use Toast notifications*: Toast notifications can be dismissed or missed; an inline persistent banner in the card is clearer for critical blocking states.

### Decision 5: Dynamic Binding of "Auditar Publicación"
- **Decision**:
  - In `product-detail.ts`, immediately upon resolving `currentCode` (step 1 of `loadProductData`), set `publishBtn.href = /admin/products/publish?code=${encodeURIComponent(currentCode)}`.
  - In `detail.astro`, set an accessible default state with `id="btn-publish-flow"`.
- **Rationale**: Even if network calls take time or fail, the action button retains the correct URL context corresponding to the code parsed from the query string.
- **Alternatives Considered**:
  - *Rely only on `renderHeader()`*: Rejected. If `loadProductData()` encounters an error or delay, the link remains broken.

### Decision 6: API Client Method Route Consistency for Variants & Media
- **Decision**:
  - Ensure `api.getVariants(productId?: number, productCode?: string)`, `api.addMedia(code: string, ...)`, and related methods route to `/admin/v1/products/{code}/variants` and `/admin/v1/products/{code}/media` to match FastAPI routing.
- **Rationale**: Backend routes use `{code}` as path parameter (`@router.get("/products/{code}/variants")`). Aligning frontend method signatures prevents future 404/422 issues when managing variants or images.
- **Alternatives Considered**:
  - *Keep numeric ID in frontend and lookup code*: Unreliable because `ProductOut` from backend does not expose internal numeric `id`.

---

## 3. Best Practices & Constitution Compliance

1. **Principle I (Database Authority)**:
   - Size charts table `zaven.size_charts` and measurements `zaven.size_chart_measurements` are queried via Postgres with explicit sorting (`ORDER BY sort_order`).
2. **Principle II (Test-First & Evidence)**:
   - Backend tests: Add `test_list_size_charts` in `backend/api/app/routers/admin/catalog.test.py` and run pytest.
   - Frontend tests: Add unit tests in `product-detail.test.ts` and `publish.test.ts` validating error differentiation and non-blocking states.
   - Contract test: Regenerate `backend/api/openapi.json` via `python scripts/export_openapi.py` so `test_committed_openapi_is_current` passes.
3. **Principle III (Clean Code & SOLID)**:
   - Proper typing with Pydantic models in FastAPI and TypeScript strict types in Astro.
   - Spanish user messages and clean error encapsulation.
4. **Principle V (PostgreSQL Standards & Centralization)**:
   - Database operations in FastAPI use `async with db.admin(actor.audit_name) as conn:` and `fetch_all(conn, ...)`.
