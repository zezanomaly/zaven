# Tasks: Corrección Integral y Gestión Avanzada de la Ficha Técnica de Piezas

**Input**: Design documents from `specs/018-fix-ficha-tecnica/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `.specify/memory/constitution.md`).

**Prerequisites**: `plan.md` (completed), `spec.md` (audit 100%), `research.md`, `data-model.md`, `contracts/`.

**Tests**: De acuerdo con el Principio II de la Constitución ZAVEN v1.2.0 (TDD & Verificación Empírica) y el criterio de éxito SC-007, se incluyen tareas de pruebas automatizadas obligatorias antes de la implementación de cada historia.

**Organization**: Las tareas están agrupadas estrictamente por historia de usuario para permitir desarrollo, verificación y entrega independientes.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias previas no satisfechas).
- **[Story]**: Identificador de la historia de usuario (`[US1]`, `[US2]`, `[US3]`, `[US4]`).
- Rutas de archivo exactas incluidas en cada tarea.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verificación del entorno de pruebas y herramientas de validación.

- [X] T001 Verificar la configuración de dependencias y scripts de prueba en `backend/api/pyproject.toml` y `frontend/package.json` para ejecución de `pytest` y `vitest`.
- [X] T002 [P] Validar el entorno de ejecución de fixtures y mocks para FastAPI y Astro en `backend/api/app/routers/admin/catalog.test.py` y `frontend/src/scripts/product-detail.test.ts`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal cliente/servidor que bloquea la implementación de las historias de usuario.

> ⚠️ **CRITICAL**: No se debe iniciar el trabajo en historias de usuario hasta completar esta fase.

- [X] T003 Implementar métodos base de comunicación API en `frontend/src/lib/api.ts`: agregar `patchVariant(sku: string, updates: { is_active?: boolean; low_stock_threshold?: number })`, `createSizeChart(chart: SizeChartCreateInput)`, y `updateSizeChartMeasurements(chartId: number, measurements: MeasurementInput[])`.
- [X] T004 [P] Configurar el canal accesible de notificaciones en `frontend/src/scripts/product-detail.ts` reemplazando llamadas nativas `window.alert()` por el helper `showToast(message: string, type?: 'success' | 'error' | 'warning')` y contenedores de banner no bloqueantes.

**Checkpoint**: Base de cliente API y sistema de notificaciones listo. Comienza la implementación por historias de usuario.

---

## Phase 3: User Story 1 - Actualización y Persistencia de Datos Generales (Priority: P1) 🎯 MVP

**Goal**: Permitir la consulta y edición de los datos generales de una pieza (`name` de 1 a 120 caracteres, `price_cop` entero >= 1000, `collection_slug` resuelto, `description` hasta 5000 caracteres) referenciando el `code` canónico, alineando el payload con el esquema Pydantic `ProductPatch` (`extra="forbid"`), erradicando errores HTTP 422/404 y notificando vía Toast accesible.

**Independent Test**: Modificar título comercial, precio y colección en la pestaña "1. Datos Generales" de una pieza existente vía UI o cURL hacia `PATCH /admin/v1/products/{code}`, verificar respuesta HTTP 200 con datos persistidos en PostgreSQL y notificación Toast visible en menos de 2 segundos, sin errores de consola ni recarga total.

### Tests for User Story 1 🧪
- [X] T005 [P] [US1] Escribir pruebas de contrato y validación para `PATCH /admin/v1/products/{code}` en `backend/api/app/routers/admin/catalog.test.py` asegurando el rechazo con HTTP 422 (`extra_forbidden`) ante campos no reconocidos (`title`, `category`) y la aceptación exitosa de `name` ("1 a 120 caracteres"), `price_cop` ("entero positivo >= 1000"), `collection_slug` y `description` ("hasta 5000 caracteres").
- [X] T006 [P] [US1] Escribir pruebas unitarias en `frontend/src/scripts/product-detail.test.ts` para el mapeo de campos del formulario `form-product-datos` (`name: title`, `collection_slug`), resolución canónica de `code` y emisión de confirmación Toast.

### Implementation for User Story 1
- [X] T007 [US1] Corregir la firma y enrutamiento de `updateProduct` en `frontend/src/lib/api.ts` para asegurar el uso exclusivo del identificador canónico `code` en `/products/${code}`, eliminando cualquier fallback a IDs numéricos subrogados en la URL.
- [X] T008 [US1] Refactorizar el controlador del formulario `form-product-datos` en `frontend/src/scripts/product-detail.ts`: mapear `title` a `name`, resolver `detail-collection` a `collection_slug`, omitir el campo no admitido `category`, validar `priceCop >= 1000`, invocar `api.updateProduct(currentCode, payload)`, presentar confirmación visual mediante `showToast('Datos generales guardados correctamente.', 'success')` y manejar errores de servidor sin `window.alert()`.
- [X] T009 [US1] Verificar y ajustar `frontend/src/pages/admin/products/[code].astro` para garantizar la propagación inmutable del atributo `data-product-code` en el contenedor principal de la vista.

**Checkpoint**: User Story 1 completamente funcional e independientemente verificable (MVP alcanzado).

---

## Phase 4: User Story 2 - Creación y Modificación Dinámica de Variantes de Prenda (Priority: P1)

**Goal**: Permitir la creación de variantes (color x talla) sin bloqueos por controles de formulario ocultos no interactivos, generando el SKU canónico `ZVN-{CODIGO_PIEZA}-{CODIGO_COLOR}-{CODIGO_TALLA}` en mayúsculas, y habilitar controles interactivos en la tabla para alternar activación (`is_active: bool`) y umbral de existencias (`low_stock_threshold: int >= 1`) vía `PATCH /admin/v1/variants/{sku}` con actualización reactiva.

**Independent Test**: Seleccionar un color y una talla en el formulario de variantes, presionar "+ Añadir Variante", comprobar que la fila se inserta inmediatamente en la tabla con su SKU canónico generado, y alternar el switch de estado activo/inactivo verificando la mutación en tiempo real y la emisión del Toast.

### Tests for User Story 2 🧪
- [X] T010 [P] [US2] Escribir pruebas en `backend/api/app/routers/admin/catalog.test.py` para `POST /admin/v1/products/{code}/variants` (cálculo de SKU `ZVN-{PIEZA}-{COLOR}-{TALLA}`, unicidad color x talla) y `PATCH /admin/v1/variants/{sku}` (actualización de `is_active` y `low_stock_threshold >= 1`).
- [X] T011 [P] [US2] Escribir pruebas en `frontend/src/scripts/product-detail.test.ts` validando la remoción del bloqueo de envío en `ColorPicker`, la validación programática de selección de color, la inserción reactiva en la tabla del DOM y la invocación de `api.patchVariant`.

### Implementation for User Story 2
- [X] T012 [US2] Eliminar el atributo `required={required}` del `<input type="hidden" id={id} name={name} />` en `frontend/src/components/admin/ColorPicker.astro` para suprimir la cancelación silenciosa del evento submit en navegadores HTML5.
- [X] T013 [US2] Refactorizar el listener del formulario `form-add-variant` en `frontend/src/scripts/product-detail.ts`: validar programáticamente que `colorCode` y `sizeCode` no estén vacíos, invocar `api.createVariant(currentCode, { color_code, size_code })`, agregar la fila devuelta a la tabla sin recargar la página y emitir Toast de confirmación sin usar `alert()`.
- [X] T014 [US2] Incorporar controles interactivos en línea en la tabla de variantes en `frontend/src/scripts/product-detail.ts`: vincular eventos `click` y `change` en `renderVariantsTab()` para alternar `is_active` y modificar `low_stock_threshold` invocando `api.patchVariant(sku, updates)` con retroalimentación inmediata.
- [X] T015 [US2] Fortalecer el manejo transaccional diferido al `COMMIT` en `backend/api/app/routers/admin/catalog.py`: capturar violaciones de integridad diferidas de publicación mapeándolas a HTTP 422 con rollback atómico sin dejar registros parciales.

**Checkpoint**: User Stories 1 y 2 plenamente operativas y probadas en conjunto.

---

## Phase 5: User Story 3 - Carga Resiliente de Imágenes Multimedia y Portadas por Color (Priority: P1)

**Goal**: Permitir la carga de imágenes (< 10 MB, formatos WebP, AVIF, JPEG, PNG, SVG) gestionadas con credenciales `CLOUDINARY_*` o secretos Docker, registrar metadatos en PostgreSQL con deduplicación por SHA-256, gestionar portada única por color y desvincular medios de forma desacoplada de la destrucción física, canalizando alertas por `AlertBanner` accesible en caso de fallo 503/502.

**Independent Test**: Subir una imagen con texto alternativo para un color dado, verificar su registro y renderizado en la galería con opción de portada; verificar que ante credenciales no configuradas el servidor responda HTTP 503 (`cloudinary_not_configured`) y la interfaz muestre un banner explicativo sin bloquear la navegación.

### Tests for User Story 3 🧪
- [X] T016 [P] [US3] Escribir pruebas en `backend/api/app/routers/admin/catalog.test.py` para `POST /admin/v1/media/upload` (validación MIME, límite exacto `10485760` bytes, obligatoriedad de `alt_text <= 300` salvo `is_decorative=True`, deduplicación por hash SHA-256, HTTP 503 ante ausencia de credenciales Cloudinary) y `DELETE /admin/v1/products/{code}/media/{media_id}` (desvinculación desacoplada preservando el activo físico).
- [X] T017 [P] [US3] Escribir pruebas en `frontend/src/scripts/product-detail.test.ts` para validación de formato/peso de archivos en cliente, despliegue de banner de advertencia ante HTTP 503/502, asignación de portada única por color y eliminación de llamadas `window.alert()`.

### Implementation for User Story 3
- [X] T018 [US3] Robustecer la resolución de credenciales y el mapeo de excepciones en `backend/api/app/routers/admin/catalog.py` y `backend/api/app/config.py`: verificar variables de entorno `CLOUDINARY_*` y archivos de secretos Docker (`/run/secrets/cloudinary_api_secret`), retornando HTTP 503 (`cloudinary_not_configured`) o HTTP 502 (`cloud_provider_error`) con diagnóstico operativo claro sin exponer secretos.
- [X] T019 [US3] Refactorizar la gestión de subida de imágenes en `frontend/src/scripts/product-detail.ts`: eliminar todas las llamadas a `alert()`, implementar `AlertBanner` contextual para reportar incidencias de servicio o validación con opción de reintento, validar en cliente tamaño (< 10 MB) y formatos permitidos, renderizar la cuadrícula de medios y notificar éxito vía `showToast`.
- [X] T020 [US3] Asegurar el desacoplamiento en la desvinculación de imágenes en `frontend/src/scripts/product-detail.ts`: vincular el botón de eliminar de la tarjeta de imagen a `api.deleteProductMedia(currentCode, mediaId)`, garantizando que solo se remueva la asociación de la pieza sin eliminar el activo físico en Cloudinary.

**Checkpoint**: User Stories 1, 2 y 3 completas y funcionando de manera coordinada.

---

## Phase 6: User Story 4 - Gestión y Asignación de Plantillas de Guía de Tallas (Priority: P2)

**Goal**: Exponer en la interfaz un modal accesible `+ Nueva Plantilla` para crear plantillas de guía de tallas (`POST /admin/v1/size-charts`) con medidas de ancho y largo ("valores numéricos entre 1.0 y 200.0 cm") para tallas estándar (S, M, L, XL), refrescar el desplegable de selección y asociar la plantilla a la pieza vía `PATCH /admin/v1/products/{code}` con `{ "size_chart_id": id }`.

**Independent Test**: Hacer clic en `+ Nueva Plantilla` en la pestaña "4. Guía de Tallas", diligenciar nombre y dimensiones cuantitativas por talla, presionar guardar, verificar que la plantilla se crea vía API, se auto-selecciona en el selector, se asocia a la pieza y la tabla de medidas se actualiza inmediatamente mostrando confirmación Toast.

### Tests for User Story 4 🧪
- [X] T021 [P] [US4] Escribir pruebas en `backend/api/app/routers/admin/catalog.test.py` para `POST /admin/v1/size-charts` (validación de nombre único de 1 a 120 caracteres y medidas entre 1.0 y 200.0 cm), reemplazo transaccional de medidas vía `PUT /admin/v1/size-charts/{chart_id}/measurements` conforme a FR-021, y asociación de `size_chart_id` a la pieza mediante `PATCH /admin/v1/products/{code}`.
- [X] T022 [P] [US4] Escribir pruebas en `frontend/src/scripts/product-detail.test.ts` para la apertura/cierre del modal de guía de tallas, validación de dimensiones textiles (ancho y largo entre 1.0 y 200.0 cm), actualización reactiva del select de plantillas, reemplazo de medidas vía PUT y asociación inmediata.

### Implementation for User Story 4
- [X] T023 [US4] Agregar botón `+ Nueva Plantilla` y diálogo modal accesible en `frontend/src/pages/admin/products/[code].astro`: incluir formulario con soporte para alta y edición de medidas, con campos para nombre de plantilla (`name`: 1 a 120 caracteres), notas de tolerancia opcionales y tabla de inputs numéricos para ancho y largo en cm para tallas S, M, L, XL.
- [X] T024 [US4] Implementar el controlador de gestión de plantillas en `frontend/src/scripts/product-detail.ts`: capturar el envío del modal distinguiendo creación (`api.createSizeChart`) o actualización de medidas de plantilla existente (`api.updateSizeChartMeasurements`), validar dimensiones cuantitativas (`1.0 <= val <= 200.0` para ancho y largo conforme a FR-021), recargar el selector `detail-size-chart`, auto-seleccionar la plantilla, asociarla a la prenda actual mediante `api.updateProduct(currentCode, { size_chart_id })`, renderizar la tabla de medidas y confirmar vía `showToast`.
- [X] T025 [US4] Conectar el botón "Asociar Guía de Tallas" en `frontend/src/scripts/product-detail.ts`: capturar la selección actual del selector, persistirla en la pieza vía `api.updateProduct(currentCode, { size_chart_id: selectedId })`, refrescar la vista de medidas y desplegar notificación Toast sin `alert()`.

**Checkpoint**: Las 4 historias de usuario se encuentran implementadas y verificables.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificaciones transversales de calidad, auditoría de código y pruebas de extremo a extremo.

- [X] T026 [P] Auditar el código frontend en `frontend/src/scripts/product-detail.ts` y certificar conteo cero (0) de llamadas a `window.alert()` o `window.confirm()`.
- [X] T027 [P] Verificar que todos los esquemas de entrada en `backend/api/app/schemas_admin.py` mantengan `extra="forbid"` y `str_strip_whitespace=True` conforme a la Constitución ZAVEN §III.
- [X] T028 [P] Verificar la normalización estricta de códigos (`toUpperCase().trim()`) para `code`, `sku`, `color_code` y `size_code` en `frontend/src/scripts/product-detail.ts` y `frontend/src/lib/api.ts`.
- [X] T029 Ejecutar suite automatizada de pruebas backend con `pytest backend/api/app/routers/admin/catalog.test.py -v` y documentar evidencia de ejecución.
- [X] T030 Ejecutar suite automatizada de pruebas frontend con `npm test --prefix frontend -- src/scripts/product-detail.test.ts` y documentar evidencia de ejecución.
- [X] T031 Ejecutar validación de los escenarios de extremo a extremo descritos en `specs/018-fix-ficha-tecnica/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup"] --> Foundational["Phase 2: Foundational (API methods & Toast)"]
    Foundational --> US1["Phase 3: User Story 1 (Datos Generales) [MVP]"]
    Foundational --> US2["Phase 4: User Story 2 (Variantes & SKU)"]
    Foundational --> US3["Phase 5: User Story 3 (Multimedia & Cloudinary)"]
    Foundational --> US4["Phase 6: User Story 4 (Guías de Tallas)"]
    US1 --> Polish["Phase 7: Polish & Validation"]
    US2 --> Polish
    US3 --> Polish
    US4 --> Polish
```

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Inicia inmediatamente tras Foundational. No depende de otras historias.
- **User Story 2 (P1)**: Inicia tras Foundational. Comparte contexto con US1 pero es completamente independiente a nivel de archivos de componentes y endpoints.
- **User Story 3 (P1)**: Inicia tras Foundational. Gestiona la galería y activos de Cloudinary de forma autónoma.
- **User Story 4 (P2)**: Inicia tras Foundational. Puede desarrollarse en paralelo con US1-US3.

### Within Each User Story

1. Las pruebas (TDD) DEBEN redactarse primero y fallar antes de comenzar la implementación.
2. Contratos y modelos de API antes de los controladores del cliente.
3. Componentes visuales y eventos de formulario antes de la integración con el backend.
4. Verificación de criterios de aceptación antes de dar la historia por concluida.

---

## Parallel Opportunities

- **Fase 1 y 2**: `T002` corre en paralelo con `T001`. `T004` corre en paralelo con `T003`.
- **Fase 3 (US1)**: `T005` (backend test) y `T006` (frontend test) corren en paralelo.
- **Fase 4 (US2)**: `T010` (backend test) y `T011` (frontend test) corren en paralelo.
- **Fase 5 (US3)**: `T016` (backend test) y `T017` (frontend test) corren en paralelo.
- **Fase 6 (US4)**: `T021` (backend test) y `T022` (frontend test) corren en paralelo.
- **Fase 7 (Polish)**: `T026`, `T027` y `T028` corren en paralelo.

---

## Parallel Example: User Story 1 & User Story 2

```bash
# Lanzar en paralelo pruebas de US1 y US2:
Tarea T005: pytest backend/api/app/routers/admin/catalog.test.py -k "patch_product"
Tarea T010: pytest backend/api/app/routers/admin/catalog.test.py -k "variants"

# Trabajar en paralelo en frontend:
Dev A (US1): frontend/src/scripts/product-detail.ts (formDatos submit & canonical code)
Dev B (US2): frontend/src/components/admin/ColorPicker.astro (remove hidden required)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar Phase 1: Setup (`T001`, `T002`).
2. Completar Phase 2: Foundational (`T003`, `T004`).
3. Completar Phase 3: User Story 1 (`T005` a `T009`).
4. **VALIDAR MVP**: Ejecutar pruebas de guardado de datos generales y verificar que el error HTTP 422 queda subsanado y se emite Toast.

### Incremental Delivery
1. **Paso 1**: Setup + Foundational $\rightarrow$ Infraestructura lista.
2. **Paso 2**: User Story 1 (Datos Generales) $\rightarrow$ Guardado sin 422/404 (**MVP desplegable**).
3. **Paso 3**: User Story 2 (Variantes & SKU) $\rightarrow$ Desbloqueo del selector y edición en línea.
4. **Paso 4**: User Story 3 (Multimedia & Cloudinary) $\rightarrow$ Carga resiliente con banners y sin alertas bloqueantes.
5. **Paso 5**: User Story 4 (Guía de Tallas) $\rightarrow$ Creación modal de plantillas y asociación dinámica.
6. **Paso 6**: Polish & Quality Gates $\rightarrow$ Certificación constitucional y evidencia empírica.
