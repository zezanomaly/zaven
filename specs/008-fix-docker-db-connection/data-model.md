# Data Model & Infrastructure Topology: Conexión API - Base de Datos en Docker Compose

**Feature**: `008-fix-docker-db-connection`  
**Date**: 2026-10-28  
**Status**: Completed  
**Spec**: [spec.md](./spec.md)

---

## 1. Entidades de Infraestructura y Topología de Red

### 1.1 Docker Network Stack (`zaven-network`)
Modela los componentes interconectados y el aislamiento de red entre los servicios de contenedores.

| Entidad / Parámetro | Tipo | Valor Canónico | Descripción |
|---|---|---|---|
| **Red** | Docker Bridge | `zaven-network` | Red interna virtual aislada para comunicación entre contenedores. |
| **Driver de Red** | Driver | `bridge` | Proveedor de red virtual gestionado por el motor de Docker. |
| **Servidor DNS Interno** | DNS Embebido | `127.0.0.11` | Servidor DNS provisto por Docker que resuelve nombres de servicio a IPs dinámicas. |
| **Servicio DB** | Contenedor | `db` (imagen `postgres:16`) | Motor de base de datos PostgreSQL 16 expuesto en puerto interno 5432. |
| **Servicio API** | Contenedor | `api` (FastAPI / Uvicorn) | Capa backend expuesta en puerto interno 8000 mapeado al host anfitrión `8000:8000`. |

---

### 1.2 Jerarquía de Resolución de Configuración de Entorno
Modela las capas de precedencia para la inyección de cadenas de conexión y parámetros de red.

```mermaid
flowchart TD
    HostEnv[".env (Archivo Plano Local en Host)"] -->|Interpolación de Compose| OverrideFile["docker-compose.override.yml (Desarrollo)"]
    BaseFile["docker-compose.yml (Base / Prod)"] -->|Fusión de Compose| Merge["Configuración Evaluada de Contenedor"]
    OverrideFile -->|Fusión de Compose| Merge
    Merge -->|Inyección de Variables| ContainerEnv["Variables de Entorno del Contenedor (os.environ)"]
    ContainerEnv --> PydanticResolver["Settings._resolve_secrets (Pydantic v2)"]
    DockerCheck{"¿Detectado Docker?<br/>(/.dockerenv o ZAVEN_DB_HOST=db)"} -->|Sí| HostSanitizer["Normalizar host:<br/>localhost/127.0.0.1 -> db"]
    DockerCheck -->|No| LocalPreserve["Preservar host del entorno:<br/>localhost:5432"]
    PydanticResolver --> DockerCheck
    HostSanitizer --> ResolvedSettings["Configuración Final Tipada (Settings)"]
    LocalPreserve --> ResolvedSettings
```

#### Reglas de Precedencia:
1. **Prioridad 1 (Entorno Docker activo):** Variables explícitas inyectadas en la definición del contenedor (`docker-compose.override.yml` anula `.env`).
2. **Prioridad 2 (Sanitización de Loopback):** Si `is_docker` es verdadero, cualquier cadena con `@localhost:`, `@127.0.0.1:` o `@::1:` es normalizada obligatoriamente hacia el hostname del servicio (`@db:`).
3. **Prioridad 3 (Ejecución fuera de Docker):** Si `is_docker` es falso, las variables cargadas desde `.env` (`localhost:5432`) se preservan intactas.

---

### 1.3 Entidad de Conexión de Base de Datos y Roles Duales

Modela los parámetros de conexión por rol de mínimo privilegio.

```text
postgresql://[username]:[password]@[hostname]:[port]/[database]
```

| Rol / Entidad | Usuario BD | Host Docker | Host Local Host | Puerto | Esquemas Accesibles |
|---|---|---|---|---|---|
| **Público (`zaven_web`)** | `api_public` | `db` | `localhost` | `5432` | Solo lectura en vistas `zaven.v_public_*` y funciones de leads. |
| **Administrativo (`zaven_admin`)** | `api_admin` | `db` | `localhost` | `5432` | Operaciones de backoffice, catálogo, inventario y auditoría (`zaven.actor`). |

---

## 2. Máquina de Estados del Ciclo de Vida de Arranque

Modela las fases coordinadas desde la invocación de `docker-compose up -d` hasta el estado operacional pleno.

```mermaid
stateDiagram-v2
    [*] --> DockerStarting: docker-compose up -d
    DockerStarting --> DbContainerCreated: Creación de red y contenedores
    DbContainerCreated --> DbInitializing: zaven-db-1 arranca proceso
    DbInitializing --> DbHealthchecking: Ejecución pg_isready
    DbHealthchecking --> DbHealthy: 00_roles.sh completado y pg_isready OK
    DbHealthchecking --> DbInitializing: start_period / reintentos (<= 5)
    
    DbHealthy --> ApiStarting: depends_on condition service_healthy
    ApiStarting --> ConfigResolution: Carga de Settings (Pydantic)
    ConfigResolution --> DnsResolution: Resolución de hostname 'db'
    DnsResolution --> PoolOpening: Database.open() (timeout <= 10.0s)
    
    PoolOpening --> PoolsOpen: Conexión exitosa web_pool y admin_pool
    PoolOpening --> PoolRetrying: Fallo transitorio (intento < 2)
    PoolRetrying --> PoolOpening: Backoff exponencial (1.0s, 2.0s)
    PoolRetrying --> Degraded: Reintentos agotados (dev/test)
    
    PoolsOpen --> HealthProbesReady: Uvicorn listening 0.0.0.0:8000
    HealthProbesReady --> Active: GET /healthz 200 OK & GET /readyz 200 OK
    Degraded --> ActiveDegraded: GET /healthz 200 OK & GET /readyz 503 Busy
    
    Active --> [*]: Apagado ordenado (Database.close() < 2.0s)
    ActiveDegraded --> [*]: Apagado ordenado
```

### Transiciones Críticas de Estado:
1. **`DbHealthchecking -> DbHealthy`**: PostgreSQL debe estar aceptando activamente conexiones TCP (`pg_isready -U zaven_owner -d zaven`) antes de que el daemon de Docker despache la señal de inicio al contenedor `api`.
2. **`ApiStarting -> DnsResolution`**: El resolver DNS interno resuelve `db` a la IP bridge de `zaven-db-1`.
3. **`PoolOpening -> PoolsOpen`**: Se abren en serie `web_pool` y `admin_pool`. Si ocurre un fallo en `admin_pool`, se destruye inmediatamente `web_pool` para prevenir estados asimétricos o recursos colgados.
4. **`Active`**: La API responde con HTTP 200 tanto en liveness (`/healthz`) como en readiness (`/readyz`), garantizando que la base de datos es operable en transacciones reales.
