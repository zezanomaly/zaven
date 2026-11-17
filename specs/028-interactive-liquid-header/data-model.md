# Phase 1 Data Model: Header Vivo con Cápsula de Cristal Líquido Interactivo

**Feature**: `028-interactive-liquid-header`  
**Date**: 2026-11-11  
**Status**: Completed  
**Spec Reference**: [spec.md](./spec.md) | [research.md](./research.md)  

---

## 1. Entidades Principales del Dominio

### 1.1 `HeaderScrollState` (Estado Cinético de Desplazamiento)
Modela el ciclo de condensación del encabezado en función de la coordenada de scroll vertical (`scrollY`).

| Campo | Tipo | Rango / Formato | Descripción |
| :--- | :--- | :--- | :--- |
| `scrollY` | `number` | `≥ 0` (píxeles) | Posición absoluta actual de scroll vertical de la ventana. |
| `progress` | `number` | `0.00` a `1.00` | Progreso de condensación normalizado calculado como $\text{clamp}\left(\frac{\text{scrollY} - 50}{250}, 0, 1\right)$. |
| `stage` | `enum` | `'floating' \| 'condensing' \| 'capsule'` | Fase visual activa: `'floating'` ($< 50\text{px}$), `'condensing'` ($50\text{px} - 300\text{px}$), `'capsule'` ($\ge 300\text{px}$). |
| `scale` | `number` | `1.00` a `0.85` | Factor de escala visual aplicado a isotipo y glifos tipográficos. |
| `capsuleOpacity` | `number` | `0.00` a `1.00` | Nivel de opacidad perimetral del cristal de la cápsula. |
| `isReversible` | `boolean` | `true` | Garantiza interpolación bidireccional continua sin saltos al retroceder el scroll. |

---

### 1.2 `LiquidGlassCapsule` (Geometría y Propiedades Ópticas)
Define la estructura física y las propiedades visuales del contenedor anclado.

| Campo | Tipo | Rango / Formato | Descripción |
| :--- | :--- | :--- | :--- |
| `height` | `number` | `64` (fijo en px) | Altura vertical exacta de la cápsula fija. |
| `maxWidth` | `number` | `840` (px) | Ancho máximo centrado en escritorio (o 92vw en resoluciones estrechas). |
| `topMargin` | `number` | `16` (px) | Separación fija desde el margen superior del viewport. |
| `borderRadius` | `number` | `32` (fijo en px) | Radio perimetral de curvatura plena semicircular de cápsula. |
| `refractionMaxShift` | `number` | `4` (fijo en px) | Límite espacial superior de distorsión óptica sobre el contenido subyacente. |
| `staticBackdropBlur` | `number` | `30` (px) | Grado de desenfoque de fondo en modo respetuoso y fallback. |
| `staticOpacity` | `number` | `0.85` (fijo) | Opacidad de fondo base en modo respetuoso (85%). |

---

### 1.3 `FluidSimulationState` (Modelo Físico Interactivo)
Alberga los parámetros y variables cinéticas del motor de fluidos en GPU.

| Campo | Tipo | Rango / Formato | Descripción |
| :--- | :--- | :--- | :--- |
| `pointerPos` | `{ x: number, y: number }` | Coordenadas en px relativas a cápsula | Posición actual del puntero del ratón en la superficie libre. |
| `pointerVelocity` | `{ vx: number, vy: number }` | px/s | Vector de velocidad instantáneo del cursor. |
| `trailBaseWidth` | `number` | `14` a `20` (px) | Ancho base de la estela generada por el cursor. |
| `trailDiffusionRadius`| `number` | `12` (px) | Radio de dispersión gaussiana suave de la estela. |
| `trailHalfLifeMs` | `number` | `300` (ms) | Vida media de disipación óptica de la estela fluida. |
| `kinematicViscosity` | `number` | `0.001` a `0.050` | Viscosidad dinámica ($\nu$), transiciona a reposo tras 200 ms de inactividad. |
| `standstillTimerMs` | `number` | `0` a `600` (ms) | Cronómetro de inmovilidad; reposo pleno consolidado a los 600 ms. |
| `radialImpulseRadius` | `number` | `48` (fijo en px) | Radio máximo de propagación de onda de choque tras clic. |
| `dropletCount` | `number` | `6` a `12` | Cantidad de microgotas fluidas proyectadas por clic. |
| `dropletDurationMs` | `number` | `350` a `450` (ms) | Ventana temporal de visibilidad de gotas antes de reabsorción. |
| `reabsorptionTotalMs`| `number` | `600` (±50 ms) | Tiempo total de reabsorción gravitatoria plena del fluido. |
| `isHoldActive` | `boolean` | `true \| false` | Indica si el usuario sostiene la pulsación prolongada (tensión radial ≤ 8px). |
| `scrollTurbulenceVel`| `number` | `≥ 800` (px/s) | Umbral de velocidad de scroll vertical para disparo de agitación inercial. |
| `scrollMaxOscillation`| `number` | `8` (px) | Amplitud máxima de oscilación vertical por scroll rápido. |
| `scrollDampingTimeMs`| `number` | `450` (ms) | Tiempo de amortiguamiento crítico para retornar a calma. |

---

### 1.4 `HeaderLayerHierarchy` (Arquitectura de Estratos de Composición)
Garantiza la prioridad de interactividad comercial, legibilidad tipográfica y convivencia con la navegación móvil.

```text
[Jerarquía Global del Storefront ZAVEN]
├── Capa 6: Menú Cajón Móvil abierto (z-index: var(--z-layer-6-drawer, 60))
├── Capa 5: Backdrop de navegación móvil (z-index: var(--z-layer-5-backdrop, 50))
└── Capa 2/3: Contenedor Header Principal (z-index: var(--z-layer-2-header-floating, 40) en scrollY=0,
               elevado a var(--z-layer-3-header-scrolled, 45) en scrollY >= 50px)

[Contexto de Apilamiento Local dentro de LiquidHeaderCapsule]
├── Sub-estrato 3: Primer Plano Interactivo (z-index: 3, pointer-events: auto)
│   ├── Logotipo ZAVEN e Isotipo
│   ├── Enlaces de Navegación (.nav-link: Inicio, Colecciones, Nosotros, Contacto)
│   └── ThemeToggle (Botón selector de tema)
│   * Nota: Clics sobre estos elementos ejecutan navegación inmediata (0ms latencia comercial)
├── Sub-estrato 2: Filtro y Refracción Óptica Vítrea (z-index: 2, pointer-events: none)
│   └── Sustrato de distorsión óptica acotada (≤ 4px) con backdrop-filter base
└── Sub-estrato 1: Motor de Fluido WebGL2 (z-index: 1, pointer-events: auto)
    └── Canvas dinámico Three.js montado progresivamente en [data-liquid-canvas-slot="capsule"]
        * Nota: Captura clics de superficie libre para impulsos radiales de 48px y estelas de cursor
```

### 1.4.1 Patrón de Mejora Progresiva (Progressive Enhancement)
- **Fase SSR / Inicial (US1)**: `LiquidHeaderCapsule.astro` se renderiza de forma estática con un contenedor demarcado provisto del atributo `data-liquid-canvas-slot="capsule"`. La cápsula sólida (85% opacidad, blur 30px) opera inmediatamente como base sin dependencias de JavaScript en el cliente, asegurando CLS = 0.000.
- **Fase de Hidratación Dinámica (US2)**: Cuando el cliente detecta soporte de hardware y puntero fino, `scripts/liquid-header/index.ts` monta e inyecta dinámicamente el `<canvas>` WebGL2 dentro del slot, enlazando el ciclo de renderizado de Three.js sin provocar mutaciones destructivas en el marcado base.

---

### 1.5 `FluidThemePalette` (Configuración Cromática Dinámica)
Define las firmas espectrales del fluido según el tema activo en el Storefront.

| Tema | Color Base Fluido | Reflejos / Emisión | Contraste Tipográfico | Ratio WCAG AA |
| :--- | :--- | :--- | :--- | :--- |
| **Dark (`data-theme="dark"`)** | Naranja Señal (`#EF4B23`) | Marfil Cálido (`#F1ECE4`) | Sobre lienzo Asfalto (`#171717`) | $\ge 4.5:1$ |
| **Light (`data-theme="light"`)**| Ámbar Profundo (`#B83A1B`) | Resplandor Ámbar Claro | Sobre lienzo Marfil (`#F1ECE4`) | $\ge 4.5:1$ |

---

### 1.6 `DeviceAccessibilityProfile` (Evaluación de Capacidades y Modo Respetuoso)
Determina si la interfaz despliega la simulación activa o la cápsula sólida estática.

| Propiedad | Tipo | Criterio de Activación | Modo Asignado |
| :--- | :--- | :--- | :--- |
| `prefersReducedMotion` | `boolean` | `matchMedia('(prefers-reduced-motion: reduce)')` | **Modo Respetuoso Sólido** (85% opacidad, 30px blur) |
| `isMobileOrCoarse` | `boolean` | `matchMedia('(max-width: 767px), (pointer: coarse)')` | **Modo Respetuoso Sólido** (85% opacidad, 30px blur) |
| `hasWebGL2Support` | `boolean` | Fallo de contexto o `webglcontextlost` | **Fallback Estático Inmediato** (< 50 ms) |
| `isDesktopFine` | `boolean` | `(min-width: 768px) and (pointer: fine) and WebGL2` | **Modo Fluido Interactivo Pleno** (60 fps) |

---

## 2. Máquina de Estados del Ciclo de Vida del Header

```text
[scroll = 0px] 
      │
      ▼
┌──────────────┐
│   FLOATING   │ ◄── Transparente, 100% opaco Hero, sin bordes
└──────┬───────┘
       │  scrollY > 50px
       ▼
┌──────────────┐
│  CONDENSING  │ ◄── Interpolación cúbica: escala 1.00 -> 0.85, opacidad 0.0 -> 1.0
└──────┬───────┘
       │  scrollY >= 300px
       ▼
┌──────────────┐
│   CAPSULE    │ ◄── Cápsula fija 64px, 840px máx, anclada a top: 16px
└──────┬───────┘
       │
       ├─────────────────────────────────┬─────────────────────────────────┐
       ▼                                 ▼                                 ▼
┌──────────────┐                 ┌──────────────┐                 ┌──────────────┐
│ FLUID ACTIVE │                 │ RESPECTFUL   │                 │   FALLBACK   │
│ (Desktop WebGL)                │ (Móvil/A11y) │                 │ (Error WebGL)│
│ - Estela 14-20px               │ - Sólida 85% │                 │ - Sólida 85% │
│ - Reposo 200/600ms             │ - Blur 30px  │                 │ - Blur 30px  │
│ - Clic radial 48px             │ - Cero anim  │                 │ - Conmutación│
│ - Scroll > 800px/s             │ - Cero gasto │                 │   en < 50ms  │
└──────────────┘                 └──────────────┘                 └──────────────┘
```

---

## 3. Reglas de Validación de Integridad

1. **Invarianza Dimensional (CLS = 0)**: La altura reservada en el flujo del documento del encabezado no debe mutar durante la condensación; la cápsula debe transicionar visualmente dentro de su envolvente de 64 px sin alterar la geometría de los bloques hermanos.
2. **Soberanía de Entrada**: Ningún clic sobre los enlaces de navegación (`nav-link`) o botones de tema debe propagarse hacia la superficie libre del fluido para generar salpicaduras.
3. **Aislamiento de Clics Subyacentes**: Ningún clic realizado sobre el cuerpo de la cápsula (fuera de enlaces) debe alcanzar elementos del Hero o de la página subyacente.
4. **Suspensión Térmica**: Si la pestaña se minimiza o pasa a segundo plano (`document.visibilityState === 'hidden'`), el bucle de animación debe pausarse en el siguiente cuadro.
