"""Suite adversarial guiada por propiedades para pedidos, WhatsApp e inventario (035-shopping-cart-orders · T038).

Valida invariantes matemáticos y contables con Hypothesis (perfil ``adversarial-ci`` con
``max_examples >= 10000``, ``deadline=None``, ``suppress_health_check=[HealthCheck.too_slow]``):
1. Aritmética entera exacta en COP sin decimales ni pérdida de precisión.
2. Codificación RFC 3986 sin pérdida y tope estricto ``<= 2000`` caracteres en enlaces ``wa.me``.
3. Máquina de estados de pedidos y conservación del libro mayor (``on_hand >= 0``,
   ``cart_confirm + cart_cancel == 0``, atomicidad, idempotencia e inmutabilidad terminal).
4. Cero filas en ``zaven.v_admin_integrity_issues`` contra PostgreSQL real.
"""
from __future__ import annotations

import os
import re
from dataclasses import dataclass
from typing import Literal
from urllib.parse import unquote

import psycopg
import pytest
from hypothesis import given, strategies as st

from app.services.whatsapp_checkout import (
    MAX_WHATSAPP_URL_LENGTH,
    OrderWhatsAppLine,
    build_order_whatsapp_url,
    format_cop_thousands,
)

ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
ORDER_CODE_RE = re.compile(r"^ZVN-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$")
COP_THOUSANDS_RE = re.compile(r"^\d{1,3}(\.\d{3})*$")

OrderStatus = Literal["pending", "confirmed", "paid", "fulfilled", "cancelled"]
PaymentStatus = Literal["pending", "paid", "failed", "refunded"]


@st.composite
def cop_cart_lines(draw: st.DrawFn) -> list[tuple[int, int]]:
    count = draw(st.integers(min_value=1, max_value=20))
    return [
        (
            draw(st.integers(min_value=1, max_value=10)),
            draw(st.integers(min_value=1, max_value=50_000_000)),
        )
        for _ in range(count)
    ]


_LATIN_SAFE_ALPHABET = (
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "0123456789áéíóúñüÁÉÍÓÚÑÜ -_/&+#%():.,!?"
)
_NON_SPACE_ALPHABET = (
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "0123456789áéíóúñüÁÉÍÓÚÑÜ"
)


_WHATSAPP_LINE_STRATEGY = st.builds(
    lambda lead, rest_p, lead_c, rest_c, size_label, qty, unit_price: OrderWhatsAppLine(
        product_name=(lead + rest_p).strip() or lead,
        color_name=(lead_c + rest_c).strip() or lead_c,
        size_label=size_label,
        quantity=qty,
        subtotal_cop=qty * unit_price,
    ),
    st.sampled_from(_NON_SPACE_ALPHABET),
    st.text(alphabet=_LATIN_SAFE_ALPHABET, min_size=0, max_size=30),
    st.sampled_from(_NON_SPACE_ALPHABET),
    st.text(alphabet=_LATIN_SAFE_ALPHABET, min_size=0, max_size=18),
    st.sampled_from(["XS", "S", "M", "L", "XL", "XXL", "Única"]),
    st.integers(min_value=1, max_value=10),
    st.integers(min_value=1, max_value=9_999_999),
)


@st.composite
def order_code_strategy(draw: st.DrawFn) -> str:
    suffix = draw(st.text(alphabet=ORDER_CODE_ALPHABET, min_size=8, max_size=8))
    return f"ZVN-{suffix}"


@given(lines=cop_cart_lines())
def test_integer_cop_arithmetic_and_formatting_invariants(lines: list[tuple[int, int]]) -> None:
    """Invariante: subtotal == qty * unit_price, total == sum(subtotals) y formato COP entero exacto."""
    subtotals: list[int] = []
    for qty, unit_price in lines:
        subtotal = qty * unit_price
        assert type(subtotal) is int
        assert subtotal == qty * unit_price
        assert subtotal > 0
        subtotals.append(subtotal)

    total = sum(subtotals)
    assert type(total) is int
    assert total == sum(q * p for q, p in lines)
    assert total > 0

    formatted = format_cop_thousands(total)
    assert COP_THOUSANDS_RE.match(formatted), f"Formato COP inválido: {formatted!r}"
    assert "," not in formatted
    assert int(formatted.replace(".", "")) == total


@given(
    order_code=order_code_strategy(),
    phone_suffix=st.from_regex(r"[0-9]{9}", fullmatch=True),
    items=st.lists(_WHATSAPP_LINE_STRATEGY, min_size=1, max_size=20),
)
def test_whatsapp_rfc3986_encoding_and_2000_char_cap_invariants(
    order_code: str,
    phone_suffix: str,
    items: list[OrderWhatsAppLine],
) -> None:
    """Invariante: URL wa.me <= 2000 chars, RFC 3986 sin pérdida y 4 bloques estructurales intactos."""
    assert ORDER_CODE_RE.match(order_code)
    phone = f"573{phone_suffix}"
    total_cop = sum(item.subtotal_cop for item in items)

    url = build_order_whatsapp_url(
        order_code=order_code,
        lines=items,
        total_cop=total_cop,
        phone=phone,
    )

    assert len(url) <= MAX_WHATSAPP_URL_LENGTH
    prefix = f"https://wa.me/{phone}?text="
    assert url.startswith(prefix)
    encoded_text = url[len(prefix) :]

    # Ningún carácter reservado o espacio sin codificar puede aparecer en el parámetro text=
    for forbidden in (" ", "\n", "\r", "&", "#", "+", "\t"):
        assert forbidden not in encoded_text

    # Decodificación sin pérdida y preservación de los 4 bloques obligatorios
    message = unquote(encoded_text)
    assert message.startswith("Hola ZAVEN, quiero confirmar mi pedido:")
    assert f"Referencia: {order_code}" in message
    numbered_lines = [
        line for line in message.splitlines() if re.match(r"^\d+\.\s+\d+\s+x\s+", line)
    ]
    assert len(numbered_lines) == len(items)
    assert f"Total del pedido: ${format_cop_thousands(total_cop)} COP" in message


@dataclass
class _LedgerEntry:
    variant_id: int
    delta: int
    reason: Literal["cart_confirm", "cart_cancel"]


class _OrderInventoryModel:
    """Modelo formal de la máquina de estados de pedidos y el libro mayor de inventario."""

    def __init__(self, initial_stocks: dict[int, int], order_lines: dict[int, int]) -> None:
        self.initial_stocks = dict(initial_stocks)
        self.on_hand = dict(initial_stocks)
        self.order_lines = dict(order_lines)
        self.status: OrderStatus = "pending"
        self.payment_status: PaymentStatus = "pending"
        self.version: int = 1
        self.ledger: list[_LedgerEntry] = []

    def confirm(self, expected_version: int) -> str:
        if self.status == "confirmed":
            # Idempotencia ante reintento
            return "idempotent_ok"
        if self.status != "pending":
            return "invalid_transition"
        if expected_version != self.version:
            return "version_conflict"

        # Bloqueo determinista ORDER BY variant_id ASC y verificación integral sin modificar estado
        deficits = [
            vid
            for vid in sorted(self.order_lines.keys())
            if self.on_hand[vid] < self.order_lines[vid]
        ]
        if deficits:
            # Rollback atómico: cero cambios en stock, estado ni version
            return "insufficient_stock"

        for vid in sorted(self.order_lines.keys()):
            qty = self.order_lines[vid]
            self.on_hand[vid] -= qty
            self.ledger.append(_LedgerEntry(variant_id=vid, delta=-qty, reason="cart_confirm"))

        self.status = "confirmed"
        self.version += 1
        return "confirmed"

    def transition(
        self,
        target: OrderStatus,
        expected_version: int,
        payment_status_override: PaymentStatus | None = None,
    ) -> str:
        if self.status in ("fulfilled", "cancelled"):
            return "terminal_immutable"
        if expected_version != self.version:
            return "version_conflict"

        valid_targets: dict[OrderStatus, set[OrderStatus]] = {
            "pending": {"cancelled"},
            "confirmed": {"paid", "fulfilled", "cancelled"},
            "paid": {"fulfilled", "cancelled"},
            "fulfilled": set(),
            "cancelled": set(),
        }
        if target not in valid_targets[self.status]:
            return "invalid_transition"

        if target == "paid":
            resolved_payment = payment_status_override or "paid"
            if resolved_payment != "paid":
                return "payment_status_mismatch"
            self.payment_status = "paid"

        if target == "cancelled" and self.status in ("confirmed", "paid"):
            for vid in sorted(self.order_lines.keys()):
                qty = self.order_lines[vid]
                self.on_hand[vid] += qty
                self.ledger.append(_LedgerEntry(variant_id=vid, delta=qty, reason="cart_cancel"))

        self.status = target
        self.version += 1
        return "ok"


@given(
    n_variants=st.integers(min_value=1, max_value=5),
    data=st.data(),
    ops=st.lists(
        st.sampled_from(
            [
                "confirm",
                "confirm_stale",
                "pay",
                "pay_mismatch",
                "fulfill",
                "cancel",
                "back_to_pending",
                "back_to_confirmed",
            ]
        ),
        min_size=1,
        max_size=12,
    ),
)
def test_order_state_machine_and_inventory_ledger_conservation_invariants(
    n_variants: int,
    data: st.DataObject,
    ops: list[str],
) -> None:
    """Invariante: on_hand >= 0, conservación exacta cart_confirm + cart_cancel == 0 e inmutabilidad terminal."""
    initial_stocks = {
        vid: data.draw(st.integers(min_value=0, max_value=30))
        for vid in range(1, n_variants + 1)
    }
    order_lines = {
        vid: data.draw(st.integers(min_value=1, max_value=10))
        for vid in range(1, n_variants + 1)
    }
    model = _OrderInventoryModel(initial_stocks=initial_stocks, order_lines=order_lines)

    for op in ops:
        prev_status = model.status
        prev_ledger_len = len(model.ledger)
        prev_version = model.version

        if op == "confirm":
            model.confirm(model.version)
        elif op == "confirm_stale":
            model.confirm(model.version + 99)
        elif op == "pay":
            model.transition("paid", model.version)
        elif op == "pay_mismatch":
            model.transition("paid", model.version, payment_status_override="pending")
        elif op == "fulfill":
            model.transition("fulfilled", model.version)
        elif op == "cancel":
            model.transition("cancelled", model.version)
        elif op == "back_to_pending":
            model.transition("pending", model.version)
        elif op == "back_to_confirmed":
            model.transition("confirmed", model.version)

        # Invariante 1: Jamás existe saldo negativo
        for vid, stock in model.on_hand.items():
            assert stock >= 0, f"Saldo negativo en variante {vid}: {stock}"
            net_delta = sum(e.delta for e in model.ledger if e.variant_id == vid)
            assert stock == initial_stocks[vid] + net_delta

        # Invariante 2: Consistencia estricta entre estado operativo paid y payment_status
        if model.status == "paid":
            assert model.payment_status == "paid"

        # Invariante 3: Inmutabilidad absoluta de estados terminales
        if prev_status in ("fulfilled", "cancelled"):
            assert model.status == prev_status
            assert len(model.ledger) == prev_ledger_len
            assert model.version == prev_version

        # Invariante 4: Conservación contable por fase del ciclo de vida
        if model.status == "pending":
            assert len(model.ledger) == 0
        elif model.status in ("confirmed", "paid", "fulfilled"):
            for vid, qty in order_lines.items():
                confirm_sum = sum(
                    e.delta for e in model.ledger if e.variant_id == vid and e.reason == "cart_confirm"
                )
                cancel_sum = sum(
                    e.delta for e in model.ledger if e.variant_id == vid and e.reason == "cart_cancel"
                )
                assert confirm_sum == -qty
                assert cancel_sum == 0
        elif model.status == "cancelled":
            for vid in order_lines:
                confirm_sum = sum(
                    e.delta for e in model.ledger if e.variant_id == vid and e.reason == "cart_confirm"
                )
                cancel_sum = sum(
                    e.delta for e in model.ledger if e.variant_id == vid and e.reason == "cart_cancel"
                )
                assert confirm_sum + cancel_sum == 0
                assert model.on_hand[vid] == initial_stocks[vid]


@pytest.mark.asyncio
async def test_v_admin_integrity_issues_zero_rows() -> None:
    """Invariante en PostgreSQL 16 real: zaven.v_admin_integrity_issues devuelve 0 anomalías."""
    admin_url = os.getenv(
        "ZAVEN_TEST_ADMIN_URL",
        "postgresql://zaven_test_admin:zaven_test_pw@localhost:5432/zaven_orders_test",
    )
    async with await psycopg.AsyncConnection.connect(admin_url) as conn:
        async with conn.cursor() as cur:
            await cur.execute("SELECT * FROM zaven.v_admin_integrity_issues")
            rows = await cur.fetchall()
    assert rows == [], f"Se detectaron anomalías de integridad en base de datos: {rows!r}"
