# Contract: CSS Semantic Design Tokens

**Feature**: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador  
**File**: `frontend/src/styles/tokens.css`  
**Accessibility Target**: WCAG 2.1 AA (4.5:1 texto regular, 3:1 componentes interactivos)  

---

## 1. Esquema de Tokens Semánticos Dinámicos

Todos los componentes deben consumir tokens de esta especificación. Los selectores raíz deben estructurarse de la siguiente forma:

```css
/* Valores base / Tema Oscuro por defecto */
:root,
[data-theme="dark"] {
  color-scheme: dark;
  /* Variables de Dark Mode */
}

/* Sobrescritura para Tema Claro */
[data-theme="light"] {
  color-scheme: light;
  /* Variables de Light Mode */
}
```

---

## 2. Definición Detallada de Tokens y Valores

### 2.1 Superficies y Lienzos (*Surfaces*)

| Variable CSS | Rol Semántico | Dark Mode | Light Mode |
|---|---|---|---|
| `--color-canvas-base` | Fondo estructural principal de la aplicación (`body`, `main`) | `#111110` | `#F3EEE5` |
| `--color-canvas-subtle` | Fondo suave alternado (filas pares de tablas, fondos secundarios) | `#1A1A18` | `#E8E2D7` |
| `--color-surface-card` | Superficie de paneles, tarjetas métricas y contenedores | `#171715` | `#FFFFFF` |
| `--color-surface-overlay` | Superficie de modales, diálogos y notificaciones toast | `#222220` | `#FFFFFF` |
| `--color-surface-sunken` | Fondo de campos de entrada inactivos o bloques de código | `#0C0C0B` | `#EDE7DC` |

---

### 2.2 Textos y Tipografía (*Typography*)

| Variable CSS | Rol Semántico | Dark Mode | Light Mode | Contraste Mínimo |
|---|---|---|---|---|
| `--color-text-primary` | Títulos, encabezados y textos principales de alta legibilidad | `#F3EEE5` | `#111110` | **14.8:1** (AAA) |
| `--color-text-secondary` | Metadatos, etiquetas de campo y textos descriptivos | `#BEB8AE` | `#4A4742` | **> 7.0:1** (AAA) |
| `--color-text-muted` | Textos atenuados, ayudas y leyendas secundarias | `#8C867D` | `#6E6A64` | **> 4.5:1** (AA) |
| `--color-text-inverse` | Texto invertido que contrasta sobre el lienzo opuesto | `#111110` | `#F3EEE5` | **14.8:1** (AAA) |
| `--color-on-action` | Texto legible sobre botones de acción con acento Naranja Señal | `#111110` | `#FFFFFF` | **> 4.5:1** (AA) |

---

### 2.3 Bordes y Separadores (*Borders*)

| Variable CSS | Rol Semántico | Dark Mode | Light Mode |
|---|---|---|---|
| `--color-border-subtle` | Borde tenue de tarjetas, tarjetas métricas y cabeceras | `#292926` | `#DDD6CA` |
| `--color-border-divider` | Línea divisoria formal de secciones y separadores de tabla | `#3A3935` | `#C8C0B2` |
| `--color-field-border` | Borde perimetral en reposo para inputs, selects y textareas | `#5B5750` | `#968E80` |
| `--color-field-border-focus` | Borde resaltado para campos de formulario con foco | `#FF8A62` | `#D64016` |

---

### 2.4 Acciones e Interacción (*Actions*)

| Variable CSS | Rol Semántico | Dark Mode | Light Mode |
|---|---|---|---|
| `--color-action` | Color de acento institucional Naranja Señal para acciones primarias | `#F4511E` | `#D64016` |
| `--color-action-hover` | Estado hover de botones primarios | `#D64016` | `#B93312` |
| `--color-action-pressed` | Estado activo/presionado de botones primarios | `#B93312` | `#9B2B0F` |
| `--color-action-disabled` | Superficie de botón inactivo/deshabilitado | `#33312E` | `#D0C8BB` |
| `--color-action-secondary-bg` | Fondo para botones secundarios | `transparent` | `transparent` |
| `--color-action-secondary-border` | Borde para botones secundarios | `#5B5750` | `#8C8476` |
| `--color-action-secondary-hover` | Hover para botones secundarios | `rgba(243, 238, 229, 0.08)` | `rgba(17, 17, 16, 0.06)` |
| `--color-focus` | Anillo de enfoque de accesibilidad por teclado (`:focus-visible`) | `#FF8A62` | `#D64016` |

---

### 2.5 Semántica de Estados (*Feedback*)

| Variable CSS | Rol Semántico | Dark Mode | Light Mode |
|---|---|---|---|
| `--color-error` | Texto e iconos de error / peligro | `#E5483D` | `#C5281E` |
| `--color-error-bg` | Fondo atenuado de contenedor de alerta de error | `rgba(229, 72, 61, 0.15)` | `rgba(197, 40, 30, 0.10)` |
| `--color-success` | Texto e iconos de éxito / confirmación | `#46A758` | `#297A3E` |
| `--color-success-bg` | Fondo atenuado de alerta de éxito | `rgba(70, 167, 88, 0.15)` | `rgba(41, 122, 62, 0.10)` |
| `--color-warning` | Texto e iconos de advertencia / precaución | `#F1A10D` | `#A36200` |
| `--color-warning-bg` | Fondo atenuado de alerta de advertencia | `rgba(241, 161, 13, 0.15)` | `rgba(163, 98, 0, 0.10)` |
| `--color-info` | Texto e iconos de información técnica | `#5EB0EF` | `#1A6DA8` |
| `--color-info-bg` | Fondo atenuado de alerta informativa | `rgba(94, 176, 239, 0.15)` | `rgba(26, 109, 168, 0.10)` |

---

## 3. Aliases de Retrocompatibilidad Obligatorios

Para garantizar que componentes existentes continúen compilando y renderizando correctamente antes y durante la refactorización incremental, se mantienen los siguientes aliases:

```css
/* Aliases de compatibilidad */
--color-canvas-dark: var(--color-canvas-base);
--color-canvas-dark-soft: var(--color-surface-card);
--color-canvas-cream: var(--color-canvas-base);
--color-brand-ivory: var(--color-text-primary);
--color-border: var(--color-border-divider);
--color-text-dark: var(--color-text-inverse);
```
