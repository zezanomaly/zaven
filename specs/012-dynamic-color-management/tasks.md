# Tasks: Gestión Dinámica de Colores para Variantes de Prendas

**Input**: Design documents from `specs/012-dynamic-color-management/` (`plan.md`, `spec.md`, `data-model.md`, `research.md`, `contracts/`, `quickstart.md`)

**Prerequisites**: `plan.md` (completado), `spec.md` (100% validado), `data-model.md` (completado), `contracts/` (definidos), `research.md` (completado)

**Tests**: De acuerdo con el Principio II de la Constitución de ZAVEN (Test-First & Evidence), se incorporan pruebas automatizadas unitarias y de integración previa para cada historia de usuario.

**Organization**: Las tareas están agrupadas estrictamente por historia de usuario para garantizar incrementos independientes, entregables y testeables.

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes sin bloqueos en tareas inconclusas)
- **[Story]**: Historia de usuario a la que pertenece (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Rutas absolutas o canónicas del repositorio en cada descripción

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de tipos e interfaces compartidas y semillas de datos.

- [X] T001 Actualizar tipos e interfaces cromáticas (`Color`, `ColorCreateInput`, `ColorPatchInput`, `ColorPickerState`) en `frontend/src/types/catalog.ts` según `specs/012-dynamic-color-management/data-model.md`.
- [X] T002 [P] Actualizar semillas de colores iniciales (`NEG`, `MAR`, `NAR`, `GRI`) en `frontend/src/lib/demo-seeds.ts` para inicializar el catálogo de prueba en modo demostración.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal y contratos de cliente que bloquean la implementación de las historias de usuario.

> **CRÍTICO**: No puede iniciarse la implementación de las historias de usuario hasta completar esta fase.

- [X] T003 Implementar métodos de almacenamiento y mutación de colores (`getColors`, `createColor`, `updateColor`, `deleteColor`, `resetColors`) en `frontend/src/lib/demo-storage.ts` con aislamiento en `sessionStorage` (`zaven:demo:colors`).
- [X] T004 [P] Implementar métodos del cliente de catálogo (`getColors`, `createColor`, `updateColor`, `deleteColor`) en `frontend/src/lib/api.ts` con bifurcación transparente a `DemoStorage` según `SessionManager.isDemoActive()`.
- [X] T005 [P] Validar y enriquecer esquemas Pydantic `ColorCreate`, `ColorPatch` y `AdminColorOut` en `backend/api/app/schemas_admin.py` asegurando las restricciones regex `^[A-Z0-9]{2,4}$` y `^#[0-9A-F]{6}$`.

**Checkpoint**: Base de datos y cliente preparados; el desarrollo de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Catálogo y Administración Centralizada de Colores (Priority: P1) 🚀 MVP

**Goal**: Permitir a los administradores consultar, crear, modificar y cambiar el estado (activo/inactivo) de colores desde el Sitio Administrador (`/admin/colors`) y mediante API REST sin tocar código fuente.

**Independent Test**: Acceder a `/admin/colors`, registrar `LAV` (`Lavanda Humo`, `#9683A6`), conmutar su estado a inactivo y verificar que la tabla se actualiza reactivamente.

### Tests for User Story 1 (TDD Obligatorio) 🧪

- [X] T006 [P] [US1] Escribir pruebas automatizadas de contrato y ciclo de vida de colores (`test_list_colors_active_filter`, `test_create_color_success`, `test_patch_color_toggle_active`) en `backend/api/app/routers/admin/catalog.test.py`.
- [X] T007 [P] [US1] Escribir pruebas unitarias del controlador del catálogo de colores (renderizado de tabla, filtrado por estado, validación de formulario) en `frontend/src/scripts/colors.test.ts`.

### Implementation for User Story 1

- [X] T008 [US1] Implementar endpoint `GET /admin/v1/colors` (con filtro opcional `?is_active=...`) y actualizar `POST /admin/v1/colors` y `PATCH /admin/v1/colors/{code}` con manejo de error `409 Conflict` (`color_already_exists`) en `backend/api/app/routers/admin/catalog.py`.
- [X] T009 [US1] Crear la página del módulo administrativo de colores en `frontend/src/pages/admin/colors.astro` incorporando `AdminPageHeader`, barra de filtros por estado/búsqueda, `AdminTable`, y `ModalDialog` de creación/edición.
- [X] T010 [US1] Implementar el controlador cliente en `frontend/src/scripts/colors.ts` para carga asíncrona, filtrado reactivo, apertura de modales, mutación de estado y notificaciones toast.
- [X] T011 [US1] Añadir el elemento de menú "Colores" en la navegación lateral de `frontend/src/layouts/AdminLayout.astro` con icono accesible y soporte para ruta activa `/admin/colors`.

**Checkpoint**: User Story 1 completada y funcional de forma autónoma. El catálogo de colores es administrable desde el backoffice.

---

## Phase 4: User Story 2 - Selector Visual Dinámico (Color Picker) en Creación de Variantes (Priority: P1)

**Goal**: Erradicar los valores hardcodeados en la Ficha Técnica de prendas, reemplazando el select rígido por un componente interactivo Color Picker con swatches visuales, derivación reactiva de SKU y modal de alta rápida in situ.

**Independent Test**: Abrir una Ficha Técnica (`/admin/products/detail?code=DRP01-TEE01`), verificar swatches dinámicos de colores activos, derivación reactiva del SKU (`ZVN-DRP01-TEE01-{COLOR}-{TALLA}`) y alta rápida con modal in situ sin abandonar la pantalla.

### Tests for User Story 2 🧪

- [X] T012 [P] [US2] Escribir pruebas unitarias para la selección en el Color Picker, actualización reactiva del SKU derivado inmutable y atajo modal in situ en `frontend/src/scripts/product-detail.test.ts`.

### Implementation for User Story 2

- [X] T013 [US2] Construir el componente interactivo `frontend/src/components/admin/ColorPicker.astro` con swatches cromáticos, borde de contraste de 1px (`--color-border-subtle`), área táctil de 44px (`--min-touch-target`), estados visuales (`:hover`, `:focus-visible`, `disabled`) y disparador modal `+ Nuevo Color`.
- [X] T014 [US2] Reemplazar el elemento `<select id="var-color-code">` estático por el componente `ColorPicker` en `frontend/src/pages/admin/products/detail.astro` y `frontend/src/pages/admin/products/[code].astro`.
- [X] T015 [US2] Integrar la lógica del Color Picker en `frontend/src/scripts/product-detail.ts`: consulta asíncrona a `api.getColors({ is_active: true })`, estado de carga (`loading skeleton`), actualización de vista previa del SKU inmutable, modal de alta rápida in situ con preselección automática, y envío de variante.

**Checkpoint**: User Story 2 completada y funcional. Las variantes se crean con el selector visual dinámico sin valores fijos en el código.

---

## Phase 5: User Story 3 - Integridad Referencial y Protección contra Eliminación Accidental (Priority: P2)

**Goal**: Proteger la integridad referencial de inventarios y fichas técnicas bloqueando la eliminación física de cualquier color que tenga variantes o imágenes asociadas, permitiendo eliminar únicamente colores huérfanos.

**Independent Test**: Intentar eliminar un color en uso (ej. `NEG`) y verificar rechazo con HTTP `409 Conflict` (`color_has_dependencies`), y eliminar un color sin dependencias verificando HTTP `204 No Content`.

### Tests for User Story 3 🧪

- [X] T016 [P] [US3] Escribir pruebas de rechazo de borrado por FK y eliminación exitosa sin dependencias en `backend/api/app/routers/admin/catalog.test.py`.

### Implementation for User Story 3

- [X] T017 [US3] Implementar el endpoint `DELETE /admin/v1/colors/{code}` en `backend/api/app/routers/admin/catalog.py` capturando `psycopg.errors.ForeignKeyViolation` y respondiendo con HTTP `409 Conflict` (`ApiError` con `code="color_has_dependencies"`).
- [X] T018 [US3] Integrar el flujo de confirmación y eliminación física en `frontend/src/scripts/colors.ts`, mostrando alerta explicativa que sugiera inactivar el color ante respuesta 409 y confirmando con toast ante eliminación 204.

**Checkpoint**: User Story 3 completada. La integridad referencial queda blindada a nivel de motor y aplicación.

---

## Phase 6: User Story 4 - Sincronización Dinámica en Galería Multimedia y Formularios Conexos (Priority: P3)

**Goal**: Eliminar las opciones cromáticas estáticas en la pestaña "Galería & Portadas" de la Ficha Técnica, poblando dinámicamente `#media-color` a partir del catálogo y conservando la coherencia visual de las tarjetas.

**Independent Test**: Abrir la pestaña "Galería & Portadas" de una prenda y comprobar que el selector de color asociado contiene de forma reactiva todos los colores activos registrados.

### Tests for User Story 4 🧪

- [X] T019 [P] [US4] Escribir pruebas unitarias en `frontend/src/scripts/product-detail.test.ts` para verificar la población dinámica de `#media-color` y la clasificación de fotografías por nuevos colores.

### Implementation for User Story 4

- [X] T020 [US4] Reemplazar las opciones fijas en `<select id="media-color">` por un contenedor de opciones poblado reactivamente en `frontend/src/pages/admin/products/detail.astro` y `frontend/src/pages/admin/products/[code].astro`.
- [X] T021 [US4] Actualizar la inicialización de la pestaña de galería en `frontend/src/scripts/product-detail.ts` para poblar dinámicamente `#media-color` a partir de `api.getColors({ is_active: true })` y renderizar las tarjetas con su etiqueta de color recuperada.

**Checkpoint**: User Story 4 completada. La totalidad de los formularios de la Ficha Técnica se alimentan dinámicamente del catálogo cromático.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación global de accesibilidad, sincronización de esquemas OpenAPI y certificación de no regresión.

- [X] T022 [P] Ejecutar el script `python backend/api/scripts/export_openapi.py` para sincronizar el esquema OpenAPI con los nuevos endpoints en `backend/api/openapi.json`.
- [X] T023 [P] Auditar accesibilidad WCAG 2.1 AA (`:focus-visible`, `--min-touch-target: 44px`, contraste en swatches claros/oscuros) en `frontend/src/components/admin/ColorPicker.astro` y `frontend/src/pages/admin/colors.astro`.
- [X] T024 Ejecutar la suite completa de pruebas automatizadas en backend (`pytest backend/api/`) y frontend (`npm test --prefix frontend`) confirmando 100% de pruebas en verde según `specs/012-dynamic-color-management/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Fase 1: Setup (T001-T002)"]
    Foundational["Fase 2: Foundational (T003-T005)"]
    US1["Fase 3: US1 - Catálogo /admin/colors (T006-T011) [MVP]"]
    US2["Fase 4: US2 - Color Picker en Variantes (T012-T015)"]
    US3["Fase 5: US3 - Integridad y Borrado Seguro (T016-T018)"]
    US4["Fase 6: US4 - Galería Multimedia Dinámica (T019-T021)"]
    Polish["Fase 7: Polish & OpenAPI (T022-T024)"]

    Setup --> Foundational
    Foundational --> US1
    US1 --> US2
    US1 --> US3
    US2 --> US4
    US3 --> Polish
    US4 --> Polish
```

- **Setup (Fase 1)**: Sin dependencias previas.
- **Foundational (Fase 2)**: Depende de Fase 1. Bloquea el inicio de las historias de usuario.
- **User Story 1 (Fase 3)**: Puede iniciar tras Fase 2. Constituye el **MVP**.
- **User Story 2 (Fase 4)**: Requiere US1 (disponibilidad de catálogo y API de colores).
- **User Story 3 (Fase 5)**: Requiere US1 (amplía el ciclo de vida con eliminación controlada).
- **User Story 4 (Fase 6)**: Requiere US2 (reutiliza catálogo dinámico en formularios de Ficha Técnica).
- **Polish (Fase 7)**: Requiere completar las historias de usuario funcionales.

---

## Parallel Execution Opportunities

- **Fase 1**: `T002` (demo seeds) puede ejecutarse en paralelo con `T001` (types).
- **Fase 2**: `T004` (api client) y `T005` (pydantic schemas) pueden ejecutarse en paralelo una vez definida la base.
- **Fase 3 (US1)**: `T006` (test backend) y `T007` (test frontend) pueden desarrollarse simultáneamente.
- **Fase 4 (US2)**: `T012` (test frontend) y `T013` (componente ColorPicker) pueden construirse en paralelo.
- **Fase 5 (US3)** y **Fase 6 (US4)**: Pueden ejecutarse en paralelo una vez completada la US2.
- **Fase 7**: `T022` (OpenAPI export) y `T023` (Auditoría WCAG) son paralelizables.

---

## Implementation Strategy

### MVP First (User Story 1)
1. Completar Fase 1 y Fase 2 (Infraestructura compartida).
2. Implementar Fase 3 (User Story 1): API REST de colores y módulo `/admin/colors`.
3. **Punto de Control MVP**: Validar que el catálogo de colores puede crearse, consultarse y editarse desde el panel administrativo.

### Entrega Incremental
1. Incorporar Fase 4 (User Story 2): Integrar el Color Picker en Ficha Técnica y validar derivación de SKU.
2. Incorporar Fase 5 (User Story 3): Blindar eliminación y manejo de dependencias referenciales (HTTP 409).
3. Incorporar Fase 6 (User Story 4): Dinamizar selector de color en Galería Multimedia.
4. Finalizar con Fase 7: Validación de accesibilidad, OpenAPI y pruebas automatizadas globales.
