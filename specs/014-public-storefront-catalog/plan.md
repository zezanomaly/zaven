# Implementation Plan: Storefront Público y Experiencia de Catálogo Asistido (Fase 1)

**Branch**: `014-public-storefront-catalog` | **Date**: 2026-10-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/014-public-storefront-catalog/spec.md`

---

## Summary

Implementar la experiencia completa del storefront público web para la marca de camisetas de autor ZAVEN (Fase 1: Catálogo curado + Compra asistida y personalizada vía WhatsApp + Captación con doble opt-in bajo la Ley 1581 de 2012). 

La arquitectura técnica adopta un enfoque híbrido en **Astro 5 con pre-renderizado estático (SSG)** para las 8 rutas públicas esenciales, hidratando selectivamente **islas de cliente (Astro Islands)** para los módulos interactivos (sincronización de variantes con `history.replaceState`, visor modal de zoom para obras gráficas $\ge 2.0\times$, filtrado dinámico de prendas y captación de leads con campo señuelo honeypot). El backend en **FastAPI** expone las vistas seguras de base de datos bajo el rol de mínimos privilegios `zaven_web` y gestiona el encolamiento de correos transaccionales de confirmación mediante `BackgroundTasks` garantizando una respuesta `HTTP 202 Accepted` en menos de 200 ms.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend) / TypeScript 5.4+ con Node 20+ (Frontend)

**Primary Dependencies**: 
- Backend: FastAPI, psycopg 3 (asíncrono con `psycopg_pool`), Pydantic v2
- Frontend: Astro 5, `@astrojs/check`
- Styling: Vanilla CSS modular por capas (`@layer`) orquestado según Principio III

**Storage**: 
- PostgreSQL 16 (vistas públicas seguras `zaven.v_public_*` bajo rol `zaven_web`)
- Cloudinary (almacenamiento de activos multimedia con entrega global optimizada vía CDN y transformaciones automáticas `f_auto,q_auto`)

**Testing**: 
- Backend: `pytest` con pruebas de enrutadores públicos y casos de error
- Frontend: `vitest` para lógica de utilidades (formateo COP, deep-link WhatsApp, parámetros URL) y `npm run build` / `astro check` para verificación estática

**Target Platform**: 
- Backend API y PostgreSQL: Contenedor Docker en servidor Linux (Railway / Render / VPS)
- Frontend Storefront: CDN de borde (Vercel / Cloudflare Pages) con despliegue estático global

**Project Type**: Aplicación web dividida en `frontend/` (Astro SSG + TS) y `backend/` (FastAPI + PostgreSQL)

**Performance Goals**: 
- Largest Contentful Paint (LCP) < 2.0 segundos en conexiones móviles 4G (meta interna < 1.5s)
- Cumulative Layout Shift (CLS) < 0.1 en todas las páginas públicas
- Latencia de respuesta en endpoint público de leads (`POST /v1/leads`) < 200 ms

**Constraints**: 
- Área táctil ergonómica mínima de 44x44 píxeles en todos los controles interactivos (`--min-touch-target: 44px`)
- Contraste cromático estricto WCAG 2.2 AA ($> 4.5:1$, alcanzando $> 15:1$ con Marfil `#F3EEE5` sobre Asfalto `#111110`)
- Prohibición terminante del símbolo de marca registrada (®) en textos y piezas visuales
- Moneda exclusiva en pesos colombianos (COP)
- Almacenamiento exclusivo del digest binario SHA-256 (`bytea`) para tokens de confirmación de 48 horas (cero tokens en claro)
- Descarte silencioso y neutral ante bots que completen el campo señuelo `website`

**Scale/Scope**: 
- 8 rutas públicas multipágina
- Cápsula inicial de 3 a 5 prendas de autor
- Catálogo y atención comercial asistida por WhatsApp

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio Constitucional | Requisito Evaluado | Estado | Evidencia y Justificación de Cumplimiento |
|---|---|---|---|
| **I. Integridad y Autoridad de BD** | Consumo público exclusivo vía vistas y capas delgadas | **PASS** | Las rutas públicas de catálogo consumen únicamente vistas de seguridad (`zaven.v_public_*`) bajo el rol `zaven_web` (`READ ONLY`). Cero lógica de negocio crítica o mutaciones directas en frontend. |
| **II. Test-First & Evidencia** | Pruebas unitarias, integración y tipado estricto | **PASS** | Validación planeada con `pytest` en backend y `vitest` + `astro check` en frontend antes de cualquier afirmación de éxito. |
| **III. Simplicidad & Clean Code** | KISS/YAGNI, CSS modular por capas (`@layer`) | **PASS** | `global.css` ($\le 80$ líneas) y `tokens.css` ($\le 25$ líneas) actúan como orquestadores de `@layer`. Cero colores hardcodeados fuera de primitivas. Código en inglés y comentarios en español. |
| **IV. Seguridad & Habeas Data** | Ley 1581, doble opt-in, neutralidad y hashing | **PASS** | Endpoint `POST /v1/leads` responde neutralmente `202 Accepted` ante correos nuevos o duplicados; tokens URL-safe de 32 bytes persistidos solo como digest SHA-256 (`bytea`) con vigencia 48h; campo honeypot y rate limit por IP. |
| **V. Estándares PostgreSQL** | Conexiones centralizadas y segregación de roles | **PASS** | Conexiones administradas por `db.web()` en aislamiento `REPEATABLE READ, READ ONLY`. Parámetros con `%s` y sin sentencias directas desprotegidas. |
| **Arquitectura Multimedia** | Entrega Cloudinary y accesibilidad `alt_text` | **PASS** | Activos multimedia entregados vía CDN global con `f_auto,q_auto`, texto alternativo accesible obligatorio según restricción de base de datos. |
| **Identidad Visual & Restricciones** | Paleta oficial y prohibición estricta de ® | **PASS** | Asfalto (`#111110`), Marfil (`#F3EEE5`), Naranja Señal (`#F4511E`) y Concreto (`#777770`). Cero símbolos ® en código, textos ni componentes. |

---

## Project Structure

### Documentation (this feature)

```text
specs/014-public-storefront-catalog/
├── spec.md              # Especificación funcional y de negocio aprobada
├── plan.md              # Este plan de implementación (/speckit-plan)
├── research.md          # Fase 0: Decisiones técnicas, justificaciones y alternativas
├── data-model.md        # Fase 1: Entidades, relaciones, atributos y máquinas de estado
├── quickstart.md        # Fase 1: Guía de validación de extremo a extremo y comandos
├── contracts/           # Fase 1: Contratos de interfaz externa
│   ├── public-catalog-api.yaml  # Especificación OpenAPI 3.1.0 de endpoints públicos
│   └── whatsapp-deeplink.md     # Contrato formal del deep-link canónico de WhatsApp
└── checklists/          # Checklists de calidad de requisitos
    ├── requirements.md
    ├── storefront.md
    ├── performance-seo.md
    └── conversion.md
```

### Source Code (repository root)

```text
backend/
└── api/
    └── app/
        ├── routers/
        │   └── public/
        │       ├── catalog.py       # Endpoints de colecciones y productos (v_public_*)
        │       ├── catalog.test.py  # Pruebas automatizadas de catálogo público
        │       ├── leads.py         # Captación con doble opt-in, honeypot y rate limit
        │       └── leads.test.py    # Pruebas automatizadas de leads y confirmación
        └── schemas_public.py        # Modelos Pydantic v2 de entrada y salida pública

frontend/
├── src/
│   ├── layouts/
│   │   └── PublicLayout.astro       # Layout público (SEO, OpenGraph, Schema.org, Header, Footer)
│   ├── pages/
│   │   ├── index.astro              # Landing: Hero, Manifiesto, Drop activo, Anatomía, Leads
│   │   ├── colecciones/
│   │   │   └── index.astro          # Catálogo general con filtrado dinámico
│   │   ├── productos/
│   │   │   └── [slug].astro         # Ficha técnica, variantes, guía tallas, zoom arte, WhatsApp
│   │   ├── nosotros.astro           # Manifiesto, filosofía y proceso creativo ético
│   │   ├── contacto.astro           # Canales de atención directa (WhatsApp y correo)
│   │   ├── preguntas-frecuentes.astro # FAQs de envíos, tallaje, cuidados y garantías
│   │   ├── politica-de-privacidad.astro # Habeas Data (Ley 1581) y divulgación de analítica
│   │   ├── terminos-y-condiciones.astro # Estatuto del Consumidor (Ley 1480), retracto y cambios
│   │   ├── confirmar.astro          # Aterrizaje transaccional de confirmación de doble opt-in
│   │   └── 404.astro                # Vista personalizada de error 404 con estética ZAVEN
│   ├── components/
│   │   └── public/
│   │       ├── Header.astro         # Barra de navegación accesible con área táctil >= 44px
│   │       ├── Footer.astro         # Pie de página corporativo, legal y de soporte (sin ®)
│   │       ├── Hero.astro           # Bloque editorial de impacto con CTA de navegación
│   │       ├── DropGallery.astro    # Cuadrícula curada de camisetas del drop activo
│   │       ├── ProductCard.astro    # Tarjeta de producto con precio COP y selector visual
│   │       ├── VariantSelector.astro # Isla de cliente: selector color/talla y sync de URL
│   │       ├── ArtZoomModal.astro   # Isla de cliente: visor modal de zoom >= 2.0x con pan
│   │       ├── SizeChartModal.astro # Modal/desplegable contextual de medidas en centímetros
│   │       ├── CatalogFilter.astro  # Isla de cliente: barra reactiva de filtros de catálogo
│   │       └── LeadCaptureForm.astro # Isla de cliente: formulario con honeypot y Ley 1581
│   ├── lib/
│   │   ├── whatsapp.ts              # Utilidad de formateo y construcción del deep-link canónico
│   │   ├── seo.ts                   # Generador de metadatos OpenGraph, Twitter Card y Schema.org
│   │   └── api.ts                   # Cliente tipado de consumo para endpoints públicos /v1
│   ├── styles/
│   │   ├── global.css               # Orquestador @layer de estilos globales
│   │   └── tokens/                  # Sistema de tokens cromáticos y espaciado
│   └── tests/
│       ├── storefront-home.test.ts  # Pruebas unitarias de layout y home
│       ├── product-detail.test.ts   # Pruebas de selección de variantes y WhatsApp deep-link
│       └── lead-capture.test.ts     # Pruebas de formulario y honeypot en cliente
```

**Structure Decision**: Se adopta la estructura multiproyecto existente en el repositorio (`frontend/` en Astro 5 y `backend/` en FastAPI), integrando las 8 páginas públicas y sus componentes insulares bajo `frontend/src/pages/` y `frontend/src/components/public/`, manteniendo completa separación entre el backoffice administrativo (`/admin`) y la vitrina pública de autor.

---

## Complexity Tracking

> No se detectan violaciones a las reglas constitucionales ni complejidades artificiales no justificadas. Todas las decisiones arquitecturales respetan los principios de simplicidad (KISS/YAGNI), máxima seguridad por diseño y mínima fricción en móvil.
