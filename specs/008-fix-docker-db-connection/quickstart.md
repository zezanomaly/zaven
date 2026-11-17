# Quickstart & Verification Guide: Conexión API - Base de Datos en Docker Compose

**Feature**: `008-fix-docker-db-connection`  
**Date**: 2026-10-28  
**Scope**: Escenarios ejecutables de validación end-to-end para certificar la conexión en red bridge Docker y la compatibilidad local.

---

## 1. Prerrequisitos

- Docker Desktop para Windows instalado y en ejecución con soporte de Docker Compose (v2.20+).
- Shell PowerShell en la raíz del proyecto (`D:\PROYECTOS PYTHON\ZAVEN`).
- Archivo `.env` presente en la raíz con credenciales de desarrollo.
- Puerto `5432` y puerto `8000` libres en la máquina anfitrión.

---

## 2. Escenarios de Validación

### Escenario 1: Arranque Limpio y Sin Errores en Docker Compose
**Objetivo**: Certificar que la API se conecta a `db:5432` a través de la red `zaven-network` sin errores `Connection refused` hacia `127.0.0.1` (**FR-001**, **SC-001**, **SC-002**).

1. **Limpieza e Inicio del Stack**:
   ```powershell
   docker-compose down
   docker-compose up -d
   ```
2. **Inspección de Estado de Contenedores**:
   ```powershell
   docker-compose ps
   ```
   *Resultado Esperado*: Ambos contenedores `zaven-db-1` y `zaven-api-1` figuran en estado `Up (healthy)`.

3. **Verificación de Logs de la API**:
   ```powershell
   docker-compose logs --tail=50 api
   ```
   *Resultado Esperado*:
   - Cero apariciones de `Connection refused` hacia `127.0.0.1` o `::1`.
   - Cero apariciones de `pool has already been opened/closed and cannot be reused`.
   - Se observa `Application startup complete.` en el primer intento sin reintentos fallidos.
   - Las URIs de conexión no exponen contraseñas en texto plano.

---

### Escenario 2: Verificación de Sondas de Observabilidad (`/healthz` y `/readyz`)
**Objetivo**: Validar el desacoplamiento de liveness probe y la verificación activa de los pools con PostgreSQL (**FR-005**, **SC-003**, **SC-005**).

1. **Consulta de Liveness Probe (`/healthz`)**:
   ```powershell
   Invoke-RestMethod -Uri http://127.0.0.1:8000/healthz
   ```
   *Resultado Esperado*:
   ```json
   {
     "status": "ok"
   }
   ```
   Respuesta en menos de 500 ms con código HTTP 200 OK.

2. **Consulta de Readiness Probe (`/readyz`)**:
   ```powershell
   Invoke-RestMethod -Uri http://127.0.0.1:8000/readyz
   ```
   *Resultado Esperado*:
   ```json
   {
     "status": "ok"
   }
   ```
   Respuesta en menos de 500 ms con código HTTP 200 OK tras ejecutar `SELECT 1` tanto en `web_pool` como en `admin_pool`.

---

### Escenario 3: Compatibilidad Fuera de Docker (Ejecución Local en Host)
**Objetivo**: Certificar que un desarrollador puede ejecutar la API en Windows (`uvicorn`) conectando a PostgreSQL publicado en `localhost:5432` sin alterar `.env` ni romper el contenedor (**US2**, **FR-003**, **SC-004**).

1. **Verificar que el puerto 5432 está expuesto por el contenedor DB**:
   ```powershell
   docker-compose ps db
   ```
   *Resultado Esperado*: `0.0.0.0:5432->5432/tcp`.

2. **Iniciar Uvicorn localmente en el host (fuera de Docker)**:
   ```powershell
   python -m uvicorn backend.api.app.main:app_factory --factory --port 8001
   ```
3. **Consultar `/readyz` en el puerto local**:
   ```powershell
   Invoke-RestMethod -Uri http://127.0.0.1:8001/readyz
   ```
   *Resultado Esperado*: HTTP 200 OK `{"status": "ok"}` conectando a `localhost:5432` gracias a la detección de entorno que preserva el host local fuera de Docker.

---

### Escenario 4: Suite de Pruebas Automatizadas de Configuración y Ciclo de Vida
**Objetivo**: Certificar mediante TDD la cobertura de pruebas de resolución de host, sanitización de credenciales y ciclo de vida de pools (**FR-004**, **FR-006**, **FR-007**, **FR-008**).

1. **Ejecutar suite de pruebas con pytest**:
   ```powershell
   pytest backend/api/tests/test_config_pool.py backend/api/tests/test_db_lifecycle.py
   ```
2. **Resultado Esperado**:
   - `test_docker_host_replacement_when_db_host_is_db` PASSED.
   - `test_local_host_preserved_outside_docker` PASSED.
   - 100% de pruebas aprobadas sin fallos ni regresiones.
