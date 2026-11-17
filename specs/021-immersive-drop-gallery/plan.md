# Implementation Plan: Rediseño Inmersivo de Drop Gallery (Storefront ZAVEN)

**Branch**: `021-immersive-drop-gallery` | **Date**: 2026-10-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/021-immersive-drop-gallery/spec.md`

---

## Summary

Transformar la sección Drop Gallery del Storefront de ZAVEN de una cuadrícula simple de camisetas individuales a un pasillo tridimensional curado con Three.js enfocado en las colecciones oficiales de autor con lanzamiento activo (`launch_phase = 'live'`). Cada colección se personifica visualmente mediante una pieza real seleccionada de forma pseudoaleatoria y determinista, fijada en `sessionStorage` (`zaven:drop_gallery_selection`) durante la sesión de la pestaña. La experiencia opera bajo una caja negra inmersiva fija (*Luxury Dark Room* con `#0D0C0B`, `#C4A672` y `Montserrat`), anclaje cinemático de scroll a 600vh/svh, carga diferida espacial de texturas optimizadas en Cloudinary, suspensión automática de renderizado con desconexión completa en el ciclo de vida, resiliencia con degradación dinámica de FPS y modo editorial bidimensional accesible para entornos sin WebGL.

---

## Technical Context

**Language/Version**: TypeScript 5.6+ / ECMAScript 2022  
**Primary Dependencies**: Astro 5.0 (SSG + Islas ligeras), Three.js (^0.170.0), `@types/three`  
**Storage**: Client `sessionStorage` (`zaven:drop_gallery_selection`)  
**Testing**: Vitest 2.1+, JSDOM, Testing Library DOM  
**Target Platform**: Navegadores modernos (Chromium 110+, Firefox 115+, Safari 16+) con WebGL 1.0/2.0 y modo alternativo 2D para navegadores restringidos  
**Project Type**: Web Application Frontend (Storefront Público Astro)  
**Performance Goals**: 
- Tasa de refresco objetivo de 60 FPS en escritorio y 30 FPS en móviles representativos
- Interaction to Next Paint (INP) < 200ms y Cumulative Layout Shift (CLS) = 0
- Tiempo de transición de ficha informativa < 400ms (`cubic-bezier(0.16, 1, 0.3, 1)`)
- Reactivación instantánea del bucle de animación en < 16ms al volver al viewport
- Asignación máxima de memoria de textura en VRAM ≤ 64MB
- Uso de CPU en reposo estacionario < 2%  
**Constraints**: 
- Importaciones modulares tree-shaken de Three.js (sin frameworks 3D adicionales)
- Desconexión del 100% de detectores de eventos globales (`scroll`, `resize`, `keydown`, `touch*`, `pointer*`) al desmontar
- Patrón de instancia singleton de contexto WebGL para prevenir "Too many active WebGL contexts"
- Descarga obligatoria de texturas con `f_auto,q_auto:good,w_1024,h_1024,c_limit` y DPR capped a `Math.min(devicePixelRatio, 2.0)`
- Degradación dinámica automática (DPR = 1.0 y desactivación de sombras secundarias) ante caídas sostenidas < 24 FPS por > 2s
- Área de contacto táctil mínima de 44px x 44px y contraste de foco ≥ 3:1 (WCAG 2.1 AA)  
**Scale/Scope**: 2 a 8 colecciones activas (`live`), pasillo longitudinal Z de 23.0m, contenedor track de 600vh/svh, 1 componente Astro orquestador y 8 submódulos TypeScript dedicados.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I: Integrity First (PostgreSQL Authority & Inmutability)**:
  *Cumple*. La funcionalidad reside estrictamente en la capa de presentación (`frontend/`). Consume vistas seguras de solo lectura `v_public_*` mediante `publicApi.getCollections()` y no muta estados ni existencias de inventario en base de datos.
- **Principle II: Test-First & Evidence (Test-First & Verificación Empírica)**:
  *Cumple*. Se desarrollan pruebas unitarias en Vitest para la selección pseudoaleatoria y determinista, el cálculo de *aspect-fit*, la cinemática de scroll, la suspensión del render loop y la conmutación a fallback 2D antes de finalizar la implementación.
- **Principle III: Clean Code & SOLID (Pureza Funcional y Cero Duplicación)**:
  *Cumple*. Estructura modular en submódulos especializados (`engine.ts`, `aisle.ts`, `textures.ts`, `state.ts`, `drawer.ts`, `fallback.ts`). No se duplican componentes para temas; la galería opera como caja negra fija con tokens semánticos propios en `data-theme="dark"`.
- **Principle IV: Security & Privacy (Seguridad y Privacidad por Diseño)**:
  *Cumple*. No maneja ni solicita datos personales (PII). No expone identificadores numéricos internos (solo slugs y URLs de Cloudinary). Almacenamiento restringido a la clave `zaven:drop_gallery_selection` en `sessionStorage` de la pestaña activa.
- **Principle V: PostgreSQL Standards & Migrations**:
  *N/A*. No involucra modificaciones de esquema SQL ni acceso directo a la base de datos PostgreSQL.

---

## Project Structure

### Documentation (this feature)

```text
specs/021-immersive-drop-gallery/
├── plan.md              # Este archivo (Plan de arquitectura y ejecución)
├── research.md          # Fase 0: Decisiones técnicas, racional y alternativas
├── data-model.md        # Fase 1: Entidades, configuración de escenario y máquinas de estado
├── quickstart.md        # Fase 1: Guía de verificación empírica de 7 escenarios
├── contracts/           # Fase 1: Contratos TypeScript de tipos y eventos
│   ├── drop-gallery-types.ts
│   └── drop-gallery-events.ts
├── checklists/          # Listas de verificación de calidad de requisitos
│   ├── requirements.md  # 16/16 ítems aprobados
│   ├── ux.md            # 32/32 ítems aprobados
│   └── performance.md   # 20/20 ítems aprobados
└── tasks.md             # Fase 2: Tareas de ejecución (generadas en /speckit-tasks)
```

### Source Code Layout

```text
frontend/
├── package.json                         # Dependencia añadida: three, @types/three
├── src/
│   ├── components/
│   │   └── public/
│   │       ├── DropGallery.astro        # Componente orquestador Astro con SSR/SSG de colecciones
│   │       └── ProductCard.astro        # Usado exclusivamente en vista de catálogo y ficha de colección
│   ├── scripts/
│   │   └── drop-gallery/                # Submódulos cliente desacoplados para la galería 3D
│   │       ├── index.ts                 # Punto de entrada e inicialización de isla
│   │       ├── engine.ts                # Motor WebGL, Singleton, RAF, IntersectionObserver y visibilitychange
│   │       ├── aisle.ts                 # Escenario 3D, rieles dorados, perchas, planos y niebla
│   │       ├── textures.ts              # Loader Cloudinary, lazy loading espacial Z<=8.0m, retry y timeout 4s
│   │       ├── interaction.ts           # Scroll kinematics (600vh -> Z 5 a -18), raycasting y bloqueo de scroll
│   │       ├── drawer.ts                # Ficha modal lateral/bottom sheet, accesibilidad ARIA y gestos
│   │       ├── state.ts                 # Selección aleatoria determinista y sessionStorage
│   │       └── fallback.ts              # Modo degradado editorial bidimensional accesible
│   └── tests/
│       └── drop-gallery.test.ts         # Suite de pruebas unitarias y de integración en Vitest
```

**Structure Decision**: Se adopta la arquitectura web modular de Astro 5 con scripts cliente desacoplados en `src/scripts/drop-gallery/`, preservando la consistencia establecida en la refactorización `020-modular-scripts-refactor`.

---

## Complexity Tracking

> **Sin violaciones a la Constitución**. No se requieren excepciones ni capas intermedias especulativas.

---

## Implementation Strategy & Phases

### Fase 0: Investigación y Fundamentos (Completada)
- Análisis de dependencias, alternativas a motores 3D y evaluación de Tree-shaking con Three.js en Astro.
- Definición de cinemática de scroll con CSS sticky anclado a contenedor track de 600vh/svh.
- Pipeline de optimización Cloudinary (`f_auto,q_auto:good,w_1024,h_1024,c_limit`) y lazy loading espacial.
- Consolidación en [`research.md`](./research.md).

### Fase 1: Diseño, Modelado y Contratos (Completada)
- Modelado de datos de colecciones, perchas, configuración de cámara y máquinas de estado en [`data-model.md`](./data-model.md).
- Definición formal de contratos TypeScript en [`contracts/drop-gallery-types.ts`](./contracts/drop-gallery-types.ts) y [`contracts/drop-gallery-events.ts`](./contracts/drop-gallery-events.ts).
- Elaboración de guía de validación end-to-end con 7 escenarios empíricos en [`quickstart.md`](./quickstart.md).

### Fase 2: Tareas y Ejecución Incremental (Siguiente Paso: `/speckit-tasks`)
- Tarea 1: Añadir dependencias `three` y `@types/three` a `frontend/package.json`.
- Tarea 2: Implementar módulo de estado y selección determinista (`state.ts`) con pruebas en Vitest.
- Tarea 3: Implementar motor WebGL Singleton con ciclo de vida y suspensión (`engine.ts`).
- Tarea 4: Construir geometría de pasillo, rieles y perchas con niebla (`aisle.ts`).
- Tarea 5: Implementar cargador de texturas Cloudinary con carga espacial y respaldo (`textures.ts`).
- Tarea 6: Implementar cinemática de scroll y colisiones raycast (`interaction.ts`).
- Tarea 7: Implementar ficha informativa accesible modal y controles de teclado (`drawer.ts`).
- Tarea 8: Implementar modo degradado 2D accesible (`fallback.ts`).
- Tarea 9: Ensamblar componente orquestador `DropGallery.astro` con soporte SSG y CSS tokens Luxury.
- Tarea 10: Ejecución y verificación empírica de pruebas unitarias y de integración.
