# Implementation Plan: Rediseño Editorial y Minimalista del Login ZAVEN

**Branch**: `002-login-redesign` | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-login-redesign/spec.md`

---

## Summary

Rediseño integral de la pantalla de acceso administrativo (`frontend/src/pages/admin/login.astro`) de ZAVEN bajo una dirección de arte editorial, minimalista y de alta gama. El diseño conceptualizado y contrastado en OpenPencil (Propuestas A y B evaluadas bajo rúbrica ponderada) eleva drásticamente la jerarquía visual respetando rigurosamente los tokens oficiales del sistema de diseño (Asfalto `#111110`, Marfil `#F3EEE5`, Naranja Óxido `#F4511E`, bordes `#3A3935`), la escala espacial de múltiplos de 4 (4 a 96px), y los valores cuantitativos de la tipografía `Montserrat` (700 para encabezados de 40/32px y 24/20px; 300 para cuerpo y microcopy de 16px y 14px).

Toda la lógica de autenticación cliente permanece 100% intacta: preservación total de los 7 identificadores del DOM (`g_id_onload`, `g_id_signin`, `btn-demo-mode`, `form-manual-token`, `manual-token`, `manual-email`, `login-alert`), aislamiento de sesiones en `sessionStorage` (`zaven_session_*` para OIDC/Bearer y `zaven_demo_*` para Modo Demostración), integración transparente con Google Identity Services y compatibilidad total con accesibilidad WCAG 2.1 AA (contraste > 4.5:1, áreas táctiles >= 44px, foco visible y anulación inmediata bajo `prefers-reduced-motion`).

---

## Technical Context

**Language/Version**: TypeScript 5.6+ en modo estricto (`"strict": true`).

**Primary Dependencies**: Astro 5.x (`astro`), CSS Vanilla scoped dentro de `.astro`. Cero librerías externas o frameworks pesados de UI. Herramienta de diseño OpenPencil CLI (`@open-pencil/cli`).

**Storage**: `sessionStorage` del navegador web:
- Sesión real: espacio de nombres `zaven_session_*` (`zaven_session_token`, `zaven_session_operator`).
- Modo Demostración: espacio de nombres `zaven_demo_*` (`zaven_demo_collections`, etc.).

**Testing**: 
- `astro check`: Verificación estática de componentes `.astro` y tipos TypeScript.
- Validación manual asistida: Navegación por teclado (`Tab`, `:focus-visible`), contraste WCAG AA con inspector de DevTools, emulación de `prefers-reduced-motion: reduce`, simulación de error de red y verificación de flujo de expiración `?expired=1`.

**Target Platform**: Navegadores web modernos (Chrome, Firefox, Safari, Edge) en resoluciones responsivas desde 320px hasta 4K.

**Project Type**: Pantalla frontend dentro de aplicación web Astro (`frontend/src/pages/admin/login.astro`).

**Performance Goals**:
- Discernimiento visual de la jerarquía e interacción primaria en < 3 segundos (SC-001).
- Redirección tras autenticación exitosa (Google, Demo o Dev Token) en < 2 segundos (SC-003).
- Micro-animaciones ultra-sutiles con duración <= 200 ms y desplazamientos <= 4 px (FR-010).

**Constraints**:
- Salida estática en Astro (`output: 'static'`).
- Cero dependencias adicionales añadidas al `package.json`.
- Preservación inquebrantable de la lógica existente en `src/scripts/login.ts` y `src/lib/session.ts`.
- Preservación estricta de todos los selectores e IDs del DOM (`g_id_onload`, `g_id_signin`, `btn-demo-mode`, `form-manual-token`, `manual-token`, `manual-email`, `login-alert`).
- Apego estricto a los tokens de color oficiales y tipografía Montserrat.
- Cumplimiento de WCAG 2.1 AA y supresión total de movimiento ante `prefers-reduced-motion: reduce`.
- Inclusión de cabecera de seguridad `<meta name="robots" content="noindex, nofollow">`.

**Scale/Scope**: 1 pantalla administrativa intervenida quirúrgicamente (`login.astro`), 2 propuestas conceptualizadas en OpenPencil, 21 de 21 criterios de calidad aprobados en `editorial-login.md`.

---

## Constitution Check

*GATE: Evaluado contra la Constitución de ZAVEN (v1.0.0).*

| Principio Constitucional | Evaluación en este Plan | Estado |
|---|---|---|
| **I. Integridad del Motor de BD** | La pantalla de acceso es puramente cliente (autenticación OIDC, sesión en `sessionStorage` y despacho). No ejecuta sentencias directas de base de datos ni altera inventarios. | **APROBADO** |
| **II. Pruebas y Evidencia Empírica** | Plan incluye compuertas de análisis estático con `astro check`, verificación E2E de los 4 escenarios de acceso y auditoría de accesibilidad WCAG 2.1 AA en `quickstart.md`. | **APROBADO** |
| **III. Clean Code y Simplicidad** | Intervención quirúrgica: estilos CSS encapsulados (`scoped`) en `login.astro`, cero abstracciones prematuras ni bibliotecas de UI añadidas. | **APROBADO** |
| **IV. Seguridad y Privacidad** | Tokens y credenciales residen exclusivamente en `sessionStorage` (prohibido `localStorage` o cookies persistentes), sanitización de URLs de retorno (`sanitizeNextUrl`) y directiva `noindex, nofollow`. | **APROBADO** |
| **V. Estándares y Conectividad** | Coherencia total con los tokens de diseño de ZAVEN, contratos del panel administrativo y especificación aprobada. | **APROBADO** |

---

## Project Structure

### Documentation (this feature)

```text
specs/002-login-redesign/
├── spec.md                  # Especificación funcional aprobada (100% completitud)
├── plan.md                  # Este archivo (Plan de arquitectura e implementación)
├── research.md              # Fase 0: Decisiones de OpenPencil, escala tipográfica y CSS
├── data-model.md            # Fase 1: Entidades de sesión, estados de UI y notificaciones
├── quickstart.md            # Fase 1: Guía de validación visual, funcional y accesibilidad
├── contracts/
│   └── ui-login-contract.md # Fase 1: Contrato de IDs del DOM, CSS tokens y reporte final
├── checklists/
│   ├── requirements.md      # Lista base de requerimientos SpecKit (16/16)
│   └── editorial-login.md   # Lista formal de calidad auditada (21/21 - 100% aprobada)
└── tasks.md                 # Fase 2: Tareas de implementación (generado por /speckit-tasks)
```

### Source Code (Archivos Afectados)

```text
frontend/
├── src/
│   ├── pages/
│   │   └── admin/
│   │       └── login.astro   # ÚNICO ARCHIVO DE CÓDIGO A MODIFICAR
│   ├── scripts/
│   │   └── login.ts         # SOLO LECTURA (Lógica de autenticación intacta)
│   ├── lib/
│   │   └── session.ts       # SOLO LECTURA (Gestión de sessionStorage intacta)
│   └── styles/
│       ├── tokens.css       # SOLO LECTURA (Fuente canónica de tokens de color y fuentes)
│       └── global.css       # SOLO LECTURA (Reset y estilos globales existentes)
```

**Decisión de Estructura**: Toda la maquetación HTML y los nuevos estilos refinados se confinan exclusivamente a `frontend/src/pages/admin/login.astro`, consumiendo las variables existentes de `src/styles/tokens.css` y manteniendo la referencia a `../../scripts/login.ts`.

---

## Complexity Tracking

| Infracción / Complejidad | Justificación | Alternativa más simple rechazada |
|---|---|---|
| Ninguna | N/A - El diseño no añade dependencias, abstracciones ni archivos nuevos de código. | N/A |
