"""Pruebas unitarias y basadas en propiedades (Hypothesis) para validadores puros
del CMS de páginas del Storefront (034-storefront-pages-cms · FR-012 / FR-009).

Cumple Constitución ZAVEN Principio II (TDD + Hypothesis con soporte para perfil
`adversarial-ci` de >= 10,000 ejemplos).
"""
from __future__ import annotations

import os
from datetime import date

import pytest
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from app.services.page_validators import (
    RESERVED_ANCHOR_IDS,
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

# Perfil configurable conforme al Principio II constitucional
settings.register_profile(
    "adversarial-ci",
    max_examples=10000,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
settings.register_profile(
    "local-fast",
    max_examples=500,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
ACTIVE_PROFILE = os.environ.get("HYPOTHESIS_PROFILE", "local-fast")
if ACTIVE_PROFILE in ("adversarial-ci", "local-fast"):
    settings.load_profile(ACTIVE_PROFILE)


# ============================================================================
# 1. Teléfono móvil colombiano (FR-005, FR-012)
# ============================================================================


@pytest.mark.parametrize(
    ("raw", "expected_e164"),
    [
        ("3009876543", "573009876543"),
        ("300 987 6543", "573009876543"),
        ("300-987-6543", "573009876543"),
        ("+57 300 987 6543", "573009876543"),
        ("+573009876543", "573009876543"),
        ("+57-315-555-0199", "573155550199"),
        ("57 321 000 1122", "573210001122"),
        ("573210001122", "573210001122"),
    ],
)
def test_colombian_mobile_phone_valid(raw: str, expected_e164: str) -> None:
    assert validate_colombian_mobile_phone(raw) == expected_e164


@pytest.mark.parametrize(
    "invalid_phone",
    [
        "",
        "   ",
        "6011234567",            # fijo Bogotá, no inicia en 3
        "2001234567",            # no inicia en 3
        "+57 601 123 4567",      # fijo con +57
        "300123456",             # 9 dígitos
        "30012345678",           # 11 dígitos
        "+1 300 987 6543",       # indicativo no colombiano
        "+57 300 987 6543 9999", # > 20 caracteres
        "300-ABC-6543",          # letras
        "+57 (300) 987-6543!",   # caracteres no permitidos
        "++57 3009876543",       # doble +
    ],
)
def test_colombian_mobile_phone_invalid(invalid_phone: str) -> None:
    with pytest.raises(PageValidationError) as exc_info:
        validate_colombian_mobile_phone(invalid_phone)
    assert exc_info.value.code == "invalid_colombian_mobile_phone"


@given(
    rest=st.text(alphabet="0123456789", min_size=9, max_size=9),
    prefix=st.sampled_from(["", "+57 ", "+57-", "57 ", "57"]),
    sep=st.sampled_from(["", " ", "-"]),
)
def test_property_valid_colombian_mobile_always_normalizes_to_12_digits(
    rest: str, prefix: str, sep: str
) -> None:
    local = f"3{rest[:2]}{sep}{rest[2:5]}{sep}{rest[5:]}"
    raw = f"{prefix}{local}".strip()
    if len(raw) <= 20:
        result = validate_colombian_mobile_phone(raw)
        assert len(result) == 12
        assert result == f"573{rest}"


@given(text=st.text(min_size=0, max_size=40))
def test_property_phone_validator_never_produces_non_e164(text: str) -> None:
    try:
        res = validate_colombian_mobile_phone(text)
    except PageValidationError:
        return
    assert len(res) == 12
    assert res.startswith("573")
    assert res.isdigit()


# ============================================================================
# 2. Correo electrónico máx. 254 caracteres (FR-005, FR-012)
# ============================================================================


@pytest.mark.parametrize(
    "email",
    [
        "contacto@zaven.co",
        "privacidad@zaven.co",
        "prensa+drops@zez-anomaly.com",
        "soporte.clientes@sub.dominio.com.co",
    ],
)
def test_email_254_valid(email: str) -> None:
    assert validate_email_254(email) == email


@pytest.mark.parametrize(
    "bad_email",
    [
        "",
        "   ",
        "sin-arroba.co",
        "usuario@",
        "@zaven.co",
        "usuario@localhost",
        "con espacio@zaven.co",
        "salto\n@zaven.co",
        "a" * 246 + "@zaven.co",  # 255 caracteres (> 254)
        "doble..punto@zaven.co",
    ],
)
def test_email_254_invalid(bad_email: str) -> None:
    with pytest.raises(PageValidationError) as exc_info:
        validate_email_254(bad_email)
    assert exc_info.value.code == "invalid_email"


# ============================================================================
# 3. Destinos de enlace seguros (FR-012)
# ============================================================================


@pytest.mark.parametrize(
    "dest",
    [
        "/colecciones",
        "/contacto",
        "/terminos-y-condiciones#retracto",
        "/preguntas-frecuentes#cuidados",
        "#retracto",
        "#cuidados",
        "https://zez-anomaly.com",
        "https://zez-anomaly.com/productos/camiseta-totem?talla=L",
        "mailto:privacidad@zaven.co",
    ],
)
def test_safe_link_destination_valid(dest: str) -> None:
    assert validate_safe_link_destination(dest) == dest


@pytest.mark.parametrize(
    "bad_dest",
    [
        "",
        "   ",
        "//evil.example.com/phish",
        "http://insecure.example.com",
        "HTTP://insecure.example.com",
        "javascript:alert(1)",
        "JaVaScRiPt:alert(1)",
        "javascript://%0aalert(1)",
        "data:text/html,<script>alert(1)</script>",
        "vbscript:msgbox(1)",
        "ftp://files.example.com",
        "mailto:no-es-correo",
        "/ruta\ncon-salto",
        "/ruta\x00nulo",
        "#-invalido",
        "#",
        "https://",
        "https://ejemplo.com/" + "a" * 190,  # > 200 caracteres
    ],
)
def test_safe_link_destination_rejected(bad_dest: str) -> None:
    with pytest.raises(PageValidationError) as exc_info:
        validate_safe_link_destination(bad_dest)
    assert exc_info.value.code == "invalid_link_destination"


@given(
    scheme=st.sampled_from(["javascript:", "JAVASCRIPT:", "data:", "vbscript:", "http://", "//", "file://"]),
    payload=st.text(min_size=1, max_size=60),
)
def test_property_forbidden_schemes_always_rejected(scheme: str, payload: str) -> None:
    with pytest.raises(PageValidationError):
        validate_safe_link_destination(f"{scheme}{payload}")


# ============================================================================
# 4. Identificadores de ancla y lista cerrada de reservados (FR-012)
# ============================================================================


@pytest.mark.parametrize("anchor", ["retracto", "cuidados", "envios-colombia", "a1", "ab" * 25])
def test_anchor_id_valid(anchor: str) -> None:
    assert validate_anchor_id(anchor) == anchor


def test_reserved_anchor_list_completeness() -> None:
    expected_reserved = {
        "top",
        "window",
        "document",
        "location",
        "self",
        "parent",
        "frames",
        "history",
        "navigator",
        "main-content",
        "header",
        "footer",
        "constructor",
        "prototype",
        "__proto__",
        "tostring",
        "valueof",
    }
    assert expected_reserved.issubset(RESERVED_ANCHOR_IDS)


@pytest.mark.parametrize(
    "reserved",
    [
        "top",
        "window",
        "document",
        "location",
        "self",
        "parent",
        "frames",
        "history",
        "navigator",
        "main-content",
        "header",
        "footer",
        "constructor",
        "prototype",
        "__proto__",
        "toString",
        "valueOf",
        "WINDOW",
        "Main-Content",
    ],
)
def test_anchor_id_rejects_all_reserved(reserved: str) -> None:
    with pytest.raises(PageValidationError) as exc_info:
        validate_anchor_id(reserved)
    assert exc_info.value.code == "invalid_anchor_id"


@pytest.mark.parametrize(
    "bad_anchor",
    [
        "a",                 # < 2 chars
        "a" * 51,            # > 50 chars
        "-retracto",         # inicia con guion
        "retracto-",         # termina con guion
        "doble--guion",      # guiones consecutivos
        "Mayuscula",         # mayúsculas
        "con_underscore",    # guion bajo
        "con espacio",       # espacio
        "envíos",            # tilde
    ],
)
def test_anchor_id_rejects_bad_format(bad_anchor: str) -> None:
    with pytest.raises(PageValidationError):
        validate_anchor_id(bad_anchor)


def test_unique_anchors_rejects_duplicates() -> None:
    validate_unique_anchors([None, "cuidados", "envios", None])
    with pytest.raises(PageValidationError) as exc_info:
        validate_unique_anchors(["cuidados", None, "cuidados"])
    assert exc_info.value.code == "duplicate_anchor_id"


# ============================================================================
# 5. Gramática cerrada de formato enriquecido (FR-012)
# ============================================================================


def test_rich_text_valid_modes() -> None:
    assert validate_rich_text("Algodón de **240g**.", mode="bold_only") == "Algodón de **240g**."
    legal_sample = (
        "Escríbenos a [privacidad@zaven.co](mailto:privacidad@zaven.co) "
        "con **Ley 1581** y `anonymize_ip: true` o mira [Retracto](#retracto)."
    )
    assert validate_rich_text(legal_sample, mode="legal") == legal_sample


def test_rich_text_rejects_forbidden_link_scheme_in_legal_mode() -> None:
    with pytest.raises(PageValidationError) as exc_info:
        validate_rich_text("Haz clic en [aquí](javascript:alert(1))", mode="legal")
    assert exc_info.value.code == "invalid_link_destination"

    with pytest.raises(PageValidationError):
        validate_rich_text("Visita [sitio](http://inseguro.com)", mode="legal")

    with pytest.raises(PageValidationError):
        validate_rich_text("Ver [malo](//evil.com/x)", mode="legal")


def test_rich_text_rejects_null_byte() -> None:
    with pytest.raises(PageValidationError):
        validate_rich_text("Texto\x00malicioso", mode="legal")


# ============================================================================
# 6. Fecha ISO legal (FR-007, FR-008)
# ============================================================================


def test_iso_legal_date_valid_and_invalid() -> None:
    assert validate_iso_legal_date("2026-10-30") == date(2026, 10, 30)
    assert validate_iso_legal_date(date(2026, 10, 30)) == date(2026, 10, 30)

    for bad in ("2026-02-30", "30/10/2026", "2026-13-01", "2026-1-5", "", "hoy"):
        with pytest.raises(PageValidationError) as exc_info:
            validate_iso_legal_date(bad)
        assert exc_info.value.code == "invalid_legal_date"


# ============================================================================
# 7. Protección de sección #retracto (FR-009)
# ============================================================================


def _valid_terms_sections() -> list[dict]:
    return [
        {
            "id": "terms-1",
            "title": "Generalidades",
            "anchor_id": None,
            "is_protected": False,
            "paragraphs": ["Texto general."],
            "items": [],
        },
        {
            "id": "terms-retracto",
            "title": "Derecho de Retracto (Artículo 47, Ley 1480 de 2011)",
            "anchor_id": "retracto",
            "is_protected": True,
            "paragraphs": ["Cinco días hábiles."],
            "items": [],
        },
    ]


def test_validate_retracto_section_accepts_valid() -> None:
    validate_retracto_section(_valid_terms_sections())


@pytest.mark.parametrize(
    "mutator",
    [
        lambda secs: [secs[0]],  # eliminada
        lambda secs: [{**secs[1], "anchor_id": "otro-ancla"}],  # ancla modificada
        lambda secs: [{**secs[1], "is_protected": False}],  # bandera desactivada
        lambda secs: [secs[1], {**secs[1], "id": "dup"}],  # duplicada
        lambda secs: [secs[1], {**secs[0], "is_protected": True}],  # otra cláusula protegida
        lambda secs: [{**secs[1], "paragraphs": [], "items": []}],  # sin contenido
        lambda secs: [{**secs[1], "title": "   "}],  # título vacío
    ],
)
def test_validate_retracto_section_rejects_violations(mutator) -> None:
    mutated = mutator(_valid_terms_sections())
    with pytest.raises(PageValidationError) as exc_info:
        validate_retracto_section(mutated)
    assert exc_info.value.code == "protected_section_violation"
