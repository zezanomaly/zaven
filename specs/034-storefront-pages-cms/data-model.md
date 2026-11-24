# Data Model: CMS de Páginas Institucionales, Comerciales y Legales (`034-storefront-pages-cms`)

**Fecha**: 2026-11-23  
**Base de Datos**: PostgreSQL 16 (esquemas `zaven` y `audit`)  
**Migración Versionada**: `backend/db/migrations/0014_storefront_pages.up.sql` / `0014_storefront_pages.down.sql`

---

## 1. Modelo Relacional en PostgreSQL

### 1.1 Función de Integridad para la Sección Protegida `#retracto`

```sql
CREATE OR REPLACE FUNCTION zaven.has_valid_retracto_section(payload jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = zaven, pg_temp
AS $$
    SELECT
        jsonb_typeof(payload) = 'object'
        AND jsonb_typeof(payload -> 'sections') = 'array'
        AND (
            SELECT count(*) = 1
            FROM jsonb_array_elements(payload -> 'sections') AS sec
            WHERE sec ->> 'anchor_id' = 'retracto'
              AND jsonb_typeof(sec -> 'is_protected') = 'boolean'
              AND (sec -> 'is_protected') = 'true'::jsonb
              AND length(btrim(COALESCE(sec ->> 'title', ''))) > 0
              AND (
                  (jsonb_typeof(sec -> 'paragraphs') = 'array' AND jsonb_array_length(sec -> 'paragraphs') > 0)
                  OR (jsonb_typeof(sec -> 'items') = 'array' AND jsonb_array_length(sec -> 'items') > 0)
              )
        );
$$;
```

> **Invariante de Motor (Principio I)**: Ni siquiera una consulta SQL directa puede eliminar la cláusula `retracto`, duplicar su ancla, cambiar `is_protected` a `false` o dejarla vacía en `terminos_y_condiciones`.

### 1.2 Tabla Principal: `zaven.storefront_pages`

| Columna | Tipo | Restricciones / Default | Propósito |
|---|---|---|---|
| `page_key` | `text` | `PRIMARY KEY` (`pk_storefront_pages`) | Identificador canónico: `'nosotros'`, `'contacto'`, `'preguntas_frecuentes'`, `'politica_de_privacidad'`, `'terminos_y_condiciones'`. |
| `draft_payload` | `jsonb` | `NOT NULL` | Contenido completo en borrador editable por administradores. |
| `published_payload` | `jsonb` | `NOT NULL` | Contenido publicado activo consumido por el Storefront público. |
| `has_pending_draft` | `boolean` | `NOT NULL DEFAULT false` | Indica si `draft_payload` difiere de `published_payload`. |
| `revision_id` | `uuid` | `NOT NULL DEFAULT gen_random_uuid()` | Token de versión para control de concurrencia optimista (`save`, `discard`, `publish`). |
| `published_at` | `timestamptz` | `NULL` | Marca temporal UTC de última publicación efectiva. |
| `published_by` | `text` | `NULL` | Identidad de auditoría del operador que publicó (`google:{email}` / `system:migration`). |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT clock_timestamp()` | Marca temporal UTC de última actualización. |
| `updated_by` | `text` | `NOT NULL DEFAULT 'system'` | Identidad de auditoría del último operador que modificó la fila. |

**Restricciones `CHECK` obligatorias**:
- `ck_storefront_pages_valid_page_key`: `page_key IN ('nosotros', 'contacto', 'preguntas_frecuentes', 'politica_de_privacidad', 'terminos_y_condiciones')`.
- `ck_storefront_pages_json_objects`: `jsonb_typeof(draft_payload) = 'object' AND jsonb_typeof(published_payload) = 'object'`.
- `ck_storefront_pages_retracto_protected`: `page_key <> 'terminos_y_condiciones' OR (zaven.has_valid_retracto_section(draft_payload) AND zaven.has_valid_retracto_section(published_payload))`.

**Índices y Disparadores**:
- `ix_storefront_pages_pending`: índice parcial `ON zaven.storefront_pages (page_key) WHERE has_pending_draft = true`.
- `trg_storefront_pages_audit`: `AFTER INSERT OR UPDATE OR DELETE ON zaven.storefront_pages FOR EACH ROW EXECUTE FUNCTION audit.tg_log_change('page_key')`.

### 1.3 Vista Pública de Barrera de Seguridad: `zaven.v_public_storefront_pages`

```sql
CREATE OR REPLACE VIEW zaven.v_public_storefront_pages
WITH (security_barrier = true) AS
SELECT
    page_key,
    published_payload AS content,
    updated_at
FROM zaven.storefront_pages;
```

**Permisos (Principio V)**:
- `REVOKE ALL ON zaven.storefront_pages, zaven.v_public_storefront_pages FROM PUBLIC;`
- `GRANT SELECT, INSERT, UPDATE, DELETE ON zaven.storefront_pages TO zaven_admin;`
- `GRANT SELECT ON zaven.v_public_storefront_pages TO zaven_web, zaven_admin;`
- `GRANT EXECUTE ON FUNCTION zaven.has_valid_retracto_section(jsonb) TO zaven_admin;`

---

## 2. Esquemas de Contenido JSONB y Validaciones Pydantic (`extra="forbid"`, `str_strip_whitespace=True`)

Todos los modelos administrativos heredan de `In(BaseModel)` (`extra="forbid"`, `str_strip_whitespace=True`) y los modelos de salida heredan de `Out(BaseModel)` (`frozen=True`).

### 2.1 Tipos Compartidos y Reglas de Validación (`FR-012`)

| Tipo | Campos / Patrón | Reglas de Validación |
|---|---|---|
| `PageSeoIn` | `title` (`1..100`), `description` (`1..220`) | Ambos obligatorios, texto plano sin saltos de línea. |
| `SafeLinkDestination` | `str` (`1..200`) | Solo `/` (sin `//`), `#...`, `https://...`, `mailto:...`. Rechaza `http://`, `javascript:`, `data:`, `vbscript:`, espacios de control (`\r\n\0`). |
| `AnchorId` | `str | None` (`2..50`) | Regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Único dentro de la misma página. Rechaza lista cerrada de reservados: `top`, `window`, `document`, `location`, `self`, `parent`, `frames`, `history`, `navigator`, `main-content`, `header`, `footer`, `constructor`, `prototype`, `__proto__`, `toString`, `valueOf` (comparación case-insensitive). |
| `ColombianMobilePhone` | `str` (`max 20`) | Acepta entrada con espacios o guiones (ej. `+57 300 987 6543`, `3009876543`). Dígitos extraídos deben ser `^3\d{9}$` (10 dígitos) o `^573\d{9}$` (12 dígitos). Se deriva automáticamente `phone_e164 = "57" + last10`. |
| `EmailStr254` | `str` (`max 254`) | Formato estándar válido `usuario@dominio.tld`, sin espacios ni saltos de línea. |
| `LegalIsoDate` | `date` (`YYYY-MM-DD`) | Fecha calendario real válida (`YYYY-MM-DD`). Serializada como cadena `YYYY-MM-DD`. |

### 2.2 `nosotros` (`AboutPagePayloadIn`)

```json
{
  "seo": { "title": "1..100", "description": "1..220" },
  "hero": {
    "tag": "optional 0..40",
    "title": "1..100",
    "lead": "1..350"
  },
  "story": {
    "title": "1..80",
    "paragraphs": ["1..6 items; each 1..600; rich_text_mode='bold_only'"],
    "feature_card": {
      "metric": "1..20",
      "label": "1..50",
      "description": "1..200"
    }
  },
  "ethics": {
    "tag": "optional 0..40",
    "title": "1..80",
    "subtitle": "optional 0..260",
    "pillars": [
      { "id": "1..50", "title": "1..60", "description": "1..350" }
    ]
  },
  "manifesto": {
    "quote": "1..320",
    "author": "1..80"
  },
  "cta": {
    "title": "1..80",
    "description": "1..220",
    "primary_button": { "label": "1..40", "destination": "SafeLinkDestination 1..200" },
    "secondary_button": { "label": "optional 0..40", "destination": "SafeLinkDestination if label" }
  }
}
```
- **Cardinalidades**: `story.paragraphs`: `1..6`; `ethics.pillars`: `1..6` (numeración visual `01`, `02`, ... derivada del índice).
- **Regla condicional**: Si `cta.secondary_button` existe y `label` no está vacío, `destination` es obligatorio.

### 2.3 `contacto` (`ContactPagePayloadIn`)

```json
{
  "seo": { "title": "1..100", "description": "1..220" },
  "header": {
    "tag": "optional 0..40",
    "title": "1..80",
    "lead": "1..320"
  },
  "whatsapp": {
    "badge": "optional 0..35",
    "title": "1..60",
    "description": "1..260",
    "phone_label": "1..40",
    "phone_display": "ColombianMobilePhone 1..20",
    "phone_e164": "optional str | null in input; always re-derived deterministically as 573XXXXXXXXX (12 digits) from phone_display",
    "schedule_label": "1..40",
    "schedule_value": "1..120",
    "response_time_label": "optional 0..40 (required if response_time_value set)",
    "response_time_value": "optional 0..120",
    "prefilled_message": "1..260",
    "button_label": "1..50"
  },
  "secondary_channels": [
    {
      "id": "1..50",
      "title": "1..60",
      "description": "1..240",
      "email_label": "1..40",
      "email": "EmailStr254",
      "response_time_label": "optional 0..40 (required if response_time_value set)",
      "response_time_value": "optional 0..120",
      "shortcut_label": "optional 0..60",
      "shortcut_destination": "SafeLinkDestination (required if shortcut_label set)"
    }
  ],
  "info_card": {
    "visible": true,
    "title": "required if visible 1..60",
    "text": "required if visible 1..260"
  }
}
```
- **Cardinalidades**: `secondary_channels`: `1..6`.
- **Derivación automática y round-trip seguro (`extra="forbid"`)**: `ContactWhatsAppIn` hereda de `In(extra="forbid")` y declara explícitamente `phone_e164: str | None = None`, sobrescribiéndolo siempre de forma determinista en `@model_validator(mode="after")` a partir de `phone_display` (`"57" + last10`). Esto permite round-trip directo `GET → PUT` de `draft_payload` desde `/admin/pages` sin errores `422 extra_forbidden` e impide manipular o desincronizar `phone_e164` respecto a `phone_display`. El valor normalizado se propaga como `official_whatsapp_phone` a todo el Storefront.

### 2.4 `preguntas_frecuentes` (`FaqPagePayloadIn`)

```json
{
  "seo": { "title": "1..100", "description": "1..220" },
  "header": {
    "tag": "optional 0..40",
    "title": "1..80",
    "lead": "1..280"
  },
  "categories": [
    {
      "id": "1..50",
      "name": "1..80",
      "anchor_id": "AnchorId | null",
      "items": [
        { "id": "1..50", "question": "1..200", "answer": "1..1200" }
      ]
    }
  ],
  "cta": {
    "title": "1..80",
    "description": "1..220",
    "button_label": "1..50",
    "whatsapp_message": "1..260"
  }
}
```
- **Cardinalidades**: `categories`: `1..15`; `categories[i].items`: `1..30`.
- **Unicidad**: Todos los `anchor_id` no nulos dentro de `categories` deben ser únicos (comparación normalizada en minúsculas).
- **Datos estructurados**: El Storefront genera `FAQPage` JSON-LD recorriendo `categories` e `items` en su orden exacto publicado (excluyendo cualquier borrador).

### 2.5 `politica_de_privacidad` y `terminos_y_condiciones` (`LegalPagePayloadIn` / `TermsPagePayloadIn`)

```json
{
  "seo": { "title": "1..100", "description": "1..220" },
  "header": {
    "tag": "optional 0..60",
    "title": "1..100",
    "last_updated_date": "2026-10-30",
    "legal_note": "optional 0..160"
  },
  "sections": [
    {
      "id": "1..50",
      "title": "1..120",
      "anchor_id": "AnchorId | null",
      "is_protected": false,
      "paragraphs": ["0..15 items; each 1..1500; rich_text_mode='legal'"],
      "items": [
        {
          "id": "1..50",
          "label": "optional 0..80",
          "content": "1..1000; rich_text_mode='legal'"
        }
      ]
    }
  ]
}
```
- **Cardinalidades**: `sections`: `1..25`; `paragraphs`: `0..15`; `items`: `0..20`.
- **Invariante por cláusula**: `len(paragraphs) >= 1 or len(items) >= 1`.
- **Unicidad de anclas**: Todos los `anchor_id` no nulos en `sections` deben ser únicos.
- **Regla específica `LegalPagePayloadIn` (`politica_de_privacidad`)**:
  - Ninguna sección puede marcarse como protegida (`is_protected` DEBE ser `False`, default `False`); cualquier intento de enviar `is_protected=True` en `politica_de_privacidad` se rechaza con HTTP `422`.
- **Regla específica `TermsPagePayloadIn` (`terminos_y_condiciones`)**:
  - Debe existir **exactamente una** sección con `anchor_id == "retracto"` y `is_protected == True`, y ninguna otra sección puede declarar `is_protected == True`.
  - Ninguna otra sección puede usar `anchor_id == "retracto"`.
  - Si un borrador intenta eliminar dicha sección, desactivar `is_protected` o cambiar su `anchor_id`, el validador rechaza con HTTP `422 Unprocessable Entity` (`code="protected_section_violation"`).
  - La numeración visible (`1.`, `2.`, ...) **no se almacena hardcodeada** en `title` (las semillas iniciales almacenan títulos limpios como `"Derecho de Retracto (Artículo 47, Ley 1480 de 2011)"` y la vista renderiza `${index + 1}. ${section.title}`), evitando desfases al insertar, eliminar o reordenar cláusulas!

---

## 3. Máquina de Estados Editorial y Transiciones (`FR-010`, `FR-013`)

```mermaid
stateDiagram-v2
    [*] --> Publicado: Semilla inicial / carga sin cambios
    Publicado --> CambiosLocalesSinGuardar: Editar cualquier campo en UI
    CambiosLocalesSinGuardar --> BorradorPendiente: Guardar Borrador (diff != published, 200)
    CambiosLocalesSinGuardar --> Publicado: Guardar Borrador (diff == published, 200)
    CambiosLocalesSinGuardar --> Publicado: Descartar Borrador (confirmado)
    CambiosLocalesSinGuardar --> BorradorPendiente: Publicar (autoguarda borrador primero)
    BorradorPendiente --> CambiosLocalesSinGuardar: Editar cualquier campo en UI
    BorradorPendiente --> Publicado: Publicar Cambios (preflight OK + revision_id OK)
    BorradorPendiente --> Publicado: Descartar Borrador (confirmado + revision_id OK)
    CambiosLocalesSinGuardar --> ConflictoConcurrencia: Guardar/Publicar/Descartar (409)
    BorradorPendiente --> ConflictoConcurrencia: Guardar/Publicar/Descartar (409)
    ConflictoConcurrencia --> CambiosLocalesSinGuardar: Cancelar recarga (preserva cambios locales)
    ConflictoConcurrencia --> Publicado: Confirmar recarga (servidor sin borrador)
    ConflictoConcurrencia --> BorradorPendiente: Confirmar recarga (servidor con borrador)
```

---

## 4. Semillas Iniciales sin Regresiones (`FR-011`)

La migración `0014_storefront_pages.up.sql` inserta (`ON CONFLICT (page_key) DO NOTHING`) las 5 filas con `draft_payload = published_payload`, `has_pending_draft = false`, `published_by = 'system:migration'`, reflejando textualmente el contenido vigente de:
1. `nosotros.astro` (incluyendo negrita `**240 gramos por metro cuadrado**`, tarjeta `240g`, 3 pilares éticos, cita y 2 botones CTA).
2. `contacto.astro` (`+57 300 987 6543` → `phone_e164: "573009876543"`, 2 canales secundarios y tarjeta `Origen de la Marca` visible).
3. `preguntas-frecuentes.astro` (5 categorías, 12 preguntas; categoría `Cuidados de la Prenda` con `anchor_id: "cuidados"`).
4. `politica-de-privacidad.astro` (`last_updated_date: "2026-10-30"`, 7 cláusulas con negritas, enlaces `[privacidad@zaven.co](mailto:privacidad@zaven.co)` y notación técnica `` `anonymize_ip: true` ``).
5. `terminos-y-condiciones.astro` (`last_updated_date: "2026-10-30"`, 8 cláusulas; cláusula 5 `Derecho de Retracto (Artículo 47, Ley 1480 de 2011)` con `anchor_id: "retracto"` e `is_protected: true`).
