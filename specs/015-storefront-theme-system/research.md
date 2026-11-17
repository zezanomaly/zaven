# Technical Research: Sistema de Temas Claro y Oscuro para el Storefront

**Feature**: `015-storefront-theme-system`  
**Date**: 2026-10-30  
**Status**: Completed  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Contexto y Objetivos de Investigación

El objetivo principal es implementar un sistema de doble tema visual (**Dark Mode** y **Light Mode**) en el Storefront de ZAVEN, garantizando coherencia con la identidad de marca corporativa, erradicación total de parpadeos (*Zero FOUC*), cumplimiento riguroso de accesibilidad WCAG 2.2 nivel AA, y máxima reutilización de los patrones arquitectónicos probados en el Sitio Administrador (`specs/004-admin-theme-system`), sin duplicar código ni bifurcar componentes.

---

## 2. Decisiones Técnicas y Arquitectónicas

### Decisión 1: Reutilización Unificada del Controlador de Temas en Cliente (`theme.ts`)

- **Decisión**: Reutilizar el módulo existente `frontend/src/lib/theme.ts` como controlador universal de temas para toda la plataforma (Storefront y Administrador), manteniendo la clave canónica `'zaven_theme'` en `localStorage`.
- **Justificación**:
  - `theme.ts` ya encapsula de forma segura la tolerancia a `SecurityError` (navegación privada estricta o cookies bloqueadas).
  - Gestiona la resolución jerárquica de precedencia: (1) `localStorage` > (2) `prefers-color-scheme: light` > (3) `dark` (fallback institucional ZAVEN).
  - Implementa la sincronización reactiva multi-pestaña mediante el evento nativo `window.addEventListener('storage', ...)`.
  - Dispara el evento personalizado `zaven:theme-change` con detalles del tema anterior y nuevo para cualquier componente reactivo.
  - Actualiza automáticamente los atributos accesibles (`aria-label`, `title`) de todos los elementos con la clase `.theme-toggle-btn` en el DOM.
- **Alternativas Evaluadas**:
  - *Crear un módulo independiente `storefront-theme.ts`*: Rechazado por violar los principios DRY y la Constitución III de ZAVEN, introduciendo fragmentación innecesaria en la persistencia local.

---

### Decisión 2: Prevención Absoluta de Parpadeo Luminoso (*Zero FOUC*)

- **Decisión**: Integrar un snippet síncrono `is:inline` en el `<head>` de `frontend/src/layouts/PublicLayout.astro`, ejecutado antes de la importación y renderizado de hojas de estilo o elementos del cuerpo.
- **Justificación**:
  - El navegador analiza y ejecuta el script en `< 1 ms`, aplicando inmediatamente `document.documentElement.setAttribute('data-theme', theme)` y `document.documentElement.style.colorScheme = theme`.
  - Cuando el motor de renderizado de CSS procesa el primer pintado (*first paint*), las variables CSS semánticas dinámicas ya están enlazadas al selector correspondiente (`[data-theme="light"]` o `:root/[data-theme="dark"]`).
  - Esto erradica por completo destellos o parpadeos de tema incorrecto (0 ms FOUC).
- **Alternativas Evaluadas**:
  - *Inicialización diferida o en `DOMContentLoaded`*: Rechazado categóricamente; provoca un destello blanco o negro perceptible durante 50-250 ms, deteriorando severamente la percepción de calidad.

---

### Decisión 3: Creación de Componente Accesible `public/ThemeToggle.astro`

- **Decisión**: Crear un componente dedicado `frontend/src/components/public/ThemeToggle.astro` para el Storefront, reutilizando la clase funcional `.theme-toggle-btn` y la técnica de visibilidad declarativa por CSS puro para los iconos sol/luna.
- **Justificación**:
  - Permite adaptar las dimensiones, espaciados y estilos visuales a la estética editorial del Storefront (bordes sutiles, microinteracciones, área táctil mínima de 44x44 px `--min-touch-target`).
  - La alternancia de iconos entre sol (en Dark Mode, acción "Cambiar a modo claro") y luna (en Light Mode, acción "Cambiar a modo oscuro") se ejecuta a 0 ms mediante selectores CSS puros (`[data-theme="dark"] .icon-sun { display: block; }`, etc.), sin esperar eventos de JavaScript para la presentación visual inmediata.
  - Se ubicará tanto en la barra de navegación de escritorio (`Header.astro`), en el cajón de navegación móvil (`#public-navigation`) y en el pie de página (`Footer.astro`).
- **Alternativas Evaluadas**:
  - *Reutilizar directamente `components/admin/ThemeToggle.astro`*: Rechazado porque dicho componente contiene estilos específicos para la cabecera compacta del panel administrativo y acoplaría innecesariamente el ámbito público con el privado.

---

### Decisión 4: Adaptación Dinámica de Logotipos Corporativos e Isologos de Marca

- **Decisión**: Implementar la alternancia dinámica entre `isologo-negativo.svg` (Dark Mode) e `isologo-positivo.svg` (Light Mode) en los puntos de contacto de marca (`Header.astro`, `Footer.astro`), manteniendo siempre el acento geométrico corporativo Naranja Señal (`#F4511E` / `#EF4B23`).
- **Justificación**:
  - Ambos archivos vectoriales ya existen en `frontend/public/assets/` y cuentan con la tipografía Montserrat institucional y el descriptor "IDEAS EN MOVIMIENTO".
  - En la cabecera, la palabra `brand-wordmark` utilizará `--color-text-primary` (`#F3EEE5` en Dark Mode y `#111110`/`#171717` en Light Mode) para garantizar legibilidad perfecta e instantánea.
- **Alternativas Evaluadas**:
  - *Filtro CSS `invert()` sobre una sola imagen*: Rechazado; invertir colores altera el tono corporativo del Naranja Señal y genera distorsiones cromáticas antiestéticas.

---

### Decisión 5: Migración de Colores Hardcodeados a la Jerarquía Semántica de 5 Niveles

- **Decisión**: Sustituir las ~212 referencias a variables primitivas fijas (`--primitive-asfalto-*`, etc.) y colores hexadecimales en los componentes públicos por los tokens semánticos dinámicos de `_semantic-dark.css` y `_semantic-light.css`, respetando la jerarquía de elevación de 5 niveles.
- **Mapeo de Jerarquía de Superficies**:
  1. **Lienzo Base (`--color-canvas-base`)**: Fondos generales de página en `PublicLayout.astro` (`#111110` en Dark / `#F3EEE5` en Light).
  2. **Lienzo Sutil (`--color-canvas-subtle`)**: Franjas alternadas, secciones secundarias en `nosotros.astro`, `DropGallery.astro` (`#1A1A18` en Dark / `#E8E2D7` en Light).
  3. **Superficie de Tarjeta (`--color-surface-card`)**: `ProductCard.astro`, `UpcomingCollectionCard.astro`, `AnatomyPillars.astro` (`#171715` en Dark / `#FFFFFF` en Light).
  4. **Superficie Hundida (`--color-surface-sunken`)**: Campos de entrada en `LeadCaptureForm.astro`, áreas de filtros activos en `CatalogFilter.astro` (`#0C0C0B` en Dark / `#EDE7DC` en Light).
  5. **Superficie de Superposición (`--color-surface-overlay`)**: Modales `SizeChartModal.astro`, `ArtZoomModal.astro` y menú móvil desplegable (`#222220` en Dark / `#FFFFFF` en Light).
- **Regla de Anidación Anti-Colisión**:
  - Ningún contenedor anidado puede utilizar el mismo nivel de superficie que su contenedor padre inmediato. Por ejemplo, una tarjeta (`surface-card`) sobre un lienzo base (`canvas-base`) debe alojar campos de entrada en superficie hundida (`surface-sunken`), garantizando contraste perceptible.

---

### Decisión 6: Accesibilidad WCAG 2.2 AA y Retroalimentación Multimodal

- **Decisión**:
  - Cuantificar ratios de contraste mínimos: ≥ 4.5:1 para texto normal frente a su superficie contenedora, y ≥ 3:1 para titulares grandes, componentes interactivos y anillos de foco.
  - Indicador de foco obligatorio: `outline: 2px solid var(--color-focus); outline-offset: 2px;` en todos los elementos interactivos.
  - En formularios y estados de validación (`LeadCaptureForm.astro`), prohibir la dependencia exclusiva del color: todo mensaje o borde de estado (error, éxito, aviso) debe acompañarse de texto descriptivo y/o iconografía explicativa (*Multimodal Feedback*).
  - Soporte de estado inactivo `disabled`: aplicar `--color-action-disabled`, `--color-text-muted`, `pointer-events: none` y exclusión de tabulación.
  - Conmutación instantánea a 0 ms sin transiciones de desvanecimiento para salvaguardar a usuarios con sensibilidad al movimiento y cumplir con la Constitución ZAVEN.

---

## 3. Matriz de Componentes Públicos Impactados

| Componente / Vista | Ubicación | Modificaciones Clave |
|---|---|---|
| `PublicLayout.astro` | `frontend/src/layouts/` | Script anti-FOUC síncrono en `<head>`, remoción de `data-theme="dark"` estático, inicialización de `initThemeSync()`. |
| `Header.astro` | `frontend/src/components/public/` | Integración de `ThemeToggle` en versión escritorio y menú móvil; tokens semánticos en barra, enlaces y wordmark. |
| `Footer.astro` | `frontend/src/components/public/` | Integración de `ThemeToggle` secundario; tokens semánticos en divisores, enlaces y textos de copyright. |
| `ThemeToggle.astro` | `frontend/src/components/public/` | [NUEVO] Botón accesible, iconos SVG sol/luna, visibilidad pura CSS, soporte táctil ≥ 44px. |
| `Hero.astro` | `frontend/src/components/public/` | Fondos semánticos, contraste de titulares en Asfalto/Marfil y botones CTA Naranja Señal. |
| `ProductCard.astro` | `frontend/src/components/public/` | Superficie `--color-surface-card`, bordes `--color-border-subtle`, textos e insignias dinámicas. |
| `CatalogFilter.astro` | `frontend/src/components/public/` | Superficies de filtros, botones de ordenamiento, estados activos con contraste garantizado. |
| `DropGallery.astro` | `frontend/src/components/public/` | Lienzo sutil de exhibición, leyendas legibles en ambos modos. |
| `AnatomyPillars.astro` | `frontend/src/components/public/` | Tarjetas informativas con tokens semánticos, iconografía adaptable. |
| `LeadCaptureForm.astro`| `frontend/src/components/public/` | Superficie hundida para inputs, bordes de foco, textos de ayuda, alertas multimodales (icono + texto). |
| `VariantSelector.astro`| `frontend/src/components/public/` | Botones de talla y chips de color con estados hover/focus/active y soporte explícito `disabled`. |
| `SizeChartModal.astro` | `frontend/src/components/public/` | Superficie de superposición modal, tablas de medidas semánticas, backdrop atenuado equilibrado. |
| `ArtZoomModal.astro`   | `frontend/src/components/public/` | Superposición modal, marco de ilustración y controles de cierre contrastados. |
| Páginas del Catálogo y Estáticas | `frontend/src/pages/` | Limpieza de clases y variables hardcodeadas en `/`, `/colecciones`, `/productos/[slug]`, `/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`, `/confirmar`, `/404`. |

---

## 4. Conclusión de Investigación

No existen dependencias externas no resueltas ni riesgos de regresión detectados. Toda la infraestructura de tokens ya existe en `styles/tokens/`, el controlador `theme.ts` está verificado con 18 pruebas unitarias, y la arquitectura modular del Storefront permite implementar el cambio cromático mediante tokens y atributos de nivel superior sin duplicar una sola vista ni romper el Sitio Administrador.
