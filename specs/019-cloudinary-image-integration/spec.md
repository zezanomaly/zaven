# Feature Specification: Cloudinary Storefront Image Integration & Delivery

**Feature Branch**: `019-cloudinary-image-integration`

**Created**: 2026-10-31

**Status**: Draft (Subsanado tras Auditoría de Calidad - Cobertura 100%)

**Input**: User description: "Diagnóstico integral de integración entre Astro, FastAPI, PostgreSQL y Cloudinary: corrección del flujo de persistencia, serialización y renderizado de imágenes para garantizar su visualización correcta y responsiva en el catálogo público."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualización fluida y sin enlaces rotos en el catálogo público (Priority: P1)

Como comprador que navega por la página de inicio y las páginas de colecciones de ZAVEN,  
quiero ver las fotografías de portada de cada camiseta con alta fidelidad y carga inmediata,  
para poder explorar el catálogo visualmente y reconocer el diseño de cada prenda sin encontrar imágenes rotas ni marcadores de posición defectuosos.

**Why this priority**: Es la vitrina principal de la tienda. Si las imágenes fallan (HTTP 404), la confianza del comprador se desploma inmediatamente y se imposibilita el proceso de compra.

**Independent Test**: Acceder a la página principal (`/`) y al listado de colecciones (`/colecciones`); todas las tarjetas de producto deben desplegar su fotografía de portada real correspondiente a la prenda.

**Acceptance Scenarios**:

1. **Given** un catálogo con piezas publicadas que tienen imágenes asociadas en el almacenamiento en la nube,  
   **When** un visitante ingresa a la página principal o listado de colecciones,  
   **Then** cada tarjeta de producto debe presentar su imagen de portada nítida, preservando la proporción vertical (4:5) mediante contenedores `aspect-[4/5]`, y sin reportar errores HTTP 404.
2. **Given** un visitante navegando en un dispositivo móvil con pantalla táctil,  
   **When** se desplaza verticalmente por la cuadrícula de productos,  
   **Then** las imágenes deben cargarse progresivamente mediante carga diferida nativa (`loading="lazy"`, `decoding="async"`) sin generar saltos de maquetación (*layout shifts*).

---

### User Story 2 - Inspección detallada del arte en la ficha técnica de producto (Priority: P1)

Como comprador interesado en una camiseta de autor específica,  
quiero ver la fotografía principal en gran tamaño y los detalles de estampado en alta resolución dentro de la ficha de producto,  
para evaluar minuciosamente el trazo, la técnica de serigrafía y los acabados textiles antes de iniciar la compra por WhatsApp.

**Why this priority**: Las camisetas de ZAVEN son piezas ilustradas de edición limitada; la apreciación del arte y la textura en la ficha técnica es el factor determinante para la conversión.

**Independent Test**: Acceder a `/productos/[slug]` (ej. `/productos/distorsion`); la imagen principal y las vistas de detalle deben cargarse desde la ubicación canónica y permitir la interacción de zoom.

**Acceptance Scenarios**:

1. **Given** un usuario que hace clic en una tarjeta de producto desde el catálogo,  
   **When** se abre la página de detalle `/productos/[slug]`,  
   **Then** la fotografía editorial principal debe cargarse sin requerir archivos locales inexistentes en el servidor web y responder con código de éxito HTTP 200.
2. **Given** un slug de producto inexistente o no publicado en `/productos/[slug]`,  
   **When** se solicita la página o endpoint,  
   **Then** el sistema debe responder con HTTP 404 y un payload tipado de error `{ "detail": { "code": "product_not_found", "message": "Pieza no encontrada." } }`.
3. **Given** un usuario que interactúa con la galería de detalles de estampación o activa el visor de acercamiento (*zoom*),  
   **When** se solicita la ampliación de la ilustración,  
   **Then** el visor modal debe desplegar el activo de alta resolución correspondiente al detalle de serigrafía sin distorsión (proporción cuadrada `aspect-square` / `1:1`), garantizando accesibilidad mediante navegación por teclado (`Escape` para cerrar, atrapamiento de foco `Tab`, `role="dialog"` y `aria-modal="true"`).

---

### User Story 3 - Visualización resiliente y estados de respaldo ante contingencias (Priority: P2)

Como comprador navegando en condiciones de conectividad inestable o explorando una prenda cuyo activo esté temporalmente no disponible,  
quiero ver una ilustración de respaldo de la marca en lugar de un icono de imagen rota,  
para mantener una experiencia de navegación estética, coherente y confiable.

**Why this priority**: Previene la degradación visual de la interfaz ante eventuales caídas de red o registros de prueba sin activos cargados.

**Independent Test**: Configurar un producto con un identificador de imagen deliberadamente inválido o nulo y comprobar que la interfaz presenta la imagen institucional de respaldo.

**Acceptance Scenarios**:

1. **Given** un producto publicado que no tiene imagen de portada vinculada (`cover_storage_key: null`),  
   **When** el backend serializa la respuesta,  
   **Then** debe retornar `cover_storage_key: null` y `cover_public_url: null` sin omitir las propiedades del contrato.
2. **Given** una imagen cuyo enlace remoto no responde (HTTP 404, 401, 403 o fallo de red),  
   **When** el navegador ejecuta el evento `onerror`,  
   **Then** el componente debe sustituir automáticamente la fuente por el gráfico institucional `/assets/prototipo_zaven.jpeg` sin desbordar el contenedor ni bloquear la navegación, emitiendo una advertencia no bloqueante de observabilidad en consola.

---

### User Story 4 - Sincronización entre carga administrativa y visualización pública (Priority: P3)

Como administrador de la marca que sube una nueva fotografía de prenda desde el panel de control,  
quiero que el activo quede inmediatamente enlazado y disponible para el catálogo público con control estricto de acceso,  
para que los clientes aprecien el nuevo lanzamiento sin requerir ajustes manuales en los archivos de la aplicación ni comprometer secretos del servidor.

**Why this priority**: Automatiza el ciclo de vida de los activos multimedia desde la administración hasta la entrega final al cliente con seguridad operacional.

**Independent Test**: Subir una imagen en el panel de administración, asignarla como portada de una prenda y comprobar que se visualiza de inmediato en el catálogo público.

**Acceptance Scenarios**:

1. **Given** una imagen subida exitosamente al almacenamiento en la nube desde el backoffice,  
   **When** el administrador la asocia como portada de un producto publicado,  
   **Then** la consulta pública del producto debe proveer la URL absoluta de entrega hacia el almacenamiento en la nube sin requerir recompilación manual.
2. **Given** una petición no autenticada hacia los endpoints administrativos de carga o eliminación multimedia (`POST /admin/v1/media-assets` o `DELETE /admin/v1/media-assets/{id}`),  
   **When** un visitante anónimo o cliente del storefront intenta ejecutarlos,  
   **Then** el sistema debe rechazar la solicitud con HTTP 401 Unauthorized o HTTP 403 Forbidden.
3. **Given** la subida de un archivo multimedia en administración,  
   **When** se procesa la solicitud,  
   **Then** el archivo debe validarse contra un tamaño máximo estricto de 10 MB (10.485.760 bytes), tipos MIME permitidos (`image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`) y límite de tasa operativo.
4. **Given** una interrupción o indisponibilidad en el proveedor Cloudinary,  
   **When** la API backend intenta comunicarse con el servicio,  
   **Then** el backend debe capturar la excepción y responder con un error estructurado `ApiError` (HTTP 502 `cloud_provider_error` o HTTP 503 `cloudinary_not_configured`) sin filtrar trazas de depuración (*stack traces*) ni credenciales secretas.

---

### Edge Cases

- **Resolución jerárquica de URLs**: La normalización de rutas en frontend y backend debe regirse por un orden de precedencia estricto:
  1. Si la ruta comienza con `/` o `data:` -> Tratar como recurso local o embebido.
  2. Si comienza con `http://` o `https://` -> Utilizar como URL absoluta; si pertenece a Cloudinary, inyectar transformaciones automáticas (`f_auto,q_auto,w_<ancho>,c_limit`).
  3. Si es una clave relativa (`zaven/...`) -> Ensamblar URL canónica de entrega pública: `https://res.cloudinary.com/<cloud_name>/image/upload/f_auto,q_auto,w_<ancho>,c_limit/<storage_key>`.
  4. Si es `null`, vacía o ante error de carga -> Reemplazar por `/assets/prototipo_zaven.jpeg`.
- **Dimensiones responsivas y breakpoints**: Para evitar sobrecarga en redes móviles, las imágenes responsivas deben generarse mediante variantes `srcset` con anchos de breakpoint: `360w`, `480w`, `640w`, `800w`, `1080w`, `1200w`, y la regla de adaptación de visualización: `sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"`.
- **Pantallas de alta densidad de píxeles (Retina / OLED)**: Los anchos superiores (800w a 1200w) permiten a navegadores en pantallas 2x y 3x seleccionar densidades nítidas sin pixelación.
- **Activos multimedia decorativos vs informativos**: Si una imagen es marcada como puramente decorativa (`is_decorative: true`), el atributo accesible `alt` debe estar presente pero vacío (`alt=""`). Si es informativa (`is_decorative: false`), el `alt_text` descriptivo (1 a 300 caracteres) es obligatorio.
- **Expectativas CORS**: Las imágenes públicas de catálogo renderizadas mediante etiquetas estándar `<img>` no requieren cabeceras ni preflight CORS. El atributo `crossorigin` no debe incluirse salvo en escenarios donde la imagen deba ser manipulada en memoria mediante `<canvas>` o WebGL.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE proveer URLs canónicas, absolutas y seguras (HTTPS) para todos los activos multimedia visibles públicamente, utilizando el tipo de entrega pública predeterminado de Cloudinary (`res.cloudinary.com/<cloud_name>/image/upload/...`).
- **FR-002**: El contrato de datos público entre FastAPI y Astro DEBE incluir explícitamente en el esquema `ProductCardOut`: `cover_storage_key: string | null` y `cover_public_url: string | null`. En el esquema `MediaOut` DEBE incluir `storage_key: string` y `public_url: string`, garantizando consistencia idéntica en `/v1/products`, `/v1/products/{slug}` y `/v1/collections/{slug}/products`.
- **FR-003**: La capa de presentación en Astro DEBE autorizar explícitamente el origen remoto en [astro.config.mjs](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/astro.config.mjs) mediante `image.remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/**' }]`, y la política de seguridad de contenido (CSP) DEBE declarar `img-src 'self' data: https://res.cloudinary.com;` permitiendo redirecciones HTTP 301/302 de CDN.
- **FR-004**: Los contenedores de renderizado de imagen DEBEN mantener estrictamente la relación de aspecto mediante clases de maquetación dedicadas (`aspect-[4/5]` para prendas textiles y `aspect-square` para detalles cuadrados 1:1) acompañadas de atributos `width` y `height` intrínsecos para eliminar el desplazamiento acumulado de diseño (CLS < 0.05).
- **FR-005**: La entrega de imágenes DEBE aplicar automáticamente optimización de formato y calidad mediante los parámetros `f_auto` y `q_auto`, acotando el reescalado a límites proporcionales `w_<ancho>,c_limit` sin deformar las proporciones originales.
- **FR-006**: Todas las imágenes fuera del primer pliegue visual (*viewport* inicial) DEBEN implementar carga diferida nativa (`loading="lazy"`) y decodificación asíncrona (`decoding="async"`).
- **FR-007**: La interfaz DEBE disponer de un mecanismo de recuperación (*fallback*) activado ante `null` en datos o mediante el evento `onerror="this.onerror=null; this.src='/assets/prototipo_zaven.jpeg';"` que sustituya la imagen fallida por el gráfico institucional de respaldo sin alterar la maquetación.
- **FR-008**: Los identificadores de cuenta y configuraciones de almacenamiento DEBEN provenir de variables de entorno centralizadas (prefijo `ZAVEN_` o estándar `CLOUDINARY_*`). Las credenciales secretas (`CLOUDINARY_API_SECRET`, `CLOUDINARY_API_KEY`) NUNCA deben exponerse en bundles de cliente, HTML ni respuestas de API públicas. La interfaz cliente únicamente podrá acceder a variables no sensibles con prefijo `PUBLIC_` (ej. `PUBLIC_CLOUDINARY_CLOUD_NAME`). El servidor backend debe abortar el arranque (*fail-fast*) en entorno de producción si las credenciales de almacenamiento no están configuradas.
- **FR-009**: Las consultas de acceso a datos relacionadas con piezas y multimedia en PostgreSQL DEBEN ejecutarse con parámetros seguros `%s` (nunca `?`), utilizar cláusulas `RETURNING id` en sentencias de inserción de activos multimedia (nunca `cursor.lastrowid`), y centralizar estrictamente la gestión de conexiones mediante `database_config.py` / adaptador de pool `app.db.Database`.
- **FR-010**: Los metadatos de redes sociales OpenGraph (`og:image`) y Twitter Cards (`twitter:image`), así como los esquemas de datos estructurados Schema.org JSON-LD (`Product.image` y `ImageObject.contentUrl`), DEBEN construirse utilizando la URL canónica absoluta resuelta de Cloudinary (`cover_public_url` o `public_url`).
- **FR-011**: Las respuestas de los endpoints públicos de catálogo (`/v1/products`, `/v1/products/{slug}`, `/v1/collections`) DEBEN incluir la cabecera HTTP `Cache-Control: public, max-age=30` para optimizar la entrega mediante CDN y navegador sin desincronizar la disponibilidad de stock.

---

### Key Entities *(include if feature involves data)*

- **Media Asset (Activo Multimedia)**: Representa el archivo fotográfico almacenado en la nube. Atributos esenciales en base de datos (`zaven.media_assets`): identificador numérico interno `id` (nunca expuesto en vistas públicas), identificador de almacenamiento (`storage_key`), URL canónica de entrega resuelta (`public_url: string`), tipo de contenido (`mime_type: string`), dimensiones nativas (`width_px: int`, `height_px: int`), tamaño en bytes (`byte_size: int`), resumen criptográfico (`checksum_sha256: str`), texto alternativo (`alt_text: str | null`) e indicador de imagen decorativa (`is_decorative: bool`).
- **Product Media Link (Vinculación Multimedia de Prenda)**: Relación entre una pieza de indumentaria y un activo multimedia (`zaven.product_media`). Proyectada en `zaven.v_public_product_media` sin exponer identificadores internos: rol visual (`role`: `'cover'`, `'gallery'`, `'print_detail'`, `'fabric_detail'`, `'fit_reference'`), posición de ordenamiento (`position: int`) y variante cromática asociada (`color_code: str | null`). Cuando una prenda posee múltiples colores con portadas diferenciadas, `v_public_products.cover_storage_key` entrega la portada del color principal (o general), y `v_public_product_media` entrega la colección de portadas y vistas secundarias filtradas por `color_code`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las imágenes visibles en la página de inicio, catálogo de colecciones y ficha técnica cargan exitosamente sin registrar errores HTTP 404 ni 403 en la consola del navegador.
- **SC-002**: El desplazamiento acumulado de diseño (Cumulative Layout Shift - CLS) atribuible a la carga de imágenes se mantiene por debajo de 0.05 en todas las vistas públicas gracias a los contenedores con relación de aspecto intrínseca.
- **SC-003**: En el 100% de los casos en que se simule una falla de red o imagen inexistente, la interfaz presenta la imagen de respaldo institucional en menos de 100 milisegundos tras la activación del evento `onerror`.
- **SC-004**: La transferencia de datos por concepto de imágenes de catálogo se optimiza en al menos un 40% mediante la entrega de formatos modernos (WebP/AVIF) con `f_auto,q_auto`, medible mediante el pesaje comparativo de bytes transferidos frente al archivo original en bruto.

---

## Assumptions

- Las credenciales y el nombre de cloud de almacenamiento en la nube están aprovisionados y registrados en las variables de entorno del servidor.
- Los visitantes utilizan navegadores web que soportan atributos estándar HTML5 como `loading="lazy"`, `decoding="async"` y elementos de imagen responsiva `srcset`.
- Las proporciones fotográficas estándar de la marca ZAVEN corresponden a `4:5` (editorial textil) para tomas de cuerpo entero y portadas, y `1:1` para detalles de estampación.
- El servidor web y la cabecera CSP declaran la autorización para el origen seguro `https://res.cloudinary.com`.
