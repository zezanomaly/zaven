# Quickstart & Verification Guide: Scroll-Driven Animations

**Feature**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Status**: Ready for Implementation  
**Audience**: Frontend Engineers, Motion UX Designers & QA Automation

---

## 1. Prerequisites & Environment Setup

Asegurar que el entorno de desarrollo cumple con los estándares del proyecto ZAVEN:

- **Node.js**: `v20.x` o superior (LTS recomendado).
- **Package Manager**: `npm` v10.x+.
- **Navegadores de Prueba**:
  - **Chromium** (Google Chrome / Edge v115+): Validación nativa de CSS `animation-timeline: view()` y `view-timeline-name`.
  - **Firefox / Safari anterior a v18**: Validación del motor de degradación progresiva TypeScript rAF (`raf-fallback.ts`).
  - **Emulador Móvil**: Chrome DevTools Device Mode (iPhone 14 / Pixel 7 a 390px-412px de ancho) para verificar el carrusel táctil con scroll-snap.

### Comandos de Preparación

Desde la raíz del repositorio (`D:\PROYECTOS PYTHON\ZAVEN`):

```bash
# 1. Verificar integridad del árbol de dependencias (presupuesto estricto: 0 kB agregados)
npm ls --prefix frontend --prod --json

# 2. Iniciar servidor de desarrollo en puerto local
npm run dev --prefix frontend
# Acceder a: http://localhost:4321/
```

---

## 2. Automated Test Execution (Vitest & Astro Check)

Todas las pruebas deben ejecutarse y reportar 100% de éxito conforme al Principio II de la Constitución de ZAVEN:

### 2.1. Verificación de Tipos y Compilación Estática
```bash
# Validación de esquemas Astro y TypeScript estricto
npm run check --prefix frontend

# Compilación de producción (SSG)
npm run build --prefix frontend
```
*Resultado Esperado*: 0 errores de tipado en TypeScript estricto y 0 advertencias de build.

### 2.2. Ejecución de la Suite de Pruebas Unitarias
```bash
# Ejecutar suite completa de tests de componentes y animaciones
npm test --prefix frontend
```

#### Cobertura Específica de Tests para Scroll-Driven Animations:
- `frontend/src/tests/social-proof-scroll.test.ts`: Valida cálculo de `--scroll-distance`, traslación horizontal `translate3d(calc(-100% + 100vw), 0, 0)`, z-index 10 y layout sticky (`FR-001`, `FR-002`, `SC-001`).
- `frontend/src/tests/mobile-scroll-snap.test.ts`: Valida anulación de sticky en `< 768px`, activación de `scroll-snap-type: x mandatory` y ausencia total de trampas de scroll (`FR-002`, `FR-020`, `SC-002`).
- `frontend/src/tests/faq-staggered-reveal.test.ts`: Valida rango `entry 10% entry 40%`, aislamiento de propiedades animadas (`transform`, `opacity`), y operación nativa del acordeón `<details>/<summary>` con teclado (`FR-003`, `FR-004`, `SC-003`).
- `frontend/src/tests/cta-magnetic-scale.test.ts`: Valida escala `0.96 -> 1.0` y micro-impulso de flecha `translateY(3px)` en `cover 35% cover 65%` (`FR-005`, `SC-004`).
- `frontend/src/tests/lead-capture-grounding.test.ts`: Valida puesta a tierra de interacción en `:focus-within` (`transform: none !important`), aislamiento de viewport con `dvh`/`svh`, y presencia estricta del campo honeypot señuelo (`FR-006`, `FR-007`, `SC-005`).
- `frontend/src/tests/scroll-motion-accessibility.test.ts`: Valida neutralización inmediata ante `prefers-reduced-motion: reduce`, contraste WCAG 2.1 AA y target táctil `>= 44px` (`FR-008`, `SC-006`).
- `frontend/src/tests/anchor-sync.test.ts`: Valida sincronización atómica 0ms al aterrizar por deep-link hash (`#drop-activo`, `#faq`) (`FR-009`, `SC-007`).

---

## 3. Dependency Budget Audit (0 kB Added Check)

Conforme a la restricción no negociable del proyecto, queda terminantemente prohibida la instalación de dependencias externas como GSAP, ScrollTrigger, Locomotive Scroll, o Framer Motion:

```bash
# Auditar dependencias directas de producción
npm ls --prefix frontend --prod --depth=0
```

*Criterio de Aceptación*:
- Ningún paquete adicional registrado en `dependencies` de `frontend/package.json`.
- Incremento neto de dependencias en runtime: **0 kB**.

---

## 4. Manual Verification Scenarios (DevTools & Browser Inspection)

### Escenario 1: Desplazamiento Horizontal en Prueba Social (Desktop)
1. Abrir Chrome/Edge en `http://localhost:4321/` con resolución `>= 1024px`.
2. Desplazarse verticalmente hacia la sección `#social-proof-showcase`.
3. **Verificar**:
   - El marco se fija en el borde superior (`position: sticky; top: 0`).
   - El desplazamiento de la rueda del ratón hacia abajo desplaza la tira flex de testimonios suavemente de derecha a izquierda.
   - El encabezado flotante permanece en `z-index: 50` sobre el marco fijado (`z-index: 10`).
   - Al terminar de mostrar la última tarjeta de testimonio, el contenedor se libera fluidamente y el usuario continúa hacia el FAQ.

### Escenario 2: Resiliencia Móvil y Carrusel Táctil (< 768px)
1. Activar Device Mode en DevTools (`Ctrl + Shift + M`) seleccionando un dispositivo móvil (e.g. iPhone 14, 390px).
2. Recorrer la página verticalmente a través de `#social-proof-showcase`.
3. **Verificar**:
   - El marco sticky NO se activa (`position: relative; height: auto`).
   - El scroll vertical nunca se bloquea ni se intercepta (Cero Scroll-Jacking).
   - Las tarjetas de testimonios se desplazan horizontalmente deslizando con el dedo (swipe) con alineación magnética (`scroll-snap-type: x mandatory`).

### Escenario 3: Cascada Escalonada en Preguntas Frecuentes (FAQ)
1. Desplazarse hacia `#faq-showcase`.
2. Observar la entrada de cada elemento `<details class="faq-item">`.
3. **Verificar**:
   - Cada pregunta se desvanece de `opacity: 0` a `1` y asciende `16px` individualmente entre el 10% y el 40% de su entrada al viewport.
   - Presionar `Tab` para navegar por teclado entre preguntas. El foco `:focus-visible` se dibuja nítido sin recortes.
   - Pulsar `Enter` o `Espacio` en un resumen `<summary>`. El acordeón se despliega instantáneamente y la flecha rota 180° sin interferencia del scroll.

### Escenario 4: Escala Magnética y Micro-Impulso en CTA
1. Desplazarse hacia el bloque superior de `#final-cta-showcase`.
2. Observar la tarjeta `.final-cta-card`.
3. **Verificar**:
   - La tarjeta interpola visualmente su escala desde `0.96` hasta `1.0` y opacidad de `0.8` a `1.0` en el centro del viewport (`cover 25% cover 55%`).
   - En el botón primario `#final-primary-cta`, la flecha realiza una micro-traslación de `translateY(3px)` en `cover 35% cover 65%`.

### Escenario 5: Estabilidad Interactiva en Formulario de Captación (Puesta a Tierra)
1. Desplazarse al bloque inferior del CTA donde se encuentra el formulario de captación (`LeadCaptureForm.astro`).
2. Hacer clic en el campo de entrada de correo electrónico (`#lead-email-input`).
3. **Verificar**:
   - En el instante en que el campo obtiene el foco (`:focus-within`), cualquier transformación de escala o traslación se cancela de inmediato (`transform: none !important; transition: none !important;`).
   - En dispositivos móviles emulados con teclado virtual abierto, el contenedor permanece estable sin oscilaciones ni saltos gracias a `min-height: 100dvh`.
   - Inspeccionar el DOM: el campo señuelo `<input name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position: absolute; left: -9999px; ...">` permanece presente, invisible e inaccesible al usuario legítimo.

### Escenario 6: Neutralización Total ante Movimiento Reducido
1. En Chrome DevTools, abrir el menú de opciones (tres puntos) -> *More tools* -> *Rendering*.
2. En la opción *Emulate CSS media feature prefers-reduced-motion*, seleccionar `prefers-reduced-motion: reduce`.
3. Recorrer las cuatro secciones.
4. **Verificar**:
   - Todas las secciones se muestran al 100% de opacidad de manera estática (`opacity: 1`).
   - Todas las transformaciones se neutralizan (`transform: none`).
   - No hay fijaciones sticky forzadas ni retardos de revelado. Todo el contenido es inmediatamente legible.

### Escenario 7: Sincronización Inmediata en Enlaces Profundos (#hash)
1. Cargar directamente en el navegador la URL con ancla: `http://localhost:4321/#drop-activo` o `http://localhost:4321/#faq`.
2. **Verificar**:
   - La página aterriza de forma exacta en la sección destino sin temblores ni saltos visuales retardados.
   - Las secciones previas no sufren desfases geométricos gracias a la rutina de sincronización forzada a 0ms en arranque (`syncDirectAnchorLanding`).

### Escenario 8: Motor de Degradación Progresiva (rAF Fallback)
1. Abrir Firefox (donde `animation-timeline: view()` no está habilitado por defecto) o deshabilitar `CSS.supports` en consola.
2. Comprobar que el elemento `<html>` recibe la clase `.has-js-scroll-timeline`.
3. Desplazarse por las secciones.
4. **Verificar**:
   - El bucle `raf-fallback.ts` toma el control a través de `IntersectionObserver` y actualiza el desplazamiento horizontal de Prueba Social y las opacidades con suavidad a 60 fps.

---

## 5. Performance & Frame-rate Audit Protocol (DevTools 60 FPS)

Para certificar el cumplimiento de `SC-001` y la Constitución:

1. Abrir Chrome DevTools -> pestaña **Performance**.
2. Configurar CPU Throttling a **4x slowdown** para simular dispositivos de gama media.
3. Iniciar la grabación de perfil (*Record*).
4. Realizar un desplazamiento continuo a velocidad moderada (~600 px/s) desde el inicio de Prueba Social hasta el pie de página.
5. Detener la grabación y analizar:
   - **Tasa de Cuadros**: Sostenida en 60 FPS (línea verde continua sin caídas a rojo/amarillo).
   - **Duración de Frame**: Menor a `16.6 ms` por frame en escritorio, menor a `8.0 ms` en operaciones de GPU.
   - **Main Thread Activity**: Cero tareas largas (*Long Tasks* > 50 ms) vinculadas a eventos de scroll.
   - **Cumulative Layout Shift (CLS)**: Exactamente `0.000`. Cero layout shifts registrados durante todo el recorrido.
