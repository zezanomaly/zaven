# Phase 0 Research: Header Vivo con Cápsula de Cristal Líquido Interactivo

**Feature**: `028-interactive-liquid-header`  
**Date**: 2026-11-11  
**Status**: Completed  
**Spec Reference**: [spec.md](./spec.md)  

---

## 1. Arquitectura del Motor de Simulación del Fluido Viscoso

### Decision
Implementar una simulación hidrodinámica bidimensional euleriana (basada en ecuaciones simplificadas de Navier-Stokes para fluidos incompresibles viscosos) ejecutada enteramente en GPU mediante shaders WebGL2 montados en Three.js (`three@^0.170.0`), utilizando técnica de búferes alternados de renderizado (*ping-pong Framebuffer Objects - FBO*).

### Rationale
- **Presupuesto de CPU**: La simulación en GPU descarga el hilo principal de JavaScript, requiriendo menos de 1.2 ms de CPU por cuadro para la actualización de coordenadas y despacho del renderizado, asegurando una tasa sostenida de 60 cuadros por segundo (frame budget < 16.6 ms).
- **Alineación con el proyecto**: Three.js ya está instalado en `frontend/package.json` (`^0.170.0`) y dispone de soporte tipado en TypeScript.
- **Calidad visual orgánica**: El método de Navier-Stokes en FBO permite estelas continuas de dispersión molecular ("tinta en agua"), disipación gradual de velocidad y difusión cromática suave sin la discontinuidad geométrica de las partículas rígidas.

### Alternatives Considered
- **Canvas 2D / ImageData en CPU**: Descartado categóricamente. El cálculo por píxel de fluidos en CPU satura el hilo principal del navegador, generando caídas de framerate a < 25 fps y bloqueando eventos de entrada (*input latency / INP*).
- **Partículas SPH (Smoothed-Particle Hydrodynamics)**: Descartado. Requiere decenas de miles de partículas individuales y un pase pesado de marcha de cubos (*metaballs*) para lucir continuo, lo que triplica el consumo de memoria y ancho de banda térmico.
- **Shaders CSS / SVG `feTurbulence` puros sin WebGL**: Descartado. Incapaz de responder con vectores direccionales dinámicos al puntero, carece de inercia hidrodinámica y no puede generar eyección de gotas con reabsorción por gravedad.

---

## 2. Refracción Óptica del Cristal Líquido sobre Contenido Subyacente

### Decision
Implementar un sistema de refracción óptica en dos planos:
1. **Filtro de Desplazamiento Óptico Dinámico**: La simulación de fluido exporta un gradiente de deformación espacial acotado a ≤ 4 píxeles (equivalente a un índice de refracción IOR sutil de ~1.08), el cual modula una textura normal dinámica proyectada sobre el contenido que transita por debajo mediante composición acelerada.
2. **Sustrato de Cristal Base**: El fondo de la cápsula combina `backdrop-filter: blur(12px)` con un acabado vítreo semitransparente, manteniendo la legibilidad de textos y fotos subyacentes con contraste estricto.

### Rationale
- **Preservación del DOM**: Permite que el contenido del Hero y las secciones editoriales continúen siendo nodos HTML nativos, completamente indexables, seleccionables y accesibles por lectores de pantalla, sin requerir la duplicación de la escena web en un canvas.
- **Cumplimiento de Límites**: La restricción dura de desplazamiento a ≤ 4 px garantiza que los titulares y enlaces que transiten por debajo de la cápsula nunca se distorsionen hasta el punto de perder legibilidad.

### Alternatives Considered
- **HTML-to-Canvas Screenshot Pipeline**: Descartado. Intentar clonar el árbol DOM en texturas de canvas a 60 fps introduce una sobrecarga masiva de memoria, rompe la accesibilidad y viola el principio de no interferencia comercial.
- **Filtro estático sin distorsión reactiva**: Descartado. La especificación exige explícitamente refracción viva y deformación óptica sutil producida por el movimiento del fluido.

---

## 3. Modelo Matemático y Físico de Microinteracciones Hápticas

### Decision
Modelar las dinámicas de interacción mediante ecuaciones y parámetros físicos deterministas acoplados al ciclo de simulación:
1. **Estela del cursor**: Inyección de velocidad y densidad con distribución gaussiana normalizada ($\sigma = 12\text{px}$), ancho base de 14–20 px y vida media de disipación óptica $t_{1/2} = 300\text{ms}$.
2. **Viscosidad en reposo**: Detección de inactividad con temporizador de 200 ms continuos de inmovilidad del cursor; al cumplirse, el coeficiente de viscosidad cinemática $\nu$ transiciona de $0.001$ a $0.05$ a lo largo de 400 ms, consolidando el reposo pleno a los 600 ms totales.
3. **Impulso radial por clic**: Inyección instantánea de impulso de choque esférico con radio máximo $R_{\text{max}} = 48\text{px}$, acompañado de 6 a 12 microgotas balísticas generadas proceduralmente con persistencia visible de 350 a 450 ms y decaimiento completo en 600 ms (±50 ms).
4. **Pulsación continua (*hold*)**: Disparo único del impulso inicial, seguido de una micro-tensión superficial oscilatoria con radio acotado a ≤ 8 px en el punto de contacto; al soltar, el fluido relaja al estado base en 300 ms.
5. **Agitación por scroll vertical**: Medición de velocidad en listener pasivo; si $|v_{\text{scroll}}| > 800\text{px/s}$, se inyecta una fuerza inercial vertical $F_y = \min(|v_{\text{scroll}}| / 2000, 1.0) \times 8\text{px}$ amortiguada con función crítica en 450 ms.
6. **Amortiguación perimetral**: Cuando el cursor sale de la cápsula, el vector cinético residual se desacelera a cero en 150 ms en el límite perimetral sin desbordar el radio de 32 px ni cortarse de golpe.

### Rationale
- Elimina cualquier ambigüedad de diseño y asegura que la experiencia háptica se sienta predecible, elegante y consistente en todas las sesiones.
- Permite la formulación de pruebas unitarias con aserciones exactas en Vitest.

### Alternatives Considered
- **Valores aleatorios o heurísticos no acotados**: Descartados para prevenir turbulencias caóticas que puedan deslucir la imagen de marca de alta costura y diseño de autor.

---

## 4. Detección de Capacidades, Modo Respetuoso y Fallback < 50ms

### Decision
Implementar una compuerta estricta de evaluación en dos fases:
1. **Fase Estática (Cero Carga en Dispositivos Incompatibles)**:
   - Antes de instanciar WebGL o Three.js, un micro-controlador evalúa:
     * `window.matchMedia('(prefers-reduced-motion: reduce)').matches`
     * `window.matchMedia('(max-width: 767px), (pointer: coarse)').matches`
   - Si cualquiera es verdadero, se activa inmediatamente el **Modo Respetuoso**: cápsula sólida estática con 85% de opacidad base de fondo y `backdrop-filter: blur(30px)`, suprimiendo por completo la carga e inicialización de Three.js.
2. **Fase Dinámica de Resiliencia (< 50ms)**:
   - Verificación de contexto WebGL2 en un canvas efímero sin renderizado.
   - Si la creación del contexto falla, o si se produce el evento `webglcontextlost`, el sistema conmuta de inmediato a la clase CSS `.is-fallback` (idéntica al modo respetuoso) en menos de 5 ms, desmontando los recursos gráficos y evitando pantallas en blanco o bloqueos.

### Rationale
- Garantiza cumplimiento absoluto de los criterios SC-005 y SC-007.
- Respeta la batería y el rendimiento térmico en dispositivos móviles y cumple con las directrices de accesibilidad WCAG 2.1 AA.

### Alternatives Considered
- **Cargar Three.js condicionalmente después de evaluar**: Es exactamente la arquitectura elegida para aislar la carga pesada.
- **Reintentar creación de contexto en bucle**: Descartado; generaría tirones de rendimiento (*jank*) y degradaría la navegación comercial.

---

## 5. Rendimiento, Core Web Vitals e Inmunidad Comercial

### Decision
1. **Estabilidad Dimensional (CLS = 0.000)**:
   - El contenedor del encabezado se renderiza en `index.astro` con dimensiones fijas de layout (`height: 64px; position: sticky; top: 16px;`) y margen reservado de antemano. No hay desplazamiento acumulativo de diseño.
2. **Prioridad del Hilo Comercial (0ms Retraso en "Añadir a la bolsa") y Convivencia de Capas**:
   - La arquitectura de capas formaliza la jerarquía `HeaderLayerHierarchy` coordinada con los tokens globales de ZAVEN:
     * Nivel Global: Header anclado en `--z-layer-2-header-floating: 40` (scrollY=0) y `--z-layer-3-header-scrolled: 45` (condensado), respetando el backdrop móvil (`--z-layer-5-backdrop: 50`) y cajón de menú (`--z-layer-6-drawer: 60`).
     * Contexto Local de la Cápsula (`LiquidHeaderCapsule`):
       - Sub-estrato 1 (`z-index: 1`): Canvas WebGL2 montado progresivamente en slot `data-liquid-canvas-slot="capsule"`, con `pointer-events: auto` para clics de salpicadura en superficie libre.
       - Sub-estrato 2 (`z-index: 2`): Sustrato de refracción óptica vítrea con `pointer-events: none`.
       - Sub-estrato 3 (`z-index: 3`): Enlaces (`.nav-link`), isotipo y `ThemeToggle`, con `pointer-events: auto` nativo prioritario, asegurando que los clics comerciales se procesen inmediatamente sin pasar por el pipeline de Three.js ni sufrir retrasos de renderizado.
3. **Patrón de Mejora Progresiva (Progressive Enhancement)**:
   - `LiquidHeaderCapsule.astro` se crea como un contenedor SSR semántico delimitado que reserva espacio visual con fallback sólido listo. La inyección del canvas Three.js se ejecuta exclusivamente tras evaluar positivamente el soporte de WebGL2 y puntero fino en el cliente, eliminando dependencias bloqueantes al renderizar.
4. **Pausa Automática en Segundo Plano**:
   - Integración con `document.visibilityState` (`visibilitychange` event): la simulación se congela instantáneamente al ocultar la pestaña y se reanuda suavemente al volver.
   - Integración con `IntersectionObserver`: si el header sale del viewport al desplazarse a secciones profundas, el bucle `requestAnimationFrame` se suspende.

### Rationale
- Cumple estrictamente con las directrices de la Constitución de ZAVEN y garantiza que ningún proceso estético interfiera con la tasa de conversión comercial.

---

## Conclusión de Investigación

Todas las decisiones técnicas satisfacen de forma verificable los 15 requerimientos funcionales (`FR-001` a `FR-015`) y los 8 criterios de éxito medibles (`SC-001` a `SC-008`), proporcionando las bases para la modelización de datos en `data-model.md` y los contratos en `contracts/`.
