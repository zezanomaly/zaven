# Implementation Plan: Sistema de Temas Dark Mode y Light Mode para el Sitio Administrador

**Branch**: `004-admin-theme-system` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-admin-theme-system/spec.md`

---

## Summary

Implementar un sistema integral y profesional de tematización Dark Mode y Light Mode para el panel administrativo de ZAVEN. El enfoque técnico se fundamenta en:
1. Una arquitectura en tres capas de tokens de diseño semánticos en `tokens.css` (primitivas de marca, tokens semánticos dinámicos bajo `:root`/`[data-theme="dark"]` y `[data-theme="light"]`, y aliases de retrocompatibilidad).
2. Prevención absoluta de parpadeos (*FOUC*) mediante un snippet síncrono `is:inline` en `<head>` que resuelve la preferencia (almacenada > sistema operativo > fallback oscuro ZAVEN) y fija `data-theme` y `color-scheme` antes del renderizado del cuerpo.
3. Conmutación reactiva e instantánea (0 ms) mediante el módulo cliente `theme.ts` y el componente reutilizable accesible `ThemeToggle.astro`, ubicado en la cabecera del panel (`admin-header`) y en la pantalla de inicio de sesión (`/admin/login`).
4. Sincronización multi-pestaña en tiempo real vía el evento nativo `storage` del navegador.
5. Conmutación dinámica de los isologos de marca (negativo y positivo) y cumplimiento estricto de accesibilidad WCAG 2.1 AA en todas las vistas administrativas.

---

## Technical Context

**Language/Version**: TypeScript 5.6.3 / Node.js 18+ / CSS3 (Custom Properties)  
**Primary Dependencies**: Astro 5.0.0, Vitest 2.1.3, `@astrojs/check` 0.9.4  
**Storage**: Client-side `localStorage` (clave canónica `zaven_theme`), con resiliencia y aislamiento en memoria ante modo incógnito  
**Testing**: Vitest (`npm --prefix frontend test`) con pruebas unitarias para `theme.ts` y contratos  
**Target Platform**: Navegadores web modernos estándar (Chrome, Edge, Firefox, Safari)  
**Project Type**: Web Application Frontend (Astro SSG/SSR + TypeScript)  
**Performance Goals**: Conmutación instantánea 0 ms (< 16 ms de latencia DOM), 0 ocurrencias de FOUC al cargar o recargar, sincronización multi-pestaña < 50 ms  
**Constraints**: Accesibilidad WCAG 2.1 Nivel AA (contraste mínimo 4.5:1 texto, 3:1 controles y foco visible), sin llamadas a backend ni base de datos, adhesión estricta a la Constitución ZAVEN  
**Scale/Scope**: Todas las vistas administrativas (`/admin/dashboard`, `/admin/products`, `/admin/collections`, `/admin/inventory`, `/admin/leads`, `/admin/audit`, `/admin/login`) y sus componentes modulares (~14 componentes)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requerimiento / Restricción | Estado | Justificación / Evidencia |
|---|---|---|---|
| **I. Integridad de Base de Datos** | Sin lógica sensible en frontend; inventario y reglas en motor. | **PASS** | La característica es estrictamente de presentación visual en el cliente; no ejecuta operaciones sobre la base de datos ni altera inventario. |
| **II. Test-First & Evidence** | Desarrollo guiado por pruebas (TDD) y verificación empírica. | **PASS** | Se incorpora la suite unitaria `frontend/tests/theme.test.ts` con Vitest y pruebas de regresión contra las 6 suites existentes (24 pruebas pasando). |
| **III. Clean Code & SOLID** | Simplicidad, sin abstracciones especulativas, identificadores en inglés y documentación en español. | **PASS** | Módulo de cliente `theme.ts` con funciones puras y responsabilidad única, tokens semánticos directos sin frameworks CSS externos complejos. |
| **IV. Seguridad y Privacidad** | Cero secretos en repositorios, cumplimiento de Ley 1581 y aislamiento de datos. | **PASS** | No se introducen credenciales ni variables sensibles; `localStorage` únicamente almacena el valor público `'dark'` o `'light'`. |
| **V. PostgreSQL y Conectividad** | Centralización de base de datos y migraciones SQL. | **N/A** | Característica 100% de interfaz de usuario frontend; no interactúa con PostgreSQL ni requiere migraciones SQL. |
| **Restricciones Tecnológicas** | Colores estructurales ZAVEN, tokens en CSS, componentes accesibles WCAG AA. | **PASS** | Se respeta la jerarquía de color (Asfalto `#111110`/`#171717`, Marfil `#F3EEE5`, Naranja Señal `#F4511E`, Concreto `#777770`) y las directivas de tematización. |

---

## Project Structure

### Documentation (this feature)

```text
specs/004-admin-theme-system/
├── plan.md              # Este plan de implementación
├── research.md          # Fase 0: Decisiones arquitectónicas, mitigación FOUC y sync multi-pestaña
├── data-model.md        # Fase 1: Modelado de ThemeMode, ThemePreference y máquina de estados
├── quickstart.md        # Fase 1: Guía paso a paso de verificación y pruebas automatizadas
├── contracts/           # Fase 1: Contratos formales de la característica
│   ├── theme-api.md         # Contrato TypeScript de theme.ts
│   ├── theme-tokens.md      # Contrato de tokens de diseño semánticos CSS
│   └── theme-component.md   # Contrato del componente ThemeToggle.astro
└── checklists/
    └── requirements.md  # Checklist de calidad de especificación (16/16 aprobado)
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── components/
│   │   ├── admin/
│   │   │   ├── ThemeToggle.astro       # [NUEVO] Componente conmutador accesible de tema
│   │   │   ├── AdminCard.astro         # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminTable.astro        # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminInput.astro        # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminSelect.astro       # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminTextarea.astro     # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminButton.astro       # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminBadge.astro        # [REFACTOR] Consumo de tokens semánticos
│   │   │   ├── AdminAlert.astro        # [REFACTOR] Consumo de tokens semánticos
│   │   │   └── AdminPageHeader.astro   # [REFACTOR] Consumo de tokens semánticos
│   │   ├── EmptyState.astro            # [REFACTOR] Consumo de tokens semánticos
│   │   ├── MetricCard.astro            # [REFACTOR] Consumo de tokens semánticos
│   │   ├── ModalDialog.astro           # [REFACTOR] Consumo de tokens semánticos
│   │   └── Toast.astro                 # [REFACTOR] Consumo de tokens semánticos
│   ├── layouts/
│   │   └── AdminLayout.astro           # [ACTUALIZADO] Script anti-FOUC en <head>, ThemeToggle en cabecera e isologos dinámicos
│   ├── lib/
│   │   └── theme.ts                    # [NUEVO] Módulo cliente TypeScript para resolución, DOM y sync
│   ├── pages/
│   │   └── admin/
│   │       ├── login.astro             # [ACTUALIZADO] Script anti-FOUC, ThemeToggle e isologos dinámicos
│   │       ├── dashboard.astro         # Verificación cromática integral
│   │       ├── products/               # Verificación cromática integral
│   │       ├── collections/            # Verificación cromática integral
│   │       ├── inventory.astro         # Verificación cromática integral
│   │       ├── leads.astro             # Verificación cromática integral
│   │       └── audit.astro             # Verificación cromática integral
│   └── styles/
│       ├── tokens.css                  # [ACTUALIZADO] Arquitectura en 3 capas (primitivas, semánticas y aliases)
│       └── global.css                  # [ACTUALIZADO] Enfoques accesibles, scrollbars y selectores globales
└── tests/
    ├── theme.test.ts                   # [NUEVO] Suite unitaria para lógica de theme.ts
    ├── csv.test.ts                     # Suite existente (regresión)
    ├── sku.test.ts                     # Suite existente (regresión)
    ├── audit.test.ts                   # Suite existente (regresión)
    ├── session.test.ts                 # Suite existente (regresión)
    ├── inventory.test.ts               # Suite existente (regresión)
    └── publish.test.ts                 # Suite existente (regresión)
```

**Structure Decision**: Aplicación web frontend desacoplada dentro de `frontend/`, aprovechando la infraestructura existente de Astro 5 y Vitest, modularizando la lógica en `lib/theme.ts`, los componentes en `components/admin/ThemeToggle.astro` y centralizando los estilos en `styles/tokens.css` y `styles/global.css`.

---

## Complexity Tracking

> *Sin violaciones constitucionales ni desviaciones arquitectónicas. Todas las decisiones se apegan a los principios de simplicidad (KISS) y necesidad estricta (YAGNI).*

| Violación | Por qué es necesaria | Alternativa más simple rechazada porque |
|---|---|---|
| *Ninguna* | N/A | N/A |
