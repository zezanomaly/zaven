# CSS Variables & Tokens Contract: Stacking Cards Architecture

**Feature Branch**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Spec**: [spec.md](../spec.md)  
**Status**: Approved (Phase 1 Output)

---

## 1. Tokens y Variables Semánticas del Sistema

La implementación debe estructurarse estrictamente dentro de `@layer components` y vincularse a los tokens institucionales existentes en `frontend/src/styles/tokens/`:

```css
@layer components {
  :root {
    /* Desfase vertical acumulativo de cabecera expuesta (fanned offset) */
    --stack-offset-step: 24px;
    --stack-offset-step-mobile: 14px;

    /* Distancia de recorrido de scroll requerida por tarjeta */
    --stack-travel-distance: 40vh;

    /* Factores de escala */
    --stack-scale-active: 1.0;
    --stack-scale-subjacent: 0.95;
    --stack-scale-floor: 0.90;

    /* Profundidad y sombra */
    --stack-dimming-opacity: 0.90; /* 10% de atenuación */
    --stack-shadow-blur: 16px;
    --stack-shadow-color: rgba(0, 0, 0, 0.35);

    /* Capas base de z-index */
    --z-stack-base: 10;
    --z-stack-grounded-focus: 40;
  }
}
```

---

## 2. Contrato de Estilos Base para Tarjetas Apilables

```css
@layer components {
  /* Contenedor del track vertical */
  .stacking-track {
    position: relative;
    width: 100%;
    box-sizing: border-box;
  }

  .stacking-cards-container {
    position: relative;
    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    box-sizing: border-box;
  }

  /* Tarjeta base con posicionamiento sticky */
  .stacking-card {
    position: sticky;
    top: calc(var(--header-height, 72px) + (var(--stack-index, 0) * var(--stack-offset-step, 24px)));
    z-index: calc(var(--z-stack-base, 10) + var(--stack-index, 0));
    background-color: var(--color-surface-card);
    border: 1px solid var(--color-border-subtle);
    border-radius: 8px;
    margin-bottom: var(--spacing-xl, 32px);
    transform-origin: center top;
    will-change: transform, opacity;
    transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1),
                opacity 300ms cubic-bezier(0.22, 1, 0.36, 1),
                box-shadow 300ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  /* Desfase en resoluciones móviles */
  @media (max-width: 767px) {
    .stacking-card {
      top: calc(var(--header-height, 60px) + (var(--stack-index, 0) * var(--stack-offset-step-mobile, 14px)));
      margin-bottom: 20px;
    }
  }

  /* ==========================================================================
     Puesta a Tierra y Desacoplamiento de Animación (:focus-within)
     ========================================================================== */
  .stacking-card:focus-within,
  .is-interaction-grounded,
  [data-grounding-container="true"]:focus-within {
    transform: none !important;
    transition: none !important;
    animation: none !important;
    z-index: var(--z-stack-grounded-focus, 40) !important;
  }

  /* Aislamiento frente a teclado móvil */
  .conversion-stack-track,
  .cta-lead-card {
    min-height: 100dvh;
    min-height: 100svh;
  }

  /* ==========================================================================
     Neutralización Universal por Accesibilidad (prefers-reduced-motion)
     ========================================================================== */
  @media (prefers-reduced-motion: reduce) {
    .stacking-track {
      height: auto !important;
    }

    .stacking-card {
      position: relative !important;
      top: auto !important;
      transform: none !important;
      opacity: 1 !important;
      transition: none !important;
      animation: none !important;
      margin-bottom: 24px !important;
    }
  }

  /* Anillos de foco visibles sin recortes perimetrales */
  .stacking-card *:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
}
```
