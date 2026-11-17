# Data Model: Modelo de Entidades de la Auditoría de Inmutabilidad

**Feature**: `013-audit-immutability-architecture`  
**Date**: 2026-10-30  
**Status**: Draft  
**Objective**: Modelar las estructuras de datos, relaciones, validaciones y máquinas de estado para el diagnóstico de inmutabilidad, matriz de hallazgos y plan de remediación en ZAVEN.

---

## 1. Diagrama de Relaciones de Entidades

```mermaid
erDiagram
    AuditableModule ||--o{ AuditFinding : "contiene"
    LayerEvaluation ||--|{ AuditableModule : "agrupa"
    AuditFinding ||--o| RemediationAction : "genera"
    AuditableModule ||--|| CouplingMetric : "evalúa"

    AuditableModule {
        string module_id PK
        string relative_path
        string layer
        string category
        int total_loc
        boolean inspected
    }

    AuditFinding {
        string finding_id PK
        string module_id FK
        string title
        string layer
        string dimension
        string severity
        string file_path
        int line_start
        int line_end
        string code_snippet
        string root_cause
        string impact
        string solid_violation
    }

    LayerEvaluation {
        string layer_id PK
        string layer_name
        int modules_audited
        int total_modules
        float compliance_percentage
        string compliance_level
        string[] strengths
        string[] weaknesses
        string solid_impact
    }

    RemediationAction {
        string action_id PK
        string finding_id FK
        string phase
        string target_component
        string technique
        string estimated_effort
        string regression_risk
        string test_strategy
        string status
    }

    CouplingMetric {
        string module_id PK
        int afferent_ca
        int efferent_ce
        float instability_factor
        boolean high_risk_instability
    }
```

---

## 2. Definición Detallada de Entidades

### 2.1. `AuditableModule` (Módulo Auditable)
Representa una unidad atómica de inspección dentro del inventario formal de 30 módulos del sistema.

- **Campos**:
  - `module_id` (string, PK): Identificador normalizado (ej. `mod-backend-db-pool`, `mod-frontend-table-controller`).
  - `relative_path` (string, Obligatorio): Ruta relativa al espacio de trabajo (ej. `backend/api/app/db.py`).
  - `layer` (enum, Obligatorio): Capa a la que pertenece:
    - `DATABASE` (Base de Datos y Persistencia)
    - `BACKEND_CORE` (Backend Núcleo y Conexión)
    - `BACKEND_SERVICES` (Backend Servicios y Esquemas)
    - `BACKEND_ROUTERS` (Backend Enrutadores)
    - `FRONTEND_CORE` (Frontend Núcleo y Estado)
    - `FRONTEND_SCRIPTS` (Frontend Controladores de Pantalla)
  - `category` (string, Obligatorio): Categoría funcional (ej. `Pool Management`, `Catalog Service`, `Demo Persistence`).
  - `total_loc` (int, Obligatorio): Número de líneas de código fuente ejecutables.
  - `inspected` (boolean, Obligatorio, Default: `false`): Bandera que certifica si el módulo ya fue evaluado.

- **Reglas de Validación**:
  - `relative_path` debe existir en el repositorio.
  - La sumatoria de módulos por capa debe coincidir exactamente con el denominador de 30 módulos definido en la especificación.

---

### 2.2. `AuditFinding` (Hallazgo de Auditoría)
Representa una deficiencia, violación o vulnerabilidad de inmutabilidad identificada en el código fuente.

- **Campos**:
  - `finding_id` (string, PK): Identificador único correlativo con prefijo `FND-` (ej. `FND-001`, `FND-012`).
  - `module_id` (string, FK, Obligatorio): Módulo de origen asociado.
  - `title` (string, Obligatorio, Máx: 150 caracteres): Título sintético del hallazgo.
  - `layer` (enum, Obligatorio): `DATABASE`, `BACKEND`, `FRONTEND`, `API`, `BUSINESS_RULES`.
  - `dimension` (enum, Obligatorio):
    - `MEMORY_OBJECT`: Inmutabilidad de objetos o referencias en memoria.
    - `REACTIVE_STATE`: Inmutabilidad de estructuras y flujos en el cliente.
    - `HISTORICAL_RECORD`: Preservación de registros históricos y auditoría.
    - `TRANSACTIONAL_CONTROL`: Aislamiento, bloqueos de concurrencia y atomicidad en base de datos.
  - `severity` (enum, Obligatorio):
    - `CRITICAL`: Riesgo inminente de corrupción, fraude contable o pérdida irreversible de datos.
    - `HIGH`: Vulnerabilidad o condición de carrera en concurrencia sin salvaguardas.
    - `MEDIUM`: Deuda técnica, acoplamiento mutable o mala práctica de mantenimiento.
    - `LOW`: Oportunidad de optimización defensiva o estilo de codificación.
  - `file_path` (string, Obligatorio): Ruta exacta del archivo con la evidencia.
  - `line_start` (int, Obligatorio): Línea de inicio del bloque de código afectado.
  - `line_end` (int, Obligatorio): Línea de fin del bloque de código afectado.
  - `code_snippet` (string, Obligatorio): Fragmento literal de código o consulta SQL que prueba la desviación.
  - `root_cause` (string, Obligatorio): Análisis técnico de la causa raíz de la mutabilidad indebida.
  - `impact` (string, Obligatorio): Impacto técnico y funcional potencial.
  - `solid_violation` (string, Opcional): Principio SOLID vulnerado (ej. `SRP`, `DIP`).

- **Reglas de Validación**:
  - Todo hallazgo clasificado como `CRITICAL` o `HIGH` debe contar obligatoriamente con `code_snippet` no vacío y líneas de código exactas.

---

### 2.3. `LayerEvaluation` (Evaluación de Capa Arquitectónica)
Consolida el diagnóstico y métricas de cumplimiento de los principios de inmutabilidad por cada capa arquitectónica.

- **Campos**:
  - `layer_id` (string, PK): Identificador de la capa (`LAYER_DB`, `LAYER_BACKEND`, `LAYER_FRONTEND`, `LAYER_API`).
  - `layer_name` (string, Obligatorio): Nombre descriptivo de la capa.
  - `modules_audited` (int, Obligatorio): Módulos efectivamente inspeccionados.
  - `total_modules` (int, Obligatorio): Denominador total asignado a la capa.
  - `compliance_percentage` (float, Obligatorio, Rango: 0.0 - 100.0): Porcentaje de adherencia a inmutabilidad.
  - `compliance_level` (enum, Obligatorio):
    - `ALTO`: ≥ 90% de cumplimiento, cero hallazgos Críticos.
    - `PARCIAL`: 70% - 89% de cumplimiento, cero hallazgos Críticos.
    - `DEFICIENTE`: 50% - 69% de cumplimiento o presencia de hallazgos Críticos.
    - `NULO`: < 50% de cumplimiento.
  - `strengths` (array de strings, Obligatorio): Fortalezas y patrones inmutables ejemplares detectados.
  - `weaknesses` (array de strings, Obligatorio): Debilidades y vectores de riesgo identificados.
  - `solid_impact` (string, Obligatorio): Evaluación de la cohesión, acoplamiento y testeabilidad en la capa.

---

### 2.4. `RemediationAction` (Acción de Remediación)
Representa una tarea de refactorización o mejora técnica recomendada para resolver uno o más hallazgos.

- **Campos**:
  - `action_id` (string, PK): Identificador único con prefijo `ACT-` (ej. `ACT-001`).
  - `finding_id` (string, FK, Obligatorio): Hallazgo asociado que subsana.
  - `phase` (enum, Obligatorio):
    - `INMEDIATA` (Fase 1: Hallazgos Críticos de persistencia y concurrencia).
    - `CORTO_PLAZO` (Fase 2: Hallazgos Altos de modelos backend y aislamiento en demo).
    - `MEDIANO_PLAZO` (Fase 3: Optimización Media/Baja y métricas de acoplamiento).
  - `target_component` (string, Obligatorio): Archivo o módulo a refactorizar.
  - `technique` (string, Obligatorio): Técnica arquitectónica prescrita (ej. `Pydantic frozen=True`, `structuredClone()`, `PostgreSQL BEFORE UPDATE trigger`, `Adapter Pattern`).
  - `estimated_effort` (enum, Obligatorio): `S` (< 2 horas), `M` (2-4 horas), `L` (1-2 días), `XL` (> 2 días).
  - `regression_risk` (enum, Obligatorio): `BAJO`, `MEDIO`, `ALTO`.
  - `test_strategy` (string, Obligatorio): Metodología de prueba requerida para validar la no regresión (ej. `Prueba unitaria aislada`, `Prueba de concurrencia psycopg`, `Vitest reactivo`).
  - `status` (enum, Obligatorio, Default: `PROPUESTA`): `PROPUESTA`, `PLANIFICADA`, `EN_PROGRESO`, `COMPLETADA`.

---

### 2.5. `CouplingMetric` (Métrica de Acoplamiento y Resonancia)
Cuantifica la estabilidad y acoplamiento estructural para evaluar el riesgo de efectos secundarios por estado mutable.

- **Campos**:
  - `module_id` (string, PK, FK): Módulo evaluado.
  - `afferent_ca` (int, Obligatorio, Min: 0): Dependencias entrantes (cuántos módulos dependen de este).
  - `efferent_ce` (int, Obligatorio, Min: 0): Dependencias salientes (de cuántos módulos depende este).
  - `instability_factor` (float, Obligatorio, Rango: 0.0 - 1.0):
    $$I = \frac{Ce}{Ca + Ce}$$ (Si $Ca + Ce = 0$, $I = 0$).
  - `high_risk_instability` (boolean, Obligatorio): `true` si el módulo tiene $I < 0.3$ (alta estabilidad) pero contiene o expone estado mutable interno.

---

## 3. Máquina de Estados: Ciclo de Vida del Hallazgo

```mermaid
stateDiagram-v2
    [*] --> Identificado: Inspección estática o dinámica
    Identificado --> Evaluado: Clasificación de severidad y causa raíz
    Evaluado --> RemediacionPropuesta: Formulación de acción en roadmap
    RemediacionPropuesta --> EnVerificacion: Ejecución de refactorización y pruebas
    EnVerificacion --> Resuelto: Cero regresiones y verificación empírica aprobada
    EnVerificacion --> Evaluado: Falla en pruebas de no regresión
    Resuelto --> [*]
```

---

## 4. Matriz de Mapeo de Denominador (30 Módulos Formales)

| ID Módulo | Capa | Ruta Relativa | Propósito en Inmutabilidad |
|:---|:---|:---|:---|
| `MOD-DB-01` | `DATABASE` | `backend/db/migrations/` | Migraciones DDL, restricciones CHECK, claves foráneas |
| `MOD-DB-02` | `DATABASE` | Esquema `zaven` | Tablas de inventario, catálogo, triggers de publicación |
| `MOD-DB-03` | `DATABASE` | Esquema `audit` | Tablas `change_log`, auditoría append-only |
| `MOD-DB-04` | `DATABASE` | Conectores / Roles DB | Triggers `tg_immutable_columns`, roles `zaven_web` / `zaven_admin` |
| `MOD-BK-01` | `BACKEND_CORE` | `backend/api/app/main.py` | Configuración de app, middlewares, ciclo de vida |
| `MOD-BK-02` | `BACKEND_CORE` | `backend/api/app/config.py` | Variables de configuración inmutables, pydantic-settings |
| `MOD-BK-03` | `BACKEND_CORE` | `backend/api/app/db.py` | Adaptador de pool `psycopg_pool`, límites de concurrencia |
| `MOD-BK-04` | `BACKEND_CORE` | `backend/api/app/errors.py` | Excepciones estructuradas inmutables `ApiError` |
| `MOD-BK-05` | `BACKEND_CORE` | `backend/api/app/oauth.py` | Flujos criptográficos OIDC PKCE S256, tokens |
| `MOD-BK-06` | `BACKEND_CORE` | `backend/api/app/security.py` | Hashing, cookies de sesión seguras |
| `MOD-BK-07` | `BACKEND_CORE` | `backend/api/app/sqlutil.py` | Composición segura de consultas SQL |
| `MOD-BK-08` | `BACKEND_CORE` | `backend/api/app/ratelimit.py` | Estado de limitación de tasa, memoria compartida |
| `MOD-BS-01` | `BACKEND_SERVICES` | `backend/api/app/schemas_admin.py` | Modelos Pydantic administrativos (`frozen=True`, DTOs) |
| `MOD-BS-02` | `BACKEND_SERVICES` | `backend/api/app/schemas_public.py` | Modelos Pydantic públicos (`extra="forbid"`) |
| `MOD-BS-03` | `BACKEND_SERVICES` | `backend/api/app/services/catalog.py` | Funciones de catálogo, pureza, efectos secundarios |
| `MOD-BS-04` | `BACKEND_SERVICES` | `backend/api/app/services/inventory.py` | Movimientos append-only, bloqueos de existencias |
| `MOD-BS-05` | `BACKEND_SERVICES` | `backend/api/app/services/media.py` | Adaptador Cloudinary, streaming binario confinado |
| `MOD-BS-06` | `BACKEND_SERVICES` | `backend/api/app/services/leads.py` | Captación y anonimización Ley 1581 |
| `MOD-BR-01` | `BACKEND_ROUTERS` | `backend/api/app/routers/public.py` | Enrutamiento público, serialización segura |
| `MOD-BR-02` | `BACKEND_ROUTERS` | `backend/api/app/routers/admin.py` | Enrutamiento administrativo, transacciones commit |
| `MOD-BR-03` | `BACKEND_ROUTERS` | `backend/api/app/routers/auth.py` | Enrutamiento de autenticación, sesiones |
| `MOD-FC-01` | `FRONTEND_CORE` | `frontend/src/lib/api.ts` | Cliente HTTP, inmutabilidad de respuestas |
| `MOD-FC-02` | `FRONTEND_CORE` | `frontend/src/lib/demo-storage.ts` | Clonación profunda `structuredClone`, sessionStorage |
| `MOD-FC-03` | `FRONTEND_CORE` | `frontend/src/lib/table-controller.ts` | Controladores de tabla inmutables, no mutación in-place |
| `MOD-FC-04` | `FRONTEND_CORE` | `frontend/src/lib/session.ts` | Estado de sesión en cliente, inmutabilidad |
| `MOD-FC-05` | `FRONTEND_CORE` | `frontend/src/lib/theme.ts` | Gestión de tema visual `data-theme` |
| `MOD-FS-01` | `FRONTEND_SCRIPTS` | `frontend/src/scripts/inventory.ts` | Script de interfaz de inventario |
| `MOD-FS-02` | `FRONTEND_SCRIPTS` | `frontend/src/scripts/products.ts` | Script de interfaz de catálogo de productos |
| `MOD-FS-03` | `FRONTEND_SCRIPTS` | `frontend/src/scripts/product-detail.ts` | Script de edición y ficha técnica |
| `MOD-FS-04` | `FRONTEND_SCRIPTS` | `frontend/src/scripts/audit.ts` | Script de visualización del log de auditoría |
