# Data Model: Sistema de Temas Dark Mode y Light Mode

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**Branch**: `004-admin-theme-system`  
**Date**: 2026-10-28  
**Status**: Completed  

---

## 1. Entidades del Dominio Cliente

### 1.1 `ThemeMode` (Tipo Canónico de Tema)

Representa el valor discreto y unívoco del tema visual soportado por la plataforma ZAVEN.

```typescript
export type ThemeMode = 'dark' | 'light';
```

- **Valores válidos**:
  - `'dark'`: Tema institucional oscuro de ZAVEN (fondos Asfalto `#111110`/`#171717`, textos Marfil Cálido `#F3EEE5`).
  - `'light'`: Tema luminoso contemporáneo de ZAVEN (fondos Marfil Cálido `#F3EEE5`/Blanco `#FFFFFF`, textos Asfalto Carbón `#111110`).
- **Inmutabilidad y validación**: Cualquier valor que no coincida exactamente con `'dark'` o `'light'` es descartado inmediatamente y reemplazado por `'dark'`.

---

### 1.2 `ThemePreference` (Preferencia de Usuario en el Cliente)

Representa el estado actual de la elección del tema, su origen de resolución y los metadatos de persistencia del lado cliente.

```typescript
export interface ThemePreference {
  /** Identificador canónico del tema activo */
  mode: ThemeMode;
  /** Origen de la resolución del tema */
  source: 'stored' | 'system' | 'fallback';
  /** Clave de persistencia en localStorage */
  storageKey: 'zaven_theme';
  /** Valor correspondiente para la propiedad estándar CSS color-scheme */
  colorScheme: 'dark' | 'light';
  /** Metadatos de accesibilidad para tecnologías de asistencia */
  accessibility: {
    activeLabel: string;      // e.g. "Modo Oscuro activo"
    actionLabel: string;      // e.g. "Cambiar a modo claro"
    actionIcon: 'sun' | 'moon'; // Icono que representa la acción a ejecutar
  };
}
```

---

### 1.3 `ThemeTokenMap` (Esquema de Tokens Semánticos)

Estructura de roles cromáticos que define el contrato formal de variables CSS (`custom properties`) expuestas a la aplicación.

```typescript
export interface ThemeTokenMap {
  surfaces: {
    canvasBase: string;       // --color-canvas-base
    canvasSubtle: string;     // --color-canvas-subtle
    surfaceCard: string;      // --color-surface-card
    surfaceOverlay: string;   // --color-surface-overlay
    surfaceSunken: string;    // --color-surface-sunken
  };
  typography: {
    textPrimary: string;      // --color-text-primary
    textSecondary: string;    // --color-text-secondary
    textMuted: string;        // --color-text-muted
    textInverse: string;      // --color-text-inverse
    textOnAction: string;     // --color-on-action
  };
  borders: {
    borderSubtle: string;     // --color-border-subtle
    borderDivider: string;    // --color-border-divider
    borderField: string;      // --color-border-field
    borderFocus: string;      // --color-border-focus
  };
  actions: {
    actionPrimary: string;    // --color-action
    actionHover: string;      // --color-action-hover
    actionPressed: string;    // --color-action-pressed
    actionDisabled: string;   // --color-action-disabled
    actionSecondaryBg: string; // --color-action-secondary-bg
    actionSecondaryBorder: string; // --color-action-secondary-border
    actionSecondaryHover: string; // --color-action-secondary-hover
    focusRing: string;        // --color-focus
  };
  feedback: {
    error: string;            // --color-error
    errorBg: string;          // --color-error-bg
    success: string;          // --color-success
    successBg: string;        // --color-success-bg
    warning: string;          // --color-warning
    warningBg: string;        // --color-warning-bg
    info: string;             // --color-info
    infoBg: string;           // --color-info-bg
  };
}
```

---

## 2. Ciclo de Vida y Máquina de Estados de Tema

```mermaid
stateDiagram-v2
    [*] --> EvaluatingInitialState : Carga de Documento (<head>)

    state EvaluatingInitialState {
        [*] --> CheckLocalStorage : Leer 'zaven_theme'
        CheckLocalStorage --> StoredFound : Valor 'dark' o 'light' válido
        CheckLocalStorage --> CheckSystemPreference : Nulo o acceso bloqueado
        CheckSystemPreference --> SystemLight : prefers-color-scheme: light
        CheckSystemPreference --> SystemDarkFallback : prefers-color-scheme: dark / sin preferencia
        
        StoredFound --> ApplyInitialTheme
        SystemLight --> ApplyInitialTheme
        SystemDarkFallback --> ApplyInitialTheme
    }

    EvaluatingInitialState --> ActiveThemeRendered : data-theme fijado en <html> (0 FOUC)

    state ActiveThemeRendered {
        DarkActive : Dark Mode Activo (data-theme="dark")
        LightActive : Light Mode Activo (data-theme="light")

        DarkActive --> LightActive : Usuario activa Toggle (Click / Enter) / Evento storage ('light')
        LightActive --> DarkActive : Usuario activa Toggle (Click / Enter) / Evento storage ('dark')
    }

    ActiveThemeRendered --> PersistingSelection : Si la acción proviene de interacción de usuario
    PersistingSelection --> SaveLocalStorage : Guardar 'zaven_theme' = nuevo tema
    SaveLocalStorage --> ActiveThemeRendered : Notifica a otras pestañas automáticamente
```

---

## 3. Reglas de Validación e Integridad

1. **Prioridad Estricta de Resolución**:
   1. `localStorage.getItem('zaven_theme')`: Si contiene `'dark'` o `'light'`, prevalece de inmediato.
   2. `window.matchMedia('(prefers-color-scheme: light)').matches`: Si coincide, devuelve `'light'`.
   3. Fallback Canónico Institucional: Devuelve `'dark'`.
2. **Sanitización de Datos de Entrada**:
   - Si `localStorage` contiene valores extraños (e.g., `""`, `"blue"`, `"null"`, `"undefined"`), la función de lectura descarta el valor y continúa hacia la evaluación del sistema o fallback `'dark'`.
3. **Manejo Seguro de Excepciones (`SecurityError` / `QuotaExceededError`)**:
   - Todo acceso a `localStorage` (tanto `getItem` como `setItem` o `removeItem`) DEBE estar envuelto en bloques `try...catch`.
   - Si el almacenamiento está desactivado por políticas corporativas o modo incógnito restringido, la conmutación opera transparentemente en memoria durante la sesión sin generar excepciones no capturadas en consola (FR-015, Edge Cases).
4. **Idempotencia de Aplicación**:
   - Invocar `applyTheme(currentTheme)` de manera repetitiva no debe generar parpadeos, mutaciones redundantes ni eventos duplicados.
