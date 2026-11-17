# Implementation Plan: Experiencia de Scroll Inmersiva y Header Flotante (Storefront ZAVEN INICIO)

**Branch**: `026-immersive-scroll-header` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/026-immersive-scroll-header/spec.md`

---

## Summary

Transformar la pantalla de INICIO (`/`) del Storefront de ZAVEN en una experiencia de navegación inmersiva, elegante y cinematográfica que refuerce la identidad de moda de autor ilustrada mediante una coreografía de scroll con propósito narrativo:
1. **Header flotante**: Comienza 100% transparente sobre el Hero y transiciona a los 50px de scroll hacia un estado semitransparente al 85% (`color-mix`) con sombra, borde sutil y `text-shadow` de contraste, con fallback opaco para navegadores legacy.
2. **Hero above the fold**: Entrada escalonada de 5 elementos (100ms / 600ms cubic-bezier) y parallax de prenda al 15% en escritorio (`>= 1024px`).
3. **Tagline Reveal ("Manifiesto")**: Anticipación del observador a `rootMargin: '0px 0px -20% 0px'`, revelado a 600ms y desvinculación inmediata (`unobserve`) por palabra.
4. **Beneficios ("Diseñado con intención")**: Revelado en cascada (`120ms * index`) con micro-parallax al 5% en icon-boxes de escritorio, en armonía con hover.
5. **Cómo funciona ("Compra de autor")**: Línea de progreso vertical continua mediante pseudo-elemento CSS (`scaleY`) sincronizado al scroll (0 DOM overhead, GPU-accelerated), revelado horizontal alternado de tarjetas al 50% del viewport y micro-parallax al 10% en indicadores numéricos.
6. **Rendimiento y Accesibilidad**: 60 FPS estables (<16.6ms desktop / <8ms mobile), 0 kB dependencias externas (Astro nativo, CSS moderno, RAF y IntersectionObserver), gestión dinámica de `will-change` con remoción en `transitionend`, anulación en 0ms bajo `prefers-reduced-motion: reduce`, y preservación estricta de semántica accesible (`role="banner"`, `role="navigation"`, `aria-labelledby`, `:focus-visible`, skip link).

---

## Technical Context

**Language/Version**: TypeScript 5.6+ / ECMAScript 2022  
**Primary Dependencies**: Astro 5.0 (Isla cliente nativa, cero librerías de animación externas)  
**Storage**: N/A (Estado efímero en memoria cliente / DOM)  
**Testing**: Vitest 2.1+, JSDOM, Testing Library DOM / Playwright E2E  
**Target Platform**: Navegadores modernos (Chromium 111+, Firefox 113+, Safari 16.2+, Edge 111+) con degradación funcional para navegadores antiguos sin `color-mix()`  
**Project Type**: Web Application Frontend (Storefront Público Astro)  
**Performance Goals**: 
- Tasa de refresco constante de 60 FPS en equipos de escritorio de gama media (tiempo de frame < 16.6ms)
- Tiempo de ejecución de script por frame < 8ms en dispositivos móviles
- Entrada escalonada del Hero culminada en < 1.1s desde la carga inicial
- 0 kB de incremento en dependencias externas añadidas (0 dependencias de terceros)
- 0 errores en consola de JavaScript relacionados con observadores o bucles de renderizado  
**Constraints**: 
- Uso exclusivo de Web APIs nativas (`IntersectionObserver`, `requestAnimationFrame`, listeners `{ passive: true }`)
- Promoción estricta de capas GPU con `will-change: transform, opacity` y remoción inmediata en evento `transitionend`
- Desactivación completa de todo cálculo de parallax en móvil y pantallas táctiles (`(hover: none) and (pointer: coarse)` o `< 1024px`)
- Anulación instantánea en 0ms ante `prefers-reduced-motion: reduce`
- Ratio de contraste WCAG AA (≥ 4.5:1 texto, ≥ 3:1 interfaz) en ambos temas (`dark` y `light`) y estados de Header  
**Scale/Scope**: 5 componentes visuales modificados (`Header.astro`, `Hero.astro`, `TaglineReveal.astro`, `BenefitsSection.astro`, `HowItWorksSection.astro`), orquestación en `index.astro`, estrictamente acotado a la ruta raíz `/`.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I: Integrity First (PostgreSQL Authority & Inmutability)**:
  *Cumple*. La funcionalidad se desarrolla enteramente en la capa de presentación de la interfaz de usuario (`frontend/src/`). No efectúa escrituras, mutaciones de inventario ni transacciones en la base de datos PostgreSQL.
- **Principle II: Test-First & Evidence (Test-First & Verificación Empírica)**:
  *Cumple*. Las pruebas unitarias de los módulos cinemáticos, las máquinas de estado del Header, la lógica de cálculo de `scaleY` y la degradación ante `prefers-reduced-motion` se definen y verifican con evidencias concretas en Vitest antes de certificar la entrega.
- **Principle III: Clean Code & SOLID (Pureza Funcional y Cero Duplicación)**:
  *Cumple*. Cero librerías externas superfluas (KISS/YAGNI). No se duplican componentes para Dark/Light mode; la adaptación cromática es gobernada por tokens semánticos CSS y la función `color-mix()`. Funciones puras de cálculo de ratios y desplazamientos desacopladas de efectos secundarios en el DOM.
- **Principle IV: Security & Privacy (Seguridad y Privacidad por Diseño)**:
  *Cumple*. No manipula datos personales (PII) ni interactúa con endpoints autenticados. Previene vectores de inyección asegurando que ninguna animación modifique dinámicamente HTML enriquecido sin sanitizar.
- **Principle V: PostgreSQL Standards & Migrations**:
  *N/A*. No involucra modificaciones de esquema SQL ni migraciones.

---

## Project Structure

### Documentation (this feature)

```text
specs/026-immersive-scroll-header/
├── plan.md              # Este archivo (Plan de arquitectura y ejecución técnica)
├── research.md          # Fase 0: Decisiones arquitectónicas, justificaciones y alternativas
├── data-model.md        # Fase 1: Entidades de estado cliente, máquinas de transición y telemetría
├── quickstart.md        # Fase 1: Guía de verificación empírica con 6 escenarios
├── contracts/           # Fase 1: Contratos TypeScript de configuración y eventos
│   ├── scroll-header-types.ts
│   └── scroll-telemetry-events.ts
├── checklists/          # Matrices de calidad y auditoría de requisitos
│   ├── requirements.md  # 16/16 ítems aprobados (100%)
│   └── scroll-header.md # 38/38 ítems aprobados (100%)
└── tasks.md             # Fase 2: Desglose de tareas accionables (a generar en /speckit-tasks)
```

### Source Code Layout (Repository Root)

```text
frontend/
├── src/
│   ├── components/
│   │   └── public/
│   │       ├── Header.astro            # Header flotante, estado scrolled 85%, accesibilidad role/aria
│   │       ├── Hero.astro              # Entrada escalonada 100ms, parallax 15% desktop
│   │       ├── TaglineReveal.astro     # rootMargin -20%, 600ms transition, unobserve individual
│   │       ├── BenefitsSection.astro   # Cascada 120ms*index, micro-parallax 5% en icon-boxes
│   │       └── HowItWorksSection.astro # Línea vertical pseudo-elemento scaleY, revelado alternado, parallax 10%
│   ├── layouts/
│   │   └── PublicLayout.astro          # Propagación de isHomePage / currentPath al Header, skip-link
│   ├── pages/
│   │   └── index.astro                 # Orquestación de secciones INICIO, telemetría CTA y scroll depth
│   ├── scripts/
│   │   └── scroll-orchestrator.ts      # (Opcional modular) Motor de scroll centralizado en RAF
│   └── tests/
│       └── scroll-header.test.ts       # Pruebas unitarias de cálculo cinemático, estados y a11y
```

---

## Phase 0: Outline & Research

Las decisiones técnicas y de arquitectura fueron consolidadas en [research.md](./research.md):
- **Decisión 1**: Despacho de scroll con RAF + `{ passive: true }` para garantizar 60 FPS sin jank.
- **Decisión 2**: Línea de progreso en `.how-grid::before` vía `transform: scaleY()` gobernada por `--scroll-progress` (0 DOM overhead, GPU composition).
- **Decisión 3**: Ciclo de vida dinámico de `will-change: transform, opacity` con limpieza estricta en `transitionend`.
- **Decisión 4**: Transición semitransparente al 85% con `color-mix()` sobre `var(--color-canvas-base)` y fallback sólido para navegadores sin soporte.
- **Decisión 5**: Desconexión total de parallax en móvil y táctil mediante `@media (hover: none) and (pointer: coarse)` y evaluación en JS con `window.matchMedia`.

---

## Phase 1: Design & Contracts

Artefactos generados y validados:
1. **Modelo de Datos y Entidades de Estado**: [data-model.md](./data-model.md), formalizando `ScrollNavigationState`, `HeaderVisualState`, `SectionVisibilityContext`, `ProgressLineState` y `ParallaxLayer`.
2. **Contratos de Tipos TypeScript**: [scroll-header-types.ts](./contracts/scroll-header-types.ts) y [scroll-telemetry-events.ts](./contracts/scroll-telemetry-events.ts).
3. **Guía de Verificación Rápida**: [quickstart.md](./quickstart.md), con 6 escenarios de prueba paso a paso.

---

## Post-Design Constitution Re-Evaluation

- **Principle I (Integrity First)**: Confirmado. Solo frontend estático e interactivo.
- **Principle II (Test-First & Evidence)**: Confirmado. Quickstart define escenarios verificables y matrices de contraste.
- **Principle III (Clean Code & SOLID)**: Confirmado. Código modular en TypeScript nativo sin dependencias externas.
- **Principle IV (Security & Privacy)**: Confirmado. No almacena ni transmite PII.
- **Principle V (PostgreSQL Standards)**: Confirmado. N/A.

**Estado**: Aprobado para avanzar a la descomposición de tareas de implementación con `/speckit-tasks`.
