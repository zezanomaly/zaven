# Quickstart & Verification Guide: Cinematic Scroll World

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Ready for Implementation  
**Audience**: Developers, Requirements Engineers & QA Automation

---

## 1. Prerequisites & Environment Setup

Asegurar que el entorno de desarrollo cumple con los estándares del proyecto ZAVEN:

- **Node.js**: `v20.x` o superior (LTS recomendado).
- **Package Manager**: `npm` v10.x+.
- **Navegador**: Google Chrome / Chromium (versión reciente para probar `animation-timeline: scroll()`) y Firefox / Safari (para verificar el fallback JS de `requestAnimationFrame`).

### Comandos de Preparación

Desde la raíz del repositorio (`D:\PROYECTOS PYTHON\ZAVEN`):

```bash
# 1. Instalar dependencias del frontend (sin agregar paquetes externos)
npm install --prefix frontend

# 2. Iniciar servidor de desarrollo en puerto local
npm run dev --prefix frontend
# Acceder a: http://localhost:4321/
```

---

## 2. Automated Test Execution (Vitest & Astro Check)

Todas las pruebas deben ejecutarse y reportar 100% de éxito conforme al Principio II de la Constitución de ZAVEN.

### 2.1. Verificación de Tipos y Compilación Estática
```bash
# Validación de esquemas Astro y TypeScript estricto
npm run check --prefix frontend

# Compilación de producción (SSG)
npm run build --prefix frontend
```
*Resultado Esperado*: 0 errores de tipado en `frontend/src/types/cinematic-scroll.ts` y 0 advertencias de build.

### 2.2. Ejecución de la Suite de Pruebas Unitarias
```bash
# Ejecutar suite completa de tests de componentes y animaciones
npm test --prefix frontend
```

#### Cobertura Específica de Tests para Cinematic Scroll:
- `frontend/src/tests/hero-cinematics.test.ts`: Valida apertura a 1050ms, botón `"EXPLORAR PIEZAS"`, y salida gradual de 0.25 a 1.00 (`FR-002`, `SC-006`).
- `frontend/src/tests/tagline-reveal.test.ts`: Valida revelación palabra por palabra, pausa de confort de 15dvh, y separación accesible `.visually-hidden` (`FR-004`, `FR-005`, `FR-023`).
- `frontend/src/tests/benefits-reveal.test.ts`: Valida tramos de 30dvh para las 4 tarjetas, transformaciones 3D en escritorio, y fallback 2D en tablet/móvil (`FR-006`, `FR-016`).
- `frontend/src/tests/how-it-works-narrative.test.ts`: Valida línea central de 2px, activación secuencial de pasos, resplandor en 0.90 y desvanecimiento a 0.98 (`FR-008`, `FR-011`, `FR-025`).
- `frontend/src/tests/motion-accessibility.test.ts`: Valida neutralización total ante `prefers-reduced-motion: reduce`, auto-scroll en teclado y skip-link en Layer 4 (`FR-015`, `FR-029`, `SC-004`).

---

## 3. Dependency Budget Audit (0 kB Added Check)

Conforme a `SC-003` y `FR-019`, queda prohibida la adición de dependencias de terceros para animación:

```bash
# Auditar dependencias directas de producción
npm ls --prefix frontend --prod --json
```

*Criterio de Aceptación*:
- El árbol de dependencias no debe listar librerías externas de animación como `gsap`, `scrolltrigger`, `locomotive-scroll`, `framer-motion` ni `lenis`.
- Incremento neto de dependencias en `frontend/package.json`: **0 kB**.

---

## 4. Manual Performance Audit Protocol (DevTools 60 FPS)

Para certificar el cumplimiento de `SC-001` y `FR-032`, ejecutar el protocolo oficial en Google Chrome DevTools:

### 4.1. Perfil Móvil (CPU Throttling 4x Slowdown a 600 px/s)
1. Abrir DevTools (`F12`), seleccionar el panel **Performance** (Rendimiento).
2. Activar la emulación de dispositivo móvil (ej. Moto G Power o Viewport 390x844).
3. En la configuración del panel (ícono de engranaje), seleccionar **CPU: 4x slowdown**.
4. Abrir la consola y pegar el siguiente script de scroll programado:
   ```javascript
   (function autoScrollMobile() {
     const start = performance.now();
     const duration = (document.body.scrollHeight / 600) * 1000;
     function step(now) {
       const elapsed = now - start;
       const progress = Math.min(elapsed / duration, 1);
       window.scrollTo(0, progress * document.body.scrollHeight);
       if (progress < 1) requestAnimationFrame(step);
     }
     requestAnimationFrame(step);
   })();
   ```
5. Grabar la traza mientras se ejecuta el script.
6. **Métricas a Verificar**:
   - Tiempo de render por fotograma: `< 8.0 ms`.
   - Fotogramas largos (> 50 ms): `0`.
   - Interaction to Next Paint (INP): `≤ 100 ms`.
   - Cumulative Layout Shift (CLS): `≤ 0.02`.

### 4.2. Perfil Escritorio (Sin Throttling a 800 px/s)
1. Desactivar CPU Throttling (No throttling), resolución de pantalla 1920x1080.
2. Ejecutar scroll a 800 px/s.
3. **Métricas a Verificar**:
   - Tiempo de render por fotograma: `< 16.6 ms` (60 FPS estables).
   - Capas compuestas activas en GPU: `<= 4` en todo momento.

---

## 5. Accessibility & UX Quality Check

1. **Preferencia `prefers-reduced-motion`**:
   - En DevTools: `Ctrl+Shift+P` -> `Emulate CSS prefers-reduced-motion: reduce`.
   - Recargar la página: Verificar que ningún contenedor tiene `position: sticky`, no hay efecto 3D, y todos los textos son visibles de inmediato en 0 ms (`SC-004`).
2. **Navegación por Teclado**:
   - Pulsar `Tab` desde `scrollY = 0`: Debe aparecer el `.skip-link` enfocado en `Layer 4` con texto claro y destino a `#drop-activo`.
   - Pulsar `Enter` en el skip-link: El viewport debe saltar inmediatamente al catálogo.
   - Navegar con `Tab` a través de los botones interactivos dentro de las escenas: Verificar auto-scroll suave y aro de foco visible (`:focus-visible` de 2px `var(--color-focus)`).
3. **Lighthouse Audit**:
   - Correr Lighthouse en modo Incógnito (Mobile & Desktop).
   - Puntaje de Performance: `≥ 95`.
   - Puntaje de Accesibilidad: `100`.

---

## 6. Telemetry & Analytics Verification

1. Abrir la pestaña **Network** (Red) en DevTools y filtrar por `telemetry`.
2. Hacer clic en el botón `"EXPLORAR PIEZAS"` del Hero:
   - Debe despacharse una petición `POST` vía `sendBeacon` con el payload exacto:
     `{ "event": "cta_click", "cta_text": "EXPLORAR PIEZAS", "cta_target": "#drop-activo", "section": "hero", "timestamp": "..." }`.
3. Desplazarse a través del 25%, 50%, 75% y 100% de la página:
   - Se debe emitir una petición única por cada hito de `scroll_depth` sin bloquear el hilo principal (0 ms de bloqueo).
