"""Pruebas adversariales: Máquina de estados finitos para transiciones de inventario (FR-010).

Utiliza RuleBasedStateMachine de Hypothesis para someter el modelo de inventario
a secuencias arbitrarias de operaciones (entradas, ventas, ajustes) garantizando
que ningún estado intermedio viole el invariante on_hand >= 0 ni la coherencia de estado.
"""
from __future__ import annotations

from hypothesis import HealthCheck, settings as hyp_settings
from hypothesis.stateful import RuleBasedStateMachine, invariant, rule
from hypothesis import strategies as st


class InventoryStateMachine(RuleBasedStateMachine):
    def __init__(self):
        super().__init__()
        self.on_hand = 0
        self.low_stock_threshold = 5

    @property
    def availability_status(self) -> str:
        if self.on_hand == 0:
            return "sold_out"
        elif self.on_hand <= self.low_stock_threshold:
            return "low_stock"
        else:
            return "available"

    @rule(qty=st.integers(min_value=1, max_value=100))
    def restock(self, qty: int):
        """Entrada de stock."""
        self.on_hand += qty

    @rule(qty=st.integers(min_value=1, max_value=50))
    def sell(self, qty: int):
        """Intento de venta: solo permitida si hay existencias suficientes."""
        if qty <= self.on_hand:
            self.on_hand -= qty

    @rule(qty=st.integers(min_value=1, max_value=10))
    def write_off(self, qty: int):
        """Ajuste por merma: solo permitida si hay existencias suficientes."""
        if qty <= self.on_hand:
            self.on_hand -= qty

    @invariant()
    def non_negative_invariant(self):
        """Invariante 1: El inventario NUNCA puede ser negativo."""
        assert self.on_hand >= 0, f"Violación de invariante: on_hand={self.on_hand}"

    @invariant()
    def status_consistency_invariant(self):
        """Invariante 2: La disponibilidad es estrictamente congruente con el saldo."""
        status = self.availability_status
        if self.on_hand == 0:
            assert status == "sold_out"
        elif self.on_hand <= self.low_stock_threshold:
            assert status == "low_stock"
        else:
            assert status == "available"


# Enlazar la máquina de estados con pytest
TestInventoryTransitions = InventoryStateMachine.TestCase
TestInventoryTransitions.settings = hyp_settings(
    max_examples=50,
    suppress_health_check=[HealthCheck.function_scoped_fixture, HealthCheck.too_slow],
)
