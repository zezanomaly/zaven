# Technical Research: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System

**Feature**: `HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System`  
**Date**: 2026-10-28  
**Status**: Completed  
**Author**: Antigravity Technical Architect  

---

## Executive Summary

La modularización de `frontend/src/styles/tokens.css` divide el archivo monolítico actual (237 líneas, 156 declaraciones de variables CSS) en cuatro submódulos desacoplados organizados por capa bajo el subdirectorio `frontend/src/styles/tokens/`, preservando `tokens.css` exclusivamente como orquestador liviano (< 25 líneas).

Esta investigación técnica valida:
1. La sintaxis de importación CSS nativa con `@layer` compatible con Vite 6 y Astro 5.
2. El orden estricto de resolución en cascada para `:root`, `[data-theme="dark"]`, `[data-theme="light"]` y aliases de retrocompatibilidad.
3. El inventario exacto y la paridad matemática de 156 variables CSS sin regresiones.
4. El desacoplamiento absoluto de la lógica de JavaScript (`theme-init.js`, `ThemeToggle.astro`).

---

## 1. Arquitectura de Orquestación y Sintaxis CSS `@layer`

### Decisión 1: Declaración de Capa e Importaciones en `tokens.css`

- **Decisión**: Utilizar la declaración canónica de capa `@layer tokens;` seguida de directivas `@import` explícitas con asignación de capa `layer(tokens)`:
  ```css
  /**
   * ZAVEN Design Language - Design Tokens Orchestrator
   * Capa nativa de tokens: @layer(tokens)
   */
  @layer tokens;

  @import './tokens/_primitives.css' layer(tokens);
  @import './tokens/_semantic-dark.css' layer(tokens);
  @import './tokens/_semantic-light.css' layer(tokens);
  @import './tokens/_aliases.css' layer(tokens);
  ```
- **Justificación**:
  - Cumple estrictamente con la especificación CSS Cascading and Inheritance Level 5.
  - La directiva `@import` exige colocarse al inicio de la hoja de estilo (precedida únicamente por comentarios o `@layer` de nombre de capa).
  - Al especificar `layer(tokens)` en cada importación, el archivo es resiliente tanto si es consumido a través de `global.css` (`@import './tokens.css' layer(tokens);`) como si es importado de forma aislada en componentes o pruebas.
- **Alternativas consideradas**:
  - *Bloque anidado `@layer tokens { @import ...; }`*: Inválido en CSS estándar; la especificación prohíbe directivas `@import` dentro de bloques de reglas condicionales o capas con llaves (`{}`).
  - *Importaciones planas sin `layer(tokens)`*: Válido solo si el padre lo envuelve en `layer(...)`, pero menos defensivo y desalineado con el Criterio de Aceptación AC4.

---

## 2. Orden de Resolución en Cascada y Selectores de Tema

### Decisión 2: Precedencia Secuencial de Submódulos

- **Decisión**: Estructurar la secuencia de importación en cuatro pasos estrictos:
  1. `_primitives.css` (`:root`): Valores invariables, identidades cromáticas, tipografía y escalas métricas.
  2. `_semantic-dark.css` (`:root, [data-theme="dark"]`): Esquema por defecto y oscuro (`color-scheme: dark;`).
  3. `_semantic-light.css` (`[data-theme="light"]`): Sobrescritura semántica para tema claro (`color-scheme: light;`).
  4. `_aliases.css` (`:root`): Aliases dinámicos que consumen variables semánticas mediante `var(...)`.
- **Justificación**:
  - Los tokens semánticos dependen conceptualmente de las primitivas.
  - El selector `[data-theme="light"]` tiene una especificidad `(0, 1, 0)` idéntica a `:root` `(0, 1, 0)`. Al importarse posteriormente en la cascada, las declaraciones de `_semantic-light.css` sobrescriben con precisión quirúrgica a las de `_semantic-dark.css` cuando el atributo `data-theme="light"` está presente en `<html>`.
  - Las variables de `_aliases.css` utilizan `var(--color-...)`. En CSS, las funciones `var()` se evalúan dinámicamente en tiempo de cómputo en el árbol del DOM, por lo que declarar los aliases en `:root` al final de la carga de tokens garantiza que siempre resuelvan al valor semántico computado para el tema activo.
- **Alternativas consideradas**:
  - *Colocar aliases dentro de cada archivo semántico*: Descartado porque violaría el agrupamiento por capas y duplicaría 16 declaraciones en dos archivos.

---

## 3. Inventario y Paridad Numérica de Custom Properties

### Decisión 3: Verificación Matemática 1:1 de 156 Variables

- **Decisión**: Auditar mediante script automatizado la correspondencia unívoca de las 156 declaraciones distribuidas de la siguiente forma:

| Módulo Destino | Selector Principal | Propósito Arquitectónico | Nº Declaraciones |
|---|---|---|:---:|
| `frontend/src/styles/tokens/_primitives.css` | `:root` | Capa 1: Paletas, tipografía, radios, espacios, sombras | **80** |
| `frontend/src/styles/tokens/_semantic-dark.css` | `:root, [data-theme="dark"]` | Capa 2: Superficies, textos, bordes, acciones (Dark) | **30** |
| `frontend/src/styles/tokens/_semantic-light.css` | `[data-theme="light"]` | Capa 2: Superficies, textos, bordes, acciones (Light) | **30** |
| `frontend/src/styles/tokens/_aliases.css` | `:root` | Capa 3: Retrocompatibilidad y aliases históricos | **16** |
| **Total Agregado** | — | **Paridad absoluta con tokens.css monolítico** | **156** |

- **Justificación**:
  - Garantiza que ninguna variable sea omitida, renombrada o alterada en su valor.
  - Cumple los criterios de aceptación AC2, AC3 y AC7.
- **Alternativas consideradas**:
  - *Revisión visual manual*: Insuficiente para certificar paridad a nivel de byte en 156 propiedades. Se complementa con verificación automatizada textual.

---

## 4. Desacoplamiento de Lógica de Cliente y Prevención de FOUC

### Decisión 4: Inmutabilidad de Scripts de Inicialización

- **Decisión**: No modificar bajo ninguna circunstancia `frontend/src/scripts/theme-init.js` ni `frontend/src/components/ThemeToggle.astro`.
- **Justificación**:
  - `theme-init.js` lee la preferencia de `localStorage` o `matchMedia` antes del primer renderizado y asigna `document.documentElement.setAttribute('data-theme', theme)`.
  - Dado que los selectores `:root, [data-theme="dark"]` y `[data-theme="light"]` se conservan intactos en `_semantic-dark.css` y `_semantic-light.css`, el motor de renderizado del navegador aplica el tema instantáneamente sin destellos (*FOUC*).
  - La modularización es 100% de nivel de estilos y transparente para la lógica de JavaScript.

---

## 5. Proceso de Compilación y Deduplicación en Vite / Astro

### Decisión 5: Empaquetado Estático con Vite

- **Decisión**: Aprovechar el compilador CSS de Vite embebido en Astro 5.
- **Justificación**:
  - Vite resuelve y concatena los `@import` locales en un único archivo CSS minificado para producción, eliminando cualquier petición de red adicional en tiempo de ejecución.
  - `astro check` y `npm run build` validan la sintaxis completa del árbol de importaciones sin emitir advertencias de módulos huérfanos.
