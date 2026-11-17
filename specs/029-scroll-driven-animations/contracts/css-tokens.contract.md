# Contract: Tokens CSS y Capas de Apilamiento

**Feature Branch**: `029-scroll-driven-animations`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)

---

## 1. Estratificación Jerárquica de Capas Z-Index

Todas las capas de elevación DEBEN respetar la jerarquía consolidada del sistema:

| Token Semántico | Valor Numérico | Componente o Elemento | Justificación Arquitectónica |
|---|---|---|---|
| `--z-layer-0-document` | `0` | Flujo normal (`#drop-activo`, footer) | Base de contenido estático sin fijación |
| `--z-layer-1-social-proof` | `10` | `.social-proof-sticky-frame` | Pista horizontal fijada; subordinada a navegación |
| `--z-layer-2-header-scrolled` | `20` | Header comprimido flotante | Permanece visible sobre pistas sticky |
| `--z-layer-3-header-rest` | `30` | Header expandido en reposo | Elevación superior en estado de cabecera |
| `--z-layer-4-header` | `50` | Navegación principal / skip-links | Prioridad sobre cualquier pista o tarjeta |
| `--z-layer-modal` | `100` | Modales (`ArtZoomModal`, `SizeChartModal`)| Cobertura total de viewport |

**Regla de Oro**: Ninguna pista cinemática o tarjeta de Prueba Social puede superar `z-index: 10`, garantizando que el menú de navegación y los controles globales permanezcan 100% interactivos y accesibles.

---

## 2. Curvas de Aceleración y Duraciones Canónicas

```css
:root {
  /* Curva canónica de motion design ZAVEN (B7) */
  --ease-cinematic: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-interaction: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-linear: linear;

  /* Duraciones institucionales */
  --duration-hover: 200ms;
  --duration-focus: 150ms;
  --duration-reveal-stagger: 400ms;
  --duration-instant: 0.01ms;

  /* Accesibilidad táctil y anillo de foco */
  --min-touch-target: 44px;
  --focus-ring-width: 2px;
  --focus-ring-offset: 2px;
}
```

---

## 3. Rangos de Animación Scroll-Driven (CSS View Timelines)

```css
/* Prueba Social */
--range-social-proof-scroll: contain 0% contain 100%;

/* FAQ Cascade Reveal */
--range-faq-item-reveal: entry 10% entry 40%;

/* CTA Magnetic Scale */
--range-cta-card-scale: cover 25% cover 55%;

/* CTA Primary Arrow Micro-Impulse */
--range-cta-arrow-micro: cover 35% cover 65%;
```

---

## 4. Breakpoints de Diseño Responsivo

| Breakpoint | Consulta de Medios | Comportamiento de Scroll |
|---|---|---|
| **Escritorio Grande** | `>= 1024px` | Desplazamiento horizontal completo en Prueba Social vía `view-timeline` con aceleración GPU |
| **Tablet** | `768px a 1023px` | Desplazamiento horizontal con ancho adaptado (`max-content`) o rAF |
| **Móvil & Táctil** | `< 768px` o `(pointer: coarse)` | **Desactivación de fijación sticky**: Conmutación automática a carrusel horizontal nativo con `scroll-snap-type: x mandatory` |
| **Móvil Ultra-Estrecho** | `320px a 375px` | Márgenes reducidos a 16px, contención estricta `overflow-x: clip`, tipografía responsiva clamp |
