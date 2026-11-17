# Data Model: Gestión Independiente de Imágenes de Fondo por Tema en Módulos del Storefront

**Feature Branch**: `033-storefront-theme-backgrounds`  
**Date**: 2026-11-16  
**Status**: Complete  
**Spec Reference**: [spec.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/spec.md)  
**Research Reference**: [research.md](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/033-storefront-theme-backgrounds/research.md)

---

## 1. Entidades del Dominio y Modelos Backend (FastAPI / Pydantic v2)

### 1.1. Objeto de Valor Multimedia (`MediaRef`)
Utilizado de forma homogénea para referenciar activos gráficos tanto locales como remotos o de Cloudinary:

```python
class MediaRef(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    media_asset_id: int | None = Field(
        default=None,
        description="Identificador del activo en zaven.media_assets (opcional si es imagen externa)"
    )
    url: str = Field(
        ...,
        max_length=2048,
        description="URL pública HTTPS del recurso optimizado"
    )
    public_url: str | None = Field(
        default=None,
        max_length=2048,
        description="URL pública canónica alternativa para compatibilidad de vistas"
    )
    alt_text: str | None = Field(
        default=None,
        max_length=150,
        description="Texto alternativo accesible para lectores de pantalla"
    )
    is_decorative: bool = Field(
        default=True,
        description="Indica si la imagen cumple función puramente ambiental/escenográfica (default: True)"
    )
```

---

### 1.2. Esquemas Administrativos de Entrada (`backend/api/app/schemas_admin.py`)

Todos los esquemas heredan de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True`, e incorporan un validador que convierte cadenas vacías en `None`:

```python
# Función validadora reutilizable para campos de fondo
def _sanitize_background_fields(v: Any) -> Any:
    if isinstance(v, str):
        clean = v.strip()
        return clean if clean else None
    return v

# 1. Tagline Reveal
class TaglineSettingsIn(In):
    label: str = Field(..., min_length=3, max_length=40)
    quote: str = Field(..., min_length=10, max_length=180)
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)

# 2. Beneficios
class BenefitItemIn(In):
    id: str = Field(..., max_length=50)
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: str | None = Field(None, max_length=2000)
    icon_media_id: int | None = None

class BenefitsSettingsIn(In):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    items: list[BenefitItemIn] = Field(..., min_length=1, max_length=4)
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)

# 3. Cómo Funciona
class HowItWorksStepIn(In):
    number: Literal["01", "02", "03"]
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: str | None = Field(None, max_length=2000)
    icon_media_id: int | None = None

class HowItWorksSettingsIn(In):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    steps: list[HowItWorksStepIn] = Field(..., min_length=3, max_length=3)
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)

# 4. Prueba Social
class StatItemIn(In):
    value: str = Field(..., max_length=15)
    label: str = Field(..., max_length=60)

class TestimonialItemIn(In):
    id: str = Field(..., max_length=50)
    position: int = Field(..., ge=1, le=100)
    quote: str = Field(..., max_length=300)
    author: str = Field(..., max_length=60)
    role: str | None = Field(None, max_length=60)
    city: str | None = Field(None, max_length=40)
    item: str | None = Field(None, max_length=60)

class SocialProofSettingsIn(In):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    stats: list[StatItemIn] = Field(..., min_length=1, max_length=4)
    testimonials: list[TestimonialItemIn] = Field(..., min_length=1)
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)

# 5. FAQ
class FaqItemIn(In):
    id: str = Field(..., max_length=50)
    position: int = Field(..., ge=1, le=100)
    question: str = Field(..., max_length=150)
    answer: str = Field(..., max_length=500)

class FaqSettingsIn(In):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    items: list[FaqItemIn] = Field(..., min_length=1)
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)

# 6. CTA Final
class LeadFormIn(In):
    title: str = Field(..., max_length=60)
    description: str = Field(..., max_length=200)

class FinalCtaSettingsIn(In):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    description: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    divider_text: str | None = Field(None, max_length=60)
    lead_form: LeadFormIn
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg(cls, v: Any) -> Any:
        return _sanitize_background_fields(v)
```

---

## 2. Modelado de Base de Datos (PostgreSQL 16)

Las referencias a imágenes se persisten dentro de la tabla `zaven.storefront_settings` como parte del documento JSONB `draft_payload` y `published_payload`:

```sql
-- Estructura física existente en PostgreSQL 16
CREATE TABLE zaven.storefront_settings (
    section_key       text PRIMARY KEY,
    draft_payload     jsonb NOT NULL,
    published_payload jsonb NOT NULL,
    has_pending_draft boolean NOT NULL DEFAULT false,
    revision_id       uuid NOT NULL DEFAULT gen_random_uuid(),
    published_at      timestamptz,
    published_by      text,
    updated_at        timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_by        text NOT NULL
);

-- Vista segura para consumo del Storefront público (rol zaven_web)
CREATE OR REPLACE VIEW zaven.v_public_storefront_settings
WITH (security_barrier = true) AS
SELECT
    section_key,
    published_payload AS content,
    updated_at
FROM zaven.storefront_settings;
```

**Regla de Integridad**: Queda categóricamente prohibido almacenar binarios de imágenes en la base de datos (Constitución §IV). Solo se registran objetos `MediaRef` con `url`, `media_asset_id` y metadatos accesibles.

---

## 3. Tipos TypeScript en Frontend (`frontend/src/types/storefront.ts`)

Los tipos de interfaz se extienden para tipar de forma precisa los nuevos campos opcionales:

```typescript
export interface ImageRef {
  media_asset_id?: number | null;
  public_url?: string;
  url?: string;
  alt_text?: string | null;
  aspect_ratio?: string;
  is_decorative?: boolean;
}

// 1. Tagline Reveal
export interface TaglineSectionPayload {
  label: string;
  quote: string;
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

// 2. Beneficios
export interface BenefitsSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  items: BenefitItem[];
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

// 3. Cómo Funciona
export interface HowItWorksSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  steps: HowItWorksStep[];
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

// 4. Prueba Social
export interface SocialProofSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  stats: StatItem[];
  testimonials: TestimonialItem[];
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

// 5. FAQ
export interface FaqSectionPayload {
  badge?: string | null;
  title: string;
  subtitle?: string | null;
  items: FaqItem[];
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}

// 6. CTA Final
export interface FinalCtaSectionPayload {
  badge?: string | null;
  title: string;
  description: string;
  cta_text: string;
  cta_destination: string;
  divider_text?: string | null;
  lead_form: LeadFormPayload;
  background_image_light?: ImageRef | string | null;
  background_image_dark?: ImageRef | string | null;
}
```
