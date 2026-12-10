"""Modelos del contrato público. No exponen ids internos (product_id, variant_id, collection_id) ni cantidades de stock."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

SLUG = r"^[a-z0-9]+(-[a-z0-9]+)*$"
Availability = Literal["available", "low_stock", "sold_out"]


class CollectionOut(BaseModel):
    slug: str
    name: str
    description: str | None
    launch_at: datetime | None
    launch_phase: Literal["live", "upcoming"]
    cover_storage_key: str | None
    cover_public_url: str | None = None
    cover_alt_text: str | None
    cover_mobile_storage_key: str | None
    cover_mobile_public_url: str | None = None
    cover_mobile_alt_text: str | None


class ColorOut(BaseModel):
    code: str
    name: str
    hex_code: str


class ProductCardOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    slug: str
    code: str
    name: str
    concept_summary: str | None = None
    price_cop: int
    collection_slug: str
    collection_name: str
    fit_type_code: str | None = None
    cover_storage_key: str | None = None
    cover_public_url: str | None = None
    cover_alt_text: str | None = None
    availability_status: Availability
    available_sizes: list[str]
    colors: list[ColorOut]


class VariantOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    sku: str
    size_code: str
    size_label: str
    color_code: str
    color_name: str
    hex_code: str
    availability_status: Availability


class MediaOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    role: Literal["cover", "gallery", "fabric_detail", "print_detail", "fit_reference"]
    position: int
    color_code: str | None = None
    storage_key: str
    public_url: str = ""
    mime_type: str
    width_px: int
    height_px: int
    alt_text: str | None = None
    is_decorative: bool = False


class SizeRowOut(BaseModel):
    size_code: str
    size_label: str
    width_cm: float
    length_cm: float


class SizeChartOut(BaseModel):
    name: str
    tolerance_cm: float | None
    rows: list[SizeRowOut]


class ProductDetailOut(ProductCardOut):
    description: str | None
    print_technique_code: str | None
    print_technique_name: str | None
    fit_type_name: str | None
    print_placement: str | None
    fabric_composition: str | None
    fabric_weight_gsm: int | None
    care_instructions: str | None
    variants: list[VariantOut]
    media: list[MediaOut]
    size_chart: SizeChartOut | None


class LeadIn(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    email: str = Field(min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    full_name: str | None = Field(None, max_length=120)
    purpose: Literal["launch_notification", "brand_news"] = "launch_notification"
    collection_slug: str | None = Field(None, max_length=80, pattern=SLUG)
    source: str = Field(pattern=r"^[a-z0-9_]{1,60}$", description="Origen de captura (p. ej. hero_form).")
    consent: StrictBool = Field(description="El titular aceptó la política de tratamiento de datos. Debe ser true.")
    website: str | None = Field(None, max_length=200, description="Señuelo anti-bots: debe llegar vacío.")

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value: Any) -> Any:
        if isinstance(value, str):
            normalized = value.strip().lower()
            if any(ord(ch) < 32 or ord(ch) == 127 for ch in normalized):
                raise ValueError("Correo electrónico contiene caracteres de control no permitidos.")
            return normalized
        return value

    @field_validator("full_name", mode="before")
    @classmethod
    def _normalize_full_name(cls, value: Any) -> Any:
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed or None
        return value

    @model_validator(mode="after")
    def _rules(self) -> "LeadIn":
        if not self.consent:
            raise ValueError("Se requiere la autorización expresa del titular.")
        if self.purpose == "launch_notification" and not self.collection_slug:
            raise ValueError("collection_slug es obligatorio para launch_notification.")
        if self.purpose == "brand_news" and self.collection_slug:
            raise ValueError("brand_news no admite collection_slug.")
        return self


class LeadAccepted(BaseModel):
    model_config = ConfigDict(frozen=True)

    status: Literal["received"] = "received"
    message: str = (
        "¡Gracias! Si tu correo aún no está confirmado, revisa tu bandeja de entrada "
        "o carpeta de spam para completar tu acceso prioritario."
    )


class LeadStructuredErrorBody(BaseModel):
    model_config = ConfigDict(frozen=True)

    code: Literal["VALIDATION_ERROR", "TEMPORARY_UNAVAILABLE"]
    message: str


class LeadStructuredErrorOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    error: LeadStructuredErrorBody
    request_id: str | None = None


class LeadRateLimitedErrorOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    error: Literal["rate_limited"] = "rate_limited"
    code: Literal["RATE_LIMITED"] = "RATE_LIMITED"
    retry_after: int = Field(ge=1, le=60)


class ConfirmIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=20, max_length=200)


class ConfirmOut(BaseModel):
    status: Literal["confirmed"] = "confirmed"


class UnsubscribeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lead_id: UUID


class UnsubscribeOut(BaseModel):
    status: Literal["unsubscribed"] = "unsubscribed"


class Health(BaseModel):
    status: Literal["ok"] = "ok"


class ErrorBody(BaseModel):
    code: str
    message: str
    details: Any | None = None


class ErrorOut(BaseModel):
    error: ErrorBody
    request_id: str | None = None


# ------------------------------------------------------------------ Storefront CMS (031 & 032)
class PublicHeroOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    badge: str
    title: str
    lead: str
    cta_text: str
    cta_destination: str
    proof_strip_text: str
    cover_image: dict[str, Any]
    background_image_light: str
    background_image_dark: str


class PublicStorefrontContentOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    branding: dict[str, Any]
    seo: dict[str, Any]
    hero: dict[str, Any] | PublicHeroOut
    tagline: dict[str, Any]
    benefits: dict[str, Any]
    how_it_works: dict[str, Any]
    drop_gallery: dict[str, Any]
    social_proof: dict[str, Any]
    faq: dict[str, Any]
    final_cta: dict[str, Any]
    updated_at: datetime

