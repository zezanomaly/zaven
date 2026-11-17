# Quickstart: Guía de Ejecución de la Auditoría de Inmutabilidad

**Feature**: `013-audit-immutability-architecture`  
**Date**: 2026-10-30  
**Status**: Draft  
**Objective**: Proveer un flujo de validación no destructivo, verificable paso a paso, para inspeccionar los 30 módulos de ZAVEN y emitir el diagnóstico de inmutabilidad sin alterar el código ni los datos existentes.

---

## 1. Prerrequisitos

- **Entorno de Ejecución**: Terminal PowerShell o Bash en la raíz del repositorio (`D:\PROYECTOS PYTHON\ZAVEN`).
- **Python**: 3.12+ con paquetes instalados en el entorno virtual (`psycopg`, `pydantic`, `pytest`).
- **Node.js**: 20+ con dependencias de `frontend` instaladas (`npm test --prefix frontend`).
- **Base de Datos**: PostgreSQL 16 local en ejecución (o inspección de esquemas y migraciones en modo estático en `backend/db/`).

---

## 2. Escenarios de Validación y Ejecución

### Escenario 1: Inspección de Persistencia y Reglas de Base de Datos
**Objetivo**: Validar que las tablas de movimientos de inventario sean append-only y que existan disparadores de inmutabilidad en columnas históricas.

1. **Inspección de Triggers de Inmutabilidad**:
   Verificar la existencia de la función `tg_immutable_columns()` en las migraciones de esquema:
   ```powershell
   Get-ChildItem -Path backend/db/migrations -Filter *.sql | Select-String -Pattern "tg_immutable_columns"
   ```
   *Resultado Esperado*: Coincidencias en migraciones que asignan el trigger a columnas como `sku`, `created_at`, `checksum_sha256`.

2. **Verificación de Inventario Append-Only**:
   Verificar que no existan sentencias `UPDATE` sobre saldos en `inventory_levels` que omitan el libro mayor:
   ```powershell
   Get-ChildItem -Path backend/api/app -Filter *.py -Recurse | Select-String -Pattern "UPDATE\s+.*inventory_levels"
   ```
   *Resultado Esperado*: Cero sentencias `UPDATE` directo en el código de backend (toda alteración debe provenir de `inventory_movements` o triggers autorizados).

---

### Escenario 2: Inspección de Modelos Backend y Pureza Funcional
**Objetivo**: Auditar que los modelos Pydantic implementen `frozen=True` en Value Objects y que los servicios no muten parámetros por referencia.

1. **Inspección de Configuración en Pydantic (`schemas_admin.py` y `schemas_public.py`)**:
   ```powershell
   Select-String -Path backend/api/app/schemas_admin.py,backend/api/app/schemas_public.py -Pattern "frozen\s*=\s*True|extra\s*=\s*['""]forbid['""]"
   ```
   *Resultado Esperado*: Identificación de esquemas con inmutabilidad activada y esquemas pendientes de congelación.

2. **Detección de Mutación in-place en Servicios**:
   Inspeccionar métodos mutadores en los servicios de catálogo e inventario:
   ```powershell
   Select-String -Path backend/api/app/services/*.py -Pattern "\.append\(|\.extend\(|\.update\("
   ```
   *Resultado Esperado*: Catálogo de líneas donde se mutan estructuras para evaluar si son locales o afectan argumentos recibidos por referencia.

---

### Escenario 3: Inspección de Reactividad y Modo Demostración en Frontend
**Objetivo**: Comprobar el aislamiento por copia profunda en `demo-storage.ts` y métodos inmutables en tablas.

1. **Verificación de `structuredClone` en `demo-storage.ts`**:
   ```powershell
   Select-String -Path frontend/src/lib/demo-storage.ts -Pattern "structuredClone"
   ```
   *Resultado Esperado*: Uso sistemático de `structuredClone` en lecturas y escrituras de `sessionStorage`.

2. **Verificación de Transformaciones de Tabla Inmutables**:
   ```powershell
   Select-String -Path frontend/src/lib/table-controller.ts,frontend/src/scripts/*.ts -Pattern "\.sort\(|\.splice\("
   ```
   *Resultado Esperado*: Ausencia de `sort()` o `splice()` directos sobre el arreglo maestro de datos sin previa clonación (`[...data].sort()`).

---

### Escenario 4: Ejecución de Suites en Modo Lectura (No Regresión)
**Objetivo**: Certificar que las pruebas existentes pasan limpiamente sin efectos destructivos.

1. **Backend Tests (Pytest)**:
   ```powershell
   pytest backend/api/tests -m "not e2e" --maxfail=1
   ```
2. **Frontend Tests (Vitest)**:
   ```powershell
   npm test --prefix frontend -- --run
   ```
   *Resultado Esperado*: 100% de pruebas aprobadas en verde.

---

## 3. Generación del Informe Consolidado

Una vez ejecutadas las inspecciones de los 30 módulos, los resultados se compilan en:
`specs/013-audit-immutability-architecture/audit-report.md`
validando la estructura contra [audit-report.schema.json](file:///D:/PROYECTOS%20PYTHON/ZAVEN/specs/013-audit-immutability-architecture/contracts/audit-report.schema.json).
