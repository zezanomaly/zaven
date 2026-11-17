# Phase 0: Research & Technical Analysis: Recuperación de conexión a PostgreSQL y modo degradado

**Feature**: `007-fix-db-pool-startup`  
**Date**: 2026-10-28  
**Status**: Completed  

---

## 1. Problem Statement & Root Cause Analysis

### 1.1 Síntomas Reportados
1. Al arrancar la API con PostgreSQL no listo o en arranque en frío, la consola registra:
   ```text
   Base de datos no disponible (PoolTimeout). La API arrancará en modo degradado (solo endpoints sin dependencia de PostgreSQL como /healthz funcionarán).
   ```
2. Al detener o reiniciar la aplicación, `psycopg_pool` emite la advertencia:
   ```text
   couldn't stop task 'pool-1-worker-0' within 5.0 seconds
   ```
3. En el panel administrativo (`/admin/inventory`), ambas peticiones (`GET /admin/v1/inventory` y `GET /admin/v1/inventory/movements`) fallan y muestran el banner genérico `Error al sincronizar datos de inventario.`, donde el botón `Reintentar` no proporciona feedback ni diferenciación del tipo de error.

### 1.2 Análisis Causa Raíz en el Código
- **`backend/api/app/db.py`**:
  - `Database.open()` invoca `await self.web_pool.open(wait=True, timeout=10)` y luego `admin_pool`. No cuenta con reintentos ni retroceso (*backoff*). Si el contenedor de PostgreSQL tarda más de 10s en el cold start, se lanza `PoolTimeout` de inmediato.
  - Si un pool falla al abrirse (o abre asimétricamente), `psycopg_pool` inicia tareas asíncronas en segundo plano (`pool-1-worker-0`) que intentan conectarse en bucle a un socket inalcanzable.
  - Al ejecutar `Database.close()`, se invoca `await self.web_pool.close()` sin parámetro de timeout (usa por defecto `timeout=5.0s` de `psycopg_pool`). El worker bloqueado en el socket no puede ser cancelado en 5 segundos, provocando la advertencia `couldn't stop task 'pool-1-worker-0' within 5.0 seconds`.
- **`backend/api/app/config.py`**:
  - Parámetros `pool_open_timeout_s` y `pool_open_retries` no existen explícitamente en el modelo `Settings`.
  - No hay validación de coherencia que impida `pool_min_size > min(pool_max_web, pool_max_admin)`.
- **`backend/api/app/main.py`**:
  - `lifespan` atrapa `PoolTimeout` en modo desarrollo e inicia en modo degradado sin registrar explícitamente el estado `app.state.degraded = True`.
  - `/readyz` invoca `await app.state.db.ping()`, pero si la API arrancó degradada con pools nunca abiertos, puede elevar `PoolClosed` o tardar `pool_acquire_timeout_s` antes de fallar con 500 si la excepción no está tipada.
- **`frontend/src/scripts/inventory.ts`**:
  - `loadInventory()` utiliza `try { ... } catch (err) { ... }` genérico que no inspecciona el código de estado HTTP 503 ni el error de red, no deshabilita el botón `Reintentar` durante la petición ni preserva el texto de búsqueda de SKU.

---

## 2. Technical Decisions & Research Findings

### Decisión 1: Estrategia de Reintentos y Retroceso Exponencial en `Database.open()`
- **Decisión**: Implementar en `Database.open()` un ciclo de reintentos con número máximo `settings.pool_open_retries` (por defecto 2 adicionales, total 3 intentos) y retroceso exponencial base de 1.0s con multiplicador 2.0x (esperas de 1.0s y 2.0s).
- **Racional**: En entornos contenerizados (Docker Compose / Kubernetes), el arranque en frío de PostgreSQL o la ejecución de scripts de inicialización típicamente requiere entre 2 y 5 segundos adicionales. Dos reintentos con esperas de 1s y 2s absorben el 99% de los desfases sin bloquear indefinidamente el arranque.
- **Alternativas descartadas**:
  - *Reintentar indefinidamente en un bucle while*: Descartado porque impediría la detección de errores de configuración permanentes o caída total de infraestructura, retrasando el fail-fast.
  - *Delegar reintentos al orquestador reiniciando todo el contenedor API*: Descartado en desarrollo local porque genera reinicios continuos de contenedores y mala experiencia para el desarrollador.

### Decisión 2: Cierre Idempotente y Timeout Seguro en `Database.close()`
- **Decisión**: Configurar explícitamente `close(timeout=2.0)` sobre `web_pool` y `admin_pool`, validando el estado del pool para cerrar de forma segura y capturar `TimeoutError` o advertencias internas de psycopg_pool. Si ocurre un fallo en apertura, cancelar de inmediato las tareas pendientes de workers antes de salir.
- **Racional**: Psycopg 3 `AsyncConnectionPool.close(timeout=5.0)` espera hasta 5 segundos a que finalicen las tareas worker. Reducir el timeout a 2.0s y garantizar la cancelación inmediata de conexiones pendientes elimina el cuello de botella de apagado y evita el mensaje `couldn't stop task within 5.0 seconds`.
- **Alternativas descartadas**:
  - *Omitir llamar a pool.close() en modo degradado*: Descartado porque deja tareas asíncronas y sockets huérfanos en memoria.

### Decisión 3: Diferenciación de Timeouts y Validación Temprana en `Settings`
- **Decisión**: Incorporar en `backend/api/app/config.py`:
  - `pool_open_timeout_s: float = 10.0` (rango 1.0 a 60.0s)
  - `pool_open_retries: int = 2` (rango 0 a 5)
  - `pool_acquire_timeout_s: float = 5.0` (rango 0.5 a 30.0s)
  - Validación en `@model_validator(mode="after")` que certifique `pool_min_size <= min(pool_max_web, pool_max_admin)`.
- **Racional**: Establece contratos claros de configuración tipada en Pydantic v2, fallando inmediatamente al instanciar la configuración si existen parámetros inválidos o inconsistentes.

### Decisión 4: Semántica de Sondas `/healthz` y `/readyz` y Modo Degradado
- **Decisión**:
  - `/healthz`: Sonda de *liveness*. Retorna HTTP 200 `{ "status": "ok" }` sin interactuar con PostgreSQL bajo ninguna condición.
  - `/readyz`: Sonda de *readiness*. Si la base de datos no está disponible o `app.state.degraded = True`, retorna inmediatamente HTTP 503 `{ "error": { "code": "busy", "message": "El servicio está ocupado; reintente." }, "request_id": "<id>" }` con la cabecera `Retry-After: 2`.
  - Si la base de datos se recupera, las peticiones entrantes y `/readyz` evalúan activamente la salud del pool mediante `db.ping()`, recuperando el estado normal sin requerir reinicio del proceso.
- **Racional**: Permite a orquestadores (Kubelet / ECS / Docker Swarm) saber que el contenedor está vivo (sin reiniciar en bucle), pero no enrutar tráfico de clientes hasta que PostgreSQL esté completamente conectado y listo.

### Decisión 5: Manejo Resiliente y Feedback en Frontend de Inventario
- **Decisión**: En `frontend/src/scripts/inventory.ts`:
  - Capturar el error distinguiendo por código de estado: si `err.status === 503` o el cuerpo reporta código `busy`, desplegar `"Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes."`. Si es error de red (TypeError / Failed to fetch), desplegar `"Error de red: no fue posible comunicarse con el servidor."`.
  - Durante el clic en "Reintentar", deshabilitar el botón (`btn.disabled = true`), mostrar texto o spinner de carga (`"Sincronizando..."`), ejecutar la carga, y al finalizar restaurar el botón.
  - Preservar el valor actual de `input-search-sku` para re-filtrar las tablas una vez sincronizadas.
- **Racional**: Cumple con los 4 estados obligatorios de interfaz de la Constitución (Loading, Success, Empty, Error) y ofrece una experiencia clara y no frustrante al operador.

---

## 3. Technology & Protocol Compatibility
- **Python / Framework**: Python 3.11+ / FastAPI 0.110+ con ciclo de vida `lifespan`.
- **Driver de BD**: `psycopg 3` (3.1.18+) y `psycopg_pool` (3.2.1+) en modo asíncrono con `WindowsSelectorEventLoopPolicy` en Windows y selector estándar en Linux/Docker.
- **Frontend**: Astro + TypeScript cliente modular.
- **Base de Datos**: PostgreSQL 16 con esquemas `zaven` y `audit`.
