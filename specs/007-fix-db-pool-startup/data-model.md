# Data Model & State Transitions: Recuperación de conexión a PostgreSQL y modo degradado

**Feature**: `007-fix-db-pool-startup`  
**Date**: 2026-10-28  
**Status**: Completed  

---

## 1. Entities & Configuration Models

### 1.1 DatabaseSettings (Pydantic Configuration)
Modela los parámetros de configuración y límites operativos para los pools duales de PostgreSQL en `Settings`.

| Campo | Tipo | Default | Restricciones / Validación | Descripción |
|---|---|---|---|---|
| `database_url_web` | `str` | `""` | Obligatorio | URL de conexión para rol de lectura pública `zaven_web`. |
| `database_url_admin` | `str` | `""` | Obligatorio | URL de conexión para rol de administración `zaven_admin`. |
| `pool_min_size` | `int` | `1` | `ge=1` | Conexiones mínimas mantenidas en reposo. |
| `pool_max_web` | `int` | `10` | `ge=1` | Límite máximo de conexiones concurrentes para `web_pool`. |
| `pool_max_admin` | `int` | `3` | `ge=1` | Límite máximo de conexiones concurrentes para `admin_pool`. |
| `pool_open_timeout_s` | `float` | `10.0` | `ge=1.0, le=60.0` | Tiempo límite por intento de apertura inicial. |
| `pool_open_retries` | `int` | `2` | `ge=0, le=5` | Número de reintentos adicionales de apertura. |
| `pool_acquire_timeout_s`| `float` | `5.0` | `ge=0.5, le=30.0` | Tiempo límite para adquirir conexión en vuelo. |
| `statement_timeout_ms` | `int` | `5000` | `ge=100, le=60000` | Tiempo máximo de ejecución de sentencia SQL. |
| `idle_in_tx_timeout_ms`| `int` | `10000` | `ge=500, le=120000`| Tiempo máximo de transacción inactiva. |

**Reglas de Validación Cruzada**:
- `pool_min_size <= min(pool_max_web, pool_max_admin)`: Si el tamaño mínimo supera cualquiera de los máximos, `_validate_pool_sizes` lanza `ValueError` impidiendo el arranque.

---

### 1.2 DatabaseConnectionPoolState (Lifecycle Model)
Modela el estado del gestor de persistencia `Database` a lo largo del ciclo de vida de la aplicación.

```mermaid
stateDiagram-v2
    [*] --> Uninitialized: Database(settings)
    Uninitialized --> Opening: Database.open()
    Opening --> Open: Conexión exitosa (ambos pools)
    Opening --> Retrying: Fallo transitorio (intento < pool_open_retries)
    Retrying --> Opening: Espera exponencial (1s, 2s)
    Retrying --> Failed: Intentos agotados
    Failed --> FatalExit: En entorno prod / production (raise)
    Failed --> Degraded: En entorno dev / test (app.state.degraded = True)
    Open --> Active: Peticiones concurrentes
    Active --> Degraded: Caída imprevista de BD en runtime
    Degraded --> Recovering: Sonda /readyz o petición entrante
    Recovering --> Open: Reconexión exitosa de pools
    Recovering --> Degraded: Persiste fallo de BD
    Open --> Closing: Database.close() (timeout <= 2.0s)
    Degraded --> Closing: Database.close() (timeout <= 2.0s)
    Closing --> Closed: Pools cerrados, workers cancelados
    Closed --> [*]
```

#### Estados del Pool:
1. **Uninitialized**: Instancia creada, pools configurados con `open=False`.
2. **Opening**: Intentando establecer conexión inicial con PostgreSQL (`wait=True, timeout=pool_open_timeout_s`).
3. **Retrying**: Pausa de retroceso exponencial (`1.0s` tras intento 1, `2.0s` tras intento 2) antes del siguiente reintento.
4. **Open**: Ambos pools (`web_pool` y `admin_pool`) conectados y listos para servir transacciones.
5. **Degraded**: Base de datos inalcanzable en desarrollo; solo endpoints sin dependencia de PostgreSQL responden.
6. **Closing**: Ejecución ordenada de `close(timeout=2.0)` liberando sockets y cancelando tareas worker.
7. **Closed**: Conexiones cerradas limpiamente sin tareas pendientes en el bucle de eventos.

---

### 1.3 ServiceHealthState (Readiness & Liveness Model)
Representa la salud operativa expuesta hacia balanceadores de carga y orquestadores de contenedores.

| Endpoint | Tipo de Sonda | Condición Saludable | Respuesta Saludable | Condición No Saludable | Respuesta No Saludable |
|---|---|---|---|---|---|
| `GET /healthz` | **Liveness** | Proceso API en ejecución | HTTP `200 OK` `{"status": "ok"}` | Proceso muerto o colgado | Timeout o socket cerrado |
| `GET /readyz` | **Readiness** | Ambos pools abiertos y `ping()` OK | HTTP `200 OK` `{"status": "ok"}` | Base de datos no disponible, pool cerrado o modo degradado | HTTP `503 Service Unavailable`, `Retry-After: 2`, `ApiError(code="busy")` |

---

### 1.4 InventorySyncStatus (Frontend UI State Machine)
Modela el estado del cliente en `/admin/inventory` durante la sincronización de datos con el backend.

```mermaid
stateDiagram-v2
    [*] --> InitialLoading: Carga inicial /admin/inventory
    InitialLoading --> Succeeded: Promise.all([levels, movements]) -> 200
    InitialLoading --> Error503: HTTP 503 (Servicio degradado / ocupado)
    InitialLoading --> ErrorNetwork: TypeError / Fallo de conexión
    
    Succeeded --> Idle: Renderiza tablas de existencias y libro mayor
    
    Error503 --> Retrying: Clic en "Reintentar" (disabled=true, "Sincronizando...")
    ErrorNetwork --> Retrying: Clic en "Reintentar" (disabled=true, "Sincronizando...")
    
    Retrying --> Succeeded: Respuesta HTTP 200 (oculta banner, restaura botón, preserva búsqueda)
    Retrying --> Error503: Persiste HTTP 503 (actualiza banner, restaura botón)
    Retrying --> ErrorNetwork: Persiste fallo de red (actualiza banner, restaura botón)
```

#### Atributos de Estado en Cliente:
- **`syncState`**: `"loading"` | `"success"` | `"degraded_503"` | `"network_error"`.
- **`errorMessage`**:
  - Si `degraded_503`: `"Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes."`
  - Si `network_error`: `"Error de red: no fue posible comunicarse con el servidor."`
- **`retryButtonState`**: `{ disabled: boolean, label: "Reintentar" | "Sincronizando..." }`.
- **`activeSearchQuery`**: `string` (preservado durante y después de reintentos para no perder el filtro del operador).

---

### 1.5 InventoryLedgerIntegrity (Constitutional Invariant)
- **Principio Constitucional I y V**:
  - `inventory_levels`: Tabla de saldos derivados. **Prohibido `UPDATE` directo**.
  - `inventory_movements`: Libro mayor contable append-only. **Solo `INSERT`**.
  - Los triggers en PostgreSQL actualizan los saldos de forma transaccional con bloqueo pesimista `SELECT ... FOR UPDATE`.
  - Esta arquitectura de datos es completamente independiente del ciclo de resiliencia del pool y permanece inviolable.
