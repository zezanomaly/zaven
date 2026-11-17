# Implementation Plan: Header Vivo con Cápsula de Cristal Líquido Interactivo (Storefront ZAVEN INICIO)

**Branch**: `028-interactive-liquid-header` | **Date**: 2026-11-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/028-interactive-liquid-header/spec.md`

---

## Summary

Implementar la experiencia de navegación sensorial e interactiva para la cabecera de la página de inicio (`/`) de ZAVEN:
1. **Flotación inicial y condensación continua**: El encabezado nace 100% transparente en el Hero (`scrollY = 0`) y transiciona progresivamente entre 50px y 300px mediante interpolación cúbica suave, condensando el isotipo y navegación (escala 0.85) en una cápsula fija de cristal líquido de exactamente 64 píxeles de altura, 840 píxeles de ancho máximo y 32 píxeles de radio perimetral, anclada a 16 px del margen superior.
2. **Fluido vivo reactivo en GPU**: Simulación hidrodinámica bidimensional euleriana (Navier-Stokes simplificado) montada en Three.js (`three@^0.170.0`) con FBO ping-pong en WebGL2:
   - Estela continua con ancho base de 14–20 px, difusión gaussiana de 12 px y disipación óptica de 300 ms.
   - Viscosidad en reposo activada tras 200 ms de inmovilidad y desaceleración en 400 ms (reposo pleno a 600 ms).
   - Impulso radial instantáneo de 48 px por clic con eyección de 6–12 microgotas y reabsorción en 600 ms; micro-tensión contenida (radio ≤ 8 px) ante pulsación continua (*hold*).
   - Agitación inercial vertical (amplitud ≤ 8 px, amortiguamiento en 450 ms) ante desplazamientos rápidos > 800 px/s.
   - Refracción óptica sutil (desplazamiento ≤ 4 px, IOR ~1.08) preservando legibilidad de textos subyacentes.
3. **Modo Respetuoso y Eficiencia**: En pantallas móviles (< 768px), interacción táctil gruesa o bajo `prefers-reduced-motion: reduce`, la simulación física se suprime y la cápsula opera como bloque sólido al 85% de opacidad y `backdrop-filter: blur(30px)`.
4. **Resiliencia y Rendimiento**: Fallback estático automático en < 50 ms ante fallos gráficos o pérdida de contexto, CLS = 0.000, 60 fps sostenidos y 0 ms de retraso en la interactividad comercial del catálogo ("Añadir a la bolsa").

---

## Technical Context

**Language/Version**: TypeScript 5.6+ / ECMAScript 2022  
**Primary Dependencies**: Astro 5.0, Three.js 0.170.0 (simulación de fluidos en fragment shaders WebGL2)  
**Storage**: N/A (Estado de animación efímero en memoria cliente y GPU)  
**Testing**: Vitest 2.1+, JSDOM, Testing Library DOM / fast-check (pruebas de propiedades cinéticas)  
**Target Platform**: Navegadores modernos con WebGL2 (Chromium 111+, Firefox 113+, Safari 16.4+, Edge 111+) con fallback < 50ms para entornos sin aceleración  
**Project Type**: Web Application Frontend (Storefront Público ZAVEN)  
**Performance Goals**: 
- Tasa sostenida de 60 FPS (frame budget < 16.6 ms) en equipos compatibles
- Latencia de respuesta del fluido ante el puntero < 16 ms (SC-002)
- Desplazamiento acumulativo de diseño nulo (CLS = 0.000, SC-003)
- Conmutación a modo de respaldo estático en < 50 ms (SC-007)
- 0 ms de retraso adicional en la interacción de compra (FID/INP, SC-006)  
**Constraints**: 
- Alcance acotado exclusivamente a la página de inicio (`/`) del Storefront (`FR-015`)
- Desactivación total de simulación continua en móviles (< 768px) o `prefers-reduced-motion: reduce`
- Distorsión óptica de refracción acotada a ≤ 4 px
- Ratio de contraste tipográfico accesible ≥ 4.5:1 (WCAG 2.1 AA) en ambos temas (claro y oscuro)
- Cero scroll-jacking ni secuestro de la rueda del ratón  
**Scale/Scope**: Componente insular `Header.astro` y módulos de simulación física en `frontend/src/scripts/liquid-header/`, sin sobrecarga en páginas secundarias.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I: Integrity First (PostgreSQL Authority & Inmutability)**:
  *Cumple*. La funcionalidad reside estrictamente en la capa de interfaz y experiencia sensorial del frontend. No realiza transacciones, escrituras ni mutaciones en la base de datos PostgreSQL.
- **Principle II: Test-First & Evidence (Test-First & Verificación Empírica)**:
  *Cumple*. Los controladores de estado de scroll, las funciones de interpolación cúbica, las transiciones de viscosidad, la activación del modo respetuoso y el fallback se verifican con suites unitarias deterministas en Vitest antes de certificar la entrega.
- **Principle III: Clean Code & SOLID (Pureza Funcional y Cero Duplicación)**:
  *Cumple*. Modularización estricta: separación de responsabilidades entre el orquestador del header (`Header.astro`), el controlador de condensación (`state-controller.ts`) y el motor de fluidos (`fluid-engine.ts`). La tematización se gobierna por tokens CSS semánticos y el atributo `data-theme` sin duplicación de vistas.
- **Principle IV: Security & Privacy (Seguridad y Privacidad por Diseño)**:
  *Cumple*. No captura datos personales (PII) ni interactúa con APIs autenticadas. Se sanitiza cualquier renderizado y se aíslan los contextos gráficos contra DOM Clobbering.
- **Principle V: PostgreSQL Standards & Migrations**:
  *N/A*. No involucra modificaciones de esquema SQL ni migraciones.

---

## Project Structure

### Documentation (this feature)

```text
specs/028-interactive-liquid-header/
├── spec.md              # Especificación funcional validada y auditada (100% PASS)
├── plan.md              # Este archivo (Plan de arquitectura y ejecución técnica)
├── research.md          # Fase 0: Decisiones arquitectónicas, justificaciones y alternativas
├── data-model.md        # Fase 1: Entidades de estado, modelo físico y estratos de composición
├── quickstart.md        # Fase 1: Guía de verificación empírica con 6 escenarios
├── contracts/           # Fase 1: Contratos TypeScript de configuración y eventos
│   ├── liquid-header-types.ts
│   └── liquid-header-telemetry.ts
├── checklists/          # Matrices de calidad y auditoría de requisitos
│   ├── requirements.md  # 16/16 ítems aprobados (100%)
│   └── ux.md            # 28/28 ítems aprobados (100%)
└── tasks.md             # Fase 2: Desglose de tareas accionables (a generar en /speckit-tasks)
```

### Source Code (repository layout)

```text
frontend/src/
├── components/public/
│   ├── Header.astro                      # Componente de encabezado adaptado con soporte para cápsula
│   └── LiquidHeaderCapsule.astro         # Contenedor de la cápsula fija y canvas de Three.js
├── scripts/liquid-header/
│   ├── index.ts                          # Punto de entrada e hidratación condicional de la isla
│   ├── fluid-engine.ts                   # Motor de fluidos Navier-Stokes 2D en GPU con Three.js
│   ├── state-controller.ts               # Controlador de condensación de scroll e interpolación cúbica
│   └── interaction-controller.ts         # Gestor de estela, reposo, clics radiales y agitación
├── styles/components/
│   └── liquid-header.css                 # Estilos modulares de cápsula, estratos visuales y fallback
├── types/
│   └── liquid-header.ts                  # Re-export e interfaces de tipos para el frontend
└── tests/
    ├── liquid-header-scroll.test.ts      # Pruebas unitarias de condensación y reversibilidad
    ├── liquid-header-physics.test.ts     # Pruebas de viscosidad, impulso radial y agitación
    └── liquid-header-a11y.test.ts        # Pruebas de modo respetuoso, contraste y fallback
```

**Structure Decision**: Se adopta una arquitectura modular de componentes e islas cliente en Astro basada en mejora progresiva:
1. `Header.astro` integra condicionalmente la cápsula líquida exclusivamente cuando `isHome === true` (`FR-015`), renderizando el contenedor semántico SSR `LiquidHeaderCapsule.astro` con slot demarcado `data-liquid-canvas-slot="capsule"` y el layout fijo de 64 px (CLS = 0.000).
2. La jerarquía de apilamiento local alinea sus tres sub-estratos (`z-index: 1` canvas, `z-index: 2` refracción, `z-index: 3` controles comerciales prioritarios) bajo la capa global de ZAVEN (`--z-layer-2-header-floating: 40` / `--z-layer-3-header-scrolled: 45`), respetando el backdrop del menú móvil (`--z-layer-5-backdrop: 50`) y el cajón (`--z-layer-6-drawer: 60`).
3. El módulo pesado Three.js se hidrata dinámicamente desde `scripts/liquid-header/` únicamente tras validar soporte de hardware WebGL2 y puntero de precisión en el cliente, dejando el resto del sitio y los dispositivos móviles ultraligeros.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Ninguna | N/A | No se introducen dependencias adicionales ni patrones artificiales; Three.js ya está instalado en el repositorio. |
