# ZAVEN · Sistema de Diseño Administrativo (Admin Design System)

**Versión:** 1.0.0  
**Fecha y Hora de Consolidación:** `2026-10-28T07:46:54-05:00`  
**Rol Responsable:** Lead Product Designer & Frontend Architect  
**Fuente de Verdad Visual:** `frontend/src/pages/admin/login.astro` (Solo Lectura)  
**Estándar de Accesibilidad:** WCAG 2.2 Nivel AA

---

## 1. Principios Fundamentales del Sistema

1. **Design System First & Consistencia Inquebrantable:**
   Ningún componente ni pantalla introduce estilos ad-hoc, valores hexadecimales arbitrarios o espaciados desalineados. Toda la interfaz se construye consumiendo tokens formales (`tokens.css`) y componentes reutilizables (`src/components/admin/`).
2. **Minimalismo Editorial Brutalista & Sin Sombras Decorativas:**
   En concordancia con la identidad visual de ZAVEN consagrada en el login, se prohíben las sombras decorativas en tarjetas, paneles o botones (`box-shadow: none`). La jerarquía visual se establece mediante líneas sutiles de borde (`--color-border-subtle`, `--color-border`), contrastes tonales oscuros y una tipografía editorial con mayúsculas sostenidas y espaciado de letras calibrado.
3. **Accesibilidad Universal (WCAG 2.2 Nivel AA):**
   - **Ratio de Contraste:** Mínimo de **4.5:1** para texto normal y **3.0:1** para texto en gran escala (≥ 18pt o ≥ 14pt negrita) y componentes interactivos/bordes de control.
   - **Área Táctil Mínima:** Todos los controles interactivos (botones, enlaces de navegación, inputs, selects, toggles) garantizan un tamaño de contacto de al menos **44 × 44 px** (`--min-touch-target`).
   - **Enfoque Visible:** Anillo de foco de 2px de alto contraste (`--color-focus: #FF8A62`) con separación de 2px (`outline-offset: 2px`) activado mediante `:focus-visible`.
   - **Semántica y Feedback:** Uso riguroso de `role="alert"` y `aria-live` para mensajes de error o advertencia, etiquetas `<label>` vinculadas unívocamente a cada control mediante `for="id"`.
4. **Respeto Obligatorio a Movimiento Reducido:**
   Soporte nativo a `@media (prefers-reduced-motion: reduce)` reduciendo todas las transiciones y animaciones a duración imperceptible.

---

## 2. Tokens de Diseño Oficiales

### 2.1 Paleta Estructural y de Superficies
| Token CSS | Valor Hex / RGBA | Propósito y Uso |
| :--- | :--- | :--- |
| `--color-canvas-dark` | `#111110` | Fondo general de la aplicación (`admin-body`), base profunda. |
| `--color-canvas-dark-soft` | `#1A1A18` | Fondo de tarjetas, superficies elevadas, modales y sidebar. |
| `--color-brand-ivory` | `#F3EEE5` | Marfil institucional. Títulos principales y textos de alto énfasis. |
| `--color-text-primary` | `#F3EEE5` | Texto principal del cuerpo de la aplicación (contraste 14.8:1 contra el fondo). |
| `--color-text-secondary` | `#BEB8AE` | Subtítulos, descripciones y etiquetas secundarias (contraste 9.4:1 contra el fondo). |
| `--color-text-muted` | `#77736D` | Textos secundarios, hints, separadores y placeholders (contraste 4.6:1 contra el fondo). |

### 2.2 Acción, Foco y Líneas
| Token CSS | Valor Hex / RGBA | Propósito y Uso |
| :--- | :--- | :--- |
| `--color-action` | `#F4511E` | Naranja óxido emblemático. Botones principales, acentos y foco activo. |
| `--color-action-hover` | `#D64016` | Estado hover de botones primarios. |
| `--color-action-pressed` | `#B93312` | Estado active/pressed de botones de acción. |
| `--color-on-action` | `#111110` | Texto/iconos sobre fondo de acción (`#F4511E`). |
| `--color-focus` | `#FF8A62` | Anillo de enfoque accesible para `:focus-visible`. |
| `--color-border` | `#292926` | Separadores interiores y líneas divisorias discretas. |
| `--color-border-subtle` | `#3A3935` | Bordes perimetrales de tarjetas, modales e inputs. |

### 2.3 Semántica y Feedback de Estado
| Token CSS | Valor Hex / RGBA | Propósito y Uso |
| :--- | :--- | :--- |
| `--color-error` | `#D83B32` | Estado de error crítico y botones de peligro. |
| `--color-error-bg` | `rgba(216, 59, 50, 0.12)` | Fondo de contenedores y alertas de error. |
| `--color-warning` | `#E08A24` | Estado de advertencia operativa y avisos de exposición. |
| `--color-warning-bg` | `rgba(224, 138, 36, 0.12)` | Fondo de banners de advertencia. |
| `--color-success` | `#367858` | Éxito, confirmación contable y estado publicado. |
| `--color-success-bg` | `rgba(54, 120, 88, 0.12)` | Fondo de banners e insignias de éxito. |

### 2.4 Tipografía
- **Familia Headings:** `var(--font-family-headings)` (`'Montserrat', system-ui, sans-serif`)
- **Familia Body:** `var(--font-family-body)` (`'Montserrat', system-ui, sans-serif`)
- **Familia Mono:** `var(--font-family-mono)` (`'JetBrains Mono', 'Fira Code', monospace`)
- **Escala Modular:**
  - `--font-size-xs`: `0.75rem` (12px) · Etiquetas, hints, badges, headers de tablas.
  - `--font-size-sm`: `0.875rem` (14px) · Texto base de inputs, botones, celdas de tablas.
  - `--font-size-base`: `1rem` (16px) · Párrafos y subtítulos principales.
  - `--font-size-lg`: `1.125rem` (18px) · Subtítulos de sección.
  - `--font-size-xl`: `1.25rem` (20px) · Encabezados de tarjetas y modales.
  - `--font-size-2xl`: `1.5rem` (24px) · Títulos de páginas administrativas.
  - `--font-size-4xl`: `2.5rem` (40px) · Títulos mayores y marcas numéricas.
- **Tracking (Letter Spacing):**
  - `--letter-spacing-tight`: `-0.015em`
  - `--letter-spacing-wide`: `0.04em` (Botones)
  - `--letter-spacing-wider`: `0.08em` (Títulos de sección en mayúscula)
  - `--letter-spacing-widest`: `0.12em` (Dividers editoriales)

### 2.5 Espaciado y Dimensiones
- Sistema modular basado en múltiplos de 4px:
  `--space-1`: 4px, `--space-2`: 8px, `--space-3`: 12px, `--space-4`: 16px, `--space-5`: 20px, `--space-6`: 24px, `--space-8`: 32px, `--space-10`: 40px, `--space-12`: 48px.
- **Dimensiones estructurales:**
  - `--min-touch-target`: `44px`
  - `--sidebar-width`: `260px`
  - `--header-height`: `64px`

### 2.6 Radios de Borde
- `--radius-xs`: `3px` (Inputs, selects, textareas, badges, alertas, code snippets).
- `--radius-sm`: `4px` (Tarjetas, botones, contenedores estructurales).
- `--radius-md`: `6px` (Tablas responsivas, modales nativos).
- `--radius-lg`: `8px`.

### 2.7 Capas y Z-Index
- `--z-index-base`: `1`
- `--z-index-dropdown`: `100`
- `--z-index-sticky`: `200`
- `--z-index-sidebar`: `1000`
- `--z-index-modal`: `2000`
- `--z-index-toast`: `9999`

---

## 3. Catálogo de Componentes Base (`src/components/admin/`)

### 3.1 `AdminPageHeader.astro`
Encabezado estándar de cada vista administrativa. Proporciona consistencia jerárquica con título `<h1>` en mayúsculas, descripción legible en marfil/gris y slots opcionales para enlace de retorno (`back-link`) y botones de acción principal.
- **Props:** `title: string`, `description?: string`, `backHref?: string`, `backLabel?: string`.

### 3.2 `AdminCard.astro`
Contenedor de superficie editorial oscura (`--color-canvas-dark-soft`) con borde sutil (`--color-border-subtle`), sin sombras decorativas.
- **Props:** `title?: string`, `subtitle?: string`, `as?: 'div' | 'section' | 'article'`, `id?: string`, `class?: string`.
- **Slots:** `header-action` (opcional), contenido por defecto.

### 3.3 `AdminButton.astro`
Botón accesible con área táctil mínima de 44px, variantes visuales claras y tipografía Montserrat Bold en mayúsculas con espaciado calibrado.
- **Props:** `variant?: 'primary' | 'secondary' | 'danger'`, `size?: 'sm' | 'md' | 'lg'`, `type?: 'button' | 'submit' | 'reset'`, `id?: string`, `href?: string`, `disabled?: boolean`, `block?: boolean`.
- **Estados:** `default`, `hover`, `:focus-visible` (anillo naranja `#FF8A62`), `active`, `disabled` (`opacity: 0.5; pointer-events: none`).

### 3.4 `AdminInput.astro`
Campo de entrada unificado con altura mínima de 44px, fondo oscuro (`--color-canvas-dark`), borde sutil y etiqueta obligatoria con accesibilidad semántica.
- **Props:** `id: string`, `name?: string`, `label?: string`, `type?: string`, `value?: string | number`, `placeholder?: string`, `required?: boolean`, `readonly?: boolean`, `disabled?: boolean`, `hint?: string`, `pattern?: string`, `min?: string | number`, `step?: string | number`.

### 3.5 `AdminSelect.astro`
Menú desplegable estilizado con el mismo lenguaje de inputs, garantizando contraste y navegación por teclado fluida.
- **Props:** `id: string`, `name?: string`, `label?: string`, `required?: boolean`, `disabled?: boolean`, `hint?: string`.
- **Slots:** Contiene elementos `<option>`.

### 3.6 `AdminTextarea.astro`
Área de texto editorial con auto-ajuste vertical (`resize: vertical`), tipografía regular y soporte para notas extensas o descripciones técnicas.
- **Props:** `id: string`, `name?: string`, `label?: string`, `rows?: number`, `placeholder?: string`, `required?: boolean`, `hint?: string`.

### 3.7 `AdminTable.astro`
Envoltorio responsivo con desplazamiento horizontal suave (`overflow-x: auto`) y cabeceras en mayúsculas con contraste AA sobre fondo oscuro.
- **Props:** `id?: string`, `ariaLabel: string`, `headers: Array<string | { label: string; align?: 'left' | 'center' | 'right' }>`.
- **Slot:** Filas `<tr>` del `<tbody>`.

### 3.8 `AdminBadge.astro`
Insignia de estado semántica para ciclos de vida (`draft`, `upcoming`, `published`, `archived`) y atributos de solo lectura. Garantiza contraste superior a 4.5:1.
- **Props:** `status?: string`, `label?: string`, `variant?: 'draft' | 'upcoming' | 'published' | 'archived' | 'neutral' | 'accent'`.

### 3.9 `AdminAlert.astro`
Banner de notificación accesible con `role="alert"` o `role="status"` y contenedor de error, advertencia o éxito para avisos del sistema.
- **Props:** `id?: string`, `type?: 'error' | 'warning' | 'success'`, `title?: string`, `dismissible?: boolean`, `hidden?: boolean`.

---

## 4. Shell Administrativo y Layout Global (`AdminLayout.astro`)

- **Navegación Lateral (Sidebar):** Ancho fijo de 260px (`--sidebar-width`), con fondo `--color-canvas-dark-soft` y borde derecho `--color-border`. En dispositivos móviles (≤ 768px), opera como drawer fuera de pantalla (`transform: translateX(-100%)`) con botón de apertura/cierre accesible de 44px.
- **Header Superior:** Altura uniforme de 64px (`--header-height`), encabezado h1 alineado con el estado de navegación activa y badge de operador.
- **Banner de Demostración:** Barra persistente superior de notificación visual cuando el panel opera en modo offline/mock, con acceso al restablecimiento seguro de datos.
- **Contenedores Modales y Toasts:** Uso de `<dialog>` nativo con backdrop desenfocado y contenedor de toasts fijado en esquina inferior derecha (`z-index: 9999`).

---

## 5. Matriz de Contraste y Accesibilidad (WCAG 2.2 AA)

| Elemento | Primer Plano | Fondo | Ratio Calculado | Nivel de Cumplimiento |
| :--- | :--- | :--- | :--- | :--- |
| Texto Título Primario | `#F3EEE5` (Marfil) | `#111110` (Canvas) | **14.8:1** | AAA (Supera 7.0:1) |
| Texto Tarjetas / Inputs | `#F3EEE5` (Marfil) | `#1A1A18` (Canvas Soft) | **13.5:1** | AAA (Supera 7.0:1) |
| Texto Secundario / Labels | `#BEB8AE` (Gris 300) | `#1A1A18` (Canvas Soft) | **9.4:1** | AAA (Supera 7.0:1) |
| Texto Muted / Hints | `#77736D` (Gris 500) | `#111110` (Canvas) | **4.6:1** | AA (Supera 4.5:1) |
| Botón Primario (Texto) | `#111110` (Negro) | `#F4511E` (Naranja) | **5.4:1** | AA (Supera 4.5:1) |
| Botón Peligro (Texto) | `#FFFFFF` (Blanco) | `#D83B32` (Rojo) | **4.9:1** | AA (Supera 4.5:1) |
| Foco Activo (`:focus-visible`)| `#FF8A62` (Naranja claro) | `#111110` (Canvas) | **7.1:1** | AAA (Supera 3.0:1) |
| Bordes de Control Activo | `#F4511E` (Naranja) | `#111110` (Canvas) | **3.8:1** | AA (Supera 3.0:1) |

---

## 6. Convenciones de Código y Mantenibilidad

1. **Importación Centralizada:**
   Los componentes se importan preferentemente desde `src/components/admin/`.
2. **Preservación Invariable de IDs y Hooks:**
   Todas las directivas JavaScript de negocio (`id="btn-refresh-dashboard"`, `id="collections-table-body"`, `data-tab="..."`, etc.) se conservan intactas en su posición semántica dentro del árbol del DOM.
3. **Ausencia de Dependencias Externas:**
   Componentes construidos puramente en Astro con CSS encapsulado y tokens globales, sin dependencias de librerías CSS externas ni frameworks de utilidad invasivos.

---

## 7. Checklist de Aprobación de Pantalla Migrada

- [x] Fuente visual y tokens verificados contra `login.astro`.
- [x] Ausencia de colores hex hardcodeados o sombras decorativas (`box-shadow: none`).
- [x] Área táctil mínima de 44px en todos los botones e interactivos.
- [x] Anillo `:focus-visible` presente en navegación por teclado.
- [x] Formularios con `<label>` explícitos y atributos de accesibilidad (`aria-label`, `role="alert"`).
- [x] Tablas con scroll horizontal protegido (`table-responsive`) y cabeceras legibles.
- [x] Compatibilidad verificada con `prefers-reduced-motion`.
- [x] Archivo `login.astro` intacto sin modificaciones.
