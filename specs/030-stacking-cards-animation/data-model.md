# Data Model & State Architecture: Stacking Cards Scroll Animation

**Feature Branch**: `030-stacking-cards-animation`  
**Date**: 2026-11-15  
**Spec**: [spec.md](./spec.md)  
**Status**: Approved (Phase 1 Output)

---

## 1. Entidades de Dominio de Apilamiento (Stacking Domain)

### 1.1. `StackingSectionContext`
Representa el contexto geométrico y de desplazamiento de una sección con efecto Stacking Cards.

```typescript
export interface StackingSectionContext {
  /** Identificador único de la sección de apilamiento */
  readonly sectionId: 'social-proof' | 'faq' | 'cta-stack';
  /** Elemento contenedor del track vertical en el DOM */
  readonly trackElement: HTMLElement;
  /** Cantidad total de tarjetas apilables en la sección */
  readonly cardCount: number;
  /** Altura total calculada de la pista en píxeles */
  readonly trackHeightPx: number;
  /** Distancia de avance de scroll por tarjeta (viewport relative) */
  readonly travelDistancePerCardPx: number;
  /** Índice de la tarjeta activa actualmente en primer plano (0 a cardCount - 1) */
  activeCardIndex: number;
  /** Indica si la sección se encuentra intersectando el viewport activo */
  isIntersecting: boolean;
}
```

**Reglas de Validación**:
- `cardCount`: 4 para Prueba Social, 4 para FAQ, 2 para CTA Stack.
- `trackHeightPx` se calcula deterministamente como:
  $$\text{trackHeightPx} = \text{window.innerHeight} + (\text{cardCount} - 1) \times \text{travelDistancePerCardPx}$$
- Si `window.matchMedia('(prefers-reduced-motion: reduce)').matches` es `true`, `trackHeightPx` se conmuta a `auto` y las tarjetas se disponen en flujo estático vertical.

---

### 1.2. `StackingCardConfig`
Modela la geometría, factores de escala y jerarquía de capas de cada tarjeta individual en la pila.

```typescript
export interface StackingCardConfig {
  /** Elemento DOM de la tarjeta apilable */
  readonly element: HTMLElement;
  /** Posición ordinal en la pila (0 = base/primera, N - 1 = cima/última) */
  readonly cardIndex: number;
  /** Offset superior fijado de anclaje sticky en píxeles */
  readonly stickyTopPx: number;
  /** Desfase visible acumulativo de cabecera expuesta (fanned offset) */
  readonly fannedOffsetPx: number;
  /** Factor de escala terminal cuando la tarjeta queda subyacente */
  readonly scaleFactors: {
    readonly active: 1.0;
    readonly immediateSubjacent: 0.95;
    readonly deepFloor: 0.90;
  };
  /** Atenuación lumínica y sombra aplicadas al quedar en fondo */
  readonly visualDepth: {
    readonly dimmingPercent: 10;
    readonly shadowBlurPx: 16;
    readonly minContrastRatioNormal: 4.5;
    readonly minContrastRatioLarge: 3.0;
  };
  /** Nivel de capa de apilamiento (z-index) relativo a la sección */
  readonly zIndex: number;
}
```

**Reglas de Comportamiento e Invariantes**:
- **Jerarquía z-index**: Para cada tarjeta $i \in [0, N-1]$, $\text{zIndex}(i) = \text{var}(--z\text{-stack-base}) + i$, garantizando que cada nueva tarjeta se superponga físicamente sobre la precedente.
- **Escala decreciente**:
  - Tarjeta activa en primer plano: $\text{scale} = 1.0$.
  - Tarjeta inmediatamente anterior ($i-1$): $\text{scale} = 0.95$.
  - Tarjetas más profundas ($\le i-2$): $\text{scale} = 0.90$ (piso terminal).
- **Contraste accesible**: Los textos y títulos en los ~24px expuestos de las tarjetas subyacentes conservan un ratio de contraste $\ge 4.5:1$ respecto a su fondo atenuado.

---

### 1.3. `FaqThematicStackCard`
Extensión especializada para las tarjetas de Preguntas Frecuentes, que agrupan 2 acordeones interactivos por tarjeta.

```typescript
export interface FaqThematicStackCard extends StackingCardConfig {
  /** Categoría temática de la tarjeta */
  readonly category: 
    | 'exclusividad-tirajes'
    | 'compra-asistida-pagos'
    | 'despachos-tallas'
    | 'cuidados-garantias';
  /** Colección de identificadores de preguntas en la tarjeta (exactamente 2) */
  readonly faqIds: readonly [string, string];
  /** Estado de ajuste elástico y desbordamiento interno */
  hasActiveInternalScroll: boolean;
}
```

**Reglas de Comportamiento**:
- La apertura de un elemento `<details>` no altera la posición sticky de la tarjeta ni de las tarjetas previas.
- Si el contenido expandido excede la altura disponible de la tarjeta en el viewport, se activa el contenedor elástico con `overflow-y: auto`, preservando un área de lectura accesible sin empujar las demás capas.

---

### 1.4. `InteractionGroundingState`
Controla el congelamiento inmediato de movimiento ante interacciones de foco o entrada en formularios y controles.

```typescript
export interface InteractionGroundingState {
  /** Indica si la tarjeta activa está estabilizada en reposo absoluto */
  isGrounded: boolean;
  /** Elemento que posee el foco de entrada activo */
  activeElement: HTMLElement | null;
  /** Atributos inmutables del campo honeypot que deben conservarse */
  readonly honeypotInvariants: {
    readonly name: 'website';
    readonly ariaHidden: 'true';
    readonly tabIndex: -1;
    readonly autocomplete: 'off';
  };
}
```

---

## 2. Máquina de Estados del Ciclo de Apilamiento

```mermaid
stateDiagram-v2
    [*] --> Standby: Vista superior a la sección
    Standby --> Card1Sticky: Scroll entra en la sección
    Card1Sticky --> Card2Stacking: Scroll avanza
    note right of Card2Stacking
      Card 2 se superpone a Card 1
      Card 1 escala a 0.95 y atenúa 10%
    end note
    Card2Stacking --> Card3Stacking: Scroll avanza
    note right of Card3Stacking
      Card 3 se superpone a Card 2
      Card 2 escala a 0.95
      Card 1 escala a 0.90 (piso)
    end note
    Card3Stacking --> FinalCardActive: Última tarjeta anclada
    FinalCardActive --> SectionReleased: Scroll supera el límite de pista
    note right of SectionReleased
      Toda la pila se libera y fluye
      hacia arriba con el documento
    end note
    SectionReleased --> Standby: Scroll inverso (desapilamiento simétrico)
```

---

## 3. Máquina de Estados de Interacción y Accesibilidad

```mermaid
stateDiagram-v2
    [*] --> DefaultStackMotion
    DefaultStackMotion --> InteractionGrounded: Evento focusin o input en formulario/acordeón
    note right of InteractionGrounded
      transform: none !important
      transition: none !important
      min-height: 100dvh / 100svh
    end note
    InteractionGrounded --> DefaultStackMotion: Evento focusout (sin foco interno)
    DefaultStackMotion --> StaticReducedMotion: prefers-reduced-motion = reduce
    note right of StaticReducedMotion
      position: relative
      top: auto
      transform: none
      opacity: 1
    end note
    StaticReducedMotion --> DefaultStackMotion: Preferencia restaurada
```
