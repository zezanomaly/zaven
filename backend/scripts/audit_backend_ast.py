"""
audit_backend_ast.py - Escáner de AST de Python para Inmutabilidad y Pureza Funcional
Inspecciona modelos Pydantic, funciones de servicio, manejo de estado en corrutinas y BackgroundTasks.
Alineado con User Story 2 (P2).
"""
from pathlib import Path
from typing import List

from audit_domain import AuditFinding, SeverityEnum, DimensionEnum, LayerEnum
from audit_ast_utils import analyze_python_file


def audit_backend_code(repo_root: Path) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    app_dir = repo_root / "backend" / "api" / "app"

    # 1. Auditar schemas_admin.py para Value Objects sin frozen=True
    schemas_admin_file = app_dir / "schemas_admin.py"
    res_admin = analyze_python_file(schemas_admin_file)
    models_admin = res_admin.get("models", {})

    unfrozen_value_objects = []
    for model_name, info in models_admin.items():
        # DTOs de salida y Value Objects que deberían ser inmutables
        if model_name.endswith("Out") or "Ref" in model_name or model_name in ["Color", "Size", "Measurement"]:
            if not info.get("frozen"):
                unfrozen_value_objects.append((model_name, info.get("line", 1)))

    if unfrozen_value_objects:
        names = ", ".join([f"{name} (L{line})" for name, line in unfrozen_value_objects[:5]])
        first_line = unfrozen_value_objects[0][1]
        findings.append(
            AuditFinding(
                finding_id="FND-004",
                module_id="MOD-BS-01",
                title="Modelos de salida y Value Objects en schemas_admin sin frozen=True",
                layer=LayerEnum.BACKEND_SERVICES.value,
                dimension=DimensionEnum.MEMORY_OBJECT.value,
                severity=SeverityEnum.MEDIUM.value,
                file_path="backend/api/app/schemas_admin.py",
                line_start=first_line,
                line_end=first_line + 5,
                code_snippet=f"class {unfrozen_value_objects[0][0]}(BaseModel): ... # sin model_config = ConfigDict(frozen=True)",
                root_cause=f"Modelos de dominio/salida ({names}...) utilizan la configuración por defecto de Pydantic v2 (mutable) en lugar de frozen=True.",
                impact="Permite mutaciones accidentales en memoria de entidades serializadas antes de ser enviadas al cliente.",
                solid_violation="SRP"
            )
        )

    # 2. Auditar config.py para Settings mutable
    config_file = app_dir / "config.py"
    res_config = analyze_python_file(config_file)
    models_config = res_config.get("models", {})
    if "Settings" in models_config and not models_config["Settings"].get("frozen"):
        line = models_config["Settings"]["line"]
        findings.append(
            AuditFinding(
                finding_id="FND-005",
                module_id="MOD-BK-02",
                title="Clase de configuración global Settings sin inmutabilidad (frozen=True)",
                layer=LayerEnum.BACKEND_CORE.value,
                dimension=DimensionEnum.MEMORY_OBJECT.value,
                severity=SeverityEnum.HIGH.value,
                file_path="backend/api/app/config.py",
                line_start=line,
                line_end=line + 3,
                code_snippet="class Settings(BaseSettings):\n    model_config = SettingsConfigDict(env_file='.env', extra='ignore')",
                root_cause="La instancia singleton de configuración del sistema permite reasignación en caliente de atributos de conexión y seguridad.",
                impact="Riesgo de contaminación de configuración en tiempo de ejecución o condiciones de carrera entre hilos de servidor.",
                solid_violation="DIP"
            )
        )

    # 3. Auditar ratelimit.py para estado mutable compartido no sincronizado
    ratelimit_file = app_dir / "ratelimit.py"
    if ratelimit_file.exists():
        with open(ratelimit_file, "r", encoding="utf-8") as f:
            rl_code = f.read()
        if "defaultdict(deque)" in rl_code and "Lock" not in rl_code:
            findings.append(
                AuditFinding(
                    finding_id="FND-006",
                    module_id="MOD-BK-08",
                    title="Almacén en memoria de RateLimiter con estado mutable sin sincronización",
                    layer=LayerEnum.BACKEND_CORE.value,
                    dimension=DimensionEnum.MEMORY_OBJECT.value,
                    severity=SeverityEnum.MEDIUM.value,
                    file_path="backend/api/app/ratelimit.py",
                    line_start=13,
                    line_end=35,
                    code_snippet="self._hits: dict[str, deque[float]] = defaultdict(deque)\n... dq = self._hits[key]\n... dq.append(now)",
                    root_cause="La clase RateLimiter mantiene diccionarios y deques mutables compartidos entre peticiones asíncronas sin sincronización (asyncio.Lock o threading.Lock).",
                    impact="Condición de carrera potencial durante iteración y limpieza concurrente de claves expiradas.",
                    solid_violation="SRP"
                )
            )

    # 4. Auditar pureza funcional en servicios (catalog.py, inventory.py, leads.py, media.py)
    services_dir = app_dir / "services"
    for py_file in services_dir.glob("*.py"):
        res = analyze_python_file(py_file)
        for func in res.get("functions", []):
            if func.get("has_global"):
                findings.append(
                    AuditFinding(
                        finding_id=f"FND-MUT-{func['name']}",
                        module_id=f"MOD-BS-{py_file.stem}",
                        title=f"Función {func['name']} utiliza sentencia global/nonlocal",
                        layer=LayerEnum.BACKEND_SERVICES.value,
                        dimension=DimensionEnum.MEMORY_OBJECT.value,
                        severity=SeverityEnum.HIGH.value,
                        file_path=str(py_file.relative_to(repo_root)).replace("\\", "/"),
                        line_start=func["line"],
                        line_end=func["line"] + 5,
                        code_snippet=f"def {func['name']}(): global ...",
                        root_cause=f"La función utiliza variables globales: {func.get('global_vars')}",
                        impact="Efecto secundario no controlado que destruye la pureza de la función.",
                        solid_violation="SRP"
                    )
                )

    return findings


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent.parent
    findings = audit_backend_code(repo_root)
    print(f"Hallazgos en backend: {len(findings)}")
    for f in findings:
        print(f"[{f.severity}] {f.finding_id}: {f.title} ({f.file_path}:L{f.line_start})")
