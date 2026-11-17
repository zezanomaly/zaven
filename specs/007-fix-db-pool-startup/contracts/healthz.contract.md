# API Contract: Liveness Probe (`GET /healthz`)

**Feature**: `007-fix-db-pool-startup`  
**Endpoint**: `GET /healthz`  
**Tags**: Operación  
**Summary**: Liveness probe (no toca la base de datos bajo ninguna circunstancia)  

---

## 1. Petición

- **Método**: `GET`
- **Ruta**: `/healthz`
- **Autenticación**: Ninguna
- **Cabeceras**:
  - `X-Request-ID` (opcional, string)

---

## 2. Respuestas

### 2.1 Caso Saludable: Proceso en Ejecución (HTTP 200 OK)
Retornado de forma inmediata por el proceso FastAPI sin realizar ninguna llamada de I/O, sin verificar pools de PostgreSQL y sin depender del estado de degradación.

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

## 3. Garantía Contractual
- Conforme a **FR-008**, este endpoint tiene prohibido ejecutar cualquier instrucción SQL o depender de `app.state.db`, garantizando que problemas de base de datos no provoquen reinicios espurios en cascada de contenedores.
