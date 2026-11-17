# Tasks: Corrección y Gestión Dinámica de Ficha Técnica

**Input**: Design documents from `specs/023-fix-ficha-tecnica-data/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (aprobado), `spec.md` (auditado al 100% en `ficha-tecnica.md`), `constitution.md` (v1.2.0)  
**Tests**: Se incluyen pruebas automatizadas obligatorias (TDD) para cada historia de usuario según el Principio II de la Constitución.  
**Organization**: Tareas agrupadas por fases y por User Story para garantizar desarrollo y verificación independientes.  

---

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Tarea paralelizable (archivos distintos, sin dependencias pendientes).
- **[Story]**: Etiqueta de historia de usuario (`[US1]`, `[US2]`, `[US3]`, `[US4]`).
- Rutas explícitas y absolutas o relativas al repositorio en cada descripción.

---

## Phase 1: Setup (Infraestructura y Preparación)

**Purpose**: Verificación de herramientas, dependencias y entorno de ejecución local.

- [X] T001 Verificar conectividad y estado de PostgreSQL 16 con esquemas `zaven` y `audit` en `backend/api/app/db.py`
- [X] T002 [P] Validar suite de pruebas existente y tipado en backend ejecutando `pytest backend/api/tests/`
- [X] T003 [P] Validar suite de pruebas existente y chequeo de tipos en frontend ejecutando `npm test --prefix frontend` y `astro check --root frontend`

---

## Phase 2: Foundational (Prerrequisitos Bloqueantes de Base de Datos)

**Purpose**: Estructura DDL relacional, restricciones de integridad, triggers diferidos y datos base que bloquean a todas las historias de usuario.

> **CRÍTICO**: No comenzar las fases de historias de usuario hasta completar y verificar esta migración en PostgreSQL.

- [X] T004 Crear migración `backend/db/migrations/0011_reference_catalogs.up.sql` implementando:
  - Tablas `zaven.categories` y `zaven.fabric_compositions` con columnas `(id, code, name, is_active, updated_at)` y restricciones `uq_*_code` (`code ~ '^[a-z][a-z0-9_]{1,29}$'`) y `uq_*_name` (`name` 1..100).
  - Triggers `tg_set_updated_at()` y `tg_immutable_columns('code')` en `categories`, `fabric_compositions`, `fit_types` y `print_techniques`.
  - Añadir columna `is_active boolean NOT NULL DEFAULT true` en `zaven.fit_types` y `zaven.print_techniques`.
  - Añadir columnas `category_id smallint REFERENCES zaven.categories(id) ON DELETE RESTRICT` y `fabric_composition_id smallint REFERENCES zaven.fabric_compositions(id) ON DELETE RESTRICT` en `zaven.products` con índices `ix_products_category_id` e `ix_products_fabric_composition_id`.
  - Actualizar `ck_products_published_requires_datasheet` en `zaven.products` para exigir `category_id IS NOT NULL` y `fabric_composition_id IS NOT NULL` cuando `status = 'published'`.
- [X] T005 Incorporar semillas iniciales y script de backfill histórico en `backend/db/migrations/0011_reference_catalogs.up.sql` para:
  - Sembrar categorías base (`camisetas`, `buzos_hoodies`, `chaquetas`), cortes (`regular`, `oversize`, `boxy_fit`), técnicas (`screen_print`, `dtf`, `embroidery`) y composiciones (`100_cotton`, `80_20_cotton_poly`, `french_terry`).
  - Mapear y actualizar `products.category_id` según el código de la prenda (`TEE`/`DIST` -> `camisetas`, `HD` -> `buzos_hoodies`, `JK` -> `chaquetas`).
  - Normalizar e insertar dinámicamente valores únicos de `products.fabric_composition` hacia `zaven.fabric_compositions` y vincular `products.fabric_composition_id`, validando que `SELECT count(*) FROM zaven.products WHERE category_id IS NULL;` sea exactamente `0`.
- [X] T006 Crear migración de reversión limpia `backend/db/migrations/0011_reference_catalogs.down.sql` eliminando FKs, columnas y tablas creadas simétricamente.
- [X] T007 Actualizar la función de integridad diferida al `COMMIT` `zaven.product_publication_issues` en `backend/db/migrations/0011_reference_catalogs.up.sql` para validar que toda variante activa posea una portada con su respectivo `color_id` (`cover_image_missing_per_color`).
- [X] T008 Aplicar y verificar la migración en base de datos ejecutando `scripts/check_drift.sh` o el script de migración correspondiente.

**Checkpoint**: Base de datos preparada con tablas relacionales, semillas y restricciones diferidas. Las historias de usuario pueden implementarse en paralelo o secuencialmente.

---

## Phase 3: User Story 1 - Persistencia y Asociación Fiel de Colección (Priority: P1) 🎯 MVP

**Goal**: Garantizar que el selector de Colección de Pertenencia en Datos Generales transmita y persista `collection_id: integer` en PostgreSQL sin perderse al guardar, recargar o actualizar otros campos de la pieza.

**Independent Test**: Abrir `/admin/products/detail?code=DIST`, cambiar la colección en el selector, presionar "Guardar Datos Generales", recargar la página y verificar que la colección seleccionada se conserva tanto en el selector como en la insignia del encabezado.

### Tests para User Story 1 (TDD)
- [X] T009 [P] [US1] Crear prueba unitaria y de integración en `backend/api/tests/test_admin_products_collection.py` verificando que `PATCH /admin/v1/products/{code}` con payload `{"collection_id": X}` actualiza la colección, responde 404 si la colección no existe, y que omitir la colección no altera la relación existente.
- [X] T010 [P] [US1] Crear prueba unitaria en `frontend/src/scripts/product-detail/state.test.ts` verificando que `buildProductPatchPayload` genera un objeto con `collection_id` numérico y que preserva dicho valor independientemente de la resolución de slugs.

### Implementación para User Story 1
- [X] T011 [P] [US1] Actualizar esquemas Pydantic en `backend/api/app/schemas_admin.py` añadiendo `collection_id: int | None = None` a `ProductPatch` y `ProductFields` con `extra="forbid"`, y verificar su inclusión en `TABLE_COLUMNS["products"]` en `backend/api/app/sqlutil.py`.
- [X] T012 [US1] Modificar `PRODUCT_SELECT` y `_resolve_product_refs` en `backend/api/app/services/catalog_service.py` para seleccionar explícitamente `p.collection_id` en las consultas de producto y validar la existencia de `collection_id` contra `zaven.collections` elevando HTTP 404 `collection_not_found` si es inexistente.
- [X] T013 [P] [US1] Actualizar `buildProductPatchPayload` en `frontend/src/scripts/product-detail/state.ts` para incluir obligatoriamente `collection_id: Number(values.collectionId)` en el payload resultante.
- [X] T014 [US1] Modificar `populateDatosTab` y `renderHeader` en `frontend/src/scripts/product-detail/render.ts` para seleccionar el `<option>` cuyo `value` coincida exactamente con `currentProduct.collection_id` (numérico) y reflejar el título correcto en la insignia.
- [X] T015 [US1] Ejecutar pruebas `pytest backend/api/tests/test_admin_products_collection.py` y `npm test --prefix frontend` confirmando que pasan en verde.

**Checkpoint**: User Story 1 funcional y testeable de forma independiente (MVP alcanzado).

---

## Phase 4: User Story 2 - Evaluación Fidedigna del Criterio 8 en Auditoría de Publicación (Priority: P1)

**Goal**: Garantizar que el Criterio 8 ("Imagen de Portada por Cada Color") exhiba un aprobado inequívoco cuando todas las variantes activas tengan portada asignada a su color, y reporte pendiente únicamente cuando falte la portada de algún color representativo.

**Independent Test**: Asignar portadas para los colores `NEG` y `BLA` de una pieza con ambas variantes activas; verificar en `/admin/products/publish?code=DIST` que el Criterio 8 muestra check verde. Retirar la portada de `BLA` y verificar que el Criterio 8 pasa de inmediato a pendiente con cruz roja.

### Tests para User Story 2 (TDD)
- [X] T016 [P] [US2] Crear prueba de servicio y endpoint en `backend/api/tests/test_admin_media_cover.py` verificando que `PUT /admin/v1/products/{code}/media/{media_id}/cover` con `{"color_code": "NEG"}` actualiza `color_id` al ID del color en `product_media` y degrada a `gallery` portadas previas del mismo color.
- [X] T017 [P] [US2] Crear pruebas unitarias en `frontend/src/scripts/publish.test.ts` evaluando la función `evaluateRequirements` con piezas monocolor, multicolor, portadas genéricas y portadas específicas por color.

### Implementación para User Story 2
- [X] T018 [US2] Corregir la función `set_cover_product_media` en `backend/api/app/services/catalog_service.py` para actualizar `color_id = COALESCE(%s, color_id)` sobre `zaven.product_media` al promover una imagen a portada con un color determinado.
- [X] T019 [P] [US2] Actualizar semillas en `backend/db/seeds/dev_sample_data.sql` asignando los `color_id` correspondientes a las portadas sembradas para `'DIST'`, `'INST'`, `'FDE'` y `'PROX'` para evitar falsos negativos en desarrollo.
- [X] T020 [P] [US2] Modificar `getProductMedia` en `frontend/src/lib/api.ts` para resolver el código de producto al ID numérico en modo demo antes de delegar a `DemoStorage`.
- [X] T021 [P] [US2] Actualizar `DemoStorage` en `frontend/src/lib/demo-storage.ts` para admitir búsqueda de multimedia por código alfanumérico o ID numérico sin emitir `NaN`.
- [X] T022 [US2] Ajustar `evaluateRequirements` en `frontend/src/scripts/publish/init.ts` asegurando que la evaluación de `passCover` compare estrictamente `mCol === col` para cada color de variante activa (`is_active = true`), armonizado con la función `zaven.product_publication_issues`.
- [X] T023 [US2] Ejecutar pruebas `pytest backend/api/tests/test_admin_media_cover.py` y `npm test --prefix frontend` validando aprobación del 100%.

**Checkpoint**: User Story 2 funcional; la auditoría de portadas refleja fidedignamente la realidad en backend, frontend y modo demo.

---

## Phase 5: User Story 3 - Administración Dinámica de Catálogos de Atributos Técnicos (Priority: P2)

**Goal**: Permitir dar de alta, consultar, editar y desactivar dinámicamente opciones en los catálogos de Categorías, Cortes, Técnicas de Impresión y Composiciones Textiles vía API REST y selectores dinámicos en backoffice.

**Independent Test**: Crear un nuevo corte (ej. "Boxy Oversized") vía API o formulario, acceder a la ficha técnica de una pieza y verificar que aparece disponible en el selector de corte; desactivar una opción existente y comprobar que se renderiza con el distintivo `[Inactivo]` deshabilitada para nuevas asignaciones.

### Tests para User Story 3 (TDD)
- [X] T024 [P] [US3] Crear pruebas de contrato y CRUD en `backend/api/tests/test_admin_catalogs.py` para `GET/POST /admin/v1/reference/{catalog}` y `PATCH /admin/v1/reference/{catalog}/{id}` verificando códigos HTTP 200, 201, 404, 409 y 422, así como inmutabilidad de `code`.
- [X] T025 [P] [US3] Crear pruebas unitarias en `frontend/src/scripts/product-detail/catalogs.test.ts` para la carga dinámica de selectores, manejo de estados (loading, success, empty, error) y renderizado de opciones inactivas.

### Implementación para User Story 3
- [X] T026 [P] [US3] Definir esquemas Pydantic `ReferenceItemCreate`, `ReferenceItemPatch` y `ReferenceItemOut` en `backend/api/app/schemas_admin.py` con validaciones regex `^[a-z][a-z0-9_]{1,29}$`, límites de caracteres y `extra="forbid"`, y registrar las nuevas tablas y columnas (`category_id`, `fabric_composition_id`, `is_active`) en `TABLE_COLUMNS` de `backend/api/app/sqlutil.py`.
- [X] T027 [US3] Implementar funciones genéricas de servicio en `backend/api/app/services/catalog_service.py` (`list_reference_items`, `create_reference_item`, `patch_reference_item`) con control de unicidad (`HTTP 409`), inmutabilidad de `code`, mapeo explícito de kebab-case a snake_case (`CATALOG_TABLE_MAP`) y validación fail-closed de lista blanca (`categories`, `fit_types`, `print_techniques`, `fabric_compositions`).
- [X] T028 [US3] Exponer rutas administrativas parametrizadas en `backend/api/app/routers/admin/catalog.py` para `GET /admin/v1/reference/{catalog}`, `POST /admin/v1/reference/{catalog}` y `PATCH /admin/v1/reference/{catalog}/{id}` protegidas con `require_admin`.
- [X] T029 [P] [US3] Añadir métodos de catálogo dinámico en `frontend/src/lib/api.ts` (`getReferenceCatalog`, `createReferenceItem`, `patchReferenceItem`) con soporte para modo conectado y simulación en `DemoStorage`.
- [X] T030 [P] [US3] Actualizar tipos e interfaces TypeScript en `frontend/src/types/catalog.ts` incorporando la interfaz `ReferenceItem` y los nuevos campos en `Product`.
- [X] T031 [US3] Reemplazar opciones hardcodeadas en `frontend/src/pages/admin/products/detail.astro`:
  - Transformar el selector de categoría estático en selector dinámico con contenedor para estados de carga y error.
  - Reemplazar el input de texto libre de composición textil por un selector dinámico con soporte de opciones activas.
- [X] T032 [US3] Actualizar `frontend/src/scripts/product-detail/init.ts` y `render.ts` para consultar concurrentemente los cuatro catálogos, poblar los selectores dinámicos, renderizar opciones inactivas con `[Inactivo]` (`disabled`) e implementar los 4 estados de interfaz (loading, success, empty, error) con reintento.
- [X] T033 [US3] Actualizar `forms.ts` y `state.ts` en `frontend/src/scripts/product-detail/` para incluir `category_id` y `fabric_composition_id` en `buildProductPatchPayload`.
- [X] T034 [US3] Ejecutar pruebas `pytest backend/api/tests/test_admin_catalogs.py` y `npm test --prefix frontend` validando la administración dinámica integral.

**Checkpoint**: User Story 3 completada; los cuatro catálogos son completamente administrables y consumidos dinámicamente.

---

## Phase 6: User Story 4 - Plantilla Asistida Editable de Instrucciones de Lavado y Cuidado (Priority: P3)

**Goal**: Inicializar el campo de Instrucciones de Lavado con una plantilla asistida estructurada de 5 puntos en prendas nuevas o vacías, garantizando que contenidos personalizados nunca sean sobreescritos ni sustituidos al consultar o guardar.

**Independent Test**: Crear una pieza nueva y comprobar que el campo de cuidados contiene las 5 viñetas estándar; personalizar el texto agregando una nota especial, guardar y recargar: el texto personalizado debe conservarse exactamente como fue guardado sin reinyectar la plantilla. Borrar el texto voluntariamente y guardar: debe mantenerse vacío.

### Tests para User Story 4 (TDD)
- [X] T035 [P] [US4] Crear pruebas unitarias en `frontend/src/scripts/product-detail.test.ts` verificando la lógica de inyección de plantilla condicional: inyección en campos nulos o vacíos, preservación de textos existentes y respeto a vaciados intencionales.

### Implementación para User Story 4
- [X] T036 [P] [US4] Definir constante con la plantilla asistida estándar de 5 puntos en `frontend/src/scripts/product-detail/state.ts`:
  - Lavar con agua fría (máx. 30°C) en ciclo delicado.
  - Lavar y planchar la prenda al revés para proteger estampados y fibras.
  - No usar blanqueador clorado ni detergentes abrasivos.
  - Secar a la sombra en superficie plana; no usar secadora automática.
  - No planchar directamente sobre gráficos, bordados o apliques.
- [X] T037 [US4] Actualizar `populateDatosTab` en `frontend/src/scripts/product-detail/render.ts` para inicializar `detail-care` con la plantilla estándar únicamente si `currentProduct.care_instructions` es estrictamente nulo o no está definido, manteniendo intacto el valor almacenado si ya existe contenido.
- [X] T038 [US4] Ajustar `forms.ts` en `frontend/src/scripts/product-detail/forms.ts` para permitir el guardado de texto vacío o `null` sin reinyectar la plantilla automática tras la confirmación de guardado.
- [X] T039 [US4] Ejecutar pruebas de frontend con `npm test --prefix frontend` confirmando cumplimiento del 100%.

**Checkpoint**: User Story 4 completada; plantilla asistida operativa sin riesgo de pérdida de datos editoriales.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Verificación cruzada integral, aseguramiento de compuertas de calidad constitucionales y sincronización de documentación.

- [X] T040 [P] Ejecutar todos los escenarios de validación de extremo a extremo definidos en `specs/023-fix-ficha-tecnica-data/quickstart.md`
- [X] T041 [P] Ejecutar verificación de drift de esquema de base de datos con `bash scripts/check_drift.sh` y certificar 0 diferencias
- [X] T042 Ejecutar suite completa de backend: `pytest backend/api/tests/ -v` y comprobar 0 fallos
- [X] T043 Ejecutar suite completa de frontend: `npm test --prefix frontend` y comprobar 0 fallos
- [X] T044 [P] Ejecutar análisis estático y compilación: `astro check --root frontend` y `npm run build --prefix frontend` certificando 0 errores de tipado
- [X] T045 [P] Sincronizar diccionario de datos o esquemas en `backend/docs/` y actualizar referencias en `openapi.json`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T003)"] --> Foundational["Phase 2: Foundational DDL & Migrations (T004-T008)"]
    Foundational --> US1["Phase 3: US1 - Colección de Pertenencia (T009-T015)"]
    Foundational --> US2["Phase 4: US2 - Auditoría Criterio 8 (T016-T023)"]
    Foundational --> US3["Phase 5: US3 - Catálogos Dinámicos (T024-T034)"]
    US3 --> US4["Phase 6: US4 - Plantilla Asistida de Cuidados (T035-T039)"]
    US1 --> Polish["Phase 7: Polish & Quality Gates (T040-T045)"]
    US2 --> Polish
    US4 --> Polish
```

### Oportunidades de Ejecución Paralela
- **Fase 1**: `T002` y `T003` pueden ejecutarse en paralelo.
- **Fase 2**: Una vez completada la migración `T004`-`T008`, las historias **US1**, **US2** y **US3** pueden comenzar en paralelo.
- **Dentro de US1**: `T009` (test backend), `T010` (test frontend), `T011` (Pydantic) y `T013` (state payload) son paralelizables.
- **Dentro de US2**: `T016` (test backend), `T017` (test frontend), `T019` (seeds SQL), `T020` y `T021` (demo storage) son paralelizables.
- **Dentro de US3**: `T024` (test backend), `T025` (test frontend), `T026` (Pydantic), `T029` (api client) y `T030` (TypeScript types) son paralelizables.
- **Fase 7**: `T040`, `T041`, `T044` y `T045` pueden correr en paralelo.

---

## Implementation Strategy & MVP

1. **Paso 1 (Fundación)**: Ejecutar Fase 1 y Fase 2. La migración `0011_reference_catalogs.up.sql` blinda la base de datos con las nuevas tablas relacionales y triggers diferidos al `COMMIT`.
2. **Paso 2 (MVP - User Story 1)**: Implementar US1 (Colección de Pertenencia). Resuelve inmediatamente el problema de desvinculación de prendas y restaura la navegación del catálogo.
3. **Paso 3 (User Story 2)**: Implementar US2 (Criterio 8). Desbloquea la auditoría de publicación permitiendo que piezas listas sean publicadas sin falsos negativos.
4. **Paso 4 (User Story 3)**: Implementar US3 (Catálogos Dinámicos). Erradica opciones quemadas y empodera al administrador para gestionar tipologías textiles.
5. **Paso 5 (User Story 4)**: Implementar US4 (Plantilla Asistida). Acelera la redacción técnica estandarizada.
6. **Paso 6 (Verificación Final)**: Superar las compuertas constitucionales QG-1 a QG-6 con pruebas automatizadas en verde y cero drift.