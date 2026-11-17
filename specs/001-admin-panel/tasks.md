# Tasks: Panel Administrador ZAVEN

**Input**: Design documents from `specs/001-admin-panel/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `checklists/release-gate.md`)

**Prerequisites**: `plan.md` aprobado, `spec.md` validado con 32/32 criterios de calidad en `release-gate.md`, contratos de API y Modo Demostración definidos.

**Organization**: Las tareas están agrupadas por fases y por cada Historia de Usuario (US1 a US8) en orden de prioridad, permitiendo la implementación, prueba y entrega incremental e independiente de cada funcionalidad.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Ejecutable en paralelo (archivos independientes sin dependencias cruzadas bloqueantes).
- **[Story]**: Historia de usuario a la que pertenece (`[US1]` a `[US8]`). Las fases Setup, Foundational y Polish no llevan etiqueta de historia.

---

## Phase 1: Setup (Inicialización y Configuración)

**Propósito**: Inicialización del entorno de frontend en `frontend/` con Astro 5, TypeScript estricto y herramientas de verificación.

- [X] T001 Inicializar la estructura del proyecto Astro en `frontend/package.json` con dependencias `astro` (v5.x), `typescript` (v5.6+), `@astrojs/check` y `vitest`.
- [X] T002 Configurar `frontend/astro.config.mjs` con salida estática (`output: 'static'`) y configuración de rutas base.
- [X] T003 [P] Configurar el compilador de TypeScript en `frontend/tsconfig.json` con `"strict": true`, `"noImplicitAny": true` y path aliases (`@/*` -> `./src/*`).
- [X] T004 [P] Crear archivo de protección contra motores de búsqueda en `frontend/public/robots.txt` con directiva `User-agent: *\nDisallow: /`.
- [X] T005 [P] Integrar los activos gráficos oficiales (isólogo ZAVEN en versiones positiva y negativa y favicon) en `frontend/public/assets/` y `frontend/public/favicon.svg`.

---

## Phase 2: Foundational (Infraestructura Bloqueante y Núcleo de Cliente)

**Propósito**: Infraestructura transversal compartida requerida antes de implementar cualquier pantalla o historia de usuario.

**⚠️ CRÍTICO**: Ninguna historia de usuario puede comenzar hasta que esta fase esté completada.

- [X] T006 [P] Definir los tokens de diseño CSS nativos de ZAVEN en `frontend/src/styles/tokens.css` con variables para Asfalto (`#111110`), Marfil (`#F3EEE5`), Naranja (`#F4511E`, hover `#D64016`, focus `#FF8A62`), bordes de 3 a 8 px y escala tipográfica Montserrat (Bold 700 / Light 300).
- [X] T007 [P] Implementar las reglas globales y utilidades de accesibilidad en `frontend/src/styles/global.css` (reset CSS, estilos base, indicadores de foco visible `:focus-visible`, clases para áreas táctiles de 44 px y soporte de `@media (prefers-reduced-motion: reduce)`).
- [X] T008 [P] Crear las definiciones de tipos e interfaces del dominio en `frontend/src/types/catalog.ts`, `frontend/src/types/inventory.ts`, `frontend/src/types/leads.ts` y `frontend/src/types/api.ts` reflejando fielmente `specs/001-admin-panel/data-model.md`.
- [X] T009 [P] Implementar utilidades de sanitización CSV anti-inyección de fórmulas (CWE-1236) en `frontend/src/lib/csv.ts` escapando caracteres `=`, `+`, `-`, `@`.
- [X] T010 [P] Implementar la función pura de derivación inmutable de SKU `deriveSku(productCode, colorCode, sizeCode)` en `frontend/src/lib/sku.ts` con formato `ZVN-{PIEZA}-{COLOR}-{TALLA}` en mayúsculas.
- [X] T011 Construir el dataset semilla representativo de ZAVEN en `frontend/src/lib/demo-seeds.ts` con colecciones en los 4 estados, pieza incompleta para detonar error 422, variante con saldo bajo para detonar error 409 y lead con payload de prueba.
- [X] T012 Implementar el motor de almacenamiento y simulación del Modo Demostración en `frontend/src/lib/demo-storage.ts` aislando los datos bajo el prefijo `zaven_demo_*` en `sessionStorage` e implementando las reglas de rechazo 422 y 409.
- [X] T013 Implementar el gestor de sesión y custodia de credenciales en `frontend/src/lib/session.ts` bajo el prefijo `zaven_session_*` en `sessionStorage`, detección de expiración 401 y verificación de rutas internas `next`.
- [X] T014 Implementar el cliente HTTP centralizado en `frontend/src/lib/api.ts` con patrón adaptador dual que despacha a la API `/admin/v1` (con cabecera `Authorization: Bearer <token>`) o al simulador `demo-storage.ts`, normalizando las respuestas de error en la estructura `ApiError`.
- [X] T015 [P] Construir componentes base reutilizables: `frontend/src/components/StatusBadge.astro`, `frontend/src/components/MetricCard.astro`, `frontend/src/components/ModalDialog.astro` (diálogo nativo `<dialog>` accesible), `frontend/src/components/EmptyState.astro` y `frontend/src/components/Toast.astro`.
- [X] T016 Construir el layout maestro compartido en `frontend/src/layouts/AdminLayout.astro` con navegación lateral accesible, indicador superior de Modo Demostración con botón de restablecimiento, control de cierre de sesión y guarda de sesión en cliente.

**Checkpoint**: Base lista. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Autenticación, Control de Acceso y Modo Demostración (Priority: P1) 🎯 MVP

**Meta**: Operadores pueden autenticarse con Google OIDC (o token manual en desarrollo) o activar el Modo Demostración local para operar sin backend.

**Prueba Independiente**: Cargar `/admin/login`, ingresar en modo demo, comprobar almacenamiento en `sessionStorage` (`zaven_demo_active`), verificar que no se permita acceso directo a `/admin/dashboard` sin sesión y que un 401 purgue las credenciales.

### Pruebas para User Story 1

- [X] T017 [P] [US1] Crear pruebas unitarias de custodia de sesión y aislamiento de namespaces `zaven_session_*` vs `zaven_demo_*` en `frontend/tests/session.test.ts`.

### Implementación para User Story 1

- [X] T018 [US1] Maquetar la pantalla de acceso en `frontend/src/pages/admin/login.astro` incorporando contenedor del botón de Google Identity Services, formulario condicional para token manual de desarrollo, botón de acceso a Modo Demostración y banner accesible de alertas (`role="alert"`).
- [X] T019 [US1] Implementar la lógica cliente de acceso en `frontend/src/scripts/login.ts` (inicialización de GIS, captura del ID token OIDC, persistencia en `zaven_session_token`, activación de modo demo, manejo de errores 401 de sesión expirada y redirección segura hacia el parámetro `next`).
- [X] T020 [US1] Crear la página raíz de redirección en `frontend/src/pages/index.astro` para derivar automáticamente a `/admin/dashboard` si hay sesión activa o a `/admin/login` en caso contrario.

**Checkpoint**: User Story 1 completada y funcional como MVP de acceso y modo demo.

---

## Phase 4: User Story 2 - Tablero de Control / Dashboard y Estado Operativo (Priority: P2)

**Meta**: Visualización ejecutiva de piezas publicadas, cuenta regresiva de días al próximo lanzamiento, alertas de stock crítico (< umbral o 5), total de interesados confirmados y progreso de borradores.

**Prueba Independiente**: Cargar `/admin/dashboard` y verificar los 4 contadores de métricas, la cuenta regresiva en días de la colección próxima ("Drop 02"), la alerta de stock crítico de `ZVN-DRP01-TEE02-NEG-S` y la barra de progreso de requisitos del borrador `DRP02-HD01`.

### Implementación para User Story 2

- [X] T021 [US2] Maquetar la vista del tablero en `frontend/src/pages/admin/dashboard.astro` con tarjetas de métricas cuantitativas, sección de alertas críticas de stock, widget de próximo drop y lista de piezas en borrador con barras de avance.
- [X] T022 [US2] Implementar la lógica de consulta y cálculo reactivo en `frontend/src/scripts/dashboard.ts` (consumo de `/admin/v1/collections`, `/admin/v1/inventory/low-stock`, `/admin/v1/products`, cálculo de días a `launch_at`, cálculo de porcentaje de requisitos cumplidos y manejo de los 4 estados de la matriz FR-019).

**Checkpoint**: Historias 1 y 2 funcionando conjuntamente.

---

## Phase 5: User Story 3 - Gestión del Ciclo de Vida de Colecciones (Priority: P3)

**Meta**: CRUD de colecciones con estados `draft`, `upcoming`, `published`, `archived`. Advertencia explícita de no exposición para colecciones próximas y validación de fecha obligatoria para publicadas.

**Prueba Independiente**: Crear una colección con slug válido, asignarle estado `upcoming` comprobando que aparezca la advertencia de no exposición pública, e intentar pasar a `published` sin fecha de lanzamiento verificando que el formulario bloquee la acción.

### Implementación para User Story 3

- [X] T023 [US3] Maquetar la interfaz de colecciones en `frontend/src/pages/admin/collections/index.astro` con tabla responsive, badges de estado, mensaje de estado vacío y diálogo modal `<dialog>` para creación y edición de colecciones.
- [X] T024 [US3] Implementar la lógica cliente en `frontend/src/scripts/collections.ts` (listado, validación de slug `^[a-z0-9]+(?:-[a-z0-9]+)*$`, llamadas a `getCollections`, `createCollection` y `updateCollection` vía `api.ts`, captura del error 409 `slug_taken`, visualización de advertencia para `upcoming` y estados de la matriz FR-019).

**Checkpoint**: Historias 1, 2 y 3 operativas e independientes.

---

## Phase 6: User Story 4 - Catálogo y Ficha Multidimensional de Piezas (Priority: P4)

**Meta**: Catálogo con filtros avanzados y ficha técnica estructurada en cuatro pestañas sincronizadas con la URL (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`). Derivación inmutable de SKU `ZVN-{PIEZA}-{COLOR}-{TALLA}`. Portada única por color y textos alternativos descriptivos.

**Prueba Independiente**: Filtrar piezas por estado o colección, abrir ficha técnica, alternar entre pestañas comprobando que el hash de la URL se actualice sincrónicamente, agregar una variante comprobando la generación automática del SKU en mayúsculas sin edición manual, y asociar una imagen exigiendo texto alternativo.

### Pruebas para User Story 4

- [X] T025 [P] [US4] Crear pruebas unitarias del derivador de SKU inmutable en `frontend/tests/sku.test.ts` evaluando piezas, colores y tallas válidas e inconsistentes.

### Implementación para User Story 4

- [X] T026 [US4] Maquetar el catálogo general de piezas en `frontend/src/pages/admin/products/index.astro` con barra de búsqueda, filtros por colección y estado, tabla responsive con scroll horizontal y estados de carga/vacío.
- [X] T027 [US4] Implementar la lógica del listado de catálogo en `frontend/src/scripts/products.ts` (filtrado en tiempo real, búsqueda por texto, paginación y manejo de errores de red).
- [X] T028 [US4] Maquetar la ficha detallada de pieza en `frontend/src/pages/admin/products/[code].astro` con cabecera de producto, navegación por pestañas (`#datos`, `#variantes`, `#imagenes`, `#guia-tallas`) y formularios especializados para cada pestaña.
- [X] T029 [US4] Implementar la lógica de la ficha de pieza en `frontend/src/scripts/product-detail.ts` (sincronización bidireccional de pestañas con el hash de la URL, guardado de datos generales, adición matricial de variantes con cálculo inmutable de SKU, gestión de galería multimedia con regla de portada única por color y edición de medidas de la guía de tallas).

**Checkpoint**: Gestión integral del catálogo completada.

---

## Phase 7: User Story 5 - Checklist de Requisitos y Publicación Asistida (Priority: P5)

**Meta**: Auditoría visual de los 9 requisitos de publicación. Captura del error HTTP 422 `publication_requirements_not_met` procesando el arreglo `error.details.missing` para guiar al operador hacia los faltantes.

**Prueba Independiente**: Abrir la pieza borrador incompleta `DRP02-HD01`, intentar publicarla, y comprobar que la interfaz captura el 422 y despliega en rojo los elementos pendientes (`cover_image` y `size_chart_measurements`) con enlaces directos a sus pestañas.

### Pruebas para User Story 5

- [X] T030 [P] [US5] Crear pruebas unitarias de procesamiento de errores 422 y mapeo de faltantes en `frontend/tests/publish.test.ts`.

### Implementación para User Story 5

- [X] T031 [US5] Maquetar la pantalla de publicación asistida en `frontend/src/pages/admin/products/publish.astro` con resumen de la prenda, checklist visual de los 9 requisitos obligatorios, botón de confirmación y contenedor de alertas de faltantes.
- [X] T032 [US5] Implementar la lógica de publicación en `frontend/src/scripts/publish.ts` (inspección previa de requisitos en cliente, despacho de publicación a `api.ts`, interceptación del error HTTP 422 mapeando `error.details.missing`, resaltado de faltantes con enlaces de acción directa a las pestañas y toast accesible `role="status"` ante éxito).

**Checkpoint**: Flujo de publicación auditada y control de integridad completado.

---

## Phase 8: User Story 6 - Control de Inventario por Libro Mayor y Movimientos Auditados (Priority: P6)

**Meta**: Registro de existencias mediante movimientos justificados (`initial_stock`, `restock`, `adjustment`, `write_off`), previsualización del saldo resultante, bloqueo de edición directa de stock y manejo del error HTTP 409 `insufficient_stock`.

**Prueba Independiente**: Seleccionar variante con 2 unidades de stock, formular movimiento de baja con `-5` unidades, comprobar que la vista previa marque saldo proyectado negativo (-3) y verificar que el intento de confirmación sea rechazado con 409 `insufficient_stock` sin alterar el saldo en el libro mayor.

### Pruebas para User Story 6

- [X] T033 [P] [US6] Crear pruebas unitarias del cálculo de saldos y validaciones de movimientos en `frontend/tests/inventory.test.ts`.

### Implementación para User Story 6

- [X] T034 [US6] Maquetar la pantalla de inventario en `frontend/src/pages/admin/inventory.astro` con tabla de existencias actuales (con indicadores de stock crítico), diálogo modal `<dialog>` de registro de movimiento con selector de motivo y campo de notas, y tabla de historial de movimientos.
- [X] T035 [US6] Implementar la lógica de inventario en `frontend/src/scripts/inventory.ts` (bloqueo estricto de campos de stock directo, cálculo reactivo en vivo del saldo proyectado `on_hand + delta`, validación de motivo y delta != 0, envío del movimiento vía `api.ts`, captura y traducción del error HTTP 409 `insufficient_stock` y actualización en vivo del historial).

**Checkpoint**: Control estricto de inventario por libro contable completado.

---

## Phase 9: User Story 7 - Gestión de Interesados y Exportación Segura de Lanzamientos (Priority: P7)

**Meta**: Consulta de interesados confirmados por drop, exportación de lista de envío en CSV con las 5 columnas ordenadas exactas (`public_id,email,full_name,consent_given_at,consent_policy_version`) neutralizando inyecciones de fórmulas (`=`, `+`, `-`, `@`), y anonimización de lead conforme a Habeas Data (Ley 1581 de Colombia).

**Prueba Independiente**: Filtrar interesados del Drop 02, exportar CSV comprobando que el suscriptor con nombre `=cmd|...` aparezca neutralizado como `'=cmd|...`, y ejecutar la anonimización de un suscriptor mediante diálogo modal confirmando su disociación inmediata.

### Pruebas para User Story 7

- [X] T036 [P] [US7] Crear pruebas unitarias del exportador y sanitizador CSV en `frontend/tests/csv.test.ts` verificando la neutralización de payloads maliciosos con apóstrofe y el orden estricto de columnas.

### Implementación para User Story 7

- [X] T037 [US7] Maquetar la pantalla de interesados en `frontend/src/pages/admin/leads.astro` con selector de colección, tabla responsive de suscriptores confirmados, botón de exportación CSV y diálogo modal `<dialog>` de confirmación para anonimización de titular.
- [X] T038 [US7] Implementar la lógica cliente en `frontend/src/scripts/leads.ts` (consulta de lista de lanzamiento por drop, armado del archivo CSV ordenado con neutralización anti-inyección vía `csv.ts`, disparo de descarga Blob en navegador, y ejecución del flujo de anonimización legal invocando `anonymizeLead` con confirmación explícita).

**Checkpoint**: Módulo de interesados, exportación segura y Habeas Data completado.

---

## Phase 10: User Story 8 - Bitácora de Auditoría y Trazabilidad Operativa (Priority: P8)

**Meta**: Consulta histórica de solo lectura con filtros por tabla (`collections`, `products`, `product_variants`, `inventory_movements`, etc.), actor y tipo de operación (`INSERT`, `UPDATE`, `DELETE`), aplicando enmascaramiento semántico sobre datos confidenciales (`u***@dominio.com`, `Nombre I.***`, tokens a 6 caracteres).

**Prueba Independiente**: Cargar `/admin/audit`, aplicar filtros por tabla y comprobar que los correos y nombres aparezcan enmascarados semánticamente y que la interfaz sea estrictamente de solo lectura sin opciones de mutación.

### Pruebas para User Story 8

- [X] T039 [P] [US8] Crear pruebas unitarias de enmascaramiento de datos personales y credenciales en `frontend/tests/audit.test.ts`.

### Implementación para User Story 8

- [X] T040 [US8] Maquetar la bitácora de auditoría en `frontend/src/pages/admin/audit.astro` con barra de filtros por tabla, actor y operación, tabla cronológica de eventos de solo lectura y diálogo modal `<dialog>` de visualización de detalles (`old_values` y `new_values`).
- [X] T041 [US8] Implementar la lógica de auditoría en `frontend/src/scripts/audit.ts` (consulta paginada de actividad, aplicación de enmascaramiento semántico sobre cadenas confidenciales antes de renderizar, formateo de diferencias en el modal y verificación de solo lectura).

**Checkpoint**: Las 8 pantallas del panel administrador están implementadas e integradas.

---

## Phase 11: Polish & Cross-Cutting Concerns

**Propósito**: Verificación integral de calidad, pruebas automatizadas, auditoría estática, documentación y preparación para entrega.

- [X] T042 [P] Implementar el modal de reautenticación in-situ en `frontend/src/components/ReauthModal.astro` y su lógica de integración en `frontend/src/scripts/reauth.ts` para capturar respuestas 401 en formularios activos y permitir renovar el token sin perder datos ingresados.
- [X] T043 Ejecutar la suite completa de pruebas unitarias con `npm test` (`vitest run`) en `frontend/` y garantizar que el 100% de las pruebas pasen en verde.
- [X] T044 Ejecutar el análisis estático de tipos con `npm run check` (`astro check`) en `frontend/` y certificar cero errores de compilación o tipado.
- [X] T045 Ejecutar la compilación estática de producción con `npm run build` (`astro build`) en `frontend/` y validar la generación limpia del directorio `frontend/dist/`.
- [X] T046 [P] Redactar la documentación de puesta en marcha en `frontend/README.md` con instrucciones de ejecución (`npm install && npm run dev`), arquitectura del panel, guía de prueba del Modo Demostración y lista de supuestos de backend pendientes de contrastar.
- [X] T047 [P] Crear script de conveniencia en la raíz `package.json` para ejecutar comandos del frontend desde el directorio principal del repositorio.

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup (T001 - T005)
         │
         ▼
Phase 2: Foundational (T006 - T016)  ◄── [BLOQUEANTE: Requerido antes de cualquier historia]
         │
         ├──────────────────────────────────────────────────────┐
         ▼                                                      ▼
Phase 3: User Story 1 (P1 - Autenticación y Demo) 🎯 MVP   Phase 4: User Story 2 (P2 - Dashboard)
         │                                                      │
         ├───────────────────────┬──────────────────────────────┤
         ▼                       ▼                              ▼
Phase 5: US 3 (P3 - Drops)  Phase 6: US 4 (P4 - Piezas)    Phase 8: US 6 (P6 - Inventario)
         │                       │                              │
         │                       ▼                              │
         │                  Phase 7: US 5 (P5 - Publicación)    │
         │                                                      │
         ├──────────────────────────────────────────────────────┘
         ▼
Phase 9: US 7 (P7 - Interesados CSV)
         │
         ▼
Phase 10: US 8 (P8 - Auditoría)
         │
         ▼
Phase 11: Polish & Cross-Cutting Concerns (T042 - T047)
```

---

## Parallel Opportunities

1. **En Fase 1 (Setup)**: T003, T004 y T005 pueden ejecutarse en paralelo tras T001 y T002.
2. **En Fase 2 (Foundational)**:
   - T006 (tokens CSS), T007 (global CSS), T008 (tipos TS), T009 (csv.ts) y T010 (sku.ts) pueden ejecutarse en paralelo por tocar archivos completamente independientes.
   - T015 (componentes Astro reutilizables) puede implementarse en paralelo con T011, T012 y T013.
3. **Entre Historias de Usuario**:
   - Una vez concluida la Fase 2 (Foundational) y Fase 3 (US1), las historias US2 (Dashboard), US3 (Colecciones) y US6 (Inventario) pueden desarrollarse en paralelo al no depender de piezas específicas.
4. **Pruebas Unitarias**:
   - Todas las tareas de pruebas (`T017`, `T025`, `T030`, `T033`, `T036`, `T039`) pueden escribirse en paralelo con sus respectivas especificaciones.

---

## Implementation Strategy: MVP First

1. **Paso 1**: Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. **Paso 2**: Completar Fase 3 (User Story 1 - Autenticación y Modo Demostración).
3. **Paso 3 (Validación MVP)**: Ejecutar `npm run dev` y validar que el operador puede acceder en Modo Demostración y navegar por el layout base con sesión persistida en `sessionStorage`.
4. **Paso 4 (Entrega Incremental)**: Implementar secuencialmente Dashboard (US2) -> Colecciones (US3) -> Piezas con pestañas (US4) -> Publicación asistida con 422 (US5) -> Inventario con 409 (US6) -> Interesados CSV (US7) -> Auditoría (US8).
5. **Paso 5 (Cierre y Quality Gate)**: Ejecutar `astro check`, `vitest run`, `astro build` y redactar `README.md`.
