# Contract: Client Theme API (`theme.ts`)

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**Module**: `frontend/src/lib/theme.ts`  
**Test Suite**: `frontend/tests/theme.test.ts`  

---

## 1. Tipos y Constantes Exportadas

```typescript
/** Modos válidos de tema visual */
export type ThemeMode = 'dark' | 'light';

/** Clave estandarizada de almacenamiento en localStorage */
export const THEME_STORAGE_KEY = 'zaven_theme';

/** Atributo HTML en document.documentElement */
export const THEME_ATTRIBUTE = 'data-theme';

/** Evento personalizado disparado al conmutar tema localmente */
export const THEME_CHANGE_EVENT = 'zaven:theme-change';

export interface ThemeChangeEventDetail {
  theme: ThemeMode;
  previousTheme: ThemeMode;
  source: 'toggle' | 'storage-sync';
}
```

---

## 2. Métodos de la Interfaz

### 2.1 `getStoredTheme(): ThemeMode | null`
- **Descripción**: Lee de forma segura la preferencia guardada en `localStorage`.
- **Entrada**: Ninguna.
- **Salida**: `'dark'`, `'light'`, o `null` si no existe o si el valor almacenado es inválido o si `localStorage` no está disponible.
- **Excepciones**: Cero. Captura `SecurityError` o cualquier excepción de almacenamiento y retorna `null`.

---

### 2.2 `getSystemTheme(): ThemeMode`
- **Descripción**: Consulta la preferencia de iluminación del sistema operativo mediante `matchMedia`.
- **Entrada**: Ninguna.
- **Salida**: `'light'` si `window.matchMedia('(prefers-color-scheme: light)').matches` es verdadero; de lo contrario, `'dark'`.
- **Resiliencia**: Si `window` o `matchMedia` no están definidos (e.g., SSR o entornos de prueba sin mock), retorna `'dark'`.

---

### 2.3 `resolveInitialTheme(): ThemeMode`
- **Descripción**: Orquesta la jerarquía de decisión para el tema inicial:
  1. `getStoredTheme()` si es no nulo.
  2. `getSystemTheme()` si no hay tema almacenado.
  3. `'dark'` como valor de respaldo final.
- **Salida**: `ThemeMode` resuelto.

---

### 2.4 `applyTheme(theme: ThemeMode, persist?: boolean): void`
- **Descripción**: Aplica el tema visual al documento actual de manera atómica e instantánea (0 ms).
- **Acciones**:
  1. Ejecuta `document.documentElement.setAttribute('data-theme', theme)`.
  2. Sincroniza `document.documentElement.style.colorScheme = theme`.
  3. Si `persist === true` (por defecto `true`), intenta guardar `localStorage.setItem('zaven_theme', theme)`.
  4. Actualiza los conmutadores de tema presentes en el DOM (`.theme-toggle-btn`):
     - Si `theme === 'dark'`, fija `aria-label="Cambiar a modo claro"` y `title="Cambiar a modo claro"`.
     - Si `theme === 'light'`, fija `aria-label="Cambiar a modo oscuro"` y `title="Cambiar a modo oscuro"`.
  5. Despacha el CustomEvent `zaven:theme-change` sobre `window`.
- **Excepciones**: Cero. Protegido ante fallos de persistencia.

---

### 2.5 `getCurrentTheme(): ThemeMode`
- **Descripción**: Obtiene el tema actualmente aplicado en el DOM inspeccionando `document.documentElement.getAttribute('data-theme')`.
- **Salida**: `'light'` si el atributo es `'light'`, de lo contrario `'dark'`.

---

### 2.6 `toggleTheme(): ThemeMode`
- **Descripción**: Alterna instantáneamente entre `'dark'` y `'light'`.
- **Lógica**: Si el tema actual es `'dark'`, invoca `applyTheme('light', true)`. Si es `'light'`, invoca `applyTheme('dark', true)`.
- **Salida**: El nuevo tema activado.

---

### 2.7 `initThemeSync(): () => void`
- **Descripción**: Registra el escuchador de eventos `storage` en `window` para sincronización multi-pestaña reactiva en tiempo real.
- **Comportamiento**:
  - Al recibir `event.key === 'zaven_theme'` con un `event.newValue` válido (`'dark'` o `'light'`), ejecuta `applyTheme(event.newValue, false)` (sin reescribir en `localStorage`).
- **Retorno**: Función de limpieza `cleanup()` que invoca `window.removeEventListener('storage', ...)`.
