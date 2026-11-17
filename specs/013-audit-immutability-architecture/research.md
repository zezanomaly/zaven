# Research & Architectural Analysis: Inmutabilidad Integral ZAVEN

**Feature**: `013-audit-immutability-architecture`  
**Date**: 2026-10-30  
**Status**: Completed  
**Objective**: Establecer las bases técnicas, metodológicas y herramientas de inspección estática/dinámica para auditar el cumplimiento de los principios de inmutabilidad en el 100% de los 30 módulos identificados en ZAVEN.

---

## 1. Detección de Mutabilidad y Pureza en Backend (Python / FastAPI / Pydantic v2)

### Contexto y Problema
En Python, los tipos compuestos estándar (`dict`, `list`, `set`, objetos de clase estándar) se transmiten por referencia. La mutación accidental *in-place* dentro de funciones de servicio o enrutadores genera efectos secundarios imperceptibles que rompen la reproducibilidad y corrompen el estado entre peticiones concurrentes en FastAPI.

### Decisiones de Investigación

1. **Inspección de Inmutabilidad en Modelos Pydantic v2**:
   - **Decisión**: Auditar la configuración de modelos en `schemas_admin.py` y `schemas_public.py` verificando la presencia de `model_config = ConfigDict(frozen=True, extra="forbid")` para Value Objects, entidades de solo lectura y contextos de seguridad.
   - **Fundamento**: Pydantic v2 optimizado en Rust (`pydantic-core`) aplica `frozen=True` lanzando `ValidationError` inmediato ante cualquier intento de asignación de atributos (`__setattr__`), garantizando inmutabilidad a nivel de instancia sin sobrecosto de ejecución.
   - **Alternativas descartadas**:
     - *Python `@dataclass(frozen=True)` puro*: Descartado para contratos de API porque carece de validación de esquemas HTTP, coerción y serialización JSON nativa de FastAPI.
     - *`MappingProxyType` manual*: Descartado por ser verboso y no integrarse transparentemente con el ciclo de vida de FastAPI.

2. **Criterios y Métricas de Pureza Funcional**:
   - **Decisión**: Para certificar que una función de servicio en `backend/api/app/services/` es pura, debe satisfacer simultáneamente 4 reglas determinísticas verificables mediante análisis estático de AST (módulo `ast` de Python):
     1. **Cero mutación de estado global/módulo**: Prohibición estricta de sentencias `global` o `nonlocal`, y de asignaciones a variables definidas fuera del alcance léxico de la función.
     2. **Cero I/O sin inyección explícita**: Prohibido invocar llamadas de red, disco o base de datos directas si no son provistas a través del mecanismo de dependencias (`db: Database` inyectado).
     3. **No mutación *in-place* de argumentos**: Prohibido invocar métodos mutadores sobre parámetros recibidos (`.append()`, `.extend()`, `.pop()`, `.update()`, `del obj[k]`, `obj[k] = v`).
     4. **Retorno de nueva estructura**: Toda transformación debe producir una nueva instancia o copia profunda (`copy.deepcopy()` o derivación inmutable).
   - **Alternativas descartadas**:
     - *Aserciones dinámicas en tiempo de ejecución con proxies*: Descartadas para producción por penalización de rendimiento en CPU.

3. **Aislamiento en Corrutinas y Tareas en Segundo Plano (`BackgroundTasks`)**:
   - **Decisión**: Auditar que las `BackgroundTasks` no reciban referencias a conexiones transaccionales abiertas (`conn`) ni a diccionarios de estado de la petición, sino identificadores primitivos inmutables (`lead_id: UUID`, `audit_id: int`) para que la tarea abra su propia sesión de base de datos aislada.
   - **Fundamento**: Las tareas en segundo plano se ejecutan después de que la respuesta HTTP ha sido enviada; reutilizar conexiones cerradas o mutar objetos del ciclo de vida de la petición genera excepciones `InterfaceError` o condiciones de carrera silenciosas.

---

## 2. Inmutabilidad y Persistencia en Motor PostgreSQL 16

### Contexto y Problema
La inmutabilidad a nivel de base de datos es la última y más confiable línea de defensa del sistema (Principio I de la Constitución de ZAVEN). Si la base de datos permite un `UPDATE` destructivo sobre saldos o registros de auditoría, las capas superiores pierden toda capacidad de garantizar la verdad contable.

### Decisiones de Investigación

1. **Mecanismo para Tablas *Append-Only* (Libro Mayor de Inventario)**:
   - **Decisión**: Verificar que las tablas de movimientos contables y de existencias (`inventory_movements`) implementen doble barrera:
     - *Barrera 1 (Permisos)*: Sentencias `REVOKE UPDATE, DELETE ON TABLE zaven.inventory_movements FROM zaven_web, zaven_admin`.
     - *Barrera 2 (Triggers de Motor)*: Disparador `BEFORE UPDATE OR DELETE` que ejecute una función de excepción `RAISE EXCEPTION 'Tabla zaven.inventory_movements es append-only: modificaciones y borrados prohibidos' USING ERRCODE = 'ZAV01'`.
   - **Fundamento**: Garantiza integridad absoluta incluso frente a conexiones directas por consola de administración o superusuarios inadvertidos.

2. **Inmutabilidad de Columnas de Identificación y Auditoría**:
   - **Decisión**: Auditar la función `tg_immutable_columns()` en PostgreSQL para confirmar que bloquee la alteración de `id`, `public_id`, `created_at`, `sku`, `checksum_sha256` y `actor` en todas las tablas transaccionales.
   - **Alternativas descartadas**:
     - *Restricciones CHECK dinámicas*: No soportadas por PostgreSQL para comparar `OLD` vs `NEW` (solo los triggers tienen acceso a ambas tuplas).

3. **Atomicidad Transaccional y Restricciones Diferidas (`DEFERRABLE INITIALLY DEFERRED`)**:
   - **Decisión**: Auditar que las transacciones compuestas de publicación de productos utilicen bloques `async with db.admin(...)` en FastAPI capturando excepciones al `COMMIT`, garantizando que cualquier violación diferida de integridad active un rollback total atómico y retorne HTTP `422 Unprocessable Entity` sin estados intermedios.

4. **Coexistencia entre Inmutabilidad y Ley 1581 de 2012 (Habeas Data)**:
   - **Decisión**: Validar que la función `anonymize_lead(public_id)` reemplace nombres, teléfonos y correos por digests SHA-256 irreversibles o valores redactados (`ANONYMIZED`), manteniendo intacto el identificador de fila, las marcas de tiempo y el registro probatorio en `audit.change_log`.
   - **Fundamento**: Cumple simultáneamente con el derecho a la supresión del titular y con el deber legal de conservar la prueba de trazabilidad y consentimiento.

---

## 3. Estado Reactivo e Inmutabilidad en Frontend (Astro 5 + TypeScript)

### Contexto y Problema
En aplicaciones web basadas en TypeScript sin frameworks reactivos pesados (como la arquitectura ligera de Astro con TypeScript nativo), el estado suele almacenarse en objetos o variables en memoria en scripts de cliente (`frontend/src/scripts/`). La mutación directa de propiedades de objetos compartidos entre controladores de tabla y modales provoca colisiones visuales y estados desincronizados.

### Decisiones de Investigación

1. **Transformaciones Inmutables en Controladores de Tablas (`table-controller.ts`)**:
   - **Decisión**: Auditar que todas las operaciones de filtrado, ordenamiento, inserción y actualización operen sobre copias inmutables utilizando la sintaxis de propagación (`...`), métodos de ordenamiento no destructivos (`toSorted()`, `toReversed()` de ES2023) y `map`/`filter`.
   - **Fundamento**: Previene la alteración destructiva del arreglo maestro recibido de la API, permitiendo restablecer filtros instantáneamente sin reconsultar al servidor.

2. **Aislamiento Profundo en Modo Demostración (`demo-storage.ts`)**:
   - **Decisión**: Verificar que `demo-storage.ts` utilice `structuredClone()` nativo de JavaScript tanto al almacenar datos en `sessionStorage` como al recuperarlos para entregarlos a los controladores.
   - **Fundamento**: Si `demo-storage` devolviera referencias directas a objetos en memoria, la edición en un formulario mutaría el almacén antes de que el usuario pulse "Guardar", falseando el comportamiento de una base de datos real.

3. **Manejo de Desbordamiento de Cuota (`QuotaExceededError`)**:
   - **Decisión**: Auditar la captura explícita de `QuotaExceededError` en las operaciones de escritura en `sessionStorage`, verificando la existencia de una política de poda de datos antiguos (LRU) o advertencia al usuario sin romper el flujo de la interfaz.

4. **Cancelación de Condiciones de Carrera en UI**:
   - **Decisión**: Auditar el uso de `AbortController` o tokens de secuencia de petición (*request sequence IDs*) en llamadas asíncronas de filtrado o paginación rápida para ignorar respuestas de red obsoletas que lleguen fuera de orden.

---

## 4. Métricas de Acoplamiento y Principios SOLID ($Ce, Ca, I$)

### Contexto y Problema
El acoplamiento estrecho entre módulos mediante estado mutable compartido viola el Principio de Responsabilidad Única (SRP) y el Principio de Inversión de Dependencias (DIP). Es necesario cuantificar el riesgo estructural mediante métricas reconocidas de ingeniería de software.

### Decisiones de Investigación

1. **Definición y Cálculo de Métricas**:
   - **Acoplamiento Aferente ($Ca$)**: Número de módulos externos que dependen de este módulo. Un $Ca$ alto indica que el módulo es muy utilizado; si contiene estado mutable, cualquier cambio genera un impacto expansivo.
   - **Acoplamiento Eferente ($Ce$)**: Número de módulos externos de los que depende este módulo. Un $Ce$ alto indica que el módulo es vulnerable a cambios externos.
   - **Factor de Inestabilidad ($I$)**:
     $$I = \frac{Ce}{Ca + Ce}$$
     - $I = 0$: Módulo máximamente estable (muy dependido, no depende de nadie; debe ser estrictamente inmutable).
     - $I = 1$: Módulo máximamente inestable (depende de muchos, nadie depende de él; tolera mutabilidad local si está encapsulada).
   - **Métrica de Resonancia de Estado Mutable**: Un módulo con $I < 0.3$ (alta estabilidad) que expone estado mutable constituye una violación arquitectónica crítica.

2. **Patrón Adapter / Anti-Corruption Layer para Librerías Externas**:
   - **Decisión**: Auditar que SDKs externos (ej. SDK de Cloudinary, drivers de streaming) estén confinados detrás de interfaces de adaptación inmutables en `backend/api/app/services/media.py`, retornando Value Objects inmutables (`MediaAssetRead`) al dominio.

---

## 5. Resumen de Herramientas y Técnicas de Inspección No Destructiva

| Capa | Dimensión de Auditoría | Herramienta / Método de Inspección | Evidencia Esperada |
|:---|:---|:---|:---|
| **Base de Datos** | Triggers y restricciones *append-only* | Consultas a `information_schema` y `pg_catalog` | Definición SQL de triggers `tg_immutable_columns` y reglas de revocación |
| **Base de Datos** | Aislamiento y bloqueos de fila | Análisis de consultas en `backend/db/` y scripts SQL | Cláusulas `FOR UPDATE`, `DEFERRABLE INITIALLY DEFERRED` |
| **Backend** | Inmutabilidad de modelos Pydantic | Análisis de AST sobre `schemas_*.py` | `frozen=True` en Value Objects y `extra="forbid"` |
| **Backend** | Pureza de funciones y efectos secundarios | Análisis de AST en `services/*.py` | Cero sentencias `global`, cero mutaciones *in-place* sobre argumentos |
| **Backend** | Concurrencia de pools y singletons | Inspección estática en `db.py`, `main.py` | Configuración de timeouts `pool_open_timeout_s=10.0s`, `timeout=2.0s` |
| **Frontend** | Inmutabilidad de estado en tablas | Inspección de AST en `src/lib/` y `src/scripts/` | Métodos `map`, `filter`, `structuredClone`, sin `sort()` in-place |
| **Frontend** | Aislamiento en `demo-storage` | Inspección de `demo-storage.ts` | Uso de `structuredClone` en lecturas/escrituras de `sessionStorage` |
| **Arquitectura** | Métricas de acoplamiento e inestabilidad | Grafo de dependencias de importación | Matriz de $Ca$, $Ce$, $I$ para los 30 módulos |

---

## 6. Conclusión de Investigación
Todas las áreas de incertidumbre han quedado formalmente resueltas con criterios cuantitativos, no dogmáticos y alineados con la Constitución de ZAVEN. El diseño técnico y la especificación de contratos pueden proceder inmediatamente en la Fase 1.
