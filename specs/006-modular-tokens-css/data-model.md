# Structural Architecture & Data Model: Sistema Modular de Tokens de Diseño

**Feature**: `specs/006-modular-tokens-css/spec.md`  
**Date**: 2026-10-28  
**Topic**: Modelado de Capas de Tokens, Módulos Desacoplados y Orquestador CSS

---

## 1. Diagrama de Arquitectura de Capas de Tokens

```mermaid
flowchart TD
    subgraph GlobalContext ["Contexto Global de Cascada (frontend/src/styles/global.css)"]
        GlobalLayer["@layer reset, base, tokens, typography, components, utilities, overrides;"]
        GlobalImport["@import './tokens.css' layer(tokens);"]
    end

    subgraph TokenOrchestrator ["Orquestador: frontend/src/styles/tokens.css (< 25 líneas)"]
        LayerDeclaration["@layer tokens;"]
        ImportPrimitives["@import './tokens/_primitives.css' layer(tokens);"]
        ImportDark["@import './tokens/_semantic-dark.css' layer(tokens);"]
        ImportLight["@import './tokens/_semantic-light.css' layer(tokens);"]
        ImportAliases["@import './tokens/_aliases.css' layer(tokens);"]
    end

    subgraph Layer1 ["Capa 1: Primitivas Invariables (tokens/_primitives.css)"]
        PrimIdent["Identidad ZAVEN (Asfalto, Marfil, Naranja, Concreto)"]
        PrimTypo["Familias, Pesos y Escalas Tipográficas"]
        PrimSpatial["Espaciado Modular Base 4px y Radios de Borde"]
        PrimLayout["Dimensiones Táctiles (44px), Breakpoints, Z-Index y Sombras"]
    end

    subgraph Layer2 ["Capa 2: Tokens Semánticos Dinámicos (tokens/_semantic-*.css)"]
        DarkTheme["_semantic-dark.css<br>:root, [data-theme='dark']<br>color-scheme: dark (30 vars)"]
        LightTheme["_semantic-light.css<br>[data-theme='light']<br>color-scheme: light (30 vars)"]
    end

    subgraph Layer3 ["Capa 3: Aliases de Retrocompatibilidad (tokens/_aliases.css)"]
        Aliases["_aliases.css<br>:root<br>16 aliases de compatibilidad e históricos"]
    end

    GlobalImport --> LayerDeclaration
    LayerDeclaration --> ImportPrimitives
    ImportPrimitives --> ImportDark
    ImportDark --> ImportLight
    ImportLight --> ImportAliases

    ImportPrimitives -.-> Layer1
    ImportDark -.-> DarkTheme
    ImportLight -.-> LightTheme
    ImportAliases -.-> Aliases

    Layer1 -.->|Consumido por| DarkTheme
    Layer1 -.->|Consumido por| LightTheme
    DarkTheme -.->|Referenciado por var()| Aliases
    LightTheme -.->|Sobrescribe en DOM claro| Aliases
```

---

## 2. Entidades Estructurales del Sistema de Tokens

### 2.1 `TokenOrchestrator` (`frontend/src/styles/tokens.css`)
- **Propósito**: Actuar como punto de entrada único y orquestador liviano para las variables de diseño.
- **Responsabilidades**:
  - Declarar la capa CSS `@layer tokens;`.
  - Importar secuencialmente los 4 submódulos parciales asignándolos explícitamente a `layer(tokens)`.
  - Confinar su extensión a menos de 25 líneas, con 0 declaraciones directas de custom properties (`--*`).

### 2.2 `PrimitiveTokenModule` (`frontend/src/styles/tokens/_primitives.css`)
- **Propósito**: Definir los valores fijos, inmutables y universales de la identidad de marca ZAVEN.
- **Selector**: `:root`.
- **Cantidad de Propiedades**: **80 variables**.
- **Contenido**:
  - Paletas de Identidad (Asfalto 950-500, Marfil 100-600, Naranja Signal-Focus, Concreto 700-300).
  - Tipografía (`--font-family-*`, `--font-weight-*`).
  - Radios de borde (`--radius-*`).
  - Accesibilidad y Dimensiones (`--min-touch-target: 44px`, `--sidebar-width`, `--header-height`).
  - Espaciado modular (`--space-1` a `--space-12`).
  - Escala tipográfica (`--font-size-xs` a `--font-size-4xl`).
  - *Tracking* / Letter Spacing (`--letter-spacing-*`).
  - *Leading* / Line Heights (`--line-height-*`).
  - Sombras (`--shadow-none`, `--shadow-elevation`).
  - Capas y Z-Index (`--z-index-base` a `--z-index-toast`).
  - Transiciones operativas (`--transition-fast`, `--transition-normal`, `--transition-slow`).
  - Puntos de interrupción (*breakpoints*) (`--breakpoint-sm` a `--breakpoint-xl`).

### 2.3 `SemanticDarkTokenModule` (`frontend/src/styles/tokens/_semantic-dark.css`)
- **Propósito**: Mapear roles de uso contextual a las primitivas para el tema oscuro institucional por defecto.
- **Selectores**: `:root, [data-theme="dark"]`.
- **Directiva**: `color-scheme: dark;`.
- **Cantidad de Propiedades**: **30 variables**.
- **Contenido**:
  - Superficies: `--color-canvas-base`, `--color-canvas-subtle`, `--color-surface-card`, `--color-surface-overlay`, `--color-surface-sunken`.
  - Textos: `--color-text-primary`, `--color-text-secondary`, `--color-text-muted`, `--color-text-inverse`, `--color-on-action`.
  - Bordes: `--color-border-subtle`, `--color-border-divider`, `--color-field-border`, `--color-field-border-focus`.
  - Acciones: `--color-action`, `--color-action-hover`, `--color-action-pressed`, `--color-action-disabled`, `--color-action-secondary-bg`, `--color-action-secondary-border`, `--color-action-secondary-hover`, `--color-focus`.
  - Estados/Feedback: `--color-error`, `--color-error-bg`, `--color-success`, `--color-success-bg`, `--color-warning`, `--color-warning-bg`, `--color-info`, `--color-info-bg`.

### 2.4 `SemanticLightTokenModule` (`frontend/src/styles/tokens/_semantic-light.css`)
- **Propósito**: Redefinir los mismos 30 roles semánticos para el tema claro con contraste verificado WCAG 2.1 AA.
- **Selector**: `[data-theme="light"]`.
- **Directiva**: `color-scheme: light;`.
- **Cantidad de Propiedades**: **30 variables**.
- **Contenido**:
  - Mismo catálogo de 30 variables semánticas adaptadas a fondos claros (Canvas Base `#F3EEE5`, Text Primary `#111110`, Surface Card `#FFFFFF`, etc.).

### 2.5 `AliasesTokenModule` (`frontend/src/styles/tokens/_aliases.css`)
- **Propósito**: Proporcionar retrocompatibilidad con identificadores anteriores e históricos en español.
- **Selector**: `:root`.
- **Cantidad de Propiedades**: **16 variables**.
- **Contenido**:
  - Aliases estructurales (6): `--color-canvas-dark`, `--color-canvas-dark-soft`, `--color-canvas-cream`, `--color-brand-ivory`, `--color-border`, `--color-text-dark`.
  - Aliases históricos en español (10): `--color-marfil`, `--color-naranja`, `--color-asfalto`, `--color-gris-900`, `--color-gris-800`, `--color-gris-700`, `--color-gris-500`, `--color-gris-400`, `--color-gris-300`, `--color-exito`.

---

## 3. Matriz de Inventario y Paridad Matemática (156 Variables)

```text
========================================================================================
Módulo Destino             | Selector                        | Vars | Tipo
========================================================================================
_primitives.css            | :root                           | 80   | Primitivas invariables
_semantic-dark.css         | :root, [data-theme="dark"]      | 30   | Semánticos oscuros
_semantic-light.css        | [data-theme="light"]            | 30   | Semánticos claros
_aliases.css               | :root                           | 16   | Aliases de compatibilidad
----------------------------------------------------------------------------------------
TOTAL DECLARACIONES        |                                 | 156  | Paridad 1:1 con tokens.css
========================================================================================
```

---

## 4. Invariantes de Integridad del Modelo

1. **Invariante de Nomenclatura**: Ninguna propiedad CSS puede ser renombrada (ej. `--color-canvas-base` debe conservar exactamente su nombre).
2. **Invariante de Valores**: Ningún valor hexadecimal, numérico o de función `var(...)` puede ser alterado respecto a `tokens.css`.
3. **Invariante de Extensión**: `tokens.css` debe mantener una extensión menor a 25 líneas.
4. **Invariante de Selectores**: Los selectores `:root`, `[data-theme="dark"]` y `[data-theme="light"]` deben mantenerse idénticos para preservar la reactividad del DOM con los scripts de cliente.
5. **Invariante de Desacoplamiento**: `theme-init.js` y `ThemeToggle.astro` son entidades inmutables y ajenas a esta refactorización.
