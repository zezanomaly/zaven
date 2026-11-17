# Requirements Quality Checklist: HU-STYLES-001 - Modularizar global.css hacia una arquitectura CSS por capas

**Purpose**: Puerta formal de revisión de calidad de requisitos (PR Quality Gate) para la modularización de `global.css`, arquitectura de capas `@layer`, preservación visual en temas Light/Dark, accesibilidad WCAG AA y compuertas de compilación.  
**Created**: 2026-10-28  
**Feature**: [spec.md](../spec.md)  
**Audience**: Technical Reviewer & Front-End Architect (PR Review Gate)  
**Depth**: Formal Pre-Implementation Quality Gate  

**Note**: Esta lista de verificación personalizada fue generada por el comando `/speckit.checklist` con base en el contexto de la funcionalidad, arquitectura de capas CSS y principios constitucionales.  
**Review Ownership**: Esta lista de verificación es un artefacto de calidad de requisitos de propiedad del revisor. Marque un ítem con `[x]` únicamente cuando el revisor determine que el criterio de calidad del requisito ha sido plenamente satisfecho en la documentación.  
**Marker Semantics**: `[x]` significa que el criterio de especificación ha sido revisado y considerado completo, no ambiguo y consistente. NO significa que el código o la implementación técnica estén finalizados.  

---

## 1. Arquitectura de Capas CSS (@layer), Cascada y Orquestación

- [x] CHK001 ¿Está la jerarquía de precedencia de `@layer` explícitamente ordenada y documentada para evitar colisiones de especificidad entre reseteo, tokens, tipografía, componentes y utilidades? [Claridad, Spec §FR-003] [Ref: §FR-003 / §Key Entities - Orden explícito reset, base, tokens, typography, components, utilities, overrides documentado en cascada]
- [x] CHK002 ¿Se definen con precisión los límites de contenido de `global.css` exigiendo que funcione únicamente como orquestador sin contener selectores o reglas directas? [Completitud, Spec §FR-001, Spec §FR-002] [Ref: §FR-001 - Exclusión explícita de selectores directos limitando global.css a @layer, fuentes y @import]
- [x] CHK003 ¿Está cuantificado con una métrica numérica objetiva el tamaño máximo permitido para `global.css` (< 80 líneas) tras el refactor? [Medibilidad, Spec §FR-002, Spec §SC-001] [Ref: §FR-002 / §SC-001 - Métrica cuantitativa fijada en menos de 80 líneas tras reducción del 75%]
- [x] CHK004 ¿Se documenta de forma unívoca la capa de reserva `overrides` dentro del orden de capas para gestionar excepciones controladas sin recurrir a `!important`? [Claridad, Spec §FR-003, Spec §Edge Cases] [Ref: §Edge Cases / §FR-003 - Capa overrides definida con mayor precedencia que components para excepciones sin !important]

---

## 2. Modularización Estructural y Separación de Responsabilidades

- [x] CHK005 ¿Están exhaustivamente inventariados todos los archivos de destino dentro de `base/`, `typography/`, `components/` y `utilities/` sin dejar reglas huérfanas? [Completitud, Spec §FR-004, Spec §FR-005, Spec §FR-006, Spec §FR-007, Spec §FR-008] [Ref: §FR-004 a §FR-008 - Inventario completo de los 12 archivos distribuidos en las 4 carpetas destino]
- [x] CHK006 ¿Se especifica la asignación exacta de cada componente existente (`.btn`, `.form-*`, `.admin-card`, `.data-table`, `.badge`, `.alert`, `dialog`) a su archivo modular correspondiente? [Completitud, Spec §FR-007] [Ref: §FR-007 - Mapeo selector por selector para cada uno de los 7 módulos de componentes]
- [x] CHK007 ¿Se definen las responsabilidades de separación entre reseteo universal, enfoque accesible y preferencias de movimiento dentro de la carpeta `base/`? [Consistencia, Spec §FR-005] [Ref: §FR-005 / §Key Entities - Separación explícita de reset (*, html, body), focus (:focus-visible) y a11y (reduced-motion)]
- [x] CHK008 ¿Está explícitamente especificado el aislamiento de la animación `@keyframes skeletonPulse` junto a su clase `.skeleton` en el submódulo de utilidades? [Claridad, Spec §FR-008] [Ref: §FR-008 - Aislamiento explícito de .skeleton y @keyframes skeletonPulse en utilities/loaders.css]

---

## 3. Delimitación entre Estilos Globales y Estilos Encapsulados (Scoped vs Global)

- [x] CHK009 ¿Están definidos los criterios de exclusión que diferencian una regla de estilo global reutilizable de una regla que debe encapsularse en `<style scoped>` dentro de componentes `.astro`? [Claridad, Spec §User Story 1, Spec §Assumptions AS-003] [Ref: §FR-001 / §Assumptions AS-003 - Criterio formal de exclusión delimitando reglas locales a <style scoped> y transversales a global]
- [x] CHK010 ¿Se especifica que la precedencia de los estilos encapsulados en componentes `.astro` prevalezca de forma natural sobre la capa de componentes globales sin generar especificidades forzadas? [Consistencia, Spec §Edge Cases] [Ref: §Edge Cases - Estilos locales en <style> de .astro tienen mayor precedencia de cascada que components sin !important]
- [x] CHK011 ¿Está documentado si componentes o layouts específicos requieren o no modificaciones en sus directivas de importación de estilos globales? [Completitud, Spec §Assumptions AS-001, Spec §FR-001] [Ref: §Assumptions AS-001 - Confirmación explícita de que layouts y componentes mantienen sus rutas de import sin modificaciones]

---

## 4. Preservación Visual, Paridad Cromática e Inmutabilidad de Tokens

- [x] CHK012 ¿Se establece con un criterio medible del 100% la paridad visual y ausencia de regresiones en las vistas administrativas (`dashboard`, `login`, `products`) en Dark Mode y Light Mode? [Medibilidad, Spec §User Story 2, Spec §SC-002] [Ref: §SC-002 / §User Story 2 - Criterio medible fijado en 100% de paridad visual para dashboard, login y products en Dark y Light Mode]
- [x] CHK013 ¿Está explícitamente prohibida la introducción de valores cromáticos hexadecimales arbitrarios nuevos en los archivos de estilos migrados? [Consistencia, Constitución III, Spec §FR-010, Spec §SC-005] [Ref: §FR-010 / §SC-005 - Prohibición estricta de nuevos valores hexadecimales y meta de 0 fijada en criterios de éxito]
- [x] CHK014 ¿Se documenta la inmutabilidad absoluta de `tokens.css` y de la lógica de conmutación de temas en tiempo de ejecución? [Consistencia, Spec §FR-009] [Ref: §FR-009 - Inmutabilidad obligatoria de tokens.css, variables semánticas y lógica de conmutación de temas]
- [x] CHK015 ¿Están cubiertos los requisitos de preservación para todos los estados interactivos (*hover*, *focus*, *active*, *disabled*) de botones, enlaces y campos de formulario? [Cobertura, Spec §User Story 2.3] [Ref: §User Story 2 (2.3) / §User Story 3 (3.1) - Cobertura explícita de estados hover, active, disabled y focus-visible en controles]

---

## 5. Accesibilidad Universal, Enfoque Visible y Reducción de Movimiento

- [x] CHK016 ¿Están definidos los requisitos cuantitativos del indicador `:focus-visible` (grosor de contorno de 2px y desfase de 2px con token `--color-focus`) bajo la norma WCAG 2.1 AA? [Claridad, Spec §User Story 3.1, Spec §SC-003] [Ref: §User Story 3.1 / §SC-003 - Requisitos cuantitativos de contorno de 2px, separación de 2px y token --color-focus bajo WCAG AA]
- [x] CHK017 ¿Se especifica de forma no ambigua el comportamiento de anulación temporal (0.01ms) de animaciones y transiciones ante la consulta de medios `prefers-reduced-motion: reduce`? [Completitud, Spec §User Story 3.2, Spec §SC-003] [Ref: §User Story 3.2 - Umbral temporal cuantitativo de 0.01ms y desplazamiento inmediato ante prefers-reduced-motion]
- [x] CHK018 ¿Se establece la preservación de las dimensiones mínimas de área táctil (`--min-touch-target`) para botones y campos interactivos? [Accesibilidad, Spec §FR-007, Spec §SC-003] [Ref: §FR-007 / §SC-003 - Retención obligatoria de var(--min-touch-target) en .btn y controles interactivos bajo WCAG 2.1 AA]

---

## 6. Quality Gates de Compilación, Empaquetado y No Regresión

- [x] CHK019 ¿Se definen como compuertas de calidad obligatorias la ejecución sin errores ni advertencias de `astro check` y `npm run build` tras la modularización? [Completitud, Constitución II, Spec §FR-011, Spec §SC-004] [Ref: §FR-011 / §SC-004 - Compuertas obligatorias fijadas en 0 errores y 0 advertencias para astro check y npm run build]
- [x] CHK020 ¿Está especificado el comportamiento de resolución de `@import` anidados dentro de hojas de estilo procesadas por Vite/Astro para evitar importaciones duplicadas en producción? [Casos Borde, Spec §Edge Cases, Spec §AS-002] [Ref: §Edge Cases - Deduplicación automática de @import en build de Vite/Astro para prevenir reglas redundantes]
- [x] CHK021 ¿Se define la estrategia de migración incremental para mitigar riesgos en componentes críticos antes de mover la totalidad del archivo? [Resiliencia, Spec §Assumptions, Spec §User Story 1] [Ref: §Assumptions AS-005 - Estrategia escalonada iniciando por módulos buttons, forms y tables para mitigar riesgos]

---

## Notes

- Marque los ítems con `[x]` únicamente después de que la revisión confirme que el criterio de calidad del requisito está satisfecho.
- Deje los ítems sin marcar (`[ ]`) mientras requieran clarificación, corrección o evaluación por parte del revisor.
- `/speckit.implement` lee el estado de las casillas de verificación como una compuerta de paso (*gate*) y no debe modificar los marcadores automáticamente.
- Los ítems están numerados secuencialmente (CHK001-CHK021) para facilitar su auditoría y referencia en revisiones de código.
