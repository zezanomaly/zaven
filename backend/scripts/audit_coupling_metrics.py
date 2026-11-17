"""
audit_coupling_metrics.py - Cálculo Formal de Métricas de Acoplamiento e Inestabilidad (Ce, Ca, I)
Alineado con User Story 4 (P4) y data-model.md.
"""
from pathlib import Path
from typing import Dict, List, Tuple
from audit_domain import CouplingMetric
from audit_registry import AUDITABLE_MODULES_SPECS


def compute_coupling_metrics(repo_root: Path) -> List[CouplingMetric]:
    # Mapa de module_id -> imports salientes detectados
    # Mapeo de dependencias internas
    efferent_map: Dict[str, List[str]] = {}
    afferent_map: Dict[str, List[str]] = {spec[0]: [] for spec in AUDITABLE_MODULES_SPECS}

    for mod_id, rel_path, _, _ in AUDITABLE_MODULES_SPECS:
        efferent_map[mod_id] = []
        full_path = repo_root / rel_path

        if full_path.is_file():
            try:
                with open(full_path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                # Buscar dependencias hacia otros módulos registrados
                for target_id, target_path, _, _ in AUDITABLE_MODULES_SPECS:
                    if target_id == mod_id:
                        continue
                    target_name = Path(target_path).stem
                    if f"from .{target_name}" in content or f"import {target_name}" in content or f"from ..{target_name}" in content or f"./{target_name}" in content:
                        efferent_map[mod_id].append(target_id)
                        afferent_map[target_id].append(mod_id)
            except Exception:
                pass

    metrics: List[CouplingMetric] = []
    for mod_id, _, _, _ in AUDITABLE_MODULES_SPECS:
        ca = len(set(afferent_map.get(mod_id, [])))
        ce = len(set(efferent_map.get(mod_id, [])))
        total = ca + ce
        instability = round(ce / total, 3) if total > 0 else 0.0

        # Alto riesgo si es muy estable (Ca alto, I < 0.3) y gestiona estado mutable (como MOD-BK-02 o MOD-BK-08)
        high_risk = (instability < 0.3 and ca >= 2 and mod_id in ["MOD-BK-02", "MOD-BK-08", "MOD-FC-02"])

        metrics.append(
            CouplingMetric(
                module_id=mod_id,
                afferent_ca=ca,
                efferent_ce=ce,
                instability_factor=instability,
                high_risk_instability=high_risk,
            )
        )

    return metrics


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent.parent
    metrics = compute_coupling_metrics(repo_root)
    print(f"Métricas calculadas para {len(metrics)} módulos:")
    for m in metrics:
        flag = " [ALTO RIESGO MUTABLE]" if m.high_risk_instability else ""
        print(f"[{m.module_id}] Ca={m.afferent_ca}, Ce={m.efferent_ce}, I={m.instability_factor:.2f}{flag}")
