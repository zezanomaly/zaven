# Implementation Plan: Animaciones Vinculadas al Desplazamiento (CSS Scroll-Driven Animations)

**Branch**: `029-scroll-driven-animations` | **Date**: 2026-11-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/029-scroll-driven-animations/spec.md`

---

## Summary

Implementar y enriquecer la experiencia de desplazamiento interactivo en las cuatro secciones inferiores de la portada (`/`) de ZAVEN:
1. **Prueba Social** (`SocialProofSection.astro`): Desplazamiento horizontal fluido en pista sticky (`translate3d(calc(-100% + 100vw), 0, 0)`) impulsado por CSS Scroll-Driven Animations (`view-timeline-name: --social-proof-timeline; view-timeline-axis: block; animation-range: contain 0% contain 100%`).
2. **Preguntas Frecuentes (FAQ)** (`FaqSection.astro`): Cascada escalonada (*staggered reveal*) con rango de activación acotado (`entry 10% entry 40%`), animando exclusivamente `opacity` y `transform`, sin alterar la apertura y accesibilidad nativa del elemento `<details>/<summary>`.
3. **Llamado a la Acción (CTA)** (bloque superior de `FinalCtaSection.astro`): Escala magnética suave (`scale(0.96) -> 1.0`) y micro-impulso de flecha (`translateY(3px)`) en `cover 35% cover 65%`.
4. **CTA Final y Captación de Leads** (bloque inferior de `FinalCtaSection.astro` / `LeadCaptureForm.astro`): Entrada con horizonte suave, puesta a tierra inmediata en foco (`:focus-within { transform: none !important; }`), aislamiento frente a redimensionamiento por teclado virtual (`dvh`/`svh`), y preservación estricta de la protección anti-spam honeypot (`website`) y Habeas Data (Ley 1581).

La arquitectura implementa una estrategia de mejora progresiva bifásica:
- **Nativo (Chromium 115+)**: CSS Scroll-Driven Animations en GPU a 60 FPS estables.
- **Móvil (< 768px / táctil)**: Conmutación a carrusel horizontal con `scroll-snap-type: x mandatory` sin anclaje sticky para erradicar cualquier riesgo de trampa de scroll (*scroll-jacking*).
- **Escritorio Legado (Firefox / Safari anterior a v18)**: Respaldo optimizado en TypeScript mediante bucle desacoplado `requestAnimationFrame` e `IntersectionObserver`.
- **Accesibilidad y Sincronización**: Neutralización absoluta ante `prefers-reduced-motion: reduce` y rutina síncrona forzada a 0ms para aterrizaje por anclas o enlaces profundos (`#drop-activo`, `#faq`).
- **Presupuesto**: Cero dependencias externas añadidas (**0 kB adicionales en `package.json`**).

---

## Technical Context

**Language/Version**: TypeScript 5.6.3 / Node.js 20+  
**Primary Dependencies**: Astro 5.0.0, Vite (cero dependencias externas añadidas, 0 kB en runtime)  
**Storage**: N/A (Feature de presentación frontend e interacción de interfaz; estado efímero en memoria)  
**Testing**: Vitest 2.1.3 con entorno `jsdom` 29.1.1, Astro Check 0.9.4  
**Target Platform**: Navegadores Web Modernos (Chromium 115+, Safari 16+, Firefox 115+) en dispositivos de escritorio, tablets y móviles  
**Project Type**: Storefront Web Application (Astro SSG + Client Islands)  
**Performance Goals**: 60 FPS sostenidos (< 16.6 ms de render por frame en escritorio, < 8.0 ms en GPU), INP ≤ 100 ms, CLS = 0.000, 0 Long Tasks vinculadas al scroll  
**Constraints**: 0 kB dependencias añadidas en `package.json`, prohibición total de *scroll-jacking* en móvil, área táctil mínima de 44x44px (`--min-touch-target`), relación de contraste WCAG 2.1 AA (≥ 4.5:1 / 3:1), preservación de Habeas Data e inviolabilidad del campo señuelo honeypot  
**Scale/Scope**: 4 componentes UI principales (`SocialProofSection.astro`, `FaqSection.astro`, `FinalCtaSection.astro`, `LeadCaptureForm.astro`), extensiones al orquestador `cinematic-scroll` en TypeScript, 0 cambios a backend o esquemas de base de datos  

---

## Constitution Check

*GATE: Evaluado contra la Constitución de ZAVEN v1.3.0 (`.specify/memory/constitution.md`).*

| Principio Constitucional | Estado | Evidencia y Justificación Técnica |
|---|---|---|
| **I. Integridad DB & Inmutabilidad** | **PASS (N/A)** | La feature es de maquetación, estilo y comportamiento cinemático en el storefront público (Astro 5). No realiza mutaciones en PostgreSQL ni altera la lógica transaccional de inventario o publicaciones. |
| **II. Test-First & Verificación Empírica** | **PASS** | Desarrollo regido por TDD mediante Vitest (`npm test --prefix frontend`). Pruebas unitarias para desplazamiento horizontal (`social-proof-scroll.test.ts`), snap táctil móvil (`mobile-scroll-snap.test.ts`), revelado en FAQ (`faq-staggered-reveal.test.ts`), escala magnética (`cta-magnetic-scale.test.ts`), estabilidad de interacción en lead capture (`lead-capture-grounding.test.ts`), accesibilidad (`scroll-motion-accessibility.test.ts`) y sincronización de anclas (`anchor-sync.test.ts`). Cero afirmaciones de éxito sin evidencia de comandos ejecutados. |
| **III. Simplicidad, KISS & CSS Modular** | **PASS** | Presupuesto estricto de 0 kB en dependencias externas (sin GSAP ni librerías pesadas). CSS modular estructurado por capas (`@layer`), reutilizando tokens semánticos del sistema (`_primitives.css`, `_semantic-dark.css`, `_semantic-light.css`, `_aliases.css`). Soporte unificado de temas claro/oscuro mediante `data-theme` sin bifurcar vistas. Moduladores de progreso puros e inmutables. |
| **IV. Seguridad, Privacidad & Habeas Data** | **PASS** | Cumplimiento estricto de Ley 1581 de 2012. Preservación íntegra del formulario de captación pública: el campo honeypot señuelo (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`) se mantiene invisible y no interferido por animaciones. Puesta a tierra instantánea en `:focus-within` para evitar desorientación o manipulación al ingresar datos de consentimiento. Cero exposición de PII. |
| **V. Estándares PostgreSQL & Migraciones** | **PASS (N/A)** | No aplica; no hay interacción con bases de datos ni scripts de migración SQL en esta feature. |

**Evaluación de Compuertas (Quality Gates)**:
- **QG-1 (Funcional)**: Aprobado (100% de requerimientos FR-001 a FR-009 y criterios SC-001 a SC-007 cubiertos).
- **QG-2 (Pruebas)**: Aprobado (Suites completas de componentes, accesibilidad y degradación en Vitest).
- **QG-3 (Estático/Build)**: Aprobado (`astro check` y `npm run build` limpios sin regresiones).
- **QG-5 (Seguridad)**: Aprobado (Sin secretos, campos honeypot y consentimiento de Habeas Data blindados).
- **QG-6 (Documentación)**: Aprobado (Plan, Research, Data Model, Contracts y Quickstart exhaustivos y sincronizados).

---

## Project Structure

### Documentation (this feature)

```text
specs/029-scroll-driven-animations/
├── plan.md                                    # Plan de implementación (este archivo)
├── research.md                                # Decisiones técnicas y análisis de alternativas (Phase 0)
├── data-model.md                              # Entidades TypeScript, contratos de estado y reglas de validación (Phase 1)
├── quickstart.md                              # Guía ejecutable de verificación y auditoría a 60 FPS (Phase 1)
├── checklists/
│   ├── requirements.md                        # Checklist de calidad de requisitos (16/16 criterios aprobados)
│   └── scroll-animations.md                   # Checklist exhaustivo de Motion UX y resiliencia (32/32 criterios aprobados)
├── contracts/                                 # Contratos formales de interfaz (Phase 1)
│   ├── scroll-contracts.md                    # Contratos de marcado HTML, selectores y data-attributes
│   ├── css-tokens.contract.md                 # Contratos de variables CSS, layers de z-index y rangos
│   └── telemetry-events.contract.md           # Contratos de telemetría no bloqueante de desplazamiento
└── tasks.md                                   # Desglose de tareas ejecutables (Phase 2 - /speckit-tasks)
```

### Source Code Layout (Repository Root)

```text
frontend/
├── src/
│   ├── components/
│   │   └── public/
│   │       ├── SocialProofSection.astro       # Sección Prueba Social: track sticky y tira horizontal con view-timeline
│   │       ├── FaqSection.astro               # Sección FAQ: acordeón con revelado escalonado en entry 10% entry 40%
│   │       ├── FinalCtaSection.astro          # Sección CTA: escala magnética 0.96 -> 1.0 e impulso de flecha
│   │       └── LeadCaptureForm.astro          # Formulario de Leads: puesta a tierra en :focus-within y honeypot blindado
│   ├── scripts/
│   │   └── cinematic-scroll/
│   │       ├── engine-detector.ts             # Detección técnica nativa de view-timeline y enlace a fallbacks
│   │       ├── raf-fallback.ts                # Respaldo determinista en requestAnimationFrame + IntersectionObserver
│   │       ├── anchor-sync.ts                 # Sincronización atómica inmediata a 0ms en aterrizaje por enlaces con anclas
│   │       └── focus-manager.ts               # Control de puesta a tierra y anulación de transformaciones en interacción
│   ├── styles/
│   │   ├── tokens/
│   │   │   └── _aliases.css                   # Tokens de capas z-index (--z-layer-1-social-proof: 10, etc.)
│   │   └── components/
│   │       └── scroll-animations.css          # Reglas maestras de view-timeline, animaciones keyframes y snap móvil
│   ├── types/
│   │   └── scroll-animations.ts               # Interfaces ScrollTimelineContext, HorizontalScrollTrack, etc.
│   └── tests/
│       ├── social-proof-scroll.test.ts        # Tests unitarios para traslación horizontal de Prueba Social
│       ├── mobile-scroll-snap.test.ts         # Tests unitarios para carrusel táctil con scroll-snap en móvil
│       ├── faq-staggered-reveal.test.ts       # Tests unitarios para cascada escalonada en FAQ y <details>
│       ├── cta-magnetic-scale.test.ts         # Tests unitarios para escala magnética y micro-impulso en CTA
│       ├── lead-capture-grounding.test.ts     # Tests unitarios para aislamiento de foco y honeypot en formulario
│       ├── scroll-motion-accessibility.test.ts# Tests de neutralización ante prefers-reduced-motion y WCAG 2.1 AA
│       └── anchor-sync.test.ts                # Tests de sincronización atómica 0ms para enlaces profundos (#hash)
```

**Structure Decision**:
Se integra directamente sobre la arquitectura Astro 5 existente del proyecto ZAVEN. Se aprovechan los componentes públicos ya creados en `frontend/src/components/public/` para dotarlos de las líneas de tiempo CSS `view-timeline` declarativas, moduladas por la hoja de estilos de componentes y las extensiones a los scripts puros de `cinematic-scroll` en TypeScript, sin alterar la separación de responsabilidades ni agregar bibliotecas foráneas.

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| *(Ninguna)* | Todas las decisiones cumplen estrictamente con la Constitución de ZAVEN v1.3.0 | N/A |
