# Implementation Plan: Modular Frontend Scripts Refactoring

**Branch**: `020-modular-scripts-refactor` | **Date**: 2026-10-31 | **Spec**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/020-modular-scripts-refactor/spec.md)

**Input**: Feature specification from `/specs/020-modular-scripts-refactor/spec.md`

## Summary

Centralizar utilidades transversales de sanitización HTML (`lib/html.ts`), formateo (`lib/format.ts`), notificaciones accesibles (`lib/toast.ts`) y ciclo de vida de vistas (`lib/lifecycle.ts`), para descomponer incrementalmente los 8 scripts del backoffice de ZAVEN en submódulos especializados (`*.render.ts`, `*.state.ts`, `*.init.ts`) dentro de carpetas dedicadas (`src/scripts/<modulo>/`), preservando shims de re-exportación raíz que garantizan cero regresiones en los 187 tests de Vitest existentes y un estricto cumplimiento de pureza funcional e inmutabilidad (Constitución §III).

---

## Technical Context

**Language/Version**: TypeScript 5.6+ / ECMAScript 2022  
**Primary Dependencies**: Astro 5 (SSG / Islands), Vite 5, Tailwind CSS / Vanilla CSS Layers (`tokens.css`, `_semantic-*.css`)  
**Storage**: Client-side memory (`IModuleStateStore<T>`), sessionStorage (`zaven:demo:*` en modo demo)  
**Testing**: Vitest 2.1+, JSDOM, Testing Library DOM  
**Target Platform**: Navegadores modernos (Chromium 110+, Firefox 115+, Safari 16+) y entorno Node/JSDOM para pruebas  
**Project Type**: Web Application Frontend (Scripts de Backoffice Administrativo)  
**Performance Goals**: 
- Latencia de renderizado ≤ 10ms por lote de 100 filas
- Tiempo de arranque de vista ≤ 15ms de hilo principal
- Sanitización `escapeHtml` > 500,000 ops/seg para 1KB
- Descarte de toast y remoción DOM ≤ 5ms
- Duración total de la suite de 187 pruebas de Vitest ≤ 11.0s (baseline 9.5s)  
**Constraints**: 
- Tamaño máximo por submódulo resultante ≤ 350 líneas / ≤ 15KB
- Complejidad ciclomática por función ≤ 10; reducción global ≥ 40%
- Incremento máximo en bundle JS (gzip) ≤ 2%
- Cero dependencias npm externas añadidas (KISS / YAGNI)
- Cero variables globales mutables (`let`) fuera de los almacenes de estado  
**Scale/Scope**: 8 scripts de administración (`audit`, `collections`, `colors`, `inventory`, `leads`, `products`, `product-detail`, `publish`), totalizando >170KB de código fuente original a desacoplar.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle I: Integrity First (PostgreSQL Authority & Inmutability)**: 
  *Cumple*. La refactorización es estrictamente de código cliente (`frontend/`). No altera esquemas de base de datos, triggers de inmutabilidad ni reglas transaccionales de PostgreSQL.
- **Principle II: Test-First & Evidence (Pirámide de Pruebas y Verificación Empírica)**: 
  *Cumple*. Se exige la ejecución y paso continuo del 100% de las 187 pruebas automatizadas existentes en Vitest tras cada fase de refactorización sin alterar aserciones.
- **Principle III: Clean Code & SOLID (Pureza Funcional y Cero Duplicación)**: 
  *Cumple*. El 100% de las funciones en `*.render.ts` son funciones puras sin I/O directo ni mutaciones globales. El estado reactivo se aísla en `IModuleStateStore<T>` con snapshots inmutables. Se eliminan 8 duplicados de `escapeHtml` y `showToast`.
- **Principle IV: Security & Privacy (Defensa en Profundidad y Anti-XSS)**: 
  *Cumple*. La sanitización de entradas en `lib/html.ts` codifica deterministamente caracteres HTML sensibles (`&`, `<`, `>`, `"`, `'`), neutralizando ataques XSS en renderizado tabular dinámico.
- **Principle V: PostgreSQL Standards & Migrations**: 
  *N/A*. No aplica al no existir interacción directa con bases de datos en esta capa.

---

## Project Structure

### Documentation (this feature)

```text
specs/020-modular-scripts-refactor/
├── plan.md              # Plan de implementación técnica y arquitectura
├── research.md          # Investigación técnica, justificaciones y patrones seleccionados
├── data-model.md        # Entidades, modelos de render y máquinas de estado
├── quickstart.md        # Guía de verificación empírica de 6 escenarios
├── contracts/           # Contratos formales de interfaces
│   ├── html-toast-lifecycle-contracts.ts
│   ├── state-store-contract.ts
│   └── public-module-contracts.ts
├── checklists/          # Listas de verificación de calidad
│   ├── requirements.md
│   ├── compatibility.md
│   ├── architecture.md
│   └── performance.md
└── tasks.md             # Tareas ordenadas por dependencias (generadas en /speckit-tasks)
```

### Source Code Layout

```text
frontend/src/
├── lib/
│   ├── html.ts                          # Utilidad centralizada de sanitización anti-XSS
│   ├── format.ts                        # Formateadores puros (fechas, monedas, valores)
│   ├── toast.ts                         # Servicio centralizado de notificaciones emergentes
│   ├── lifecycle.ts                     # Orquestador estándar de DOM y TableController
│   ├── state-store.ts                   # Fábrica de contenedores de estado IModuleStateStore
│   └── table-controller.ts              # Controlador existente de tablas
├── scripts/
│   ├── audit.ts                         # Shim raíz de re-exportación
│   ├── audit/
│   │   ├── index.ts                     # Entry point del módulo audit
│   │   ├── render.ts                    # Funciones puras de renderizado HTML
│   │   ├── state.ts                     # Estado encapsulado de auditoría
│   │   └── init.ts                      # Wiring de eventos y TableController
│   ├── collections.ts                   # Shim raíz
│   ├── collections/                     # Subcarpeta dedicada
│   ├── colors.ts                        # Shim raíz
│   ├── colors/                          # Subcarpeta dedicada
│   ├── inventory.ts                     # Shim raíz
│   ├── inventory/                       # Subcarpeta dedicada
│   ├── leads.ts                         # Shim raíz
│   ├── leads/                           # Subcarpeta dedicada
│   ├── products.ts                      # Shim raíz
│   ├── products/                        # Subcarpeta dedicada
│   ├── product-detail.ts                # Shim raíz
│   ├── product-detail/                  # Subcarpeta dedicada (<350 líneas por archivo)
│   ├── publish.ts                       # Shim raíz
│   └── publish/                         # Subcarpeta dedicada
```

**Structure Decision**: Se adopta una arquitectura de carpetas dedicadas por script (`src/scripts/<modulo>/`) con submódulos desacoplados (`index.ts`, `render.ts`, `state.ts`, `init.ts`) y shims raíz (`src/scripts/<modulo>.ts`) para mantener intactas todas las rutas de importación de los tests de Vitest y las páginas de Astro.

---

## Complexity Tracking

> **No se detectan violaciones a la Constitución**. El diseño satisface plenamente los principios de diseño limpio, inmutabilidad y verificación empírica sin dependencias externas innecesarias.

---

## Fases de Ejecución

### Fase 1: Utilidades Puras y Servicios Compartidos
- Crear `frontend/src/lib/html.ts` y pruebas unitarias `html-sanitizer.test.ts`.
- Crear `frontend/src/lib/format.ts` centralizando `formatDate`, `formatCurrency`, `formatVal`.
- Crear `frontend/src/lib/toast.ts` con auto-creación de contenedor `#toast-container` y accesibilidad WCAG.
- Crear `frontend/src/lib/state-store.ts` con fábrica `createStateStore<T>`.
- Crear `frontend/src/lib/lifecycle.ts` con debouncing de 250ms y guardián de DOM.
- Reemplazar implementaciones locales redundantes de `escapeHtml` y `showToast` en los 8 scripts.
- Verificar paso del 100% de los 187 tests existentes en Vitest.

### Fase 2: Estandarización de Inicialización de Vistas
- Adaptar las inicializaciones de `audit.ts`, `collections.ts`, `colors.ts`, `inventory.ts`, `leads.ts`, `products.ts`, `product-detail.ts` y `publish.ts` usando `initViewLifecycle`.
- Verificar tolerancia a entornos headless, orquestación de `AbortController` y reciclaje de listeners DOM en pruebas de Vitest.

### Fase 3: Descomposición Modular Incremental por Dominio
- **Bloque 1 (Baja complejidad)**:
  - Migrar `audit` a `src/scripts/audit/` + shim `audit.ts`.
  - Migrar `colors` a `src/scripts/colors/` + shim `colors.ts`.
  - Migrar `leads` a `src/scripts/leads/` + shim `leads.ts`.
  - Validar suite de pruebas (187 tests pasando).
- **Bloque 2 (Complejidad media)**:
  - Migrar `collections` a `src/scripts/collections/` + shim `collections.ts`.
  - Migrar `publish` a `src/scripts/publish/` + shim `publish.ts`.
  - Migrar `products` a `src/scripts/products/` + shim `products.ts`.
  - Validar suite de pruebas (187 tests pasando).
- **Bloque 3 (Alta complejidad)**:
  - Descomponer `inventory` (>17KB) en submódulos cohesivos (`inventory/`) asegurando ningún archivo >350 líneas + shim `inventory.ts`.
  - Descomponer `product-detail` (>54KB) en submódulos cohesivos (`product-detail/`) asegurando ningún archivo >350 líneas + shim `product-detail.ts`.
  - Validar suite de pruebas (187 tests pasando).

### Fase 4: Verificación Integral de Calidad y Cierre
- Ejecutar verificación de límites: ningún archivo TypeScript >350 líneas o >15KB.
- Ejecutar suite de pruebas completa en Vitest (`npm --prefix frontend test -- --run`).
- Ejecutar empaquetado de producción (`npm --prefix frontend build`) validando que el incremento en gzip sea ≤ 2%.
