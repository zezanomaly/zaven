"""Pruebas adversariales: Persistencia dual y fronteras de Corte / Fit y Técnica de Impresión Gráfica (038 / FR-020 / QG-7).

Valida invariantes mediante Hypothesis gobernadas por el perfil activo (`adversarial-ci` con
`max_examples >= 10000`, `deadline=None`, `suppress_health_check=[too_slow]`):
- Ningún fit_type_code=None / print_technique_code=None puede sobrescribir un ID positivo válido.
- Todo identificador malformado (<= 0, bool, float, str) es rechazado por Pydantic.
- Todo código fuera de ^[a-z][a-z0-9_]{1,29}$ (tras trim, no vacío) es rechazado por Pydantic.
- Todo conflicto entre ID válido y código válido de registros distintos produce 422 reference_conflict.
- Ninguna pieza publicada permite vaciar fit_type_id ni print_technique_id (422 published_mandatory_field).
"""
from __future__ import annotations

import asyncio
import re
from typing import Any

import pytest
from hypothesis import HealthCheck, given, settings, strategies as st
from pydantic import ValidationError

from app.errors import ApiError
from app.schemas_admin import ProductPatch
from app.services import catalog_service

VALID_CODE_RE = re.compile(r"^[a-z][a-z0-9_]{1,29}$")

# Event loop dedicado para ejecutar corutinas sin crear/destruir miles de loops bajo max_examples=10000
_ADV_LOOP = asyncio.new_event_loop()


class _FastCursor:
    __slots__ = ("_rows",)

    def __init__(self, rows: list[Any]) -> None:
        self._rows = rows

    async def fetchone(self) -> Any:
        return self._rows.pop(0) if self._rows else None

    async def fetchall(self) -> list[Any]:
        return []


class _FastConn:
    __slots__ = ("_cursor", "call_count")

    def __init__(self, rows: list[Any]) -> None:
        self._cursor = _FastCursor(list(rows))
        self.call_count = 0

    async def execute(self, *_args: Any, **_kwargs: Any) -> _FastCursor:
        self.call_count += 1
        return self._cursor


@settings(deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(
    bad_id=st.one_of(
        st.integers(max_value=0),
        st.booleans(),
        st.floats(allow_nan=True, allow_infinity=True),
        st.text(min_size=1, max_size=20),
    )
)
def test_adversarial_malformed_ref_ids_always_rejected(bad_id: Any) -> None:
    """Fuzzing: cualquier fit_type_id / print_technique_id fuera de entero positivo estricto >= 1 debe fallar."""
    with pytest.raises(ValidationError):
        ProductPatch(fit_type_id=bad_id)  # type: ignore[arg-type]
    with pytest.raises(ValidationError):
        ProductPatch(print_technique_id=bad_id)  # type: ignore[arg-type]


@settings(deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(raw_code=st.text(min_size=0, max_size=45))
def test_adversarial_textual_codes_strict_pattern_or_blank_to_none(raw_code: str) -> None:
    """Fuzzing: códigos textuales o se normalizan a None si están vacíos/espacios, o cumplen ^[a-z][a-z0-9_]{1,29}$."""
    stripped = raw_code.strip()
    if stripped == "":
        p = ProductPatch(fit_type_code=raw_code, print_technique_code=raw_code)
        assert p.fit_type_code is None
        assert p.print_technique_code is None
    elif VALID_CODE_RE.match(stripped):
        p = ProductPatch(fit_type_code=raw_code, print_technique_code=raw_code)
        assert p.fit_type_code == stripped
        assert p.print_technique_code == stripped
    else:
        with pytest.raises(ValidationError):
            ProductPatch(fit_type_code=raw_code)
        with pytest.raises(ValidationError):
            ProductPatch(print_technique_code=raw_code)


@settings(deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(
    fit_id=st.integers(min_value=1, max_value=30000),
    print_id=st.integers(min_value=1, max_value=30000),
)
def test_adversarial_null_codes_never_clobber_valid_ids(fit_id: int, print_id: int) -> None:
    """Invariante crítica: {fit_type_id: X, fit_type_code: None} y equivalente nunca sobrescriben X a None."""
    conn = _FastConn([
        {"id": fit_id, "is_active": True},
        {"id": print_id, "is_active": True},
    ])
    resolved = _ADV_LOOP.run_until_complete(
        catalog_service._resolve_product_refs(
            conn,
            {
                "fit_type_id": fit_id,
                "fit_type_code": None,
                "print_technique_id": print_id,
                "print_technique_code": None,
            },
        )
    )
    assert resolved["fit_type_id"] == fit_id
    assert resolved["print_technique_id"] == print_id
    assert "fit_type_code" not in resolved
    assert "print_technique_code" not in resolved


@settings(deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(
    id_a=st.integers(min_value=1, max_value=10000),
    id_b=st.integers(min_value=1, max_value=10000),
)
def test_adversarial_conflicting_id_and_code_always_422(id_a: int, id_b: int) -> None:
    """Invariante: ID válido y código válido apuntando a registros distintos siempre lanzan 422 reference_conflict."""
    conn = _FastConn([{"id": id_a, "is_active": True}, {"id": id_b, "is_active": True}])
    if id_a == id_b:
        resolved = _ADV_LOOP.run_until_complete(
            catalog_service._resolve_product_refs(conn, {"fit_type_id": id_a, "fit_type_code": "oversize"})
        )
        assert resolved["fit_type_id"] == id_a
    else:
        with pytest.raises(ApiError) as exc_info:
            _ADV_LOOP.run_until_complete(
                catalog_service._resolve_product_refs(conn, {"fit_type_id": id_a, "fit_type_code": "oversize"})
            )
        assert exc_info.value.status == 422
        assert exc_info.value.code == "reference_conflict"


@settings(deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(
    clear_fit=st.booleans(),
    clear_print=st.booleans(),
)
def test_adversarial_published_product_never_allows_clearing_mandatory_refs(
    clear_fit: bool, clear_print: bool
) -> None:
    """Invariante: ninguna pieza publicada permite vaciar fit_type_id ni print_technique_id."""
    if not clear_fit and not clear_print:
        return
    payload: dict[str, None] = {}
    if clear_fit:
        payload["fit_type_id"] = None
    if clear_print:
        payload["print_technique_id"] = None

    conn = _FastConn([{"id": 1, "status": "published", "fit_type_id": 2, "print_technique_id": 3}])
    with pytest.raises(ApiError) as exc_info:
        _ADV_LOOP.run_until_complete(catalog_service.patch_product(conn, "DRP01", payload))
    assert exc_info.value.status == 422
    assert exc_info.value.code == "published_mandatory_field"
    assert conn.call_count == 1
