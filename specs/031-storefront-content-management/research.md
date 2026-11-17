# Technical Research: Storefront Content Management System (CMS)

**Feature**: `031-storefront-content-management`  
**Date**: 2026-11-16  
**Status**: Completed (Phase 0)  

---

## 1. Decisiones de Arquitectura y Persistencia

### Decisión 1: Estructura de Persistencia en PostgreSQL (Modular vs Monolítica)

- **Decisión**: Utilizar una tabla relacional `zaven.storefront_settings` particionada lógicamente por clave de sección (`section_key text PRIMARY KEY`), conteniendo columnas separadas para el borrador (`draft_payload jsonb NOT NULL`) y el contenido publicado (`published_payload jsonb NOT NULL`), una bandera de estado (`has_pending_draft boolean NOT NULL DEFAULT false`), un token de concurrencia optimista (`revision_id uuid NOT NULL DEFAULT gen_random_uuid()`) y metadatos de auditoría (`published_at`, `published_by`, `updated_at`, `updated_by`).
- **Secciones normalizadas**:
  1. `'branding'`: Logotipos Header, Header flotante y Footer (Dark / Light).
  2. `'hero'`: Insignia, H1, lead, CTA primario, proof strip e imagen de portada con alt text.
  3. `'tagline'`: Etiqueta y manifiesto de autor completo.
  4. `'benefits'`: Insignia, H2, subtítulo y colección de hasta 4 tarjetas de beneficios con iconos.
  5. `'how_it_works'`: Insignia, H2, subtítulo y 3 pasos fijos numerados con iconos.
  6. `'drop_gallery'`: Eyebrow, H2 del pasillo, pistas de desplazamiento y texto de tag.
  7. `'social_proof'`: Insignia, H2, subtítulo, 1 a 4 estadísticas y testimonios dinámicos.
  8. `'faq'`: Insignia, H2, subtítulo y colección dinámica de preguntas/respuestas.
  9. `'final_cta'`: Insignia, H2, descripción, botón de acción, divisor y bloque lead capture.
- **Justificación**:
  - **Aislamiento de fallos modular (Principio I & Resiliencia)**: Si la configuración de una sección específica resulta corrupta o incompleta, dicha sección activa su fallback estático de forma independiente sin voltear el resto de la página.
  - **Eficiencia operativa y transaccional**: Al modificar una sección (ej. agregar una pregunta en FAQ), la transacción solo actualiza y bloquea la fila correspondiente, evitando reescribir un JSON monolítico de 30 KB.
  - **Gobernanza y trazabilidad (Principio V)**: Permite registrar diferencias (*diffs*) a nivel de sección en `audit.change_log` mediante el disparador existente `tg_change_log()`.
- **Alternativas descartadas**:
  - *Fila única con JSONB monolítico*: Descartada porque cualquier fallo de deserialización en una sección quiebra la página completa, y no permite guardar borradores parciales por sección sin riesgo de colisiones concurrentes.
  - *Tablas relacionales separadas por cada sección (9 tablas)*: Descartada por complejidad innecesaria y sobrecarga de migraciones (violación de KISS/YAGNI, Principio III).

---

### Decisión 2: Flujo de Borrador / Publicación y Aislamiento del Storefront

- **Decisión**: Implementar una separación estricta de dos capas de estado en cada sección:
  1. `draft_payload`: Espacio de trabajo del operador donde se guardan ediciones intermedias mediante `PUT /admin/v1/storefront/sections/{section_key}/draft`. No tiene impacto visual en el Storefront público.
  2. `published_payload`: Contenido inmutable consumido por el Storefront público mediante `GET /v1/storefront`.
  3. Promoción explícita vía `POST /admin/v1/storefront/publish`: Valida que los campos obligatorios de todas las secciones estén presentes y copia atómicamente `draft_payload` a `published_payload`, marcando `has_pending_draft = false` y refrescando `published_at` y `published_by`.
  4. Descarte vía `POST /admin/v1/storefront/draft/discard`: Reemplaza `draft_payload` con el contenido actual de `published_payload`, restableciendo el estado del borrador.
- **Justificación**:
  - Evita la publicación accidental de contenido incompleto o en revisión durante campañas comerciales.
  - Cumple rigurosamente con los criterios de aceptación [FR-015](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L189-L195) y [SC-002](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L240-L241).
- **Alternativas descartadas**:
  - *Publicación directa sin borrador*: Descartada por solicitud explícita del usuario (`Q1: B`) y por riesgo operativo de exhibir errores tipográficos en vivo.
  - *Historial de versiones completas en tabla paralela*: Descartada para la fase actual; la trazabilidad histórica de versiones queda garantizada por `audit.change_log` en PostgreSQL sin introducir modelos redundantes.

---

### Decisión 3: Seguridad de Contenidos, Sanitización e Inmunidad Web

- **Decisión**: Implementar un blindaje multicapa en backend y frontend:
  1. **Backend (Validación & Sanitización Determinista)**:
     - Modelos Pydantic v2 congelados (`frozen=True`) derivados de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`.
     - Sanitización de texto plano y enriquecido mediante política estricta de escape de caracteres HTML (`html.escape` o `bleach` en modo estricto) neutralizando scripts (`<script>`), atributos de eventos (`onload`, `onerror`), esquemas de URI ejecutables (`javascript:`, `data:text/html`).
     - Rechazo de atributos que propicien DOM Clobbering (prohibición de `id` o `name` conflictivos).
  2. **Multimedia & Uploads (ADR-0007 / Constitución ZAVEN)**:
     - Reutilización centralizada del endpoint `POST /admin/v1/media/upload` y del servicio `CloudinaryService`.
     - Límite duro de tamaño: 10 MB (10,485,760 bytes).
     - Validación obligatoria por *magic bytes* (`filetype` / `media_security.detect_mime_type`) para admitir únicamente `image/svg+xml`, `image/webp`, `image/png`, `image/jpeg` y `image/avif`.
     - Desinfección estricta de SVG mediante `media_security.sanitize_svg` (eliminación de scripts, `<foreignObject>`, `<iframe>`, entidades externas XXE).
     - Deduplicación transparente por hash SHA-256 en `zaven.media_assets`.
  3. **Frontend (Astro)**:
     - Renderizado seguro por defecto (Astro escapa automáticamente expresiones `{value}`).
     - En iconos SVG donde se requiere inyección, se valida que provengan de `media_assets` o biblioteca local de Phosphor Icons desinfectada.
- **Justificación**:
  - Cumple estrictamente con el Principio IV de la Constitución (Seguridad, Privacidad y Habeas Data) y con los criterios [FR-014](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L182-L188) y [FR-019](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L205-L208).
- **Alternativas descartadas**:
  - *Almacenamiento binario en PostgreSQL (BYTEA)*: Prohibido expresamente por la Constitución (Principio V / Restricciones Expresas).

---

### Decisión 4: Adaptabilidad Cromática de Logotipos y Rendimiento Visual

- **Decisión**:
  - **Identidad de Marca**: Se gestionan 2 variantes cromáticas independientes:
    - `logo_dark`: Diseñado para fondos oscuros (Asfalto `#171717`).
    - `logo_light`: Diseñado para fondos claros (Marfil `#F1ECE4`).
  - **Header Principal y Footer**: Renderizan ambas imágenes en el HTML con clases `.isologo-negativo` y `.isologo-positivo`. Las reglas CSS basadas en `:root:not([data-theme="light"])` y `:global([data-theme="light"])` controlan la visibilidad de forma instantánea sin FOUC (*Flash of Unstyled Content*).
  - **Header Flotante (LiquidHeaderCapsule)**: La cápsula inmersiva monitorea la sección activa bajo el observador de desplazamiento (IntersectionObserver). Cuando la sección activa cruza un fondo claro (`data-theme="light"` o luminancia relativa Y >= 0.18), conmuta dinámicamente al logotipo Light con una transición CSS de 300 ms.
  - **Reserva de Espacio (CLS < 0.05)**: Todos los contenedores de logotipos e imágenes fijan explícitamente atributos `width`, `height` y propiedades CSS `aspect-ratio` para evitar cualquier Cumulative Layout Shift durante la carga.
- **Justificación**:
  - Satisface [FR-002](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L119-L122), [FR-004](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L123-L124) y [SC-009](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L254-L256).

---

### Decisión 5: Sincronización SEO / AEO y Schema.org FAQPage

- **Decisión**:
  - El componente de FAQ y el layout principal [PublicLayout.astro](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/layouts/PublicLayout.astro) / [index.astro](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/pages/index.astro) reciben dinámicamente las preguntas y respuestas publicadas.
  - La estructura JSON-LD `schemaData` de `index.astro` se construye programáticamente a partir de `storefrontContent.faq.items`.
  - Si la API no responde, se genera el bloque Schema.org utilizando las preguntas estáticas por defecto (*fallback*).
- **Justificación**:
  - Garantiza sincronización 100% fiel entre lo que visualiza el usuario en el acordeón y lo que indexan los motores de búsqueda y asistentes de IA (AEO), cumpliendo [FR-012](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L175-L176) y [SC-007](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L249-L250).

---

### Decisión 6: Modo Demostración (Offline / Aislado)

- **Decisión**:
  - Extender [demo-storage.ts](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/lib/demo-storage.ts) con la clave de sesión `zaven:demo:storefront_settings`.
  - Proveer semillas iniciales completas en `frontend/src/lib/demo-seeds.ts` que reflejen los textos e imágenes estáticos actuales de ZAVEN.
  - Implementar métodos `DemoStorage.getStorefrontSettings()`, `DemoStorage.saveStorefrontDraft()`, `DemoStorage.publishStorefront()` y `DemoStorage.discardStorefrontDraft()`.
  - El cliente [api.ts](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/lib/api.ts) y [public-api.ts](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/lib/public-api.ts) delegan automáticamente a `DemoStorage` cuando `SessionManager.isDemoActive()` es `true`.
- **Justificación**:
  - Cumple estrictamente con [FR-018](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L203-L204) y con el estándar de desarrollo de ZAVEN (navegación completa en navegador sin backend activo).

---

### Decisión 7: Control de Concurrencia y Resiliencia de Sesión

- **Decisión**:
  - Cada registro en `zaven.storefront_settings` incluye `revision_id uuid NOT NULL DEFAULT gen_random_uuid()` y `updated_at timestamptz`.
  - En peticiones `PUT`, el cliente envía la cabecera `If-Match: "<revision_id>"` o el campo `revision_id` en el body.
  - Si el `revision_id` en base de datos no coincide, la API retorna HTTP `409 Conflict` con código de error `CONCURRENT_MODIFICATION`.
  - En el frontend, ante sesión expirada (HTTP 401), se dispara el evento `zaven:auth-expired`, se respaldan los valores del formulario en `sessionStorage` (`zaven:draft_backup:<section_key>`), y se despliega el modal in-situ [ReauthModal.astro](file:///D:/PROYECTOS%20PYTHON/ZAVEN/frontend/src/components/ReauthModal.astro) para reanudar sin perder información.
- **Justificación**:
  - Satisface [FR-021](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md#L214-L218) y previene la pérdida accidental de trabajo de los operadores.
