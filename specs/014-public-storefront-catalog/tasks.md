# Tasks: Storefront Público y Experiencia de Catálogo Asistido (Fase 1)

**Input**: Design documents from `specs/014-public-storefront-catalog/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `research.md`, `quickstart.md`)  
**Prerequisites**: `plan.md` (aprobado), `spec.md` (aprobado), `data-model.md` (aprobado), `contracts/` (aprobados)  
**Tests**: Test-First / TDD obligatorio según Principio II de la Constitución de ZAVEN (`pytest` en backend, `vitest` y `astro check` en frontend).  
**Organization**: Tareas agrupadas por User Story para habilitar desarrollo y validación independientes.

---

## Format: `[ID] [P?] [Story?] Description with file path`

- **[P]**: Tarea paralelizable (archivos independientes, sin dependencias bloqueantes)
- **[Story]**: Historia de usuario asociada (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Rutas de archivo exactas en cada tarea

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización de directorios, utilidades base de cliente y tipados compartidos.

- [X] T001 Crear estructura de directorios del storefront público en `frontend/src/pages/`, `frontend/src/components/public/`, `frontend/src/lib/` y `frontend/src/tests/`
- [X] T002 [P] Configurar cliente HTTP tipado para consumo de endpoints públicos `/v1` en `frontend/src/lib/api.ts`
- [X] T003 [P] Declarar interfaces y tipos TypeScript de catálogo, variantes, guía de tallas y respuestas de API en `frontend/src/types/storefront.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Componentes estructurales, layout común y utilitarios globales que bloquean la implementación de las historias de usuario.

> ⚠️ **CRÍTICO**: Ninguna historia de usuario puede implementarse hasta culminar esta fase.

- [X] T004 [P] Implementar módulo generador de metadatos SEO dinámicos, OpenGraph, Twitter Cards (`summary_large_image` y `summary`) y Schema.org JSON-LD en `frontend/src/lib/seo.ts`
- [X] T005 [P] Implementar utilitario de formateo monetario en pesos colombianos (`price_cop`, separadores de miles estándar) en `frontend/src/lib/format.ts`
- [X] T006 [P] Implementar componente de cabecera accesible (`Header.astro`) con área de toque mínima de 44x44px (`--min-touch-target: 44px`), navegación móvil y enlaces sin símbolo ® en `frontend/src/components/public/Header.astro`
- [X] T007 [P] Implementar componente de pie de página (`Footer.astro`) con navegación corporativa, enlaces de soporte y páginas legales sin símbolo ® en `frontend/src/components/public/Footer.astro`
- [X] T008 Implementar Layout público base (`PublicLayout.astro`) orquestando Header, Footer, metadatos SEO y carga diferida de GA4/Meta Pixel con IP anónima en `frontend/src/layouts/PublicLayout.astro`
- [X] T009 [P] Implementar página personalizada de error 404 con estética de marca y llamada a la acción hacia el catálogo en `frontend/src/pages/404.astro`

**Checkpoint**: Infraestructura base aprobada. La implementación de historias de usuario puede comenzar.

---

## Phase 3: User Story 1 - Exploración Editorial en Landing Page y Catálogo Activo (Priority: P1) 🎯 MVP

**Goal**: Permitir que el visitante explore la página de inicio (`/`) con el titular Hero ("No viniste a vestir igual"), el manifiesto de marca, la cuadrícula curada del drop activo (3 a 5 prendas con precios en COP) y el módulo conceptual de anatomía en 3 pilares (Tejido, Ilustración y Ajuste).

**Independent Test**: Cargar `/` en navegador móvil y verificar visualización del hero, manifiesto, galería de 3 a 5 camisetas con precios formateados en COP y módulo de 3 pilares sin saltos de diseño (CLS < 0.1).

### Tests for User Story 1 🧪
- [X] T010 [P] [US1] Escribir pruebas unitarias de renderizado para componentes de inicio y tarjetas de drop en `frontend/src/tests/storefront-home.test.ts`

### Implementation for User Story 1
- [X] T011 [P] [US1] Implementar componente Hero editorial con titular de impacto, fotografía editorial de portada y botón primario de desplazamiento en `frontend/src/components/public/Hero.astro`
- [X] T012 [P] [US1] Implementar tarjeta de producto de catálogo (`ProductCard.astro`) con `name`, `concept_summary`, `price_cop`, selectores visuales de color y área táctil $\ge 44\text{px}$ en `frontend/src/components/public/ProductCard.astro`
- [X] T013 [US1] Implementar galería curada del drop activo (`DropGallery.astro`) que consume `GET /v1/products` limitando a 3-5 prendas en `frontend/src/components/public/DropGallery.astro`
- [X] T014 [P] [US1] Implementar módulo conceptual de anatomía textil en 3 pilares (Tejido, Ilustración y Ajuste) en `frontend/src/components/public/AnatomyPillars.astro`
- [X] T015 [US1] Ensamblar la página de inicio pública (`/`) integrando Hero, Manifiesto, DropGallery, AnatomyPillars y Footer en `frontend/src/pages/index.astro`

**Checkpoint**: User Story 1 funcional y testable de forma autónoma (MVP de Vitrina Pública).

---

## Phase 4: User Story 2 - Ficha Técnica Detallada, Guía de Tallas y Compra Asistida vía WhatsApp (Priority: P1)

**Goal**: Permitir que el comprador acceda a la ficha detallada (`/productos/[slug]`), sincronice su selección de color y talla en la URL (`?color=...&talla=...`), examine la obra en un visor de zoom $\ge 2.0\times$, consulte las medidas en cm y genere el enlace estructurado hacia WhatsApp en formato canónico E.164.

**Independent Test**: Navegar a `/productos/[slug]`, seleccionar variantes y verificar URL sincronizada vía `history.replaceState`, abrir modal de zoom comprobando magnificación $\ge 2.0\times$ y pan, desplegar tabla de medidas en cm y confirmar que el botón "Comprar por WhatsApp" genera la URI canónica `https://wa.me/57XXXXXXXXXX?text=...` con atributos `target="_blank"` y `rel="noopener noreferrer"`.

### Tests for User Story 2 🧪
- [X] T016 [P] [US2] Escribir pruebas unitarias para la construcción canónica del deep-link de WhatsApp y sincronización de parámetros de variantes en `frontend/src/tests/product-detail.test.ts`

### Implementation for User Story 2
- [X] T017 [P] [US2] Implementar utilitario constructor del deep-link canónico de WhatsApp en formato E.164 Colombia `57` + 10 dígitos y mensaje UTF-8 URL-encoded en `frontend/src/lib/whatsapp.ts`
- [X] T018 [P] [US2] Implementar componente modal/desplegable de guía de tallas (`SizeChartModal.astro`) presentando medidas reales en centímetros (`width_cm`, `length_cm`) para tallas XS a XXL en `frontend/src/components/public/SizeChartModal.astro`
- [X] T019 [P] [US2] Implementar visor modal interactivo de zoom para la obra gráfica (`ArtZoomModal.astro`) con factor de ampliación $\ge 2.0\times$, activo en alta resolución ($\ge 1600\times 1600\text{px}$), soporte de pan, tecla `Escape` y botón de cierre $\ge 44\times 44\text{px}$ en `frontend/src/components/public/ArtZoomModal.astro`
- [X] T020 [US2] Implementar selector de variantes e isla de cliente con sincronización reactiva de URL (`history.replaceState` con `?color=[slug]&talla=[talla]`) y actualización de fotos de carrete en `frontend/src/components/public/VariantSelector.astro`
- [X] T021 [US2] Ensamblar la página de ficha técnica de producto en `frontend/src/pages/productos/[slug].astro` integrando anatomía técnica (`fabric_composition`, `fabric_weight_gsm`, `print_technique_name`), selectores, zoom, guía de tallas, marcado JSON-LD Schema.org y botón "Comprar por WhatsApp" / "Agotado · Avísame cuando regrese"

**Checkpoint**: User Stories 1 y 2 completamente operativas de forma independiente.

---

## Phase 5: User Story 3 - Exploración de Colecciones y Filtrado Dinámico de Catálogo (Priority: P2)

**Goal**: Permitir la navegación del catálogo de colecciones (`/colecciones`), diferenciando colecciones "En vivo" de "Próximas" (`upcoming`), con filtrado reactivo por corte (`regular`, `oversize`), talla (`XS`-`XXL`) y rango de precio en COP.

**Independent Test**: Navegar a `/colecciones`, aplicar combinaciones de filtros de corte y talla, confirmar actualización inmediata de resultados, tarjeta teaser para colecciones próximas y estado vacío sin resultados con botón de restablecimiento.

### Tests for User Story 3 🧪
- [X] T022 [P] [US3] Escribir pruebas unitarias de lógica de filtrado de catálogo y separación de fases de lanzamiento en `frontend/src/tests/catalog-filters.test.ts`

### Implementation for User Story 3
- [X] T023 [P] [US3] Implementar componente reactivo de filtrado de catálogo (`CatalogFilter.astro`) con controles de corte, talla y rango de precio en `frontend/src/components/public/CatalogFilter.astro`
- [X] T024 [P] [US3] Implementar tarjeta teaser para colecciones próximas (`UpcomingCollectionCard.astro`) con portada, fecha estimada de lanzamiento y formulario "Avísame al lanzar" en `frontend/src/components/public/UpcomingCollectionCard.astro`
- [X] T025 [US3] Ensamblar la página general de colecciones y catálogo en `frontend/src/pages/colecciones/index.astro` integrando colecciones activas, anuncios de próximas colecciones, filtrado reactivo y estado vacío

**Checkpoint**: User Stories 1, 2 y 3 funcionales e integradas.

---

## Phase 6: User Story 4 - Captación "Avísame" para Próximos Drops y Reposiciones con Cumplimiento Legal (Priority: P2)

**Goal**: Implementar el formulario de captación voluntaria con consentimiento explícito bajo la Ley 1581 de 2012, protección anti-spam honeypot transparente, limitación de tasa por IP en backend y respuesta neutral `HTTP 202 Accepted` en < 200 ms con token criptográfico SHA-256 de 48 horas de vigencia.

**Independent Test**: Enviar peticiones a `POST /v1/leads` verificando respuesta `202 Accepted` en < 200 ms, descarte silencioso ante campo honeypot lleno y validación de enlace de confirmación con token SHA-256.

### Tests for User Story 4 🧪
- [X] T026 [P] [US4] Escribir pruebas unitarias de backend para validación de honeypot, tasa límite y respuesta neutral de leads en `backend/api/app/routers/public/leads.test.py`
- [X] T027 [P] [US4] Escribir pruebas unitarias de frontend para el formulario de captación, casilla de consentimiento de Ley 1581 y campo señuelo en `frontend/src/tests/lead-capture.test.ts`

### Implementation for User Story 4
- [X] T028 [US4] Verificar y asegurar en `backend/api/app/routers/public/leads.py` el descarte silencioso anti-spam ante el campo señuelo `website`, el límite de tasa de 5 req/min por IP y el despacho asíncrono en `BackgroundTasks` respondiendo 202 en < 200 ms
- [X] T029 [P] [US4] Implementar componente de formulario de captación (`LeadCaptureForm.astro`) con campo honeypot invisible (`aria-hidden="true"`, `tabindex="-1"`), casilla desmarcada de Ley 1581 y mensaje neutral de confirmación en `frontend/src/components/public/LeadCaptureForm.astro`
- [X] T030 [US4] Implementar página de confirmación de suscripción de doble opt-in que procesa el token de correo contra `POST /v1/leads/confirm` en `frontend/src/pages/confirmar.astro`

**Checkpoint**: Flujo de captación y cumplimiento de privacidad plenamente funcional.

---

## Phase 7: User Story 5 - Narrativa de Marca, Confección Ética y Páginas de Soporte Legal (Priority: P3)

**Goal**: Publicar las páginas editoriales e institucionales (`/nosotros`, `/contacto`, `/preguntas-frecuentes`, `/politica-de-privacidad`, `/terminos-y-condiciones`) garantizando transparencia sobre la confección nacional, cumplimiento del Estatuto del Consumidor (Ley 1480 de 2011) y omisión total del símbolo de marca registrada ®.

**Independent Test**: Navegar a cada una de las 5 páginas institucionales verificando contenidos completos, legibilidad móvil y ausencia estricta de cualquier símbolo ®.

### Implementation for User Story 5
- [X] T031 [P] [US5] Implementar página de manifiesto de marca, filosofía y confección textil ética colombiana en `frontend/src/pages/nosotros.astro`
- [X] T032 [P] [US5] Implementar página de contacto institucional con canales directos de WhatsApp y correo en `frontend/src/pages/contacto.astro`
- [X] T033 [P] [US5] Implementar página de preguntas frecuentes cubriendo envíos, compras asistidas, tallas, cuidados y garantías en `frontend/src/pages/preguntas-frecuentes.astro`
- [X] T034 [P] [US5] Implementar página legal de Política de Tratamiento de Datos Personales (Habeas Data Ley 1581) y divulgación de analítica en `frontend/src/pages/politica-de-privacidad.astro`
- [X] T035 [P] [US5] Implementar página legal de Términos y Condiciones conforme a la Ley 1480 de 2011 (garantías, derecho de retracto y reversión de pago) en `frontend/src/pages/terminos-y-condiciones.astro`

**Checkpoint**: Las 8 rutas públicas del storefront se encuentran completamente desplegadas.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Verificación de calidad transversal, accesibilidad, suites de pruebas y cumplimiento de compuertas.

- [X] T036 [P] Ejecutar compilación y chequeo estático de tipos con `npm run build` y `npx astro check` en `frontend/`
- [X] T037 [P] Ejecutar suite de pruebas de frontend con `npm test` en `frontend/src/tests/`
- [X] T038 [P] Ejecutar suite completa de pruebas de backend con `pytest backend/api/app/routers/public/`
- [X] T039 Validar auditoría de accesibilidad WCAG 2.2 AA (áreas táctiles $\ge 44\times 44\text{px}$, contrastes $> 4.5:1$, textos descriptivos `alt` en imágenes y cero ®)
- [X] T040 Ejecutar los 5 escenarios de validación de extremo a extremo descritos en `specs/014-public-storefront-catalog/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Sin dependencias, arranca de inmediato.
- **Foundational (Phase 2)**: Depende de Setup. **BLOQUEA** todas las historias de usuario.
- **User Story 1 (Phase 3)**: Depende de Foundational. Entrega el MVP de exploración y vitrina.
- **User Story 2 (Phase 4)**: Depende de Foundational y utiliza componentes de US1 (`ProductCard`). Entrega el núcleo de conversión por WhatsApp.
- **User Story 3 (Phase 5)**: Depende de Foundational y se beneficia de US1/US2. Entrega el filtrado del catálogo.
- **User Story 4 (Phase 6)**: Depende de Foundational y de la API de backend. Entrega el doble opt-in.
- **User Story 5 (Phase 7)**: Depende de Foundational (`PublicLayout`). Completa las páginas legales y de soporte.
- **Polish (Phase 8)**: Depende de la finalización de las historias de usuario deseadas.

### User Story Dependencies
- **User Story 1 (P1)**: Autocontenida tras Foundational.
- **User Story 2 (P1)**: Autocontenida tras Foundational; puede desarrollarse en paralelo con US1.
- **User Story 3 (P2)**: Consume componentes de tarjeta de US1 pero es testeable de forma independiente.
- **User Story 4 (P2)**: Opera de forma desacoplada en backend y componentes de formulario.
- **User Story 5 (P3)**: Totalmente estática y desacoplada tras contar con `PublicLayout`.

---

## Parallel Execution Examples

### Parallel Example: User Story 1
```bash
# Lanzar en paralelo pruebas y componentes visuales de US1:
Task: T010 [P] [US1] "Escribir pruebas unitarias de renderizado en frontend/src/tests/storefront-home.test.ts"
Task: T011 [P] [US1] "Implementar componente Hero editorial en frontend/src/components/public/Hero.astro"
Task: T012 [P] [US1] "Implementar tarjeta de producto en frontend/src/components/public/ProductCard.astro"
Task: T014 [P] [US1] "Implementar módulo de anatomía en frontend/src/components/public/AnatomyPillars.astro"
```

### Parallel Example: User Story 2
```bash
# Lanzar en paralelo utilidades, modal de zoom y guía de tallas de US2:
Task: T016 [P] [US2] "Escribir pruebas de deep-link en frontend/src/tests/product-detail.test.ts"
Task: T017 [P] [US2] "Implementar utilitario WhatsApp en frontend/src/lib/whatsapp.ts"
Task: T018 [P] [US2] "Implementar guía de tallas en frontend/src/components/public/SizeChartModal.astro"
Task: T019 [P] [US2] "Implementar visor de zoom en frontend/src/components/public/ArtZoomModal.astro"
```

---

## Implementation Strategy

### MVP Scope (User Story 1)
1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar Fase 3 (User Story 1).
3. **Pausar y Validar**: Probar la portada pública (`/`) en dispositivo móvil.
4. Con esto se obtiene la presencia digital de marca lista para exhibir el drop activo.

### Incremental Delivery Plan
1. **Incremento 1 (MVP)**: Setup + Foundational + User Story 1 (Home y vitrina de drop activa).
2. **Incremento 2 (Conversión)**: User Story 2 (Ficha técnica completa, variantes en URL, visor de zoom y compra por WhatsApp).
3. **Incremento 3 (Exploración)**: User Story 3 (Catálogo de colecciones con filtros dinámicos).
4. **Incremento 4 (Audiencia & Legal)**: User Story 4 (Captación doble opt-in Ley 1581) + User Story 5 (Páginas legales y soporte).
5. **Incremento 5 (Calidad Final)**: Phase 8 (Polish, suites de pruebas automatizadas y validación de Quickstart).


---

## Phase 9: Convergence

**Purpose**: Resolver las discrepancias identificadas entre la especificación, el contrato OpenAPI y la implementación actual de la base de código.

- [X] T041 [P] [US4] Exponer rutas canónicas `POST /v1/leads/confirm` y `POST /v1/leads/unsubscribe` en `backend/api/app/routers/public/leads.py` asegurando compatibilidad con el contrato OpenAPI y `public-api.ts` per FR-012(d), OpenAPI Contract (contradicts)
- [X] T042 [P] [US1] Incrustar componente `LeadCaptureForm.astro` en la sección de comunidad de la página de inicio en `frontend/src/pages/index.astro` per FR-002, US1/AC4 (partial)
- [X] T043 [P] [US2] Conectar botón `#btn-restock-action` para activar formulario o diálogo de captación de alerta de reposición (`purpose="restock_notification"`) en `frontend/src/components/public/VariantSelector.astro` per FR-011, US2/AC5 (partial)
- [X] T044 [P] [US4] Configurar propiedad `noindex={true}` en `<PublicLayout>` dentro de `frontend/src/pages/confirmar.astro` para emitir `<meta name="robots" content="noindex, nofollow">` per FR-001, FR-017(a) (partial)
