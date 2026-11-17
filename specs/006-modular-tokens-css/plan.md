# Implementation Plan: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System

**Branch**: `refactor/css-tokens-modular` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-modular-tokens-css/spec.md`

---

## Summary

Refactorizar la hoja de variables de diseño `frontend/src/styles/tokens.css` transformándola de un archivo monolítico (237 líneas, 156 custom properties) en un orquestador liviano (< 25 líneas) estructurado en módulos desacoplados por capa del Design System bajo `frontend/src/styles/tokens/`.

El enfoque técnico se organiza en:
1. Creación del subdirectorio dedicado `frontend/src/styles/tokens/`.
2. Extracción de las 80 variables de la Capa 1 (primitivas invariables, identidades cromáticas, tipografía, escalas espaciales y layout) a `tokens/_primitives.css` bajo el selector `:root`.
3. Extracción de las 30 variables de la Capa 2 para Dark Mode a `tokens/_semantic-dark.css` bajo `:root, [data-theme="dark"]` con `color-scheme: dark;`.
4. Extracción de las 30 variables de la Capa 2 para Light Mode a `tokens/_semantic-light.css` bajo `[data-theme="light"]` con `color-scheme: light;`.
5. Extracción de las 16 variables de la Capa 3 (aliases estructurales e históricos en español) a `tokens/_aliases.css` bajo `:root`.
6. Reescritura de `tokens.css` como orquestador puro que declara `@layer tokens;` e importa secuencialmente los cuatro módulos con la cláusula `layer(tokens)`.
7. Certificación de paridad matemática al 100% (exactamente 156 variables) y ejecución sin errores de `astro check` y `npm run build`, preservando inmutables los scripts de soporte de temas (`theme-init.js`, `ThemeToggle.astro`).

---

## Technical Context

**Language/Version**: CSS3 estándar (CSS `@layer`, Custom Properties, `color-scheme`), TypeScript 5.6.3 / Node.js 18+  
**Primary Dependencies**: Astro 5.0.0, Vite 6+ (embebido en Astro 5), `@astrojs/check` 0.9.4  
**Storage**: N/A (hojas de estilo estáticas en cliente)  
**Testing**: `npm --prefix frontend run check` (`astro check`), `npm --prefix frontend run build`, scripts de aserción en PowerShell para paridad de 156 variables y límites de líneas  
**Target Platform**: Navegadores web modernos estándar (Chromium 99+, Firefox 97+, Safari 15.4+) con soporte nativo de `@layer`  
**Project Type**: Web Application Styles Architecture (Design System Tokens Modularization)  
**Performance Goals**: Reducción del tamaño de `tokens.css` > 85% (meta < 25 líneas), 0 ms de sobrecarga en renderizado, 0 advertencias de empaquetado en producción  
**Constraints**: Paridad matemática absoluta de 156 custom properties (mismos nombres, mismos valores, cero variables eliminadas o reasignadas), selectores `:root`, `[data-theme="dark"]` y `[data-theme="light"]` intactos, 0 alteraciones a `theme-init.js` y `ThemeToggle.astro`, 100% paridad visual en Dark y Light Mode  
**Scale/Scope**: Refactorización de 1 archivo monolítico en 1 orquestador y 4 submódulos CSS. Impacto transversal en la totalidad de vistas y componentes de ZAVEN  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requerimiento / Restricción | Estado | Justificación / Evidencia |
|---|---|---|---|
| **I. Integridad de Base de Datos** | Sin lógica sensible en frontend; inventario y reglas en motor. | **PASS** | Tarea 100% de presentación visual CSS. No interactúa con base de datos, APIs ni lógica transaccional. |
| **II. Test-First & Evidence** | Desarrollo guiado por pruebas y verificación empírica estricta. | **PASS** | Quality Gates ejecutables: `astro check`, `npm run build`, aserción de paridad de 156 variables y límite < 25 líneas en el orquestador. |
| **III. Clean Code & SOLID** | Simplicidad, sin abstracciones especulativas, alta cohesión y bajo acoplamiento. | **PASS** | Separación limpia por niveles de abstracción (primitivas, semánticos oscuros/claros y aliases) con orquestador declarativo. |
| **IV. Seguridad y Privacidad** | Cero credenciales en código, protección de datos y habeas data. | **PASS** | No se introducen credenciales, tokens ni datos sensibles. |
| **V. PostgreSQL y Conectividad** | Centralización de conexiones y migraciones SQL. | **N/A** | Característica puramente frontend de estilos; no modifica esquemas ni sentencias SQL. |
| **Restricciones Tecnológicas** | Colores estructurales ZAVEN, tokens semánticos, accesibilidad WCAG AA. | **PASS** | Preservación rigurosa de las paletas Asfalto, Marfil, Naranja Señal y Concreto, y de los contrastes accesibles WCAG 2.1 AA. |

---

## Project Structure

### Documentation (this feature)

```text
specs/006-modular-tokens-css/
├── spec.md                  # Especificación funcional auditada (24/24 CHK aprobados)
├── plan.md                  # Este plan de implementación técnica y arquitectónica
├── research.md              # Fase 0: Decisiones sobre @layer, cascada y empaquetado Vite
├── data-model.md            # Fase 1: Modelado de capas de tokens, entidades y paridad
├── quickstart.md            # Fase 1: Guía ejecutable de verificación y Quality Gates
├── contracts/               # Fase 1: Contratos formales de diseño
│   ├── token-layers.md      # CTR-TOK-001: Arquitectura y orquestación de capas
│   └── token-inventory.md   # CTR-TOK-002: Inventario de 156 custom properties
└── checklists/
    ├── requirements.md      # Checklist base de completitud
    └── tokens-modular.md    # PR Review Gate formal auditado (100% aprobado)
```

### Source Code (repository root)

```text
frontend/
└── src/
    └── styles/
        ├── global.css                       # Orquestador global con @layer e imports
        ├── tokens.css                       # [REFACTOR] Orquestador liviano (< 25 líneas)
        └── tokens/                          # [NUEVA CARPETA]
            ├── _primitives.css              # Capa 1: Primitivas invariables (80 vars)
            ├── _semantic-dark.css           # Capa 2: Semánticos Dark Mode (30 vars)
            ├── _semantic-light.css          # Capa 2: Semánticos Light Mode (30 vars)
            └── _aliases.css                 # Capa 3: Aliases de retrocompatibilidad (16 vars)
```

**Structure Decision**: Se desacoplan las variables de diseño dentro de `frontend/src/styles/tokens/` en 4 módulos parciales (`_*.css`) preservando `frontend/src/styles/tokens.css` como único contrato público para `global.css` y los componentes de la aplicación.

---

## Implementation Strategy & Phasing

Siguiendo una estrategia de refactorización segura y trazable:

1. **Fase 1: Preparación del Directorio y Migración de Primitivas**
   - Crear el directorio `frontend/src/styles/tokens/`.
   - Extraer la Capa 1 a `frontend/src/styles/tokens/_primitives.css` bajo `:root` (80 custom properties).

2. **Fase 2: Migración de Tokens Semánticos Dinámicos**
   - Extraer la Capa 2 oscura a `frontend/src/styles/tokens/_semantic-dark.css` bajo `:root, [data-theme="dark"]` (30 custom properties).
   - Extraer la Capa 2 clara a `frontend/src/styles/tokens/_semantic-light.css` bajo `[data-theme="light"]` (30 custom properties).

3. **Fase 3: Migración de Aliases de Retrocompatibilidad**
   - Extraer la Capa 3 a `frontend/src/styles/tokens/_aliases.css` bajo `:root` (16 custom properties).

4. **Fase 4: Transformación de `tokens.css` en Orquestador**
   - Redactar `tokens.css` con `@layer tokens;` e importaciones hacia los 4 módulos dentro de `layer(tokens)`.
   - Validar que su extensión sea estrictamente menor a 25 líneas y no contenga variables directas.

5. **Fase 5: Ejecución de Quality Gates y Validación Cruzada**
   - Ejecutar script de verificación de paridad matemática (156 variables exactas).
   - Ejecutar compuertas de compilación `astro check` y `npm run build`.
   - Validar visualmente la alternancia Dark/Light en `/admin/login` y `/admin/dashboard`.
