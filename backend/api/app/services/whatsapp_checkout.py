"""Constructor puro de mensajes y enlaces RFC 3986 de pedidos hacia WhatsApp Business (T007).

Cumple specs/035-shopping-cart-orders/contracts/whatsapp-order-deeplink.md:
- Resolución del teléfono móvil colombiano oficial publicado en 'contacto' con respaldo automático a 573009876543.
- Formato entero en pesos colombianos (COP) separado por puntos de miles y sin decimales.
- Gramática invariante de 4 bloques ordenados y truncamiento determinista manteniendo la URI <= 2.000 caracteres.
- Codificación porcentual estricta RFC 3986 (urllib.parse.quote(..., safe='')).
"""
from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Sequence
from urllib.parse import quote

from ..sqlutil import fetch_one

log = logging.getLogger("zaven.orders.whatsapp")

DEFAULT_ZAVEN_WHATSAPP_PHONE = "573009876543"
MAX_WHATSAPP_URL_LENGTH = 2000
ORDER_CODE_PATTERN = re.compile(r"^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$")

_TRUNCATION_STEPS: tuple[int, ...] = (40, 32, 24, 16, 12, 8)


@dataclass(frozen=True)
class OrderWhatsAppLine:
    quantity: int
    product_name: str
    color_name: str
    size_label: str
    subtotal_cop: int


def is_valid_order_code(order_code: str) -> bool:
    return bool(isinstance(order_code, str) and ORDER_CODE_PATTERN.fullmatch(order_code))


def format_cop_thousands(amount_cop: int) -> str:
    """Formatea un entero no negativo en COP con separador de miles '.' y sin decimales."""
    if isinstance(amount_cop, bool) or not isinstance(amount_cop, int) or amount_cop < 0:
        raise ValueError("El monto en COP debe ser un número entero no negativo.")
    return f"{amount_cop:,}".replace(",", ".")


def normalize_colombian_whatsapp_phone(raw_phone: str | None) -> str:
    """Normaliza un móvil colombiano a 573XXXXXXXXX o degrada al respaldo oficial."""
    if not raw_phone or not isinstance(raw_phone, str):
        return DEFAULT_ZAVEN_WHATSAPP_PHONE
    digits = "".join(ch for ch in raw_phone if ch.isdigit())
    if len(digits) == 12 and digits.startswith("573"):
        return digits
    if len(digits) == 10 and digits.startswith("3"):
        return f"57{digits}"
    return DEFAULT_ZAVEN_WHATSAPP_PHONE


def _truncate_text(text: str, max_len: int | None, ellipsis: str = "…") -> str:
    clean = " ".join(text.splitlines()).strip()
    if max_len is None or len(clean) <= max_len:
        return clean
    if max_len <= len(ellipsis):
        return clean[:max_len]
    return f"{clean[: max_len - len(ellipsis)].rstrip()}{ellipsis}"


def build_order_whatsapp_message(
    order_code: str,
    lines: Sequence[OrderWhatsAppLine],
    total_cop: int,
    *,
    max_product_name_len: int | None = None,
    max_color_name_len: int | None = None,
    compact_punctuation: bool = False,
) -> str:
    """Construye el mensaje en texto plano siguiendo los 4 bloques ordenados del contrato."""
    if not is_valid_order_code(order_code):
        raise ValueError(f"Referencia de pedido inválida: {order_code!r}")
    if not lines or len(lines) > 20:
        raise ValueError("El pedido debe contener entre 1 y 20 líneas.")
    if isinstance(total_cop, bool) or not isinstance(total_cop, int) or total_cop <= 0:
        raise ValueError("El total del pedido en COP debe ser un entero positivo.")

    ellipsis = "..." if compact_punctuation else "…"
    dash = "-" if compact_punctuation else "—"
    slash = "/" if compact_punctuation else " / "

    rendered_lines: list[str] = []
    for idx, line in enumerate(lines, start=1):
        if isinstance(line.quantity, bool) or not isinstance(line.quantity, int) or not (1 <= line.quantity <= 10):
            raise ValueError("Cada línea debe tener una cantidad entera entre 1 y 10.")
        pname = _truncate_text(line.product_name, max_product_name_len, ellipsis=ellipsis)
        color = _truncate_text(line.color_name, max_color_name_len, ellipsis=ellipsis)
        size = " ".join(line.size_label.splitlines()).strip()
        subtotal_fmt = format_cop_thousands(line.subtotal_cop)
        rendered_lines.append(
            f"{idx}. {line.quantity} x {pname} ({color}{slash}{size}) {dash} ${subtotal_fmt} COP"
        )

    total_fmt = format_cop_thousands(total_cop)
    return (
        "Hola ZAVEN, quiero confirmar mi pedido:\n"
        f"Referencia: {order_code}\n\n"
        + "\n".join(rendered_lines)
        + f"\n\nTotal del pedido: ${total_fmt} COP"
    )


def build_order_whatsapp_url(
    order_code: str,
    lines: Sequence[OrderWhatsAppLine],
    total_cop: int,
    phone: str | None = None,
) -> str:
    """Construye la URI https://wa.me/{PHONE}?text={RFC3986} garantizando longitud <= 2.000."""
    target_phone = normalize_colombian_whatsapp_phone(phone)
    prefix = f"https://wa.me/{target_phone}?text="

    raw_msg = build_order_whatsapp_message(order_code, lines, total_cop)
    encoded_url = prefix + quote(raw_msg, safe="")
    if len(encoded_url) <= MAX_WHATSAPP_URL_LENGTH:
        return encoded_url

    # Fase 1: Truncar únicamente el nombre del producto preservando color, talla y puntuación íntegros
    for cap in (40, 32, 24, 16, 10, 6):
        truncated_msg = build_order_whatsapp_message(
            order_code,
            lines,
            total_cop,
            max_product_name_len=cap,
        )
        candidate_url = prefix + quote(truncated_msg, safe="")
        if len(candidate_url) <= MAX_WHATSAPP_URL_LENGTH:
            return candidate_url

    # Fase 2: Compactar guion/elipsis ASCII (ahorra expansión UTF-8 %E2%80%94 / %E2%80%A6) manteniendo color íntegro
    for cap in (24, 16, 10, 6, 4):
        compact_msg = build_order_whatsapp_message(
            order_code,
            lines,
            total_cop,
            max_product_name_len=cap,
            compact_punctuation=True,
        )
        candidate_url = prefix + quote(compact_msg, safe="")
        if len(candidate_url) <= MAX_WHATSAPP_URL_LENGTH:
            return candidate_url

    # Fase 3: Si 20 colores largos o multibyte exceden aún el presupuesto, acotar progresivamente ambos campos
    for p_cap, color_cap in ((6, 20), (6, 14), (6, 10), (6, 6), (4, 4), (3, 3), (2, 2), (1, 1)):
        extreme_msg = build_order_whatsapp_message(
            order_code,
            lines,
            total_cop,
            max_product_name_len=p_cap,
            max_color_name_len=color_cap,
            compact_punctuation=True,
        )
        candidate_url = prefix + quote(extreme_msg, safe="")
        if len(candidate_url) <= MAX_WHATSAPP_URL_LENGTH:
            return candidate_url

    raise ValueError("La URI codificada de WhatsApp excede el límite máximo de 2.000 caracteres.")


async def resolve_official_whatsapp_phone(conn: Any) -> str:
    """Resuelve el teléfono oficial publicado en 'contacto' degradando a DEFAULT_ZAVEN_WHATSAPP_PHONE."""
    try:
        row = await fetch_one(
            conn,
            "SELECT content FROM zaven.v_public_storefront_pages WHERE page_key = 'contacto'",
            [],
        )
    except Exception as exc:
        log.warning("No se pudo leer teléfono oficial en v_public_storefront_pages (%s); usando respaldo.", exc)
        return DEFAULT_ZAVEN_WHATSAPP_PHONE

    if not row or row.get("content") is None:
        return DEFAULT_ZAVEN_WHATSAPP_PHONE

    raw_content = row["content"]
    if isinstance(raw_content, str):
        try:
            payload: Any = json.loads(raw_content)
        except ValueError:
            return DEFAULT_ZAVEN_WHATSAPP_PHONE
    else:
        payload = raw_content

    if not isinstance(payload, dict):
        return DEFAULT_ZAVEN_WHATSAPP_PHONE

    wa_block = payload.get("whatsapp")
    if isinstance(wa_block, dict):
        for field_name in ("phone_e164", "phone_display", "phone_number"):
            candidate = wa_block.get(field_name)
            if isinstance(candidate, str) and candidate.strip():
                normalized = normalize_colombian_whatsapp_phone(candidate)
                if normalized != DEFAULT_ZAVEN_WHATSAPP_PHONE or candidate.replace(" ", "").endswith("3009876543"):
                    return normalized

    wa_channel = payload.get("whatsapp_channel")
    if isinstance(wa_channel, dict):
        for field_name in ("phone_number", "phone_e164", "phone_display"):
            candidate = wa_channel.get(field_name)
            if isinstance(candidate, str) and candidate.strip():
                return normalize_colombian_whatsapp_phone(candidate)

    return DEFAULT_ZAVEN_WHATSAPP_PHONE
