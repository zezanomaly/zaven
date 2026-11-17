# Contract: Interfaz del Ejecutor de Auditoría de Inmutabilidad

**Feature**: `013-audit-immutability-architecture`  
**Date**: 2026-10-30  
**Status**: Draft  
**Contract Type**: CLI & Script Interface Contract

---

## 1. Propósito
Define la especificación formal para invocar y consumir los resultados de los scripts de inspección estática y dinámica no destructiva que evalúan los 30 módulos del sistema.

---

## 2. Invocación de Comandos de Inspección

### 2.1. Inspección de Base de Datos y Persistencia
- **Comando**:
  ```bash
  python backend/scripts/audit_immutability_db.py [--format json|markdown] [--output PATH]
  ```
- **Entradas**:
  - `ZAVEN_DATABASE_URL` (Variable de entorno obligatoria): Cadena de conexión PostgreSQL (rol lectura `zaven_web` o rol auditor).
  - `--format` (Opcional, Default: `json`): Formato del informe de salida.
- **Salidas**:
  - `STDOUT`: JSON conforme a `audit-report.schema.json#/properties/layer_evaluations` para la capa `DATABASE`.
  - Código de salida:
    - `0`: Inspección completada con éxito (independientemente de si hay hallazgos).
    - `1`: Error de conexión o fallo de ejecución del script.

---

### 2.2. Inspección de Backend (Python AST & Pydantic)
- **Comando**:
  ```bash
  python backend/scripts/audit_immutability_backend.py [--format json|markdown] [--output PATH]
  ```
- **Entradas**:
  - Rutas fijas auditadas:
    - `backend/api/app/*.py`
    - `backend/api/app/services/*.py`
    - `backend/api/app/routers/*.py`
- **Comportamiento**:
  - Analiza el AST de los archivos para detectar sentencias `global`, mutaciones directas sobre diccionarios o listas pasados como parámetros, y configuración de esquemas Pydantic (`frozen=True`).
- **Salidas**:
  - `STDOUT`: Lista de hallazgos `AuditFinding` detectados y métricas $Ca$, $Ce$, $I$.
  - Código de salida: `0` (éxito), `1` (error de análisis sintáctico).

---

### 2.3. Inspección de Frontend (Astro / TypeScript AST)
- **Comando**:
  ```bash
  node frontend/scripts/audit-immutability-frontend.mjs [--format json|markdown] [--output PATH]
  ```
- **Entradas**:
  - Rutas fijas auditadas:
    - `frontend/src/lib/` (5 módulos núcleo)
    - `frontend/src/scripts/` (4 controladores de pantalla)
- **Comportamiento**:
  - Detecta mutaciones in-place de arreglos (`sort()`, `splice()`), uso de `structuredClone` en `demo-storage.ts`, y presencia de manejadores de `QuotaExceededError`.
- **Salidas**:
  - `STDOUT`: Lista de hallazgos y estado de cumplimiento de frontend.
  - Código de salida: `0` (éxito), `1` (error de ejecución).

---

### 2.4. Generador de Informe Consolidado
- **Comando**:
  ```bash
  python scripts/generate_audit_report.py --spec specs/013-audit-immutability-architecture/spec.md --output specs/013-audit-immutability-architecture/audit-report.md
  ```
- **Salida**:
  - Documento Markdown consolidado estructurado con las 7 secciones obligatorias del requerimiento:
    1. Estado actual de aplicación de los principios de inmutabilidad.
    2. Evidencias encontradas en el código fuente.
    3. Componentes que cumplen y que incumplen estos principios.
    4. Riesgos técnicos y funcionales identificados.
    5. Deuda técnica asociada.
    6. Recomendaciones arquitectónicas.
    7. Plan de implementación y prioridades.
