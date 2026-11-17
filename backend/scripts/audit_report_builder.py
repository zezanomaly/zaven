"""
audit_report_builder.py - Constructor y Validador del Informe de Auditoría
Conforme a specs/013-audit-immutability-architecture/contracts/audit-report.schema.json
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any

from audit_domain import (
    AuditableModule,
    AuditFinding,
    LayerEvaluation,
    RemediationAction,
)


class AuditReportBuilder:
    def __init__(self, feature: str = "013-audit-immutability-architecture"):
        self.feature = feature
        self.timestamp = datetime.now(timezone.utc).isoformat()
        self.branch = "013-audit-immutability-architecture"
        self.modules: List[AuditableModule] = []
        self.findings: List[AuditFinding] = []
        self.layer_evaluations: List[LayerEvaluation] = []
        self.remediation_roadmap: List[RemediationAction] = []

    def set_modules(self, modules: List[AuditableModule]) -> None:
        self.modules = modules

    def add_finding(self, finding: AuditFinding) -> None:
        self.findings.append(finding)

    def set_layer_evaluations(self, evaluations: List[LayerEvaluation]) -> None:
        self.layer_evaluations = evaluations

    def set_remediation_roadmap(self, roadmap: List[RemediationAction]) -> None:
        self.remediation_roadmap = roadmap

    def build_summary(self) -> Dict[str, Any]:
        total_audited = sum(1 for m in self.modules if m.inspected)
        critical = sum(1 for f in self.findings if f.severity == "CRITICAL")
        high = sum(1 for f in self.findings if f.severity == "HIGH")
        medium = sum(1 for f in self.findings if f.severity == "MEDIUM")
        low = sum(1 for f in self.findings if f.severity == "LOW")

        # Compliance score: penalización por severidad
        # Base 100 - (Critical*20 + High*10 + Medium*3 + Low*1)
        penalty = (critical * 20) + (high * 10) + (medium * 3) + (low * 1)
        compliance_pct = max(0.0, min(100.0, round(100.0 - penalty, 1)))

        return {
            "total_modules_audited": total_audited,
            "total_modules_denominator": 30,
            "overall_compliance_percentage": compliance_pct,
            "critical_findings_count": critical,
            "high_findings_count": high,
            "medium_findings_count": medium,
            "low_findings_count": low,
        }

    def to_json_dict(self) -> Dict[str, Any]:
        return {
            "audit_metadata": {
                "feature": self.feature,
                "auditor_role": "Senior Expert Architecture Auditor",
                "timestamp": self.timestamp,
                "branch": self.branch,
                "environment_type": "local",
                "inspection_mode": "hybrid_read_only",
            },
            "summary": self.build_summary(),
            "modules_coverage": [m.to_dict() for m in self.modules],
            "layer_evaluations": [le.to_dict() for le in self.layer_evaluations],
            "findings": [f.to_dict() for f in self.findings],
            "remediation_roadmap": [r.to_dict() for r in self.remediation_roadmap],
        }

    def save_json(self, output_path: str) -> None:
        data = self.to_json_dict()
        Path(output_path).parent.mkdir(parents=True, exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def validate_schema(self, schema_path: str, data_path: str) -> bool:
        with open(schema_path, "r", encoding="utf-8") as f:
            schema = json.load(f)
        with open(data_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Basic schema integrity checks
        for req in schema.get("required", []):
            if req not in data:
                raise ValueError(f"Campo obligatorio faltante en el informe: '{req}'")

        if len(data.get("modules_coverage", [])) != 30:
            raise ValueError(f"El informe debe contener exactamente 30 módulos (tiene {len(data.get('modules_coverage', []))})")

        return True
