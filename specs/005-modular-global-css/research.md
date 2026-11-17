# Research & Architecture Decisions: Modularización de global.css hacia Arquitectura CSS por Capas

**Feature**: `specs/005-modular-global-css/spec.md`  
**Date**: 2026-10-28  
**Topic**: Arquitectura ITCSS-lite, directivas nativas `@layer`, orden de cascada en Astro/Vite y mitigación de regresiones

---

## 1. Declaración y Asignación de Capas Nativas `@layer`

### Contexto
El objetivo principal es eliminar la especificidad descontrolada y controlar de manera determinista el orden de la cascada CSS sin recurrir a hacks como `!important` o selectores anidados artificiales. CSS `@layer` es un estándar de nivel 4 soportado universalmente por todos los motores modernos de navegación (Chrome 99+, Firefox 97+, Safari 15.4+ desde marzo de 2022).

### Decision
- **Declaración centralizada en `global.css`**: Se define la prelación de capas en la primera línea ejecutable mediante:
  ```css
  @layer reset, base, tokens, typography, components, utilities, overrides;
  ```
- **Asignación de capas mediante `@import ... layer(nombreCapa);`**: Cada módulo individual se importa asignándolo a su capa correspondiente:
  ```css
  @import './base/reset.css' layer(reset);
  @import './base/focus.css' layer(base);
  @import './base/a11y.css' layer(base);
  @import './tokens.css' layer(tokens);
  @import './typography/typography.css' layer(typography);
  @import './components/buttons.css' layer(components);
  /* ... */
  @import './utilities/loaders.css' layer(utilities);
  ```

### Rationale
- La sintaxis `@import 'archivo.css' layer(nombreCapa);` evita envolver manualmente el código interno de cada archivo en bloques `@layer nombreCapa { ... }`.
- Esto mantiene los archivos modulares (`reset.css`, `buttons.css`, etc.) limpios, estándar y altamente portables o reutilizables.
- Declarar el orden de capas por adelantado en `global.css` fija la prioridad global de manera inequívoca: el orden de prelación en CSS `@layer` se establece exclusivamente por el primer enunciado `@layer nombre1, nombre2, ...;`, con independencia del orden físico en que se descarguen o importen los archivos subsecuentes.

### Alternatives Considered
- **Envolver cada archivo en `@layer nombre { ... }`**: Funciona igual a nivel de cascada, pero añade una sangría obligatoria de 2 espacios a todo el código de cada archivo y acopla el archivo modular con el nombre de capa específico.
- **Preprocesadores CSS (Sass / Less)**: Violación directa del principio KISS y de la Constitución ZAVEN (añadir dependencias innecesarias). CSS nativo ya cuenta con `@layer`, variables y anidación nativa.

---

## 2. Integración de `tokens.css` y Conmutación de Temas

### Contexto
`frontend/src/styles/tokens.css` define las variables personalizadas de CSS (`--color-*`, `--space-*`, etc.) bajo `:root`, `[data-theme="dark"]` y `[data-theme="light"]`. Debe garantizarse que la conmutación de temas en tiempo de ejecución no se vea afectada.

### Decision
- Asignar `tokens.css` a la capa explícita `tokens`:
  ```css
  @import './tokens.css' layer(tokens);
  ```
- Mantener `tokens.css` 100% inalterado en su contenido y lógica de selectores (`:root`, `[data-theme="dark"]`, `[data-theme="light"]`).

### Rationale
- En la especificación CSS de W3C, las variables personalizadas (CSS Custom Properties) participan en el orden de cascada normal de capas para la resolución de su valor asignado; sin embargo, al declararse la capa `tokens` antes de `typography`, `components` y `utilities`, todos los valores de variables están disponibles para las capas posteriores.
- Dado que `tokens.css` solo declara variables y no selectores con propiedades de presentación directa (como `background` o `color` sobre etiquetas o clases), no existe riesgo de colisión con clases de componentes.
- No se rompe la inmutabilidad exigida por FR-009 y el checklist de auditoría.

### Alternatives Considered
- **Dejar `tokens.css` fuera de capas (unlayered)**: En CSS `@layer`, los estilos no declarados en capas (*unlayered styles*) ganan automáticamente sobre cualquier estilo dentro de una capa. Si bien para variables puras esto funciona, rompería la consistencia arquitectónica del orquestador. Mantenerlo en la capa `tokens` proporciona una semántica clara.

---

## 3. Comportamiento de Empaquetado y Deduplicación en Vite / Astro

### Contexto
Astro 5 utiliza internamente Vite 6 como empaquetador y procesador de recursos estáticos. Es crítico verificar si la presencia de múltiples `@import` dentro de una hoja de estilos puede provocar duplicaciones en el bundle de producción `dist/`.

### Decision
- Confiar en el algoritmo nativo de resolución de CSS de Vite/Astro, el cual resuelve y aplana los grafos de `@import` en un solo archivo optimizado y minificado durante `npm run build`.
- Realizar pruebas empíricas mediante `npm run build` y revisar el directorio `dist/_astro/` resultante para verificar la deduplicación y el tamaño final del asset.

### Rationale
- Vite procesa CSS de manera determinista: detecta rutas idénticas de `@import` y las unifica sin repetir reglas en el bundle final.
- El estándar CSS `@layer` se preserva intacto en la salida compilada para que el navegador ejecute la cascada con soporte de hardware/motor nativo.

### Alternatives Considered
- **Herramientas externas de PostCSS**: No son necesarias; la canalización nativa de Astro/Vite maneja `@layer` y `@import` según los estándares modernos sin plugins de transpilación.

---

## 4. Preservación Estricta de Accesibilidad y Área Táctil

### Contexto
La Constitución ZAVEN y los criterios de aceptación WCAG 2.1 AA exigen que:
1. El foco visible mantenga un contorno de 2px con desfase de 2px y color `--color-focus`.
2. Las animaciones se reduzcan a 0.01ms ante `prefers-reduced-motion: reduce`.
3. Todos los elementos interactivos (.btn, campos de formulario) conserven una superficie mínima táctil de 44px mediante `--min-touch-target`.

### Decision
- **`base/focus.css`**: Contendrá exclusivamente la regla universal `:focus-visible`:
  ```css
  :focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  ```
- **`base/a11y.css`**: Contendrá exclusivamente la consulta de medios de reducción de movimiento:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```
- **`components/buttons.css`** y **`components/forms.css`**: Retendrán obligatoriamente:
  ```css
  min-height: var(--min-touch-target);
  min-width: var(--min-touch-target);
  ```

### Rationale
- Desacoplar accesibilidad en `focus.css` y `a11y.css` garantiza que estas reglas sean auditables de forma independiente.
- Mantener `var(--min-touch-target)` en los componentes garantiza el cumplimiento formal de WCAG 2.1 AA (criterio 2.5.5 / 2.5.8 Target Size).

---

## 5. Estrategia de Migración Incremental y Mitigación de Riesgos

### Contexto
Un cambio monolítico directo en `global.css` podría generar fallos en cadena difíciles de diagnosticar. Se adopta una estrategia incremental por lotes de bajo riesgo (AS-005).

### Decision
El refactor se ejecutará en 4 fases secuenciales:
1. **Lote 0 - Estructura de carpetas y base universal**:
   - Crear carpetas `base/`, `typography/`, `components/`, `utilities/`.
   - Extraer `reset.css`, `focus.css`, `a11y.css` y `typography.css`.
2. **Lote 1 - Componentes prioritarios de alto impacto**:
   - Extraer `buttons.css`, `forms.css` y `tables.css`.
   - Ejecutar `npm run check` y `npm run build` para validar empaquetado inicial.
3. **Lote 2 - Componentes restantes y utilidades**:
   - Extraer `cards.css`, `badges.css`, `alerts.css`, `dialog.css` y `utilities/loaders.css`.
4. **Lote 3 - Reescritura del orquestador `global.css`**:
   - Declarar `@layer` y todos los `@import layer(...)`.
   - Verificar reducción de líneas (< 80 líneas).
   - Ejecutar compuertas de compilación (`astro check`, `npm run build`).
   - Validación visual en navegador en Dark y Light Mode.

---

## 6. Delimitación Arquitectónica: Estilos Globales vs. `<style scoped>`

### Contexto
Evitar la proliferación de reglas ad-hoc en los módulos globales cuando un componente requiere ajustes exclusivos.

### Decision
- **Regla Global (en `components/*.css`)**: Aplica a clases reutilizables presentes en múltiples vistas (`.btn`, `.form-control`, `.data-table`, `.admin-card`, `.badge`, `.alert`, `dialog`).
- **Regla Scoped (en `<style>` de `.astro`)**: Aplica a maquetación específica de una única página, alineaciones únicas de una vista (`admin-header`, `login-container`, etc.).
- Gracias al orden de capas, los estilos scoped de componentes Astro compilan fuera de la capa `components` o dentro de la cascada con mayor precedencia natural, permitiendo anular reglas globales sin `!important`.
