# Data Model & State Architecture: Experiencia de Scroll Inmersiva y Header Flotante

**Feature**: `026-immersive-scroll-header` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

---

## 1. Entidades de Estado en Tiempo de Ejecución (Client-Side State)

La arquitectura de movimiento y desplazamiento opera íntegramente en la capa cliente (islas ligeras de Astro y scripts nativos). No persiste datos en base de datos PostgreSQL; gestiona modelos de estado en memoria efímera durante el ciclo de vida de la página.

### 1.1 `ScrollNavigationState`
Representa el estado instantáneo del desplazamiento vertical de la ventana.

```typescript
export interface ScrollNavigationState {
  /** Posición vertical actual en píxeles (window.scrollY) */
  scrollY: number;
  /** Posición vertical del cuadro anterior para inferir dirección */
  previousScrollY: number;
  /** Dirección del desplazamiento */
  direction: 'up' | 'down' | 'idle';
  /** Booleano que indica si la posición ha superado el umbral del Header (50px) */
  isScrolled: boolean;
  /** Tasa normalizada de scroll global en la página [0.0 - 1.0] */
  scrollRatio: number;
}
```

**Reglas de Validación y Transición**:
- Si `scrollY === 0`: el Header DEBE encontrarse en modo `transparent`.
- Si `scrollY > 50`: `isScrolled = true`, activando el estado `scrolled` del Header.
- Si `scrollY <= 50`: `isScrolled = false`, restaurando el modo `transparent`.

---

### 1.2 `HeaderVisualState`
Controla las propiedades de presentación visual del encabezado flotante.

```typescript
export interface HeaderVisualState {
  /** Modo visual actual del contenedor */
  mode: 'transparent' | 'scrolled';
  /** Nivel de opacidad de la capa de fondo (0.0 en reposo, 0.85 en scrolled) */
  backgroundOpacity: number;
  /** Indica si la sombra de elevación está activa */
  hasBoxShadow: boolean;
  /** Indica si la sombra de texto de contraste está activa en enlaces y marca */
  hasTextShadow: boolean;
  /** Tema cromático activo en el documento */
  theme: 'dark' | 'light';
  /** Estado del cajón de navegación móvil (drawer) */
  isMobileMenuOpen: boolean;
}
```

**Máquina de Estados del Header**:

```mermaid
stateDiagram-v2
    [*] --> Transparent: Carga en scrollY = 0
    [*] --> Scrolled: Carga con scrollY > 50 (F5 o ancla)
    
    Transparent --> Scrolled: scrollY > 50px (transition 250ms ease)
    Scrolled --> Transparent: scrollY <= 50px (transition 250ms ease)
    
    Transparent --> MobileMenuOpen: Click hamburguesa en Hero
    MobileMenuOpen --> Transparent: Cierre menú móvil (scrollY <= 50)
    MobileMenuOpen --> Scrolled: Scroll con menú cerrado (scrollY > 50)
```

---

### 1.3 `SectionVisibilityContext`
Gestiona el ciclo de vida de revelado de cada sección interactiva gobernada por `IntersectionObserver`.

```typescript
export interface SectionVisibilityContext {
  /** Identificador único de la sección o componente */
  sectionId: 'hero' | 'tagline' | 'benefits' | 'how-it-works';
  /** Indica si la sección ha cruzado el umbral y es visible */
  isVisible: boolean;
  /** Indica si el observador ha sido liberado (unobserve) */
  isUnobserved: boolean;
  /** Margen de anticipación configurado */
  rootMargin: string;
  /** Umbral de intersección necesario para el disparo */
  threshold: number | number[];
  /** Timestamp de activación para métricas */
  activatedAt?: number;
}
```

**Configuración por Sección**:

| Sección | `rootMargin` | `threshold` | Modo de Revelado | Liberación `unobserve` |
| :--- | :--- | :---: | :--- | :---: |
| **Hero** | N/A (Disparo en carga) | N/A | Escalonado automático (100ms / 600ms) | Inmediata tras animación |
| **Tagline** | `'0px 0px -20% 0px'` | `0.5` | Palabra a palabra (`span.reveal-word`) | Por palabra activada |
| **Benefits** | `'0px 0px -15% 0px'` | `0.1` | Cascada por tarjetas (`index * 120ms`) | Al disparar contenedor |
| **HowItWorks** | `'0px 0px -25% 0px'` | `0.1` | Alternado 50% viewport (izq/der) | Al completar paso 03 |

---

### 1.4 `ProgressLineState`
Modela el trazado dinámico de la línea de progreso vertical en "Cómo funciona".

```typescript
export interface ProgressLineState {
  /** Factor de escala vertical aplicado [0.0 - 1.0] */
  scaleY: number;
  /** Coordenada superior del contenedor .how-grid respecto al viewport */
  gridTop: number;
  /** Coordenada inferior del contenedor .how-grid respecto al viewport */
  gridBottom: number;
  /** Indica si la línea alcanzó el 100% de recorrido */
  isCompleted: boolean;
}
```

**Fórmula Cinemática de Progresión**:
$$\text{scaleY} = \min\left(1.0, \max\left(0.0, \frac{\text{viewportCenter} - \text{gridTop}}{\text{gridHeight} \times 0.75}\right)\right)$$

Donde la línea alcanza `1.0` exactamente cuando el paso 03 se sitúa en la zona focal del viewport.

---

### 1.5 `ParallaxLayer`
Define el desplazamiento transformacional aplicado a capas seleccionadas en escritorio.

```typescript
export interface ParallaxLayer {
  /** Selector o referencia del elemento DOM */
  target: HTMLElement | string;
  /** Factor de velocidad relativo al scroll */
  speedFactor: number;
  /** Desplazamiento calculado en píxeles: translateY(-scrollY * speedFactor) */
  currentTranslateY: number;
  /** Bandera que habilita el cálculo según dispositivo y accesibilidad */
  isActive: boolean;
}
```

**Parámetros de Capas Registradas**:

| Capa | Elemento Objetivo | `speedFactor` | Fórmula `translateY` | Restricción de Activación |
| :--- | :--- | :---: | :--- | :--- |
| **Hero Image** | `.hero-image` / `.image-frame` | `0.15` (15%) | `-scrollY * 0.15` | Desktop (`>= 1024px`) y puntero fino |
| **Benefits Icons** | `.benefit-icon-box` | `0.05` (5%) | `-scrollY * 0.05` | Desktop (`>= 1024px`) y puntero fino |
| **Step Badges** | `.step-number` | `0.10` (10%) | `-scrollY * 0.10` | Desktop (`>= 1024px`) y puntero fino |

---

## 2. Telemetría y Contratos de Eventos (`dataLayer`)

Los eventos de telemetría preexistentes en `index.astro` interactúan con la coreografía de scroll mediante los siguientes contratos de datos inmutables:

### 2.1 Evento `scroll_depth`
Emitido una única vez por cada hito de desplazamiento vertical alcanzado:

```json
{
  "event": "scroll_depth",
  "depth_threshold": 25 | 50 | 75 | 100,
  "timestamp": "2026-11-10T18:30:00.000Z"
}
```

### 2.2 Evento `cta_click`
Emitido al interactuar con el llamado a la acción primario del Hero o del footer:

```json
{
  "event": "cta_click",
  "cta_id": "hero-cta-btn",
  "cta_destination": "#drop-activo",
  "cta_label": "Explorar colección",
  "timestamp": "2026-11-10T18:30:00.000Z"
}
```
