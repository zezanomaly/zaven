"""Validadores de dominio puros para el CMS de páginas del Storefront (034-storefront-pages-cms).

Sin I/O ni mutaciones in-place (Constitución ZAVEN Principio III).
Cubre FR-005, FR-007, FR-008, FR-009 y FR-012.
"""
from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from datetime import date, datetime
from typing import Any, Literal
from urllib.parse import urlparse


class PageValidationError(ValueError):
    """Error tipado de validación de dominio para el CMS de páginas."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


RESERVED_ANCHOR_IDS: frozenset[str] = frozenset(
    {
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
)

_PHONE_ALLOWED_CHARS_RE = re.compile(r"^\+?[0-9 \-]+$")
_EMAIL_RE = re.compile(
    r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@"
    r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$"
)
_ANCHOR_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]")


def validate_colombian_mobile_phone(raw: str) -> str:
    """Valida teléfono móvil colombiano (10 dígitos iniciando en 3 o +57 + 10 dígitos) y retorna E.164 (573XXXXXXXXX)."""
    if not isinstance(raw, str):
        raise PageValidationError(
            "invalid_colombian_mobile_phone",
            "El número telefónico debe ser una cadena de texto válida.",
        )

    trimmed = raw.strip()
    if not trimmed or len(trimmed) > 20 or not _PHONE_ALLOWED_CHARS_RE.match(trimmed):
        raise PageValidationError(
            "invalid_colombian_mobile_phone",
            "Ingrese un teléfono móvil colombiano válido de 10 dígitos iniciando en 3 o con prefijo +57 (máx. 20 caracteres).",
        )

    has_plus = trimmed.startswith("+")
    digits = "".join(ch for ch in trimmed if ch.isdigit())

    if has_plus:
        if len(digits) == 12 and digits.startswith("573"):
            return digits
        raise PageValidationError(
            "invalid_colombian_mobile_phone",
            "Con prefijo internacional debe usar +57 seguido de 10 dígitos móviles colombianos iniciando en 3.",
        )

    if len(digits) == 10 and digits.startswith("3"):
        return f"57{digits}"
    if len(digits) == 12 and digits.startswith("573"):
        return digits

    raise PageValidationError(
        "invalid_colombian_mobile_phone",
        "El número telefónico debe ser un móvil colombiano de 10 dígitos iniciando en 3 o con prefijo +57.",
    )


def validate_email_254(raw: str) -> str:
    """Valida formato estándar de correo electrónico sin espacios y longitud máxima de 254 caracteres."""
    if not isinstance(raw, str):
        raise PageValidationError("invalid_email", "El correo electrónico debe ser texto.")

    trimmed = raw.strip()
    if (
        not trimmed
        or len(trimmed) > 254
        or any(ch.isspace() for ch in trimmed)
        or _CONTROL_CHARS_RE.search(trimmed)
        or ".." in trimmed
        or not _EMAIL_RE.match(trimmed)
    ):
        raise PageValidationError(
            "invalid_email",
            "Ingrese un correo electrónico válido (ej. contacto@zaven.co, máx. 254 caracteres sin espacios).",
        )

    domain = trimmed.rsplit("@", 1)[1]
    tld = domain.rsplit(".", 1)[1]
    if len(tld) < 2 or not tld.isalpha():
        raise PageValidationError(
            "invalid_email",
            "El dominio del correo electrónico debe incluir una extensión válida.",
        )
    return trimmed


def validate_safe_link_destination(raw: str, *, max_length: int = 200) -> str:
    """Valida que un destino de enlace pertenezca estrictamente al conjunto permitido (/, #, https://, mailto:)."""
    if not isinstance(raw, str):
        raise PageValidationError("invalid_link_destination", "El destino del enlace debe ser texto.")

    trimmed = raw.strip()
    if (
        not trimmed
        or len(trimmed) > max_length
        or _CONTROL_CHARS_RE.search(trimmed)
        or any(ch.isspace() for ch in trimmed)
    ):
        raise PageValidationError(
            "invalid_link_destination",
            f"El destino del enlace es inválido o excede {max_length} caracteres.",
        )

    if trimmed.startswith("/"):
        if trimmed.startswith("//") or trimmed.startswith("/\\") or "\\" in trimmed:
            raise PageValidationError(
                "invalid_link_destination",
                "Las rutas de protocolo relativo (//) no están permitidas.",
            )
        return trimmed

    if trimmed.startswith("#"):
        fragment = trimmed[1:]
        if not fragment or len(fragment) > 50 or not _ANCHOR_RE.match(fragment):
            raise PageValidationError(
                "invalid_link_destination",
                "El destino de ancla (#) debe usar letras minúsculas, números y guiones simples.",
            )
        return trimmed

    if trimmed.startswith("https://"):
        parsed = urlparse(trimmed)
        if parsed.scheme != "https" or not parsed.netloc or "." not in parsed.netloc:
            raise PageValidationError(
                "invalid_link_destination",
                "La URL externa debe usar https:// y un dominio válido.",
            )
        return trimmed

    if trimmed.startswith("mailto:"):
        email_part = trimmed[len("mailto:") :]
        try:
            validate_email_254(email_part)
        except PageValidationError as exc:
            raise PageValidationError(
                "invalid_link_destination",
                "El enlace mailto: debe contener una dirección de correo válida.",
            ) from exc
        return trimmed

    raise PageValidationError(
        "invalid_link_destination",
        "Solo se permiten destinos relativos (/ruta), anclas (#seccion), https:// o mailto:.",
    )


def validate_anchor_id(raw: str | None) -> str | None:
    """Valida formato, longitud (2..50) y ausencia en la lista cerrada de anclas reservadas."""
    if raw is None:
        return None
    if not isinstance(raw, str):
        raise PageValidationError("invalid_anchor_id", "El identificador de ancla debe ser texto.")

    trimmed = raw.strip()
    if not trimmed:
        return None

    if trimmed.lower() in RESERVED_ANCHOR_IDS:
        raise PageValidationError(
            "invalid_anchor_id",
            f"El identificador de ancla '{trimmed}' está reservado por el sistema y no puede utilizarse.",
        )

    if len(trimmed) < 2 or len(trimmed) > 50 or not _ANCHOR_RE.match(trimmed):
        raise PageValidationError(
            "invalid_anchor_id",
            "El identificador de ancla debe tener entre 2 y 50 caracteres (minúsculas, números y guiones simples sin iniciar ni terminar en guion).",
        )

    return trimmed


def validate_unique_anchors(anchors: Iterable[str | None]) -> None:
    """Verifica que no existan identificadores de ancla duplicados dentro de la misma página."""
    seen: set[str] = set()
    for anchor in anchors:
        if not anchor:
            continue
        key = anchor.strip().lower()
        if key in seen:
            raise PageValidationError(
                "duplicate_anchor_id",
                f"El identificador de ancla '{anchor}' está duplicado en esta página.",
            )
        seen.add(key)


def validate_rich_text(
    raw: str,
    *,
    mode: Literal["plain", "bold_only", "legal"],
) -> str:
    """Valida contenido bajo la gramática cerrada (O(n), anti-ReDoS) rechazando protocolos prohibidos y bytes nulos."""
    if not isinstance(raw, str):
        raise PageValidationError("invalid_rich_text", "El contenido textual debe ser una cadena.")
    if "\x00" in raw:
        raise PageValidationError("invalid_rich_text", "El texto contiene caracteres de control no permitidos.")

    if mode != "legal":
        return raw

    # Escaneo lineal O(n) de tokens `[texto](destino)` omitiendo literales dentro de `código`
    i = 0
    n = len(raw)
    while i < n:
        ch = raw[i]
        if ch == "`":
            end_code = raw.find("`", i + 1)
            if end_code != -1:
                i = end_code + 1
                continue
            i += 1
            continue

        if ch == "[":
            close_bracket = raw.find("]", i + 1)
            if close_bracket != -1 and close_bracket + 1 < n and raw[close_bracket + 1] == "(":
                close_paren = raw.find(")", close_bracket + 2)
                if close_paren != -1:
                    label = raw[i + 1 : close_bracket]
                    dest = raw[close_bracket + 2 : close_paren]
                    if label.strip():
                        validate_safe_link_destination(dest)
                    i = close_paren + 1
                    continue
        i += 1

    return raw


def validate_iso_legal_date(raw: str | date) -> date:
    """Valida una fecha calendario real en formato estricto YYYY-MM-DD."""
    if isinstance(raw, datetime):
        raise PageValidationError(
            "invalid_legal_date",
            "La fecha de última actualización debe indicarse en formato calendario AAAA-MM-DD.",
        )
    if isinstance(raw, date):
        return raw
    if not isinstance(raw, str):
        raise PageValidationError(
            "invalid_legal_date",
            "La fecha de última actualización debe ser una fecha válida en formato AAAA-MM-DD.",
        )

    trimmed = raw.strip()
    if not _ISO_DATE_RE.match(trimmed):
        raise PageValidationError(
            "invalid_legal_date",
            "La fecha de última actualización debe cumplir exactamente el formato AAAA-MM-DD.",
        )
    try:
        return date.fromisoformat(trimmed)
    except ValueError as exc:
        raise PageValidationError(
            "invalid_legal_date",
            f"La fecha '{trimmed}' no corresponde a una fecha calendario válida.",
        ) from exc


def validate_retracto_section(sections: Sequence[Mapping[str, Any]]) -> None:
    """Impone la invariante legal de #retracto dentro de Términos y Condiciones (Ley 1480 Art. 47 · FR-009)."""
    retracto_sections: list[Mapping[str, Any]] = []

    for sec in sections:
        anchor = sec.get("anchor_id")
        is_protected = sec.get("is_protected") is True

        if is_protected and anchor != "retracto":
            raise PageValidationError(
                "protected_section_violation",
                "Solo la sección Derecho de Retracto con ancla fija 'retracto' puede estar marcada como protegida.",
            )
        if anchor == "retracto":
            retracto_sections.append(sec)

    if len(retracto_sections) != 1:
        raise PageValidationError(
            "protected_section_violation",
            "Términos y Condiciones debe incluir exactamente una sección protegida de Derecho de Retracto con ancla 'retracto'.",
        )

    sec = retracto_sections[0]
    if sec.get("is_protected") is not True:
        raise PageValidationError(
            "protected_section_violation",
            "La sección Derecho de Retracto (#retracto) debe permanecer marcada como protegida.",
        )

    title = sec.get("title")
    if not isinstance(title, str) or not title.strip():
        raise PageValidationError(
            "protected_section_violation",
            "La sección protegida Derecho de Retracto (#retracto) requiere un título válido.",
        )

    paragraphs = sec.get("paragraphs") or []
    items = sec.get("items") or []
    if len(paragraphs) == 0 and len(items) == 0:
        raise PageValidationError(
            "protected_section_violation",
            "La sección protegida Derecho de Retracto (#retracto) debe contener al menos un párrafo o condición.",
        )
