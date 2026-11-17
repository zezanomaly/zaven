---
description: "Task list for implementation of 033-storefront-theme-backgrounds"
---

# Tasks: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Input**: Documentos de diseño desde `specs/033-storefront-theme-backgrounds/`  
**Prerequisites**: [plan.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/plan.md), [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/spec.md), [research.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/research.md), [data-model.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/data-model.md), [quickstart.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/quickstart.md), [contracts/](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/contracts/)  
**Constitución**: Conforme a la [Constitución de ZAVEN v1.3.0](file:///D:/PROYECTOS%20PYTHON/ZAVEN/.specify/memory/constitution.md) (Principios I, II, III, IV y V).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificación de infraestructura compartida, variables de entorno y tipos base.

- [x] T001 Verificar y configurar definiciones TypeScript compartidas en `frontend/src/types/storefront.ts` asegurando la presencia del objeto de valor `MediaRef` con campos `media_asset_id?: number | null`, `url: string (max 2048)`, `public_url?: string | null`, `alt_text?: string | null (max 150)` y `is_decorative: boolean (default true)`.
- [x] T002 [P] Validar límites de subida y políticas de almacenamiento multimedia en `backend/api/app/config.py` confirmando tamaño máximo de `10,485,760` bytes (10 MB), tipos MIME autorizados (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) y carpeta de destino `zaven/storefront/`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Modelos base, validación defensiva y contratos compartidos que bloquean las historias de usuario.

**⚠️ CRITICAL**: Ninguna tarea de historias de usuario puede comenzar hasta que esta fase esté completada.

- [x] T003 Implementar pruebas unitarias de esquemas Pydantic v2 en `backend/api/tests/test_storefront_schemas.py` y pruebas de robustez estocástica con Hypothesis en `tests/adversarial/` (Constitución §II y QG-7) para validar inmutabilidad (`frozen=True`, `extra="forbid"`, `str_strip_whitespace=True`), conversión de cadenas vacías a `None`, límites de caracteres y rechazo de propiedades desconocidas en los 6 esquemas `*SettingsIn`.
- [x] T004 [P] Extender los esquemas administrativos en `backend/api/app/schemas_admin.py` (`TaglineSettingsIn`, `BenefitsSettingsIn`, `HowItWorksSettingsIn`, `SocialProofSettingsIn`, `FaqSettingsIn`, `FinalCtaSettingsIn`) añadiendo `background_image_light: MediaRef | None = None` y `background_image_dark: MediaRef | None = None` con decorador `@field_validator("background_image_light", "background_image_dark", mode="before")`.
- [x] T005 [P] Implementar validación defensiva anti-SSRF para URLs externas en `backend/api/app/schemas_admin.py` bloqueando destinos HTTPS hacia redes privadas (RFC 1918), loopback local (`127.0.0.1`, `::1`) y servicios de metadatos cloud (`169.254.169.254`).
- [x] T006 Actualizar interfaces TypeScript de las secciones en `frontend/src/types/storefront.ts` añadiendo `background_image_light?: MediaRef | string | null` y `background_image_dark?: MediaRef | string | null` a `TaglineSectionPayload`, `BenefitsSectionPayload`, `HowItWorksSectionPayload`, `SocialProofSectionPayload`, `FaqSectionPayload` y `FinalCtaSectionPayload`.

**Checkpoint**: Base de datos, esquemas Pydantic v2 e interfaces TypeScript sincronizadas. Las historias de usuario pueden implementarse de forma independiente.

---

## Phase 3: User Story 1 - Configuración y Administración de Fondos por Tema en el Panel de Control (Priority: P1) 🎯 MVP

**Goal**: Permitir la administración independiente (carga, URL, previsualización, reemplazo y eliminación/restablecimiento) de imágenes de fondo para temas Claro y Oscuro en los 6 módulos editoriales desde el panel de control.

**Independent Test**: Acceder al panel de administración, editar fondos para cada uno de los 6 módulos, constatar la previsualización interactiva bajo cajas de contraste temáticas, guardar borrador (`PUT /admin/v1/storefront/sections/{section_key}`), recargar la página y verificar la persistencia sin alterar el módulo HERO.

### Tests for User Story 1 (TDD) ⚠️
> **NOTE: Escribir estas pruebas PRIMERO y certificar que fallen antes de implementar el código de producción.**

- [x] T007 [P] [US1] Implementar pruebas de integración en `backend/api/tests/test_storefront_service.py` validando que la actualización de borrador (`PUT /admin/v1/storefront/sections/{section_key}`) persiste `background_image_light` y `background_image_dark` atómicamente en `zaven.storefront_settings` con control de concurrencia optimista (`revision_id`) y trazabilidad de auditoría.
- [x] T008 [P] [US1] Implementar pruebas unitarias de interfaz en `frontend/src/tests/storefront-cms.test.ts` verificando que la función generadora de selectores de tema inyecta la estructura HTML correcta con sus respectivos identificadores, campos URL y botones para cualquier `sectionKey`.

### Implementation for User Story 1

- [x] T009 [US1] Crear la función modular compartida `renderThemeBackgroundSelectors(sectionKey: string, lightBg: MediaRef | string | null, darkBg: MediaRef | string | null): string` en `frontend/src/scripts/storefront/render.ts` con tarjetas de previsualización para Light Mode (`#F1ECE4`) y Dark Mode (`#171717`), inputs URL y botones de subida/restablecimiento.
- [x] T010 [US1] Actualizar las funciones de renderizado de los 6 editores de sección en `frontend/src/scripts/storefront/render.ts` (`renderTaglineEditor`, `renderBenefitsEditor`, `renderHowItWorksEditor`, `renderSocialProofEditor`, `renderFaqEditor`, `renderFinalCtaEditor`) integrando la llamada a `renderThemeBackgroundSelectors`.
- [x] T011 [US1] Implementar la función de vinculación de eventos `bindThemeBackgroundEvents(sectionKey: string)` en `frontend/src/scripts/storefront/init.ts` para conectar los eventos `change`, `input` y `click` de subida multimedia (`api.uploadMedia`), actualización de URL, texto alternativo y borrado/restablecimiento al borrador de trabajo en `storefrontStore`.
- [x] T012 [US1] Actualizar la inicialización de eventos por sección en `frontend/src/scripts/storefront/init.ts` invocando `bindThemeBackgroundEvents` para las 6 secciones (`tagline`, `benefits`, `how_it_works`, `social_proof`, `faq`, `final_cta`).
- [x] T013 [US1] Armonizar estilos del componente administrativo `frontend/src/components/admin/HeroBackgroundSelector.astro` con los nuevos selectores modulares para asegurar consistencia estética estricta.

**Checkpoint**: User Story 1 funcional y comprobable de forma autónoma. El administrador puede gestionar y persistir fondos en los 6 módulos.

---

## Phase 4: User Story 2 - Renderizado Adaptativo y Visualización Coherente en el Storefront Público (Priority: P1)

**Goal**: Renderizar en el Storefront público cada uno de los 6 módulos con la imagen de fondo correspondiente al tema activo, garantizando contraste WCAG 2.1 AA (mínimo 4.5:1) mediante capa de atenuación (*scrim overlay*) y variación de diseño acumulada nula (**CLS = 0.00**).

**Independent Test**: Cargar la página de inicio del Storefront en modo claro y en modo oscuro, constatando que cada sección despliega su respectivo fondo adaptado con propiedades `position: absolute; inset: 0; background-size: cover; background-position: center;`, legibilidad óptima de textos y sin alterar animaciones existentes.

### Tests for User Story 2 (TDD) ⚠️

- [x] T014 [P] [US2] Implementar prueba de contrato OpenAPI en `backend/api/tests/contract/test_public_storefront_sections_contract.py` validando que `GET /v1/storefront` expone concurrentemente `background_image_light` y `background_image_dark` para los 6 módulos editoriales bajo rol `zaven_web`.
- [x] T015 [P] [US2] Implementar pruebas unitarias de componentes en `frontend/src/tests/storefront-theme.test.ts` verificando que los 6 módulos públicos declaran en su marcado las capas `.theme-bg-layer--light`, `.theme-bg-layer--dark` y `.theme-bg-scrim` con `pointer-events: none`.

### Implementation for User Story 2

- [x] T016 [P] [US2] Actualizar `frontend/src/components/public/TaglineReveal.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) dentro de su contenedor principal sin afectar el manifiesto de texto scroll-driven.
- [x] T017 [P] [US2] Actualizar `frontend/src/components/public/BenefitsSection.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) dentro del marco de la sección preservando el carrusel de tarjetas.
- [x] T018 [P] [US2] Actualizar `frontend/src/components/public/HowItWorksSection.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) preservando las animaciones de pasos interactivos.
- [x] T019 [P] [US2] Actualizar `frontend/src/components/public/SocialProofSection.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) preservando las estadísticas y testimonios.
- [x] T020 [P] [US2] Actualizar `frontend/src/components/public/FaqSection.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) preservando la funcionalidad interactiva de acordeones.
- [x] T021 [P] [US2] Actualizar `frontend/src/components/public/FinalCtaSection.astro` inyectando las capas de fondo duales y la capa de atenuación (*scrim overlay*) preservando el formulario de captación de leads.

**Checkpoint**: User Story 2 funcional. Los 6 módulos muestran fondos temáticos en el Storefront público con legibilidad garantizada.

---

## Phase 5: User Story 3 - Conmutación Dinámica y Fluida entre Temas en Tiempo de Ejecución (Priority: P1)

**Goal**: Permitir la alternancia de temas en caliente mediante `ThemeToggle` con transición suave de fundido cruzado (*crossfade* de 300 ms), conmutación instantánea (0 ms) ante `prefers-reduced-motion: reduce`, y cero peticiones de red adicionales.

**Independent Test**: Alternar repetidamente el botón de cambio de tema en el Storefront, observando el fundido suave sincronizado en las 6 secciones sin parpadeos (FOUC); emular `prefers-reduced-motion: reduce` y constatar la conmutación instantánea.

### Tests for User Story 3 (TDD) ⚠️

- [x] T022 [P] [US3] Implementar pruebas de accesibilidad y transiciones en `frontend/src/tests/motion-accessibility.test.ts` validando que la transición CSS es de 300 ms bajo configuración estándar y conmuta a 0 ms cuando la media query `(prefers-reduced-motion: reduce)` está activa.

### Implementation for User Story 3

- [x] T023 [US3] Crear la hoja de estilos compartida `frontend/src/styles/components/theme-background-layers.css` encapsulada bajo `@layer components` (Constitución §III) conteniendo las reglas de opacidad asociadas a `html[data-theme="light"]` y `html[data-theme="dark"]`, la transición `transition: opacity 300ms ease-in-out` y la regla `@media (prefers-reduced-motion: reduce) { transition: none !important; }`.
- [x] T024 [US3] Integrar la hoja de estilos de capas `@layer components` en los 6 componentes públicos asegurando precedencia limpia de cascada y cero colisiones de especificidad CSS.

**Checkpoint**: User Story 3 funcional. Conmutación dinámica de tema suave, fluida y accesible en tiempo de ejecución.

---

## Phase 6: User Story 4 - Resiliencia Visual y Gestión de Estados Vacíos o Fallas de Carga (Priority: P2)

**Goal**: Mantener respaldos visuales limpios basados en los tokens estructurales de color (Asfalto `#171717` / Marfil `#F1ECE4`) cuando no se configure imagen para un tema o cuando ocurra un fallo de red.

**Independent Test**: Dejar vacío el campo de fondo de un tema en el módulo FAQ o Final CTA, verificar en el Storefront público que el contenedor muestra el fondo sólido estructural correspondiente sin enlaces rotos ni errores en consola.

### Tests for User Story 4 (TDD) ⚠️

- [x] T025 [P] [US4] Implementar pruebas unitarias de resiliencia en `frontend/src/tests/hero-fallback-resilience.test.ts` (o nuevo `frontend/src/tests/section-background-fallback.test.ts`) validando el renderizado cuando `background_image_light` o `background_image_dark` son `null`, vacíos o asimétricos.

### Implementation for User Story 4

- [x] T026 [US4] Implementar lógica de renderizado condicional en los 6 componentes públicos (`TaglineReveal.astro`, `BenefitsSection.astro`, etc.) para omitir el estilo `background-image` cuando la URL no esté configurada, exponiendo de forma transparente el fondo estructural del tema.
- [x] T027 [US4] Añadir controladores defensivos de error en las tarjetas de previsualización administrativa de `frontend/src/scripts/storefront/render.ts` para capturar fallos de carga de imágenes sin alterar el layout del editor.

**Checkpoint**: User Story 4 funcional. Resiliencia ante configuraciones parciales o enlaces no disponibles.

---

## Phase 7: User Story 5 - Publicación Atómica, Auditoría Previa y Preservación de HERO (Priority: P2)

**Goal**: Integrar los nuevos campos de fondo en la auditoría previa (`preflight_audit`), promover los cambios a producción de manera atómica y garantizar cero regresiones sobre el módulo HERO.

**Independent Test**: Modificar fondos en Tagline Reveal y Beneficios sin tocar Hero, abrir el modal de auditoría previa, comprobar que los diffs identifican exactamente las secciones alteradas, publicar y verificar que Hero mantiene sus fondos mientras los nuevos módulos exhiben sus cambios publicados.

### Tests for User Story 5 (TDD) ⚠️

- [x] T028 [P] [US5] Implementar pruebas de auditoría previa en `backend/api/tests/test_storefront_service.py` verificando que `audit_storefront_preflight` detecta alteraciones en `background_image_light` y `background_image_dark` dentro de `changed_fields` para las 6 secciones.
- [x] T029 [P] [US5] Implementar pruebas de no-regresión de contrato para Hero en `backend/api/tests/contract/test_public_storefront_hero_contract.py` confirmando que `resolve_public_hero` mantiene sus fallbacks WebP por defecto intactos.
- [x] T030 [P] [US5] Implementar pruebas de no-regresión de interfaz para Hero en `frontend/src/tests/hero-background.test.ts` certificando que el selector administrativo y el componente público de Hero continúan operando de forma idéntica.

### Implementation for User Story 5

- [x] T031 [US5] Actualizar la función `audit_storefront_preflight` en `backend/api/app/services/storefront_service.py` para incluir la inspección de `background_image_light` y `background_image_dark` en el cálculo de `diffs` para las 6 secciones.
- [x] T032 [US5] Actualizar la función `publish_storefront_draft` en `backend/api/app/services/storefront_service.py` garantizando la copia atómica de `draft_payload` a `published_payload` en `zaven.storefront_settings` bajo transacción PostgreSQL con bloqueo pesimista y actualización de `published_at` / `published_by`.

**Checkpoint**: User Story 5 funcional. Auditoría previa integrada, publicación atómica y módulo HERO 100% blindado contra regresiones.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Verificación empírica completa, compuertas de calidad, accesibilidad y análisis estático.

- [x] T033 [P] Ejecutar la suite completa de pruebas unitarias, de integración y adversariales de backend con `pytest backend/api/tests/test_storefront_schemas.py backend/api/tests/test_storefront_service.py backend/api/tests/contract/test_public_storefront_sections_contract.py backend/api/tests/contract/test_public_storefront_hero_contract.py tests/adversarial/ -v` constatando 100% de éxito en 3 corridas consecutivas (Constitución §II).
- [x] T034 [P] Ejecutar la suite completa de pruebas de frontend con `npm test --prefix frontend` certificando cero fallos ni advertencias de regresión.
- [x] T035 Ejecutar análisis estático y compilación con `npm run build --prefix frontend` validando cero errores de Astro o TypeScript.
- [x] T036 Ejecutar todos los escenarios de validación de extremo a extremo descritos en `specs/033-storefront-theme-backgrounds/quickstart.md`.
- [x] T037 [P] Auditar y verificar el cumplimiento de contraste WCAG 2.1 AA (mínimo 4.5:1 para texto normal y 3.0:1 para títulos) en los 6 módulos bajo ambos temas mediante herramientas de accesibilidad.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup (T001, T002)
   │
   ▼
Phase 2: Foundational (T003 - T006) ── [BLOQUEANTE PARA TODAS LAS HISTORIAS]
   │
   ├──────────────────────────┬──────────────────────────┐
   ▼                          ▼                          ▼
Phase 3: US1 (T007-T013)   Phase 4: US2 (T014-T021)   Phase 5: US3 (T022-T024)
   │                          │                          │
   └──────────────────────────┼──────────────────────────┘
                              ▼
                   Phase 6: US4 (T025-T027)
                              │
                              ▼
                   Phase 7: US5 (T028-T032)
                              │
                              ▼
                   Phase 8: Polish (T033-T037)
```

- **Setup (Phase 1)**: No tiene dependencias, puede comenzar de inmediato.
- **Foundational (Phase 2)**: Depende de Setup. **Bloquea todas las historias de usuario**.
- **User Story 1 (Phase 3 - MVP)**: Depende de Foundational.
- **User Story 2 (Phase 4)**: Depende de Foundational y US1 (para disponer de los campos).
- **User Story 3 (Phase 5)**: Depende de US2 (para aplicar transiciones sobre las capas existentes).
- **User Story 4 (Phase 6)**: Depende de US2 (para afinar fallbacks cuando no hay imagen).
- **User Story 5 (Phase 7)**: Depende de US1 y US2 (para auditar y publicar los diffs).
- **Polish (Phase 8)**: Depende de la finalización de todas las historias anteriores.

---

## Parallel Opportunities

- **Fase 1**: `T002` puede correr en paralelo con `T001`.
- **Fase 2**: `T004` y `T005` pueden desarrollarse en paralelo tras redactar `T003`.
- **Fase 3 (US1)**: Las pruebas `T007` y `T008` pueden ejecutarse en paralelo.
- **Fase 4 (US2)**: `T014` y `T015` pueden escribirse en paralelo. Los 6 componentes públicos (`T016` a `T021`) pueden actualizarse concurrentemente al operar en archivos independientes.
- **Fase 5 (US3)**: `T022` se desarrolla en paralelo.
- **Fase 6 (US4)**: `T025` se desarrolla en paralelo.
- **Fase 7 (US5)**: `T028`, `T029` y `T030` pueden escribirse y ejecutarse en paralelo al verificar módulos distintos.
- **Fase 8 (Polish)**: `T033`, `T034` y `T037` pueden ejecutarse concurrentemente en terminales separadas.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar **Fase 1: Setup** y **Fase 2: Foundational**.
2. Implementar pruebas y lógica de **Fase 3: User Story 1**.
3. **Validar MVP**: Comprobar que el administrador puede asignar, previsualizar y persistir fondos claros y oscuros en los 6 módulos desde el panel de control.

### Entrega Incremental
1. **Incremento 1 (MVP)**: Gestión y persistencia administrativa (US1).
2. **Incremento 2**: Visualización pública y capas de contraste WCAG AA en Storefront (US2).
3. **Incremento 3**: Conmutación suave y accesible en tiempo de ejecución (US3).
4. **Incremento 4**: Resiliencia visual ante estados vacíos o asimétricos (US4).
5. **Incremento 5**: Preflight audit, publicación transaccional y blindaje contra regresiones en HERO (US5).
6. **Incremento 6**: Verificación global, pruebas automatizadas y certificación de compuertas (Polish).
