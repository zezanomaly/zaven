# API Contract: Liveness Probe (`GET /healthz`)

**Feature**: `008-fix-docker-db-connection`  
**Endpoint**: `GET /healthz`  
**Port**: `8000` (interno y mapeado `8000:8000`)  
**Tags**: Operación / Observabilidad  
**Summary**: Sonda de vida (liveness probe). Responde independientemente de PostgreSQL.

---

## 1. Petición

- **Método**: `GET`
- **Ruta**: `/healthz`
- **Autenticación**: Ninguna
- **Cabeceras**:
  - `X-Request-ID` (opcional, string alfanumérico)

---

## 2. Respuestas

### 2.1 Proceso FastAPI Operativo (HTTP 200 OK)

Retornado inmediatamente por el servidor Uvicorn en menos de 500 ms (SC-003).

- **Código de Estado**: `200 OK`
- **Cabeceras**:
  - `Content-Type`: `application/json`
  - `X-Request-ID`: `<uuid>`
  - `X-Content-Type-Options`: `nosniff`
  - `Referrer-Policy`: `no-referrer`
- **Cuerpo JSON**:
  ```json
  {
    "status": "ok"
  }
  ```

---

## 3. Garantías de Infraestructura y Orquestación

- **FR-005**: Utilizado por la directiva `healthcheck` del servicio `api` en `docker-compose.yml`:
  ```yaml
  test: ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://localhost:8000/healthz')\""]
  interval: 10s
  timeout: 5s
  retries: 3
  start_period: 10s
  ```
- No depende de conexiones a PostgreSQL ni de la red externa; solo valida la capacidad del bucle de eventos de atender solicitudes HTTP en el puerto 8000.
