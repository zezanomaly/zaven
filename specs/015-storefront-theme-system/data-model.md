# Data Model: Sistema de Temas Claro y Oscuro para el Storefront

**Feature**: `015-storefront-theme-system`  
**Date**: 2026-10-30  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Entidades del Dominio de Tematización

### 1.1 `ThemeMode` (Modo Cromático)

Representa el estado binario y tipado del tema activo en la interfaz de usuario.

```typescript
export type ThemeMode = 'dark' | 'light';
```

- **Valores posibles**:
  - `'dark'`: Tema oscuro institucional de ZAVEN (por defecto). Aplica lienzos Asfalto (`#111110`/`#171717`), textos Marfil (`#F3EEE5`), acentos Naranja Señal y el isologo negativo.
  - `'light'`: Tema claro refinado. Aplica lienzos Marfil cálido (`#F3EEE5`), superficies blancas, textos Asfalto profundo (`#111110`/`#171717`), acentos Naranja Señal y el isologo positivo.
- **Validación**:
  - Toda asignación en el DOM o almacenamiento debe coincidir exactamente con uno de los dos literales; cualquier otro valor es rechazado y redirigido al fallback `'dark'`.

---

### 1.2 `ThemePreference` (Preferencia de Tema Persistida)

Representa la elección explícita de apariencia del usuario guardada en el cliente.

```typescript
export interface ThemePreference {
  theme: ThemeMode;
  storageKey: 'zaven_theme';
  origin: 'user-toggle' | 'os-preference' | 'default-fallback';
}
```

- **Propiedades**:
  - `theme`: Valor activo `'dark' | 'light'`.
  - `storageKey`: Clave invariable `'zaven_theme'` en `localStorage`.
  - `origin`: Fuente de resolución de la preferencia.
- **Reglas de Persistencia**:
  - Si el usuario conmuta explícitamente el tema, se persiste en `localStorage.setItem('zaven_theme', theme)`.
  - Si el almacenamiento se encuentra bloqueado (`SecurityError` en modo incógnito estricto), la preferencia se conserva exclusivamente en memoria en el elemento raíz del DOM (`document.documentElement`).
  - Si no existe valor guardado, se evalúa `window.matchMedia('(prefers-color-scheme: light)').matches`.
  - Si el sistema operativo no declara preferencia o prefiere modo oscuro, se resuelve `'dark'`.

---

### 1.3 `SurfaceElevationHierarchy` (Jerarquía de Elevación de Superficies Semánticas)

Escala formal de 5 niveles que define la profundidad visual, orden de apilamiento y prevención de colisiones cromáticas:

| Nivel | Nombre Semántico | Variable CSS | Valor Dark Mode | Valor Light Mode | Uso en Storefront |
|---|---|---|---|---|---|
| **0** | **Lienzo Base** | `--color-canvas-base` | `#111110` | `#F3EEE5` | Fondo estructural principal de página (`PublicLayout`, `index`, `nosotros`). |
| **1** | **Lienzo Sutil** | `--color-canvas-subtle` | `#1A1A18` | `#E8E2D7` | Franjas alternadas, exhibición de galería (`DropGallery`). |
| **2** | **Superficie de Tarjeta** | `--color-surface-card` | `#171715` | `#FFFFFF` | Tarjetas de producto (`ProductCard`), pilares de anatomía, tarjetas de colecciones. |
| **3** | **Superficie Hundida** | `--color-surface-sunken` | `#0C0C0B` | `#EDE7DC` | Campos de entrada (`LeadCaptureForm`), áreas de filtros activos (`CatalogFilter`). |
| **4** | **Superficie de Superposición** | `--color-surface-overlay` | `#222220` | `#FFFFFF` | Modales flotantes (`SizeChartModal`, `ArtZoomModal`), menú móvil desplegable. |

- **Regla de Anidación Anti-Colisión**:
  - Todo contenedor hijo DEBE utilizar un nivel semántico diferente al de su contenedor padre (`parent.surface !== child.surface`).
  - Ejemplo: Un formulario dentro de un contenedor en nivel 2 (`--color-surface-card`) aloja sus campos de texto en nivel 3 (`--color-surface-sunken`), asegurando contraste inmediato sin bordes confusos.

---

### 1.4 `SemanticDisabledState` (Estado Deshabilitado Semántico)

Define el comportamiento e invariantes visuales de elementos interactivos que no admiten interacción momentánea:

```typescript
export interface SemanticDisabledState {
  isInteractive: false;
  pointerEvents: 'none';
  tabIndex: -1;
  ariaDisabled: 'true';
  tokenActionBg: '--color-action-disabled'; // #33312E en Dark / #D0C8BB en Light
  tokenText: '--color-text-muted';          // #8C867D en Dark / #6E6A64 en Light
  tokenBorder: '--color-border-subtle';     // #292926 en Dark / #DDD6CA en Light
}
```

- **Invariantes**:
  - No recibe eventos de ratón (`pointer-events: none` o `cursor: not-allowed`).
  - No admite foco por teclado (`tabindex="-1"` o atributo nativo `disabled`).
  - No reacciona a `:hover`, `:active` ni `:focus-visible`.
  - Mantiene legibilidad mínima identificable sin engañar al usuario sobre su interactividad.

---

### 1.5 `MultimodalFeedback` (Retroalimentación Multimodal)

Estructura de comunicación de estados que garantiza el cumplimiento de WCAG 2.2 AA (Criterio 1.4.1 Uso del Color):

```typescript
export interface MultimodalFeedback {
  status: 'error' | 'success' | 'warning' | 'info';
  colorToken: string;       // ej. --color-error (#E5483D en Dark / #C5281E en Light)
  colorBgToken: string;     // ej. --color-error-bg (rgba con opacidad según tema)
  iconRequired: true;       // SVG o glifo identificador independiente del color
  textRequired: true;       // Texto explícito descriptivo del estado
  structuralBorder: string; // Token de borde visible
}
```

- **Regla de Obligatoriedad**:
  - Ningún estado o alerta visual en el Storefront puede expresarse únicamente mediante el cambio de color de un borde o texto.
  - Toda notificación o validación en formularios debe integrar:
    1. Canal cromático (token semántico).
    2. Canal icónico (icono descriptivo como alerta, checkmark o cruz).
    3. Canal textual (mensaje descriptivo comprensible para lectores de pantalla y usuarios con daltonismo).

---

### 1.6 `ThemeChangeEventDetail` (Evento de Cambio de Tema en Cliente)

Estructura del detalle transmitido mediante el evento personalizado `zaven:theme-change`:

```typescript
export interface ThemeChangeEventDetail {
  theme: ThemeMode;
  previousTheme: ThemeMode;
  source: 'toggle' | 'storage-sync';
}
```

---

## 2. Máquina de Estados del Tema

```mermaid
stateDiagram-v2
    [*] --> ResolviendoPreferencia: Carga inicial temprana (<head>)
    
    ResolviendoPreferencia --> ModoOscuro: localStorage == 'dark'
    ResolviendoPreferencia --> ModoClaro: localStorage == 'light'
    ResolviendoPreferencia --> EvaluarSO: Sin clave en localStorage
    
    EvaluarSO --> ModoClaro: prefers-color-scheme == light
    EvaluarSO --> ModoOscuro: prefers-color-scheme == dark / indeterminado
    
    ModoOscuro --> ModoClaro: toggleTheme() / evento storage
    ModoClaro --> ModoOscuro: toggleTheme() / evento storage
    
    state ModoOscuro {
        [*] --> AplicarAtributosDark
        AplicarAtributosDark: data-theme="dark"
        AplicarAtributosDark: color-scheme: dark
        AplicarAtributosDark: aria-label="Cambiar a modo claro"
        AplicarAtributosDark: isologo-negativo.svg visible
    }
    
    state ModoClaro {
        [*] --> AplicarAtributosLight
        AplicarAtributosLight: data-theme="light"
        AplicarAtributosLight: color-scheme: light
        AplicarAtributosLight: aria-label="Cambiar a modo oscuro"
        AplicarAtributosLight: isologo-positivo.svg visible
    }
```
