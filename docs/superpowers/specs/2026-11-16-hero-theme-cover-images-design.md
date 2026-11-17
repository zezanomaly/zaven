# Especificación de Diseño: Gestión Bitemática de Portada en Módulo HERO (Storefront CMS)

**Fecha:** 2026-11-16  
**Autor:** Antigravity (Senior Security & Requirements QA / Lead Architect)  
**Estado:** Aprobado para Implementación  
**Alcance:** Backend API (FastAPI/Pydantic), Frontend Admin (Astro/TypeScript), Storefront Público (Hero.astro/CSS) y Demo Storage.

---

## 1. Contexto y Justificación del Negocio

El Storefront de ZAVEN cuenta con soporte bitemático (*Light Mode* y *Dark Mode*) en sus fondos de sección, logotipos institucionales y paleta cromática (Constitución ZAVEN §III, Feature 015 y Feature 033). 
Sin embargo, la imagen de portada editorial del módulo **HERO** (representativa de la prenda física en relación 4:5 · 540×675 px) se gestionaba históricamente mediante un único campo canónico (`cover_image`). Esto causaba que sobre fondos claros u oscuros la fotografía editorial pudiera perder contraste, armonía de iluminación o legibilidad visual.

Este diseño formaliza la gestión independiente de portadas por tema:
* `cover_image_light`: Portada optimizada para fondos claros.
* `cover_image_dark`: Portada optimizada para fondos oscuros.
* `cover_image`: Fallback retrocompatible obligatorio para garantizar continuidad operativa sin migraciones destructivas.

---

## 2. Principios de Arquitectura y Gobernanza

1. **Retrocompatibilidad Estricta (Zero-Downtime):** Ningún cliente o consumidor público de la API `/v1/storefront` se romperá si no especifica portadas bitemáticas; el backend resuelve automáticamente el fallback a `cover_image`.
2. **Estabilidad Visual y Rendimiento (CLS = 0.00):** La conmutación de portada entre temas se ejecuta vía CSS puro (`opacity` con fundido cruzado de 300 ms, o 0 ms bajo `prefers-reduced-motion: reduce`) sobre un marco de relación fija (4:5), impidiendo cualquier reflow o Cumulative Layout Shift.
3. **Blindaje Multimedia (ADR-0007 y Constitución IV):** Validación estricta de extensiones (`webp`, `avif`, `jpeg`, `png`), tamaño máximo $\le 10\text{ MB}$, validación anti-SSRF y mitigación de inyecciones en `alt_text`.
4. **Paridad de Entornos (Producción PostgreSQL vs. Modo Demo):** El comportamiento bitemático se implementa de manera idéntica tanto en persistencia real PostgreSQL (`zaven.storefront_settings`) como en `DemoStorage` del cliente.

---

## 3. Modelo de Datos y Esquemas

### 3.1 Backend Pydantic (`backend/api/app/schemas_admin.py`)
```python
class HeroSettingsIn(ThemeBackgroundsIn):
    badge: str = Field(..., max_length=40)
    title: str = Field(..., max_length=100)
    lead: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    proof_strip_text: str = Field(..., max_length=60)
    cover_image: MediaRef  # Fallback canónico obligatorio
    cover_image_light: MediaRef | None = None
    cover_image_dark: MediaRef | None = None

    @field_validator("cover_image_light", "cover_image_dark", mode="before")
    @classmethod
    def sanitize_cover_fields(cls, v: Any) -> Any:
        if isinstance(v, str):
            clean = v.strip()
            return clean if clean else None
        return v
```

### 3.2 Lógica de Resolución Pública (`backend/api/app/services/storefront_service.py`)
En `resolve_public_hero()`:
* Si `cover_image_light` es `None`, se asigna el objeto/URL de `cover_image`.
* Si `cover_image_dark` es `None`, se asigna el objeto/URL de `cover_image`.
* Garantiza que `/v1/storefront` exponga siempre ambas portadas resueltas.

### 3.3 Tipado Frontend (`frontend/src/types/storefront.ts`)
```typescript
export interface HeroSectionPayload {
  badge: string;
  title: string;
  lead: string;
  cta_text: string;
  cta_destination: string;
  proof_strip_text: string;
  cover_image: ImageRef;
  cover_image_light?: ImageRef | string | null;
  cover_image_dark?: ImageRef | string | null;
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}
```

---

## 4. Diseño de la Interfaz Administrativa (CMS Storefront)

### 4.1 Renderizado del Formulario (`frontend/src/scripts/storefront/render.ts`)
La sección de portada en `renderHeroEditor()` se reestructura en una cuadrícula de dos columnas:
1. **Columna Izquierda · Portada Tema Claro (Light Mode):**
   * Previsualizador enmarcado de 140×175 px (ratio 4:5) sobre lienzo `#F1ECE4`.
   * Botón *"Subir Portada Light"* (`#upload-hero-cover-light`).
   * Botón *"Restablecer"* (`#btn-clear-hero-cover-light`).
   * Inputs de texto para URL (`#hero-cover-light-url`) y `alt_text` (`#hero-cover-light-alt`).
2. **Columna Derecha · Portada Tema Oscuro (Dark Mode):**
   * Previsualizador de 140×175 px sobre lienzo `#171717`.
   * Botón *"Subir Portada Dark"* (`#upload-hero-cover-dark`).
   * Botón *"Restablecer"* (`#btn-clear-hero-cover-dark`).
   * Inputs de texto para URL (`#hero-cover-dark-url`) y `alt_text` (`#hero-cover-dark-alt`).
3. **Sincronización Automática con `cover_image`:**
   * Al actualizar `cover_image_dark` (o si sólo se edita una portada), el estado de borrador mantiene `cover_image` poblado con la versión canónica más representativa.

### 4.2 Controladores de Eventos (`frontend/src/scripts/storefront/init.ts`)
En `attachHeroListeners()`:
* Se enlaza la subida por archivo a través de `api.uploadMedia(file, alt)`.
* Se soportan eventos `oninput` y `onchange` para URL y texto alternativo.
* Los botones de restablecimiento borran la sobreescritura específica para heredar el fallback general.
* Se marca el borrador como `isDirty` activando la advertencia de navegación y el botón de guardado.

---

## 5. Diseño del Componente Público y Estilos Cinemáticos

### 5.1 Marcado HTML (`frontend/src/components/public/Hero.astro`)
En `.hero-media #hero-image-frame`:
```html
<div class="image-frame hero-parallax-image" id="hero-image-frame">
  <!-- Portada Modo Claro -->
  <div class="hero-cover-layer hero-cover-layer--light">
    <CloudinaryImage
      src={coverLightUrl}
      alt={coverLightAlt}
      aspectRatio="4/5"
      width={640}
      height={800}
      priority={true}
      class="hero-image"
    />
  </div>

  <!-- Portada Modo Oscuro -->
  <div class="hero-cover-layer hero-cover-layer--dark">
    <CloudinaryImage
      src={coverDarkUrl}
      alt={coverDarkAlt}
      aspectRatio="4/5"
      width={640}
      height={800}
      priority={true}
      class="hero-image"
    />
  </div>
</div>
```

### 5.2 Estilos CSS Estándar (`frontend/src/styles/components/hero.css`)
```css
.hero-cover-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transition: opacity var(--hero-transition-duration, 300ms) ease;
  will-change: opacity;
}

.hero-cover-layer--light {
  opacity: 0;
  pointer-events: none;
}

.hero-cover-layer--dark {
  opacity: 0;
  pointer-events: none;
}

html[data-theme="light"] .hero-cover-layer--light {
  opacity: 1;
  pointer-events: auto;
}

html[data-theme="light"] .hero-cover-layer--dark {
  opacity: 0;
  pointer-events: none;
}

html[data-theme="dark"] .hero-cover-layer--dark {
  opacity: 1;
  pointer-events: auto;
}

html[data-theme="dark"] .hero-cover-layer--light {
  opacity: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .hero-cover-layer {
    transition: none !important;
  }
}
```

---

## 6. Persistencia y Modo Demo (`DemoStorage` e `index.astro`)

1. **`frontend/src/lib/demo-storage.ts`:**
   * Las semillas iniciales de `hero` incluyen `cover_image_light` y `cover_image_dark`.
   * En `getStorefrontPreflight()`, se audita la presencia de portada válida para ambos temas.
2. **`frontend/src/pages/index.astro`:**
   * En `hydrateDemoStorefront()`, se actualizan los `src` y `alt` de `.hero-cover-layer--light img` y `.hero-cover-layer--dark img` cuando el modo demo está activo.

---

## 7. Estrategia de Pruebas y Validación

1. **Backend Tests (`pytest`):**
   * Validación del esquema `HeroSettingsIn` con `cover_image_light` y `cover_image_dark` nulos o válidos.
   * Rechazo de URLs inseguras (SSRF).
   * Verificación de resolución pública en `test_storefront_service.py`.
2. **Frontend Tests (`vitest`):**
   * Validación estática de selectores CSS en `hero.css` (sin `:global()`).
   * Comprobación de renderizado en `Hero.astro` con ambas portadas.
   * Pruebas de integración para `renderHeroEditor()` y `attachHeroListeners()`.
3. **Inspección Visual Headless (`Playwright`):**
   * Navegación a `http://localhost:4321/`.
   * Conmutación entre `light` y `dark` certificando el cambio de portada y CLS = 0.00.
