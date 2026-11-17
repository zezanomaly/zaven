# API Contract: ZAVEN Theme Controller (`theme.ts`)

**Feature**: `015-storefront-theme-system`  
**Module**: `frontend/src/lib/theme.ts`  
**Type**: Client-side TypeScript Library  
**Date**: 2026-10-30  

---

## 1. Constantes y Tipos Exportados

```typescript
export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'zaven_theme';
export const THEME_ATTRIBUTE = 'data-theme';
export const THEME_CHANGE_EVENT = 'zaven:theme-change';

export interface ThemeChangeEventDetail {
  theme: ThemeMode;
  previousTheme: ThemeMode;
  source: 'toggle' | 'storage-sync';
}
```

---

## 2. Métodos Públicos

### `getStoredTheme(): ThemeMode | null`
- **Descripción**: Lee de forma segura la preferencia de tema desde `localStorage`.
- **Precondiciones**: Ninguna.
- **Postcondiciones**: Retorna `'dark'`, `'light'` o `null` si no existe o si ocurre `SecurityError`.
- **Excepciones**: Totalmente tolerante; captura cualquier error sin propagarlo.

### `getSystemTheme(): ThemeMode`
- **Descripción**: Consulta la preferencia del sistema operativo mediante `matchMedia('(prefers-color-scheme: light)')`.
- **Postcondiciones**: Retorna `'light'` si el sistema prefiere claro; de lo contrario `'dark'`.

### `resolveInitialTheme(): ThemeMode`
- **Descripción**: Resuelve la jerarquía tripartita de precedencia:
  1. `getStoredTheme()` si es no nulo.
  2. `getSystemTheme()`.
  3. Fallback institucional `'dark'`.
- **Postcondiciones**: Siempre retorna un `ThemeMode` válido (`'dark' | 'light'`).

### `getCurrentTheme(): ThemeMode`
- **Descripción**: Inspecciona el atributo `data-theme` en `document.documentElement`.
- **Postcondiciones**: Retorna `'light'` si `data-theme === 'light'`, de lo contrario `'dark'`.

### `applyTheme(theme: ThemeMode, persist?: boolean): void`
- **Parámetros**:
  - `theme`: Modo a aplicar (`'dark' | 'light'`).
  - `persist`: Opcional, por defecto `true`. Determina si guarda en `localStorage`.
- **Efectos Secundarios Atómicos (0 ms)**:
  1. Fija `document.documentElement.setAttribute('data-theme', theme)`.
  2. Fija `document.documentElement.style.colorScheme = theme`.
  3. Si `persist === true`, ejecuta `localStorage.setItem('zaven_theme', theme)`.
  4. Actualiza `aria-label` y `title` en todos los `.theme-toggle-btn` del documento:
     - `'dark'` → `"Cambiar a modo claro"`
     - `'light'` → `"Cambiar a modo oscuro"`
  5. Despacha el `CustomEvent('zaven:theme-change', { detail: { theme, previousTheme, source } })`.

### `toggleTheme(): ThemeMode`
- **Descripción**: Invierte el tema actual de forma instantánea y persistente.
- **Postcondiciones**: Retorna el nuevo tema activo tras aplicar `applyTheme()`.

### `initThemeSync(): () => void`
- **Descripción**: Registra el listener del evento `'storage'` en `window` para sincronización en tiempo real entre pestañas abiertas del navegador.
- **Postcondiciones**: Retorna una función de desuscripción para limpieza.
- **Comportamiento**: Cuando otra pestaña modifica la clave `'zaven_theme'`, invoca `applyTheme(newValue, false)` en la pestaña actual de forma inmediata.
