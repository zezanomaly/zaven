"""Esquemas Pydantic v2 estrictos para el CMS de páginas institucionales, comerciales y legales
del Storefront ZAVEN / ZEZ Anomaly (034-storefront-pages-cms).

Cumple Constitución ZAVEN Principio I (Out frozen=True) y Principio III (In extra='forbid').
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, field_validator, model_validator

from .schemas_admin import In, Out
from .services.page_validators import (
    PageValidationError,
    validate_anchor_id,
    validate_colombian_mobile_phone,
    validate_email_254,
    validate_iso_legal_date,
    validate_retracto_section,
    validate_rich_text,
    validate_safe_link_destination,
    validate_unique_anchors,
)

StorefrontPageKey = Literal[
    "nosotros",
    "contacto",
    "preguntas_frecuentes",
    "politica_de_privacidad",
    "terminos_y_condiciones",
]

VALID_PAGE_KEYS: tuple[StorefrontPageKey, ...] = (
    "nosotros",
    "contacto",
    "preguntas_frecuentes",
    "politica_de_privacidad",
    "terminos_y_condiciones",
)


def _normalize_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _reject_newlines(value: str, field_label: str) -> str:
    if "\n" in value or "\r" in value:
        raise PageValidationError(
            "invalid_plain_text",
            f"El campo '{field_label}' no admite saltos de línea.",
        )
    return value


# ============================================================================
# Tipos compartidos
# ============================================================================


class PageSeoIn(In):
    title: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=220)

    @field_validator("title")
    @classmethod
    def _v_title(cls, v: str) -> str:
        return _reject_newlines(v, "seo.title")

    @field_validator("description")
    @classmethod
    def _v_description(cls, v: str) -> str:
        return _reject_newlines(v, "seo.description")


# ============================================================================
# 1. Nosotros (/nosotros · FR-004)
# ============================================================================


class AboutHeroIn(In):
    tag: str | None = Field(default=None, max_length=40)
    title: str = Field(..., min_length=1, max_length=100)
    lead: str = Field(..., min_length=1, max_length=350)

    @field_validator("tag")
    @classmethod
    def _v_tag(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)


class AboutFeatureCardIn(In):
    metric: str = Field(..., min_length=1, max_length=20)
    label: str = Field(..., min_length=1, max_length=50)
    description: str = Field(..., min_length=1, max_length=200)


class AboutStoryIn(In):
    title: str = Field(..., min_length=1, max_length=80)
    paragraphs: list[str] = Field(..., min_length=1, max_length=6)
    feature_card: AboutFeatureCardIn

    @field_validator("paragraphs")
    @classmethod
    def _v_paragraphs(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        for idx, raw in enumerate(values, start=1):
            text = raw.strip() if isinstance(raw, str) else ""
            if not text or len(text) > 600:
                raise PageValidationError(
                    "invalid_paragraph",
                    f"El párrafo {idx} de historia debe tener entre 1 y 600 caracteres.",
                )
            validate_rich_text(text, mode="bold_only")
            cleaned.append(text)
        return cleaned


class AboutEthicsPillarIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=1, max_length=60)
    description: str = Field(..., min_length=1, max_length=350)


class AboutEthicsIn(In):
    tag: str | None = Field(default=None, max_length=40)
    title: str = Field(..., min_length=1, max_length=80)
    subtitle: str | None = Field(default=None, max_length=260)
    pillars: list[AboutEthicsPillarIn] = Field(..., min_length=1, max_length=6)

    @field_validator("tag", "subtitle")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)


class AboutManifestoIn(In):
    quote: str = Field(..., min_length=1, max_length=320)
    author: str = Field(..., min_length=1, max_length=80)


class AboutPrimaryButtonIn(In):
    label: str = Field(..., min_length=1, max_length=40)
    destination: str = Field(..., min_length=1, max_length=200)

    @field_validator("destination")
    @classmethod
    def _v_dest(cls, v: str) -> str:
        return validate_safe_link_destination(v, max_length=200)


class AboutSecondaryButtonIn(In):
    label: str | None = Field(default=None, max_length=40)
    destination: str | None = Field(default=None, max_length=200)

    @field_validator("label", "destination")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @model_validator(mode="after")
    def _v_pair(self) -> AboutSecondaryButtonIn:
        if self.label and not self.destination:
            raise PageValidationError(
                "invalid_link_destination",
                "El botón secundario requiere un destino válido cuando tiene etiqueta.",
            )
        if self.destination:
            self.destination = validate_safe_link_destination(self.destination, max_length=200)
        return self


class AboutCtaIn(In):
    title: str = Field(..., min_length=1, max_length=80)
    description: str = Field(..., min_length=1, max_length=220)
    primary_button: AboutPrimaryButtonIn
    secondary_button: AboutSecondaryButtonIn | None = None


class AboutPagePayloadIn(In):
    seo: PageSeoIn
    hero: AboutHeroIn
    story: AboutStoryIn
    ethics: AboutEthicsIn
    manifesto: AboutManifestoIn
    cta: AboutCtaIn


# ============================================================================
# 2. Contacto (/contacto · FR-005)
# ============================================================================


class ContactHeaderIn(In):
    tag: str | None = Field(default=None, max_length=40)
    title: str = Field(..., min_length=1, max_length=80)
    lead: str = Field(..., min_length=1, max_length=320)

    @field_validator("tag")
    @classmethod
    def _v_tag(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)


class ContactWhatsAppIn(In):
    badge: str | None = Field(default=None, max_length=35)
    title: str = Field(..., min_length=1, max_length=60)
    description: str = Field(..., min_length=1, max_length=260)
    phone_label: str = Field(..., min_length=1, max_length=40)
    phone_display: str = Field(..., min_length=1, max_length=20)
    # Declarado explícitamente bajo extra='forbid' para round-trip GET -> PUT;
    # siempre se recalcula deterministamente desde phone_display (C1).
    phone_e164: str | None = Field(default=None, max_length=20)
    schedule_label: str = Field(..., min_length=1, max_length=40)
    schedule_value: str = Field(..., min_length=1, max_length=120)
    response_time_label: str | None = Field(default=None, max_length=40)
    response_time_value: str | None = Field(default=None, max_length=120)
    prefilled_message: str = Field(..., min_length=1, max_length=260)
    button_label: str = Field(..., min_length=1, max_length=50)

    @field_validator("badge", "response_time_label", "response_time_value")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @model_validator(mode="after")
    def _v_whatsapp(self) -> ContactWhatsAppIn:
        self.phone_e164 = validate_colombian_mobile_phone(self.phone_display)
        if self.response_time_value and not self.response_time_label:
            raise PageValidationError(
                "missing_conditional_field",
                "Debe indicar una etiqueta para el tiempo de respuesta cuando define su valor.",
            )
        return self


class ContactSecondaryChannelIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=1, max_length=60)
    description: str = Field(..., min_length=1, max_length=240)
    email_label: str = Field(..., min_length=1, max_length=40)
    email: str = Field(..., min_length=1, max_length=254)
    response_time_label: str | None = Field(default=None, max_length=40)
    response_time_value: str | None = Field(default=None, max_length=120)
    shortcut_label: str | None = Field(default=None, max_length=60)
    shortcut_destination: str | None = Field(default=None, max_length=200)

    @field_validator("response_time_label", "response_time_value", "shortcut_label", "shortcut_destination")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @field_validator("email")
    @classmethod
    def _v_email(cls, v: str) -> str:
        return validate_email_254(v)

    @model_validator(mode="after")
    def _v_conditionals(self) -> ContactSecondaryChannelIn:
        if self.response_time_value and not self.response_time_label:
            raise PageValidationError(
                "missing_conditional_field",
                "El canal secundario requiere etiqueta de tiempo de respuesta si define un valor.",
            )
        if self.shortcut_label and not self.shortcut_destination:
            raise PageValidationError(
                "invalid_link_destination",
                "El acceso rápido del canal secundario requiere un destino válido cuando tiene etiqueta.",
            )
        if self.shortcut_destination:
            self.shortcut_destination = validate_safe_link_destination(
                self.shortcut_destination, max_length=200
            )
        return self


class ContactInfoCardIn(In):
    visible: bool = True
    title: str | None = Field(default=None, max_length=60)
    text: str | None = Field(default=None, max_length=260)

    @field_validator("title", "text")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @model_validator(mode="after")
    def _v_visible(self) -> ContactInfoCardIn:
        if self.visible and (not self.title or not self.text):
            raise PageValidationError(
                "missing_conditional_field",
                "La tarjeta informativa requiere título y texto cuando está visible.",
            )
        return self


class ContactPagePayloadIn(In):
    seo: PageSeoIn
    header: ContactHeaderIn
    whatsapp: ContactWhatsAppIn
    secondary_channels: list[ContactSecondaryChannelIn] = Field(..., min_length=1, max_length=6)
    info_card: ContactInfoCardIn


# ============================================================================
# 3. Preguntas Frecuentes (/preguntas-frecuentes · FR-006)
# ============================================================================


class FaqHeaderIn(In):
    tag: str | None = Field(default=None, max_length=40)
    title: str = Field(..., min_length=1, max_length=80)
    lead: str = Field(..., min_length=1, max_length=280)

    @field_validator("tag")
    @classmethod
    def _v_tag(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)


class FaqPageItemIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    question: str = Field(..., min_length=1, max_length=200)
    answer: str = Field(..., min_length=1, max_length=1200)

    @field_validator("question", "answer")
    @classmethod
    def _v_plain(cls, v: str) -> str:
        return validate_rich_text(v, mode="plain")


class FaqCategoryIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    name: str = Field(..., min_length=1, max_length=80)
    anchor_id: str | None = Field(default=None, max_length=50)
    items: list[FaqPageItemIn] = Field(..., min_length=1, max_length=30)

    @field_validator("anchor_id")
    @classmethod
    def _v_anchor(cls, v: str | None) -> str | None:
        return validate_anchor_id(v)


class FaqCtaIn(In):
    title: str = Field(..., min_length=1, max_length=80)
    description: str = Field(..., min_length=1, max_length=220)
    button_label: str = Field(..., min_length=1, max_length=50)
    whatsapp_message: str = Field(..., min_length=1, max_length=260)


class FaqPagePayloadIn(In):
    seo: PageSeoIn
    header: FaqHeaderIn
    categories: list[FaqCategoryIn] = Field(..., min_length=1, max_length=15)
    cta: FaqCtaIn

    @model_validator(mode="after")
    def _v_unique_anchors(self) -> FaqPagePayloadIn:
        validate_unique_anchors(cat.anchor_id for cat in self.categories)
        return self


# ============================================================================
# 4 y 5. Política de Privacidad & Términos y Condiciones (FR-007, FR-008, FR-009)
# ============================================================================


class LegalHeaderIn(In):
    tag: str | None = Field(default=None, max_length=60)
    title: str = Field(..., min_length=1, max_length=100)
    last_updated_date: str = Field(..., min_length=10, max_length=10)
    legal_note: str | None = Field(default=None, max_length=160)

    @field_validator("tag", "legal_note")
    @classmethod
    def _v_opt(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @field_validator("last_updated_date")
    @classmethod
    def _v_date(cls, v: str) -> str:
        parsed = validate_iso_legal_date(v)
        return parsed.isoformat()


class LegalListItemIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    label: str | None = Field(default=None, max_length=80)
    content: str = Field(..., min_length=1, max_length=1000)

    @field_validator("label")
    @classmethod
    def _v_label(cls, v: str | None) -> str | None:
        return _normalize_optional_text(v)

    @field_validator("content")
    @classmethod
    def _v_content(cls, v: str) -> str:
        return validate_rich_text(v, mode="legal")


class LegalSectionIn(In):
    id: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=1, max_length=120)
    anchor_id: str | None = Field(default=None, max_length=50)
    is_protected: bool = False
    paragraphs: list[str] = Field(default_factory=list, max_length=15)
    items: list[LegalListItemIn] = Field(default_factory=list, max_length=20)

    @field_validator("anchor_id")
    @classmethod
    def _v_anchor(cls, v: str | None) -> str | None:
        return validate_anchor_id(v)

    @field_validator("paragraphs")
    @classmethod
    def _v_paragraphs(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        for idx, raw in enumerate(values, start=1):
            text = raw.strip() if isinstance(raw, str) else ""
            if not text or len(text) > 1500:
                raise PageValidationError(
                    "invalid_paragraph",
                    f"El párrafo {idx} de la cláusula legal debe tener entre 1 y 1500 caracteres.",
                )
            validate_rich_text(text, mode="legal")
            cleaned.append(text)
        return cleaned

    @model_validator(mode="after")
    def _v_non_empty(self) -> LegalSectionIn:
        if len(self.paragraphs) == 0 and len(self.items) == 0:
            raise PageValidationError(
                "empty_legal_section",
                f"La cláusula '{self.title}' debe contener al menos un párrafo o un elemento de lista.",
            )
        return self


class _BaseLegalPagePayloadIn(In):
    seo: PageSeoIn
    header: LegalHeaderIn
    sections: list[LegalSectionIn] = Field(..., min_length=1, max_length=25)

    @model_validator(mode="after")
    def _v_unique_anchors(self) -> _BaseLegalPagePayloadIn:
        validate_unique_anchors(sec.anchor_id for sec in self.sections)
        return self


class LegalPagePayloadIn(_BaseLegalPagePayloadIn):
    """Esquema para Política de Privacidad: ninguna cláusula puede marcarse como protegida (C1)."""

    @model_validator(mode="after")
    def _v_no_protected_sections(self) -> LegalPagePayloadIn:
        if any(sec.is_protected for sec in self.sections):
            raise PageValidationError(
                "protected_section_violation",
                "Política de Privacidad no admite cláusulas con is_protected=true.",
            )
        return self


class TermsPagePayloadIn(_BaseLegalPagePayloadIn):
    """Esquema para Términos y Condiciones: blinda obligatoriamente #retracto (FR-009)."""

    @model_validator(mode="after")
    def _v_retracto(self) -> TermsPagePayloadIn:
        validate_retracto_section([sec.model_dump() for sec in self.sections])
        return self


PAGE_SCHEMA_MAP: dict[str, type[In]] = {
    "nosotros": AboutPagePayloadIn,
    "contacto": ContactPagePayloadIn,
    "preguntas_frecuentes": FaqPagePayloadIn,
    "politica_de_privacidad": LegalPagePayloadIn,
    "terminos_y_condiciones": TermsPagePayloadIn,
}


# ============================================================================
# Contratos de Solicitud y Respuesta API (/admin/v1/pages y /v1/pages)
# ============================================================================


class StorefrontPageDraftUpdateIn(In):
    expected_revision_id: UUID
    draft_payload: dict[str, Any]


class StorefrontPagePublishIn(In):
    page_key: StorefrontPageKey | None = None
    expected_revision_id: UUID | None = None
    expected_revisions: dict[StorefrontPageKey, UUID] | None = None

    @model_validator(mode="after")
    def _v_optimistic_lock(self) -> StorefrontPagePublishIn:
        if self.page_key is not None:
            if self.expected_revision_id is None:
                raise ValueError(
                    "expected_revision_id es obligatorio para publicar una página específica."
                )
        else:
            if not self.expected_revisions:
                raise ValueError(
                    "expected_revisions es obligatorio para la publicación masiva de páginas."
                )
        return self


class StorefrontPageDiscardIn(In):
    page_key: StorefrontPageKey | None = None
    expected_revision_id: UUID | None = None
    expected_revisions: dict[StorefrontPageKey, UUID] | None = None

    @model_validator(mode="after")
    def _v_optimistic_lock(self) -> StorefrontPageDiscardIn:
        if self.page_key is not None:
            if self.expected_revision_id is None:
                raise ValueError(
                    "expected_revision_id es obligatorio para descartar el borrador de una página específica."
                )
        else:
            if not self.expected_revisions:
                raise ValueError(
                    "expected_revisions es obligatorio para el descarte masivo de borradores."
                )
        return self


class StorefrontPageOut(Out):
    page_key: StorefrontPageKey
    draft_payload: dict[str, Any]
    published_payload: dict[str, Any]
    has_pending_draft: bool
    revision_id: UUID
    published_at: datetime | None = None
    published_by: str | None = None
    updated_at: datetime
    updated_by: str


class StorefrontPagesResponse(Out):
    pages: dict[str, StorefrontPageOut]
    has_any_pending_draft: bool


class PagePreflightCheckItem(Out):
    page_key: StorefrontPageKey
    rule_id: str
    title: str
    description: str
    passed: bool
    error_message: str | None = None


class PageDiffItem(Out):
    page_key: StorefrontPageKey
    changed_fields: list[str]
    has_changes: bool


class StorefrontPagesPreflightAuditOut(Out):
    can_publish: bool
    total_requirements: int
    passed_requirements: int
    pages_with_changes: list[StorefrontPageKey]
    checklist: list[PagePreflightCheckItem]
    diffs: list[PageDiffItem]


class PublicStorefrontPageOut(Out):
    page_key: StorefrontPageKey
    content: dict[str, Any]
    official_whatsapp_phone: str
    updated_at: datetime


class PublicStorefrontPagesOut(Out):
    pages: dict[str, dict[str, Any]]
    official_whatsapp_phone: str
    updated_at: datetime
