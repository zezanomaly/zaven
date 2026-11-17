# UI Component Contracts: Cinematic Scroll World

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Completed  
**Scope**: Astro 5 Public Components & DOM Interface Contracts

---

## 1. General Architecture & Shared Data Attributes

Cada componente de escena cinematográfica actúa como una isla de presentación y estructura que expone atributos `data-*` unificados para la orquestación declarativa en CSS y la supervisión del observador JS.

### 1.1. Atributos Globales Compartidos

| Atributo | Valores Permitidos | Propósito |
|---|---|---|
| `data-cinematic-scene` | `'hero'` \| `'tagline'` \| `'benefits'` \| `'how-it-works'` | Identifica la escena para el observador de scroll y selectores CSS. |
| `data-scroll-track` | `'true'` | Marca el contenedor externo que provee la altura de pista (`100dvh + travel_dvh`). |
| `data-sticky-frame` | `'true'` | Marca el contenedor interior con `position: sticky; top: 0; height: 100dvh;`. |
| `role` | `'region'` | Declara la región semántica para tecnologías de asistencia. |
| `aria-label` | `string` descriptivo en español | Describe el contenido narrativo de la escena. |

---

## 2. Component Contracts

### 2.1. `Hero.astro` (Acto I)

- **Ruta**: `frontend/src/components/public/Hero.astro`
- **Props Interface**:
  ```typescript
  export interface Props {
    readonly tagline?: string; // Default: 'MODA URBANA ILUSTRADA // EDICIONES LIMITADAS'
    readonly title?: string;   // Default: 'ZAVEN'
    readonly subtitle?: string;
    readonly ctaText?: 'EXPLORAR PIEZAS'; // Requisito normativo FR-022
    readonly ctaHref?: '#drop-activo';
  }
  ```
- **DOM & Accessibility Contract**:
  - Contenedor raíz: `<section id="hero-cinematic" class="hero-cinematic-track" data-cinematic-scene="hero" data-scroll-track="true" role="region" aria-label="Apertura cinemática ZAVEN">`.
  - Altura del track: `calc(100dvh + 40dvh)`.
  - Marco sticky: `<div class="hero-sticky-frame" data-sticky-frame="true">` en `Layer 1 (z-index: 10)`.
  - Elemento CTA: `<a href="#drop-activo" class="btn btn-primary" data-track-cta="hero" min-touch-target="true">EXPLORAR PIEZAS</a>`.
  - Micro-animación de entrada: Secuencia escalonada a 1050ms con curva `cubic-bezier(0.16, 1, 0.3, 1)`.

---

### 2.2. `TaglineReveal.astro` (Acto II)

- **Ruta**: `frontend/src/components/public/TaglineReveal.astro`
- **Props Interface**:
  ```typescript
  export interface Props {
    readonly statement?: string; // Frase completa del Manifiesto
  }
  ```
- **DOM & Accessibility Contract (`FR-023`)**:
  - Contenedor raíz: `<section id="tagline-reveal" class="tagline-track" data-cinematic-scene="tagline" data-scroll-track="true" role="region" aria-label="Manifiesto ZAVEN">`.
  - Altura del track: `calc(100dvh + 100dvh)`.
  - Marco sticky: `<div class="tagline-sticky-frame" data-sticky-frame="true">` en `Layer 1 (z-index: 11)`.
  - **Capa Semántica Accesible**:
    ```html
    <p class="visually-hidden">
      Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad.
    </p>
    ```
    (Continuo, sin fragmentación, visible para lectores de pantalla en 0ms).
  - **Capa Visual Animada**:
    ```html
    <div class="tagline-visual" aria-hidden="true">
      <span class="reveal-word" data-word-index="0">Cada</span>
      <span class="reveal-word" data-word-index="1">prenda</span>
      <!-- ... palabras individuales ... -->
    </div>
    ```
    (Estrictamente `aria-hidden="true"`, sin `aria-live`).

---

### 2.3. `BenefitsSection.astro` (Acto III)

- **Ruta**: `frontend/src/components/public/BenefitsSection.astro`
- **Props Interface**:
  ```typescript
  export interface BenefitCardItem {
    readonly icon: string;
    readonly title: string;
    readonly description: string;
    readonly badge?: string;
  }

  export interface Props {
    readonly items?: readonly BenefitCardItem[]; // 4 tarjetas exactas
  }
  ```
- **DOM & Accessibility Contract (`FR-006`, `FR-007`)**:
  - Contenedor raíz: `<section id="beneficios-showcase" class="benefits-track" data-cinematic-scene="benefits" data-scroll-track="true" role="region" aria-label="Beneficios de confección ZAVEN">`.
  - Altura del track: `calc(100dvh + 120dvh)`.
  - Marco sticky: `<div class="benefits-sticky-frame" data-sticky-frame="true">` en `Layer 1 (z-index: 12)`.
  - Perspectiva 3D: `perspective: 1000px; transform-style: preserve-3d;` en escritorio (`>= 1024px`).
  - Tarjetas (4 elementos):
    - `data-benefit-index="0"`, `1`, `2`, `3`.
    - Animación inicial: `translateZ(-150px) rotateY(5deg) opacity(0)` a `translateZ(0) rotateY(0) opacity(1)`.
    - Icon-box con clase `.benefit-icon-box` y micro-parallax inverso del 5%.
    - Soporte armónico de estados `:hover` (`translateY(-4px)`) y `:active` (`scale(0.98) translateY(-2px)` con borde `var(--color-action-pressed)` y sombra en 100ms `ease-out`).

---

### 2.4. `HowItWorksSection.astro` (Acto IV)

- **Ruta**: `frontend/src/components/public/HowItWorksSection.astro`
- **Props Interface**:
  ```typescript
  export interface StepItem {
    readonly stepNumber: '01' | '02' | '03';
    readonly title: string;
    readonly description: string;
  }

  export interface Props {
    readonly steps?: readonly StepItem[];
  }
  ```
- **DOM & Accessibility Contract (`FR-008`, `FR-009`, `FR-025`)**:
  - Contenedor raíz: `<section id="como-funciona-showcase" class="how-it-works-track" data-cinematic-scene="how-it-works" data-scroll-track="true" role="region" aria-label="Cómo funciona el proceso de compra ZAVEN">`.
  - Altura del track: `calc(100dvh + 110dvh)`.
  - Marco sticky: `<div class="how-it-works-sticky-frame" data-sticky-frame="true">` en `Layer 1 (z-index: 13)`.
  - **Línea Central Continua**:
    - Grosor nominal estricto: `2px CSS`.
    - Centrado absoluto: `left: 50%; transform: translateX(-50%);`.
    - Segmento base inactivo: `var(--color-border-divider)`.
    - Segmento activo trazado: `var(--color-action)`.
    - Resplandor de culminación en `progress >= 0.90`: `box-shadow: 0 0 12px 2px var(--color-focus);` durante 200 ms.
  - **Pasos (Alternancia Horizontal)**:
    - Paso 01: Umbral 0.20, entrada desde la izquierda (`translateX(-40px)` a 0).
    - Paso 02: Umbral 0.50, entrada desde la derecha (`translateX(40px)` a 0).
    - Paso 03: Umbral 0.80, entrada desde la izquierda (`translateX(-40px)` a 0).
    - Insignias de paso con micro-acento diegético de escala `scale(1.08)` a `scale(1)`.

---

### 2.5. `Header.astro` & Navegación (Superficie Superior)

- **Ruta**: `frontend/src/components/public/Header.astro`
- **Props Interface**:
  ```typescript
  export interface Props {
    readonly isCinematicStorefront?: boolean; // True en INICIO (/)
  }
  ```
- **DOM & Accessibility Contract (`FR-013`, `FR-014`, `FR-028`, `FR-029`)**:
  - **Skip-Link Canónico en `PublicLayout.astro`**:
    Para evitar duplicidades en el árbol de accesibilidad (WCAG 2.1 AA Criterio 2.4.1), el skip-link accesible se renderiza **exclusivamente una vez** en `frontend/src/layouts/PublicLayout.astro` como primer hijo interactivo directo de `<body>`:
    ```html
    <a href="#drop-activo" class="skip-link">Saltar al catálogo de piezas</a>
    ```
    Montado al inicio del DOM en `Layer 4 (z-index: 50)`. `Header.astro` NO debe duplicar este enlace.
  - **Header Contenedor**:
    - Reposo (`scrollY = 0`): `Layer 2 (z-index: 40)`, fondo transparente, sin borde.
    - Scrolled (`scrollY > 50px`): `Layer 3 (z-index: 45)`, `backdrop-filter: blur(12px)`, fondo `color-mix(in srgb, var(--color-canvas-base) 85%, transparent)`, borde 1px `var(--color-border-subtle)`, elevación y contraste ≥ 4.5:1.
  - **Menú Móvil**:
    - Backdrop en `Layer 5 (z-index: 55)` con `touch-action: none; overscroll-behavior: contain`.
    - Drawer en `Layer 6 (z-index: 60)` con fondo sólido opaco `var(--color-canvas-base)`.
    - Al abrirse: inyecta `inert="true"` y `pointer-events: none` en las escenas de fondo.
