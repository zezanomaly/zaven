# Tasks: Auditoría Funcional y Mejoras del Sitio Administrador

**Input**: Documentos de diseño desde `/specs/010-admin-portal-fixes/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`
**Tests**: Se incluyen tareas de prueba automatizada conforme al Principio II de la Constitución de ZAVEN (Test-First & Evidence con Vitest y Pytest).
**Organization**: Tareas agrupadas por historia de usuario para permitir implementación y verificación independiente de cada incremento.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos sin dependencias incompletas)
- **[Story]**: Historia de usuario a la que pertenece (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- Rutas de archivo exactas en cada descripción

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de tipos compartidos, esquemas Pydantic y tokens de estilo semánticos.

- [x] T001 Actualizar tipos TypeScript compartidos para `ChangeLogEntryOut` (con `old_values` y `new_values`), `ProductSummary` (con `cover_image_url`) y `TableState` en `frontend/src/types/api.ts` y `frontend/src/types/catalog.ts`
- [x] T002 [P] Crear esquema Pydantic `ChangeLogEntryOut` con soporte de `old_values: dict[str, Any] | None`, `new_values: dict[str, Any] | None` y `changed_columns: list[str] | None` en `backend/api/app/schemas_admin.py`
- [x] T003 [P] Configurar clases CSS de badges semánticos (`.badge-success`, `.badge-warning`, `.badge-neutral`, `.badge-danger`) con contraste WCAG 2.1 AA (≥4.5:1) en `frontend/src/styles/components/badges.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura transversal reutilizable que bloquea la implementación de historias de usuario.

**⚠️ CRITICAL**: Ninguna tarea de historias de usuario puede comenzar hasta completar esta fase.

- [x] T004 Implementar el controlador agnóstico `TableController` en `frontend/src/lib/table-controller.ts` con soporte de paginación (opciones 10, 25, 50 con default 10), ordenamiento asc/desc (`aria-sort`), filtros con debounce (<200 ms), sincronización con `URLSearchParams` y los 4 estados de interfaz (carga con skeletons, éxito, vacío y error)
- [x] T005 [P] Escribir suite de pruebas unitarias para el controlador de tablas en `frontend/src/lib/table-controller.test.ts`
- [x] T006 [P] Implementar la utilidad de tooltips accesibles anti-desbordamiento con soporte de puntero y foco de teclado en `frontend/src/lib/tooltip.ts`
- [x] T007 [P] Escribir suite de pruebas unitarias para el posicionamiento y accesibilidad de tooltips en `frontend/src/lib/tooltip.test.ts`

**Checkpoint**: Base transversal lista y probada - las historias de usuario pueden implementarse de forma independiente.

---

## Phase 3: User Story 1 - Consulta Universal de Ficha Técnica de Piezas (Priority: P1) 🎯 MVP

**Goal**: Permitir la consulta inmediata de la ficha técnica de cualquier prenda registrada (incluyendo códigos dinámicos como `DIST` con patrón `^[A-Z0-9_-]{3,30}$`) sin que se produzcan errores 404 ni dependencias de listas estáticas cerradas.

**Independent Test**: Navegar a `/admin/products`, hacer clic en "Ficha Técnica" sobre una pieza con código `DIST` o dinámico y verificar que carga la pantalla de detalle completa sin arrojar error HTTP 404.

### Tests for User Story 1 🧪
- [x] T008 [P] [US1] Escribir pruebas unitarias en `frontend/src/scripts/product-detail.test.ts` verificando la extracción de código desde `URLSearchParams` (`?code=...`), validación de patrón `^[A-Z0-9_-]{3,30}$` y visualización del bloque `#product-not-found` ante códigos inexistentes

### Implementation for User Story 1
- [x] T009 [US1] Implementar la página estática universal `frontend/src/pages/admin/products/detail.astro` desacoplada de `getStaticPaths()` con carga reactiva cliente
- [x] T010 [US1] Implementar la página de enrutamiento fallback `frontend/src/pages/404.astro` que intercepte peticiones a `/admin/products/:code` y las redirija transparentemente a `/admin/products/detail?code=:code`
- [x] T011 [US1] Adaptar `frontend/src/scripts/product-detail.ts` para resolver el código de prenda prioritariamente desde `window.location.search` (`?code=...`) y renderizar el estado controlado `#product-not-found` con botón de regreso ante códigos no hallados
- [x] T012 [US1] Actualizar los enlaces de fila y botones "Ficha Técnica" en `frontend/src/pages/admin/products/index.astro` y `frontend/src/scripts/products.ts` hacia `/admin/products/detail?code=${encodeURIComponent(product.code)}`

**Checkpoint**: Ficha técnica operativa universalmente para cualquier código sin errores 404 (MVP alcanzado).

---

## Phase 4: User Story 2 - Registro y Control de Movimientos de Inventario (Priority: P1)

**Goal**: Garantizar que el botón "+ Movimiento" abra el modal interactivo tanto desde la cabecera general (con selector de variante) como desde la fila de variante, proyectando existencias en tiempo real y bloqueando saldos negativos.

**Independent Test**: Presionar "+ Movimiento" en la cabecera de inventario, seleccionar un SKU, ingresar una variación, comprobar que la proyección bloquea saldos negativos y registrar el asiento exitosamente en el libro mayor.

### Tests for User Story 2 🧪
- [x] T013 [P] [US2] Escribir pruebas unitarias en `frontend/src/scripts/inventory.test.ts` para validación de delta!=0, mensaje "La variación de unidades no puede ser igual a 0", bloqueo de saldos negativos y apertura desde cabecera con selector de variante

### Implementation for User Story 2
- [x] T014 [US2] Incorporar el botón `<AdminButton id="btn-open-create-movement" variant="primary">+ Movimiento</AdminButton>` en la cabecera `AdminPageHeader` de `frontend/src/pages/admin/inventory.astro`
- [x] T015 [US2] Actualizar el modal `#modal-movement` en `frontend/src/pages/admin/inventory.astro` agregando el selector desplegable `#mov-variant-select` para permitir elegir la variante de destino en aperturas globales
- [x] T016 [US2] Modificar `frontend/src/scripts/inventory.ts` con delegación de eventos para vincular tanto el botón general como los botones por fila `.btn-open-mov`, precargando la variante o habilitando el selector según corresponda
- [x] T017 [US2] Implementar el cálculo reactivo de proyección en `frontend/src/scripts/inventory.ts`, alertando y bloqueando el envío si `saldo_proyectado < 0`, `delta == 0` o no se selecciona motivo contable, y conectar con `api.createMovement()` para refrescar existencias y libro mayor

**Checkpoint**: Control de movimientos de inventario plenamente operativo desde cabecera y filas con resguardo de integridad.

---

## Phase 5: User Story 3 - Inspección de Diferencias (Diff) en la Bitácora de Auditoría (Priority: P1)

**Goal**: Habilitar el botón "Ver Diff" en la bitácora de auditoría mediante un endpoint que retorne los eventos individuales con `old_values` y `new_values`, desplegando el modal comparativo con enmascaramiento de privacidad (Habeas Data).

**Independent Test**: Navegar a `/admin/audit`, hacer clic en "Ver Diff" sobre una operación UPDATE y comprobar que el modal despliega la tabla comparativa con los valores previos y nuevos, ofuscando correos electrónicos.

### Tests for User Story 3 🧪
- [x] T018 [P] [US3] Escribir prueba de integración en `backend/api/app/routers/admin/test_ops.py` para el endpoint `GET /admin/v1/audit/events` verificando filtrado por tabla, acción y presencia de `old_values` y `new_values`
- [x] T019 [P] [US3] Escribir pruebas unitarias en `frontend/src/scripts/audit.test.ts` para renderizado de diferencias en operaciones `INSERT`, `UPDATE` y `DELETE` y enmascaramiento con `maskSensitiveRecord()`

### Implementation for User Story 3
- [x] T020 [US3] Añadir la consulta SQL `Q35_audit_events_paged` en `backend/db/queries/audit.sql` seleccionando `id, changed_at, actor, table_name, record_id, action, changed_columns, old_data AS old_values, new_data AS new_values` desde `audit.change_log`
- [x] T021 [US3] Implementar el endpoint `GET /admin/v1/audit/events` en `backend/api/app/routers/admin/ops.py` con parámetros `table`, `action`, `actor`, `limit` (default 50) y `offset` (default 0), retornando `list[ChangeLogEntryOut]`
- [x] T022 [US3] Actualizar `getAuditLog()` en `frontend/src/lib/api.ts` y `frontend/src/lib/demo-storage.ts` para invocar `/audit/events` y devolver objetos `ChangeLogEntry` con `id` válido
- [x] T023 [US3] Modificar `frontend/src/scripts/audit.ts` para enlazar `btn-view-diff` vía `data-id`, ubicar el evento y renderizar el modal `#modal-audit-detail` con tabla comparativa de diferencias lado a lado y enmascaramiento de datos personales

**Checkpoint**: Bitácora de auditoría con visor de diferencias (diff) 100% funcional y alineado con Habeas Data.

---

## Phase 6: User Story 4 - Gestión Integral y Carga de Imágenes en Formularios y Listados (Priority: P2)

**Goal**: Incorporar controles para cargar, visualizar y gestionar imágenes con miniatura en la tabla de prendas, carga opcional en el modal de nueva prenda y tolerancia a fallos parciales en lotes dentro de la Ficha Técnica.

**Independent Test**: Crear una prenda en el modal con imagen de portada, verificar que la tabla de catálogo exhibe su miniatura de 44x44px y que la galería de la Ficha Técnica permite subir lotes gestionando la portada por color.

### Tests for User Story 4 🧪
- [x] T024 [P] [US4] Escribir pruebas unitarias en `frontend/src/scripts/products.test.ts` para validación de archivos de imagen (límite de 10 MB = 10,485,760 bytes, formatos MIME admitidos) y asignación de miniatura en tabla

### Implementation for User Story 4
- [x] T025 [US4] Agregar la columna "Foto" en `AdminTable` de `frontend/src/pages/admin/products/index.astro` y renderizar miniatura de 44x44px con imagen de portada o placeholder en `frontend/src/scripts/products.ts`
- [x] T026 [US4] Enriquecer el modal `#modal-create-product` en `frontend/src/pages/admin/products/index.astro` con controles de selección de archivo de imagen (máx. 10 MB, formatos WebP, AVIF, JPEG, PNG, SVG), color de variante y texto alternativo descriptivo obligatorio (o marca decorativa)
- [x] T027 [US4] Conectar el formulario de creación rápida en `frontend/src/scripts/products.ts` para subir el archivo vía `api.uploadMedia()` y vincularlo como portada del color seleccionado tras la creación de la prenda
- [x] T028 [US4] Actualizar la carga de imágenes por lotes en `frontend/src/scripts/product-detail.ts` para manejar fallos parciales, persistiendo los archivos válidos y desplegando alertas individuales por archivo rechazado sin abortar el lote

**Checkpoint**: Catálogo y formularios con soporte visual completo e imágenes enlazadas a Cloudinary.

---

## Phase 7: User Story 5 - Paginación, Desplazamiento y Ordenamiento Multicolumna en Tablas (Priority: P2)

**Goal**: Implementar paginación accesible (10, 25, 50 registros), desplazamiento horizontal responsivo con encabezados fijos (`sticky`) y ordenamiento interactivo asc/desc con `aria-sort` en todas las tablas del panel.

**Independent Test**: Navegar entre páginas, cambiar el selector de tamaño a 25 registros, hacer clic en encabezados para ordenar asc/desc y verificar el desplazamiento horizontal en pantalla estrecha.

### Implementation for User Story 5
- [x] T029 [US5] Actualizar `frontend/src/components/admin/AdminTable.astro` incorporando el contenedor `.table-scroll-container` (`overflow-x: auto`) y estilos de encabezados fijos (`position: sticky; top: 0`)
- [x] T030 [US5] Integrar `TableController` en la tabla de Catálogo de Piezas en `frontend/src/scripts/products.ts` con ordenamiento por código, título y precio, selector de tamaño y persistencia en `URLSearchParams`
- [x] T031 [P] [US5] Integrar `TableController` en las tablas de Existencias y Libro Mayor de Inventario en `frontend/src/scripts/inventory.ts`
- [x] T032 [P] [US5] Integrar `TableController` en la tabla de Bitácora de Auditoría en `frontend/src/scripts/audit.ts`
- [x] T033 [P] [US5] Integrar `TableController` en la tabla de Colecciones en `frontend/src/scripts/collections.ts`
- [x] T034 [P] [US5] Integrar `TableController` en la tabla de Interesados (Leads) en `frontend/src/scripts/leads.ts`

**Checkpoint**: Todas las tablas del panel administrativo cuentan con paginación, scroll responsivo y ordenamiento interactivo reactivo (<200 ms).

---

## Phase 8: User Story 6 - Identificación Semántica de Estados y Ayudas Contextuales (Tooltips) (Priority: P3)

**Goal**: Normalizar la paleta semántica de badges de estado y operaciones con contraste WCAG 2.1 AA (≥4.5:1) e inicializar tooltips contextuales accesibles anti-desbordamiento en todas las pantallas.

**Independent Test**: Verificar que los badges reflejan verde (publicado/normal/INSERT), naranja (próximo/borrador/crítico/UPDATE) y rojo (agotado/DELETE) con contraste suficiente, y comprobar que los tooltips emergen al pasar el cursor o hacer foco con teclado.

### Implementation for User Story 6
- [x] T035 [P] [US6] Actualizar `frontend/src/scripts/inventory.ts` aplicando la regla matemática objetiva de inventario: "Agotado" (`saldo == 0`, rojo `.badge-danger`), "Stock Crítico" (`0 < saldo <= umbral_alerta`, naranja `.badge-warning`), y "Normal / Óptimo" (`saldo > umbral_alerta`, verde `.badge-success`)
- [x] T036 [P] [US6] Actualizar `frontend/src/scripts/audit.ts` aplicando badges diferenciados para operaciones `INSERT` (`.badge-success`), `UPDATE` (`.badge-warning`) y `DELETE` (`.badge-danger`)
- [x] T037 [P] [US6] Homogeneizar clases de badge semántico en Colecciones (`frontend/src/scripts/collections.ts`) y en Interesados (`frontend/src/scripts/leads.ts`)
- [x] T038 [US6] Inicializar la utilidad de tooltips en `frontend/src/layouts/AdminLayout.astro` e incorporar atributos `data-tooltip` descriptivos en todos los botones de acción, filtros y campos de formulario del Sitio Administrador

**Checkpoint**: Interfaz consistente, accesible y autoexplicativa en todos los módulos.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verificación integral, no regresión y aseguramiento de calidad final.

- [x] T039 [P] Ejecutar la suite completa de pruebas unitarias frontend con `npm --prefix frontend test` y confirmar 100% de aserciones aprobadas
- [x] T040 [P] Ejecutar la suite de pruebas backend con `pytest backend/api/app/routers/admin/test_ops.py` y confirmar 100% de pruebas aprobadas
- [x] T041 Ejecutar verificación estática de tipos de Astro con `npm --prefix frontend run check` garantizando cero errores de compilación
- [x] T042 Ejecutar el recorrido de validación end-to-end siguiendo todos los escenarios descritos en `specs/010-admin-portal-fixes/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Sin dependencias - arranque inmediato.
- **Foundational (Phase 2)**: Depende de Phase 1 - BLOQUEA todas las historias de usuario.
- **User Stories (Phase 3 a Phase 8)**: Dependen de Foundational (Phase 2).
  - US1 (Ficha Técnica sin 404), US2 (Movimiento Inventario) y US3 (Diff Auditoría) son P1 y representan el núcleo operativo.
  - US4 (Imágenes) y US5 (Tablas) son P2 y enriquecen la visualización y consulta.
  - US6 (Tooltips & Badges) es P3 y culmina la accesibilidad y consistencia semántica.
- **Polish (Phase 9)**: Depende de completar las historias de usuario implementadas.

### User Story Dependencies
- **US1 (P1)**: Independiente tras Phase 2.
- **US2 (P1)**: Independiente tras Phase 2.
- **US3 (P1)**: Requiere endpoint backend T020/T021 antes de T022/T023.
- **US4 (P2)**: Independiente tras Phase 2; se beneficia de US1 para navegación a ficha técnica.
- **US5 (P2)**: Consume `TableController` (T004) y se integra secuencialmente o en paralelo por pantalla.
- **US6 (P3)**: Consume utilidad `tooltip.ts` (T006) y clases CSS de Phase 1 (T003).

---

## Parallel Opportunities

```bash
# Paralelismo en Setup y Fundaciones (Fases 1 y 2):
T002 (Pydantic ChangeLogEntryOut) || T003 (Badges CSS)
T005 (Pruebas TableController) || T006 (Tooltip utility) || T007 (Pruebas Tooltip)

# Paralelismo en Historias de Usuario P1 tras Fase 2:
Desarrollador A: US1 (T008 -> T009 -> T010 -> T011 -> T012)
Desarrollador B: US2 (T013 -> T014 -> T015 -> T016 -> T017)
Desarrollador C: US3 (T018 -> T019 -> T020 -> T021 -> T022 -> T023)

# Paralelismo en Integración de Tablas (Fase 7):
T031 (Inventario) || T032 (Auditoría) || T033 (Colecciones) || T034 (Leads)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Completar Phase 1: Setup (`T001` - `T003`).
2. Completar Phase 2: Foundational (`T004` - `T007`).
3. Completar Phase 3: User Story 1 (`T008` - `T012`).
4. **Validar MVP**: Probar consulta de pieza `DIST` y verificar que carga la Ficha Técnica sin error 404.

### Incremental Delivery
1. **Incremento 1 (MVP)**: Ficha técnica dinámica universal operativa sin errores de ruta.
2. **Incremento 2**: Movimiento de inventario registrable desde cabecera y filas con resguardo de saldos.
3. **Incremento 3**: Auditoría con visor de diferencias (diff) funcional y Habeas Data.
4. **Incremento 4**: Carga de imágenes en catálogo y miniaturas visuales.
5. **Incremento 5**: Paginación, scroll horizontal y ordenamiento reactivo en todas las tablas.
6. **Incremento 6**: Tooltips accesibles anti-desbordamiento y normalización semántica de badges.
