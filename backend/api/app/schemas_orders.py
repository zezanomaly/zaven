"""Esquemas Pydantic v2 estrictos para Carrito, Checkout por WhatsApp y Gestión de Pedidos (T008).

- Entradas heredan de In (extra='forbid', str_strip_whitespace=True).
- Salidas heredan de Out (frozen=True, extra='forbid').
- Cero flotantes monetarios: todos los importes en COP son enteros exactos.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SKU_REGEX = r"^ZVN-[A-Z0-9]{2,8}-[A-Z0-9]{2,4}-[A-Z0-9]{1,4}$"
ORDER_CODE_REGEX = r"^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$"
IDEMPOTENCY_KEY_REGEX = r"^[A-Za-z0-9_-]{16,128}$"

OrderStatus = Literal["pending", "confirmed", "paid", "fulfilled", "cancelled"]
PaymentMethod = Literal["whatsapp", "stripe", "mercadopago"]
PaymentStatus = Literal["pending", "paid", "failed"]
PublicAvailabilityStatus = Literal["available", "low_stock", "sold_out"]


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Out(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


def _require_strict_int(value: Any, field_label: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{field_label} debe ser un número entero exacto.")
    return value


# ============================================================================
# Contratos Públicos (Storefront · Carrito y Checkout por WhatsApp)
# ============================================================================


class CartLineIn(In):
    sku: str = Field(pattern=SKU_REGEX)
    quantity: int = Field(ge=1, le=10)
    expected_unit_price_cop: int = Field(ge=1)

    @field_validator("quantity", mode="before")
    @classmethod
    def _validate_quantity_int(cls, v: Any) -> int:
        return _require_strict_int(v, "quantity")

    @field_validator("expected_unit_price_cop", mode="before")
    @classmethod
    def _validate_price_int(cls, v: Any) -> int:
        return _require_strict_int(v, "expected_unit_price_cop")


def _ensure_unique_skus(items: list[CartLineIn]) -> None:
    seen: set[str] = set()
    for line in items:
        if line.sku in seen:
            raise ValueError(f"El SKU '{line.sku}' está duplicado en la solicitud; consolide las unidades en una sola línea.")
        seen.add(line.sku)


class CartValidateIn(In):
    items: list[CartLineIn] = Field(min_length=1, max_length=20)

    @model_validator(mode="after")
    def _check_unique_skus(self) -> CartValidateIn:
        _ensure_unique_skus(self.items)
        return self


class ValidatedCartLineOut(Out):
    sku: str
    product_slug: str | None = None
    product_name: str | None = None
    color_name: str | None = None
    size_label: str | None = None
    is_published: bool
    availability_status: PublicAvailabilityStatus
    can_fulfill_requested_quantity: bool
    current_unit_price_cop: int | None
    subtotal_cop: int | None = None
    price_changed: bool


class CartValidateOut(Out):
    valid_for_checkout: bool
    has_price_changes: bool
    has_unavailable_items: bool
    items: list[ValidatedCartLineOut]
    authoritative_total_cop: int = Field(ge=0)


class WhatsAppCheckoutIn(In):
    checkout_idempotency_key: str = Field(pattern=IDEMPOTENCY_KEY_REGEX)
    confirm_price_change: bool = False
    website: str | None = Field(None, max_length=200)
    items: list[CartLineIn] = Field(min_length=1, max_length=20)

    @model_validator(mode="after")
    def _check_unique_skus(self) -> WhatsAppCheckoutIn:
        _ensure_unique_skus(self.items)
        return self


class PublicOrderLineOut(Out):
    sku: str
    product_slug: str
    product_name: str
    color_name: str
    size_label: str
    quantity: int = Field(ge=1, le=10)
    unit_price_cop: int = Field(ge=1)
    subtotal_cop: int = Field(ge=1)


class WhatsAppCheckoutOut(Out):
    public_id: UUID
    order_code: str = Field(pattern=ORDER_CODE_REGEX)
    status: Literal["pending"] = "pending"
    total_cop: int = Field(ge=1)
    whatsapp_url: str = Field(max_length=2000)
    created_at: datetime
    items: list[PublicOrderLineOut] = Field(min_length=1, max_length=20)


# ============================================================================
# Contratos Administrativos (/admin/v1/orders)
# ============================================================================


class OrderConfirmIn(In):
    expected_version: int = Field(ge=1)
    notes: str | None = Field(None, max_length=1000)

    @field_validator("expected_version", mode="before")
    @classmethod
    def _validate_version_int(cls, v: Any) -> int:
        return _require_strict_int(v, "expected_version")


class OrderTransitionIn(In):
    target_status: Literal["paid", "fulfilled", "cancelled"]
    expected_version: int = Field(ge=1)
    payment_status: PaymentStatus | None = None
    payment_intent_id: str | None = Field(None, min_length=1, max_length=255)
    notes: str | None = Field(None, max_length=1000)

    @field_validator("expected_version", mode="before")
    @classmethod
    def _validate_version_int(cls, v: Any) -> int:
        return _require_strict_int(v, "expected_version")


class OrderNotesPatchIn(In):
    expected_version: int = Field(ge=1)
    notes: str | None = Field(None, max_length=1000)

    @field_validator("expected_version", mode="before")
    @classmethod
    def _validate_version_int(cls, v: Any) -> int:
        return _require_strict_int(v, "expected_version")


class AdminOrderSummaryOut(Out):
    public_id: UUID
    order_code: str = Field(pattern=ORDER_CODE_REGEX)
    status: OrderStatus
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    paid_at: datetime | None
    total_cop: int
    item_count: int
    has_notes: bool
    notes_redacted_at: datetime | None
    version: int
    created_at: datetime
    updated_at: datetime


class AdminOrderPageOut(Out):
    items: list[AdminOrderSummaryOut]
    total: int = Field(ge=0)
    limit: int
    offset: int


class AdminOrderItemOut(Out):
    line_number: int
    variant_id: int
    sku: str
    product_slug: str
    product_name: str
    color_code: str
    color_name: str
    size_code: str
    size_label: str
    quantity: int
    unit_price_cop: int
    subtotal_cop: int


class AdminOrderMovementOut(Out):
    id: int
    sku: str
    quantity_delta: int
    reason: Literal["cart_confirm", "cart_cancel"]
    reference: str
    note: str | None = None
    created_at: datetime
    created_by: str


class AdminOrderAuditEntryOut(Out):
    id: int
    changed_at: datetime
    actor: str
    action: Literal["INSERT", "UPDATE"]
    changed_columns: list[str] | None = None
    old_values: dict[str, Any] | None = None
    new_values: dict[str, Any] | None = None


class AdminOrderDetailOut(AdminOrderSummaryOut):
    payment_intent_id: str | None = None
    notes: str | None = None
    items: list[AdminOrderItemOut]
    movements: list[AdminOrderMovementOut]
    audit_trail: list[AdminOrderAuditEntryOut]


class StockDeficitItem(Out):
    sku: str
    product_name: str
    color_name: str
    size_label: str
    requested_qty: int
    available_qty: int


class OrderRedactNotesOut(Out):
    order_code: str = Field(pattern=ORDER_CODE_REGEX)
    redacted: bool
    notes_redacted_at: datetime
