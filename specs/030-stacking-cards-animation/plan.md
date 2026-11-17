# Implementation Plan: Stacking Cards Scroll Animation en Secciones de Conversión

**Branch**: `030-stacking-cards-animation` | **Date**: 2026-11-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/030-stacking-cards-animation/spec.md`

---

## Summary

Implementar el efecto interactivo **Stacking Cards (Scroll Down to See the Effect)** en las cuatro secciones clave del storefront (`/`) de ZAVEN:
1. **Prueba Social** (`SocialProofSection.astro`): Pila de 4 tarjetas (1 presentación institucional de métricas + 3 testimonios reales de creativos colombianos) con anclaje sticky, desfase superior visible (*fanned stack offset* de ~24px en desktop y ~14px en móvil), escala decreciente escalonada a `0.95` (con atenuación lumínica del 10% y sombra difusa de 16px) y piso terminal en `0.90` para capas profundas, liberando el flujo limpiamente al terminar.
2. **Preguntas Frecuentes (FAQ)** (`FaqSection.astro`): Organización de las 8 preguntas en 4 tarjetas temáticas apilables (2 preguntas por tarjeta en acordeones `<details>/<summary>`), con ajuste elástico y desplazamiento interno vertical (`overflow-y: auto`) accesible ante respuestas largas.
3. **CTA Primario** (`FinalCtaSection.astro`): Tarjeta de acción comercial con llamado al catálogo ("El arte gráfico no espera a nadie" / botón `#final-primary-cta` hacia `#drop-activo`).
4. **CTA Final y Captación VIP** (`FinalCtaSection.astro` / `LeadCaptureForm.astro`): Tarjeta de suscripción prioritaria que asciende y se superpone sobre el CTA primario, con puesta a tierra inmediata en foco (`:focus-within { transform: none !important; }`), aislamiento frente a teclado virtual móvil mediante unidades dinámicas (`min-height: 100dvh` / `100svh`), y preservación estricta de la protección anti-bot honeypot (`website`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`) y Habeas Data (Ley 1581).

La arquitectura implementa:
- **Tecnología nativa sin librerías**: Posicionamiento CSS `position: sticky` modulado con CSS Scroll-Driven Animations (`animation-timeline: view()`) en navegadores modernos y fallback rAF determinista en `cinematic-scroll`. Cero dependencias externas añadidas (**0 kB adicionales en `package.json`**).
- **Accesibilidad universal**: Neutralización absoluta hacia flujo vertical estático tradicional bajo `prefers-reduced-motion: reduce`, contraste mínimo de `4.5:1` en bordes superiores visibles, objetivos táctiles ≥ 44px y foco accesible sin recortes.
- **Sincronización determinista a 0ms**: Aterrizaje instantáneo y sin parpadeos al navegar por anclas directas (`#drop-activo`, `#faq`, `#final-cta-showcase`) o recargar la página con scroll previo.

---

## Technical Context

**Language/Version**: TypeScript 5.6.3 / Node.js 20+  
**Primary Dependencies**: Astro 5.0.0, Vite (cero dependencias externas añadidas, 0 kB en runtime)  
**Storage**: N/A (Feature de presentación frontend e interacción de interfaz; estado efímero en memoria)  
**Testing**: Vitest 2.1.3 con entorno `jsdom` 29.1.1, Astro Check 0.9.4  
**Target Platform**: Navegadores Web Modernos (Chromium 115+, Safari 16+, Firefox 115+) en desktop, tablets y móviles  
**Project Type**: Storefront Web Application (Astro SSG + Client Islands)  
**Performance Goals**: 60 FPS sostenidos (< 16.6 ms de render por frame en escritorio, < 8.0 ms en GPU), INP ≤ 100 ms, CLS = 0.000, 0 píxeles de desbordamiento horizontal  
**Constraints**: 0 kB dependencias añadidas en `package.json`, prohibición total de *scroll-jacking* en móvil, área táctil mínima de 44x44px (`--min-touch-target`), relación de contraste WCAG 2.1 AA (≥ 4.5:1 / 3:1), aislamiento con unidades dinámicas `min-height: 100dvh` / `100svh`, preservación de Habeas Data e inviolabilidad del campo honeypot  
**Scale/Scope**: 4 componentes UI principales (`SocialProofSection.astro`, `FaqSection.astro`, `FinalCtaSection.astro`, `LeadCaptureForm.astro`), hoja de estilos de componentes (`scroll-animations.css`), módulos de sincronización y foco en `scripts/cinematic-scroll/`, 0 cambios a backend o base de datos  

---

## Constitution Check

*GATE: Evaluado contra la Constitución de ZAVEN v1.3.0 (`.specify/memory/constitution.md`).*

| Principio Constitucional | Estado | Evidencia y Justificación Técnica |
| :--- | :---: | :--- |
| **I. Integridad DB & Inmutabilidad** | **PASS (N/A)** | La feature opera exclusivamente en la capa de presentación frontend (Astro 5). No realiza mutaciones en PostgreSQL ni altera lógica transaccional de inventario o publicaciones. |
| **II. Test-First & Verificación Empírica** | **PASS** | Desarrollo regido por TDD mediante Vitest (`npm test`). Cobertura exhaustiva de componentes, accesibilidad (`scroll-motion-accessibility.test.ts`), puesta a tierra (`lead-capture-grounding.test.ts`) y sincronización de anclas (`anchor-sync.test.ts`). Cero afirmaciones de éxito sin evidencia de comandos ejecutados. |
| **III. Simplicidad, KISS & CSS Modular** | **PASS** | Presupuesto estricto de 0 kB en dependencias externas (prohibición de GSAP, ScrollMagic, Framer Motion). CSS modular estructurado por capas (`@layer components`), reutilizando tokens semánticos del sistema (`--color-surface-card`, `--color-border-subtle`, `--color-action`) y radio de 8px. |
| **IV. Seguridad, Privacidad & Habeas Data** | **PASS** | Cumplimiento estricto de Ley 1581 de 2012. Preservación íntegra del formulario de captación pública: el campo señuelo honeypot (`name="website"`, `aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`) se mantiene invisible y no interferido por animaciones. Puesta a tierra instantánea en `:focus-within`. |
| **V. Estándares PostgreSQL & Migraciones** | **PASS (N/A)** | No aplica; no hay interacción con bases de datos ni scripts de migración SQL en esta feature. |

**Evaluación de Compuertas (Quality Gates)**:
- **QG-1 (Funcional)**: Aprobado (100% de requerimientos FR-001 a FR-012 y criterios SC-001 a SC-006 cubiertos).
- **QG-2 (Pruebas)**: Aprobado (Suites completas de componentes, accesibilidad y degradación en Vitest).
- **QG-3 (Estático/Build)**: Aprobado (`astro check` y `npm run build` limpios sin regresiones).
- **QG-5 (Seguridad)**: Aprobado (Sin secretos, campos honeypot y consentimiento de Habeas Data blindados).
- **QG-6 (Documentación)**: Aprobado (Plan, Research, Data Model, Contracts y Quickstart exhaustivos y sincronizados).

---

## Project Structure

### Documentation (this feature)

```text
specs/030-stacking-cards-animation/
├── plan.md                                    # Plan de implementación (este archivo)
├── research.md                                # Decisiones técnicas y análisis de alternativas (Phase 0)
├── data-model.md                              # Entidades TypeScript, contratos de estado y reglas de validación (Phase 1)
├── quickstart.md                              # Guía ejecutable de verificación y auditoría a 60 FPS (Phase 1)
├── checklists/
│   ├── requirements.md                        # Checklist de calidad de requisitos (16/16 criterios aprobados)
│   └── stacking-cards.md                      # Checklist exhaustivo de Motion UX y resiliencia (30/30 criterios aprobados)
├── contracts/                                 # Contratos formales de interfaz (Phase 1)
│   ├── stacking-contracts.md                  # Contratos de marcado HTML, selectores y data-attributes
│   ├── css-stacking-tokens.contract.md        # Contratos de variables CSS, layers de z-index y escalas
│   └── telemetry-events.contract.md           # Contratos de telemetría no bloqueante de desplazamiento
└── tasks.md                                   # Desglose de tareas ejecutables (Phase 2 - /speckit-tasks)
```

### Source Code Layout (Repository Root)

```text
frontend/
├── src/
│   ├── components/
│   │   └── public/
│   │       ├── SocialProofSection.astro       # Pila de 4 tarjetas apilables con métricas y testimonios
│   │       ├── FaqSection.astro               # Pila de 4 tarjetas temáticas apilables (2 preguntas c/u)
│   │       ├── FinalCtaSection.astro          # Secuencia de 2 tarjetas (CTA Primario + Lead Capture)
│   │       └── LeadCaptureForm.astro          # Formulario de Leads: puesta a tierra en :focus-within y honeypot blindado
│   ├── scripts/
│   │   └── cinematic-scroll/
│   │       ├── engine-detector.ts             # Detección técnica nativa de view-timeline y enlace a fallbacks
│   │       ├── raf-fallback.ts                # Respaldo determinista en requestAnimationFrame + IntersectionObserver
│   │       ├── anchor-sync.ts                 # Sincronización atómica inmediata a 0ms en aterrizaje por enlaces con anclas
│   │       └── focus-manager.ts               # Control de puesta a tierra y anulación de transformaciones en interacción
│   ├── styles/
│   │   ├── tokens/
│   │   │   └── _aliases.css                   # Tokens de capas z-index (--z-stack-base: 10, etc.)
│   │   └── components/
│   │       └── scroll-animations.css          # Reglas maestras de Stacking Cards, keyframes, escala y modo estático
│   ├── types/
│   │   └── scroll-animations.ts               # Interfaces StackingSectionContext, StackingCardConfig, etc.
│   └── tests/
│       ├── social-proof-scroll.test.ts        # Tests unitarios para apilamiento de Prueba Social
│       ├── mobile-scroll-snap.test.ts         # Tests unitarios para resiliencia táctil y desfases móviles
│       ├── faq-staggered-reveal.test.ts       # Tests unitarios para tarjetas temáticas en FAQ y <details>
│       ├── cta-magnetic-scale.test.ts         # Tests unitarios para secuencia apilada en CTA
│       ├── lead-capture-grounding.test.ts     # Tests unitarios para aislamiento de foco y honeypot en formulario
│       ├── scroll-motion-accessibility.test.ts# Tests de neutralización ante prefers-reduced-motion y WCAG 2.1 AA
│       └── anchor-sync.test.ts                # Tests de sincronización atómica 0ms para enlaces profundos (#hash)
```

**Structure Decision**:
Se integra directamente sobre la arquitectura Astro 5 existente del proyecto ZAVEN. Se adaptan los cuatro componentes públicos ya creados en `frontend/src/components/public/` para estructurarlos bajo el patrón Stacking Cards (`data-stack-card="true"`, `data-stack-index`), gobernados por la hoja de estilos `scroll-animations.css` y respaldados por los módulos desacoplados de TypeScript en `scripts/cinematic-scroll/`, manteniendo una separación estricta de responsabilidades sin librerías externas.

---

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| *(Ninguna)* | Todas las decisiones cumplen estrictamente con la Constitución de ZAVEN v1.3.0 | N/A |
