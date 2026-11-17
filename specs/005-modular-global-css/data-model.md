# Structural Architecture & Data Model: Sistema Modular de Estilos CSS

**Feature**: `specs/005-modular-global-css/spec.md`  
**Date**: 2026-10-28  
**Topic**: Modelado de Capas CSS, Módulos por Responsabilidad y Orquestación

---

## 1. Diagrama de Arquitectura de Capas CSS

```mermaid
flowchart TD
    subgraph Orchestrator ["Orquestador: frontend/src/styles/global.css (< 80 líneas)"]
        direction TB
        LayersDef["@layer reset, base, tokens, typography, components, utilities, overrides;"]
        FontsImport["@import Google Fonts (Montserrat)"]
    end

    subgraph LayerReset ["@layer reset"]
        ResetCSS["base/reset.css<br>(*, *::before, *::after, html, body)"]
    end

    subgraph LayerBase ["@layer base"]
        FocusCSS["base/focus.css<br>(:focus-visible 2px)"]
        A11yCSS["base/a11y.css<br>(prefers-reduced-motion: reduce)"]
    end

    subgraph LayerTokens ["@layer tokens"]
        TokensCSS["tokens.css (INMUTABLE)<br>(:root, [data-theme='dark'], [data-theme='light'])"]
    end

    subgraph LayerTypography ["@layer typography"]
        TypoCSS["typography/typography.css<br>(h1-h6, p, a, a:hover)"]
    end

    subgraph LayerComponents ["@layer components"]
        BtnCSS["components/buttons.css (.btn, .btn-*)"]
        FormsCSS["components/forms.css (.form-*, .field-hint)"]
        CardsCSS["components/cards.css (.admin-card, .card-*)"]
        TablesCSS["components/tables.css (.table-responsive, .data-table)"]
        BadgesCSS["components/badges.css (.badge, .code-badge)"]
        AlertsCSS["components/alerts.css (.banner, .alert)"]
        DialogCSS["components/dialog.css (dialog, ::backdrop)"]
    end

    subgraph LayerUtilities ["@layer utilities"]
        LoadersCSS["utilities/loaders.css<br>(.skeleton, @keyframes skeletonPulse)"]
    end

    subgraph LayerOverrides ["@layer overrides / Unlayered"]
        ScopedStyles["<style scoped> en componentes .astro<br>(Mayor precedencia natural)"]
    end

    LayersDef --> LayerReset
    LayerReset --> LayerBase
    LayerBase --> LayerTokens
    LayerTokens --> LayerTypography
    LayerTypography --> LayerComponents
    LayerComponents --> LayerUtilities
    LayerUtilities --> LayerOverrides
```

---

## 2. Entidades Estructurales

### 2.1 Entidad: `CssLayer` (Capa de Cascada CSS)

Representa un nivel formal de precedencia dentro de la jerarquía `@layer`.

| Atributo | Tipo | Descripción |
|---|---|---|
| `name` | `string` | Nombre canónico de la capa (`reset`, `base`, `tokens`, `typography`, `components`, `utilities`, `overrides`). |
| `order` | `number` | Orden numérico estricto de precedencia en la cascada (1 = menor precedencia, 7 = mayor precedencia). |
| `purpose` | `string` | Responsabilidad arquitectónica del conjunto de reglas contenidas. |
| `specificityBehavior` | `string` | Las reglas en capas con mayor `order` sobrescriben a las capas anteriores independientemente de la especificidad del selector. |

#### Registro Canónico de Capas:
1. `reset`: Eliminación de márgenes, caja universal `border-box` e inicialización raíz.
2. `base`: Enfoque accesible universal (`:focus-visible`) y preferencias de accesibilidad (`a11y`).
3. `tokens`: Definición de variables CSS semánticas de diseño y tematización Light/Dark Mode.
4. `typography`: Encabezados semánticos (`h1`-`h6`), párrafos y estilos base de hipervínculos.
5. `components`: Bloques de interfaz gráfica reutilizables y clases de componentes BEM-like.
6. `utilities`: Clases de propósito único y soporte funcional desacoplado (animaciones, carga).
7. `overrides`: Capa reservada para excepciones locales o anulaciones deliberadas de alta precedencia.

---

### 2.2 Entidad: `CssModule` (Módulo de Estilos)

Representa cada archivo CSS físico desacoplado bajo `frontend/src/styles/`.

| Atributo | Tipo | Descripción |
|---|---|---|
| `filePath` | `string` | Ruta relativa dentro de `frontend/src/styles/`. |
| `layer` | `string` | Nombre de la `CssLayer` asignada en el `@import`. |
| `selectors` | `string[]` | Lista exhaustiva de selectores permitidos en el archivo. |
| `requiredTokens` | `string[]` | Variables CSS consumidas obligatoriamente mediante `var()`. |
| `forbiddenPatterns` | `string[]` | Patrones prohibidos (valores hexadecimales directos, `!important` injustificado). |

#### Catálogo Exhaustivo de Módulos:

| Módulo (`filePath`) | Capa Asignada | Selectores Contenidos | Tokens Críticos Requeridos |
|---|---|---|---|
| `base/reset.css` | `reset` | `*`, `*::before`, `*::after`, `html`, `body` | `--color-canvas-base`, `--color-text-primary`, `--font-family-body` |
| `base/focus.css` | `base` | `:focus-visible` | `--color-focus` (2px outline, 2px offset) |
| `base/a11y.css` | `base` | `@media (prefers-reduced-motion: reduce)` | Anulación temporal a `0.01ms` en animaciones/transiciones |
| `typography/typography.css` | `typography` | `h1`–`h6`, `p`, `a`, `a:hover` | `--font-family-headings`, `--color-text-primary`, `--color-focus`, `--color-action-hover` |
| `components/buttons.css` | `components` | `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn:disabled` | `--min-touch-target`, `--color-action`, `--color-on-action`, `--radius-sm` |
| `components/forms.css` | `components` | `.form-group`, `.form-label`, `.form-control`, `.form-input`, `.form-select`, `.form-textarea`, `.field-hint`, `.form-error-msg` | `--min-touch-target`, `--color-field-border`, `--color-field-border-focus`, `--color-surface-sunken` |
| `components/cards.css` | `components` | `.admin-card`, `.card-header`, `.card-title`, `.card-subtitle` | `--color-surface-card`, `--color-border-subtle`, `--color-border-divider` |
| `components/tables.css` | `components` | `.table-responsive`, `.data-table`, `th`, `td`, `tr:hover` | `--color-canvas-subtle`, `--color-border-divider`, `--color-action-secondary-hover` |
| `components/badges.css` | `components` | `.badge`, `.code-badge` | `--color-text-secondary`, `--color-border-subtle`, `--color-surface-sunken` |
| `components/alerts.css` | `components` | `.banner`, `.alert`, variantes `-error`, `-warning`, `-success` | `--color-error`, `--color-error-bg`, `--color-warning`, `--color-success` |
| `components/dialog.css` | `components` | `dialog`, `dialog::backdrop` | `--color-surface-overlay`, `--color-border-subtle`, `--radius-md` |
| `utilities/loaders.css` | `utilities` | `.skeleton`, `@keyframes skeletonPulse` | `--color-canvas-subtle`, `--color-border-subtle` |

---

### 2.3 Entidad: `StyleOrchestrator` (Orquestador `global.css`)

Punto de entrada único del sistema de estilos.

| Atributo | Valor Requerido | Validación |
|---|---|---|
| `filePath` | `frontend/src/styles/global.css` | Debe existir y mantenerse en dicha ruta para layouts y componentes Astro. |
| `maxLines` | 80 líneas | Validable mediante inspección estática (`Get-Content | Measure-Object`). |
| `directRulesAllowed` | `false` | Prohibido incluir selectores o reglas directas (`.clase { ... }` o `tag { ... }`). |
| `allowedStatements` | `@import`, `@layer`, comentarios | Únicamente declaración de `@layer`, fuentes web y `@import ... layer(...);`. |

---

## 3. Matriz de Estados Interactivos y Accesibilidad

| Elemento / Componente | Estados Requeridos | Comportamiento Cromático / Accesible |
|---|---|---|
| `.btn-primary` | default, hover, active, disabled | `background-color: var(--color-action)`, hover a `--color-action-hover`, disabled opacity 0.5. |
| `.btn-secondary` | default, hover, active, disabled | border `--color-border-subtle`, hover bg `--color-action-secondary-hover`. |
| `.btn-danger` | default, hover, active, disabled | bg `--color-error`, hover `#B52B23`, disabled opacity 0.5. |
| `.form-control` | default, focus, placeholder, disabled | border `--color-field-border`, focus a `--color-field-border-focus`, outline none. |
| `.data-table tr` | default, hover | hover bg `--color-action-secondary-hover`. |
| Todos los interactivos | `:focus-visible` | outline 2px solid `--color-focus`, offset 2px. |
| Todos los interactivos | touch target | `min-height: var(--min-touch-target)` (mínimo 44px). |
