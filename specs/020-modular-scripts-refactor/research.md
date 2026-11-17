# Research: Modular Frontend Scripts Refactoring

**Feature**: `020-modular-scripts-refactor`  
**Date**: 2026-10-31  
**Status**: Completed

## 1. Contexto y Objetivos de la Investigación

La auditoría del código frontend en `frontend/src/scripts/` identificó patrones repetidos de utilidades, boilerplate de ciclo de vida y acoplamiento en 8 módulos administrativos (`audit.ts`, `collections.ts`, `colors.ts`, `inventory.ts`, `leads.ts`, `products.ts`, `product-detail.ts`, `publish.ts`). Esta investigación establece las decisiones técnicas óptimas para centralizar utilidades puras, estandarizar el ciclo de vida y estructurar los submódulos sin romper la suite de 187 pruebas automatizadas de Vitest ni degradar el empaquetado de Astro y Vite.

---

## 2. Decisiones de Diseño Técnico

### Decisión 1: Sanitización HTML Pura y Formateadores Compartidos (`lib/html.ts` y `lib/format.ts`)
- **Decisión**: Implementar una función nativa de reemplazo determinista basada en expresiones regulares y tabla de conversión para los 5 caracteres críticos (`&`, `<`, `>`, `"`, `'`), complementada con manejo seguro de tipos `unknown` (conversión de primitivos y retorno de cadena vacía para `null`/`undefined`). Separar los formateadores puros (`formatDate`, `formatCurrency`, `formatVal`) en `lib/format.ts`.
- **Razón**: 
  - Máxima velocidad de ejecución (>500,000 operaciones por segundo para cadenas de 1KB), sin overhead de parseo DOM.
  - Cero dependencias npm adicionales (KISS/YAGNI).
  - Ejecución determinista idéntica en navegador y en entornos headless (JSDOM/Vitest), evitando fallos por falta de APIs de ventana.
- **Alternativas descartadas**:
  - *DOMPurify*: Descartado por añadir ~20KB al bundle, requerir emulación compleja de DOM en Node/Vitest y ser excesivo para escape de texto plano en plantillas tabulares.
  - *div.textContent*: Descartado porque requiere manipulación directa del DOM (lento, ~10,000 ops/s) y falla si `document` no está inicializado.

### Decisión 2: Sistema Centralizado de Toasts con Auto-creación y Accesibilidad (`lib/toast.ts`)
- **Decisión**: Crear un servicio singleton ligero `showToast(message, type, options?)` que gestiona una cola visual dentro del contenedor `#toast-container`. Si el contenedor no existe en el DOM, se crea automáticamente con atributos de accesibilidad (`role="status"`, `aria-live="polite"`). En entornos headless o durante tests unitarios sin DOM completo, degrada graciosamente a advertencia en consola (`console.warn`) sin lanzar excepciones.
- **Razón**:
  - Unifica 8 implementaciones divergentes de feedback con estilos semánticos alineados al sistema de temas de ZAVEN (`tokens.css`, `_semantic-*.css`).
  - Previene fugas de memoria al limpiar explícitamente los temporizadores (`setTimeout`) y los nodos DOM descartados en <5ms.
  - Garantiza soporte para operadores asistidos por lectores de pantalla según WCAG 2.1 AA.
- **Alternativas descartadas**:
  - *Librería externa (Toastify / Sonner)*: Descartada para evitar añadir dependencias ajenas al stack y respetar la paleta semántica nativa del proyecto.
  - *Toasts acoplados por página*: Descartado por mantener la duplicación de CSS y lógica de colas.

### Decisión 3: Contenedor de Estado Encapsulado (`IModuleStateStore<T>`)
- **Decisión**: Implementar un patrón de almacén funcional nativo en TypeScript mediante closures que expone `getState()`, `setState()`, `subscribe()` y `resetState()`. El estado interno se congela (`Object.freeze`) o se clona superficialmente para evitar mutaciones *in-place*, satisfaciendo el Principio III de la Constitución.
- **Razón**:
  - Reemplaza de forma segura las variables globales mutables a nivel de módulo (`let currentProduct`, `let activeFilters`).
  - `resetState()` permite limpiar el estado entre pruebas unitarias en Vitest evitando contaminación cruzada entre tests.
  - `subscribe()` ofrece reactividad desacoplada unidireccional sin atar el estado a librerías de UI complejas.
  - Consumo de memoria ínfimo (<50KB por vista).
- **Alternativas descartadas**:
  - *Redux / Zustand / Nanostores*: Descartados por introducir capas de abstracción prematuras (violación de KISS/YAGNI en páginas MPA de Astro).
  - *Variables globales continuas*: Descartadas por riesgo de efectos secundarios y fragilidad en pruebas automatizadas concurrentes.

### Decisión 4: Orquestación de Ciclo de Vida y TableController (`lib/lifecycle.ts`)
- **Decisión**: Proveer `initViewLifecycle(config)` que centraliza el guardián de entorno `typeof document !== 'undefined'`, el evento `DOMContentLoaded`, la configuración de `TableController` con inserciones por lote (`DocumentFragment`), debouncing de 250ms en campos de búsqueda y el registro de un método `cleanup` para liberar listeners y cancelar peticiones asíncronas pendientes (`AbortController`).
- **Razón**:
  - Reduce a 5 líneas de código la inicialización repetitiva presente en 7 vistas tabulares.
  - Evita *layout thrashing* en tablas con más de 100 filas al usar inserciones por fragmento.
  - Garantiza un arranque no bloqueante del hilo principal en menos de 15ms.
- **Alternativas descartadas**:
  - *Herencia de clases base (BasePageController)*: Descartada en favor de composición funcional limpia, más fácil de probar y desacoplar.

### Decisión 5: Estructura de Carpetas Dedicadas y Shims de Retrocompatibilidad
- **Decisión**: Organizar cada módulo refactorizado en una subcarpeta dedicada `src/scripts/<modulo>/` con `index.ts`, `render.ts`, `state.ts`, `init.ts`, preservando el archivo original `src/scripts/<modulo>.ts` como un shim que re-exporta de forma nombrada todo lo expuesto por `<modulo>/index.ts`.
- **Razón**:
  - Garantiza compatibilidad retroactiva estricta al 100% con los 187 tests existentes de Vitest sin alterar rutas de importación.
  - Permite a Vite y Astro realizar *tree-shaking* óptimo al evitar exportaciones comodín `export *`.
  - Mantiene un límite estricto de tamaño: ningún submódulo resultante superará las 350 líneas de código o los 15KB.
- **Alternativas descartadas**:
  - *Archivos planos en la raíz*: Descartados por sobrecargar `src/scripts/` con más de 30 archivos dispersos.
  - *Migración masiva de rutas en tests*: Descartada por violar la regla de cambio incremental sin rotura de pruebas.

---

## 3. Matriz de Complejidad y Riesgos

| Riesgo Técnico | Impacto | Mitigación Implementada |
| :--- | :--- | :--- |
| **Rotura de imports en tests** | Crítico | Shims raíz obligatorios con exportaciones nombradas idénticas. |
| **Dependencias circulares** | Alto | Flujo unidireccional forzado: `state` → `render` → `init` → `index`. |
| **Excepciones en JSDOM/Vitest** | Alto | Verificación de existencia de nodos DOM y degradación silenciosa en inicializadores. |
| **Memory leaks por temporizadores** | Medio | Cancelación explícita de `setTimeout` en toasts y `abort()` en peticiones pendientes. |
| **Falsos toasts por AbortError** | Medio | Captura y descarte específico de `DOMException: AbortError` al navegar o filtrar. |
