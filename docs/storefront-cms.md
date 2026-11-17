# Gestión del Storefront CMS (031 & 032)

Documentación técnica y operativa para la configuración y personalización del Storefront de ZAVEN a través del panel de administración y la API pública.

---

## 1. Gestión Independiente de Fondos del HERO por Tema (Feature 032)

A partir de la versión 032, el HERO de la pantalla de inicio permite configurar de forma independiente dos imágenes de fondo diferenciadas:
1. **Modo Claro (Light Mode)**: Imagen optimizada para superficies claras (`#F1ECE4` / Marfil).
2. **Modo Oscuro (Dark Mode)**: Imagen optimizada para superficies oscuras (`#171717` / Asfalto).

### Directrices Multimedia y Límites de Seguridad (ADR-0007)
- **Formatos admitidos**: `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`.
- **Tamaño máximo**: `<= 10 MB` (10,485,760 bytes).
- **Dimensiones máximas**: `<= 8192×8192 px`.
- **Área máxima**: `<= 32 MP` (33,554,432 píxeles).
- **Resolución recomendada**: `1920×1080 px` (relación de aspecto 16:9).
- **Sanitización estricta de SVG**: Se eliminan automáticamente etiquetas `<script>`, `<foreignObject>`, `<object>`, controladores de eventos inline (`onclick`, `onload`, `onerror`) y esquemas no seguros (`javascript:`). Se rechazan entidades externas XML (mitigación XXE).
- **Inspección anti-políglota**: Se rechazan de forma categórica archivos ráster que contengan código ejecutable incrustado (`<?php`, `eval(`, `<script`, etc.).

---

## 2. Operación desde el Panel Administrativo (`/admin/storefront`)

En la pestaña **SECCIÓN HERO**:
1. **Imagen de Portada (4:5)**: Fotografía principal de la prenda o modelo (540×675 px).
2. **Imagen de Fondo · Modo Light**:
   - Botón **Subir Imagen Light**: Permite cargar un archivo local directamente.
   - Botón **Restablecer**: Elimina la personalización y vuelve al fondo por defecto del sistema (`/images/hero/hero-bg-default-light.webp`).
   - Campo **URL del fondo claro**: Visualiza y edita la ruta o URL pública.
   - Campo **Texto alternativo**: Descripción opcional accesible o declarativo.
3. **Imagen de Fondo · Modo Dark**:
   - Botón **Subir Imagen Dark**: Permite cargar un archivo local directamente.
   - Botón **Restablecer**: Elimina la personalización y vuelve al fondo por defecto del sistema (`/images/hero/hero-bg-default-dark.webp`).
   - Campo **URL del fondo oscuro**: Visualiza y edita la ruta o URL pública.
   - Campo **Texto alternativo**: Descripción opcional accesible o declarativo.

### Control de Concurrencia Optimista
Cada actualización de borrador envía la cabecera `If-Match: <revision_id>`. Si otro operador modificó la sección concurrentemente, la API responde HTTP `409 Conflict` (`concurrency_conflict`), previniendo sobreescrituras accidentales.

---

## 3. Entrega en la API Pública (`GET /v1/storefront`)

La API pública expone concurrentemente ambas URLs en una sola llamada HTTP:
```json
{
  "hero": {
    "badge": "Drop Inaugural · Edición Limitada",
    "title": "Viste arte gráfico de autor sin uniformarte",
    "lead": "Prendas de corte exclusivo...",
    "cta_text": "EXPLORAR PIEZAS",
    "cta_destination": "#drop-activo",
    "proof_strip_text": "100 unidades numeradas por referencia",
    "cover_image": {
      "public_url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/cover.webp",
      "alt_text": "Camiseta de autor"
    },
    "background_image_light": "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-light.webp",
    "background_image_dark": "https://res.cloudinary.com/zaven/image/upload/v1/hero/hero-bg-dark.webp"
  },
  "updated_at": "2026-11-16T10:00:00Z"
}
```

### Cabecera de Caché OpenAPI
```http
Cache-Control: public, max-age=60, s-maxage=300
```

### Fallbacks Deterministas
Si alguna de las variantes no ha sido configurada en la base de datos, el backend inyecta automáticamente:
- Light: `/images/hero/hero-bg-default-light.webp`
- Dark: `/images/hero/hero-bg-default-dark.webp`

---

## 4. Renderizado en el Frontend (`Hero.astro`)

- **Capas Superpuestas**: Se renderizan dos elementos `.hero__bg-layer--light` y `.hero__bg-layer--dark` con `position: absolute; inset: 0; background-size: cover; background-position: center;`.
- **Conmutación Fluida**: Transición de opacidad de 300 ms gobernada por el atributo `data-theme` en la etiqueta `<html>`:
  - `html[data-theme="light"] .hero__bg-layer--light { opacity: 1; }`
  - `html[data-theme="light"] .hero__bg-layer--dark { opacity: 0; }`
  - `html[data-theme="dark"] .hero__bg-layer--dark { opacity: 1; }`
  - `html[data-theme="dark"] .hero__bg-layer--light { opacity: 0; }`
- **Accesibilidad y Reducción de Movimiento**:
  - `@media (prefers-reduced-motion: reduce)` fuerza la transición a `0 ms` inmediato.
- **Contraste WCAG AA**:
  - Capa `.hero__scrim-overlay` garantiza ratio de contraste `>= 4.5:1` para todos los textos y botones.
- **Estabilidad Dimensional**:
  - Al desacoplar completamente las capas del flujo de caja, el Cumulative Layout Shift (CLS) es estrictamente `0.00`.
- **Resiliencia ante Fallos de Red**:
  - El contenedor posee `background-color: var(--surface-base, var(--color-canvas-base))`. Si la descarga de la imagen remota falla, el fondo base semántico mantiene la estética y legibilidad íntegras.

---

## 5. Altura Adaptativa y Transición Continua entre Secciones

Para garantizar una integración visual ininterrumpida entre el HERO y la sección siguiente (`#tagline-reveal`):
- **Altura Orgánica (`min-height: 100dvh`)**: `.hero-cinematic-track` utiliza `min-height: 100vh; min-height: 100dvh; height: auto;` en lugar de una altura fija rígida de `140dvh`, adaptándose al tamaño real del viewport móvil/escritorio y previniendo bandas vacías inferiores.
- **Expansión Completa del Frame (`height: 100%`)**: `.hero-sticky-frame` declara `height: 100%; min-height: 100dvh; width: 100%;` asegurando que las capas de fondo con `position: absolute; inset: 0` cubran el 100% del área del track.
- **Eliminación de Separación Visual**:
  - `border-bottom: none` en `.hero-cinematic-track` elimina la línea divisoria de 1px.
  - `margin: 0; margin-bottom: 0;` en el HERO y `margin-top: 0;` en `.tagline-track` garantizan continuidad visual sin separaciones accidentales.
- **Background Sizing**: Las capas mantienen `background-size: cover; background-position: center;` tanto en modo claro como oscuro sin distorsiones ni márgenes laterales.
