# Component Contract: `public/ThemeToggle.astro`

**Feature**: `015-storefront-theme-system`  
**Component**: `frontend/src/components/public/ThemeToggle.astro`  
**Framework**: Astro 5.0 (Server-rendered + Client Hydration / Pure CSS Icons)  
**Date**: 2026-10-30  

---

## 1. Props del Componente

```typescript
export interface Props {
  /** Clases CSS adicionales para posicionamiento en header, footer o menú móvil */
  class?: string;
  /** Identificador DOM único (por defecto 'theme-toggle-public') */
  id?: string;
}
```

---

## 2. Estructura HTML Generada

```html
<button
  type="button"
  id="[id]"
  class="theme-toggle-btn [class]"
  aria-label="Cambiar a modo claro"
  title="Cambiar a modo claro"
>
  <!-- Icono de Sol: visible exclusivamente en Dark Mode -->
  <svg class="theme-icon icon-sun" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

  <!-- Icono de Luna: visible exclusivamente en Light Mode -->
  <svg class="theme-icon icon-moon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
  </svg>
</button>
```

---

## 3. Comportamiento y Estilos CSS Obligatorios

1. **Área Táctil Accesible**:
   - `min-width: var(--min-touch-target, 44px);`
   - `min-height: var(--min-touch-target, 44px);`
2. **Control de Visibilidad Pura CSS (0 ms de retardo)**:
   ```css
   :root .icon-sun,
   [data-theme="dark"] .icon-sun {
     display: block;
   }
   :root .icon-moon,
   [data-theme="dark"] .icon-moon {
     display: none;
   }
   [data-theme="light"] .icon-sun {
     display: none;
   }
   [data-theme="light"] .icon-moon {
     display: block;
   }
   ```
3. **Indicadores de Interacción y Foco**:
   - `border: 1px solid var(--color-border-subtle);`
   - `:hover { border-color: var(--color-field-border-focus); background-color: var(--color-action-secondary-hover); }`
   - `:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }`
