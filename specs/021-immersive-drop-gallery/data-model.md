# Data Model & State Architecture: Rediseño Inmersivo de Drop Gallery

**Feature Branch**: `021-immersive-drop-gallery`  
**Date**: 2026-10-31  
**Spec Reference**: [spec.md](./spec.md)

---

## 1. Entidades Principales

### 1.1. CollectionAisleItem (Colección en Pasillo 3D)

Representa la unidad primaria de navegación y exhibición en el pasillo tridimensional. Corresponde a una colección publicada de ZAVEN en fase de lanzamiento activa (`launch_phase = 'live'`).

| Campo | Tipo | Requerido | Descripción | Reglas de Validación |
|---|---|:---:|---|---|
| `id` | `string` | Sí | Slug único de la colección | Formato kebab-case (`^[a-z0-9-]+$`) |
| `name` | `string` | Sí | Nombre comercial oficial | No vacío, longitud 2-100 caracteres |
| `concept_summary` | `string` | Sí | Resumen editorial o concepto | Si falta en BD, fallback: 'Colección de autor ZAVEN' |
| `launch_phase` | `'live'` | Sí | Fase de disponibilidad comercial | Estrictamente `'live'` (las `upcoming` se excluyen) |
| `detail_url` | `string` | Sí | Ruta pública de navegación | Formato `/colecciones/{slug}` |
| `order_index` | `number` | Sí | Índice ordinal en el recorrido (0 a N-1) | Entero $\ge 0$ |
| `representative_item` | `RepresentativeItem` | Sí | Prenda real seleccionada como estandarte | Prenda válida con imagen en Cloudinary o material de respaldo |
| `world_position` | `Vector3D` | Sí | Posición espacial tridimensional $[X, Y, Z]$ | $X = \pm 2.0$, $Y = 2.25$, $Z = 5.0 - (2.15 \times \text{order\_index})$ |

---

### 1.2. RepresentativeItem (Pieza Representativa de la Colección)

Prenda real seleccionada de manera pseudoaleatoria y determinista entre los productos con existencias y recursos visuales válidos pertenecientes a la colección.

| Campo | Tipo | Requerido | Descripción | Reglas de Validación |
|---|---|:---:|---|---|
| `product_slug` | `string` | Sí | Identificador slug del producto real | Formato kebab-case |
| `product_name` | `string` | Sí | Nombre comercial de la prenda | No vacío |
| `cover_url` | `string` | Sí | URL optimizada de textura en Cloudinary | Parámetros `f_auto,q_auto:good,w_1024,h_1024,c_limit` |
| `alt_text` | `string` | Sí | Texto descriptivo de accesibilidad | No vacío; describe la pieza y técnica |
| `aspect_ratio` | `number` | Sí | Relación de aspecto original (ancho / alto) | Calculado para aspect-fit sobre plano de 1.85m |
| `price_cop` | `number` | Sí | Precio oficial en Pesos Colombianos | Entero positivo $\ge 0$ |
| `available_sizes` | `string[]` | No | Lista de tallas disponibles | Opcional; array de strings (e.g. `['S', 'M', 'L']`) |
| `colors` | `ColorItem[]` | No | Paleta de colores de referencia | Opcional; array con `{ code, name, hex }` |
| `is_backup` | `boolean` | Sí | Indica si se usó textura neutra institucional | `true` si falló la carga tras timeout de 4.0s |

---

### 1.3. AisleStageConfiguration (Configuración Espacial del Pasillo 3D)

Parámetros numéricos geométricos y ópticos que gobiernan la escena Three.js:

| Parámetro | Valor | Unidad / Tipo | Descripción |
|---|---|---|---|
| `track_height_desktop` | `600vh` | CSS Length | Altura del contenedor de scroll en escritorio |
| `track_height_mobile` | `600svh` | CSS Length | Altura del contenedor de scroll en móvil (unidades estables) |
| `camera_z_start` | `5.0` | Metros (Z) | Posición inicial de la cámara en el eje Z (entrada) |
| `camera_z_end` | `-18.0` | Metros (Z) | Posición final de la cámara en el eje Z (desanclaje) |
| `camera_fov_desktop` | `54` | Grados | Campo de visión vertical en escritorio |
| `camera_fov_mobile` | `68` | Grados | Campo de visión vertical en móvil para mayor amplitud |
| `rail_spacing_x` | `±2.0` | Metros (X) | Posición horizontal de rieles izquierdo y derecho |
| `rail_height_y` | `2.25` | Metros (Y) | Altura vertical de sujeción de perchas |
| `hanger_spacing_z` | `2.15` | Metros (Z) | Distancia longitudinal entre perchas consecutivas |
| `plane_dimension` | `1.85` | Metros (X, Y) | Dimensión del plano cuadrado contenedor (*aspect-fit*) |
| `fog_near` | `5.0` | Metros (Z) | Distancia inicial de la niebla cálida |
| `fog_far` | `24.0` | Metros (Z) | Distancia de desvanecimiento total para prevenir cortes |
| `ambient_light` | `#FFF6E8`, 1.0 | Color / Intensidad | Luz ambiental cálida |
| `hemisphere_light` | `#FFFAF0` / `#CDBFA6`, 1.1 | Cielo / Suelo / Intensidad | Luz hemisférica difusa |
| `directional_light` | `#FFF1DC`, 2.1 | Posición `[2, 6, 6]` | Luz clave superior proyectora de sombras |

---

## 2. Modelos de Estado y Almacenamiento Cliente

### 2.1. Persistencia de Selección (`sessionStorage`)

- **Clave**: `zaven:drop_gallery_selection`
- **Ámbito**: Pestaña activa del navegador (`sessionStorage`).
- **Estructura JSON**:
  ```json
  {
    "version": 1,
    "timestamp": 1730419200000,
    "selections": {
      "drop-inaugural": "camiseta-totem",
      "raices-urbanas": "camiseta-metamorfosis",
      "nocturna": "camiseta-vortice"
    }
  }
  ```
- **Ciclo de vida**:
  1. Al montar el componente, se lee `sessionStorage.getItem('zaven:drop_gallery_selection')`.
  2. Si existe y las colecciones coinciden, se recuperan las prendas fijadas.
  3. Si no existe o falta una colección, se selecciona aleatoriamente entre los productos disponibles de la colección y se persiste el mapa actualizado.
  4. La selección se mantiene estable al desplazarse, abrir fichas, cambiar de ruta y regresar vía historial del navegador.

---

### 2.2. Máquina de Estados del Motor Gráfico (Engine State Machine)

```mermaid
stateDiagram-v2
    [*] --> Unmounted
    Unmounted --> Initializing: DOM Mount (IntersectionObserver)
    Initializing --> Fallback2D: WebGL No Soportado / Fallo de Inicialización
    Initializing --> Rendering: WebGL Inicializado Exitosamente
    
    state Rendering {
        [*] --> ActiveRender
        ActiveRender --> ThrottledDegraded: FPS < 24 por > 2s (DPR = 1.0, Sin Sombras)
        ThrottledDegraded --> ActiveRender: FPS >= 30 recuperado
    }
    
    Rendering --> Paused: Fuera de Viewport o Pestaña Oculta (visibilityState === 'hidden')
    Paused --> Rendering: Reingreso al Viewport o Pestaña Visible (<16ms)
    
    Rendering --> Unmounted: Desmontaje (disconnectedCallback / astro:before-swap / pagehide)
    Paused --> Unmounted: Desmontaje
    Fallback2D --> Unmounted: Desmontaje
    
    Unmounted --> [*]: dispose() Geometrías, Materiales, Texturas y Contexto
```

---

### 2.3. Máquina de Estados de la Ficha Informativa (Drawer State Machine)

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> TransitioningIn: Clic en Percha (Raycast) o Activación de Marcador
    TransitioningIn --> Opened: Animación <400ms (cubic-bezier) completada + Body Scroll Lock
    
    state Opened {
        [*] --> FocusedCollection
        FocusedCollection --> FocusedCollection: Navegación Anterior / Siguiente
    }
    
    Opened --> TransitioningOut: Clic en 'X', Escape, Clic Fuera o Swipe Down >= 40px
    TransitioningOut --> Closed: Animación completada + Restablecer Cámara + Liberar Scroll
```

---

## 3. Matriz de Validación de Entidades

| Entidad / Campo | Restricción | Acción ante Incumplimiento |
|---|---|---|
| `launch_phase` | Debe ser `'live'` | Excluir la colección de la exhibición en el pasillo tridimensional. |
| `representative_item` | Debe tener imagen válida en Cloudinary | Fallback a la imagen de portada de la colección; si no existe, aplicar material neutro institucional `#14120F`. |
| `cover_url` | Timeout de descarga de 4.0s | Cancelar carga de textura y renderizar material neutro institucional con bisel latón. |
| `WebGL Context` | Soporte funcional de aceleración | Conmutar al modo degradado bidimensional (2D Fallback) de cuadrícula editorial accesible. |
| `FPS Sustentable` | Caída sostenida $< 24\text{ FPS}$ por $> 2\text{s}$ | Reducir `devicePixelRatio` a 1.0 y apagar sombras secundarias proyectadas. |
| `CPU en Reposo` | Cámara y perchas estacionarias | Reducir el consumo de CPU a $< 2\%$. |
| `Memoria VRAM` | Techo máximo de 64MB concurrentes | Limitar dimensiones a 1024x1024 px y descartar texturas fuera del rango $Z > 8.0\text{m}$. |
