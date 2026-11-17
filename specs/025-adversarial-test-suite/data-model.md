# Data Model & Verification Entities: Suite Integral de Pruebas Adversariales

**Feature**: `025-adversarial-test-suite`  
**Date**: 2026-11-10  
**Status**: Approved  

---

## 1. Entidades del Programa de Pruebas Hostiles

A diferencia de módulos de datos transaccionales de negocio, las entidades de esta suite modelan los artefactos de verificación, la trazabilidad de hallazgos de seguridad y los contratos de ejecución en integración continua.

```mermaid
erDiagram
    FLOW ||--o{ TEST_CASE : contains
    TEST_CASE ||--o{ EXECUTION_RUN : executes
    TEST_CASE ||--o{ ADVERSARIAL_FINDING : discovers
    EXECUTION_RUN ||--o{ CI_RUN_ARTIFACT : generates
```

---

## 2. Definición Estructurada de Entidades

### 2.1 `AdversarialFinding` (Hallazgo de Seguridad en Bitácora)
Representa una debilidad, anomalía o vulnerabilidad detectada de forma empírica por una prueba hostil. Estructura persistida en `ADVERSARIAL_FINDINGS.md`.

| Campo | Tipo | Requerido | Descripción | Reglas de Validación |
|---|---|---|---|---|
| `id` | `string` | Sí | Identificador formal del hallazgo | Formato `SEC-[0-9]{3}` (ej. `SEC-001`) |
| `flow_id` | `string` | Sí | Flujo crítico donde se manifestó | Valor en (`01-auth`, `02-media`, `03-catalog`, `04-inventory`, `05-public-catalog`, `06-ratelimit`, `07-html-sanitizer`) |
| `title` | `string` | Sí | Título descriptivo conciso | Longitud máxima 100 caracteres |
| `severity` | `enum` | Sí | Nivel de severidad técnica | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| `vector` | `string` | Sí | Mecanismo o payload hostil | Ej. `Token firmado con HS256 usando clave pública RS256` |
| `discovered_at` | `date` | Sí | Fecha de descubrimiento | Formato ISO 8601 (`YYYY-MM-DD`) |
| `test_location` | `string` | Sí | Ruta y línea de la prueba que falló | Formato `tests/adversarial/...:linea` |
| `impact` | `string` | Sí | Consecuencia operativa y de negocio | Explicación del riesgo real si se explota |
| `mitigation` | `string` | Sí | Solución técnica propuesta | Parche o validación requerida |
| `fix_pr` | `string` | No | Enlace o referencia a PR de fix | Ej. `#1234` |
| `verified_at` | `date` | No | Fecha de verificación de la solución | Formato ISO 8601 |
| `status` | `enum` | Sí | Estado del ciclo de vida | `OPEN`, `IN_REMEDIATION`, `VERIFYING`, `CLOSED` |

### 2.2 `AdversarialTestCase` (Caso de Prueba Hostil)
Define la especificación formal de un escenario de ataque automatizado.

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `case_id` | `string` | Sí | Código único de caso (ej. `ADV-01-ALGO-CONFUSION`) |
| `flow_id` | `string` | Sí | Flujo asignado (`01` a `07`) |
| `name` | `string` | Sí | Nombre del test (ej. `test_rejects_algorithm_none_and_mismatch`) |
| `target_endpoint` | `string` | Sí | Endpoint HTTP o función bajo ataque |
| `attack_type` | `string` | Sí | Vector hostil (`KeyConfusion`, `PixelBomb`, `OversellingRace`, `mXSS`) |
| `iterations` | `integer` | Sí | Número de ejemplos generados (mínimo 10,000 en pruebas generativas) |
| `allowed_status` | `list[int]` | Sí | Códigos HTTP válidos esperados (`200, 400, 401, 403, 413, 422, 429`), nunca `500` |
| `invariants` | `list[string]` | Sí | Reglas de invariancia que deben sostenerse tras el ataque |

### 2.3 `CIExecutionRun` (Corrida de Verificación en CI)
Registra el resultado de ejecución en el pipeline para certificar la estabilidad de 3 corridas consecutivas.

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `run_id` | `uuid` | Sí | Identificador de ejecución |
| `flow_id` | `string` | Sí | Flujo ejecutado |
| `run_index` | `integer` | Sí | Índice de pasada consecutiva (1, 2 o 3) |
| `total_tests` | `integer` | Sí | Total de pruebas ejecutadas |
| `passed` | `integer` | Sí | Total de pruebas aprobadas |
| `failed` | `integer` | Sí | Total de fallos (debe ser 0 para aprobar la compuerta) |
| `duration_sec` | `float` | Sí | Tiempo total (límite < 1800s en backend, < 900s en frontend) |
| `random_seed` | `integer` | No | Semilla estocástica de Hypothesis/fast-check |
| `status` | `enum` | Sí | `SUCCESS`, `FAILURE` |

---

## 3. Matriz de Estados del Programa Adversarial

```mermaid
stateDiagram-v2
    [*] --> PendingSpecification : Inicial
    PendingSpecification --> ReadyForExecution : Compuerta de Requisitos Aprobada
    ReadyForExecution --> ExecutingFlow : Inicia Flujo N (01 a 07)
    ExecutingFlow --> DefectDiscovered : Test Falla (Hallazgo Real)
    DefectDiscovered --> OpenFinding : Registra SEC-XXX en ADVERSARIAL_FINDINGS.md
    OpenFinding --> RemediationPlanned : Triage y Asignación de Fix
    RemediationPlanned --> ExecutingFlow : Fix Aplicado (Forward-Fix)
    ExecutingFlow --> VerifyingStability : Tests Pasan en Verde (Run 1)
    VerifyingStability --> VerifyingStability : Run 2 Aprobado (0 Falsos Positivos)
    VerifyingStability --> FlowCompleted : Run 3 Aprobado Consecutivamente
    FlowCompleted --> ExecutingFlow : Siguiente Flujo (N + 1)
    FlowCompleted --> SuiteComplete : Flujo 07 Finalizado
    SuiteComplete --> [*]
```
