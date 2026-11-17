# Design Tokens Contract: Mapeo de Tokens Semánticos para el Storefront

**Feature**: `015-storefront-theme-system`  
**CSS Source**: `frontend/src/styles/tokens/` (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`)  
**Date**: 2026-10-30  

---

## 1. Inventario de Tokens Semánticos Dinámicos

Todos los estilos de los componentes públicos del Storefront deben sustituir los colores fijos o primitivas por las variables dinámicas de esta tabla:

| Rol de Diseño | Variable CSS | Modo Oscuro (`data-theme="dark"`) | Modo Claro (`data-theme="light"`) | Uso Obligatorio en Storefront |
|---|---|---|---|---|
| **Lienzo Base** | `--color-canvas-base` | `#111110` (Asfalto profundo) | `#F3EEE5` (Marfil cálido) | Fondo de página, layout principal, body. |
| **Lienzo Sutil** | `--color-canvas-subtle` | `#1A1A18` | `#E8E2D7` | Franjas secundarias, galería de drops. |
| **Tarjeta / Panel** | `--color-surface-card` | `#171715` | `#FFFFFF` (Blanco puro) | Tarjetas de producto, colecciones, pilares. |
| **Superficie Hundida** | `--color-surface-sunken` | `#0C0C0B` | `#EDE7DC` | Campos de entrada (`input`, `textarea`, `select`). |
| **Superficie Flotante** | `--color-surface-overlay`| `#222220` | `#FFFFFF` | Diálogos modales (guía tallas, zoom arte), menú móvil. |
| **Texto Primario** | `--color-text-primary` | `#F3EEE5` (Marfil) | `#111110` (Asfalto) | Títulos principales, encabezados H1-H6, textos base. |
| **Texto Secundario** | `--color-text-secondary`| `#BEB8AE` | `#4A4742` | Subtítulos, textos de ayuda, descripciones. |
| **Texto Silenciado** | `--color-text-muted` | `#8C867D` | `#6E6A64` | Metadatos, marcadores de posición (*placeholders*). |
| **Texto Inverso** | `--color-text-inverse` | `#111110` | `#F3EEE5` | Textos sobre superficies de contraste opuesto. |
| **Borde Sutil** | `--color-border-subtle` | `#292926` | `#DDD6CA` | Bordes de tarjeta, divisores estructurales. |
| **Divisor Destacado** | `--color-border-divider`| `#3A3935` | `#C8C0B2` | Líneas de separación de secciones, reglas horizontales. |
| **Borde de Campo** | `--color-field-border` | `#5B5750` | `#968E80` | Contorno de inputs y selects en estado normal. |
| **Borde de Enfoque** | `--color-field-border-focus`| `#FF8A62` | `#D64016` | Contorno de inputs activos con foco. |
| **Acción Primaria** | `--color-action` | `#F4511E` (Naranja Señal) | `#D64016` (Naranja profundo) | Botones principales CTA, enlaces de acción. |
| **Acción Hover** | `--color-action-hover` | `#D64016` | `#B93312` | Estado hover de botones primarios. |
| **Acción Pressed** | `--color-action-pressed` | `#B93312` | `#9B2B0F` | Estado active/click de botones primarios. |
| **Acción Deshabilitada**| `--color-action-disabled`| `#33312E` | `#D0C8BB` | Botones y selectores sin inventario o inactivos. |
| **Acción Secundaria Hover**| `--color-action-secondary-hover`| `rgba(243,238,229,0.08)`| `rgba(17,17,16,0.06)` | Hover sobre botones transparentes o contorno. |
| **Foco Accesible** | `--color-focus` | `#FF8A62` | `#D64016` | Anillo `:focus-visible` (2px solid, offset 2px). |
| **Texto sobre Acción** | `--color-on-action` | `#111110` | `#FFFFFF` | Tipografía montada sobre fondos de acción primaria. |
| **Error / Alerta** | `--color-error` | `#E5483D` | `#C5281E` | Mensajes y bordes de validación fallida. |
| **Fondo de Error** | `--color-error-bg` | `rgba(229,72,61,0.15)` | `rgba(197,40,30,0.10)` | Contenedor de alerta o banner de error. |
| **Éxito / Confirmación**| `--color-success` | `#46A758` | `#297A3E` | Mensajes y bordes de suscripción exitosa. |
| **Fondo de Éxito** | `--color-success-bg` | `rgba(70,167,88,0.15)` | `rgba(41,122,62,0.10)` | Contenedor de alerta o confirmación exitosa. |

---

## 2. Reglas de Validación de Estilos

1. **Cero Hexadecimales Arbitrarios**: Ningún archivo `.astro` dentro de `components/public/` o `pages/` (salvo `tokens/_primitives.css`) puede contener valores como `#111110`, `#171717`, `#F3EEE5`, `#FFFFFF` o `#000000` directamente en propiedades de fondo, color o borde.
2. **Cero Variables Primitivas Fijas**: Queda prohibido el uso de `--primitive-asfalto-*` o `--primitive-marfil-*` en hojas de estilo locales de componentes, ya que dichas variables son constantes y no responden a la conmutación de `data-theme`.
3. **Contraste Mínimo WCAG 2.2 AA**:
   - `--color-text-primary` sobre `--color-canvas-base` debe mantener ratio ≥ 12:1.
   - `--color-text-secondary` sobre `--color-surface-card` debe mantener ratio ≥ 4.5:1.
   - `--color-focus` sobre cualquier superficie debe mantener ratio ≥ 3:1.
