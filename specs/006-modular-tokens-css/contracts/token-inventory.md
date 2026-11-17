# Contract: CTR-TOK-002 - Token Inventory & Value Mapping (156 Properties)

**Specification**: `specs/006-modular-tokens-css/spec.md`  
**Target Directory**: `frontend/src/styles/tokens/`  
**Classification**: Data Contract / Variable Inventory  

---

## 1. Módulo: `_primitives.css` (80 Declaraciones)

- **Selector**: `:root`
- **Ubicación**: `frontend/src/styles/tokens/_primitives.css`
- **Reglas**: Valores fijos invariables de identidad, métricas y escalas.

### 1.1 Paletas de Identidad ZAVEN (23)
- Asfalto (7): `--primitive-asfalto-950: #0C0C0B;`, `--primitive-asfalto-900: #111110;`, `--primitive-asfalto-850: #171715;`, `--primitive-asfalto-800: #1A1A18;`, `--primitive-asfalto-700: #222220;`, `--primitive-asfalto-600: #292926;`, `--primitive-asfalto-500: #3A3935;`
- Marfil (6): `--primitive-marfil-100: #FFFFFF;`, `--primitive-marfil-200: #FAF7F2;`, `--primitive-marfil-300: #F3EEE5;`, `--primitive-marfil-400: #E8E2D7;`, `--primitive-marfil-500: #DDD6CA;`, `--primitive-marfil-600: #C8C0B2;`
- Naranja Señal (5): `--primitive-naranja-signal: #F4511E;`, `--primitive-naranja-hover: #D64016;`, `--primitive-naranja-pressed: #B93312;`, `--primitive-naranja-deep: #9B2B0F;`, `--primitive-naranja-focus: #FF8A62;`
- Concreto (5): `--primitive-concreto-700: #524F4A;`, `--primitive-concreto-600: #5B5750;`, `--primitive-concreto-500: #777770;`, `--primitive-concreto-400: #8C867D;`, `--primitive-concreto-300: #BEB8AE;`

### 1.2 Tipografía y Radios (12)
- Familias (3): `--font-family-headings`, `--font-family-body`, `--font-family-mono`
- Pesos (5): `--font-weight-light: 300;`, `--font-weight-regular: 400;`, `--font-weight-medium: 500;`, `--font-weight-bold: 700;`, `--font-weight-black: 900;`
- Radios (4): `--radius-xs: 3px;`, `--radius-sm: 4px;`, `--radius-md: 6px;`, `--radius-lg: 8px;`

### 1.3 Accesibilidad, Dimensiones y Espaciado (12)
- Dimensiones (3): `--min-touch-target: 44px;`, `--sidebar-width: 260px;`, `--header-height: 64px;`
- Espaciado modular (9): `--space-1: 4px;`, `--space-2: 8px;`, `--space-3: 12px;`, `--space-4: 16px;`, `--space-5: 20px;`, `--space-6: 24px;`, `--space-8: 32px;`, `--space-10: 40px;`, `--space-12: 48px;`

### 1.4 Escalas, Tracking, Leading, Sombras, Z-Index, Transiciones y Breakpoints (33)
- Escala tipográfica (9): `--font-size-xs` a `--font-size-4xl`
- Tracking (5): `--letter-spacing-tight`, `--letter-spacing-normal`, `--letter-spacing-wide`, `--letter-spacing-wider`, `--letter-spacing-widest`
- Leading (4): `--line-height-tight`, `--line-height-snug`, `--line-height-normal`, `--line-height-relaxed`
- Sombras (2): `--shadow-none`, `--shadow-elevation`
- Capas y Z-Index (6): `--z-index-base`, `--z-index-dropdown`, `--z-index-sticky`, `--z-index-sidebar`, `--z-index-modal`, `--z-index-toast`
- Transiciones (3): `--transition-fast`, `--transition-normal`, `--transition-slow`
- Breakpoints (4): `--breakpoint-sm`, `--breakpoint-md`, `--breakpoint-lg`, `--breakpoint-xl`

---

## 2. Módulos Semánticos Dinámicos (30 Dark + 30 Light)

### 2.1 Superficies (5 variables)
| Variable | Dark Mode (`_semantic-dark.css`) | Light Mode (`_semantic-light.css`) |
|---|---|---|
| `--color-canvas-base` | `#111110` | `#F3EEE5` |
| `--color-canvas-subtle` | `#1A1A18` | `#E8E2D7` |
| `--color-surface-card` | `#171715` | `#FFFFFF` |
| `--color-surface-overlay` | `#222220` | `#FFFFFF` |
| `--color-surface-sunken` | `#0C0C0B` | `#EDE7DC` |

### 2.2 Textos (5 variables)
| Variable | Dark Mode (`_semantic-dark.css`) | Light Mode (`_semantic-light.css`) |
|---|---|---|
| `--color-text-primary` | `#F3EEE5` | `#111110` |
| `--color-text-secondary` | `#BEB8AE` | `#4A4742` |
| `--color-text-muted` | `#8C867D` | `#6E6A64` |
| `--color-text-inverse` | `#111110` | `#F3EEE5` |
| `--color-on-action` | `#111110` | `#FFFFFF` |

### 2.3 Bordes (4 variables)
| Variable | Dark Mode (`_semantic-dark.css`) | Light Mode (`_semantic-light.css`) |
|---|---|---|
| `--color-border-subtle` | `#292926` | `#DDD6CA` |
| `--color-border-divider` | `#3A3935` | `#C8C0B2` |
| `--color-field-border` | `#5B5750` | `#968E80` |
| `--color-field-border-focus` | `#FF8A62` | `#D64016` |

### 2.4 Acciones e Interacción (8 variables)
| Variable | Dark Mode (`_semantic-dark.css`) | Light Mode (`_semantic-light.css`) |
|---|---|---|
| `--color-action` | `#F4511E` | `#D64016` |
| `--color-action-hover` | `#D64016` | `#B93312` |
| `--color-action-pressed` | `#B93312` | `#9B2B0F` |
| `--color-action-disabled` | `#33312E` | `#D0C8BB` |
| `--color-action-secondary-bg` | `transparent` | `transparent` |
| `--color-action-secondary-border` | `#5B5750` | `#8C8476` |
| `--color-action-secondary-hover` | `rgba(243, 238, 229, 0.08)` | `rgba(17, 17, 16, 0.06)` |
| `--color-focus` | `#FF8A62` | `#D64016` |

### 2.5 Estados y Feedback (8 variables)
| Variable | Dark Mode (`_semantic-dark.css`) | Light Mode (`_semantic-light.css`) |
|---|---|---|
| `--color-error` | `#E5483D` | `#C5281E` |
| `--color-error-bg` | `rgba(229, 72, 61, 0.15)` | `rgba(197, 40, 30, 0.10)` |
| `--color-success` | `#46A758` | `#297A3E` |
| `--color-success-bg` | `rgba(70, 167, 88, 0.15)` | `rgba(41, 122, 62, 0.10)` |
| `--color-warning` | `#F1A10D` | `#A36200` |
| `--color-warning-bg` | `rgba(241, 161, 13, 0.15)` | `rgba(163, 98, 0, 0.10)` |
| `--color-info` | `#5EB0EF` | `#1A6DA8` |
| `--color-info-bg` | `rgba(94, 176, 239, 0.15)` | `rgba(26, 109, 168, 0.10)` |

---

## 3. Módulo: `_aliases.css` (16 Declaraciones)

- **Selector**: `:root`
- **Ubicación**: `frontend/src/styles/tokens/_aliases.css`

### 3.1 Aliases Estructurales (6)
- `--color-canvas-dark: var(--color-canvas-base);`
- `--color-canvas-dark-soft: var(--color-surface-card);`
- `--color-canvas-cream: var(--color-canvas-base);`
- `--color-brand-ivory: var(--color-text-primary);`
- `--color-border: var(--color-border-divider);`
- `--color-text-dark: var(--color-text-inverse);`

### 3.2 Aliases Históricos en Español (10)
- `--color-marfil: var(--color-brand-ivory);`
- `--color-naranja: var(--color-action);`
- `--color-asfalto: var(--color-canvas-dark);`
- `--color-gris-900: var(--color-canvas-dark-soft);`
- `--color-gris-800: var(--color-canvas-dark);`
- `--color-gris-700: var(--color-border-subtle);`
- `--color-gris-500: var(--color-text-muted);`
- `--color-gris-400: var(--color-text-muted);`
- `--color-gris-300: var(--color-text-secondary);`
- `--color-exito: var(--color-success);`
