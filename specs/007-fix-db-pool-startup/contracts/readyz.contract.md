# API Contract: Readiness Probe (`GET /readyz`)

**Feature**: `007-fix-db-pool-startup`  
**Endpoint**: `GET /readyz`  
**Tags**: Operación  
**Summary**: Readiness probe (evalúa conectividad activa a PostgreSQL y estado de degradación)  

---

## 1. Petición

- **Método**: `GET`
- **Ruta**: `/readyz`
- **Autenticación**: Ninguna (pública para balanceadores y sondas de orquestador)
- **Cabeceras**:
  - `X-Request-ID` (opcional, string): Identificador de correlación. Si no se provee, la API genera uno nuevo.

---

## 2. Respuestas

### 2.1 Caso Exitoso: Base de Datos Operativa (HTTP 200 OK)
Retornado cuando ambos pools (`web_pool` y `admin_pool`) están inicializados y responden satisfactoriamente al `ping()` (`SELECT 1`).

- **Código de Estado**: `200 OK`
- **Cabeceras**:
  - `Content-Type`: `application/json`
  - `X-Request-ID`: `<uuid>`
- **Cuerpo JSON**:
  ```json
  {
    "status": "ok"
  }
  ```

---

### 2.2 Caso Degradado o Indisponible: Base de Datos No Alcanzable (HTTP 503 Service Unavailable)
Retornado cuando:
1. La API arrancó en modo degradado (`app.state.degraded == True`).
2. O cualquiera de los pools no está abierto (`pool.closed == True`).
3. O `db.ping()` lanza `PoolTimeout`, `psycopg.OperationalError` o tiempo de espera de conexión.

- **Código de Estado**: `503 Service Unavailable`
- **Cabeceras**:
  - `Content-Type`: `application/json`
  - `Retry-After`: `2`
  - `X-Request-ID`: `<uuid>`
- **Cuerpo JSON**:
  ```json
  {
    "error": {
      "code": "busy",
      "message": "El servicio está ocupado; reintente."
    },
    "request_id": "<uuid>"
  }
  ```

---

## 3. Comportamiento de Sonda de Orquestador
- **Kubelet / Docker Healthcheck**: Al recibir código `503`, el balanceador no debe enrutar tráfico de clientes hacia este contenedor, manteniéndolo fuera del pool de servicio sin reiniciarlo (el reinicio solo lo gobierna `/healthz`).
