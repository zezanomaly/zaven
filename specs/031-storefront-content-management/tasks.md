# Tasks: Storefront Content Management System (CMS)

**Input**: Design documents from `/specs/031-storefront-content-management/`  
**Prerequisites**: [plan.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/plan.md), [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/spec.md), [research.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/research.md), [data-model.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/data-model.md), [contracts/](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/031-storefront-content-management/contracts/)

**Organization**: Las tareas están organizadas por historias de usuario según su prioridad para permitir la implementación y prueba independiente de cada incremento. Siguiendo el Principio II de la Constitución de ZAVEN, cada historia de usuario incorpora pruebas automatizadas previas bajo metodología TDD.

---

## Phase 1: Setup (Infraestructura Compartida)

**Purpose**: Inicialización del módulo de gestión de Storefront, tipados base y estructuras del frontend.

- [x] T001 Verificar estructura de directorios y crear módulos de scripts en `frontend/src/scripts/storefront/`
- [x] T002 [P] Definir tipos TypeScript compartidos para el CMS y contenido dinámico del Storefront en `frontend/src/types/storefront.ts`
- [x] T003 [P] Crear datos semilla institucionales por defecto para todas las secciones en `frontend/src/lib/demo-seeds.ts`
- [x] T004 [P] Incorporar enlace de navegación "Storefront" (`/admin/storefront`) con icono accesible en `frontend/src/layouts/AdminLayout.astro`

---

## Phase 2: Foundational (Persistencia, Seguridad y Capa Base)

**Purpose**: Infraestructura central de base de datos, enrutamiento, servicios y almacenamiento que BLOQUEA todas las historias de usuario.

**⚠️ CRITICAL**: Ninguna historia de usuario puede comenzar hasta completar esta fase.

- [x] T005 Crear migración DDL `backend/db/migrations/0013_storefront_content.up.sql` con tabla `zaven.storefront_settings` (restricción `CHECK` de secciones: `'branding'`, `'hero'`, `'tagline'`, `'benefits'`, `'how_it_works'`, `'drop_gallery'`, `'social_proof'`, `'faq'`, `'final_cta'`; `draft_payload jsonb NOT NULL`; `published_payload jsonb NOT NULL`; `has_pending_draft boolean NOT NULL DEFAULT false`; `revision_id uuid NOT NULL DEFAULT gen_random_uuid()`; trigger `audit.tg_log_change('section_key')`), vista de seguridad `zaven.v_public_storefront_settings` con `WITH (security_barrier = true)` y permisos `GRANT` para roles `zaven_admin` y `zaven_web`
- [x] T006 [P] Crear migración de reversión `backend/db/migrations/0013_storefront_content.down.sql` con eliminación limpia de vistas, disparadores y tablas
- [x] T007 [P] Implementar esquemas Pydantic v2 administrativos en `backend/api/app/schemas_admin.py` heredando de `In(BaseModel)` con `extra="forbid"`, `str_strip_whitespace=True` y validación estricta de límites de caracteres
- [x] T008 [P] Implementar esquemas Pydantic v2 públicos congelados (`frozen=True`) en `backend/api/app/schemas_public.py` para la vista segura del Storefront
- [x] T009 Implementar servicio de persistencia `backend/api/app/services/storefront_service.py` con transacciones asíncronas `async with db.admin(actor.audit_name)` y `async with db.web()`, consultas parametrizadas exclusivamente con placeholders `%s` y cálculo de diffs para auditoría
- [x] T010 Implementar soporte de almacenamiento en `sessionStorage` para Modo Demostración (`zaven:demo:storefront_settings`) en `frontend/src/lib/demo-storage.ts`

**Checkpoint**: Base de datos, esquemas Pydantic, servicio y modo demo listos. Las historias de usuario pueden comenzar.

---

## Phase 3: User Story 1 - Gestión de Identidad de Marca y Logotipos (Priority: P1) 🎯 MVP

**Goal**: Permitir al administrador cargar, previsualizar sobre fondos de contraste (`#171717` y `#F1ECE4`) y gestionar de forma independiente los logotipos para variantes Dark y Light aplicables a Header, Header flotante y Footer, con conmutación dinámica en tiempo real y fallback a activos institucionales.

**Independent Test**: Cargar logotipos Dark y Light en `/admin/storefront`, verificar previsualización sobre fondos de contraste, guardar borrador, publicar y comprobar que en el Storefront (`/`) la conmutación entre tema oscuro y claro renderice la variante correspondiente sin distorsión ni FOUC.

### Tests para User Story 1 (TDD) ⚠️

- [x] T011 [P] [US1] Pruebas de integración de endpoints de branding administrativo en `backend/api/app/routers/admin/storefront.test.py`
- [x] T012 [P] [US1] Pruebas unitarias de conmutación de logotipos y previsualización de contraste en `frontend/src/tests/storefront-cms.test.ts`

### Implementación de User Story 1

- [x] T013 [P] [US1] Implementar endpoints de branding en `backend/api/app/routers/admin/storefront.py` (`GET /admin/v1/storefront/sections/branding` y `PUT /admin/v1/storefront/sections/branding/draft`) con validación de formatos SVG/PNG/WebP y dimensiones (Header/Footer máx 180×48 px; Flotante máx 32×32 px)
- [x] T014 [P] [US1] Implementar endpoint público `GET /v1/storefront` en `backend/api/app/routers/public/storefront.py` con cabeceras `Cache-Control: public, max-age=60, s-maxage=300` consumiendo `zaven.v_public_storefront_settings`
- [x] T015 [US1] Implementar métodos `getStorefrontSettings`, `saveStorefrontDraft` y `publishStorefront` en `frontend/src/lib/api.ts` y método `getStorefrontContent` en `frontend/src/lib/public-api.ts`
- [x] T016 [US1] Construir página administrativa `frontend/src/pages/admin/storefront.astro` y pestaña de Identidad de Marca en `frontend/src/scripts/storefront/render.ts` con carga de medios (`api.uploadMedia`) y previsualización in-situ sobre fondos Asfalto `#171717` y Marfil `#F1ECE4`
- [x] T017 [US1] Actualizar `frontend/src/components/public/Header.astro`, `frontend/src/components/public/LiquidHeaderCapsule.astro` y `frontend/src/components/public/Footer.astro` para consumir logotipos Dark y Light dinámicos con conmutación por `data-theme` y luminancia (Y < 0.18 vs Y >= 0.18) con transición de 300 ms y fallback a `/assets/isologo-negativo.svg` y `/assets/isologo-positivo.svg`

**Checkpoint**: User Story 1 completa y funcional de forma autónoma. Logotipos Dark y Light administrables desde backoffice.

---

## Phase 4: User Story 2 - Secciones Editoriales (Hero y Tagline) y Flujo Borrador/Publicar/Descartar (Priority: P1)

**Goal**: Permitir la edición de textos e imágenes de HERO y TAGLINE REVEAL, implementando el flujo de trabajo con separación de estados Borrador (Draft), Publicado (Published) y Descarte, junto con indicadores de cambios pendientes y desinfección estricta de entradas.

**Independent Test**: Modificar títulos del Hero e imagen 4:5 y frase del manifiesto, guardar como borrador (verificando que el Storefront público no cambia), publicar cambios (verificando actualización inmediata y revelado palabra a palabra intacto) y probar la acción de descartar borrador.

### Tests para User Story 2 (TDD) ⚠️

- [x] T018 [P] [US2] Pruebas de integración de flujo borrador/publicar/descartar en `backend/api/app/routers/admin/storefront.test.py`
- [x] T019 [P] [US2] Pruebas unitarias de renderizado dinámico de Hero y Tagline Reveal en `frontend/src/tests/storefront-cms.test.ts`

### Implementación de User Story 2

- [x] T020 [P] [US2] Implementar endpoints de publicación (`POST /admin/v1/storefront/publish`) y descarte (`POST /admin/v1/storefront/draft/discard`) en `backend/api/app/routers/admin/storefront.py`
- [x] T021 [US2] Implementar editores de formulario para Hero (badge máx 40, H1 máx 100, lead máx 250, CTA máx 35, proof strip máx 60, portada 4:5 con alt text máx 150) y Tagline Reveal (etiqueta máx 40, manifiesto máx 180) en `frontend/src/scripts/storefront/render.ts` y manejo de estado en `frontend/src/scripts/storefront/state.ts` con indicadores visuales de "Cambios sin publicar"
- [x] T022 [US2] Actualizar componente `frontend/src/components/public/Hero.astro` para aceptar propiedades dinámicas de contenido con fallback estático institucional y relación 4:5 preservada en `<CloudinaryImage />`
- [x] T023 [US2] Actualizar componente `frontend/src/components/public/TaglineReveal.astro` para aceptar frase dinámica y dividirla reactivamente en palabras conservando la animación cinemática de scroll
- [x] T024 [US2] Integrar consumo de contenido dinámico en `frontend/src/pages/index.astro` inyectando propiedades a Hero y Tagline con degradación grácil ante fallo de red

**Checkpoint**: User Stories 1 y 2 completamente operativas. Flujo de publicación funcional con Hero y Tagline editables.

---

## Phase 5: User Story 3 - Secciones Estructuradas: Beneficios y Cómo Funciona (Priority: P2)

**Goal**: Permitir la actualización de contenidos para las secciones BENEFICIOS (cardinalidad controlada de 1 a 4 tarjetas) y CÓMO FUNCIONA (3 pasos fijos '01', '02', '03'), preservando la simetría de diseño, la línea continua temporal y las animaciones de scroll.

**Independent Test**: Modificar los textos y recursos gráficos de una tarjeta de beneficio y de los tres pasos del proceso de compra, publicar y validar que en escritorio y móvil las tarjetas y la línea de tiempo mantengan su sincronización visual e interactiva.

### Tests para User Story 3 (TDD) ⚠️

- [x] T025 [P] [US3] Pruebas de validación de cardinalidades de Beneficios (1-4) y Pasos (exactamente 3) en `backend/api/app/routers/admin/storefront.test.py`
- [x] T026 [P] [US3] Pruebas de renderizado de tarjetas de beneficios y pasos secuenciales en `frontend/src/tests/storefront-cms.test.ts`

### Implementación de User Story 3

- [x] T027 [P] [US3] Implementar validación y endpoints para secciones `benefits` y `how_it_works` en `backend/api/app/routers/admin/storefront.py`
- [x] T028 [US3] Implementar interfaz de edición para Beneficios (título H2 máx 80, subtítulo máx 200, hasta 4 tarjetas con título máx 50 y desc máx 180) y Cómo Funciona (título H2 máx 80, subtítulo máx 200, 3 pasos con título máx 50 y desc máx 180) con previsualización de iconos 1:1 en `frontend/src/scripts/storefront/render.ts`
- [x] T029 [US3] Actualizar componente `frontend/src/components/public/BenefitsSection.astro` para renderizar tarjetas de beneficios dinámicas con fallback a los 4 beneficios institucionales
- [x] T030 [US3] Actualizar componente `frontend/src/components/public/HowItWorksSection.astro` para renderizar los 3 pasos dinámicos preservando la numeración fija ('01', '02', '03') y el brillo de la línea temporal activa (`#active-line`)

**Checkpoint**: Beneficios y Cómo Funciona completamente integrados al CMS sin alterar cinemáticas de scroll.

---

## Phase 6: User Story 4 - Colecciones Dinámicas (Prueba Social, FAQ) y CTA Final (Priority: P2)

**Goal**: Habilitar colecciones dinámicas para Testimonios y Preguntas Frecuentes (FAQ) con soporte para añadir, editar, eliminar y reordenar posicionalmente, actualizar métricas estadísticas y textos del CTA Final, sincronizando automáticamente los datos estructurados Schema.org `FAQPage` para SEO/AEO.

**Independent Test**: Añadir una nueva pregunta frecuente y un testimonio, reordenarlos en el panel, publicar y comprobar que el acordeón interactivo, los datos estructurados Schema.org (con 0 errores en Google Rich Results) y el carrusel de testimonios reflejen los cambios.

### Tests para User Story 4 (TDD) ⚠️

- [x] T031 [P] [US4] Pruebas de reordenación y mutación de colecciones dinámicas de FAQ y Testimonios en `backend/api/app/routers/admin/storefront.test.py`
- [x] T032 [P] [US4] Pruebas de validación de marcado JSON-LD Schema.org FAQPage y accesibilidad de acordeón en `frontend/src/tests/storefront-cms.test.ts`

### Implementación de User Story 4

- [x] T033 [P] [US4] Implementar endpoints de administración para `social_proof`, `faq` y `final_cta` en `backend/api/app/routers/admin/storefront.py` con validación de límites de caracteres (pregunta máx 150, respuesta máx 500, cita máx 300, autor máx 60)
- [x] T034 [US4] Implementar editores dinámicos en `frontend/src/scripts/storefront/render.ts` con controles de subida/bajada de orden, eliminación, entrada de índice numérico y gestión de métricas numéricas (1 a 4 stats)
- [x] T035 [US4] Actualizar componente `frontend/src/components/public/SocialProofSection.astro` para renderizar estadísticas y carrusel de testimonios dinámicos con fallback estático
- [x] T036 [US4] Actualizar componente `frontend/src/components/public/FaqSection.astro` para renderizar preguntas y respuestas dinámicas con soporte de accesibilidad por teclado y control de foco
- [x] T037 [US4] Actualizar componente `frontend/src/components/public/FinalCtaSection.astro` para renderizar textos dinámicos de llamado a la acción y captación con fallback
- [x] T038 [US4] Actualizar `frontend/src/pages/index.astro` para generar programáticamente el bloque de datos estructurados Schema.org `FAQPage` a partir del contenido de FAQ publicado

**Checkpoint**: Prueba Social, FAQ, marcado SEO y CTA Final completamente dinámicos y sincronizados.

---

## Phase 7: User Story 5 - Configuración de Drop Gallery y Previsualización Segura (Priority: P3)

**Goal**: Permitir la personalización editorial del pasillo de autor (DROP GALLERY) sin acoplar ni alterar el motor 3D de colecciones activas, incorporando protección contra pérdida de datos mediante diálogo modal de advertencia al navegar fuera de formularios con cambios sin guardar.

**Independent Test**: Modificar el eyebrow y título del pasillo de autor, intentar cerrar o navegar fuera con cambios sin guardar (verificando la intercepción modal), publicar cambios y confirmar que la capa superior del canvas 3D despliegue los nuevos textos.

### Tests para User Story 5 (TDD) ⚠️

- [x] T039 [P] [US5] Pruebas de contrato y persistencia de textos de Drop Gallery en `backend/api/app/routers/admin/storefront.test.py`
- [x] T040 [P] [US5] Pruebas unitarias de diálogo de advertencia de salida no guardada en `frontend/src/tests/storefront-cms.test.ts`

### Implementación de User Story 5

- [x] T041 [P] [US5] Implementar endpoints para sección `drop_gallery` en `backend/api/app/routers/admin/storefront.py` (eyebrow máx 40, título máx 80, mouse hint máx 40, touch hint máx 40, tag text máx 20)
- [x] T042 [US5] Implementar editor de Drop Gallery e interceptor de navegación con diálogo modal bloqueante de advertencia (`ModalDialog.astro`) ante cambios sin guardar en `frontend/src/scripts/storefront/init.ts` y `frontend/src/scripts/storefront/render.ts`
- [x] T043 [US5] Actualizar componente `frontend/src/components/public/DropGallery.astro` para recibir eyebrow, título y textos de interacción dinámicos preservando el canvas Three.js y los marcadores de navegación

**Checkpoint**: Las 8 secciones y logotipos están 100% integrados al CMS con navegación protegida.

---

## Phase 8: Polish & Cross-Cutting Concerns (Seguridad, A11y, Rendimiento y Validación E2E)

**Purpose**: Blindaje transversal de seguridad, estabilidad visual, observabilidad y validación end-to-end.

- [x] T044 [P] Verificación de seguridad y desinfección: auditar desinfección estricta de SVG contra XSS/XXE, rechazo de archivos > 10 MB, verificación de magic bytes y neutralización de DOM Clobbering en `backend/api/app/routers/admin/storefront.py`
- [x] T045 [P] Resiliencia de sesión y concurrencia: verificar control de concurrencia optimista (`revision_id`) ante colisiones y diálogo modal de reautenticación in-situ sin pérdida de borrador en `frontend/src/scripts/storefront/state.ts`
- [x] T046 [P] Verificación de accesibilidad WCAG 2.1 AA: auditar contraste cromático (4.5:1 / 3:1), atributos `alt` obligatorios, foco visible (`:focus-visible`) y área táctil mínima de 44px en `/admin/storefront` y en la página pública
- [x] T047 Medición de Core Web Vitals: verificar cero desplazamiento acumulado de diseño (CLS < 0.05) durante la carga e hidratación dinámica en `frontend/src/pages/index.astro`
- [x] T048 Ejecutar validación completa de los 9 escenarios en `specs/031-storefront-content-management/quickstart.md` y certificar 100% de aprobación en suites de pruebas backend (`pytest`) y frontend (`npm test` y `astro check`)

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup["Phase 1: Setup"] --> Foundational["Phase 2: Foundational (DB, Schemas, Services)"]
    Foundational --> US1["Phase 3: US1 - Brand Logos (P1 - MVP)"]
    Foundational --> US2["Phase 4: US2 - Hero & Tagline (P1)"]
    US1 --> US2
    US2 --> US3["Phase 5: US3 - Benefits & How It Works (P2)"]
    US2 --> US4["Phase 6: US4 - Social Proof, FAQ & CTA (P2)"]
    US3 --> US5["Phase 7: US5 - Drop Gallery (P3)"]
    US4 --> US5
    US5 --> Polish["Phase 8: Polish & Hardening"]
```

### Reglas Críticas de Ejecución
- Ninguna tarea de User Story puede comenzar antes de que la Fase 2 (Foundational) esté 100% completada y verificada.
- Dentro de cada historia de usuario: Pruebas automatizadas (TDD) → Esquemas y Modelos → Servicios y Endpoints → Componentes y Vistas.
- Los tests deben fallar antes de iniciar la implementación y pasar en verde al completarla.

---

## Parallel Opportunities

```bash
# Fase 1: Setup en paralelo
T002: Tipos TypeScript en frontend/src/types/storefront.ts
T003: Datos semilla en frontend/src/lib/demo-seeds.ts
T004: Navegación en frontend/src/layouts/AdminLayout.astro

# Fase 2: Fundacional en paralelo
T006: Reversión DDL 0013_storefront_content.down.sql
T007: Esquemas Pydantic admin en backend/api/app/schemas_admin.py
T008: Esquemas Pydantic públicos en backend/api/app/schemas_public.py

# En cada historia de usuario: Pruebas backend y frontend en paralelo
T011 (Backend test) || T012 (Frontend test)
T018 (Backend test) || T019 (Frontend test)
T025 (Backend test) || T026 (Frontend test)
T031 (Backend test) || T032 (Frontend test)
T039 (Backend test) || T040 (Frontend test)
```

---

## Implementation Strategy & MVP Scope

1. **Alcance MVP (Fases 1, 2 y 3)**:
   - Configuración base, migración `0013_storefront_content.up.sql`, esquemas Pydantic y endpoints de Storefront.
   - User Story 1 completa: Gestión independiente de logotipos Dark y Light para Header, Header flotante y Footer con previsualización de contraste y conmutación automática.
   - Entrega de valor inmediata con validación visual en el sitio público.
2. **Incremento 2 (Fase 4)**:
   - Flujo completo de Borrador / Publicar / Descartar e integración de Hero y Tagline Reveal.
3. **Incremento 3 (Fases 5 y 6)**:
   - Secciones estructuradas (Beneficios y Cómo Funciona) y colecciones dinámicas (Prueba Social, FAQ y CTA Final con marcado Schema.org).
4. **Incremento 4 (Fases 7 y 8)**:
   - Drop Gallery editorial, advertencias de navegación, blindaje de seguridad, auditoría y certificación E2E.

---

## Phase 9: Convergence

- [x] T049 [P] Implementar pruebas de integración de API pública en `backend/api/app/routers/public/storefront.test.py` verificando contrato GET /v1/storefront, cabeceras Cache-Control (`public, max-age=60, s-maxage=300`) y x-request-id per quickstart.md:142 (missing)

