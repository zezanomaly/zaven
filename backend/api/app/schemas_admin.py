"""Modelos de la API de administración. Entradas con extra='forbid' (un campo desconocido es un error, no se ignora)."""
from __future__ import annotations

import ipaddress
import socket
from datetime import datetime
from typing import Any, Literal
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator, field_validator

SLUG = r"^[a-z0-9]+(-[a-z0-9]+)*$"
Status = Literal["draft", "published", "archived"]
MediaRole = Literal["cover", "gallery", "fabric_detail", "print_detail", "fit_reference"]
MovementReason = Literal["initial_stock", "restock", "adjustment", "write_off", "cart_confirm", "cart_cancel"]


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Out(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


# ------------------------------------------------------------------ referencias
class ColorCreate(In):
    code: str = Field(pattern=r"^[A-Z0-9]{2,4}$")
    name: str = Field(min_length=1, max_length=60)
    hex_code: str = Field(pattern=r"^#[0-9A-F]{6}$")


class ColorPatch(In):
    name: str | None = Field(None, min_length=1, max_length=60)
    hex_code: str | None = Field(None, pattern=r"^#[0-9A-F]{6}$")
    is_active: bool | None = None


class NamedRefCreate(In):
    code: str = Field(pattern=r"^[a-z][a-z0-9_]*$", max_length=40)
    name: str = Field(min_length=1, max_length=60)


class SizeOut(Out):
    code: str
    label: str
    sort_order: int


class AdminColorOut(Out):
    code: str
    name: str
    hex_code: str
    is_active: bool


class NamedRefOut(Out):
    code: str
    name: str


class ReferenceItemCreate(In):
    code: str = Field(pattern=r"^[a-z][a-z0-9_]{1,29}$", max_length=30)
    name: str = Field(min_length=1, max_length=100)
    is_active: bool = True
    sort_order: int | None = Field(None, ge=0)


class ReferenceItemPatch(In):
    name: str | None = Field(None, min_length=1, max_length=100)
    is_active: bool | None = None
    sort_order: int | None = Field(None, ge=0)


class ReferenceItemOut(Out):
    id: int
    code: str
    name: str
    is_active: bool
    sort_order: int | None = None
    updated_at: datetime


class ReferenceOut(Out):
    sizes: list[SizeOut]
    colors: list[AdminColorOut]
    fit_types: list[NamedRefOut]
    print_techniques: list[NamedRefOut]


# ------------------------------------------------------------------ imágenes
class MediaAssetCreate(In):
    storage_key: str = Field(min_length=1, max_length=512)
    mime_type: Literal["image/webp", "image/avif", "image/jpeg", "image/png", "image/svg+xml"]
    width_px: int = Field(gt=0)
    height_px: int = Field(gt=0)
    byte_size: int = Field(gt=0)
    checksum_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    alt_text: str | None = Field(None, max_length=300)
    is_decorative: bool = False


class MediaAssetOut(Out):
    id: int
    storage_key: str
    mime_type: str
    width_px: int
    height_px: int
    byte_size: int
    checksum_sha256: str
    alt_text: str | None
    is_decorative: bool
    created_at: datetime


class MediaUploadOut(Out):
    id: int
    storage_key: str
    public_url: str
    mime_type: str
    width_px: int
    height_px: int
    byte_size: int
    checksum_sha256: str
    alt_text: str | None = None
    is_decorative: bool = False
    created_at: datetime | None = None


# ------------------------------------------------------------------ colecciones
class CollectionCreate(In):
    slug: str = Field(pattern=SLUG, max_length=80)
    name: str | None = Field(None, min_length=1, max_length=120)
    title: str | None = Field(None, min_length=1, max_length=120)
    description: str | None = Field(None, max_length=5000)
    status: Status = "draft"
    launch_at: datetime | None = None
    cover_media_id: int | None = None
    cover_mobile_media_id: int | None = None

    @model_validator(mode="after")
    def populate_name(self) -> CollectionCreate:
        if not self.name and self.title:
            self.name = self.title
        elif not self.name:
            raise ValueError("El nombre o título de la colección es obligatorio.")
        return self


class CollectionPatch(In):
    slug: str | None = Field(None, pattern=SLUG, max_length=80)
    name: str | None = Field(None, min_length=1, max_length=120)
    title: str | None = Field(None, min_length=1, max_length=120)
    description: str | None = Field(None, max_length=5000)
    status: Status | None = None
    launch_at: datetime | None = None
    cover_media_id: int | None = None
    cover_mobile_media_id: int | None = None

    @model_validator(mode="after")
    def populate_name(self) -> CollectionPatch:
        if not self.name and self.title:
            self.name = self.title
        return self


class AdminCollectionOut(Out):
    id: int
    slug: str
    name: str
    title: str | None = None
    description: str | None
    status: Status
    launch_at: datetime | None
    cover_media_id: int | None
    cover_mobile_media_id: int | None
    cover_image_url: str | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def populate_title(self) -> AdminCollectionOut:
        if not self.title:
            object.__setattr__(self, "title", self.title or self.name)
        return self


# ------------------------------------------------------------------ guías de tallas
class MeasurementIn(In):
    size_code: str = Field(pattern=r"^[A-Z0-9]{1,4}$")
    width_cm: float = Field(ge=1.0, le=200.0)
    length_cm: float = Field(ge=1.0, le=200.0)


class SizeChartCreate(In):
    name: str = Field(min_length=1, max_length=120)
    tolerance_cm: float | None = Field(None, ge=0, lt=100)
    notes: str | None = Field(None, max_length=1000)
    measurements: list[MeasurementIn] = Field(min_length=1)


class MeasurementsPut(In):
    measurements: list[MeasurementIn] = Field(min_length=1)


class MeasurementOut(Out):
    size_code: str
    width_cm: float
    length_cm: float


class AdminSizeChartOut(Out):
    id: int
    name: str
    tolerance_cm: float | None
    notes: str | None
    measurements: list[MeasurementOut]


# ------------------------------------------------------------------ piezas
class ProductFields(In):
    name: str | None = Field(None, min_length=1, max_length=120)
    concept_summary: str | None = Field(None, max_length=280)
    description: str | None = Field(None, max_length=5000)
    price_cop: int | None = Field(None, ge=1000)
    sort_order: int | None = None
    collection_id: int | None = Field(None, description="Identificador numérico de la colección de pertenencia.")
    category_id: int | None = Field(None, description="Identificador numérico de la categoría.")
    category_code: str | None = Field(None, pattern=r"^[a-z][a-z0-9_]*$")
    fit_type_id: int | None = Field(None, ge=1, description="Identificador numérico positivo del corte / fit.")
    fit_type_code: str | None = Field(None, min_length=2, max_length=30, pattern=r"^[a-z][a-z0-9_]{1,29}$")
    print_technique_id: int | None = Field(None, ge=1, description="Identificador numérico positivo de la técnica de impresión gráfica.")
    print_technique_code: str | None = Field(None, min_length=2, max_length=30, pattern=r"^[a-z][a-z0-9_]{1,29}$")
    print_placement: str | None = Field(None, min_length=1, max_length=80)
    fabric_composition_id: int | None = Field(None, description="Identificador numérico de la composición textil.")
    fabric_composition: str | None = Field(None, min_length=1, max_length=200)
    fabric_weight_gsm: int | None = Field(None, ge=1, le=1000)
    care_instructions: str | None = Field(None, min_length=1, max_length=1000)
    size_chart_id: int | None = None

    @field_validator("fit_type_id", "print_technique_id", mode="before")
    @classmethod
    def _validate_strict_positive_ref_id(cls, value: Any) -> int | None:
        if value is None:
            return None
        if isinstance(value, bool) or not isinstance(value, int) or value < 1:
            raise ValueError("El identificador debe ser un número entero positivo mayor o igual a 1.")
        return value

    @field_validator("fit_type_code", "print_technique_code", mode="before")
    @classmethod
    def _normalize_ref_code(cls, value: Any) -> Any:
        if value is None:
            return None
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value


class ProductCreate(ProductFields):
    collection_slug: str = Field(pattern=SLUG, max_length=80)
    code: str = Field(pattern=r"^[A-Z0-9]{2,8}$")
    slug: str = Field(pattern=SLUG, max_length=80)
    name: str = Field(min_length=1, max_length=120)  # type: ignore[assignment]


class ProductPatch(ProductFields):
    slug: str | None = Field(None, pattern=SLUG, max_length=80)
    collection_slug: str | None = Field(None, pattern=SLUG, max_length=80)
    status: Status | None = None
    specs_verified: bool | None = Field(None, description="true: la ficha técnica fue revisada por una persona (fija la fecha); false: la anula.")


class ProductOut(Out):
    code: str
    slug: str
    name: str
    title: str | None = None
    collection_slug: str
    collection_id: int | None = None
    status: Status
    concept_summary: str | None
    description: str | None
    price_cop: int | None
    sort_order: int
    category_id: int | None = None
    category_code: str | None = None
    category: str | None = None
    fit_type_id: int | None = None
    fit_type_code: str | None
    print_technique_id: int | None = None
    print_technique_code: str | None
    print_placement: str | None
    fabric_composition_id: int | None = None
    fabric_composition: str | None
    fabric_weight_gsm: int | None
    care_instructions: str | None
    size_chart_id: int | None
    specs_verified_at: datetime | None
    is_publishable: bool
    issues: list[str]
    cover_image_url: str | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def populate_title(self) -> ProductOut:
        if not self.title:
            object.__setattr__(self, "title", self.title or self.name)
        return self


class VariantCreate(In):
    color_code: str = Field(pattern=r"^[A-Z0-9]{2,4}$")
    size_code: str = Field(pattern=r"^[A-Z0-9]{1,4}$")


class VariantPatch(In):
    is_active: bool


class InventoryRowOut(Out):
    variant_id: int | None = None
    sku: str
    product_code: str
    product_name: str
    product_title: str | None = None
    collection_slug: str
    size_code: str
    color_code: str
    is_active: bool
    on_hand: int
    low_stock_threshold: int
    is_low_stock: bool | None = None
    availability_status: Literal["available", "low_stock", "sold_out"]
    last_movement_at: datetime | None

    @model_validator(mode="after")
    def populate_frontend_fields(self) -> InventoryRowOut:
        if not self.product_title:
            object.__setattr__(self, "product_title", self.product_name)
        if self.is_low_stock is None:
            object.__setattr__(
                self,
                "is_low_stock",
                self.availability_status != "available" or self.on_hand <= self.low_stock_threshold,
            )
        return self


class ProductMediaCreate(In):
    media_asset_id: int
    role: MediaRole | None = None
    position: int = Field(0, ge=0, le=32767)
    color_code: str | None = Field(None, pattern=r"^[A-Z0-9]{2,4}$")


class ProductMediaOut(Out):
    id: int
    media_asset_id: int
    storage_key: str
    alt_text: str | None = None
    mime_type: str | None = None
    width_px: int | None = None
    height_px: int | None = None
    public_url: str | None = None
    role: MediaRole
    position: int
    color_code: str | None


# ------------------------------------------------------------------ inventario
class MovementCreate(In):
    sku: str | None = Field(None, pattern=r"^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$")
    variant_id: int | None = Field(None, gt=0)
    quantity_delta: int = Field(description="Con signo: entradas positivas, merma negativa. Nunca cero.")
    reason: MovementReason
    reference: str | None = Field(None, min_length=1, max_length=120)
    note: str | None = Field(None, min_length=1, max_length=500)
    notes: str | None = Field(None, min_length=1, max_length=500)


class AdminMovementRowOut(Out):
    id: int
    variant_id: int
    sku: str
    quantity_delta: int
    reason: str
    notes: str | None = None
    reference: str | None = None
    created_at: datetime
    created_by: str


class MovementOut(Out):
    id: int
    variant_id: int | None = None
    sku: str
    quantity_delta: int
    reason: str
    reference: str | None
    note: str | None
    created_at: datetime
    created_by: str
    on_hand_after: int


class ThresholdPatch(In):
    low_stock_threshold: int = Field(ge=0, le=100000)


class LedgerRowOut(Out):
    id: int
    created_at: datetime
    reason: str
    quantity_delta: int
    running_balance: int
    created_by: str
    reference: str | None


class InventoryValueOut(Out):
    collection: str
    units: int
    list_value_cop: int


# ------------------------------------------------------------------ interesados
class LaunchListRowOut(Out):
    public_id: UUID
    email: str
    full_name: str | None
    consent_given_at: datetime
    consent_policy_version: str
    status: Literal["active", "pending"] = "active"


class UnsubscribeResult(Out):
    unsubscribed: int


class AnonymizeResult(Out):
    anonymized: bool


# ------------------------------------------------------------------ operación y auditoría
class ReadinessOut(Out):
    code: str
    name: str
    status: Status
    collection_slug: str
    is_publishable: bool
    issues: list[str]


class IntegrityIssueOut(Out):
    issue_type: str
    subject_id: str
    detail: str


class AuditRowOut(Out):
    id: int
    changed_at: datetime
    actor: str
    action: str
    changed_columns: list[str] | None


class ChangeLogEntryOut(Out):
    id: int
    changed_at: datetime
    actor: str
    table_name: str
    record_id: str
    action: str
    changed_columns: list[str] | None = None
    old_values: dict[str, Any] | None = None
    new_values: dict[str, Any] | None = None


class PriceChangeOut(Out):
    changed_at: datetime
    actor: str
    previous_price_cop: int | None
    price_cop: int | None


class ActivityOut(Out):
    actor: str
    table_name: str
    action: str
    changes: int
    last_change: datetime


class DeletionOut(Out):
    changed_at: datetime
    actor: str
    table_name: str
    record_id: str
    old_data: dict[str, Any] | None


# ------------------------------------------------------------------ autenticación & sesión
class AdminMeOut(Out):
    email: str
    actor: str
    authenticated: bool = True
    role: Literal["admin", "marketing"] = "admin"
    expires_at: int


class AdminLogoutOut(Out):
    status: str = "logged_out"


class AdminAuthCallbackError(Out):
    error: str
    error_description: str | None = None


# ------------------------------------------------------------------ auditoría & seguridad (ZAV-SEC-01..05)
class RevokedTokenRecord(BaseModel):
    """Registro inmutable de sesión revocada."""
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    session_id_hash: str = Field(..., pattern=r"^[a-f0-9]{64}$", description="SHA-256 del token")
    actor: str = Field(..., max_length=200, description="Identidad del operador google:email")
    revoked_at: datetime
    expires_at: datetime


class SecurityAuditEvent(BaseModel):
    """Evento estructurado de auditoría de seguridad para logs JSONL."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    timestamp: str
    event_type: str = "session_replay_attempt"
    session_id_hash: str
    ip_client: str
    user_agent: str
    endpoint: str
    reason: str = "revoked"
    severity: str = "high"


class MediaConfinementRule(BaseModel):
    """Reglas de confinamiento y validación de activo multimedia."""
    model_config = ConfigDict(frozen=True, extra="forbid")

    storage_key: str = Field(..., max_length=255, pattern=r"^[a-z0-9._-]+(\/[a-z0-9._-]+)*$")
    max_size_bytes: int = 10_485_760
    allowed_mime_types: tuple[str, ...] = (
        "image/webp",
        "image/png",
        "image/jpeg",
        "image/avif",
        "image/svg+xml",
    )


# ------------------------------------------------------------------ Storefront CMS (031 & 032)
def validate_safe_media_url(url: str | None) -> str | None:
    """Valida que la URL multimedia sea segura y neutraliza vectores SSRF bloqueando redes privadas y metadatos."""
    if not url:
        return url
    clean = url.strip()
    if clean.startswith("/"):
        return clean

    parsed = urlparse(clean)
    scheme = (parsed.scheme or "").lower()
    if scheme not in ("https", "http"):
        raise ValueError(f"Esquema de URL no permitido: '{scheme}'. Debe ser https, http o una ruta relativa que inicie con '/'.")

    hostname = (parsed.hostname or "").lower().strip()
    if not hostname:
        raise ValueError("La URL carece de un nombre de host válido.")

    path = parsed.path or ""

    # Permitir activos multimedia locales de ZAVEN (/media/... o /assets/...) servidos en loopback
    if hostname in ("localhost", "127.0.0.1", "::1"):
        if path.startswith(("/media/", "/assets/")):
            return clean
        raise ValueError(f"Dirección local o de metadatos no permitida (SSRF bloqueado): {hostname}")

    # Mitigación anti-SSRF: Bloqueo explícito de metadatos cloud y dominios internos
    if (
        hostname in ("metadata.google.internal",)
        or hostname.endswith(".local")
        or hostname.endswith(".internal")
        or hostname.endswith(".localhost")
    ):
        raise ValueError(f"Dirección local o de metadatos no permitida (SSRF bloqueado): {hostname}")

    # Verificar si el hostname es una IP literal
    try:
        ip = ipaddress.ip_address(hostname)
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or str(ip) == "169.254.169.254"
        ):
            raise ValueError(f"Dirección IP privada o de metadatos no permitida (SSRF bloqueado): {ip}")
    except ValueError as e:
        if "SSRF bloqueado" in str(e):
            raise
        # Si es un dominio resolvedor, intentar getaddrinfo defensivo
        try:
            addr_info = socket.getaddrinfo(hostname, None)
            for _, _, _, _, sockaddr in addr_info:
                ip_str = sockaddr[0]
                resolved_ip = ipaddress.ip_address(ip_str)
                if (
                    resolved_ip.is_private
                    or resolved_ip.is_loopback
                    or resolved_ip.is_link_local
                    or resolved_ip.is_reserved
                    or str(resolved_ip) == "169.254.169.254"
                ):
                    raise ValueError(f"El dominio resuelve a una IP privada no permitida (SSRF bloqueado): {resolved_ip}")
        except socket.gaierror:
            pass

    return clean


class MediaRef(In):
    media_asset_id: int | None = None
    url: str | None = Field(None, max_length=2048)
    public_url: str | None = Field(None, max_length=2048)
    alt_text: str | None = Field(None, max_length=150)
    is_decorative: bool = True
    aspect_ratio: str | None = Field(None, max_length=20)

    @model_validator(mode="before")
    @classmethod
    def unify_urls(cls, data: Any) -> Any:
        if isinstance(data, str):
            clean = data.strip()
            if not clean:
                raise ValueError("La URL de la imagen no puede estar vacía.")
            return {
                "url": clean,
                "public_url": clean,
                "is_decorative": True,
            }
        if isinstance(data, dict):
            d = dict(data)
            url = d.get("url")
            public_url = d.get("public_url")
            target_url = public_url or url
            if target_url:
                if not url or (public_url and public_url != url):
                    d["url"] = target_url
                if not public_url:
                    d["public_url"] = target_url
            return d
        return data

    @model_validator(mode="after")
    def validate_url_presence(self) -> MediaRef:
        if not self.url and not self.public_url:
            raise ValueError("url o public_url es obligatorio en MediaRef.")
        if self.url:
            validate_safe_media_url(self.url)
        if self.public_url and self.public_url != self.url:
            validate_safe_media_url(self.public_url)
        return self


class ThemeBackgroundsIn(In):
    background_image_light: MediaRef | None = None
    background_image_dark: MediaRef | None = None

    @field_validator("background_image_light", "background_image_dark", mode="before")
    @classmethod
    def sanitize_bg_fields(cls, v: Any) -> Any:
        if isinstance(v, str):
            clean = v.strip()
            return clean if clean else None
        return v


class BrandingSettingsIn(In):
    header_logo_dark: MediaRef
    header_logo_light: MediaRef
    floating_logo_dark: MediaRef
    floating_logo_light: MediaRef
    footer_logo_dark: MediaRef
    footer_logo_light: MediaRef


class StorefrontSeoSettingsIn(In):
    """Metadatos para Buscadores (SEO) de la portada principal del Storefront."""

    title: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=220)

    @field_validator("title", "description")
    @classmethod
    def _reject_newlines(cls, v: str) -> str:
        if "\n" in v or "\r" in v:
            raise ValueError("El campo no admite saltos de línea.")
        return v


class HeroSettingsIn(ThemeBackgroundsIn):
    badge: str = Field(..., max_length=40)
    title: str = Field(..., max_length=100)
    lead: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    proof_strip_text: str = Field(..., max_length=60)
    cover_image: MediaRef
    cover_image_light: MediaRef | None = None
    cover_image_dark: MediaRef | None = None

    @field_validator("cover_image_light", "cover_image_dark", mode="before")
    @classmethod
    def sanitize_cover_fields(cls, v: Any) -> Any:
        if isinstance(v, str):
            clean = v.strip()
            return clean if clean else None
        return v


class TaglineSettingsIn(ThemeBackgroundsIn):
    label: str = Field(..., max_length=40)
    quote: str = Field(..., max_length=180)


class BenefitItemIn(In):
    id: str = Field(..., max_length=50)
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: str | None = Field(None, max_length=2000)
    icon_media_id: int | None = None


class BenefitsSettingsIn(ThemeBackgroundsIn):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    items: list[BenefitItemIn] = Field(..., min_length=1, max_length=4)


class HowItWorksStepIn(In):
    number: Literal["01", "02", "03"]
    title: str = Field(..., max_length=50)
    description: str = Field(..., max_length=180)
    icon_svg: str | None = Field(None, max_length=2000)
    icon_media_id: int | None = None


class HowItWorksSettingsIn(ThemeBackgroundsIn):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    steps: list[HowItWorksStepIn] = Field(..., min_length=3, max_length=3)


class DropGallerySettingsIn(In):
    eyebrow: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    mouse_hint: str = Field(..., max_length=40)
    touch_hint: str = Field(..., max_length=40)
    tag_action_text: str = Field(default="Ver", max_length=20)
    end_wall_mode: Literal["text", "image"] | None = None
    end_wall_title: str | None = Field(None, max_length=40)
    end_wall_subtitle: str | None = Field(None, max_length=80)
    end_wall_image: MediaRef | None = None

    @field_validator("end_wall_image", mode="before")
    @classmethod
    def sanitize_end_wall_image(cls, v: Any) -> Any:
        if isinstance(v, str):
            clean = v.strip()
            return clean if clean else None
        return v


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


class SocialProofSettingsIn(ThemeBackgroundsIn):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    stats: list[StatItemIn] = Field(..., min_length=1, max_length=4)
    testimonials: list[TestimonialItemIn] = Field(..., min_length=1)


class FaqItemIn(In):
    id: str = Field(..., max_length=50)
    position: int = Field(..., ge=1, le=100)
    question: str = Field(..., max_length=150)
    answer: str = Field(..., max_length=500)


class FaqSettingsIn(ThemeBackgroundsIn):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    subtitle: str | None = Field(None, max_length=200)
    items: list[FaqItemIn] = Field(..., min_length=1)


class LeadFormIn(In):
    title: str = Field(..., max_length=60)
    description: str = Field(..., max_length=200)
    button_text: str | None = Field(None, max_length=35)


class FinalCtaSettingsIn(ThemeBackgroundsIn):
    badge: str | None = Field(None, max_length=40)
    title: str = Field(..., max_length=80)
    description: str = Field(..., max_length=250)
    cta_text: str = Field(..., max_length=35)
    cta_destination: str = Field(default="#drop-activo", max_length=100)
    divider_text: str | None = Field(None, max_length=60)
    lead_form: LeadFormIn


StorefrontSectionKey = Literal[
    "branding",
    "seo",
    "hero",
    "tagline",
    "benefits",
    "how_it_works",
    "drop_gallery",
    "social_proof",
    "faq",
    "final_cta",
]

SECTION_SCHEMA_MAP: dict[str, type[In]] = {
    "branding": BrandingSettingsIn,
    "seo": StorefrontSeoSettingsIn,
    "hero": HeroSettingsIn,
    "tagline": TaglineSettingsIn,
    "benefits": BenefitsSettingsIn,
    "how_it_works": HowItWorksSettingsIn,
    "drop_gallery": DropGallerySettingsIn,
    "social_proof": SocialProofSettingsIn,
    "faq": FaqSettingsIn,
    "final_cta": FinalCtaSettingsIn,
}


class StorefrontSectionDraftUpdateIn(In):
    expected_revision_id: UUID | None = None
    draft_payload: dict[str, Any]


class StorefrontPublishIn(In):
    section_key: StorefrontSectionKey | None = None


class StorefrontDiscardIn(In):
    section_key: StorefrontSectionKey | None = None


class StorefrontSectionOut(Out):
    section_key: str
    draft_payload: dict[str, Any]
    published_payload: dict[str, Any]
    has_pending_draft: bool
    revision_id: UUID
    published_at: datetime | None = None
    published_by: str | None = None
    updated_at: datetime
    updated_by: str


class StorefrontSettingsResponse(Out):
    sections: dict[str, StorefrontSectionOut]
    has_any_pending_draft: bool


class PreflightCheckItem(Out):
    section_key: str
    rule_id: str
    title: str
    description: str
    passed: bool
    error_message: str | None = None


class SectionDiffItem(Out):
    section_key: str
    changed_fields: list[str]
    has_changes: bool


class StorefrontPreflightAuditOut(Out):
    can_publish: bool
    total_requirements: int
    passed_requirements: int
    sections_with_changes: list[str]
    checklist: list[PreflightCheckItem]
    diffs: list[SectionDiffItem]


