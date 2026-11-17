# Contract: Especificación de Módulos de Estilos CSS

**Contract ID**: `CTR-CSS-002`  
**Feature**: `specs/005-modular-global-css/spec.md`  
**Status**: Stable  

---

## 1. Módulos de Capa Base (`base/`)

### 1.1 `base/reset.css`
- **Capa**: `reset`
- **Selectores**: `*, *::before, *::after`, `html`, `body`.
- **Contenido Requerido**: `box-sizing: border-box`, `margin: 0`, `padding: 0`, `font-size: 16px`, consumo de `--color-canvas-base`, `--color-text-primary`, `--font-family-body`, `min-height: 100vh`.

### 1.2 `base/focus.css`
- **Capa**: `base`
- **Selectores**: `:focus-visible`.
- **Contenido Requerido**:
  ```css
  :focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
  ```

### 1.3 `base/a11y.css`
- **Capa**: `base`
- **Selectores**: `@media (prefers-reduced-motion: reduce)`.
- **Contenido Requerido**: Duración de animación y transición fijada en `0.01ms !important`, `scroll-behavior: auto !important`.

---

## 2. Módulo de Tipografía (`typography/`)

### 2.1 `typography/typography.css`
- **Capa**: `typography`
- **Selectores**: `h1, h2, h3, h4, h5, h6`, `h1`, `h2`, `h3`, `p`, `a`, `a:hover`.
- **Contenido Requerido**: Consumo de `--font-family-headings`, `--color-text-primary`, `--color-focus`, `--color-action-hover`.

---

## 3. Módulos de Componentes (`components/`)

### 3.1 `components/buttons.css`
- **Capa**: `components`
- **Selectores**: `.btn`, `.btn-primary`, `.btn-primary:hover`, `.btn-secondary`, `.btn-secondary:hover`, `.btn-danger`, `.btn-danger:hover`, `.btn:disabled`.
- **Restricción de Accesibilidad**:
  ```css
  min-height: var(--min-touch-target);
  min-width: var(--min-touch-target);
  ```

### 3.2 `components/forms.css`
- **Capa**: `components`
- **Selectores**: `.form-group`, `.form-label`, `.form-control`, `.form-input`, `.form-select`, `.form-textarea`, `.form-control:focus`, `.form-input:focus`, `.form-select:focus`, `.form-textarea:focus`, `.form-control::placeholder`, `.form-input::placeholder`, `.form-textarea::placeholder`, `.field-hint`, `.form-error-msg`, `.form-error-msg.hidden`.
- **Restricción de Accesibilidad**: `min-height: var(--min-touch-target)` en controles.

### 3.3 `components/cards.css`
- **Capa**: `components`
- **Selectores**: `.admin-card`, `.card-header`, `.card-title`, `.card-subtitle`.
- **Contenido Requerido**: Consumo de `--color-surface-card`, `--color-border-subtle`, `--color-border-divider`.

### 3.4 `components/tables.css`
- **Capa**: `components`
- **Selectores**: `.table-responsive`, `.data-table`, `.data-table th`, `.data-table td`, `.data-table tr:hover td`.
- **Contenido Requerido**: Consumo de `--color-canvas-subtle`, `--color-border-divider`, `--color-action-secondary-hover`.

### 3.5 `components/badges.css`
- **Capa**: `components`
- **Selectores**: `.badge`, `.code-badge`.
- **Contenido Requerido**: Consumo de `--color-text-secondary`, `--color-border-subtle`, `--color-surface-sunken`.

### 3.6 `components/alerts.css`
- **Capa**: `components`
- **Selectores**: `.banner`, `.banner.hidden`, `.banner-error`, `.banner-warning`, `.banner-success`, `.alert`, `.alert-error`, `.alert-warning`, `.alert-success`.
- **Contenido Requerido**: Consumo de `--color-error`, `--color-warning`, `--color-success`, `--color-text-primary`.

### 3.7 `components/dialog.css`
- **Capa**: `components`
- **Selectores**: `dialog`, `dialog::backdrop`.
- **Contenido Requerido**: Consumo de `--color-surface-overlay`, `--color-border-subtle`, `--radius-md`, fondo translúcido con desenfoque de telón de fondo.

---

## 4. Módulo de Utilidades (`utilities/`)

### 4.1 `utilities/loaders.css`
- **Capa**: `utilities`
- **Selectores**: `.skeleton`, `@keyframes skeletonPulse`.
- **Contenido Requerido**: Degradado lineal con `--color-canvas-subtle` y `--color-border-subtle`, animación cíclica de 1.6s.
