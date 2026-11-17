# Data Model: Gestión Independiente de Imágenes de Fondo del HERO por Tema (Light/Dark)

**Feature Branch**: `032-hero-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Complete  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/032-hero-theme-backgrounds/spec.md)

---

## 1. Entidades del Dominio y Modelos de Datos

### 1.1. Estructura de Referencia Multimedia (`MediaRef`)
Utilizada para referenciar imágenes gestionadas en la biblioteca centralizada (`zaven.media_assets` y Cloudinary):

```python
class MediaRef(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)
    
    media_asset_id: int | None = Field(
        default=None, 
        description="Identificador interno del activo en zaven.media_assets (opcional si es imagen externa/por defecto)"
    )
    url: str = Field(
        ..., 
        max_length=2048, 
        description="URL pública HTTPS del activo gráfico optimizado"
    )
    alt_text: str | None = Field(
        default=None, 
        max_length=150, 
        description="Texto descriptivo para accesibilidad (o vacío si es puramente ornamental)"
    )
    is_decorative: bool = Field(
        default=True, 
        description="Indica si la imagen tiene función puramente ambiental/escenográfica (default: True para fondos)"
    )
```

---

### 1.2. Esquema Administrativo de Entrada (`HeroSettingsIn`)
Modelo Pydantic para la actualización del borrador de la sección `'hero'` desde el panel de administración (`/admin/storefront`):

```python
class HeroSettingsIn(In):
    badge: str = Field(..., min_length=2, max_length=40, description="Insignia superior de lanzamiento")
    title: str = Field(..., min_length=5, max_length=100, description="Titular principal del Hero")
    lead: str = Field(..., min_length=10, max_length=250, description="Texto de apoyo editorial")
    cta_text: str = Field(..., min_length=2, max_length=35, description="Texto del botón principal")
    cta_destination: str = Field(default="#drop-activo", max_length=100, description="Destino del botón")
    proof_strip_text: str = Field(..., min_length=5, max_length=60, description="Texto de prueba social rápida")
    cover_image: MediaRef = Field(..., description="Imagen de portada en relación de aspecto 4:5")
    background_image_light: MediaRef | None = Field(
        default=None, 
        description="Imagen de fondo específica para modo claro (Light Mode)"
    )
    background_image_dark: MediaRef | None = Field(
        default=None, 
        description="Imagen de fondo específica para modo oscuro (Dark Mode)"
    )
```

**Reglas de Validación Administrativa**:
- Formatos admitidos: `image/webp`, `image/avif`, `image/jpeg`, `image/png`, `image/svg+xml`.
- Peso máximo: `<= 10 MB` (10,485,760 bytes).
- Dimensiones máximas (ADR-0007): Ancho `<= 8192 px`, Alto `<= 8192 px`, Área `<= 32 MP` (33,554,432 píxeles).
- Sanitización SVG: Supresión de nodos `<script>`, eventos en línea (`onload`, `onerror`), `<foreignObject>`, y rechazo de DTD externas.
- Prevención de políglotas: Inspección estricta de cabeceras mágicas y bytes binarios, abortando ante payloads ejecutables incrustados.

---

### 1.3. Esquema Público de Salida del Storefront (`PublicHeroOut`)
Modelo expuesto por la API pública en `GET /v1/storefront` bajo rol `zaven_web`:

```python
class PublicHeroOut(BaseModel):
    model_config = ConfigDict(frozen=True)
    
    badge: str
    title: str
    lead: str
    cta_text: str
    cta_destination: str
    proof_strip_text: str
    cover_image: MediaRef
    background_image_light: str = Field(
        ..., 
        description="URL garantizada de fondo en modo claro (configurada o fallback por defecto)"
    )
    background_image_dark: str = Field(
        ..., 
        description="URL garantizada de fondo en modo oscuro (configurada o fallback por defecto)"
    )
```

**Lógica de Inyección de Fallback**:
```python
DEFAULT_HERO_BG_LIGHT = "/images/hero/hero-bg-default-light.webp"
DEFAULT_HERO_BG_DARK = "/images/hero/hero-bg-default-dark.webp"

def resolve_public_hero(raw_hero_dict: dict) -> PublicHeroOut:
    bg_light = (
        raw_hero_dict.get("background_image_light", {}).get("url")
        if raw_hero_dict.get("background_image_light")
        else None
    ) or DEFAULT_HERO_BG_LIGHT
    
    bg_dark = (
        raw_hero_dict.get("background_image_dark", {}).get("url")
        if raw_hero_dict.get("background_image_dark")
        else None
    ) or DEFAULT_HERO_BG_DARK
    
    return PublicHeroOut(
        badge=raw_hero_dict["badge"],
        title=raw_hero_dict["title"],
        lead=raw_hero_dict["lead"],
        cta_text=raw_hero_dict["cta_text"],
        cta_destination=raw_hero_dict.get("cta_destination", "#drop-activo"),
        proof_strip_text=raw_hero_dict["proof_strip_text"],
        cover_image=MediaRef(**raw_hero_dict["cover_image"]),
        background_image_light=bg_light,
        background_image_dark=bg_dark,
    )
```

---

## 2. Persistencia en Base de Datos (PostgreSQL 16)

La persistencia se realiza dentro de la tabla modular existente `zaven.storefront_settings`, sin alterar el DDL de la tabla, mediante actualización del objeto JSON de la clave `'hero'`:

```sql
-- Estructura del registro para section_key = 'hero'
-- draft_payload (JSONB)
{
  "badge": "Drop Inaugural · Edición Limitada",
  "title": "Viste arte gráfico de autor sin uniformarte",
  "lead": "Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía.",
  "cta_text": "EXPLORAR PIEZAS",
  "cta_destination": "#drop-activo",
  "proof_strip_text": "100 unidades numeradas por referencia",
  "cover_image": {
    "media_asset_id": 201,
    "url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/cover-drop1.webp",
    "alt_text": "Camiseta Oversized ZAVEN Edición Limitada",
    "is_decorative": false
  },
  "background_image_light": {
    "media_asset_id": 305,
    "url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/bg-hero-light.webp",
    "alt_text": "Textura textil clara ZAVEN",
    "is_decorative": true
  },
  "background_image_dark": {
    "media_asset_id": 306,
    "url": "https://res.cloudinary.com/zaven/image/upload/v1/hero/bg-hero-dark.webp",
    "alt_text": "Textura textil oscura ZAVEN",
    "is_decorative": true
  }
}
```

---

## 3. Modelo del Cliente Frontend (TypeScript / Astro)

### 3.1. Interfaz de Datos del Hero
```typescript
export interface HeroContent {
  badge: string;
  title: string;
  lead: string;
  cta_text: string;
  cta_destination: string;
  proof_strip_text: string;
  cover_image: {
    media_asset_id?: number | null;
    url: string;
    alt_text?: string | null;
    is_decorative?: boolean;
  };
  background_image_light: string;
  background_image_dark: string;
}
```

### 3.2. Estructura de Renderizado en `Hero.astro`
```astro
---
interface Props {
  content: HeroContent;
}
const { content } = Astro.props;
---
<section class="hero" id="inicio">
  <!-- Capas de fondo desacopladas con transición por opacidad -->
  <div 
    class="hero__bg-layer hero__bg-layer--light" 
    style={`background-image: url('${content.background_image_light}');`}
    aria-hidden="true"
  ></div>
  <div 
    class="hero__bg-layer hero__bg-layer--dark" 
    style={`background-image: url('${content.background_image_dark}');`}
    aria-hidden="true"
  ></div>
  
  <!-- Scrim overlay para contraste garantizado WCAG AA (>= 4.5:1) -->
  <div class="hero__scrim-overlay" aria-hidden="true"></div>
  
  <!-- Contenido textual y CTA del Hero -->
  <div class="hero__container">
    <div class="hero__badge">{content.badge}</div>
    <h1 class="hero__title">{content.title}</h1>
    <p class="hero__lead">{content.lead}</p>
    <a href={content.cta_destination} class="hero__cta btn btn--primary">
      {content.cta_text}
    </a>
  </div>
</section>
```
