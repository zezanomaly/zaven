# CSS Architecture & Tokens Contract: Cinematic Scroll World

**Feature**: `027-cinematic-scroll-world`  
**Date**: 2026-11-10  
**Status**: Completed  
**Layer**: CSS Tokens, Breakpoint Matrices, Stacking Layers & Easing Curves

---

## 1. Stacking Context & Layer Hierarchy Tokens (`FR-028`)

Para eliminar colisiones de superposición y valores arbitrarios (`9999`), el sistema formaliza la escala de capas mediante tokens semánticos:

```css
:root {
  /* ==========================================================================
     Capas de Apilamiento Z-Index (Jerarquía Normativa FR-028)
     ========================================================================== */
  --z-layer-0-document: 0;       /* Layer 0: Document flow (#drop-activo, FAQ, Footer) */
  --z-layer-1-hero: 10;          /* Layer 1: Escena 1 - Hero Cinematic Frame */
  --z-layer-1-tagline: 11;       /* Layer 1: Escena 2 - Tagline Reveal Frame */
  --z-layer-1-benefits: 12;      /* Layer 1: Escena 3 - Benefits Showcase Frame */
  --z-layer-1-howitworks: 13;    /* Layer 1: Escena 4 - How It Works Frame */
  --z-layer-2-header-rest: 40;   /* Layer 2: Header transparente sobre Hero (scrollY = 0) */
  --z-layer-3-header-scroll: 45; /* Layer 3: Header scrolled (scrollY > 50px) con blur */
  --z-layer-4-skip-link: 50;     /* Layer 4: Skip-Link accesible enfocado por teclado */
  --z-layer-5-backdrop: 55;      /* Layer 5: Mobile Drawer Backdrop Overlay */
  --z-layer-6-drawer: 60;        /* Layer 6: Mobile Navigation Drawer (Sólido Opaco) */
}
```

---

## 2. Timing & Easing Curves Tokens

Curvas cinematográficas de aceleración definidas para entradas escalonadas y salidas suaves:

```css
:root {
  /* Curva de apertura y entradas vivas (Spring-like desacelerada) */
  --ease-cinematic-in: cubic-bezier(0.16, 1, 0.3, 1);

  /* Curva de salida continua y desvanecimiento hacia siguiente acto */
  --ease-cinematic-out: cubic-bezier(0.4, 0, 0.2, 1);

  /* Micro-interacciones de tarjetas e iconos */
  --ease-interaction: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-fast: ease-out;

  /* Duraciones normativas */
  --duration-hero-entrance: 1050ms; /* < 1.1s total (SC-006) */
  --duration-header-transition: 250ms;
  --duration-glow-culmination: 200ms;
  --duration-card-hover: 200ms;
  --duration-card-active: 100ms;
}
```

---

## 3. Responsive Breakpoints & Pointer Capabilities (`FR-026`)

```css
/* ==========================================================================
   Breakpoints y Capacidades de Entrada
   ========================================================================== */

/* 1. Perfil Móvil (< 768px): Sin anclajes, flujo vertical plano */
@media (max-width: 767px) {
  .cinematic-track {
    height: auto !important;
  }
  .cinematic-sticky-frame {
    position: relative !important;
    height: auto !important;
    top: auto !important;
  }
  .benefit-card-3d {
    transform: none !important;
  }
}

/* 2. Perfil Tablet (768px a 1023px): Anclaje 2D selectivo, sin 3D ni parallax */
@media (min-width: 768px) and (max-width: 1023px) {
  #beneficios-showcase.cinematic-track {
    height: auto !important;
  }
  #beneficios-showcase .cinematic-sticky-frame {
    position: relative !important;
    height: auto !important;
  }
  .benefit-card-3d {
    transform: none !important;
  }
}

/* 3. Dispositivos con puntero grueso / táctil: Supresión de parallax */
@media (hover: none) and (pointer: coarse) {
  .hero-parallax-image,
  .benefit-icon-box {
    transform: none !important;
  }
}

/* 4. Perfil Escritorio con puntero fino (>= 1024px): Cinemática integral */
@media (min-width: 1024px) and (hover: hover) and (pointer: fine) {
  .benefits-stage {
    perspective: 1000px;
    transform-style: preserve-3d;
  }
}

/* 5. Precedencia Absoluta: prefers-reduced-motion (FR-015, SC-004) */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }

  .cinematic-track {
    height: auto !important;
  }

  .cinematic-sticky-frame {
    position: relative !important;
    height: auto !important;
    top: auto !important;
  }

  .reveal-word,
  .benefit-card-3d,
  .how-it-works-step {
    opacity: 1 !important;
    transform: none !important;
  }

  .how-it-works-line-active {
    height: 100% !important;
  }
}
```

---

## 4. Optical Contrast & Chromatic Contract

Tokens canónicos garantizados en ambos temas (`data-theme="dark"` y `data-theme="light"`):

| Token | Propósito | Valor Dark | Valor Light |
|---|---|---|---|
| `--color-canvas-base` | Superficie base del documento | `#111110` | `#F8F6F1` |
| `--color-border-subtle` | Borde inferior de 1px del Header scrolled | `#292926` | `#DDD6CA` |
| `--color-border-divider` | Segmento inactivo de línea central de 2px | `#3A3935` | `#C8C0B2` |
| `--color-action` | Segmento activo de trazado de 2px y botones | `#F4511E` | `#D64016` |
| `--color-action-pressed` | Borde de tarjetas en estado `:active` | `#FF6D3B` | `#B8320E` |
| `--color-focus` | Anillo `:focus-visible` (2px) y resplandor | `#FF8A62` | `#D64016` |
| `--color-surface-card` | Fondo de badges numéricos de paso | `#171715` | `#FFFFFF` |
| `--min-touch-target` | Superficie táctil mínima accesible | `44px` | `44px` |
