# Research Document: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Feature Branch**: `032-hero-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Completed  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/spec.md)

---

## 1. Decisiones de Arquitectura y Diseño Técnico

### Decisión 1: Estructura de Persistencia y Extensión del Modelo en `storefront_settings`
- **Decisión**: Extender la carga útil (JSON Schema y esquema Pydantic) de la sección `'hero'` dentro de la tabla `zaven.storefront_settings` incorporando dos atributos opcionales de tipo referencia multimedia: `background_image_light` y `background_image_dark`. Cada uno almacenará la estructura estándar `MediaRef` (`media_asset_id`, `url`, `alt_text`).
- **Racionalidad**:
  - Reutiliza al 100% la infraestructura modular de configuración de storefront establecida en la especificación 031 (`specs/031-storefront-content-management`), donde cada sección de la pantalla de inicio gestiona su ciclo de vida en `draft_payload` y `published_payload`.
  - Mantiene la atomicidad de publicación: ambos fondos se guardan y publican de forma conjunta con los textos y botones del Hero bajo el control de concurrencia optimista (`revision_id`).
  - Cero migraciones destructivas ni tablas accesorias innecesarias, preservando el principio KISS y YAGNI (Constitución §III).
- **Alternativas descartadas**:
  - *Tabla relacional dedicada `zaven.hero_backgrounds`*: Descartada por sobreingeniería; disgregaría la configuración del Hero rompiendo la atomicidad del borrador y exigiendo transacciones cruzadas.
  - *Variables de entorno estáticas en frontend*: Descartada porque violaría el criterio de aceptación central que exige al administrador gestionar los fondos sin requerir despliegues de código.

---

### Decisión 2: Entrega en API Pública y Estrategia de Fallbacks por Defecto
- **Decisión**: La vista de base de datos `zaven.v_public_storefront_settings` (o la capa de servicio FastAPI en `GET /v1/storefront`) resolverá de forma determinista las URLs de `background_image_light` y `background_image_dark`. Si el valor es `null` o vacío, se inyectarán las URLs canónicas de los activos predeterminados del sistema: `/images/hero/hero-bg-default-light.webp` y `/images/hero/hero-bg-default-dark.webp`.
- **Racionalidad**:
  - Cumple rigurosamente el requerimiento FR-005 y SC-003: la respuesta del storefront entrega ambas URLs en una única petición HTTP inicial, evitando peticiones subsecuentes al conmutar entre temas.
  - El frontend recibe un contrato garantizado libre de nulos, simplificando la lógica de renderizado en Astro y eliminando condiciones de carrera durante la hidratación.
- **Alternativas descartadas**:
  - *Devolver valores nulos y delegar la resolución de URLs por defecto en el cliente*: Descartada porque fragmenta las fuentes de verdad y expone al cliente a desincronizaciones si cambian las rutas base de los activos estáticos.

---

### Decisión 3: Mecanismo de Renderizado, Transición Suave (Crossfade) y Cero CLS
- **Decisión**: En el componente frontend `Hero.astro`, el renderizado se implementa mediante dos capas contenedoras de fondo superpuestas (`.hero-bg-layer--light` y `.hero-bg-layer--dark`) con posicionamiento absoluto (`position: absolute; inset: 0;`), `background-size: cover; background-position: center;`, y controladas por el atributo `data-theme` en `<html>`:
  - `html[data-theme="light"] .hero-bg-layer--light { opacity: 1; pointer-events: none; }`
  - `html[data-theme="light"] .hero-bg-layer--dark { opacity: 0; pointer-events: none; }`
  - `html[data-theme="dark"] .hero-bg-layer--dark { opacity: 1; pointer-events: none; }`
  - `html[data-theme="dark"] .hero-bg-layer--light { opacity: 0; pointer-events: none; }`
  - Transición: `transition: opacity 300ms ease; will-change: opacity;`
  - Respeto a accesibilidad: `@media (prefers-reduced-motion: reduce) { .hero-bg-layer { transition: none !important; } }`
  - Prevención de CLS: Contenedor con altura mínima fija o calculada mediante `min-height: calc(100svh - var(--header-height))`, dimensiones estructurales inmutables y color base de fondo semántico (`var(--surface-base)`).
- **Racionalidad**:
  - La propiedad CSS `background-image` no admite interpolación nativa fluida entre URLs distintas; alternar directamente la URL en un único elemento causaría un parpadeo blanco (flicker) mientras el navegador decodifica el nuevo mapa de bits.
  - El uso de dos capas superpuestas con transición de `opacity` está totalmente acelerado por hardware (GPU compositor), mantiene el layout inmóvil (`CLS = 0.00`), y permite una conmutación visual instantánea percibida (< 100 ms).
- **Alternativas descartadas**:
  - *Conmutación dinámica vía JavaScript reescribiendo estilos inline*: Descartada por riesgo de parpadeo visual, acoplamiento innecesario al hilo principal de JS y mayor propensión a CLS.

---

### Decisión 4: Blindaje Multimedia, Sanitización SVG y Detección de Políglotas (ADR-0007 / Constitución §IV)
- **Decisión**: Reutilizar el pipeline administrativo de medios (`POST /admin/v1/media/upload`), reforzando la validación en el backend:
  1. Tipos MIME permitidos: `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`.
  2. Tamaño máximo estricto: 10 MB (10,485,760 bytes).
  3. Dimensiones máximas según ADR-0007: ancho <= 8192 px, alto <= 8192 px, área <= 32 MP (33,554,432 px).
  4. Para `image/svg+xml`: Análisis sintáctico estricto mediante parser seguro, eliminación obligatoria de `<script>`, manejadores de eventos inline (`onload`, `onerror`, etc.), etiquetas `<foreignObject>`, y rechazo de definiciones de entidades externas (XXE).
  5. Rechazo categórico de archivos políglotas (archivos con cabeceras de imagen válidas pero scripts ejecutables incrustados como JavaScript o PHP).
- **Racionalidad**:
  - Cumple los principios constitucionales de seguridad y previene ataques de Cross-Site Scripting persistente (Stored XSS), descompresiones expansivas y envenenamiento de caché.
- **Alternativas descartadas**:
  - *Desactivar SVG por completo*: Descartada porque el usuario y la especificación aprobaron explícitamente admitir SVG vectoriales para fondos de alta definición e ilustraciones de autor, siempre que cuenten con desinfección rigurosa.

---

### Decisión 5: Accesibilidad Visual y Contraste WCAG AA (Ratio 4.5:1)
- **Decisión**: Incorporar un pseudo-elemento o capa de atenuación semántica (`.hero-scrim-overlay`) posicionado inmediatamente sobre las capas de fondo y por debajo del contenido textual:
  - En modo oscuro: Degradado radial/lineal oscuro semántico (`linear-gradient(to bottom, rgba(23, 23, 23, 0.45), rgba(23, 23, 23, 0.85))`).
  - En modo claro: Degradado claro semántico (`linear-gradient(to bottom, rgba(241, 236, 228, 0.40), rgba(241, 236, 228, 0.85))`).
  - Textos con sombras suaves semánticas (`text-shadow`) para blindar el contraste tipográfico contra fondos con alta varianza cromática local.
- **Racionalidad**:
  - Garantiza que cualquier fotografía o ilustración cargada por el administrador cumpla automáticamente con el ratio de contraste mínimo de 4.5:1 exigido por WCAG 2.1 AA para texto normal y 3:1 para titulares grandes, sin requerir procesamiento manual de la imagen.
