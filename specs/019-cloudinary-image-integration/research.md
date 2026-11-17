# Phase 0: Research & Technical Architecture Decisions

**Feature**: `019-cloudinary-image-integration`  
**Date**: 2026-10-31  
**Status**: Completed  

---

## 1. Decision 1: Resolución Canónica de URLs en Backend vs. SDK Cliente (`astro-cloudinary`)

### Decisión
La API backend desarrollada en **FastAPI** resolverá y entregará las URLs canónicas completas (`cover_public_url` y `public_url`) ya transformadas y optimizadas (`f_auto,q_auto`), mientras que el frontend en **Astro 5** consumirá un componente nativo ligero (`CloudinaryImage.astro`) con utilidades de Tailwind CSS.

### Justificación
1. **Desacoplamiento arquitectónico:** El frontend de Astro no debe conocer secretos de infraestructura ni depender de un SDK específico de Cloudinary (`astro-cloudinary`). Esto permite que futuros clientes (aplicaciones móviles, feeds de marketplace, sindicación de catálogo) reciban URLs de medios listas para consumir.
2. **Cero sobrecarga de bundle:** Evita inyectar dependencias pesadas de terceros en el build de Astro.
3. **Consistencia de contrato:** Centraliza la lógica de formateo y evita errores de hardcoding (como el cloud name `demo` que causaba los errores 404 actuales).

### Alternativas Evaluadas
- **`astro-cloudinary` (`CldImage`):** Paquete comunitario para Astro. Descartado porque exige configurar variables de entorno públicas en el cliente (`PUBLIC_CLOUDINARY_CLOUD_NAME`), introduce acoplamiento a una biblioteca no oficial de Astro Core y genera inconsistencias si el backend ya almacena `public_id` con prefijos de carpeta.
- **Construcción manual ad-hoc en componentes Astro:** Descartado porque provocó el problema actual: múltiples componentes concatenando strings de forma inconsistente (`ProductCard.astro` apuntando a `demo` y `[slug].astro` inyectando rutas relativas).

---

## 2. Decision 2: Autorización de Dominios Remotos en Astro 5 (`image.remotePatterns`) y CSP

### Decisión
Configurar formalmente `image.remotePatterns` en [frontend/astro.config.mjs](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/astro.config.mjs) autorizando:
```javascript
image: {
  remotePatterns: [
    {
      protocol: 'https',
      hostname: 'res.cloudinary.com',
      pathname: '/**'
    }
  ]
}
```
y declarar la directiva de seguridad de contenido (CSP) en [frontend/src/layouts/PublicLayout.astro](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/layouts/PublicLayout.astro):
```html
<meta http-equiv="Content-Security-Policy" content="img-src 'self' data: https://res.cloudinary.com;" />
```

### Justificación
1. **Cumplimiento de Astro 5 Core:** En Astro 5, el optimizador de imágenes y la función `inferSize` bloquean estrictamente cualquier activo remoto cuyo origen no esté declarado en `remotePatterns`.
2. **Seguridad SSR y Build-Time:** Previene vulnerabilidades de SSRF (Server-Side Request Forgery) al restringir la descarga de imágenes externas únicamente al CDN autorizado de la marca.
3. **Defensa en Profundidad (CSP):** La directiva explícita `img-src 'self' data: https://res.cloudinary.com;` previene inyecciones XSS de imágenes no autorizadas a la vez que permite la carga y redirecciones HTTP 301/302 legítimas desde el CDN de Cloudinary.
4. **Soporte de redirecciones CDN:** Astro sigue automáticamente redirecciones HTTP 301/302 de Cloudinary siempre que el destino cumpla con el patrón autorizado.

### Alternativas Evaluadas
- **`image.domains: ['res.cloudinary.com']`:** Sintaxis anterior que solo admite strings de host y no permite restringir protocolos ni sub-rutas. Se prefiere `remotePatterns` por ser el estándar recomendado en Astro 5.

---

## 3. Decision 3: Estrategia de Resiliencia y Fallback Multicapa

### Decisión
Implementar un esquema de respaldo en 3 niveles:
1. **Nivel Contrato (FastAPI):** Si una prenda no tiene portada asignada (`cover_storage_key IS NULL`), el backend serializa explícitamente `cover_public_url: null` sin romper la estructura tipada.
2. **Nivel Componente (Astro):** Si la URL provista es nula o vacía, el componente inyecta por defecto el activo local `/assets/prototipo_zaven.jpeg`.
3. **Nivel Navegador (Evento `onerror`):** Si la URL existe pero el CDN responde con HTTP 404, 403, 401 o falla la conexión, la etiqueta `<img>` ejecuta:
   `onerror="this.onerror=null; this.src='/assets/prototipo_zaven.jpeg';"`
   y emite una advertencia no bloqueante de observabilidad en la consola de depuración.

### Justificación
Elimina completamente las imágenes rotas y los marcadores de posición defectuosos del navegador, preservando la estética de la tienda ante cualquier contingencia.

---

## 4. Decision 4: Estandarización de Base de Datos PostgreSQL

### Decisión
En estricto apego al Principio V de la Constitución de ZAVEN:
1. Toda consulta parametrizada a PostgreSQL empleará placeholders `%s` (o parámetros nombrados `%(param)s`), erradicando placeholders posicionales `?`.
2. Toda inserción en `zaven.media_assets` o tablas asociadas utilizará cláusulas `RETURNING id` en lugar de `cursor.lastrowid`.
3. Las conexiones se centralizarán a través del adaptador `database_config.py` / pool `app.db.Database`.

### Justificación
Evita fallos de sintaxis en el controlador `psycopg3` y garantiza la integridad de las transacciones con trazabilidad de auditoría.
