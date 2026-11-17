# Tasks: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Input**: Design documents from `/specs/032-hero-theme-backgrounds/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (aprobado), `spec.md` (clarificado y validado), `research.md`, `data-model.md`, `contracts/`  
**Tests**: Obligatorias según Principio II de la Constitución de ZAVEN (Test-First & Verificación Empírica) y FR-012/SC-007.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias previas activas)
- **[Story]**: Historia de usuario a la que pertenece la tarea (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificación e inicialización de la infraestructura y activos compartidos.

- [X] T001 Inicializar estructura de directorios y provisionar o verificar la presencia de las imágenes estáticas WebP de respaldo en `frontend/public/images/hero/hero-bg-default-light.webp` y `frontend/public/images/hero/hero-bg-default-dark.webp`
- [X] T002 [P] Configurar módulo de utilidades de desinfección multimedia e inspección binaria en `backend/api/app/services/media_sanitizer.py`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Prerrequisitos bloqueantes que deben estar listos antes de implementar las historias de usuario.

**⚠️ CRITICAL**: Ninguna tarea de historia de usuario puede comenzar hasta completar esta fase.

- [X] T003 Definir modelo Pydantic `MediaRef` con campos `media_asset_id: int | None`, `url: str (max_length=2048)`, `alt_text: str | None (max_length=150)` y `is_decorative: bool = True` bajo `extra="forbid"` y `frozen=True` en `backend/api/app/schemas/storefront.py`
- [X] T004 [P] Implementar validaciones de seguridad multimedia ADR-0007 (formatos `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`, tamaño `<= 10 MB` = 10,485,760 bytes, dimensiones `<= 8192×8192 px` y área `<= 32 MP` = 33,554,432 px, desinfección estricta de SVG eliminando `<script>`, `on*`, `<foreignObject>` y rechazo categórico de archivos políglotas) en `backend/api/app/services/media_sanitizer.py`
- [X] T005 [P] Crear definiciones de tipos e interfaces TypeScript para el Storefront (`HeroContent` con `background_image_light: string` y `background_image_dark: string`) en `frontend/src/types/storefront.ts`

**Checkpoint**: Base técnica validada. Las historias de usuario pueden desarrollarse de forma desacoplada.

---

## Phase 3: User Story 1 - Configuración y Gestión de Fondos Diferenciados en Administración (Priority: P1) 🎯 MVP

**Goal**: Permitir al administrador configurar y guardar de forma independiente las imágenes de fondo del HERO para modo light y modo dark desde `/admin/storefront`, con subida local o selección de biblioteca, previsualización interactiva y persistencia atómica en el borrador de la sección `'hero'`.

**Independent Test**: Asignar una imagen para modo claro y otra para modo oscuro en `/admin/storefront`, guardar borrador, recargar la página y constatar que ambos campos conservan sus respectivas imágenes y estados.

### Tests for User Story 1 ⚠️
> **NOTE: Escribir las pruebas primero y certificar que fallen antes de implementar (TDD).**

- [X] T006 [P] [US1] Pruebas unitarias de validación y sanitización en `backend/api/tests/unit/test_hero_background_validation.py` verificando formatos permitidos, rechazo de archivos `> 10 MB`, rechazo de dimensiones `> 8192×8192 px / 32 MP`, stripping de código ejecutable en SVG y rechazo de políglotas
- [X] T007 [P] [US1] Pruebas de integración de la API administrativa en `backend/api/tests/integration/test_admin_hero_backgrounds.py` verificando endpoint `PUT /admin/v1/storefront/sections/hero`, persistencia atómica de `background_image_light` y `background_image_dark` en `zaven.storefront_settings`, y control de concurrencia optimista (`revision_id`)

### Implementation for User Story 1

- [X] T008 [US1] Extender el esquema de entrada `HeroSettingsIn` en `backend/api/app/schemas/storefront.py` incorporando `background_image_light: MediaRef | None = None` y `background_image_dark: MediaRef | None = None` con `extra="forbid"`
- [X] T009 [US1] Actualizar endpoint administrativo de actualización de borrador de sección Hero en `backend/api/app/routers/admin_storefront.py` integrando validación de `media_sanitizer.py` y persistencia en `zaven.storefront_settings`
- [X] T010 [P] [US1] Crear componente de selección y previsualización de fondos en `frontend/src/components/admin/HeroBackgroundSelector.astro` reutilizando directamente el diálogo existente `MediaModal.astro` para la biblioteca y previsualización de contrastes
- [X] T011 [US1] Integrar los dos campos independientes de fondo ("Imagen de Fondo Light" e "Imagen de Fondo Dark") con soporte de biblioteca y subida directa en la sección Hero de `frontend/src/pages/admin/storefront.astro`

**Checkpoint**: User Story 1 completa e independientemente funcional en el panel de administración.

---

## Phase 4: User Story 2 - Entrega Eficiente de Activos de Fondo al Storefront (Priority: P1)

**Goal**: La API pública del Storefront entrega concurrentemente en una única llamada HTTP (`GET /v1/storefront`) las URLs `background_image_light` y `background_image_dark`, inyectando automáticamente las URLs por defecto del sistema si no han sido configuradas.

**Independent Test**: Consultar `GET /v1/storefront` y verificar que la carga útil del Hero contiene siempre ambas URLs absolutas (`background_image_light` y `background_image_dark`) sin valores nulos, incluso con la configuración vacía.

### Tests for User Story 2 ⚠️

- [X] T012 [P] [US2] Pruebas de contrato OpenAPI en `backend/api/tests/contract/test_public_storefront_hero_contract.py` validando esquema `PublicHeroOut` y cabeceras de caché `Cache-Control: public, max-age=60, s-maxage=300`
- [X] T013 [P] [US2] Pruebas de integración de fallbacks en `backend/api/tests/integration/test_public_hero_fallbacks.py` verificando inyección de `/images/hero/hero-bg-default-light.webp` y `/images/hero/hero-bg-default-dark.webp` ante valores nulos o no configurados

### Implementation for User Story 2

- [X] T014 [US2] Extender el modelo de salida `PublicHeroOut` y la función `resolve_public_hero` en `backend/api/app/schemas/storefront.py` garantizando la inyección determinista de fallbacks por defecto
- [X] T015 [US2] Actualizar serialización y vista pública de la sección Hero en `backend/api/app/routers/public_storefront.py` para exponer concurrentemente ambas URLs en la respuesta JSON de `GET /v1/storefront`

**Checkpoint**: User Stories 1 y 2 integradas; backend y API pública entregan los fondos de forma completa y resiliente.

---

## Phase 5: User Story 3 - Renderizado Adaptativo y Conmutación Fluida en el Storefront (Priority: P1)

**Goal**: El Hero del storefront renderiza el fondo según el tema visual activo (`data-theme`), conmuta entre modo claro y oscuro con fundido cruzado (crossfade 300 ms) sin recargar la página, precarga activos, respeta `prefers-reduced-motion` (0 ms), asegura contraste WCAG AA (>= 4.5:1) mediante capa scrim y preserva estabilidad dimensional estricta (`CLS = 0.00`).

**Independent Test**: Navegar a la página de inicio, verificar que el fondo corresponde al tema activo, alternar repetidas veces entre modo claro y oscuro en el interruptor de tema y constatar conmutación suave sin recarga, cobertura completa (`cover`, `center`) y `CLS = 0.00`.

### Tests for User Story 3 ⚠️

- [X] T016 [P] [US3] Pruebas unitarias de componentes frontend en `frontend/src/tests/hero-background.test.ts` verificando la presencia de las dos capas de fondo, ajuste de estilos `cover`/`center`, opacidad 1/0 según `data-theme` y conmutación a 0 ms ante `prefers-reduced-motion: reduce`
- [X] T017 [P] [US3] Pruebas de accesibilidad visual y estabilidad en `frontend/src/tests/hero-layout-stability.test.ts` verificando ratio de contraste `>= 4.5:1` sobre la capa scrim y variación de diseño acumulada `CLS = 0.00`

### Implementation for User Story 3

- [X] T018 [US3] Actualizar el componente `frontend/src/components/home/Hero.astro` incorporando las dos capas de fondo superpuestas (`.hero__bg-layer--light` y `.hero__bg-layer--dark`) y la capa atenuadora `.hero__scrim-overlay`
- [X] T019 [P] [US3] Implementar reglas CSS modulares en `frontend/src/styles/components/hero.css` para el fundido cruzado (`transition: opacity 300ms ease; will-change: opacity;`), selectores `html[data-theme="light"]` / `html[data-theme="dark"]`, y directiva `@media (prefers-reduced-motion: reduce)` con `transition: none`
- [X] T020 [US3] Añadir directivas de precarga de activos (`<link rel="preload" as="image">`) para ambas variantes de fondo en el `<head>` de `frontend/src/pages/index.astro`

**Checkpoint**: Experiencia visual completa e interactiva en el Storefront, conmutación fluida y cero impacto en CLS.

---

## Phase 6: User Story 4 - Resiliencia Visual ante Fallas de Carga (Priority: P2)

**Goal**: Si la descarga de la imagen remota de fondo configurada falla (error 404, 500 o sin conexión), el Hero activa un respaldo visual elegante basado en tokens cromáticos del tema activo (`var(--surface-base)`), manteniendo intactos el layout y la legibilidad de textos y botones.

**Independent Test**: Simular bloqueo de red en DevTools para la URL de fondo y verificar que el Hero muestra el fondo semántico con textos 100% legibles sin desbordes ni pantallas blancas.

### Tests for User Story 4 ⚠️

- [X] T021 [P] [US4] Pruebas de resiliencia y degradación grácil en `frontend/src/tests/hero-fallback-resilience.test.ts` verificando activación de color de respaldo semántico ante fallo de carga de imagen

### Implementation for User Story 4

- [X] T022 [US4] Implementar mecanismo de respaldo visual ante fallo de carga (estilo de color de fondo base semántico subyacente y manejo de error) en `frontend/src/components/home/Hero.astro`
- [X] T023 [P] [US4] Declarar tokens semánticos de respaldo y gradientes estructurales de seguridad en `frontend/src/styles/components/hero.css`

**Checkpoint**: Las 4 historias de usuario operan de forma integral y resiliente.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación cruzada, suite de pruebas automatizadas y aseguramiento de calidad.

- [X] T024 [P] Ejecución completa de suites de pruebas automatizadas backend (`pytest`) y frontend (`npm test`), validando la compuerta de estabilidad de 3 corridas consecutivas sin fallos
- [X] T025 Ejecutar escenarios de prueba de extremo a extremo definidos en `specs/032-hero-theme-backgrounds/quickstart.md`
- [X] T026 [P] Documentar el funcionamiento del selector de fondos de tema en `docs/storefront-cms.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias previas - inicia de inmediato.
- **Foundational (Phase 2)**: Depende de Phase 1 - **BLOQUEA** todas las historias de usuario.
- **User Stories (Phase 3+)**: Dependen de Phase 2.
  - US1 (Admin): Puede implementarse primero (MVP).
  - US2 (API pública): Depende de US1 (modelos y esquemas de entrada/salida).
  - US3 (Storefront UI): Depende de US2 (consumo de payload público).
  - US4 (Resiliencia): Depende de US3 (capas de renderizado del Hero).
- **Polish (Phase 7)**: Depende de completar todas las historias de usuario requeridas.

### Parallel Opportunities

- `T002` [P] puede correr en paralelo con `T001`.
- `T004` [P] y `T005` [P] pueden ejecutarse en paralelo con `T003`.
- En US1: Pruebas `T006` [P] y `T007` [P] pueden escribirse en paralelo.
- En US1: `T010` [P] (UI component) puede desarrollarse en paralelo con `T009` (Backend endpoint).
- En US2: Pruebas `T012` [P] y `T013` [P] corren en paralelo.
- En US3: Pruebas `T016` [P] y `T017` [P] corren en paralelo; estilos `T019` [P] en paralelo con componente `T018`.
- En US4: Pruebas `T021` [P] y estilos `T023` [P] corren en paralelo.
- En Polish: `T024` [P] y `T026` [P] corren en paralelo.

---

## Parallel Example: User Story 1

```bash
# Escribir las pruebas primero en paralelo:
Task: "T006 [P] [US1] Pruebas unitarias de validación y sanitización en backend/api/tests/unit/test_hero_background_validation.py"
Task: "T007 [P] [US1] Pruebas de integración de la API administrativa en backend/api/tests/integration/test_admin_hero_backgrounds.py"

# Ejecutar componentes en paralelo:
Task: "T009 [US1] Actualizar endpoint administrativo en backend/api/app/routers/admin_storefront.py"
Task: "T010 [P] [US1] Crear componente HeroBackgroundSelector.astro en frontend/src/components/admin/HeroBackgroundSelector.astro"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (`T001`, `T002`).
2. Completar Phase 2: Foundational (`T003`, `T004`, `T005`).
3. Completar Phase 3: User Story 1 (`T006` - `T011`).
4. **Validar MVP**: Subir imágenes para ambos temas desde `/admin/storefront` y verificar persistencia en PostgreSQL 16.

### Incremental Delivery

1. Setup + Foundational → Infraestructura lista.
2. US1 → Administración de fondos funcional (MVP administrativo).
3. US2 → API pública expone concurrentemente ambos fondos con fallback garantizado.
4. US3 → Storefront renderiza y conmuta síncronamente con crossfade 300 ms y CLS = 0.
5. US4 → Fallback semántico ante imágenes rotas o fallos de red.
6. Polish → Validación de compuerta consecutiva de 3 corridas y documentación.
