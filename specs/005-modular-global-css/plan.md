# Implementation Plan: HU-STYLES-001 - Modularizar global.css hacia una arquitectura CSS por capas

**Branch**: `refactor/css-global-modular` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-modular-global-css/spec.md`

---

## Summary

Refactorizar la hoja de estilos global `frontend/src/styles/global.css` transformándola de un archivo monolítico (~400 líneas) en un orquestador ligero (< 80 líneas) basado en la arquitectura CSS modular por capas nativas (`@layer`).
El enfoque técnico se estructura en:
1. Declaración formal de la jerarquía de cascada en `global.css` con el orden explícito: `@layer reset, base, tokens, typography, components, utilities, overrides;`.
2. Extracción y distribución exhaustiva de las reglas actuales en 12 módulos especializados organizados bajo `frontend/src/styles/` en cuatro carpetas de responsabilidad: `base/` (`reset.css`, `focus.css`, `a11y.css`), `typography/` (`typography.css`), `components/` (`buttons.css`, `forms.css`, `cards.css`, `tables.css`, `badges.css`, `alerts.css`, `dialog.css`) y `utilities/` (`loaders.css`).
3. Asignación de cada módulo importado a su capa correspondiente mediante `@import './...' layer(...);`, preservando `tokens.css` de manera inmutable y sin alterar la lógica de conmutación Light/Dark Mode.
4. Preservación estricta de accesibilidad WCAG 2.1 AA (indicador `:focus-visible` de 2px, anulación temporal a 0.01ms ante `prefers-reduced-motion` y dimensiones mínimas táctiles de 44px mediante `var(--min-touch-target)`).
5. Estrategia de migración incremental por lotes de bajo riesgo (AS-005) y validación automatizada mediante compuertas de compilación (`astro check`, `npm run build`) y verificación visual de paridad al 100%.

---

## Technical Context

**Language/Version**: CSS3 estándar (CSS `@layer`, Custom Properties, Media Queries nivel 5), TypeScript 5.6.3 / Node.js 18+  
**Primary Dependencies**: Astro 5.0.0, Vite 6+ (embebido en Astro 5), `@astrojs/check` 0.9.4  
**Storage**: N/A (hojas de estilo estáticas en cliente)  
**Testing**: `npm --prefix frontend run check` (`astro check`), `npm --prefix frontend run build`, scripts de aserción estática en PowerShell y validación visual manual  
**Target Platform**: Navegadores web modernos estándar (Chromium 99+, Firefox 97+, Safari 15.4+) con soporte nativo de `@layer`  
**Project Type**: Web Application Styles Architecture (Frontend CSS modular para Astro)  
**Performance Goals**: Reducción del tamaño de `global.css` > 75% (meta < 80 líneas), 0 ms de sobrecarga de renderizado, 0 advertencias de empaquetado en producción  
**Constraints**: Inmutabilidad absoluta de `tokens.css`, 0 valores hexadecimales nuevos en módulos migrados (consumo estricto de `var(--color-*)`), 100% paridad visual en Dark y Light Mode, cero modificaciones en componentes `.astro` y layouts  
**Scale/Scope**: Refactorización de 1 archivo monolítico en 1 orquestador y 12 submódulos CSS. Impacto y paridad transversal en las 7 vistas administrativas (`dashboard`, `products`, `collections`, `inventory`, `leads`, `audit`, `login`)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requerimiento / Restricción | Estado | Justificación / Evidencia |
|---|---|---|---|
| **I. Integridad de Base de Datos** | Sin lógica sensible en frontend; inventario y reglas en motor. | **PASS** | Tarea 100% de presentación visual CSS. No interactúa con base de datos, APIs ni lógica transaccional. |
| **II. Test-First & Evidence** | Desarrollo guiado por pruebas y verificación empírica estricta. | **PASS** | Se establecen Quality Gates ejecutables: `astro check`, `npm run build`, aserciones numéricas de tamaño (<80 líneas) y ausencia de hex nuevos. |
| **III. Clean Code & SOLID** | Simplicidad, sin abstracciones especulativas, alta cohesión y bajo acoplamiento. | **PASS** | Arquitectura ITCSS-lite por capas nativas `@layer`, separación por responsabilidad única de módulos y orquestador declarativo sin código intermediario. |
| **IV. Seguridad y Privacidad** | Cero credenciales en código, protección de datos y habeas data. | **PASS** | No se introducen claves, tokens ni datos sensibles. |
| **V. PostgreSQL y Conectividad** | Centralización de conexiones y migraciones SQL. | **N/A** | Característica de estilos frontend; no altera esquemas ni sentencias SQL. |
| **Restricciones Tecnológicas** | Colores estructurales ZAVEN, tokens semánticos, accesibilidad WCAG AA. | **PASS** | Uso estricto de tokens de diseño existentes; retención explícita de `:focus-visible`, `prefers-reduced-motion` y `var(--min-touch-target)`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/005-modular-global-css/
├── spec.md              # Especificación funcional auditada (21/21 CHK aprobados)
├── plan.md              # Este plan de implementación arquitectónica
├── research.md          # Fase 0: Decisiones de @layer, deduplicación Vite y accesibilidad
├── data-model.md        # Fase 1: Modelado de capas CSS, módulos y orquestador
├── quickstart.md        # Fase 1: Guía de validación y Quality Gates automatizados
├── contracts/           # Fase 1: Contratos formales de interfaz
│   ├── layer-hierarchy.md   # CTR-CSS-001: Precedencia y declaración de capas
│   └── style-modules.md     # CTR-CSS-002: Catálogo y responsabilidades de módulos
└── checklists/
    ├── requirements.md      # Checklist base de completitud
    └── modular-css.md       # PR Quality Gate formal auditado (100% aprobado)
```

### Source Code (repository root)

```text
frontend/
└── src/
    └── styles/
        ├── global.css                   # [REFACTOR] Orquestador ligero (< 80 líneas) con @layer y @import
        ├── tokens.css                   # [INMUTABLE] Tokens semánticos y soporte Light/Dark Mode
        ├── base/                        # [NUEVA CARPETA]
        │   ├── reset.css                # Reseteo de caja (*, html, body)
        │   ├── focus.css                # :focus-visible WCAG AA (2px)
        │   └── a11y.css                 # prefers-reduced-motion: reduce
        ├── typography/                  # [NUEVA CARPETA]
        │   └── typography.css           # h1-h6, p, enlaces (a, a:hover)
        ├── components/                  # [NUEVA CARPETA]
        │   ├── buttons.css              # .btn y variantes (--min-touch-target)
        │   ├── forms.css                # .form-*, .field-hint (--min-touch-target)
        │   ├── cards.css                # .admin-card, .card-*
        │   ├── tables.css               # .table-responsive, .data-table
        │   ├── badges.css               # .badge, .code-badge
        │   ├── alerts.css               # .banner, .alert
        │   └── dialog.css               # dialog, ::backdrop
        └── utilities/                   # [NUEVA CARPETA]
            └── loaders.css              # .skeleton, @keyframes skeletonPulse
```

**Structure Decision**: Se adopta una arquitectura ITCSS-lite modular en `frontend/src/styles/` respetando los 4 dominios solicitados (`base/`, `typography/`, `components/`, `utilities/`). Los componentes `.astro` y layouts continúan importando únicamente `../styles/global.css`, lo que aísla por completo el refactor de la capa de componentes Astro.

---

## Implementation Strategy & Phasing

Siguiendo el principio de migración incremental mitigadora de riesgos (AS-005):

1. **Fase 1: Preparación Estructural y Capa Base**
   - Crear subdirectorios `base/`, `typography/`, `components/`, `utilities/`.
   - Extraer `base/reset.css`, `base/focus.css` y `base/a11y.css`.
   - Extraer `typography/typography.css`.

2. **Fase 2: Extracción de Componentes Prioritarios de Alto Tráfico**
   - Extraer `components/buttons.css`, `components/forms.css` y `components/tables.css`.
   - Comprobar preservación de `var(--min-touch-target)`.

3. **Fase 3: Extracción de Componentes Secundarios y Utilidades**
   - Extraer `components/cards.css`, `components/badges.css`, `components/alerts.css`, `components/dialog.css`.
   - Extraer `utilities/loaders.css` (`.skeleton` y `@keyframes skeletonPulse`).

4. **Fase 4: Transformación de `global.css` en Orquestador**
   - Redactar `global.css` con `@layer` y los 13 `@import layer(...)` requeridos.
   - Verificar extensión < 80 líneas y ausencia de selectores directos.

5. **Fase 5: Ejecución de Quality Gates y Verificación Visual**
   - Ejecutar `astro check` y `npm run build`.
   - Ejecutar script de aserciones rápidas de `quickstart.md`.
   - Validar navegación en `/admin/dashboard`, `/admin/login`, `/admin/products` en temas claro y oscuro.

---

## Complexity Tracking

> *No se introducen violaciones a los principios constitucionales ni dependencias externas; tabla sin registros requeridos.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Ninguna | N/A | N/A |
