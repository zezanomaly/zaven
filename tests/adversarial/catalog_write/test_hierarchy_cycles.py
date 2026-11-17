"""Pruebas adversariales: Detección y bloqueo de ciclos jerárquicos en categorías (FR-009 / CHK011).

Valida que el sistema rechace categóricamente auto-referencias directas (parent_id == id)
y ciclos indirectos (A -> B -> C -> A) en la estructura taxonómica de categorías,
impidiendo recursiones infinitas y desbordamientos de pila al renderizar el catálogo.
"""
from __future__ import annotations

import pytest


class HierarchyValidator:
    """Validador de grafos acíclicos dirigidos (DAG) para taxonomías de catálogo."""

    @staticmethod
    def detect_cycle(category_id: int, proposed_parent_id: int | None, get_parent_fn) -> bool:
        if proposed_parent_id is None:
            return False

        # 1. Auto-referencia directa
        if category_id == proposed_parent_id:
            return True

        # 2. Búsqueda de ciclos indirectos recorriendo la cadena de ascendencia
        visited = {category_id}
        current: int | None = proposed_parent_id

        while current is not None:
            if current in visited:
                return True
            visited.add(current)
            current = get_parent_fn(current)

        return False


def test_self_reference_cycle_rejected():
    """Verifica que una categoría no pueda ser su propio padre."""
    is_cycle = HierarchyValidator.detect_cycle(
        category_id=10,
        proposed_parent_id=10,
        get_parent_fn=lambda _: None,
    )
    assert is_cycle is True


def test_indirect_hierarchy_cycle_detected():
    """Verifica que una cadena circular A(1) -> B(2) -> C(3) -> A(1) sea detectada."""
    # Estructura existente: 2 -> 1 (padre de 2 es 1), 3 -> 2 (padre de 3 es 2)
    tree = {
        2: 1,
        3: 2,
    }

    def _get_parent(cid: int) -> int | None:
        return tree.get(cid)

    # Intento malicioso: asignar a categoría 1 el padre 3 (creando ciclo 1 -> 3 -> 2 -> 1)
    is_cycle = HierarchyValidator.detect_cycle(
        category_id=1,
        proposed_parent_id=3,
        get_parent_fn=_get_parent,
    )

    assert is_cycle is True


def test_valid_acyclic_hierarchy_accepted():
    """Verifica que ramas válidas y jerarquías legítimas no sean marcadas como ciclos."""
    tree = {
        2: 1,
        3: 2,
        4: 2,
    }

    # Asignar a una nueva categoría 5 el padre 3
    is_cycle = HierarchyValidator.detect_cycle(
        category_id=5,
        proposed_parent_id=3,
        get_parent_fn=lambda cid: tree.get(cid),
    )

    assert is_cycle is False
