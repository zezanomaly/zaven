# API Contract: Readiness Probe (`GET /readyz`)

**Feature**: `008-fix-docker-db-connection`  
**Endpoint**: `GET /readyz`  
**Port**: `8000` (interno y mapeado `8000:8000`)  
**Tags**: Operación / Observabilidad  
**Summary**: Sonda de preparación (readiness probe). Valida la conectividad activa de ambos pools con PostgreSQL.

---

## 1. Petición

- **Método**: `GET`
- **Ruta**: `/readyz`
- **Autenticación**: Ninguna
- **Cabeceras**:
  - `X-Request-ID` (opcional, string alfanumérico)

---

## 2. Respuestas

### 2.1 Ambos Pools Operativos con PostgreSQL (HTTP 200 OK)

Retornado en menos de 500 ms (SC-005) tras verificar que tanto `web_pool` como `admin_pool` ejecutan exitosamente la instrucción `SELECT 1` contra el motor en `db:5432` (o `localhost:5432` en local).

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

### 2.2 Base de Datos No Disponible o Modo Degradado (HTTP 503 Service Unavailable)

Retornado si `app.state.degraded is True`, si los pools están cerrados, o si la verificación `SELECT 1` falla por pérdida de conexión TCP con el contenedor `db`.

- **Código de Estado**: `503 Service Unavailable`
- **Cabeceras**:
  - `Content-Type`: `application/json`
  - `Retry-After`: `2` (indicador de segundos para el siguiente reintento del orquestador o cliente)
  - `X-Request-ID`: `<uuid>`
- **Cuerpo JSON**:
  ```json
  {
    "error": {
      "code": "busy",
      "message": "El servicio está ocupado; reintente."
    }
  }
  ```

---

## 3. Garantías de Infraestructura

- Conforme a **FR-005** y **SC-005**, `/readyz` es la sonda canónica para balanceadores de carga y compuertas de enrutamiento de tráfico hacia la API.
- Si el contenedor `db` se reinicia durante la ejecución activa de la API (Edge Case 3), `/readyz` pasa de inmediato al estado HTTP 503 hasta que la conectividad sea reestablecida.
