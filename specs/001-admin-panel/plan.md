# Implementation Plan: Panel Administrador ZAVEN

**Branch**: `001-admin-panel` | **Date**: 2026-10-26 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-admin-panel/spec.md`

---

## Summary

Construcción del panel administrador de la landing page de ZAVEN (marca de moda urbana ilustrada) utilizando **Astro 5 con salida estática (`output: 'static'`) y TypeScript estricto**, sin frameworks de componentes pesados (sin React/Vue/Svelte). La interfaz implementa un diseño responsive, accesible (WCAG 2.1 AA) y alineado al manual visual de ZAVEN (fondos Asfalto `#111110`, Marfil `#F3EEE5`, acentos Naranja `#F4511E`, tipografía Montserrat). 

El sistema cubre 8 pantallas operativas (Acceso, Panel, Colecciones, Piezas con pestañas sincronizadas por URL, Publicación con checklist de requisitos, Inventario por libro mayor inmutable, Interesados con exportación CSV anti-inyección y anonimización Habeas Data, y Bitácora de Auditoría de solo lectura con enmascaramiento semántico). 

La arquitectura unifica el consumo de la API FastAPI en `src/lib/api.ts` e incorpora un **Modo Demostración completo en navegador** persistido en `sessionStorage` (con claves `zaven_demo_*` aisladas de la sesión real `zaven_session_*`) que reproduce fielmente los casos de éxito y los rechazos canónicos de negocio (HTTP 422 `publication_requirements_not_met` con `error.details.missing`, HTTP 409 `insufficient_stock` y SKU derivado).

---

## Technical Context

**Language/Version**: TypeScript 5.6+ en modo estricto (`"strict": true`, `"noImplicitAny": true`).

**Primary Dependencies**: Astro 5.x (`astro`), `@astrojs/check`, TypeScript (`typescript`), Vitest (`vitest`) para pruebas unitarias de lógica/contrato. Cero frameworks de UI (Vanilla DOM y diálogos nativos `<dialog>`).

**Storage**: `sessionStorage` del navegador web:
- Sesión real: espacio de nombres `zaven_session_*` (`zaven_session_token`, `zaven_session_operator`).
- Modo Demostración: espacio de nombres `zaven_demo_*` (`zaven_demo_collections`, `zaven_demo_products`, etc.).

**Testing**: 
- `astro check`: Verificación estática estricta de componentes `.astro` y scripts TypeScript.
- `vitest`: Suite de pruebas automatizadas para:
  - Generación y derivación inmutable de SKU (`deriveSku`).
  - Sanitizador de inyección de fórmulas CSV (`sanitizeCsvCell`).
  - Motor de simulación del Modo Demo (rechazo 422 con faltantes, 409 por saldo negativo, cálculo de inventario y anonimización de lead).
- `astro build`: Compilación limpia de producción hacia `dist/`.

**Target Platform**: Navegadores web modernos de escritorio y dispositivos móviles (Chrome, Firefox, Safari, Edge) compatibles con ES2022+ y CSS Custom Properties.

**Project Type**: Aplicación web frontend (Panel Administrativo SPA/MPA desacoplado con generación estática).

**Performance Goals**:
- Tiempo de carga inicial e interactividad: < 3 segundos en conexiones estándar (SC-001).
- Tiempo de interceptación y renderizado de errores de validación: < 500 ms (SC-002).
- Bundle JavaScript ligero (< 60 KB comprimido en scripts cliente).

**Constraints**:
- Salida estática en Astro (`output: 'static'`).
- Sin dependencias de UI (ni React, ni Tailwind, ni dependencias externas pesadas).
- Una página `.astro` por pantalla, con un layout compartido (`AdminLayout.astro`) y la lógica de cada pantalla aislada en `src/scripts/*.ts`.
- Todas las llamadas a la API centralizadas en `src/lib/api.ts`.
- Modo Demostración que reproduzca el contrato exacto en `sessionStorage` con dataset semilla representativo y opción de restablecimiento.
- Cumplimiento estricto de WCAG 2.1 AA (contraste > 4.5:1, áreas táctiles ≥ 44 px, foco visible, diálogos `<dialog>`).
- Directiva `<meta name="robots" content="noindex, nofollow">` en todas las pantallas.

**Scale/Scope**: 8 pantallas administrativas, 10 entidades auditadas, 32 requisitos de compuerta de calidad aprobados en `release-gate.md`.

---

## Constitution Check

*GATE: Evaluado contra la Constitución de ZAVEN (v1.0.0).*

| Principio Constitucional | Evaluación en este Plan | Estado |
|---|---|---|
| **I. Integridad del Motor de BD** | La interfaz frontend actúa como consumidor ligero. NO calcula ni actualiza directamente saldos de inventario (`inventory_levels`); únicamente formula inserciones en `inventory_movements` y delega la validación de saldos y publicación diferida a la API/Simulador. | **APROBADO** |
| **II. Pruebas y Evidencia (TDD)** | Se definen pruebas automatizadas con `vitest` para todas las reglas cliente (SKU, sanitización CSV, simulación de errores 422 y 409) y compuertas de compilación estricta con `astro check` y `astro build`. | **APROBADO** |
| **III. Clean Code y Simplicidad** | Separación estricta de responsabilidades: layouts en `.astro`, lógica de vista en `src/scripts/*.ts`, cliente HTTP en `src/lib/api.ts` y tipos centralizados en `src/types/`. Identificadores en inglés, interfaz y mensajes de error en español claro. | **APROBADO** |
| **IV. Seguridad y Habeas Data** | Tokens JWT Bearer custodiados exclusivamente en `sessionStorage`, sanitización anti-inyección en exportación CSV, enmascaramiento semántico en auditoría y flujo de anonimización irreversible para el derecho al olvido (Ley 1581). | **APROBADO** |
| **V. Estándares y Conectividad** | Toda comunicación con el backend FastAPI `/admin/v1` está centralizada en `src/lib/api.ts`, respetando los contratos tipados derivados de `openapi.json`. | **APROBADO** |

---

## Project Structure

### Documentation (this feature)

```text
specs/001-admin-panel/
├── spec.md                  # Especificación funcional y de requisitos (32 items aprobados)
├── plan.md                  # Este archivo (Plan de implementación arquitectónica)
├── research.md              # Fase 0: Decisiones tecnológicas y análisis de trade-offs
├── data-model.md            # Fase 1: Entidades tipadas, interfaces TypeScript y reglas de negocio
├── quickstart.md            # Fase 1: Guía de ejecución, scripts y validación E2E
├── contracts/               # Fase 1: Contratos de interfaz
│   ├── admin-api-contract.md   # Endpoints de /admin/v1 consumidos
│   ├── demo-mode-contract.md   # Especificación del simulador y dataset semilla
│   └── ui-state-contracts.md   # Matriz de 4 estados y accesibilidad por pantalla
├── checklists/
│   ├── requirements.md      # Lista de calidad básica de especificación (16/16)
│   └── release-gate.md      # Lista formal de compuerta de lanzamiento (32/32 aprobados)
└── tasks.md                 # Fase 2: Desglose de tareas (generado por /speckit-tasks)
```

### Source Code (Frontend Application Layout)

```text
frontend/
├── public/
│   ├── favicon.svg
│   ├── robots.txt           # Disallow: /
│   └── assets/              # Isólogos SVG oficiales ZAVEN (positivo y negativo)
├── src/
│   ├── components/          # Componentes Astro reutilizables
│   │   ├── MetricCard.astro # Tarjeta de indicador de panel con soporte skeleton
│   │   ├── StatusBadge.astro# Etiqueta de estado (draft, upcoming, published, archived)
│   │   ├── ModalDialog.astro# Diálogo nativo accesible <dialog>
│   │   ├── EmptyState.astro # Componente visual de estado vacío con CTA
│   │   └── Toast.astro      # Notificación accesible role="status"
│   ├── layouts/
│   │   └── AdminLayout.astro# Layout maestro: navegación lateral, cabecera demo y guarda de sesión
│   ├── pages/               # Páginas .astro por pantalla
│   │   ├── admin/
│   │   │   ├── login.astro       # Pantalla 1: Acceso (Google OIDC + token manual dev)
│   │   │   ├── dashboard.astro   # Pantalla 2: Panel de métricas y resumen de catálogo
│   │   │   ├── collections/
│   │   │   │   └── index.astro   # Pantalla 3: Gestión de Colecciones
│   │   │   ├── products/
│   │   │   │   ├── index.astro   # Pantalla 4: Listado de Piezas con filtros
│   │   │   │   ├── [code].astro  # Pantalla 4: Ficha con pestañas (URL hash/param)
│   │   │   │   └── publish.astro # Pantalla 5: Checklist y confirmación de publicación
│   │   │   ├── inventory.astro   # Pantalla 6: Control de existencias y movimientos
│   │   │   ├── leads.astro       # Pantalla 7: Lista de interesados y exportación CSV
│   │   │   └── audit.astro       # Pantalla 8: Bitácora de auditoría histórica
│   │   └── index.astro           # Redirección a /admin/dashboard o /admin/login
│   ├── lib/                 # Módulos centrales
│   │   ├── api.ts           # Cliente unificado con adaptador real vs simulador demo
│   │   ├── demo-storage.ts  # Motor de simulación en sessionStorage (zaven_demo_*)
│   │   ├── demo-seeds.ts    # Dataset inicial representativo de prueba
│   │   ├── session.ts       # Guarda de sesión (zaven_session_*) y Google OIDC
│   │   └── csv.ts           # Utilidades de exportación y sanitización anti-inyección
│   ├── scripts/             # Lógica cliente desacoplada por pantalla
│   │   ├── login.ts
│   │   ├── dashboard.ts
│   │   ├── collections.ts
│   │   ├── products.ts
│   │   ├── product-detail.ts
│   │   ├── publish.ts
│   │   ├── inventory.ts
│   │   ├── leads.ts
│   │   └── audit.ts
│   ├── styles/              # Tokens y hojas de estilo CSS puro
│   │   ├── tokens.css       # Variables CSS de color, tipografía y espaciado
│   │   └── global.css       # Resets, tipografía Montserrat, utilidades de accesibilidad
│   └── types/               # Definiciones de tipo TypeScript
│       ├── api.ts
│       ├── catalog.ts
│       ├── inventory.ts
│       └── leads.ts
├── tests/                   # Pruebas automatizadas con Vitest
│   ├── sku.test.ts          # Derivación y validación de SKU
│   ├── csv.test.ts          # Sanitización anti-inyección de fórmulas (CWE-1236)
│   ├── demo-mode.test.ts    # Simulación de contrato: 422 en publicación, 409 en inventario
│   └── session.test.ts      # Aislamiento de namespaces zaven_session_* vs zaven_demo_*
├── astro.config.mjs         # Configuración estática de Astro 5
├── tsconfig.json            # Configuración estricta de TypeScript
├── package.json             # Scripts y dependencias
└── README.md                # Documentación de instalación y supuestos de integración
```

**Structure Decision**: Se adopta la estructura desacoplada en `frontend/` para alojar la aplicación web Astro 5, garantizando independencia absoluta respecto a los módulos de base de datos y backend existentes en `backend/`.

---

## Complexity Tracking

> **Violaciones Constitucionales**: NINGUNA. El plan se adhiere al 100% a las directrices de la Constitución de ZAVEN y a las restricciones de la solicitud de usuario.

---

## Plan Verification Gate

- [x] Contexto técnico completo y sin marcadores `NEEDS CLARIFICATION` pendientes.
- [x] Evaluación constitucional completada y aprobada (QG-1 a QG-6 satisfechos).
- [x] Artefactos de la Fase 0 (`research.md`) y Fase 1 (`data-model.md`, `contracts/`, `quickstart.md`) generados y sincronizados.
- [x] Matriz de estados y requerimientos de compuerta [release-gate.md](./checklists/release-gate.md) integrados en los contratos.
