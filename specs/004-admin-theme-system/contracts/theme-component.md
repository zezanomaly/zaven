# Contract: Componente `ThemeToggle.astro`

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**Component**: `frontend/src/components/admin/ThemeToggle.astro`  
**Consumidores**: `frontend/src/layouts/AdminLayout.astro`, `frontend/src/pages/admin/login.astro`  

---

## 1. Propiedades del Componente (`Props`)

```typescript
export interface Props {
  /** Clases CSS adicionales para posicionamiento (e.g. 'login-theme-toggle') */
  class?: string;
  /** Identificador DOM único opcional */
  id?: string;
}
```

---

## 2. Estructura de Marcado DOM

```html
<button
  type="button"
  id={id || "theme-toggle-btn"}
  class={`theme-toggle-btn ${className}`}
  aria-label="Cambiar a modo claro"
  title="Cambiar a modo claro"
>
  <!-- Icono de Sol: visible en Dark Mode (indica acción de cambiar a Claro) -->
  <svg
    class="theme-icon icon-sun"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    width="20"
    height="20"
  >
    <circle cx="12" cy="12" r="5"></circle>
    <line x1="12" y1="1" x2="12" y2="3"></line>
    <line x1="12" y1="21" x2="12" y2="23"></line>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
    <line x1="1" y1="12" x2="3" y2="12"></line>
    <line x1="21" y1="12" x2="23" y2="12"></line>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
  </svg>

  <!-- Icono de Luna: visible en Light Mode (indica acción de cambiar a Oscuro) -->
  <svg
    class="theme-icon icon-moon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    width="20"
    height="20"
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
  </svg>
</button>
```

---

## 3. Comportamiento y Estilos CSS Integrados

- **Área táctil mínima**: `min-width: 44px; min-height: 44px;` (cumplimiento estricto WCAG AA).
- **Control de visibilidad de iconos puramente declarativo** (previene desajustes visuales):
  ```css
  /* En Dark Mode (o por defecto): Mostrar Sol, ocultar Luna */
  :root .icon-sun,
  [data-theme="dark"] .icon-sun {
    display: block;
  }
  :root .icon-moon,
  [data-theme="dark"] .icon-moon {
    display: none;
  }

  /* En Light Mode: Mostrar Luna, ocultar Sol */
  [data-theme="light"] .icon-sun {
    display: none;
  }
  [data-theme="light"] .icon-moon {
    display: block;
  }
  ```
- **Transición**: Conmutación instantánea (0 ms) en los iconos, respetando la decisión arquitectónica.
- **Enfoque accesible**: `:focus-visible` resalta con `outline: 2px solid var(--color-focus); outline-offset: 2px;`.

---

## 4. Integración del Script de Cliente

El componente o el layout padre asocia el controlador de eventos mediante el módulo `theme.ts`:
```typescript
import { toggleTheme } from '../../lib/theme';

document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
  toggleTheme();
});
```
