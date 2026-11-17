"""
audit_domain.py - Modelos de Dominio para la Auditoría de Inmutabilidad en ZAVEN
Alineado con specs/013-audit-immutability-architecture/data-model.md
"""
from __future__ import annotations
from dataclasses import dataclass, field, asdict
from enum import Enum
from typing import List, Optional, Dict, Any


class LayerEnum(str, Enum):
    DATABASE = "DATABASE"
    BACKEND_CORE = "BACKEND_CORE"
    BACKEND_SERVICES = "BACKEND_SERVICES"
    BACKEND_ROUTERS = "BACKEND_ROUTERS"
    FRONTEND_CORE = "FRONTEND_CORE"
    FRONTEND_SCRIPTS = "FRONTEND_SCRIPTS"
    BACKEND = "BACKEND"
    FRONTEND = "FRONTEND"
    API = "API"
    BUSINESS_RULES = "BUSINESS_RULES"


class DimensionEnum(str, Enum):
    MEMORY_OBJECT = "MEMORY_OBJECT"
    REACTIVE_STATE = "REACTIVE_STATE"
    HISTORICAL_RECORD = "HISTORICAL_RECORD"
    TRANSACTIONAL_CONTROL = "TRANSACTIONAL_CONTROL"


class SeverityEnum(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class ComplianceLevelEnum(str, Enum):
    ALTO = "ALTO"
    PARCIAL = "PARCIAL"
    DEFICIENTE = "DEFICIENTE"
    NULO = "NULO"


class RemediationPhaseEnum(str, Enum):
    INMEDIATA = "INMEDIATA"
    CORTO_PLAZO = "CORTO_PLAZO"
    MEDIANO_PLAZO = "MEDIANO_PLAZO"


class RemediationStatusEnum(str, Enum):
    PROPUESTA = "PROPUESTA"
    PLANIFICADA = "PLANIFICADA"
    EN_PROGRESO = "EN_PROGRESO"
    COMPLETADA = "COMPLETADA"


@dataclass
class AuditableModule:
    module_id: str
    relative_path: str
    layer: str
    category: str
    total_loc: int = 0
    inspected: bool = False
    compliance_status: str = "COMPLIANT"

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AuditFinding:
    finding_id: str
    module_id: str
    title: str
    layer: str
    dimension: str
    severity: str
    file_path: str
    line_start: int
    line_end: int
    code_snippet: str
    root_cause: str
    impact: str
    solid_violation: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        data = asdict(self)
        if data["solid_violation"] is None:
            del data["solid_violation"]
        return data


@dataclass
class LayerEvaluation:
    layer_id: str
    layer_name: str
    modules_audited: int
    total_modules: int
    compliance_percentage: float
    compliance_level: str
    strengths: List[str] = field(default_factory=list)
    weaknesses: List[str] = field(default_factory=list)
    solid_impact: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class RemediationAction:
    action_id: str
    finding_id: str
    phase: str
    target_component: str
    technique: str
    estimated_effort: str
    regression_risk: str
    test_strategy: str
    status: str = RemediationStatusEnum.PROPUESTA.value

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class CouplingMetric:
    module_id: str
    afferent_ca: int
    efferent_ce: int
    instability_factor: float
    high_risk_instability: bool

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)
