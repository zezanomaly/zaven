# Data Model: Storefront Content Management System (CMS)

**Feature**: `031-storefront-content-management`  
**Date**: 2026-11-16  
**Status**: Ready for Implementation (Phase 1)  

---

## 1. Modelo Relacional en PostgreSQL (Esquema `zaven`)

La persistencia del contenido del Storefront se implementa en la tabla `zaven.storefront_settings`, complementada por una vista de seguridad `zaven.v_public_storefront_settings` para el acceso público de sólo lectura bajo el rol `zaven_web`.

```mermaid
erDiagram
    STOREFRONT_SETTINGS {
        text section_key PK
        jsonb draft_payload
        jsonb published_payload
        boolean has_pending_draft
        uuid revision_id
        timestamptz published_at
        text published_by
        timestamptz updated_at
        text updated_by
    }

    MEDIA_ASSET {
        bigint id PK
        text storage_key
        text checksum_sha256
        text mime_type
        bigint bytes
        int width
        int height
        text public_url
        text alt_text
        boolean is_decorative
    }

    AUDIT_CHANGE_LOG {
        bigint id PK
        text table_name
        text operation
        text actor
        jsonb old_values
        jsonb new_values
        timestamptz created_at
    }

    STOREFRONT_SETTINGS ||--o{ MEDIA_ASSET : references_media
    STOREFRONT_SETTINGS ||--o{ AUDIT_CHANGE_LOG : audited_by
```

---

### 1.1. Definición DDL de Tabla: `zaven.storefront_settings`

```sql
CREATE TABLE zaven.storefront_settings (
    section_key text PRIMARY KEY,
    draft_payload jsonb NOT NULL,
    published_payload jsonb NOT NULL,
    has_pending_draft boolean NOT NULL DEFAULT false,
    revision_id uuid NOT NULL DEFAULT gen_random_uuid(),
    published_at timestamptz,
    published_by text,
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    updated_by text NOT NULL,

    CONSTRAINT ck_storefront_settings_valid_section_key CHECK (
        section_key IN (
            'branding',
            'hero',
            'tagline',
            'benefits',
            'how_it_works',
            'drop_gallery',
            'social_proof',
            'faq',
            'final_cta'
        )
    ),
    CONSTRAINT ck_storefront_settings_json_objects CHECK (
        jsonb_typeof(draft_payload) = 'object' AND
        jsonb_typeof(published_payload) = 'object'
    )
);

COMMENT ON TABLE zaven.storefront_settings IS 'Configuración centralizada y contenido dinámico de la página de inicio del Storefront ZAVEN.';
COMMENT ON COLUMN zaven.storefront_settings.section_key IS 'Identificador canónico de la sección del inicio o componente estructural.';
COMMENT ON COLUMN zaven.storefront_settings.draft_payload IS 'Contenido en estado de borrador editable por operadores.';
COMMENT ON COLUMN zaven.storefront_settings.published_payload IS 'Contenido publicado activo consumido por el Storefront público.';
COMMENT ON COLUMN zaven.storefront_settings.has_pending_draft IS 'Bandera de conveniencia que indica si el borrador difiere de la versión publicada.';
COMMENT ON COLUMN zaven.storefront_settings.revision_id IS 'Identificador único de versión para control de concurrencia optimista.';

-- Índice para búsquedas rápidas de secciones con cambios pendientes
CREATE INDEX ix_storefront_settings_pending 
    ON zaven.storefront_settings (section_key) 
    WHERE has_pending_draft = true;

-- Disparador de auditoría inmutable obligatorio (Principio I y V de la Constitución)
CREATE TRIGGER trg_storefront_settings_audit
    AFTER INSERT OR UPDATE OR DELETE ON zaven.storefront_settings
    FOR EACH ROW EXECUTE FUNCTION audit.tg_change_log();
```

---

### 1.2. Vista de Barrera de Seguridad Pública: `zaven.v_public_storefront_settings`

```sql
CREATE VIEW zaven.v_public_storefront_settings
WITH (security_barrier = true) AS
SELECT
    section_key,
    published_payload AS content,
    updated_at
FROM zaven.storefront_settings;

COMMENT ON VIEW zaven.v_public_storefront_settings IS 'Vista pública segura de sólo lectura para el Storefront público, exponiendo exclusivamente contenido publicado.';

-- Permisos según Principio V de la Constitución
REVOKE ALL ON zaven.storefront_settings FROM PUBLIC;
REVOKE ALL ON zaven.v_public_storefront_settings FROM PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE ON zaven.storefront_settings TO zaven_admin;
GRANT SELECT ON zaven.v_public_storefront_settings TO zaven_web;
GRANT SELECT ON zaven.v_public_storefront_settings TO zaven_admin;
```

---

## 2. Esquemas de Carga Útil (Payloads JSONB por Sección)

### 2.1. Sección `'branding'` (Logotipos de Identidad)
```json
{
  "header_logo_dark": {
    "media_asset_id": 101,
    "public_url": "/assets/isologo-negativo.svg",
    "alt_text": "ZAVEN - Logotipo Dark"
  },
  "header_logo_light": {
    "media_asset_id": 102,
    "public_url": "/assets/isologo-positivo.svg",
    "alt_text": "ZAVEN - Logotipo Light"
  },
  "floating_logo_dark": {
    "media_asset_id": 101,
    "public_url": "/assets/isologo-negativo.svg",
    "alt_text": "ZAVEN - Isologo Flotante Dark"
  },
  "floating_logo_light": {
    "media_asset_id": 102,
    "public_url": "/assets/isologo-positivo.svg",
    "alt_text": "ZAVEN - Isologo Flotante Light"
  },
  "footer_logo_dark": {
    "media_asset_id": 101,
    "public_url": "/assets/isologo-negativo.svg",
    "alt_text": "ZAVEN - Footer Dark"
  },
  "footer_logo_light": {
    "media_asset_id": 102,
    "public_url": "/assets/isologo-positivo.svg",
    "alt_text": "ZAVEN - Footer Light"
  }
}
```

### 2.2. Sección `'hero'`
```json
{
  "badge": "Drop Inaugural · Edición Limitada",
  "title": "Viste arte gráfico de autor sin uniformarte",
  "lead": "Prendas de corte exclusivo en algodón de alto gramaje con ilustraciones originales en serigrafía. Confeccionadas éticamente en Colombia en tirajes estrictamente limitados.",
  "cta_text": "EXPLORAR PIEZAS",
  "cta_destination": "#drop-activo",
  "proof_strip_text": "100 unidades numeradas por referencia",
  "cover_image": {
    "media_asset_id": 201,
    "public_url": "/assets/prototipo_zaven.jpeg",
    "alt_text": "Camiseta de autor ZAVEN con ilustración exclusiva en serigrafía",
    "aspect_ratio": "4/5"
  }
}
```

### 2.3. Sección `'tagline'`
```json
{
  "label": "Manifiesto de postura",
  "quote": "Cada prenda es un lienzo de postura y libertad gráfica. Rechazamos la producción en serie para crear piezas que desafían la uniformidad."
}
```

### 2.4. Sección `'benefits'` (Máx 4 tarjetas)
```json
{
  "badge": "Propuesta de autor",
  "title": "Diseñado con intención, confeccionado con rigor",
  "subtitle": "Cada detalle responde a un estándar textil estricto concebido para perdurar más allá de las temporadas efímeras.",
  "items": [
    {
      "id": "benefit-1",
      "title": "Identidad irrepetible",
      "description": "Lleva una obra gráfica contemporánea estampada a mano en lugar de prendas genéricas de producción masiva.",
      "icon_svg": "<svg ...>...</svg>",
      "icon_media_id": null
    },
    {
      "id": "benefit-2",
      "title": "Estructura que perdura",
      "description": "Tejido en algodón peinado de 240 g/m² que preserva su silueta estructurada y firmeza lavado tras lavado.",
      "icon_svg": "<svg ...>...</svg>",
      "icon_media_id": null
    },
    {
      "id": "benefit-3",
      "title": "Trazabilidad y confección justa",
      "description": "Producción ética local en Colombia que remunera con justicia a talleres artesanales sin intermediarios opacos.",
      "icon_svg": "<svg ...>...</svg>",
      "icon_media_id": null
    },
    {
      "id": "benefit-4",
      "title": "Compra humana y asistida",
      "description": "Atención directa vía WhatsApp con asesores reales para coordinar entalle, reservas y despachos sin fricción.",
      "icon_svg": "<svg ...>...</svg>",
      "icon_media_id": null
    }
  ]
}
```

### 2.5. Sección `'how_it_works'` (3 pasos fijos)
```json
{
  "badge": "Proceso transparente",
  "title": "Cómo funciona la compra de autor",
  "subtitle": "Sin intermediarios opacos ni carritos impersonales. Tres pasos directos desde nuestro taller hasta tus manos.",
  "steps": [
    {
      "number": "01",
      "title": "Elige tu lienzo textil",
      "description": "Explora las obras del drop activo, consulta la tabla de medidas y selecciona tu talla antes de que se agote el tiraje numerado.",
      "icon_svg": null,
      "icon_media_id": null
    },
    {
      "number": "02",
      "title": "Confirma vía WhatsApp",
      "description": "Un asesor valida tu selección, resuelve inquietudes de entalle y asegura tu número de serie exclusivo sin pasarelas confusas.",
      "icon_svg": null,
      "icon_media_id": null
    },
    {
      "number": "03",
      "title": "Recibe tu pieza numerada",
      "description": "Tu camiseta llega empacada en caja coleccionable con certificado de autenticidad firmado y sello de confección ética en Colombia.",
      "icon_svg": null,
      "icon_media_id": null
    }
  ]
}
```

### 2.6. Sección `'drop_gallery'`
```json
{
  "eyebrow": "Drop Activo · Colecciones",
  "title": "Pasillo de Autor",
  "mouse_hint": "Desplázate para avanzar",
  "touch_hint": "Desliza para avanzar",
  "tag_action_text": "Ver"
}
```

### 2.7. Sección `'social_proof'` (Colección dinámica)
```json
{
  "badge": "Comunidad y respaldo",
  "title": "La voz de quienes visten autor",
  "subtitle": "Diseñadores, creativos y coleccionistas que apuestan por prendas con postura y confección ética en Colombia.",
  "stats": [
    { "value": "100", "label": "Piezas numeradas por drop" },
    { "value": "240g", "label": "Gramaje textil en algodón peinado" },
    { "value": "4.9/5", "label": "Satisfacción en atención asistida" }
  ],
  "testimonials": [
    {
      "id": "t-1",
      "position": 1,
      "quote": "El gramaje de 240 gramos se siente pesado y prémium desde el primer tacto. La ilustración en serigrafía no tiene esa textura plástica incómoda; se funde con el tejido.",
      "author": "Mateo Cifuentes",
      "role": "Director Creativo",
      "city": "Bogotá",
      "item": "Camiseta Tótem · Talla L"
    },
    {
      "id": "t-2",
      "position": 2,
      "quote": "Compré en preventa asistida por WhatsApp. El equipo resolvió mis dudas de entalle oversize y el certificado con número de serie es un detalle de colección brutal.",
      "author": "Juliana Vargas",
      "role": "Diseñadora Gráfica",
      "city": "Medellín",
      "item": "Camiseta Metamorfosis · Talla M"
    },
    {
      "id": "t-3",
      "position": 3,
      "quote": "Es difícil encontrar marcas independientes en Colombia con este rigor en patronaje y postura gráfica. No encoge al lavar y el cuello mantiene su forma intacta.",
      "author": "Daniel Restrepo",
      "role": "Arquitecto y Coleccionista",
      "city": "Cali",
      "item": "Camiseta Vórtice · Talla XL"
    }
  ]
}
```

### 2.8. Sección `'faq'` (Colección dinámica)
```json
{
  "badge": "Respuestas claras",
  "title": "Preguntas frecuentes",
  "subtitle": "Todo lo que necesitas saber sobre nuestros tirajes limitados, materiales y proceso de compra asistida.",
  "items": [
    {
      "id": "faq-1",
      "position": 1,
      "question": "¿Cuántas unidades se producen por cada diseño?",
      "answer": "Cada drop se compone de un tiraje cerrado de 100 camisetas numeradas. Una vez agotada la edición, la gráfica no vuelve a estamparse en la misma combinación cromática, garantizando la exclusividad de tu pieza."
    },
    {
      "id": "faq-2",
      "position": 2,
      "question": "¿Qué tipo de tela y gramaje textil utilizan?",
      "answer": "Confeccionamos en algodón 100% peinado nacional con un gramaje de 240 gramos por metro cuadrado. Esto otorga una caída pesada y estructurada que no se deforma ni se transparenta con el uso continuo."
    }
  ]
}
```

### 2.9. Sección `'final_cta'`
```json
{
  "badge": "Asegura tu pieza",
  "title": "El arte gráfico no espera a nadie",
  "description": "Nuestras prendas son de tiraje estrictamente limitado y numerado a 100 unidades por referencia. Explora el drop activo antes de que se agote la producción.",
  "cta_text": "Explorar colección",
  "cta_destination": "#drop-activo",
  "divider_text": "O únete a la comunidad de acceso prioritario",
  "lead_form": {
    "title": "Sé el primero en acceder al próximo drop",
    "description": "Recibe una invitación privada antes del lanzamiento público para asegurar tu talla y número de serie exclusivo."
  }
}
```

---

## 3. Máquina de Estados del Flujo Borrador / Publicado

```mermaid
stateDiagram-v2
    [*] --> PublicadoInicial: Migración 0013 / Semilla
    
    PublicadoInicial --> BorradorEnEdicion: PUT /sections/{key}/draft
    BorradorEnEdicion --> BorradorEnEdicion: PUT /sections/{key}/draft
    
    state BorradorEnEdicion {
        [*] --> Editando
        Editando --> Previsualizando
        Previsualizando --> Editando
    }

    BorradorEnEdicion --> PublicadoActivo: POST /publish (Validación Exitosa)
    BorradorEnEdicion --> BorradorEnEdicion: POST /publish (Error 422: Campos faltantes)
    BorradorEnEdicion --> PublicadoActivo: POST /draft/discard (Confirmado)
    
    PublicadoActivo --> BorradorEnEdicion: PUT /sections/{key}/draft
```

---

## 4. Modelos Pydantic v2 (Backend)

Todos los modelos de entrada heredan de `In(BaseModel)` con `extra="forbid"` y `str_strip_whitespace=True` conforme al Principio III de la Constitución de ZAVEN.

```python
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal, Optional, List
import uuid
from datetime import datetime

class In(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True
    )

class MediaRef(In):
    media_asset_id: Optional[int] = None
    public_url: str = Field(..., max_length=500)
    alt_text: str = Field(..., max_length=150)
    aspect_ratio: Optional[str] = Field(None, max_length=20)

class BrandingSettingsIn(In):
    header_logo_dark: MediaRef
    header_logo_light: MediaRef
    floating_logo_dark: MediaRef
    floating_logo_light: MediaRef
    footer_logo_dark: MediaRef
    footer_logo_light: MediaRef

class HeroSettingsIn(In):
    badge: str = Field(..., max_length=40)
    title: str = Field(..., max_length=100)
    lead: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    proof_strip_text: str = Field(..., max_length=60)
    cover_image: MediaRef

class TaglineSettingsIn(In):
    label: str = Field(..., max_length=40)
    quote: str = Field(..., max_length=180)

class BenefitItemIn(In):
    id: str = Field(..., max_length=50)
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: Optional[str] = Field(None, max_length=2000)
    icon_media_id: Optional[int] = None

class BenefitsSettingsIn(In):
    badge: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: Optional[str] = Field(None, max_length=200)
    items: List[BenefitItemIn] = Field(..., min_length=1, max_length=4)

class HowItWorksStepIn(In):
    number: Literal["01", "02", "03"]
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: Optional[str] = Field(None, max_length=2000)
    icon_media_id: Optional[int] = None

class HowItWorksSettingsIn(In):
    badge: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: Optional[str] = Field(None, max_length=200)
    steps: List[HowItWorksStepIn] = Field(..., min_length=3, max_length=3)

class DropGallerySettingsIn(In):
    eyebrow: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    mouse_hint: str = Field(..., max_length=40)
    touch_hint: str = Field(..., max_length=40)
    tag_action_text: str = Field(default="Ver", max_length=20)

class StatItemIn(In):
    value: str = Field(..., max_length=15)
    label: str = Field(..., max_length=60)

class TestimonialItemIn(In):
    id: str = Field(..., max_length=50)
    position: int = Field(..., ge=1, le=100)
    quote: str = Field(..., max_length=300)
    author: str = Field(..., max_length=60)
    role: Optional[str] = Field(None, max_length=60)
    city: Optional[str] = Field(None, max_length=40)
    item: Optional[str] = Field(None, max_length=60)

class SocialProofSettingsIn(In):
    badge: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: Optional[str] = Field(None, max_length=200)
    stats: List[StatItemIn] = Field(..., min_length=1, max_length=4)
    testimonials: List[TestimonialItemIn] = Field(..., min_length=1)

class FaqItemIn(In):
    id: str = Field(..., max_length=50)
    position: int = Field(..., ge=1, le=100)
    question: str = Field(..., max_length=150)
    answer: str = Field(..., max_length=500)

class FaqSettingsIn(In):
    badge: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: Optional[str] = Field(None, max_length=200)
    items: List[FaqItemIn] = Field(..., min_length=1)

class FinalCtaSettingsIn(In):
    badge: Optional[str] = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    description: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    divider_text: Optional[str] = Field(None, max_length=60)
    lead_form_title: str = Field(..., max_length=60)
    lead_form_desc: str = Field(..., max_length=200)

class StorefrontSectionDraftUpdateIn(In):
    revision_id: Optional[uuid.UUID] = None
    payload: dict

class StorefrontPublishIn(In):
    section_key: Optional[str] = None  # None = publicar todo el borrador

class StorefrontSectionOut(BaseModel):
    model_config = ConfigDict(frozen=True)
    section_key: str
    draft_payload: dict
    published_payload: dict
    has_pending_draft: boolean
    revision_id: uuid.UUID
    published_at: Optional[datetime]
    published_by: Optional[str]
    updated_at: datetime
    updated_by: str

class StorefrontPublicOverviewOut(BaseModel):
    model_config = ConfigDict(frozen=True)
    branding: dict
    hero: dict
    tagline: dict
    benefits: dict
    how_it_works: dict
    drop_gallery: dict
    social_proof: dict
    faq: dict
    final_cta: dict
    updated_at: datetime
```
