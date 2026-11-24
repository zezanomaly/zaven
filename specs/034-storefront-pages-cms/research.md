# Research & Architectural Decisions: CMS de Páginas Institucionales, Comerciales y Legales del Storefront (`034-storefront-pages-cms`)

**Fecha**: 2026-11-23  
**Feature**: [spec.md](spec.md)  
**Objetivo**: Consolidar las decisiones técnicas de arquitectura, persistencia, seguridad, UX y sincronización de extremo a extremo fundamentadas en la ingeniería inversa del repositorio ZAVEN y la Constitución v1.3.0.

---

## 1. Arquitectura de Persistencia en PostgreSQL (`zaven.storefront_pages` vs. reutilizar `zaven.storefront_settings`)

- **Decision**: Crear una tabla dedicada `zaven.storefront_pages` y su vista pública `zaven.v_public_storefront_pages` (`WITH (security_barrier = true)`) mediante migración versionada par `0014_storefront_pages.up.sql` / `0014_storefront_pages.down.sql`, con trigger de auditoría `trg_storefront_pages_audit` (`audit.tg_log_change('page_key')`) y restricción de integridad en motor `CHECK` que blinda permanentemente la sección `#retracto` dentro de `terminos_y_condiciones`.
- **Rationale**:
  - **Integridad impuesta en motor (Principio I)**: Una restricción `CHECK` dedicada sobre `terminos_y_condiciones` (respaldada por función SQL inmutable `zaven.has_valid_retracto_section(jsonb)`) impide incluso a nivel de SQL eliminar la cláusula protegida `retracto`, alterar su `anchor_id` o duplicarla tanto en `draft_payload` como en `published_payload`.
  - **Cero regresiones en portada (`031`/`032`/`033`)**: `zaven.storefront_settings` y los contratos `/v1/storefront` y `/admin/v1/storefront` permanecen 100% intactos; la carga de la página principal `/` no se sobrecarga con documentos legales extensos ni con preguntas frecuentes categorizadas.
  - **Entrega liviana por página**: Permite servir tanto el paquete agregado (`GET /v1/pages`) como una página puntual (`GET /v1/pages/{page_key}`) en p95 < 50 ms.
- **Alternatives considered**:
  - *Extender `zaven.storefront_settings` con 5 `section_key` adicionales*: Descartado porque acoplaría el preflight de 9 secciones de portada con el de las 5 páginas, inflaría el payload de `/v1/storefront` en cada visita a `/` y rompería tests/contratos existentes de `storefront_service.py`.
  - *Esquema relacional hipernormalizado por tabla para cada bloque (`about_pillars`, `faq_categories`, `legal_clauses`, etc.)*: Descartado porque duplicaría cada tabla en versiones `draft`/`published`, complicaría las transacciones de borrador/descarte/publicación atómica y violaría KISS/YAGNI (Principio III).

---

## 2. Control de Concurrencia Optimista en Guardar, Descartar y Publicar (`FR-013`)

- **Decision**: Exigir control de concurrencia optimista **obligatorio** basado en `revision_id` (`uuid`) con bloqueo de fila `SELECT ... FOR UPDATE` en PostgreSQL para las **tres** mutaciones administrativas:
  - `PUT /admin/v1/pages/{page_key}/draft` → exige `expected_revision_id` obligatorio (`422` si se omite).
  - `POST /admin/v1/pages/publish` → exige `expected_revision_id` (publicación individual) o `expected_revisions: dict[page_key, UUID]` (publicación masiva).
  - `POST /admin/v1/pages/draft/discard` → exige `expected_revision_id` (descarte individual) o `expected_revisions: dict[page_key, UUID]` (descarte masivo).
  - Ante cualquier discrepancia, la transacción hace rollback limpio y retorna HTTP `409 Conflict` (`code="concurrency_conflict"`) incluyendo `details.page_key` y `details.current_revision_id`.
- **Rationale**: Garantiza cumplimiento estricto de `FR-013` y `US6 Escenario 3`, evitando que un operador sobrescriba, descarte o publique una versión modificada recientemente por otro administrador. En frontend, el manejador de `409` preserva intactos los cambios locales en pantalla y despliega un diálogo modal que exige confirmación explícita antes de recargar la versión del servidor.
- **Alternatives considered**:
  - *Concurrencia solo en `save_draft` (como en `031`)*: Descartado porque `FR-013` exige explícitamente concurrencia optimista también en `descartar` y `publicar`.

---

## 3. Gramática Cerrada de Formato Enriquecido y Saneamiento Anti-XSS (`FR-012`)

- **Decision**: Definir un analizador léxico puro y determinista de **gramática cerrada de 3 construcciones** sin soporte de HTML crudo ni `innerHTML` proveniente de entradas del usuario:
  1. `**texto**` → énfasis en negrita (`<strong>`), permitido en párrafos de `nosotros` y en párrafos e ítems de `politica_de_privacidad` y `terminos_y_condiciones`.
  2. `` `código` `` → notación técnica en línea (`<code>`), permitido en `politica_de_privacidad` y `terminos_y_condiciones`.
  3. `[texto visible](destino)` → enlace seguro (`<a>`), permitido en `politica_de_privacidad` y `terminos_y_condiciones`, validando `destino` contra la lista blanca taxativa: rutas internas que inicien con `/` (rechazando `//`), anclas `#`, `https://` y `mailto:`. Se rechazan explícitamente `http://`, `javascript:`, `data:`, `vbscript:` y caracteres de control.
  - En **Backend** (`backend/api/app/services/page_validators.py`): valida toda la entrada antes de persistir, rechaza protocolos prohibidos dentro de `[texto](destino)` y valida longitudes sobre el texto almacenado; cualquier `<`, `>`, etiquetas HTML o sintaxis fuera de la gramática se conservan/tratan como texto plano literal escapado al renderizar.
  - En **Frontend** (`frontend/src/lib/safe-rich-text.ts`): tokeniza la cadena con algoritmo lineal `O(n)` sin expresiones regulares vulnerables a ReDoS y construye nodos DOM reales con `document.createTextNode` / `document.createElement` (en cliente) o cadenas estrictamente escapadas con `escapeHtml` (en SSG Astro).
  - En el **Backoffice** (`frontend/src/scripts/pages/rich-text-toolbar.ts`): barra de herramientas accesible (`min-height: 44px`) con botones **Negrita**, **Notación técnica** (solo en páginas legales) e **Insertar enlace** (modal guiado con validación previa de destino) para perfiles no técnicos.
- **Rationale**: Neutraliza de raíz Stored XSS, Mutation XSS (mXSS), ReDoS y contaminación de prototipos (Principio IV), preserva al 100% los tokens visuales en temas claro y oscuro y ofrece una experiencia editorial simple para usuarios no técnicos.
- **Alternatives considered**:
  - *Editor WYSIWYG basado en HTML (`contenteditable` / Quill / TinyMCE) + DOMPurify*: Descartado porque introduce dependencias pesadas, riesgo de mXSS y estilos inline que rompen la consistencia claro/oscuro.
  - *Texto 100% plano sin formato*: Descartado porque las páginas vigentes (`nosotros.astro`, `politica-de-privacidad.astro`, `terminos-y-condiciones.astro`) usan negritas, enlaces `mailto:` y notación técnica (`anonymize_ip: true`).

---

## 4. Propagación Global del Número Oficial de WhatsApp en Todo el Storefront (`FR-005`, `SC-004`, Clarificación #2)

- **Decision**:
  - La página `contacto` es la única fuente de verdad del teléfono oficial de WhatsApp (`whatsapp.phone_display` validado como móvil colombiano `3XXXXXXXXX` o `+57 3XXXXXXXXX` normalizado a `whatsapp.phone_e164 = "573XXXXXXXXX"`).
  - Las respuestas públicas `GET /v1/pages` y `GET /v1/pages/{page_key}` incluyen siempre el campo de nivel superior `official_whatsapp_phone` (derivado del registro publicado de `contacto`, con respaldo institucional `573009876543`).
  - Se alinea `DEFAULT_ZAVEN_PHONE` en `frontend/src/lib/whatsapp.ts` a `'573009876543'` (resolviendo la discrepancia histórica detectada en ingeniería inversa donde el texto mostraba `+57 300 987 6543` pero `whatsapp.ts` enlazaba a `573001234567`).
  - Se crea `frontend/src/lib/whatsapp-sync.ts` que mantiene en memoria el número oficial publicado (`getOfficialWhatsAppPhone()`, `syncOfficialWhatsAppPhone()`), se hidrata de forma no bloqueante desde `/v1/pages/contacto` (o `DemoStorage` en modo demo), escucha el evento `storage` (`zaven:pages:published_at`) y emite `zaven:whatsapp-phone-updated`.
  - `VariantSelector.astro` (fichas de producto `/productos/[slug]`), `contacto.astro` y `preguntas-frecuentes.astro` consumen `getOfficialWhatsAppPhone()` y escuchan `zaven:whatsapp-phone-updated` para recalcular instantáneamente sus enlaces `https://wa.me/{phone}?text=...` preservando el mensaje contextual de cada flujo.
- **Rationale**: Cumple íntegramente la Clarificación #2 del usuario y `SC-004`, eliminando toda desincronización comercial entre Contacto, Preguntas Frecuentes y compra asistida en fichas de producto, con degradación grácil inmediata si la API no responde.
- **Alternatives considered**:
  - *Sincronizar solo Contacto y FAQ*: Descartado por decisión explícita del usuario en `/speckit-clarify` (Opción B).
  - *Agregar el teléfono a `zaven.storefront_settings.branding`*: Descartado porque duplicaría la fuente de verdad respecto a la página `contacto`.

---

## 5. Formateo Determinista de Fechas Legales (`AAAA-MM-DD` → Español)

- **Decision**: Persistir `header.last_updated_date` como cadena ISO estricta `YYYY-MM-DD` validada como fecha calendario real (`datetime.date` en Pydantic) y renderizarla mediante una función pura `formatLegalDateEs(isoDate: string): string` basada en desestructuración de enteros (`year`, `month`, `day`) y arreglo constante de meses en español (`"30 de octubre de 2026"`), sin instanciar `new Date(isoString)` en hora local.
- **Rationale**: Evita el clásico defecto de desfase de 1 día en zonas horarias negativas como Colombia (UTC-5) al interpretar fechas ISO sin componente horario, es 100% determinista en SSR/SSG y navegador, y cumple `FR-007` y `FR-008`.
- **Alternatives considered**:
  - *`Intl.DateTimeFormat('es-CO')` sobre `new Date('YYYY-MM-DD')`*: Descartado por riesgo de desplazamiento a día anterior en UTC-5 y diferencias menores de puntuación entre runtimes Node/navegadores.

---

## 6. Navegación Administrativa Dedicada (`/admin/pages`) y Acceso Directo a `#retracto`

- **Decision**:
  - Incorporar en `AdminLayout.astro` una nueva entrada de navegación lateral **"Páginas"** (`href="/admin/pages"`, `activeNav="pages"`) justo debajo de **"Storefront"**, preservando intacto `/admin/storefront` (portada e identidad).
  - Construir `frontend/src/pages/admin/pages.astro` y su módulo TypeScript modular en `frontend/src/scripts/pages/` (`state.ts`, `render.ts`, `init.ts`, `preview.ts`, `rich-text-toolbar.ts`, `index.ts`) siguiendo exactamente la arquitectura limpia de `frontend/src/scripts/storefront/`.
  - Barra de navegación interna con 6 controles claros:
    1. `Nosotros`
    2. `Contacto`
    3. `Preguntas Frecuentes`
    4. `Política de Privacidad`
    5. `Términos y Condiciones`
    6. `Derecho de Retracto (#retracto)` — acceso directo que activa `Términos y Condiciones`, expande y desplaza el foco a la cláusula protegida `retracto` (con insignia de protección, sin botón de eliminación y con ancla bloqueada de solo lectura).
  - Implementar la máquina explícita de 3 estados (`Publicado`, `Cambios locales sin guardar`, `Borrador pendiente de publicar`), los 4 estados de interfaz (`loading`, `success`, `empty`, `error`), modal de **Vista Previa Estructurada** con selector Claro/Oscuro, modal de **Auditoría Previa de Publicación** (`Preflight`), modal de **Conflicto de Concurrencia**, advertencia al alterar `#cuidados` y recuperación de sesión en `sessionStorage` indexada por operador (`zaven:pages:recovery:{email}`) con purga automática al cambiar de cuenta o cerrar sesión.
- **Rationale**: Cumple la Clarificación #1 del usuario, `FR-001`, `FR-009`, `FR-010`, `FR-013` y `FR-014`, manteniendo alta cohesión y bajo acoplamiento (Principio III).

---

## 7. Hidratación en Storefront Estático (SSG), Anclas Profundas y Saneamiento Estructural

- **Decision**:
  - **Build-time SSG + Live Hydration**: Cada una de las 5 páginas Astro consulta `publicApi.getPublicPage(pageKey)` en compilación con fallback a `INITIAL_PAGES_CONTENT` (`frontend/src/lib/pages-seeds.ts`, idéntico al contenido live actual). En el navegador, `initPublicPageLiveSync(pageKey)` (`frontend/src/lib/pages-hydrator.ts`) sincroniza en vivo con `GET /v1/pages/{pageKey}?t=...` (`cache: 'no-store'`) o `DemoStorage`, preservando el atributo de alcance CSS de Astro (`data-astro-cid-*`), actualizando metadatos `<title>` / `<meta name="description">` y el script JSON-LD `FAQPage` en `/preguntas-frecuentes`.
  - **Anclas y scroll limpio**: Asignar `id={section.anchor_id}` a cada cláusula legal con ancla (siempre `id="retracto"` en Derecho de Retracto) y a cada categoría FAQ con ancla (`id="cuidados"` por defecto en Cuidados de la Prenda). Tras la hidratación inicial, si `window.location.hash` corresponde a un elemento existente, ejecutar desplazamiento suave/inmediato al objetivo respetando `scroll-padding-top` ya definido en `PublicLayout.astro`.
  - **Limpieza de landmark `<main>` anidado**: Sustituir el `<main id="main-content" class="...">` interno redundante de las 5 páginas por `<div class="...">`, dado que `PublicLayout.astro` ya provee el único `<main id="main-content" class="site-main">` semántico y accesible (WCAG 2.1 AA).
- **Rationale**: Garantiza SEO y primer pintado sin CLS (`< 0.05`), reflejo en `< 1 minuto` sin redespliegue de sitio estático, funcionamiento real de `/terminos-y-condiciones#retracto` y `/preguntas-frecuentes#cuidados`, y 0 regresiones visuales en temas claro y oscuro.

---

## 8. Matriz de Validación y Mitigación de Riesgos

| Riesgo | Mitigación Arquitectónica |
|---|---|
| Eliminación o alteración accidental de `#retracto` | Triple capa: UI sin botón borrar y ancla readonly + validación Pydantic/servicio (`422`) + restricción `CHECK` en PostgreSQL (`ck_storefront_pages_retracto_protected`). |
| Inyección XSS / mXSS / Prototype Pollution / DOM Clobbering | Gramática cerrada sin HTML, escape determinista, creación DOM vía `createTextNode`/`createElement`, lista cerrada de anclas reservadas y pruebas adversariales Hypothesis + `fast-check`. |
| Desincronización de WhatsApp en el Storefront | Fuente única en `contacto`, propagación en `official_whatsapp_phone`, `DEFAULT_ZAVEN_PHONE` alineado y `whatsapp-sync.ts` suscrito en `VariantSelector`, `contacto` y `preguntas-frecuentes`. |
| Sobreescritura entre dos administradores | Control optimista `expected_revision_id` con `FOR UPDATE` en guardar, descartar y publicar + preservación local en pantalla con confirmación antes de recargar. |
| Pérdida de cambios por sesión caducada o fuga entre cuentas | Respaldo temporal en `sessionStorage` por operador (`actor`) con restauración para el mismo usuario y purga inmediata si cambia de cuenta o cierra sesión. |
| Caída de BD o payload corrupto en una página | Aislamiento modular por página con respaldo institucional completo (`INITIAL_PAGES_CONTENT`) y fallback seguro en `pages-hydrator.ts`. |
