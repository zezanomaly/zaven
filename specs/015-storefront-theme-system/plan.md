# Implementation Plan: Sistema de Temas Claro y Oscuro para el Storefront

**Branch**: `015-storefront-theme-system` | **Date**: 2026-10-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-storefront-theme-system/spec.md`

---

## Summary

Implementar un sistema integral, profesional y accesible de doble tema (**Dark Mode** y **Light Mode**) en el Storefront de ZAVEN, siguiendo la misma arquitectura probada en el Sitio Administrador. El enfoque técnico se fundamenta en:

1. **Reutilización del Controlador Centralizado de Temas (`theme.ts`)**: Centraliza la resolución jerárquica (preferencia guardada > sistema operativo > fallback oscuro ZAVEN), la conmutación atómica del DOM (atributos `data-theme` y `color-scheme`), la tolerancia total a `SecurityError` en modo privado estricto y la sincronización reactiva multi-pestaña en tiempo real vía el evento `storage`.
2. **Prevención Temprana de FOUC (*Zero FOUC*)**: Inserción de un script síncrono `is:inline` en el `<head>` de `PublicLayout.astro` que aplica el tema en < 1 ms antes del renderizado del DOM o carga de estilos, garantizando 0 ms de parpadeo perceptible en cualquier recarga.
3. **Componente Accesible `ThemeToggle.astro` para el Storefront**: Control conmutador de tema con área táctil accesible (≥ 44x44 px), iconos SVG integrados (sol/luna) con visibilidad puramente CSS a 0 ms, ubicado en la barra de navegación superior (`Header.astro`), en el cajón de menú móvil y en el pie de página (`Footer.astro`).
4. **Erradicación de Colores Hardcodeados y Mapeo Semántico de 5 Niveles**: Refactorización de los ~212 valores primitivos fijos y colores hexadecimales en los componentes y páginas públicas para canalizarlos a través de los tokens dinámicos (`--color-canvas-base`, `--color-canvas-subtle`, `--color-surface-card`, `--color-surface-sunken`, `--color-surface-overlay`, `--color-text-primary`, `--color-text-secondary`, `--color-border-subtle`, `--color-action`, etc.), respetando la jerarquía de elevación de superficies y prohibiendo terminantemente la duplicación de plantillas o componentes Astro.
5. **Accesibilidad WCAG 2.2 Nivel AA y Retroalimentación Multimodal**: Certificación de contrastes (≥ 4.5:1 texto, ≥ 3:1 componentes y foco visible), soporte de estado deshabilitado (`disabled`), adaptación de isologos (positivo/negativo) y retroalimentación multimodal (color + icono + texto explicativo) en formularios y alertas.

---

## Technical Context

**Language/Version**: TypeScript 5.6.3 / Node.js 18+ / CSS3 (Custom Properties & `@layer`)  
**Primary Dependencies**: Astro 5.0.0, Vitest 2.1.3, `@astrojs/check` 0.9.4  
**Storage**: Client-side `localStorage` (clave canónica unificada `zaven_theme`), con degradación segura a memoria ante directivas de modo incógnito  
**Testing**: Vitest (`npm --prefix frontend test`) con pruebas unitarias para conmutación de temas, persistencia y eventos en el Storefront  
**Target Platform**: Navegadores web modernos estándar (Chrome, Edge, Firefox, Safari) en escritorio y dispositivos móviles  
**Project Type**: Web Application Frontend (Astro SSG/SSR + TypeScript)  
**Performance Goals**: Conmutación instantánea a 0 ms (< 16 ms de procesamiento DOM), 0 ms de parpadeo visible (*Zero FOUC*), sincronización multi-pestaña < 50 ms  
**Constraints**: Accesibilidad WCAG 2.2 AA (contraste mínimo 4.5:1 texto normal, 3:1 texto grande e interactivos), prohibición de duplicar componentes para temas, cero alteraciones en el Sitio Administrador  
**Scale/Scope**: 10 rutas públicas del catálogo y páginas estáticas, 12 componentes interactivos del Storefront (`Header`, `Footer`, `Hero`, `ProductCard`, `CatalogFilter`, `LeadCaptureForm`, `VariantSelector`, etc.)  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requerimiento / Restricción | Estado | Justificación / Evidencia |
|---|---|---|---|
| **I. Integridad de Base de Datos** | Sin lógica sensible en frontend; inventario y reglas en motor. | **PASS** | Característica 100% de presentación en cliente. No realiza mutaciones en base de datos ni altera inventario. |
| **II. Test-First & Evidence** | Desarrollo guiado por pruebas (TDD) y verificación empírica. | **PASS** | Se incorpora suite de pruebas con Vitest en `frontend/src/tests/storefront-theme.test.ts`, asegurando el 100% de aprobación junto a las suites existentes (138 pruebas verdes). |
| **III. Clean Code & SOLID** | Simplicidad, arquitectura CSS modular por capas (`@layer`), sin duplicación de componentes. | **PASS** | Conmutación gobernada por tokens dinámicos en `styles/tokens/` y el atributo raíz `data-theme`. Se prohíbe explícitamente duplicar componentes o vistas para Light/Dark Mode (FR-015). |
| **IV. Seguridad y Privacidad** | Cero secretos en repositorios, cumplimiento de Ley 1581 y aislamiento de datos. | **PASS** | No se tocan credenciales ni variables de entorno; `localStorage` únicamente persiste la preferencia pública `'dark'` o `'light'`. |
| **V. PostgreSQL y Conectividad** | Centralización de conexiones y migraciones SQL. | **N/A** | Módulo de cliente puro; no requiere migraciones ni endpoints backend. |
| **Restricciones Tecnológicas** | Colores estructurales ZAVEN (Asfalto, Marfil, Naranja Señal, Concreto), accesibilidad WCAG AA. | **PASS** | Uso estricto de la paleta oficial canalizada por tokens semánticos dinámicos y ratios de contraste certificados (FR-009, FR-014). |

---

## Project Structure

### Documentation (this feature)

```text
specs/015-storefront-theme-system/
├── plan.md              # Este plan de implementación (/speckit-plan)
├── research.md          # Fase 0: Decisiones técnicas, mitigación FOUC y mapeo semántico
├── data-model.md        # Fase 1: Entidades ThemeMode, ThemePreference, jerarquía de 5 niveles
├── quickstart.md        # Fase 1: Guía de ejecución, validación manual y suites de prueba
├── contracts/           # Fase 1: Contratos formales de la característica
│   ├── theme-api.md             # Contrato de la API cliente TypeScript (theme.ts)
│   ├── theme-tokens-map.md      # Contrato de tokens semánticos y reglas de contraste
│   └── theme-toggle-component.md # Contrato de props y accesibilidad de ThemeToggle.astro
└── checklists/
    ├── requirements.md  # Checklist de calidad de especificación (16/16 aprobado)
    └── theme-system.md  # Checklist formal de requisitos auditado (23/25 aprobado, 0 bloqueantes)
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── components/
│   │   ├── public/
│   │   │   ├── ThemeToggle.astro        # [NUEVO] Componente conmutador accesible del Storefront
│   │   │   ├── Header.astro             # [ACTUALIZADO] Integración de ThemeToggle e isologos dinámicos
│   │   │   ├── Footer.astro             # [ACTUALIZADO] Integración de ThemeToggle secundario e isologos
│   │   │   ├── Hero.astro               # [REFACTOR] Eliminación de hex/primitivas fijas -> tokens semánticos
│   │   │   ├── ProductCard.astro        # [REFACTOR] Eliminación de hex/primitivas fijas -> tokens semánticos
│   │   │   ├── CatalogFilter.astro      # [REFACTOR] Eliminación de hex/primitivas fijas -> tokens semánticos
│   │   │   ├── DropGallery.astro        # [REFACTOR] Eliminación de hex/primitivas fijas -> tokens semánticos
│   │   │   ├── AnatomyPillars.astro     # [REFACTOR] Eliminación de hex/primitivas fijas -> tokens semánticos
│   │   │   ├── LeadCaptureForm.astro    # [REFACTOR] Tokens de input, helper text, alertas multimodales
│   │   │   ├── UpcomingCollectionCard.astro # [REFACTOR] Tokens semánticos de elevación
│   │   │   ├── VariantSelector.astro    # [REFACTOR] Tokens semánticos y estado disabled accesible
│   │   │   ├── SizeChartModal.astro     # [REFACTOR] Superficie de superposición y backdrop atenuado
│   │   │   └── ArtZoomModal.astro       # [REFACTOR] Superficie de superposición y controles contrastados
│   ├── layouts/
│   │   └── PublicLayout.astro           # [ACTUALIZADO] Script anti-FOUC en <head>, sync reactiva multi-pestaña
│   ├── lib/
│   │   └── theme.ts                     # [REUTILIZADO] Controlador universal de temas cliente
│   ├── pages/
│   │   ├── index.astro                  # [REFACTOR] Consumo de tokens semánticos
│   │   ├── colecciones/index.astro      # [REFACTOR] Consumo de tokens semánticos
│   │   ├── productos/[slug].astro       # [REFACTOR] Consumo de tokens semánticos
│   │   ├── nosotros.astro               # [REFACTOR] Consumo de tokens semánticos
│   │   ├── contacto.astro               # [REFACTOR] Consumo de tokens semánticos
│   │   ├── preguntas-frecuentes.astro   # [REFACTOR] Consumo de tokens semánticos
│   │   ├── politica-de-privacidad.astro # [REFACTOR] Consumo de tokens semánticos
│   │   ├── terminos-y-condiciones.astro # [REFACTOR] Consumo de tokens semánticos
│   │   ├── confirmar.astro              # [REFACTOR] Consumo de tokens semánticos
│   │   └── 404.astro                    # [REFACTOR] Consumo de tokens semánticos
│   └── tests/
│       └── storefront-theme.test.ts     # [NUEVO] Suite Vitest para tematización pública y no regresión
```

**Structure Decision**: Se adopta la estructura existente de frontend Astro de ZAVEN, reutilizando el módulo universal `lib/theme.ts`, creando un componente público `ThemeToggle.astro` y desacoplando los estilos mediante los tokens semánticos de `styles/tokens/`, preservando la separación estricta entre el panel administrativo y la tienda pública.

---

## Complexity Tracking

> **No se detectan violaciones a la Constitución ni a las directivas de arquitectura.**

| Dimensión | Enfoque Seleccionado | Justificación de Simplicidad |
|---|---|---|
| **Mecanismo de Conmutación** | CSS puro con `[data-theme]` y variables semánticas | Evita la sobrecarga de repintado y elimina completamente la necesidad de frameworks o temas duplicados. |
| **Persistencia** | `localStorage` nativo con captura de `SecurityError` | Cero dependencias externas; degradación elegante en navegadores con directivas de privacidad estrictas. |
| **Prevención FOUC** | Script síncrono `is:inline` en `<head>` | < 1 ms de tiempo de ejecución; no introduce dependencias de empaquetado ni librerías externas. |
