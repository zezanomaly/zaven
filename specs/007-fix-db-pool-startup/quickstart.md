# Quickstart & Verification Guide: Recuperación de conexión a PostgreSQL y modo degradado

**Feature**: `007-fix-db-pool-startup`  
**Date**: 2026-10-28  
**Scope**: Escenarios ejecutables de validación end-to-end antes de considerar el trabajo completado.  

---

## 1. Prerrequisitos

- Docker y Docker Compose instalados y funcionando.
- Instancia de PostgreSQL en contenedor (`docker compose up -d db`) o local.
- Dependencias de backend instaladas (`pip install -r backend/api/requirements.txt` o entorno virtual activo).
- Dependencias de frontend instaladas (`npm install` en `frontend/`).

---

## 2. Escenarios de Validación

### Escenario 1: Arranque con Reintentos ante Retraso de Base de Datos (Cold Start)
**Objetivo**: Verificar que `Database.open()` reintenta la conexión y absorbe demoras sin degradar la API si la base de datos responde dentro de los reintentos (**FR-001**, **SC-001**).

1. **Configuración**: Detener la base de datos temporalmente:
   ```bash
   docker compose stop db
   ```
2. **Ejecución**: Iniciar un script de prueba o arrancar la API en segundo plano y, tras 2 segundos, levantar la base de datos:
   ```bash
   # En terminal 1:
   python -c "import asyncio, uvicorn; uvicorn.run('app.main:app_factory', factory=True, host='127.0.0.1', port=8000)"
   # En terminal 2 (2 segundos después):
   docker compose start db
   ```
3. **Resultado Esperado**:
   - La API realiza el primer reintento (espera 1.0s) y el segundo reintento (espera 2.0s).
   - Abre ambos pools exitosamente.
   - `GET http://localhost:8000/readyz` retorna HTTP `200 OK` `{"status": "ok"}`.
   - Navegar a `/admin/inventory` autenticado carga las existencias y movimientos en `< 2.0s` sin banner de error.

---

### Escenario 2: Falla Rápida en Producción (*Fail-Fast*)
**Objetivo**: Verificar que en entorno productivo la API no arranca en modo degradado silencioso cuando PostgreSQL no está disponible (**FR-002**, **SC-002**).

1. **Configuración**: Asegurar que PostgreSQL no esté disponible o usar credenciales falsas en entorno productivo:
   ```bash
   export ZAVEN_ENV=prod
   export ZAVEN_DATABASE_URL_WEB=postgresql://api_public:invalid@127.0.0.1:5432/zaven
   export ZAVEN_DATABASE_URL_ADMIN=postgresql://api_admin:invalid@127.0.0.1:5432/zaven
   ```
2. **Ejecución**: Intentar arrancar la API:
   ```bash
   python -m uvicorn app.main:app_factory --factory --port 8000
   ```
3. **Resultado Esperado**:
   - Tras agotar los reintentos configurados, la excepción fatal es relanzada.
   - El proceso termina de inmediato con código de salida distinto de 0 (`exit code != 0`).
   - El puerto 8000 nunca admite conexiones y no entra en modo degradado.

---

### Escenario 3: Cierre Limpio sin Tareas Huérfanas de Workers
**Objetivo**: Verificar que el apagado de la API no emite advertencias de `psycopg_pool` ni bloquea el proceso durante 5.0 segundos (**FR-004**, **SC-003**).

1. **Configuración**: Arrancar la API en modo desarrollo (`ZAVEN_ENV=dev`) con base de datos inaccesible (modo degradado).
2. **Ejecución**: Enviar una señal `SIGINT` (Ctrl+C) o ejecutar test de ciclo de vida con apagado:
   ```bash
   pytest backend/api/tests/test_db_lifecycle.py -k test_shutdown_without_worker_warnings
   ```
3. **Resultado Esperado**:
   - `Database.close()` se completa en menos de 2.0 segundos.
   - Cero ocurrencias de `couldn't stop task 'pool-1-worker-0' within 5.0 seconds`.
   - Código de salida 0.

---

### Escenario 4: Sonda de Preparación (`/readyz`) y Liveness (`/healthz`)
**Objetivo**: Validar el aislamiento entre la sonda de vida y la sonda de preparación (**FR-005**, **FR-008**, **SC-004**).

1. **Ejecución en Modo Degradado** (base de datos caída):
   ```bash
   curl -i http://localhost:8000/healthz
   curl -i http://localhost:8000/readyz
   ```
2. **Resultado Esperado**:
   - `/healthz`: Retorna HTTP `200 OK` `{"status": "ok"}` inmediatamente.
   - `/readyz`: Retorna HTTP `503 Service Unavailable`, cabecera `Retry-After: 2` y cuerpo `{"error": {"code": "busy", "message": "El servicio está ocupado; reintente."}}`.

---

### Escenario 5: Manejo Resiliente y Reintento en Frontend de Inventario
**Objetivo**: Probar la experiencia del operador en `/admin/inventory` ante fallos 503 y recuperación (**FR-007**, **User Story 4**).

1. **Ejecución con API en modo degradado**:
   - Iniciar sesión en el panel y navegar a `/admin/inventory`.
   - Verificar que `#inventory-error` despliega: `"Base de datos temporalmente no disponible. El servicio está en modo degradado; reintente en unos instantes."`.
   - Escribir un SKU en `#input-search-sku` (ej. `"REM-NE-M"`).
   - Restaurar la base de datos.
   - Hacer clic en "Reintentar":
     - El botón se deshabilita (`disabled=true`) y muestra `"Sincronizando..."`.
     - Al completar la respuesta HTTP 200, el banner de error desaparece.
     - Las tablas se renderizan y el filtro `"REM-NE-M"` permanece aplicado en pantalla.
