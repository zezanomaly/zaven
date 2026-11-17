# Research & Architectural Decisions: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Feature Branch**: `033-storefront-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Complete  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/spec.md)

---

## 1. Decisiones Arquitectónicas y de Diseño

### 1.1. Arquitectura de Selectores Administrativos en Backoffice
- **Decisión**: Generalizar el patrón de componentes visuales de `HeroBackgroundSelector.astro` creando una solución modular reutilizable en `frontend/src/scripts/storefront/render.ts` e `init.ts` que renderice selectores de fondo idénticos para los 6 módulos: **Tagline Reveal**, **Beneficios**, **Cómo Funciona**, **Prueba Social**, **FAQ** y **CTA Final**.
- **Racionalidad**:
  - Evita la duplicación de código CSS y TypeScript (Principio III de la Constitución: Simplicidad, Mantenibilidad y DRY).
  - Asegura una experiencia de usuario completamente coherente y predecible para el equipo editorial entre HERO y el resto de las secciones.
  - Soporta de forma nativa las 5 operaciones obligatorias: carga local directa (`POST /admin/v1/media/upload`), asignación por URL, previsualización interactiva con caja de contraste del tema, reemplazo y eliminación/restablecimiento.
- **Alternativas Evaluadas**:
  - *Construir componentes o diálogos independientes por cada módulo*: Rechazado categóricamente por generar redundancia técnica, deuda de mantenimiento y riesgo de divergencia estética.
  - *Limitarse a inputs de texto para URLs sin previsualización ni subida*: Rechazado porque degradaría la autonomía del equipo no técnico e incumpliría los requerimientos FR-002 y FR-003.

---

### 1.2. Superposición de Capas de Fondo y Transición Dinámica en Storefront Público
- **Decisión**: Implementar en cada uno de los seis componentes Astro públicos (`TaglineReveal.astro`, `BenefitsSection.astro`, `HowItWorksSection.astro`, `SocialProofSection.astro`, `FaqSection.astro`, `FinalCtaSection.astro`) dos capas de fondo estáticas superpuestas con posicionamiento absoluto (`--light` y `--dark`) gobernadas por variables y selectores CSS vinculados al atributo `data-theme` en `<html>`, complementadas con una capa de atenuación (*scrim overlay*).
- **Racionalidad**:
  - **Cero peticiones de red al conmutar tema**: Ambas URLs vienen provistas en el payload inicial resuelto de la página, permitiendo alternancia visual instantánea en el cliente.
  - **Transición suave y accesible**: Fundido cruzado gradual (*crossfade* de 300 ms de opacidad) que respeta `prefers-reduced-motion: reduce` conmutando a 0 ms.
  - **Estabilidad dimensional estricta**: Posicionamiento `position: absolute; inset: 0; pointer-events: none; background-size: cover; background-position: center;`, garantizando una variación de diseño acumulada de **CLS = 0.00**.
  - **Contraste garantizado (WCAG 2.1 AA)**: La capa atenuadora semántica (*scrim overlay*) interpela un gradiente que asegura un ratio de contraste mínimo de 4.5:1 para texto normal y 3.0:1 para elementos interactivos/títulos sobre cualquier composición gráfica.
- **Alternativas Evaluadas**:
  - *Modificar dinámicamente `element.style.backgroundImage` vía JavaScript al cambiar de tema*: Rechazado por provocar parpadeos visuales (FOUC), bloqueo del hilo principal y recargas de activos no precargados.

---

### 1.3. Tratamiento de Estados Vacíos y Fallbacks Asimétricos
- **Decisión**: Si un módulo editorial no tiene configurada una imagen de fondo para un tema específico (o ninguna de las dos), el componente mantendrá de forma transparente el fondo estructural base del contenedor correspondiente a dicho tema (Asfalto `#171717` o Marfil `#F1ECE4`), a diferencia de HERO que inyecta activos estáticos WebP obligatorios de respaldo.
- **Racionalidad**:
  - HERO es la pieza de apertura escenográfica principal y requiere obligatoriamente un visual cinemático. Los módulos editoriales y de texto (como FAQ o Tagline) deben poder presentarse con fondos neutros o sólidos minimalistas si el curador de marca así lo prefiere.
  - Tolera configuraciones asimétricas (ej. definir imagen solo para modo oscuro y dejar limpio el modo claro) sin errores en consola ni enlaces rotos.
- **Alternativas Evaluadas**:
  - *Crear y exigir imágenes estáticas por defecto para los seis módulos*: Rechazado por saturar visualmente el sitio con imágenes innecesarias y restringir la flexibilidad estética.

---

### 1.4. Blindaje de Seguridad Multimedia y Mitigación de Vectores Adversariales (ADR-0007)
- **Decisión**: Integrar validación multinivel en cliente y servidor:
  1. **Tipos MIME autorizados**: `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`.
  2. **Límites de tamaño y dimensiones**: Peso `<= 10 MB` (10,485,760 bytes), dimensiones `<= 8192×8192 px`, área `<= 32 MP` (33,554,432 px).
  3. **Bombas de descompresión**: Validación previa de cabeceras en streaming antes de decodificar en memoria, abortando si el ratio comprimido/descomprimido supera 100:1 o si la profundidad excede 16 bits/canal.
  4. **Sanitización SVG anti-XXE/XSS**: Prohibición categórica de declaraciones `<!DOCTYPE` y `<!ENTITY>` externas en el parser XML, desinfección estricta eliminando `<script>`, `<foreignObject>` y manejadores `on*`.
  5. **Archivos políglotas**: Inspección obligatoria de magic bytes confrontados contra el Content-Type; rechazo de discrepancias de extensión (ej. `.php`/`.exe` camuflados) y firmas híbridas (GIF/HTML, JPEG/JS).
  6. **Prevención SSRF en URLs externas**: Resolución DNS defensiva en backend que deniega de forma estricta rangos de IP privadas (RFC 1918), loopback (`127.0.0.1`, `::1`) y metadatos cloud (`169.254.169.254`).
  7. **Frontend y escape**: Sanitización determinista de `alt_text` contra DOM Clobbering y Mutation XSS (mXSS).
- **Racionalidad**: Cumplimiento no negociable de la Constitución de ZAVEN (§IV y ADR-0007).
- **Alternativas Evaluadas**:
  - *Permitir cualquier URL HTTPS sin verificación de IP de destino*: Rechazado categóricamente por exponer la infraestructura interna a explotación SSRF.

---

### 1.5. Modelado Pydantic, Conectividad y Persistencia en PostgreSQL
- **Decisión**:
  - Actualizar los esquemas `TaglineSettingsIn`, `BenefitsSettingsIn`, `HowItWorksSettingsIn`, `SocialProofSettingsIn`, `FaqSettingsIn` y `FinalCtaSettingsIn` en `backend/api/app/schemas_admin.py` agregando los campos opcionales `background_image_light: MediaRef | None = None` y `background_image_dark: MediaRef | None = None` con `model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)` y sanitizador de cadenas vacías a `None`.
  - Persistir atómicamente en `zaven.storefront_settings` dentro de `draft_payload` (JSONB) centralizando la conexión mediante `database_config.py` bajo el rol segregado `zaven_admin` con actor de auditoría (`SELECT set_config('zaven.actor', %s, true)`).
  - Las consultas públicas operan bajo el rol de solo lectura `zaven_web` en aislamiento `REPEATABLE READ, READ ONLY` a través de la vista `zaven.v_public_storefront_settings`.
  - Control de concurrencia optimista garantizado por `revision_id` (UUID), respondiendo HTTP 409 ante colisiones.
  - Registro inmutable automático en `audit.change_log` mediante triggers de base de datos.
- **Racionalidad**: Consistencia estricta con la arquitectura existente del Storefront CMS y los principios constitucionales I, III y V.

---

## 2. Matriz de Componentes y Módulos Impactados

| Módulo | Clave de Sección (`section_key`) | Esquema Pydantic (`In`) | Componente Público (`Astro`) | Contenedor de Capas de Fondo |
|---|---|---|---|---|
| **Tagline Reveal** | `tagline` | `TaglineSettingsIn` | `TaglineReveal.astro` | `.tagline-sticky-frame` |
| **Beneficios** | `benefits` | `BenefitsSettingsIn` | `BenefitsSection.astro` | `.benefits-sticky-frame` |
| **Cómo Funciona** | `how_it_works` | `HowItWorksSettingsIn` | `HowItWorksSection.astro` | `.how-it-works-sticky-frame` |
| **Prueba Social** | `social_proof` | `SocialProofSettingsIn` | `SocialProofSection.astro` | `.social-proof-section-card > .section-card-inner` |
| **FAQ** | `faq` | `FaqSettingsIn` | `FaqSection.astro` | `.faq-section-card > .section-card-inner` |
| **CTA Final** | `final_cta` | `FinalCtaSettingsIn` | `FinalCtaSection.astro` | `.final-cta-section-card > .section-card-inner` |
