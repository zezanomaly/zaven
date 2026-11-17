# Feature Specification: Modular Frontend Scripts Refactoring

**Feature Branch**: `020-modular-scripts-refactor`

**Created**: 2026-10-31

**Status**: Draft

**Input**: User description: "es viable y de hecho recomendable centralizar la refactorización a nivel de carpeta, no solo por archivo. Los scripts comparten patrones repetidos que se prestan a extracción: Patrones duplicados detectados: escapeHtml definido en casi todos los archivos (audit, collections, colors, inventory, leads, products, product-detail, publish). Candidato a lib/html.ts. showToast con variantes (colores, productos, inventario, leads, publish, product-detail). Candidato a lib/toast.ts. Bloques init() casi idénticos: guard if (typeof document !== 'undefined'), DOMContentLoaded, wiring de TableController. Candidato a un helper de bootstrap o a módulos por página. Renderizado de filas HTML inline y manejo de estado DOM repetido; ya existe TableController en lib/, pero muchos módulos lo usan de forma ad-hoc. Estrategia sugerida (incremental, sin romper tests): Extraer utilidades puras compartidas: escapeHtml, formatVal, formatDate, formatReason-like helpers. Centralizar toast en un módulo único y reemplazar llamadas locales. Separar cada script en: *.render.ts (funciones puras de HTML), *.state.ts (estado del módulo), *.init.ts (wiring), manteniendo el entry point que re-exporta lo que los tests importan. Mantener exports públicos estables (p. ej. renderProductRow, validateProductCode) para no romper los .test.ts existentes. Riesgos: Los tests importan funciones específicas del módulo principal; al moverlas, hay que mantener re-exports o actualizar imports en tests. El estado global (let currentProduct, etc.) y el AbortController en product-detail requieren cuidado al desacoplar. Algunos módulos (product-detail, inventory) son grandes; mejor refactorizar por dominio interno antes que dividir en muchos archivos de golpe. Conclusión: viable y de alto valor, especialmente extraer escapeHtml y showToast primero (cambio de bajo riesgo), luego modularizar por dominio"

## Clarifications

### Session 2026-10-31

- Q: ¿Cómo deben estructurarse físicamente en el sistema de archivos los submódulos de cada script de dominio refactorizado? → A: Subcarpetas dedicadas por script (p. ej. `src/scripts/product-detail/` con `index.ts`, `render.ts`, `state.ts`, `init.ts`, y un shim raíz `src/scripts/product-detail.ts` para backward compatibility con Vitest).
- Q: ¿Cuál debe ser el orden de precedencia para migrar los 8 módulos de dominio en la Fase 3? → A: Complejidad incremental (Sencillos: `audit`, `colors`, `leads` → Intermedios: `collections`, `publish`, `products` → Complejos: `inventory`, `product-detail`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Centralización de Utilidades Puras y Notificaciones Toast (Priority: P1)

Como desarrollador y mantenedor del Backoffice de ZAVEN, quiero disponer de módulos unificados para sanitización HTML (`escapeHtml`), formateadores puros (`formatDate`, `formatCurrency`, `formatVal`) y un sistema centralizado de notificaciones emergentes (`showToast`), para eliminar código duplicado en las 8 vistas del panel administrativo garantizando consistencia visual, de accesibilidad, de rendimiento y de seguridad.

**Why this priority**: Es el paso fundamental de menor riesgo y mayor retorno inmediato. Sanitizar datos y notificar al usuario son tareas transversales presentes en todos los módulos (`audit`, `collections`, `colors`, `inventory`, `leads`, `products`, `product-detail`, `publish`). Al unificarlas, se evita divergencia en la protección XSS y en el comportamiento de notificaciones.

**Independent Test**: Se puede validar ejecutando la suite de pruebas unitarias sobre los nuevos módulos de utilidades y comprobando que las 8 vistas renderizan mensajes de notificación y caracteres sanitizados idénticamente sin alterar la experiencia de usuario ni degradar los tiempos de ejecución.

**Acceptance Scenarios**:

1. **Given** un valor de texto arbitrario con caracteres HTML especiales (`<script>`, `"`, `'`, `&`, `>`) o entradas atípicas (`null`, `undefined`, números, cadenas vacías o ya escapadas), **When** cualquier vista del backoffice formatea el contenido para inserción en el DOM, **Then** el contenido es sanitizado de manera segura utilizando `escapeHtml` sin fugas de inyección HTML, devolviendo string vacío ante `null`/`undefined` y procesando más de 500,000 operaciones/segundo en benchmarks de texto.
2. **Given** un evento que requiere feedback al operador (éxito al guardar color, error al actualizar inventario, alerta de validación), **When** se invoca `showToast` con el tipo (`success`, `error`, `warning`, `info`), mensaje y opciones opcionales (`durationMs`, `dismissible`), **Then** se renderiza la notificación en el contenedor unificado con las clases semánticas, tiempo de autocierre (por defecto 4000ms), descarte DOM en menos de 5ms y atributos de accesibilidad (`role="status"` / `aria-live="polite"`). Si el contenedor DOM no existe previamente en la página, se auto-crea dinámicamente o degrada a `console.warn` en entornos headless.
3. **Given** las llamadas preexistentes a `showToast`, `escapeHtml` y formateadores en los scripts de módulo, **When** se reemplazan por las importaciones centralizadas de `lib/html.ts`, `lib/format.ts` y `lib/toast.ts`, **Then** todas las aserciones de pruebas existentes (`audit.test.ts`, `colors.test.ts`, `products.test.ts`, etc.) continúan aprobándose al 100%.

---

### User Story 2 - Estandarización de Inicialización y Ciclo de Vida de Vistas (Priority: P2)

Como mantenedor del sistema, quiero unificar la lógica repetitiva de arranque de página (comprobación de entorno DOM/SSR, escuchadores de `DOMContentLoaded`, orquestación de `TableController`, debouncing de búsquedas y manejo de peticiones abortables), para evitar código boilerplate, prevenir reflujos innecesarios del DOM y asegurar arranques en menos de 15ms sin fallos silenciosos en entornos headless o de pruebas.

**Why this priority**: Los bloques `init()` en `audit.ts`, `collections.ts`, `colors.ts`, `inventory.ts`, `leads.ts`, `products.ts`, `product-detail.ts` y `publish.ts` repiten comprobaciones manuales de `typeof document !== 'undefined'` y montajes ad-hoc del controlador de tablas. Centralizar este ciclo de vida reduce la superficie de errores, optimiza el rendimiento del hilo principal y facilita pruebas automatizadas en Vitest/JSDOM.

**Independent Test**: Puede probarse de forma independiente arrancando una vista de tabla (`products` o `audit`) tanto en entorno de navegador como bajo Vitest, verificando que los eventos se enlazan y limpian correctamente sin dobles suscripciones ni excepciones en ausencia de elementos DOM, y que la búsqueda aplica debouncing de 250ms.

**Acceptance Scenarios**:

1. **Given** una página del backoffice que carga en un entorno sin DOM completo (como durante pruebas unitarias o renderizado en servidor), **When** se ejecuta el módulo de la página, **Then** el guardián de ciclo de vida previene errores de referencia (`document is not defined` o elementos nulos) de forma determinista y silenciosa.
2. **Given** una vista administrativa basada en listado tabular con filtros y paginación, **When** el documento finaliza su carga (`DOMContentLoaded`), **Then** la inicialización estándar orquesta `TableController` en menos de 15ms de hilo principal, vincula los listeners de eventos con reciclaje garantizado, aplica debouncing de 250ms en campos de búsqueda/filtro y dispara la carga inicial de datos por lotes sin provocar reflujos forzados del DOM (*layout thrashing*).
3. **Given** una vista compleja como `product-detail` que maneja solicitudes asíncronas concurrentes, **When** se dispara una nueva consulta o cambio de entidad antes de concluir la anterior, **Then** las señales de cancelación (`AbortController`) se orquestan centralizadamente cancelando la petición en vuelo sin dejar estados inconsistentes, sin fugas de listeners y sin emitir toasts erróneos de fallo de red.

---

### User Story 3 - Desacoplamiento Modular por Dominio (Render, State, Init) (Priority: P3)

Como equipo de desarrollo y arquitectura, quiero separar los scripts monolíticos extensos (especialmente `product-detail.ts` de >54KB y `inventory.ts` de >17KB) en sub-responsabilidades claras: renderizado puro (*.render.ts), estado encapsulado (*.state.ts) e inicialización (*.init.ts), manteniendo un punto de entrada principal que re-exporte las funciones públicas para preservar total compatibilidad con los 187 tests existentes y asegurando que ningún submódulo resultante exceda las 350 líneas de código.

**Why this priority**: Mejora drásticamente la mantenibilidad, legibilidad y pureza funcional del código sin alterar la interfaz externa de los módulos, garantizando que futuras expansiones no introduzcan regresiones en lógica de negocio, acoplamientos circulares o degradación en el bundle de Astro/Vite.

**Independent Test**: Se valida verificando que la totalidad de las 187 pruebas de frontend se ejecutan y aprueban sin modificar los archivos `.test.ts`, confirmando la preservación de los contratos de exportación, la pureza funcional del 100% de los renderizadores y la reducción de complejidad ciclomática por función a un umbral ≤ 10.

**Acceptance Scenarios**:

1. **Given** un módulo de script dividido en submódulos especializados (`.render`, `.state`, `.init`), **When** un archivo de prueba importa funciones de soporte según el inventario formal (p. ej. `renderProductRow`, `validateProductCode`, `calculateStockTotals`, `loadProductData`), **Then** las funciones son resueltas a través del script raíz con idéntica firma, comportamiento y tipo sin requerir cambios en las rutas de importación de los tests.
2. **Given** funciones de renderizado de elementos DOM en `*.render.ts`, **When** son invocadas con datos de entrada tipados, **Then** operan como funciones puras retornando strings HTML o `DocumentFragment` sin mutar variables globales del módulo, manejando datos nulos/vacíos con fallbacks seguros y ejecutando el renderizado de 100 filas en menos de 10ms.
3. **Given** el estado del módulo (filtros activos, elemento seleccionado, paginación, banderas de carga/error), **When** se producen transiciones de estado, **Then** las mutaciones ocurren exclusivamente a través del contenedor de estado del módulo mediante `setState()` con snapshots inmutables, con política de `resetState()` para ejecuciones limpias de tests y ocupando menos de 50KB en memoria.

---

### Edge Cases

- **Múltiples Notificaciones Rápidas**: Qué ocurre si un usuario o proceso desencadena 5 llamadas a `showToast` en menos de 500ms. El contenedor unificado debe apilar o gestionar la cola de alertas sin solapar visualmente elementos, sin bloquear el hilo principal y garantizando la recolección de temporizadores para evitar fugas de memoria (*memory leaks*).
- **Entorno de Pruebas Headless (Vitest)**: Qué ocurre cuando se ejecutan pruebas en Vitest donde `document.body` no tiene la plantilla HTML completa de Astro cargada. Las funciones de inicialización y utilidades deben verificar la existencia de los nodos objetivo antes de operar, evitando fallos tipo `TypeError: Cannot read properties of null`, y proveyendo degradación silenciosa o advertencia controlada.
- **Cancelación de Peticiones en Tránsito (`AbortError`)**: Cómo se gestionan los errores de cancelación provocados intencionalmente por un `AbortController` al cambiar de pestaña o búsqueda reactiva. El sistema debe capturar y filtrar específicamente el error de cancelación (`DOMException: AbortError`) para evitar mostrar falsos toasts de error de red y limpiar los controladores huérfanos.
- **Entradas Maliciosas o Atípicas en Formateadores**: Qué ocurre si una descripción o nombre de colección contiene entidades HTML incompletas, inyecciones maliciosas (`<img src=x onerror=alert(1)>`), o valores no textuales (`null`, `undefined`, números, booleanos o cadenas ya escapadas). La utilidad centralizada `escapeHtml` debe sanitizar de forma idempotente y segura, retornando cadena vacía para `null`/`undefined` y codificando deterministamente los caracteres sensibles.
- **Módulos Grandes y Dependencias Cíclicas**: Qué ocurre durante la partición de `product-detail.ts` si `.render.ts` y `.state.ts` requieren referencias mutuas. La arquitectura de submódulos debe asegurar un flujo unidireccional estricto (`state` -> `render` -> `init`) libre de ciclos de importación, verificable en tiempo de compilación por TypeScript y Vite.
- **Renderizado de Lotes Masivos (>500 registros)**: Qué ocurre cuando se cargan historiales extensos de auditoría o movimientos de inventario masivos. La capa de renderizado debe soportar inserción por fragmentos (`DocumentFragment`) y paginación acotada para prevenir bloqueos del renderizador superiores a 50ms.
- **Degradación ante Backend Lento**: Qué ocurre si los catálogos auxiliares (como el catálogo de colores en la ficha técnica) tardan más de 2000ms o fallan. El estado de la vista debe aislar el fallo, mantener interactivo el resto de la interfaz y no bloquear la presentación de los datos principales del producto.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer un módulo centralizado de sanitización HTML (`lib/html.ts`) que codifique de forma determinista los caracteres `&`, `<`, `>`, `"`, y `'` en sus entidades HTML equivalentes (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`). La función DEBE aceptar entradas de tipo `unknown`, convirtiendo valores primitivos a string, retornando string vacío para `null` y `undefined`, soportando benchmarks de rendimiento superiores a 500,000 ops/seg para cadenas de 1KB, y centralizando formateadores puros (`formatDate`, `formatCurrency`, `formatVal`) en `lib/format.ts`.
- **FR-002**: El sistema DEBE unificar la funcionalidad de notificaciones emergentes (`lib/toast.ts`), exponiendo una función estándar `showToast(message: string, type: ToastType, options?: ToastOptions)` con soporte para variantes semánticas (`success`, `error`, `warning`, `info`), duración configurable (por defecto 4000ms), auto-descarte con remoción del nodo DOM en menos de 5ms y liberación garantizada de temporizadores. Si el contenedor `#toast-container` no existe en el DOM, la función DEBE crearlo bajo demanda con atributos de accesibilidad (`role="status"`, `aria-live="polite"`) o degradar a `console.warn` en entornos headless.
- **FR-003**: El sistema DEBE reemplazar todas las definiciones locales redundantes de `escapeHtml` y `showToast` en los 8 scripts de backoffice (`audit.ts`, `collections.ts`, `colors.ts`, `inventory.ts`, `leads.ts`, `products.ts`, `product-detail.ts`, `publish.ts`) por las versiones centralizadas de `lib/html.ts` y `lib/toast.ts`.
- **FR-004**: El sistema DEBE proveer un ayudante estandarizado de inicialización y ciclo de vida de vistas (`lib/lifecycle.ts`) que unifique la verificación de presencia de DOM (`typeof document !== 'undefined'`), la vinculación de eventos en `DOMContentLoaded`, la integración desacoplada con `TableController` mediante inserciones por lote (`DocumentFragment`), debouncing de 250ms en campos de búsqueda, y registro de manejadores de limpieza (`teardown/cleanup`) para reciclaje de listeners.
- **FR-005**: El sistema DEBE aislar las funciones de renderizado de plantillas HTML en submódulos dedicados (`*.render.ts`) compuestos al 100% por funciones puras. Cada función DEBE recibir datos tipados como argumento exclusivo y retornar un string HTML o `DocumentFragment`, prohibiendo la lectura o mutación de variables externas y respetando el Principio III de la Constitución (pureza funcional). Las funciones de renderizado DEBEN procesar 100 filas en menos de 10ms y proveer estados vacíos (*empty states*) seguros sin fallos ante colecciones vacías o valores nulos.
- **FR-006**: El sistema DEBE encapsular el estado dinámico y reactivo de cada vista en contenedores de estado dedicados (`*.state.ts`) implementando la interfaz `IModuleStateStore<T>`. El contenedor DEBE exponer exclusivamente los métodos `getState(): Readonly<T>`, `setState(updater: Partial<T> | ((prev: T) => T)): void`, `subscribe(listener: (state: Readonly<T>) => void): () => void` y `resetState(): void`. Se prohíbe la declaración de variables mutables sueltas (`let`) a nivel de módulo para almacenar estado dinámico. El estado DEBE ocupar menos de 50KB en memoria y manejar transiciones de error sin corromper los datos previamente cargados.
- **FR-007**: El sistema DEBE preservar la totalidad de los contratos de exportación públicos en los scripts raíz (`audit.ts`, `colors.ts`, `products.ts`, `product-detail.ts`, `inventory.ts`, `leads.ts`, `collections.ts`, `publish.ts`) mediante shims de re-exportación transparente nombrada hacia subcarpetas dedicadas por script (`src/scripts/<modulo>/` conteniendo `index.ts`, `render.ts`, `state.ts`, `init.ts`), evitando `export *` para garantizar *tree-shaking* óptimo y asegurando que los 187 tests existentes en Vitest se ejecuten sin alteraciones de ruta ni regresiones. El inventario exhaustivo de símbolos se detalla en la Tabla de Contratos Públicos.
- **FR-008**: El sistema DEBE orquestar la cancelación de solicitudes HTTP asíncronas pendientes mediante `AbortController` encapsulados en el contenedor de estado, asegurando que un aborto voluntario por navegación o cambio de filtro capture el `AbortError`, cancele el controlador previo, limpie los listeners y no dispare notificaciones erróneas de fallo en la interfaz.
- **FR-009**: El sistema DEBE mantener intacta la compatibilidad con el sistema de temas semánticos (Dark/Light) y el atributo `data-theme` en todos los componentes visuales y toasts unificados, consumiendo exclusivamente tokens semánticos CSS (`tokens.css`, `_semantic-*.css`) sin estilos en línea ni colores hexadecimales hardcodeados.
- **FR-010**: El sistema DEBE imponer límites cuantitativos estrictos sobre la complejidad y tamaño de los artefactos resultantes: ningún submódulo derivado de la partición de `product-detail.ts` o `inventory.ts` podrá exceder las 350 líneas de código o los 15KB de tamaño; la complejidad ciclomática máxima por función DEBE ser ≤ 10; y la reducción total de complejidad del script original DEBE ser de al menos 40%.
- **FR-011**: El sistema DEBE garantizar el aislamiento de dependencias: los módulos utilitarios en `lib/` (`html.ts`, `format.ts`, `toast.ts`, `lifecycle.ts`) NO DEBEN importar tipos ni lógica de negocio de dominios específicos del backoffice (`scripts/`). Asimismo, la arquitectura debe apegarse estrictamente a KISS y YAGNI, sin incorporar frameworks reactivos externos (como Redux o MobX) y utilizando closures o almacenes funcionales nativos de TypeScript.

### Key Entities *(include if feature involves data)*

- **Toast Notification Model**: Representa una alerta temporal presentada al operador. Atributos: `id` (string único generado vía nanoid o timestamp), `message` (cadena de texto sanitizada), `type` (`'success' | 'error' | 'warning' | 'info'`), `durationMs` (tiempo de permanencia, default 4000ms), `dismissible` (booleano), `createdAt` (timestamp).
- **View Lifecycle Configuration**: Modelo de orquestación de carga de página. Atributos: `pageId` (string identificador único de la vista), `tableSelector` (selector DOM opcional del contenedor tabular), `searchInputSelector` (selector opcional para debouncing de 250ms), `onReady` (función de enlace de eventos), `cleanup` (manejador de desconexión y liberación de listeners).
- **Module State Store Interface (`IModuleStateStore<T>`)**: Contrato formal para el contenedor de estado encapsulado.
  - `getState()`: Retorna una vista inmutable `Readonly<T>` del estado actual.
  - `setState(updater)`: Actualiza atómicamente el estado derivando una nueva copia congelada.
  - `subscribe(listener)`: Registra un observador desacoplado para cambios de estado retornando la función de desuscripción.
  - `resetState()`: Restablece el estado a sus valores iniciales (utilizado en teardown y tests unitarios).
- **Public Module Contract Registry**: Inventario de exportaciones públicas obligatorias requeridas por la suite de pruebas:
  - `audit.ts`: `renderAuditRow(entry: AuditEntry): string`, `formatDate(date: string): string`, `initAudit(): void`.
  - `collections.ts`: `renderCollectionRow(item: CollectionItem): string`, `initCollections(): void`.
  - `colors.ts`: `renderColorRow(color: ColorItem): string`, `validateHexColor(hex: string): boolean`, `initColors(): void`.
  - `inventory.ts`: `renderInventoryRow(item: InventoryItem): string`, `calculateStockTotals(movements: Movement[]): StockTotals`, `initInventory(): void`.
  - `leads.ts`: `renderLeadRow(lead: LeadItem): string`, `initLeads(): void`.
  - `products.ts`: `renderProductRow(prod: ProductItem): string`, `validateProductCode(code: string): boolean`, `initProducts(): void`.
  - `product-detail.ts`: `loadProductData(code: string, signal?: AbortSignal): Promise<ProductDetail>`, `renderVariantRow(variant: VariantItem): string`, `validateVariant(data: unknown): boolean`, `initProductDetail(): void`, `cleanupProductDetail(): void`.
  - `publish.ts`: `renderPublishRow(item: PublishItem): string`, `initPublish(): void`.
- **Render Data Models**: Modelos tipados de datos de entrada consumidos por las plantillas puras (`AuditEntry`, `CollectionItem`, `ColorItem`, `InventoryItem`, `LeadItem`, `ProductItem`, `VariantItem`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las 187 pruebas automatizadas de frontend (`npm --prefix frontend test -- --run`) pasan satisfactoriamente tras cada fase de refactorización sin alterar sus aserciones ni rutas de importación, manteniendo el tiempo total de ejecución de la suite dentro de ≤ 11.0 segundos (máximo 10% de variación sobre la línea base de 9.5s).
- **SC-002**: Reducción del 100% en implementaciones duplicadas de `escapeHtml` y `showToast`, pasando de 8 definiciones independientes a exactamente 1 implementación centralizada compartida para cada utilidad en `lib/html.ts` y `lib/toast.ts`.
- **SC-003**: Cero regresiones funcionales en los flujos operativos del panel administrativo (búsqueda, paginación, filtros de tabla, apertura de modales, edición de prendas y publicación de colecciones), con el 100% de las funciones en `*.render.ts` operando como funciones puras sin referencias a variables globales.
- **SC-004**: Descomposición de scripts masivos logrando que ningún submódulo resultante de `product-detail.ts` o `inventory.ts` supere las 350 líneas de código o los 15KB, con una reducción verificable de complejidad ciclomática de al menos 40% y una complejidad ciclomática por función ≤ 10 según reglas estáticas de análisis.
- **SC-005**: Uniformidad visual y de accesibilidad garantizada en todas las notificaciones toast del sistema, cumpliendo WCAG 2.1 AA con roles de accesibilidad semánticos (`role="status"`, `aria-live="polite"`), latencia de descarte DOM ≤ 5ms y liberación total de timers.
- **SC-006**: El impacto en el tamaño total del bundle JS generado por `npm --prefix frontend build` (Astro/Vite) no supera un incremento del 2% en gzip, asegurando compatibilidad completa con *tree-shaking* mediante exportaciones nombradas estrictas.
- **SC-007**: Rendimiento en tiempo de ejecución optimizado: latencia de renderizado ≤ 10ms para lotes de 100 filas tabulares, tiempo de inicialización de vista ≤ 15ms de bloqueo de hilo principal, y consumo de memoria del contenedor de estado ≤ 50KB por vista.

## Assumptions

- La refactorización se limita exclusivamente a la capa cliente de administración en `frontend/src/scripts/` y utilidades compartidas en `frontend/src/lib/`, sin impacto en esquemas de base de datos ni contratos de API FastAPI.
- La ejecución del refactor se realizará de forma estrictamente incremental y por etapas: Fase 1 (utilidades puras compartidas `escapeHtml` y `showToast`), Fase 2 (estandarización de bootstrap/ciclo de vida y TableController), y Fase 3 (modularización por dominios específicos ordenada por complejidad incremental: 1. Sencillos [`audit`, `colors`, `leads`], 2. Intermedios [`collections`, `publish`, `products`], 3. Complejos [`inventory`, `product-detail`]).
- Los contratos y firmas de funciones exportadas que consumen los archivos de pruebas (`audit.test.ts`, `colors.test.ts`, `inventory.test.ts`, `leads.test.ts`, `product-detail.test.ts`, `products.test.ts`) se consideran inmutables desde la perspectiva de los consumidores externos y son satisfechos mediante re-exportaciones en los scripts raíz.
- Los estilos visuales de los toasts y tablas respetarán los tokens CSS de diseño existentes (`tokens.css`, `_primitives.css`, `_semantic-*.css`).
- Las métricas de empaquetado y bundle se auditan mediante la salida del compilador de Vite en `npm --prefix frontend build` y el tamaño de los módulos emitidos en `dist/`, asumiendo que la división en submódulos favorece el tree-shaking sin inflar el peso final de la aplicación.
- Las herramientas de medición para control de calidad incluyen Vitest para tiempos de ejecución, ESLint/complexity para análisis estático y benchmarks sintéticos en Node/Browser para velocidad de sanitización.
