# Technical Research & Architecture Decisions: Rediseño Inmersivo de Drop Gallery

**Feature Branch**: `021-immersive-drop-gallery`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Contexto y Objetivos Técnicos

El objetivo del rediseño inmersivo de la sección **Drop Gallery** en el Storefront de ZAVEN consiste en transformar la exhibición de camisetas aisladas en un pasillo tridimensional curado, donde cada elemento expuesto representa una colección de autor activa (`live`), simbolizada visualmente por una prenda real seleccionada de manera pseudoaleatoria y determinista, bajo una atmósfera estética permanente de alto contraste (*Luxury Dark Room*).

Para garantizar un rendimiento estricto (60 FPS en escritorio / 30 FPS en móvil, INP < 200ms, CLS = 0, VRAM ≤ 64MB) y compatibilidad total con la arquitectura híbrida de Astro 5 (Constitución §III y §V), se estructuran las siguientes decisiones de ingeniería.

---

## 2. Decisiones de Investigación (Decisions, Rationales & Alternatives)

### D-01: Motor Gráfico y Librería 3D

- **Decisión**: Integrar **Three.js** (`three` ~0.170.0) mediante importaciones modulares directas (Tree-shaking) encapsuladas en un módulo cliente desacoplado (`frontend/src/scripts/drop-gallery/`), consumido como componente dinámico en Astro.
- **Razón**: 
  - Three.js es el estándar de facto para aceleración WebGL en la web con mínimo overhead comparado con motores completos como Babylon.js o PlayCanvas.
  - No requiere frameworks reactivos pesados (React/Vue/Svelte), adaptándose naturalmente al modelo de componentes e islas ligeras de Astro 5.
  - Permite control manual granular del ciclo de renderizado (`requestAnimationFrame`), gestión de contextos WebGL, carga de texturas y liberación estricta de memoria VRAM (`dispose()`).
- **Alternativas consideradas**:
  - *Babylon.js*: Descartado por excesivo peso del bundle (~1.2MB mínimo) y abstracciones innecesarias para una escena de pasillo cinemático con planos y perchas.
  - *React Three Fiber (R3F)*: Descartado porque añadiría la sobrecarga del runtime de React a una página de inicio optimizada para SSG en Astro 5.
  - *CSS 3D Transforms nativo*: Descartado por limitaciones severas en niebla volumétrica (*fog*), iluminación direccional especular sobre texturas doradas, filtrado anisotrópico y colisiones precisas por raycasting.

---

### D-02: Mecánica de Desplazamiento y Cinemática de Cámara (Scroll Pinning)

- **Decisión**: Implementar un contenedor de recorrido (*track*) con altura de `600vh` (`600svh` en dispositivos móviles) con un contenedor visual anclado de forma pegajosa (`position: sticky; top: 0; height: 100vh / 100svh`), mapeando el progreso normalizado de scroll $[0.0, 1.0]$ linealmente al eje Z de la cámara de $Z = 5.0$ a $Z = -18.0$.
- **Razón**:
  - Elimina el *scroll hijacking*: el usuario preserva el scroll nativo de su sistema operativo y navegador con aceleración inercial por hardware sin interferencias artificiales.
  - El anclaje mediante CSS `position: sticky` garantiza un desanclaje (*unpinning*) natural y libre de tirones cuando el usuario sobrepasa el 100% de la sección, devolviendo el flujo al documento.
  - El cálculo del progreso $[0.0, 1.0]$ se calcula mediante `window.scrollY` normalizado con el `offsetTop` de la sección en un callback pasivo amortiguado por `requestAnimationFrame`.
- **Alternativas consideradas**:
  - *Captura manual de eventos wheel / touch (Scroll Hijacking)*: Descartada terminantemente por atentar contra la usabilidad móvil y violar las directrices de accesibilidad y naturalidad de navegación.
  - *Librería externa GSAP ScrollTrigger*: Descartada para evitar añadir dependencias de terceros y sobrepeso al bundle cuando un cálculo lineal en un `IntersectionObserver` y RAF toma menos de 40 líneas de código TypeScript puro.

---

### D-03: Optimización de Texturas y Carga Diferida Espacial (*Spatial Lazy Loading*)

- **Decisión**: Configurar la descarga de texturas multimedia a través de transformaciones automáticas de Cloudinary con los parámetros `f_auto,q_auto:good,w_1024,h_1024,c_limit`, acotando el DPR del renderizador a `Math.min(window.devicePixelRatio, 2.0)` y aplicando carga diferida espacial (*spatial lazy loading*) cuando la cámara se encuentra a una distancia longitudinal $Z \le 8.0\text{m}$ de la percha, con un búfer de precarga de 2 colecciones contiguas.
- **Razón**:
  - Previene picos de consumo de ancho de banda y bloqueo de memoria GPU en la carga inicial de la página.
  - Las colecciones al final del pasillo ($Z \approx -18.0\text{m}$) no descargan sus imágenes hasta que el usuario avanza por el pasillo.
  - Los formatos WebP/AVIF reducen el tamaño de textura entre un 60% y un 80% respecto a JPEG convencional.
  - Si una textura tarda más de 4.0s o falla por red, se conmuta limpiamente a un material neutro institucional (`#14120F` con borde `#C4A672`) sin arrojar errores visuales rotos.
- **Alternativas consideradas**:
  - *Carga ansiosa (Eager loading) de todas las texturas en el arranque*: Descartada por saturar el hilo de decodificación y exceder el presupuesto de VRAM en dispositivos móviles de gama baja.
  - *Texturas en baja resolución fijas*: Descartada por mermar la calidad visual exigida para los detalles de autor de ZAVEN.

---

### D-04: Gestión del Ciclo de Vida, Instancia Única de WebGL y Ahorro en Reposo

- **Decisión**: Implementar un patrón de instancia única (Singleton / Reutilización controlada) para el `WebGLRenderer`, acoplado a un `IntersectionObserver` (con `rootMargin: '50px'`) y al evento `visibilitychange`. Registrar limpieza completa en `disconnectedCallback`, `astro:before-swap` y `pagehide`.
- **Razón**:
  - Los navegadores imponen límites estrictos sobre la cantidad simultánea de contextos WebGL activos (usualmente 8 a 16); si un usuario navega entre rutas SPA en Astro sin destruir el contexto, se produce el error irreversible `"Too many active WebGL contexts"`.
  - La suspensión del bucle de animación (`cancelAnimationFrame`) cuando la sección queda fuera del viewport o la pestaña pasa a segundo plano (`document.visibilityState === 'hidden'`) reduce el uso de CPU a < 2% y ahorra batería.
  - Al reingresar al viewport, la reactivación se ejecuta en menos de 16ms sin parpadeos.
  - La liberación explícita vía `.dispose()` sobre geometrías, materiales y texturas previene fugas de memoria VRAM (aislando el consumo total a $\le 64\text{MB}$).
- **Alternativas consideradas**:
  - *Bucle de animación continuo permanente*: Descartado por provocar sobrecalentamiento y drenaje continuo de batería del dispositivo.
  - *Re-crear el canvas y contexto en cada interacción*: Descartado por latencia perceptible y parpadeos en pantalla.

---

### D-05: Selección Pseudoaleatoria y Persistencia Determinista de Pieza Representativa

- **Decisión**: Seleccionar en cliente una prenda real por colección al inicializar la Drop Gallery usando un algoritmo de barajado pseudoaleatorio determinista y almacenar el mapa `{ [collectionSlug]: productSlug }` en `sessionStorage` bajo la clave `zaven:drop_gallery_selection`.
- **Razón**:
  - Cumple la regla de negocio: la unidad de navegación es la colección, pero la exhibición se apoya en una prenda real diferente.
  - Persiste durante toda la sesión activa de la pestaña: si el usuario navega a `/colecciones/[slug]` y regresa con el botón Atrás, la prenda exhibida se mantiene idéntica, eliminando parpadeos o sustituciones indeseadas.
  - Al abrir una nueva pestaña, se renueva la selección garantizando frescura comercial.
- **Alternativas consideradas**:
  - *Selección fija en build time (SSG)*: Descartada porque todos los usuarios verían siempre la misma prenda fija para cada colección.
  - *Cookies o LocalStorage permanente*: Descartada porque impediría la rotación natural en sesiones futuras del cliente.

---

### D-06: Paleta Luxury Oscura Permanente (*Dark Room Showcase*)

- **Decisión**: Estructurar la sección Drop Gallery como una "Caja Negra Inmersiva Fija" (`data-theme="dark"` permanente en su contenedor), desacoplada del tema global claro/oscuro del resto del sitio.
- **Razón**:
  - Alineado con la decisión arquitectónica clarificada: el pasillo tridimensional opera como una sala de exhibición de lujo nocturna (`#0D0C0B` de fondo, acento dorado `#C4A672`, textos marfil `#EDE6D6`).
  - Las sombras 3D y la niebla cálida requieren un fondo negro para lograr el contraste volumétrico editorial.
  - Cumple la Constitución §III: no se duplican componentes ni vistas para soportar múltiples temas; la sección define sus tokens locales de forma estricta.
- **Alternativas consideradas**:
  - *Conmutar a modo claro*: Descartada porque la iluminación y niebla WebGL en fondos blancos se lavan visualmente y pierden profundidad dramática.

---

### D-07: Resiliencia y Modo Degradado Bidimensional (2D Fallback)

- **Decisión**: Detectar la disponibilidad de WebGL en el montaje inicial del componente (`WebGLRenderingContext` o soporte de aceleración gráfica). Si no está disponible o falla la inicialización del contexto, ocultar el lienzo tridimensional y renderizar una cuadrícula editorial accesible de 1 columna (móvil), 2 columnas (tableta) y 3 columnas (escritorio).
- **Razón**:
  - Asegura que el 100% de los usuarios puedan acceder a la información de las colecciones activas sin excepciones no controladas ni pantallas en blanco.
  - Respeta los mismos datos, enlaces de navegación (`/colecciones/[slug]`) y estilos de la paleta Luxury.
- **Alternativas consideradas**:
  - *Mostrar un mensaje de error solicitando habilitar WebGL*: Descartado por atentar contra la experiencia de usuario y romper el embudo de conversión.

---

### D-08: Accesibilidad Universal (WCAG 2.1 AA) y Adaptación de Movimiento

- **Decisión**: Asignar `tabindex="-1"` al elemento `<canvas>`, implementar marcadores laterales interactivos con roles ARIA `role="tablist"` y `role="tab"`, dotar a la ficha descriptiva de semántica `role="dialog"` con captura de foco accesible (`aria-modal="true"`), y respetar `prefers-reduced-motion` sustituyendo interpolaciones de cámara por transiciones instantáneas de 0ms.
- **Razón**:
  - Los usuarios que navegan mediante teclado no pueden interactuar directamente con meshes 3D dentro de un canvas; los marcadores HTML paralelos brindan paridad funcional total.
  - Cumple los requerimientos de navegación con teclado (`Tab`, flechas, `Enter`, `Escape`), áreas táctiles $\ge 44\text{px}$ y contraste de color $\ge 3:1$ y $14.8:1$.
- **Alternativas consideradas**:
  - *Dejar el canvas como único elemento interactivo*: Descartado por violar los estándares mínimos de accesibilidad y la Constitución §IV.

---

## 3. Resumen de Tecnologías y Versiones

| Componente | Selección | Rol en la Arquitectura |
|---|---|---|
| **Motor 3D** | `three` (^0.170.0) | Renderizado WebGL, geometrías, materiales PBR, luces, niebla y raycasting. |
| **Framework Web** | Astro 5.0 | Pre-renderizado de colecciones (SSG), componente contenedor e hidratación. |
| **Tipado** | TypeScript 5.6+ / `@types/three` | Seguridad estática de contratos, estados y tipos matemáticos. |
| **Estilos** | CSS Vanilla (@layer / tokens) | Tokens Luxury oscuros, layout sticky 600vh/svh y drawer adaptable. |
| **Pruebas** | Vitest 2.1+ | Pruebas unitarias de selección de prendas, contratos y adaptaciones de scroll. |
