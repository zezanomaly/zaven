"""Enrutador público de Carrito y Checkout por WhatsApp (/v1/cart/validate, /v1/checkout/whatsapp).

Opera exclusivamente bajo el rol PostgreSQL de mínimo privilegio zaven_web invocando
las funciones SECURITY DEFINER zaven.validate_public_cart y zaven.create_whatsapp_order.
Garantiza Cache-Control: no-store, private, precios autoritativos de servidor,
protección anti-abuso (RateLimiter 5 req/min + honeypot) y cero filtración de on_hand o IDs internos.
"""
from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Depends, Request, Response

from ...db import Database
from ...errors import ApiError
from ...ratelimit import RateLimiter, client_ip, enforce
from ...schemas_orders import (
    CartValidateIn,
    CartValidateOut,
    PublicOrderLineOut,
    WhatsAppCheckoutIn,
    WhatsAppCheckoutOut,
)
from ...services.whatsapp_checkout import (
    OrderWhatsAppLine,
    build_order_whatsapp_url,
    resolve_official_whatsapp_phone,
)
from ...sqlutil import fetch_one

router = APIRouter(prefix="/v1")

_NO_STORE_PRIVATE = {"Cache-Control": "no-store, private"}


def _db(request: Request) -> Database:
    return request.app.state.db


def _ip(request: Request) -> str:
    settings = getattr(request.app.state, "settings", None)
    trusted = settings.parsed_trusted_proxies if settings else ()
    return client_ip(request, trusted_proxies=trusted)


def _no_store_private(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store, private"


def _decode_jsonb(value: Any) -> dict[str, Any]:
    if isinstance(value, str):
        parsed = json.loads(value)
        assert isinstance(parsed, dict)
        return parsed
    assert isinstance(value, dict)
    return value


@router.post(
    "/cart/validate",
    response_model=CartValidateOut,
    tags=["Storefront · Carrito"],
    summary="Valida líneas del carrito contra el catálogo publicado vigente sin crear pedido",
    dependencies=[Depends(_no_store_private)],
)
async def validate_public_cart(
    body: CartValidateIn,
    db: Database = Depends(_db),
) -> CartValidateOut:
    items_json = json.dumps([item.model_dump() for item in body.items], ensure_ascii=False)
    async with db.web() as conn:
        row = await fetch_one(
            conn,
            "SELECT zaven.validate_public_cart(%s::jsonb) AS result",
            [items_json],
        )
    if not row or row.get("result") is None:
        raise ApiError(500, "internal_error", "No se pudo validar el carrito.", headers=_NO_STORE_PRIVATE)
    return CartValidateOut.model_validate(_decode_jsonb(row["result"]))


@router.post(
    "/checkout/whatsapp",
    status_code=201,
    response_model=WhatsAppCheckoutOut,
    tags=["Storefront · Checkout"],
    summary="Valida el carrito, crea pedido pendiente y genera enlace codificado de WhatsApp",
    dependencies=[Depends(_no_store_private)],
)
async def create_whatsapp_checkout(
    body: WhatsAppCheckoutIn,
    request: Request,
    response: Response,
    db: Database = Depends(_db),
) -> WhatsAppCheckoutOut:
    limiter: RateLimiter = request.app.state.checkout_limiter
    enforce(limiter, _ip(request))

    if body.website and body.website.strip():
        raise ApiError(
            422,
            "validation_error",
            "La solicitud no es válida.",
            headers=_NO_STORE_PRIVATE,
        )

    items_json = json.dumps([item.model_dump() for item in body.items], ensure_ascii=False)
    async with db.web(read_only=False) as conn:
        row = await fetch_one(
            conn,
            "SELECT zaven.create_whatsapp_order(%s::jsonb, %s, %s) AS result",
            [items_json, body.checkout_idempotency_key, body.confirm_price_change],
        )
        official_phone = await resolve_official_whatsapp_phone(conn)

    if not row or row.get("result") is None:
        raise ApiError(500, "internal_error", "No se pudo registrar el pedido.", headers=_NO_STORE_PRIVATE)

    payload = _decode_jsonb(row["result"])
    outcome = payload.get("outcome")

    if outcome == "items_unavailable":
        raise ApiError(
            409,
            "items_unavailable",
            "Una o más variantes seleccionadas ya no tienen disponibilidad suficiente.",
            details={"cart_state": payload.get("cart_state")},
            headers=_NO_STORE_PRIVATE,
        )

    if outcome == "price_changed":
        raise ApiError(
            409,
            "price_changed",
            "El precio oficial de una o más prendas cambió. Revise el total actualizado y confirme para continuar.",
            details={"cart_state": payload.get("cart_state")},
            headers=_NO_STORE_PRIVATE,
        )

    if outcome == "replayed":
        response.status_code = 200
    elif outcome == "created":
        response.status_code = 201
    else:
        raise ApiError(500, "internal_error", "Resultado inesperado al registrar el pedido.", headers=_NO_STORE_PRIVATE)

    order = payload["order"]
    public_lines = [PublicOrderLineOut.model_validate(it) for it in order["items"]]
    wa_lines = [
        OrderWhatsAppLine(
            quantity=line.quantity,
            product_name=line.product_name,
            color_name=line.color_name,
            size_label=line.size_label,
            subtotal_cop=line.subtotal_cop,
        )
        for line in public_lines
    ]
    whatsapp_url = build_order_whatsapp_url(
        order_code=order["order_code"],
        lines=wa_lines,
        total_cop=int(order["total_cop"]),
        phone=official_phone,
    )

    return WhatsAppCheckoutOut(
        public_id=order["public_id"],
        order_code=order["order_code"],
        status="pending",
        total_cop=int(order["total_cop"]),
        whatsapp_url=whatsapp_url,
        created_at=order["created_at"],
        items=public_lines,
    )
