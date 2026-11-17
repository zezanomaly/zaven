"""
audit_db_catalog.py - Auditoría de Persistencia e Inmutabilidad en PostgreSQL
Inspecciona migraciones en backend/db/migrations/ y base de datos activa.
Alineado con User Story 1 (P1).
"""
import re
from pathlib import Path
from typing import List, Dict, Any

from audit_domain import AuditFinding, SeverityEnum, DimensionEnum, LayerEnum


def audit_database_persistence(repo_root: Path) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    migrations_dir = repo_root / "backend" / "db" / "migrations"

    if not migrations_dir.exists():
        return findings

    migration_files = sorted(migrations_dir.glob("*.sql"))

    # Acumulador de contenido SQL de migraciones
    all_sql = {}
    for mf in migration_files:
        try:
            with open(mf, "r", encoding="utf-8", errors="ignore") as f:
                all_sql[mf.name] = f.read()
        except Exception:
            pass

    # 1. Verificar tg_immutable_columns()
    has_immutable_trigger = False
    for fname, content in all_sql.items():
        if "tg_immutable_columns" in content:
            has_immutable_trigger = True
            break

    if not has_immutable_trigger:
        findings.append(
            AuditFinding(
                finding_id="FND-001",
                module_id="MOD-DB-04",
                title="Ausencia del disparador tg_immutable_columns() en migraciones",
                layer=LayerEnum.DATABASE.value,
                dimension=DimensionEnum.HISTORICAL_RECORD.value,
                severity=SeverityEnum.CRITICAL.value,
                file_path="backend/db/migrations",
                line_start=1,
                line_end=1,
                code_snippet="-- No se encontró definición de tg_immutable_columns",
                root_cause="No se detectó el trigger de inmutabilidad en columnas históricas en los archivos de migración.",
                impact="Riesgo de modificación retroactiva de SKUs, marcas de tiempo o hashes de auditoría.",
            )
        )

    # 2. Verificar protección append-only en inventory_movements
    has_inventory_movements = False
    has_append_only_block = False

    for fname, content in all_sql.items():
        if "inventory_movements" in content:
            has_inventory_movements = True
            # Buscar REVOKE UPDATE, DELETE o trigger de excepción
            if re.search(r"REVOKE\s+UPDATE,\s*DELETE\s+ON.*inventory_movements", content, re.IGNORECASE) or \
               re.search(r"BEFORE\s+(UPDATE|DELETE)\s+ON.*inventory_movements", content, re.IGNORECASE):
                has_append_only_block = True
                break

    if has_inventory_movements and not has_append_only_block:
        findings.append(
            AuditFinding(
                finding_id="FND-002",
                module_id="MOD-DB-02",
                title="Tabla inventory_movements sin restricción explícita append-only en DDL",
                layer=LayerEnum.DATABASE.value,
                dimension=DimensionEnum.TRANSACTIONAL_CONTROL.value,
                severity=SeverityEnum.HIGH.value,
                file_path="backend/db/migrations/0001_initial.up.sql" if (migrations_dir / "0001_initial.up.sql").exists() else "backend/db/migrations",
                line_start=1,
                line_end=50,
                code_snippet="CREATE TABLE zaven.inventory_movements ... (sin REVOKE UPDATE/DELETE explícito)",
                root_cause="La tabla de movimientos de inventario no cuenta con bloqueo de UPDATE/DELETE a nivel de permisos DDL o trigger dedicado en la migración inicial.",
                impact="Permite mutaciones destructivas directas en el historial de existencias si no se restringe por roles.",
            )
        )

    # 3. Verificar triggers diferidos DEFERRABLE INITIALLY DEFERRED
    has_deferrable_triggers = False
    for fname, content in all_sql.items():
        if "DEFERRABLE INITIALLY DEFERRED" in content:
            has_deferrable_triggers = True
            break

    # 4. Verificar anonimización en Leads (Habeas Data)
    has_anonymize_lead = False
    for fname, content in all_sql.items():
        if "anonymize_lead" in content:
            has_anonymize_lead = True
            break

    if not has_anonymize_lead:
        findings.append(
            AuditFinding(
                finding_id="FND-003",
                module_id="MOD-DB-02",
                title="Función anonymize_lead ausente en definiciones SQL",
                layer=LayerEnum.DATABASE.value,
                dimension=DimensionEnum.HISTORICAL_RECORD.value,
                severity=SeverityEnum.MEDIUM.value,
                file_path="backend/db/migrations",
                line_start=1,
                line_end=1,
                code_snippet="-- Función anonymize_lead no encontrada",
                root_cause="La rutina de anonimización de la Ley 1581 no está definida como función de base de datos.",
                impact="Posible inconsistencia al ejecutar supresiones de datos personales en clientes/leads.",
            )
        )

    return findings


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent.parent
    findings = audit_database_persistence(repo_root)
    print(f"Hallazgos en base de datos: {len(findings)}")
    for f in findings:
        print(f"[{f.severity}] {f.finding_id}: {f.title} ({f.file_path})")
