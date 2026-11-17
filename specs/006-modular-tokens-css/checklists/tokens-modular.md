# Requirements Quality Checklist: HU-STYLES-002 - Modularizar tokens.css en módulos por capas del Design System

**Purpose**: Puerta formal de revisión de calidad de requisitos (PR Review Gate) para la modularización de `tokens.css`, arquitectura de capas `@layer(tokens)`, paridad estricta de 156 variables de diseño, conmutación Dark/Light y compuertas de compilación.  
**Created**: 2026-10-28  
**Feature**: [spec.md](../spec.md)  
**Audience**: Technical Reviewer & Front-End Architect (PR Review Gate)  
**Depth**: Gate Formal Pre-Implementación  

**Note**: Esta lista de verificación personalizada fue generada por el comando `/speckit.checklist` con base en el contexto de la funcionalidad, arquitectura de capas CSS y principios constitucionales.  
**Review Ownership**: Esta lista de verificación es un artefacto de calidad de requisitos de propiedad del revisor. Marque un ítem con `[x]` únicamente cuando el revisor determine que el criterio de calidad del requisito ha sido plenamente satisfecho en la documentación.  
**Marker Semantics**: `[x]` significa que el criterio de especificación ha sido revisado y considerado completo, no ambiguo y consistente. NO significa que el código o la implementación técnica estén finalizados.  

---

## 1. Arquitectura de Tokens, Cascada y Orquestador (@layer)

- [x] CHK001 ¿Se define con precisión que `tokens.css` debe actuar exclusivamente como orquestador sin albergar declaraciones directas de custom properties en su cuerpo? [Claridad, Spec §FR-001] [Ref: §FR-001 - Exclusión explícita de custom properties directas limitando el archivo a @import en @layer(tokens)]
- [x] CHK002 ¿Está cuantificado con una métrica numérica objetiva el tamaño máximo permitido para el orquestador `tokens.css` (< 25 líneas) tras el refactor? [Medibilidad, Spec §FR-002, Spec §SC-001] [Ref: §FR-002 / §SC-001 - Métrica cuantitativa de extensión máxima de 25 líneas tras reducción superior al 85%]
- [x] CHK003 ¿Se especifica la integración explícita de las importaciones dentro de la capa nativa `@layer(tokens)` para preservar la armonía con la cascada global de estilos? [Consistencia, Spec §FR-009, Spec §Edge Cases] [Ref: §FR-009 / §Edge Cases - Integración obligatoria de importaciones dentro de @layer(tokens) para armonía con global.css]
- [x] CHK004 ¿Está documentado el orden secuencial estricto de importación de módulos (`_primitives.css` -> `_semantic-dark.css` -> `_semantic-light.css` -> `_aliases.css`) para garantizar la resolución correcta de dependencias en cascada? [Consistencia, Spec §FR-008, Spec §Edge Cases] [Ref: §FR-008 / §Edge Cases - Secuencia estricta de importación de primitivas, dark, light y aliases para resolución en cascada]

---

## 2. Modularización Estructural y Separación por Capas del Design System

- [x] CHK005 ¿Se especifica la creación obligatoria del subdirectorio dedicado `frontend/src/styles/tokens/` para alojar los módulos desacoplados? [Completitud, Spec §FR-003] [Ref: §FR-003 - Requisito formal de creación del directorio frontend/src/styles/tokens/]
- [x] CHK006 ¿Están exhaustivamente inventariados los cuatro submódulos parciales (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`) con su prefijo guión bajo? [Completitud, Spec §FR-004 a §FR-007, Spec §Assumptions AS-004] [Ref: §FR-004 a §FR-007 / §Edge Cases - Inventario unívoco de los 4 archivos parciales con prefijo guion bajo]
- [x] CHK007 ¿Se delimitan con precisión los contenidos de la Capa 1 en `_primitives.css` abarcando paletas de identidad, tipografía, radios, accesibilidad, espaciado, sombras y transiciones bajo el selector `:root`? [Claridad, Spec §FR-004] [Ref: §FR-004 - Desglose exhaustivo de las 8 categorías invariables de Capa 1 bajo el selector :root]
- [x] CHK008 ¿Se definen los contenidos de la Capa 2 para Dark Mode en `_semantic-dark.css` asignando roles semánticos de superficies, textos, bordes, acciones y estados bajo `:root, [data-theme="dark"]` con `color-scheme: dark;`? [Completitud, Spec §FR-005] [Ref: §FR-005 - Roles semánticos de modo oscuro y color-scheme: dark bajo :root, [data-theme="dark"]]
- [x] CHK009 ¿Se definen los contenidos de la Capa 2 para Light Mode en `_semantic-light.css` adaptando los roles semánticos de superficies, textos, bordes, acciones y estados bajo `[data-theme="light"]` con `color-scheme: light;`? [Completitud, Spec §FR-006] [Ref: §FR-006 - Adaptación de roles semánticos de modo claro y color-scheme: light bajo [data-theme="light"]]
- [x] CHK010 ¿Se especifica el confinamiento de la Capa 3 de aliases de retrocompatibilidad e históricos en `_aliases.css` bajo el selector `:root`? [Completitud, Spec §FR-007] [Ref: §FR-007 - Confinamiento de aliases de compatibilidad e históricos en _aliases.css bajo :root]

---

## 3. Integridad Cuantitativa y Cualitativa de Custom Properties (156 Variables)

- [x] CHK011 ¿Está formalmente establecida con una métrica exacta la paridad del 100% en las 156 declaraciones de propiedades CSS personalizadas entre el archivo original y los cuatro módulos? [Medibilidad, Spec §FR-010, Spec §SC-002] [Ref: §FR-010 / §SC-002 - Paridad cuantitativa y cualitativa del 100% fijada en exactamente 156 propiedades declaradas]
- [x] CHK012 ¿Se desglosa cuantitativamente la distribución esperada de propiedades por módulo (80 primitivas, 30 semánticos oscuros, 30 semánticos claros y 16 aliases)? [Claridad, Spec §User Story 2.1, Spec §SC-002] [Ref: §User Story 2.1 / §SC-002 - Distribución numérica por módulo: 80 primitivas, 30 dark, 30 light y 16 aliases]
- [x] CHK013 ¿Existe una prohibición explícita de renombrar, eliminar o modificar los valores asignados a cualquiera de las variables CSS existentes? [Consistencia, Spec §FR-010] [Ref: §FR-010 - Prohibición estricta de renombrar, eliminar o alterar valores de custom properties]
- [x] CHK014 ¿Se define un procedimiento o criterio objetivo de verificación automatizada (conteo/grep/diff) para certificar la ausencia de pérdida de variables? [Medibilidad, Spec §User Story 2, Spec §Assumptions AS-005] [Ref: §User Story 2 / §AS-005 - Validación objetiva mediante auditoría automatizada y análisis textual de paridad]

---

## 4. Tematización Dinámica (Dark/Light Mode) y Desacoplamiento de Scripts

- [x] CHK015 ¿Se especifica la preservación intacta de los selectores de tema `:root, [data-theme="dark"]` y `[data-theme="light"]` para no alterar el acoplamiento con el DOM? [Consistencia, Spec §FR-005, Spec §FR-006, Spec §User Story 3] [Ref: §FR-005 / §FR-006 / §User Story 3 - Preservación estricta de selectores :root, [data-theme="dark"] y [data-theme="light"]]
- [x] CHK016 ¿Está explícitamente prohibida la alteración de scripts y componentes de cliente encargados de la inicialización y persistencia del tema (`theme-init.js`, `ThemeToggle.astro`)? [Completitud, Spec §FR-011, Spec §SC-004] [Ref: §FR-011 / §SC-004 - Prohibición explícita de alterar scripts theme-init.js y ThemeToggle.astro]
- [x] CHK017 ¿Se cubren los requisitos para evitar destellos de tema incorrecto (*FOUC*) al cargar la aplicación en modo claro? [Cobertura, Spec §User Story 3.3] [Ref: §User Story 3 (3.3) - Cobertura de prevención de destellos transitorios (FOUC) en recargas con tema claro]
- [x] CHK018 ¿Se define el criterio de cero regresiones visuales o de contraste cromático en las pantallas del panel administrativo (`/admin/dashboard`, `/admin/login`, `/admin/products`) garantizando el cumplimiento WCAG 2.1 AA? [Medibilidad, Spec §SC-003, Spec §User Story 3.1] [Ref: §SC-003 / §User Story 3.1 - Métrica de cero regresiones visuales y 100% cumplimiento de contraste WCAG 2.1 AA]

---

## 5. Retrocompatibilidad, Aliases Históricos y Contrato Canónico

- [x] CHK019 ¿Se especifica la continuidad operativa de los aliases de retrocompatibilidad para que componentes existentes sigan resolviendo variables sin fallos? [Cobertura, Spec §FR-007, Spec §User Story 2.3] [Ref: §FR-007 / §User Story 2.3 - Requisito de resolución transparente y continua de aliases históricos y de compatibilidad]
- [x] CHK020 ¿Se exige la sincronización y fidelidad estricta entre la nueva estructura modular de tokens y el contrato canónico `contracts/theme-tokens.md`? [Consistencia, Spec §FR-012] [Ref: §FR-012 - Obligación de mantener el contrato canónico theme-tokens.md 100% alineado con los módulos]
- [x] CHK021 ¿Se define la convención arquitectónica que prohíbe a componentes individuales importar directamente los submódulos parciales `_*.css` en lugar del orquestador común? [Claridad, Spec §Edge Cases, Spec §Assumptions AS-004] [Ref: §Edge Cases - Regla arquitectónica que prohíbe importaciones directas de parciales _*.css exigiendo tokens.css]

---

## 6. Casos Borde, Prevención de Regresiones y Quality Gates de Build

- [x] CHK022 ¿Se contempla el comportamiento de empaquetado de Vite/Astro para garantizar la correcta deduplicación y resolución de `@import` anidados en `@layer(tokens)` sin reglas redundantes? [Casos Borde, Spec §Edge Cases, Spec §AS-001] [Ref: §Edge Cases / §AS-001 - Compatibilidad explícita de Vite/Astro para deduplicación y resolución anidada de @layer]
- [x] CHK023 ¿Se contempla la extensibilidad futura del sistema para añadir nuevas colecciones o temas temáticos (drops) sin modificar los módulos existentes? [Casos Borde, Spec §Edge Cases, Spec §AS-004] [Ref: §Edge Cases / §AS-004 - Mecanismo de extensión para paletas adicionales o drops mediante submódulos aislados]
- [x] CHK024 ¿Están definidas como compuertas de calidad obligatorias la ejecución sin errores ni advertencias de `astro check` y `npm run build`? [Completitud, Constitución II, Spec §FR-013, Spec §SC-005] [Ref: §FR-013 / §SC-005 - Compuertas formales fijadas en cero errores y cero advertencias en astro check y npm run build]

---

## Notes

- Marque los ítems con `[x]` únicamente después de que la revisión confirme que el criterio de calidad del requisito está satisfecho en la documentación.
- Deje los ítems sin marcar (`[ ]`) mientras requieran clarificación, corrección o evaluación por parte del revisor.
- `/speckit-implement` lee el estado de las casillas de verificación como una compuerta de paso (*gate*) y no debe modificar los marcadores automáticamente.
