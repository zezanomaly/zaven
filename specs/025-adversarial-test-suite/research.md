# Research & Architectural Decisions: Suite Integral de Pruebas Adversariales

**Feature**: `025-adversarial-test-suite`  
**Date**: 2026-11-10  
**Status**: Approved  

---

## 1. Generación Estocástica y Pruebas Basadas en Propiedades (Property-Based Testing)

### Contexto y Problema
Las pruebas unitarias y de integración tradicionales utilizan casos de prueba deterministas estáticos. Los atacantes exploran el espacio de estados no previsto mediante combinaciones estocásticas de longitud, codificación, caracteres Unicode, desbordamiento y tipos de datos híbridos. Se requiere una estrategia generativa que ejecute un mínimo de 10,000 iteraciones en pruebas críticas sin introducir inestabilidad (*flakiness*).

### Decisiones Técnicas
- **Backend (Python)**: Utilizar `hypothesis` con perfil específico de configuración adversarial (`@settings(max_examples=10000, deadline=None, suppress_health_check=[HealthCheck.too_slow])`).
  - Las estrategias generativas para payloads maliciosos se centralizan en `tests/adversarial/adversarial_fixtures.py`.
  - Para JWT: Generación combinatoria de cabeceras alteradas (`alg` en lista negra, `kid` arbitrarios, `jku`/`x5u` con URLs remotas).
  - Para Catálogo e Inventario: Modelado mediante máquinas de estado `hypothesis.stateful.RuleBasedStateMachine` para evaluar secuencias aleatorias de reservas, compras, transferencias y cancelaciones.
- **Frontend (TypeScript)**: Utilizar `fast-check` integrado en Vitest (`fc.assert(fc.property(...), { numRuns: 10000 })`).
  - Generación de árboles DOM deformados, atributos con prefijos `on*`, mutaciones XML en SVG y cadenas con inyecciones `__proto__`.

### Alternativas Consideradas
- **Fuzzing puro con `AFL++` o `python-afl`**: Descartado para la suite inicial por requerir instrumentación de bajo nivel a nivel de binario C y tiempos de compilación elevados. Hypothesis provee semántica rica de reducción (*shrinking*) a caso mínimo reproducible en Python nativo.
- **Generadores aleatorios ad-hoc con `random` / `faker`**: Rechazado categóricamente; no cuentan con heurística de reducción de fallos (*shrinking*), reproducibilidad determinista vía semillas ni exploración de fronteras numéricas extremas (0, MAX_INT, NaN, surrogates Unicode).

---

## 2. Concurrencia Extrema y Verificación de Invariantes de Negocio

### Contexto y Problema
En operaciones de catálogo e inventario (Flujos 03 y 04), los riesgos principales son la sobreventa por condición de carrera (*race condition*), la corrupción del costo promedio ponderado (WAC) y la colisión de claves SKU. Se debe garantizar el principio constitucional de PostgreSQL como autoridad de integridad sin saturar las conexiones de prueba.

### Decisiones Técnicas
- **Ejecución Concurrente**: Utilizar `asyncio.gather` con grupos de 50 a 100 corrutinas concurrentes simulando solicitudes simultáneas hacia la API y la base de datos PostgreSQL real.
- **Aislamiento y Limpieza**:
  - Cada escenario adversarial genera entidades efímeras con prefijo `adv_` y UUID aleatorio.
  - La verificación de no sobreventa afirma estrictamente:
    $$\sum \text{unidades reservadas exitosas} \le \text{saldo inicial}$$
    $$\text{balance final en inventory\_levels} \ge 0$$
    $$\text{transacciones excedentes lanzan HTTP 422 o error de restricción diferida}$$
- **Inmutabilidad del Libro Mayor**: Afirmar que `audit.change_log` y `zaven.inventory_movements` no admiten `UPDATE` ni `DELETE` directos (rechazo disparado por `tg_immutable_columns`).

### Alternativas Consideradas
- **Pruebas con Mock de Base de Datos**: Rechazado por violación directa de la Constitución (Principio II). Los bloqueos de fila (`FOR UPDATE`), triggers pesimistas y restricciones diferidas al `COMMIT` solo se manifiestan en PostgreSQL 16 real.
- **Pruebas de carga pesada con Locust/k6 para invariantes de base**: Reservado para pruebas de rendimiento volumétrico; para invariantes de consistencia atómica, las pruebas unitarias concurrentes en pytest con `asyncio` y pool de psycopg3 proporcionan diagnóstico granular inmediato.

---

## 3. Confinamiento Multimedia, Formatos Híbridos y Bombas de Descompresión

### Contexto y Problema
El Flujo 02 somete a escrutinio la carga y manipulación de archivos. Conforme a la remediación de seguridad previa y la decisión ADR-0007, se fijaron límites cuantitativos estrictos:
- Ancho/alto máx.: 8192 px, resolución máx.: 32 MP (33,554,432 px).
- Peso de archivo máx.: 25 MB.
- Ratio de descompresión máx.: 100:1.
- Frames en formatos animados: máx. 300.
- Profundidad de color: máx. 16 bits/canal.

### Decisiones Técnicas
- **Corpus de Pruebas de Medios**: Crear generadores sintéticos en memoria para:
  1. *Pixel Bomb PNG*: Cabecera IHDR válida indicando 8193×8193 px o 33,000×33,000 px con carga zlib diminuta (pocos kilobytes).
  2. *Decompression Bomb GZIP/SVGZ*: Payload con ratio 105:1 diseñado para expandirse a > 2.5 GB.
  3. *Políglota PNG+HTML / GIF+JS*: Binario con cabecera gráfica válida y chunks de texto (ej. `tEXt`) que albergan `<script>alert(1)</script>`.
  4. *SSRF Redirector*: Solicitudes de ingestión remota que apuntan a `http://169.254.169.254/` (metadatos AWS) o `http://127.0.0.1:5432/`.
- **Aserción Hostil**: La suite valida que el procesador aborte la operación tempranamente antes de decodificar en memoria completa (respuesta HTTP 400 o 413, tiempo de respuesta < 200 ms, sin pico de consumo de RAM en el proceso).

---

## 4. Arquitectura de Integración Continua (CI/CD) y Gobernanza de Flujos

### Contexto y Problema
Ejecutar los 7 flujos en un único job monolítico provocaría tiempos de ejecución excesivos (> 1 hora) y dificultad para aislar fallos intermitentes. Además, la regla de negocio exige 3 corridas consecutivas limpias (0 falsos positivos) antes de marcar un flujo completado.

### Decisiones Técnicas
- **Matriz de Jobs Desacoplados**: Un archivo de workflow independiente en `.github/workflows/` por cada flujo:
  1. `.github/workflows/adversarial-01-auth.yml`
  2. `.github/workflows/adversarial-02-media.yml`
  3. `.github/workflows/adversarial-03-catalog.yml`
  4. `.github/workflows/adversarial-04-inventory.yml`
  5. `.github/workflows/adversarial-05-public-catalog.yml`
  6. `.github/workflows/adversarial-06-ratelimit.yml`
  7. `.github/workflows/adversarial-07-html-sanitizer.yml`
- **Presupuestos de Tiempo de Ejecución (SLA de CI)**:
  - Backend (Flujos 01 a 06): < 30 minutos por suite completa.
  - Frontend (Flujo 07): < 15 minutos.
- **Trazabilidad de Hallazgos (`ADVERSARIAL_FINDINGS.md`)**:
  - Cuando un test adversarial descubre un defecto real, el test DEBE fallar en CI.
  - Se genera automáticamente el reporte del hallazgo con código `SEC-XXX`, vector, impacto y pasos de reproducción mínima en `ADVERSARIAL_FINDINGS.md`.
  - La compuerta se supera únicamente cuando la remediación es implementada y el test pasa en 3 ejecuciones consecutivas.
