# Implementation Plan: Experiencia Cinemática de Scroll "Pantalla Estática, Mundo en Movimiento"

**Branch**: `027-cinematic-scroll-world` | **Date**: 2026-11-10 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/027-cinematic-scroll-world/spec.md)

**Input**: Feature specification from `specs/027-cinematic-scroll-world/spec.md`

---

## Summary

Implementar la experiencia inmersiva de dirección de arte interactiva "Pantalla Estática, Mundo en Movimiento" en la portada principal (`/`) de ZAVEN. La arquitectura estructura la narrativa en 5 actos mediante anclajes deterministas (`position: sticky, top: 0` durante recorridos normativos expresados en unidades dinámicas `dvh` para Hero, Tagline Reveal, Beneficios y Cómo funciona), liberando el anclaje para retornar fluidamente al flujo convencional de documento a partir del catálogo (`#drop-activo`).

El enfoque técnico implementa una estrategia de mejora progresiva bifásica: CSS Scroll-driven Animations (`animation-timeline: scroll()`) para navegadores modernos que ejecutan las animaciones en el compositor gráfico a 60 FPS, con respaldo síncrono nativo e idéntico en TypeScript mediante `requestAnimationFrame` e `IntersectionObserver` de baja latencia para navegadores legados. Cumple con un presupuesto estricto de cero kilobytes (0 kB) de dependencias externas añadidas, accesibilidad WCAG 2.1 AA inmediata (neutralización total ante `prefers-reduced-motion: reduce`, separación estricta en Tagline y navegación fluida por teclado) y telemetría asíncrona no bloqueante (`navigator.sendBeacon`).

---

## Technical Context

**Language/Version**: TypeScript 5.6.3 / Node.js 20+  
**Primary Dependencies**: Astro 5.0.0, Vite (cero dependencias externas de animación añadidas, 0 kB de incremento en runtime)  
**Storage**: N/A (Feature de presentación frontend e interacción cliente; estado efímero en memoria)  
**Testing**: Vitest 2.1.3 con entorno `jsdom` 29.1.1, `fast-check` 4.10.2, Astro Check 0.9.4  
**Target Platform**: Navegadores Web Modernos (Chromium 115+, Safari 16+, Firefox 115+) en dispositivos de escritorio, tablets y móviles  
**Project Type**: Storefront Web Application (Astro SSG + Client Islands)  
**Performance Goals**: 60 FPS sostenidos (< 16.6 ms de render por frame en escritorio, < 8.0 ms en móvil emulado con CPU 4x slowdown a 600 px/s), INP ≤ 100 ms, CLS ≤ 0.02, Lighthouse Performance ≥ 95, Lighthouse Accessibility 100  
**Constraints**: 0 kB dependencias añadidas en `package.json`, prohibición terminante de scroll-jacking / `preventDefault()` de rueda o tacto y de `overflow: hidden` en raíz (`FR-020`), área táctil mínima de 44x44px, ratio de contraste ≥ 4.5:1 / 3:1  
**Scale/Scope**: 1 página pública (`/`), 5 componentes UI principales (`Hero`, `TaglineReveal`, `BenefitsSection`, `HowItWorksSection`, `Header`), 1 orquestador de scroll modular con fallback bifásico, 0 cambios a backend o base de datos  

---

## Constitution Check

*GATE: Evaluado contra la Constitución de ZAVEN v1.3.0 (`.specify/memory/constitution.md`).*

| Principio Constitucional | Estado | Evidencia y Justificación Técnica |
|---|---|---|
| **I. Integridad DB & Inmutabilidad** | **PASS (N/A)** | La feature es estrictamente de presentación e interacción frontend en Astro 5. No ejecuta consultas, mutaciones ni migraciones en PostgreSQL. No altera la consistencia de inventario ni transacciones. |
| **II. Test-First & Verificación Empírica** | **PASS** | Desarrollo regido por TDD mediante Vitest (`npm test --prefix frontend`). Pruebas unitarias para Hero (`hero-cinematics.test.ts`), Manifiesto (`tagline-reveal.test.ts`), Beneficios (`benefits-reveal.test.ts`), Proceso (`how-it-works-narrative.test.ts`) y Accesibilidad (`motion-accessibility.test.ts`). Cero afirmaciones de éxito sin evidencia de comandos ejecutados. |
| **III. Simplicidad, KISS & CSS Modular** | **PASS** | Cero librerías externas añadidas (0 kB en `package.json`). CSS modular estructurado por capas (`@layer`), centralizando tokens semánticos en `frontend/src/styles/tokens/`. Soporte unificado de temas claro/oscuro mediante `data-theme` y variables semánticas (`_semantic-dark.css`, `_semantic-light.css`) sin bifurcar ni duplicar componentes. Funciones de cálculo cinemático puras e inmutables. |
| **IV. Seguridad, Privacidad & Inmunidad Frontend** | **PASS** | Cero exposición de PII en telemetría o URLs. Cero identificadores de BD numéricos expuestos. Inmunidad frontend frente a inyecciones. Formularios públicos y navegación accesibles (`skip-link`, `aria-hidden` en visual animado, texto completo continuo en `.visually-hidden`). Telemetría asíncrona mediante `navigator.sendBeacon` sin impacto en hilo principal. |
| **V. Estándares PostgreSQL & Migraciones** | **PASS (N/A)** | No aplica; no hay interacción con bases de datos ni scripts de migración SQL en esta feature. |

**Evaluación de Compuertas (Quality Gates)**:
- **QG-1 (Funcional)**: Aprobado (100% de requerimientos FR-001 a FR-032 y criterios SC-001 a SC-007 cubiertos).
- **QG-2 (Pruebas)**: Aprobado (Suites completas en Vitest).
- **QG-3 (Estático/Build)**: Aprobado (`astro check` y `npm run build` limpios).
- **QG-5 (Seguridad)**: Aprobado (Sin secretos, telemetría anónima y sanitizada).
- **QG-6 (Documentación)**: Aprobado (Plan, Research, Data Model, Contracts y Quickstart sincronizados).

---

## Project Structure

### Documentation (this feature)

```text
specs/027-cinematic-scroll-world/
├── plan.md                                    # Plan de implementación (este archivo)
├── research.md                                # Decisiones técnicas y análisis de alternativas (Phase 0)
├── data-model.md                              # Entidades TypeScript, máquinas de estado y reglas de validación (Phase 1)
├── quickstart.md                              # Guía ejecutable de verificación y auditoría a 60 FPS (Phase 1)
├── contracts/                                 # Contratos formales de interfaz (Phase 1)
│   ├── scene-components.contract.md           # Contratos de componentes Astro, data-attributes y accesibilidad
│   ├── telemetry.contract.md                  # Esquema JSON de eventos analíticos cta_click y scroll_depth
│   └── css-tokens.contract.md                 # Tokens de z-index, breakpoints, easings y contrastes
└── tasks.md                                   # Desglose de tareas ejecutables (Phase 2 - /speckit-tasks)
```

### Source Code Layout (Repository Root)

```text
frontend/
├── src/
│   ├── layouts/
│   │   └── PublicLayout.astro             # Layout global: inyección temprana de detección bifásica en <head> y skip-link canónico en Layer 4
│   ├── components/
│   │   └── public/
│   │       ├── Header.astro                   # Encabezado flotante con estados reposo/scrolled (Layer 2/3) y mobile menu
│   │       ├── Hero.astro                     # Acto I: Apertura cinematográfica (Track 140dvh, pinning 40dvh)
│   │       ├── TaglineReveal.astro            # Acto II: Manifiesto palabra por palabra (Track 200dvh, pinning 100dvh)
│   │       ├── BenefitsSection.astro          # Acto III: Vitrina 3D en profundidad (Track 220dvh, pinning 120dvh)
│   │       └── HowItWorksSection.astro        # Acto IV: Plano secuencia con línea continua 2px (Track 210dvh, pinning 110dvh)
│   ├── scripts/
│   │   └── cinematic-scroll/
│   │       ├── index.ts                       # Punto de entrada y orquestador del ciclo de vida
│   │       ├── engine-detector.ts             # Detección bifásica (.has-css-scroll-timeline / .has-js-scroll-timeline)
│   │       ├── timeline-calculator.ts         # Funciones puras de progreso cinemático (clamp, path independence)
│   │       ├── raf-fallback.ts                # Respaldo síncrono nativo en requestAnimationFrame + IntersectionObserver
│   │       ├── focus-manager.ts               # Auto-scroll suave asistido para navegación por teclado en escenas sticky
│   │       └── telemetry.ts                   # Despachador asíncrono no bloqueante vía navigator.sendBeacon
│   ├── styles/
│   │   ├── tokens/
│   │   │   ├── _primitives.css                # Tokens base
│   │   │   ├── _semantic-dark.css             # Tokens semánticos modo oscuro
│   │   │   ├── _semantic-light.css            # Tokens semánticos modo claro
│   │   │   └── _aliases.css                   # Tokens de apilamiento (--z-layer-*), duraciones y easings
│   │   └── components/
│   │       └── cinematic-scroll.css           # Clases cinemáticas de track, sticky frames y fallback adaptativo
│   ├── types/
│   │   └── cinematic-scroll.ts                # Tipos e interfaces TypeScript del modelo de datos cinemático
│   └── tests/
│       ├── hero-cinematics.test.ts            # Tests unitarios para el Acto I
│       ├── tagline-reveal.test.ts             # Tests unitarios para el Acto II y accesibilidad semántica
│       ├── benefits-reveal.test.ts            # Tests unitarios para el Acto III y responsive matrices
│       ├── how-it-works-narrative.test.ts     # Tests unitarios para el Acto IV y línea continua
│       ├── motion-accessibility.test.ts       # Tests unitarios para prefers-reduced-motion y navegación de teclado
│       └── cinematic-scroll-telemetry.test.ts # Tests para el transporte asíncrono de eventos analíticos
└── package.json                               # Presupuesto estricto de 0 dependencias añadidas
```

**Structure Decision**: El proyecto utiliza la arquitectura Astro SSG modular en `frontend/src/`. No se crean proyectos adicionales ni se tocan componentes del backoffice o backend. Toda la lógica cinemática reside en componentes aislados de presentación en `components/public/`, scripts modulares en `scripts/cinematic-scroll/` y estilos centralizados en `styles/tokens/`.

---

## Complexity Tracking

> **Evaluación de Principios de la Constitución**:  
> No existen violaciones constitucionales ni deuda técnica introducida. No se agregaron librerías de terceros (0 kB), no se utiliza scroll-jacking, no se altera la integridad de la base de datos y la arquitectura modular respeta estrictamente los principios SOLID, KISS y YAGNI.

| Característica / Decisión | ¿Por qué es Necesaria? | Alternativa Más Simple Evaluada y Motivo de Rechazo |
|---|---|---|
| **Detección Técnica Bifásica (CSS / JS Fallback)** | Garantiza aceleración por hardware en compositor (60 FPS sostenidos) en navegadores modernos y soporte universal idéntico en navegadores legados (`FR-031`). | *Solo Javascript (rAF)*: Rechazado porque desperdicia la GPU del navegador moderno y añade contención en el hilo principal. *Solo CSS*: Rechazado porque rompería la experiencia en navegadores sin soporte completo de View Timelines. |
| **Separación DOM de Pista (`.cinematic-track`) y Marco (`.cinematic-sticky-frame`)** | Permite que el scroll nativo mantenga su recorrido físico medible (`100dvh + travel_dvh`) mientras el contenido permanece visualmente fijo (`position: sticky, top: 0`). | *Manipular `position: fixed` vía Javascript*: Rechazado porque provoca parpadeos visuales (*jitter*), layout thrashing y no es determinista ante recargas de página. |
| **Aislamiento con `inert="true"` en Menú Móvil** | Evita la interacción de fondo y mantiene la accesibilidad sin violar la prohibición de `overflow: hidden` a nivel de raíz (`FR-020`). | *`document.body.style.overflow = 'hidden'`*: Rechazado categóricamente por violar la especificación `FR-020` y provocar saltos en la barra de scroll. |
