"""Pruebas unitarias y de contrato para el constructor RFC 3986 de enlaces WhatsApp de pedido (T006)."""
from __future__ import annotations

from typing import Any
from urllib.parse import unquote

import pytest

from app.services.whatsapp_checkout import (
    DEFAULT_ZAVEN_WHATSAPP_PHONE,
    ORDER_CODE_PATTERN,
    OrderWhatsAppLine,
    build_order_whatsapp_message,
    build_order_whatsapp_url,
    format_cop_thousands,
    is_valid_order_code,
    normalize_colombian_whatsapp_phone,
    resolve_official_whatsapp_phone,
)


class TestFormatCopThousands:
    def test_formats_integers_with_dot_separator_and_no_decimals(self) -> None:
        assert format_cop_thousands(0) == "0"
        assert format_cop_thousands(950) == "950"
        assert format_cop_thousands(12000) == "12.000"
        assert format_cop_thousands(120000) == "120.000"
        assert format_cop_thousands(1450000) == "1.450.000"
        assert format_cop_thousands(25000000) == "25.000.000"

    def test_rejects_negative_or_non_integer_values(self) -> None:
        with pytest.raises(ValueError):
            format_cop_thousands(-1)
        with pytest.raises(ValueError):
            format_cop_thousands(True)  # type: ignore[arg-type]
        with pytest.raises(ValueError):
            format_cop_thousands(120000.5)  # type: ignore[arg-type]


class TestNormalizeColombianWhatsAppPhone:
    def test_accepts_valid_e164_and_ten_digit_mobile_numbers(self) -> None:
        assert normalize_colombian_whatsapp_phone("573009876543") == "573009876543"
        assert normalize_colombian_whatsapp_phone("+57 310 123 4567") == "573101234567"
        assert normalize_colombian_whatsapp_phone("315-999-8877") == "573159998877"

    def test_falls_back_to_official_default_on_invalid_or_missing_phone(self) -> None:
        assert normalize_colombian_whatsapp_phone(None) == DEFAULT_ZAVEN_WHATSAPP_PHONE
        assert normalize_colombian_whatsapp_phone("") == DEFAULT_ZAVEN_WHATSAPP_PHONE
        assert normalize_colombian_whatsapp_phone("6012345678") == DEFAULT_ZAVEN_WHATSAPP_PHONE
        assert normalize_colombian_whatsapp_phone("571234567890") == DEFAULT_ZAVEN_WHATSAPP_PHONE
        assert normalize_colombian_whatsapp_phone("12345") == DEFAULT_ZAVEN_WHATSAPP_PHONE


class TestOrderCodePattern:
    def test_accepts_valid_unambiguous_codes(self) -> None:
        assert ORDER_CODE_PATTERN.pattern == r"^ZVN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$"
        assert is_valid_order_code("ZVN-7K4M9P2X") is True
        assert is_valid_order_code("ZVN-ABCDEFGH") is True
        assert is_valid_order_code("ZVN-23456789") is True

    def test_rejects_ambiguous_or_malformed_codes(self) -> None:
        assert is_valid_order_code("ZVN-0K4M9P2X") is False  # '0' prohibido
        assert is_valid_order_code("ZVN-OK4M9P2X") is False  # 'O' prohibido
        assert is_valid_order_code("ZVN-1K4M9P2X") is False  # '1' prohibido
        assert is_valid_order_code("ZVN-IK4M9P2X") is False  # 'I' prohibido
        assert is_valid_order_code("ZVN-7k4m9p2x") is False  # minúsculas
        assert is_valid_order_code("ORD-7K4M9P2X") is False
        assert is_valid_order_code("ZVN-7K4M9P2") is False


class TestBuildOrderWhatsAppMessageAndUrl:
    def test_canonical_contract_vector_and_rfc3986_encoding(self) -> None:
        lines = [
            OrderWhatsAppLine(
                quantity=2,
                product_name='DISTORSIÓN & CAOS #1 "EDICIÓN +100%" ñ',
                color_name="Negro Asfalto",
                size_label="M",
                subtotal_cop=240000,
            )
        ]
        msg = build_order_whatsapp_message(
            order_code="ZVN-7K4M9P2X",
            lines=lines,
            total_cop=240000,
        )
        expected_plain = (
            "Hola ZAVEN, quiero confirmar mi pedido:\n"
            "Referencia: ZVN-7K4M9P2X\n\n"
            '1. 2 x DISTORSIÓN & CAOS #1 "EDICIÓN +100%" ñ (Negro Asfalto / M) — $240.000 COP\n\n'
            "Total del pedido: $240.000 COP"
        )
        assert msg == expected_plain

        url = build_order_whatsapp_url(
            order_code="ZVN-7K4M9P2X",
            lines=lines,
            total_cop=240000,
            phone="+57 300 987 6543",
        )
        assert url.startswith("https://wa.me/573009876543?text=")
        assert len(url) <= 2000

        query_payload = url.split("?text=", 1)[1]
        # Ningún carácter reservado o espacio puede viajar sin codificación porcentual RFC 3986
        for forbidden in (" ", "\n", "&", "#", "+", '"', "/"):
            assert forbidden not in query_payload
        assert "%26" in query_payload  # &
        assert "%23" in query_payload  # #
        assert "%2B" in query_payload  # +
        assert "%25" in query_payload  # %
        assert "%22" in query_payload  # "
        assert "%C3%B1" in query_payload  # ñ UTF-8

        assert unquote(query_payload) == expected_plain

    def test_deterministic_truncation_keeps_encoded_url_under_2000_chars_for_20_long_lines(self) -> None:
        long_lines = [
            OrderWhatsAppLine(
                quantity=10,
                product_name=f"CAMISETA EDICIÓN COLECCIONISTA CON NOMBRE EXTREMADAMENTE LARGO #{idx} & SÍMBOLOS % + ÁÉÍÓÚÑ",
                color_name="Negro Asfalto Profundo",
                size_label="XXL",
                subtotal_cop=1250000,
            )
            for idx in range(1, 21)
        ]
        url = build_order_whatsapp_url(
            order_code="ZVN-9X8W7V6U",
            lines=long_lines,
            total_cop=25000000,
            phone="573009876543",
        )
        assert len(url) <= 2000
        decoded = unquote(url.split("?text=", 1)[1])
        assert "Hola ZAVEN, quiero confirmar mi pedido:" in decoded
        assert "Referencia: ZVN-9X8W7V6U" in decoded
        assert "Total del pedido: $25.000.000 COP" in decoded
        assert "1. 10 x " in decoded
        assert "20. 10 x " in decoded
        assert "Negro Asfalto Profundo" in decoded
        assert "XXL" in decoded
        assert "$1.250.000 COP" in decoded


class TestResolveOfficialWhatsAppPhone:
    @pytest.mark.asyncio
    async def test_resolves_phone_from_contacto_published_payload_or_falls_back(self) -> None:
        class _FakeCursor:
            def __init__(self, row: dict[str, Any] | None) -> None:
                self._row = row

            async def fetchone(self) -> dict[str, Any] | None:
                return self._row

        class _FakeConn:
            def __init__(self, row: dict[str, Any] | None = None, fail: bool = False) -> None:
                self._row = row
                self._fail = fail

            async def execute(self, query: str, params: Any = None) -> _FakeCursor:
                assert "v_public_storefront_pages" in query
                if self._fail:
                    raise RuntimeError("db unavailable")
                return _FakeCursor(self._row)

        conn_ok = _FakeConn({"content": {"whatsapp": {"phone_e164": "573112223344"}}})
        assert await resolve_official_whatsapp_phone(conn_ok) == "573112223344"

        conn_alt = _FakeConn({"content": {"whatsapp_channel": {"phone_number": "+57 320 555 6677"}}})
        assert await resolve_official_whatsapp_phone(conn_alt) == "573205556677"

        conn_missing = _FakeConn(None)
        assert await resolve_official_whatsapp_phone(conn_missing) == DEFAULT_ZAVEN_WHATSAPP_PHONE

        conn_error = _FakeConn(fail=True)
        assert await resolve_official_whatsapp_phone(conn_error) == DEFAULT_ZAVEN_WHATSAPP_PHONE
