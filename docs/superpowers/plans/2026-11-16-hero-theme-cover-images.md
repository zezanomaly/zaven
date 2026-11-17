# Plan de Implementación: Portada por Tema en Módulo HERO (Storefront CMS)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Habilitar la gestión independiente de imágenes de portada para modo claro (`cover_image_light`) y modo oscuro (`cover_image_dark`) en el módulo HERO del Storefront CMS, manteniendo compatibilidad retroactiva con `cover_image`.

**Architecture:** En el backend, Pydantic amplía `HeroSettingsIn` con campos opcionales de tipo `MediaRef` y resolución canónica de fallback en `storefront_service.py`. En el CMS administrativo, se renderiza una cuadrícula bitemática de subida y URLs. En el Storefront público (`Hero.astro`), se implementan dos capas desacopladas con fundido cruzado CSS de 300 ms mediante selectores `html[data-theme]` garantizando CLS = 0.00.

**Tech Stack:** FastAPI, Pydantic v2, PostgreSQL (psycopg3 con `zaven_admin`/`zaven_web`), Astro 5, TypeScript, Tailwind/Vanilla CSS con `@layer components`, Vitest, Pytest, Playwright.

## Global Constraints
- Constitución ZAVEN §I: Integridad relacional en base de datos PostgreSQL, sin almacenar binarios en tablas.
- Constitución ZAVEN §III: Validación tipada Pydantic (`frozen=True`, `extra="forbid"`), sin uso de `any` no controlado.
- Constitución ZAVEN §IV / ADR-0007: Tipos MIME permitidos (`webp`, `avif`, `jpeg`, `png`), tamaño máximo $\le 10\text{ MB}$, validación anti-SSRF de URLs.
- Estabilidad Dimensional: CLS = 0.00 en conmutación de tema en la portada HERO.
- Compatibilidad Retroactiva: Si `cover_image_light` o `cover_image_dark` no están definidos, se hereda el valor canónico de `cover_image`.

---

### Task 1: Backend Pydantic Schemas y Servicio de Resolución

**Files:**
- Modify: `backend/api/app/schemas_admin.py`
- Modify: `backend/api/app/services/storefront_service.py`
- Test: `backend/api/tests/test_storefront_schemas.py`
- Test: `backend/api/tests/test_storefront_service.py`

**Interfaces:**
- Consumes: `MediaRef`, `HeroSettingsIn`, `resolve_public_hero()`
- Produces: `cover_image_light` y `cover_image_dark` en `HeroSettingsIn`; resolución determinista de fallback en `resolve_public_hero()`.

- [ ] **Step 1: Escribir tests unitarios en Pytest que fallen inicialmente (TDD)**
  En `backend/api/tests/test_storefront_schemas.py`:
  - `test_hero_settings_with_theme_covers`: Valida que `HeroSettingsIn` acepte `cover_image_light` y `cover_image_dark`.
  - `test_hero_settings_backward_compatibility`: Valida que `HeroSettingsIn` sea válido solo con `cover_image` (campos tema opcionales).
  En `backend/api/tests/test_storefront_service.py`:
  - `test_resolve_public_hero_fills_cover_fallbacks`: Valida que `resolve_public_hero` complete `cover_image_light` y `cover_image_dark` a partir de `cover_image` si son nulos.

- [ ] **Step 2: Ejecutar los tests para confirmar el fallo esperado**
  ```bash
  $env:PYTHONPATH="D:\PROYECTOS PYTHON\ZAVEN"; pytest backend/api/tests/test_storefront_schemas.py backend/api/tests/test_storefront_service.py -k "theme_covers or cover_fallbacks"
  ```

- [ ] **Step 3: Implementar los cambios en `schemas_admin.py` y `storefront_service.py`**
  - En `backend/api/app/schemas_admin.py`: Añadir `cover_image_light: MediaRef | None = None` y `cover_image_dark: MediaRef | None = None` a `HeroSettingsIn` con validador de sanitización.
  - En `backend/api/app/services/storefront_service.py`: En `resolve_public_hero()`, resolver `cover_image_light` y `cover_image_dark` con fallback a `cover_image`.

- [ ] **Step 4: Ejecutar los tests y verificar que pasen al 100%**
  ```bash
  $env:PYTHONPATH="D:\PROYECTOS PYTHON\ZAVEN"; pytest backend/api/tests/test_storefront_schemas.py backend/api/tests/test_storefront_service.py -v
  ```

---

### Task 2: Tipado Frontend y Persistencia en Demo Storage

**Files:**
- Modify: `frontend/src/types/storefront.ts`
- Modify: `frontend/src/lib/demo-storage.ts`
- Modify: `frontend/src/lib/demo-seeds.ts`
- Test: `frontend/src/tests/hero-cover-overhaul.test.ts`

**Interfaces:**
- Consumes: `HeroSectionPayload`, `DemoStorage`, `buildInitialStorefrontSettings`
- Produces: Tipos actualizados con `cover_image_light` y `cover_image_dark`; soporte en `DemoStorage` y semillas iniciales.

- [ ] **Step 1: Actualizar la interfaz TypeScript en `storefront.ts`**
  Añadir `cover_image_light?: ImageRef | string | null;` y `cover_image_dark?: ImageRef | string | null;` a `HeroSectionPayload`.

- [ ] **Step 2: Actualizar `demo-seeds.ts` y `demo-storage.ts`**
  - En `demo-seeds.ts`: Añadir `cover_image_light` y `cover_image_dark` en el payload inicial de `hero`.
  - En `demo-storage.ts`: En `getStorefrontContent()`, asegurar que `hero` exponga ambas variantes con fallback a `cover_image`.

- [ ] **Step 3: Crear test en Vitest para validar tipos y persistencia demo**
  Ejecutar:
  ```bash
  npm --prefix frontend test -- src/tests/hero-cover-overhaul.test.ts
  ```

---

### Task 3: Editor CMS Administrativo (UI y Manejo de Eventos)

**Files:**
- Modify: `frontend/src/scripts/storefront/render.ts`
- Modify: `frontend/src/scripts/storefront/init.ts`
- Test: `frontend/src/tests/storefront-cms.test.ts`

**Interfaces:**
- Consumes: `renderHeroEditor()`, `attachHeroListeners()`, `updateWorkingDraft()`
- Produces: Selector visual doble para portadas Light y Dark, con subida de archivo multimedia, entrada de URL y botón de restablecimiento.

- [ ] **Step 1: Escribir test en Vitest para la UI de portadas bitemáticas**
  Verificar que `renderHeroEditor()` genere los selectores de portada para `#upload-hero-cover-light` y `#upload-hero-cover-dark`.

- [ ] **Step 2: Reestructurar `renderHeroEditor()` en `render.ts`**
  Reemplazar el selector único de portada por la cuadrícula de 2 columnas con previsualización en relación 4:5 (140×175 px) sobre fondo claro y oscuro respectivamente.

- [ ] **Step 3: Implementar los controladores en `attachHeroListeners()` en `init.ts`**
  - Subida vía `api.uploadMedia()` para `cover_image_light` y `cover_image_dark`.
  - Eventos `oninput` y `onchange` para URL y texto alternativo accesible.
  - Sincronización automática de `cover_image` como fallback para garantizar integridad.

- [ ] **Step 4: Ejecutar tests de CMS en Vitest**
  ```bash
  npm --prefix frontend test -- src/tests/storefront-cms.test.ts
  ```

---

### Task 4: Componente Público `Hero.astro`, Estilos CSS y Sincronización Demo

**Files:**
- Modify: `frontend/src/components/public/Hero.astro`
- Modify: `frontend/src/styles/components/hero.css`
- Modify: `frontend/src/pages/index.astro`
- Test: `frontend/src/tests/storefront-theme.test.ts`
- Test: `frontend/src/tests/hero-cinematics.test.ts`

**Interfaces:**
- Consumes: `Hero.astro`, `hero.css`, `index.astro`
- Produces: Renderizado de `.hero-cover-layer--light` y `.hero-cover-layer--dark` con fundido cruzado CSS de 300 ms, cero CLS y sincronización en modo demo.

- [ ] **Step 1: Escribir test en Vitest para validar las capas de portada por tema**
  En `frontend/src/tests/storefront-theme.test.ts`: Comprobar que `Hero.astro` declara `.hero-cover-layer--light` y `.hero-cover-layer--dark`, y que `hero.css` define las reglas `html[data-theme="light"]` y `html[data-theme="dark"]` sin `:global()`.

- [ ] **Step 2: Actualizar `Hero.astro`**
  - Extraer `coverLight` y `coverDark` con fallback garantizado a `coverImage`.
  - Renderizar ambas capas dentro de `#hero-image-frame` con etiquetas `CloudinaryImage` y dimensiones explícitas (640×800 px, ratio 4:5).

- [ ] **Step 3: Actualizar `hero.css`**
  - Definir las clases `.hero-cover-layer`, `.hero-cover-layer--light` y `.hero-cover-layer--dark`.
  - Configurar opacidades 1/0 según `html[data-theme="light"]` y `html[data-theme="dark"]` con transición de 300 ms (0 ms ante `prefers-reduced-motion: reduce`).

- [ ] **Step 4: Actualizar `hydrateDemoStorefront()` en `index.astro`**
  Sincronizar las portadas claro y oscuro en el DOM si el modo demo está activo.

- [ ] **Step 5: Ejecutar tests de tema y cinemáticas**
  ```bash
  npm --prefix frontend test -- src/tests/storefront-theme.test.ts src/tests/hero-cinematics.test.ts
  ```

---

### Task 5: Validación Integral E2E y No Regresión

**Files:**
- Test: Toda la suite Pytest (`backend/api/tests/`)
- Test: Toda la suite Vitest (`frontend/`)
- Verification: Playwright Headless Browser en `http://localhost:4321/`

- [ ] **Step 1: Ejecutar suite completa de Pytest en backend**
  ```bash
  $env:PYTHONPATH="D:\PROYECTOS PYTHON\ZAVEN"; pytest backend/api/tests/test_storefront_schemas.py backend/api/tests/test_storefront_service.py backend/api/tests/test_svg_security.py -v
  ```

- [ ] **Step 2: Ejecutar suite completa de Vitest en frontend**
  ```bash
  npm --prefix frontend test
  ```

- [ ] **Step 3: Inspección visual y funcional en Playwright**
  - Navegar a `http://localhost:4321/`.
  - Verificar que en `dark` mode se renderice `.hero-cover-layer--dark` con `opacity: 1`.
  - Conmutar a `light` mode y verificar que `.hero-cover-layer--light` transicione a `opacity: 1`.
  - Validar que no existan errores de consola ni cambios no deseados en el layout (CLS = 0.00).
