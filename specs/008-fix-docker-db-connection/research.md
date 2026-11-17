# Research: Corrección de la conexión interna entre contenedores API y Base de Datos en Docker Compose

**Feature**: `008-fix-docker-db-connection`  
**Date**: 2026-10-28  
**Status**: Completed  
**Spec**: [spec.md](./spec.md)

---

## 1. Contexto del Problema y Causa Raíz

### 1.1 Síntoma
Al levantar el entorno con `docker-compose up -d`:
- El contenedor `zaven-db-1` inicia y pasa a estado `healthy`.
- El contenedor `zaven-api-1` inicia, pero sus logs muestran repetidos fallos:
  ```text
  error connecting in 'pool-1': connection failed: connection to server at "127.0.0.1", port 5432 failed: Connection refused
  - host: 'localhost', port: '5432', hostaddr: '::1': connection failed: connection to server at "::1", port 5432 failed: Connection refused
  - host: 'localhost', port: '5432', hostaddr: '127.0.0.1': connection failed: connection to server at "127.0.0.1", port 5432 failed: Connection refused
  Fallo transitorio al conectar con PostgreSQL (intento 1/3): pool initialization incomplete after 10.0 sec...
  ```
- Tras agotar los reintentos, en desarrollo la API entraba en modo degradado, o el pool lanzaba `psycopg_pool.PoolClosed: pool has already been opened/closed and cannot be reused`.

### 1.2 Causa Raíz
1. **Aislamiento de red de contenedores:** Cada contenedor en una red Docker bridge posee su propio espacio de red (`network namespace`) con su propia interfaz loopback `127.0.0.1` y `::1`.
2. **Contaminación por `.env` del host anfitrión:** En la máquina anfitrión (Windows), el archivo `.env` configuraba:
   ```ini
   ZAVEN_DATABASE_URL_WEB=postgresql://api_public:zaven_dev_public@localhost:5432/zaven
   ZAVEN_DATABASE_URL_ADMIN=postgresql://api_admin:zaven_dev_admin@localhost:5432/zaven
   ```
3. **Interpolación en `docker-compose.override.yml`:** El archivo declaraba:
   ```yaml
   ZAVEN_DATABASE_URL_WEB: ${ZAVEN_DATABASE_URL_WEB:-postgresql://api_public:zaven_dev_public@db:5432/zaven}
   ZAVEN_DATABASE_URL_ADMIN: ${ZAVEN_DATABASE_URL_ADMIN:-postgresql://api_admin:zaven_dev_admin@db:5432/zaven}
   ```
   Docker Compose leyó `.env` e inyectó las cadenas con `localhost:5432` en el contenedor de la API, sobreescribiendo el valor por defecto `@db:5432`.
4. **Comportamiento interno de `psycopg_pool`:** En `psycopg_pool.AsyncConnectionPool`, la clase almacena internamente `_opened` y `_closed`. Si un intento de apertura falla o se cancela, `_opened` y `_closed` pasan a `True`. Intentar llamar `open()` sobre la misma instancia lanza `PoolClosed: pool has already been opened/closed and cannot be reused`.

---

## 2. Decisiones Técnicas y Racionalidad

### Decisión 1: Resolución DNS interna mediante el service name `db`

- **Decisión**: Utilizar el nombre del servicio `db` definido en `docker-compose.yml` como hostname para la conexión a PostgreSQL desde la API dentro de la red virtual `zaven-network`.
- **Racionalidad**: Docker Compose incluye un servidor DNS interno embebido (`127.0.0.11`) que resuelve los nombres de los servicios del archivo compose a sus respectivas direcciones IP asignadas dinámicamente en la red bridge. El hostname `db` es canónico, inmutable ante recreaciones de contenedores y respeta el aislamiento de red.
- **Alternativas descartadas**:
  - *Usar `host.docker.internal`:* Acopla la configuración a Docker Desktop, enruta innecesariamente el tráfico a través del anfitrión y rompe en entornos de producción Linux estándar.
  - *Usar direcciones IP estáticas:* Frágil, susceptible a colisiones de subred y genera sobrecarga de mantenimiento.
  - *`network_mode: host`:* Incompatible con Docker Desktop en Windows y elimina el aislamiento de seguridad de la red.

---

### Decisión 2: Coexistencia y Precedencia Limpia (Docker Compose vs Host Local)

- **Decisión**:
  1. En `docker-compose.override.yml`, definir las URLs de base de datos con fijación explícita al servicio `db`:
     ```yaml
     ZAVEN_DATABASE_URL_WEB: postgresql://api_public:${API_PUBLIC_PASSWORD:-zaven_dev_public}@db:5432/${POSTGRES_DB:-zaven}
     ZAVEN_DATABASE_URL_ADMIN: postgresql://api_admin:${API_ADMIN_PASSWORD:-zaven_dev_admin}@db:5432/${POSTGRES_DB:-zaven}
     ```
  2. En `backend/api/app/config.py`, implementar defensa en profundidad en el validador `_resolve_secrets`: si se detecta que el proceso se ejecuta dentro de un contenedor Docker (`/.dockerenv` presente o `ZAVEN_DB_HOST == "db"` en entorno no-test), sanitizar cualquier URL que contenga `localhost`, `127.0.0.1` o `::1` reemplazándola por el host configurado (`db`).
  3. Fuera de Docker (ej. ejecución de `uvicorn` en Windows con PostgreSQL publicado en `5432:5432`), `/.dockerenv` no existe y `ZAVEN_DB_HOST` no es `db`, por lo que `.env` con `localhost:5432` opera de forma nativa sin modificaciones.
- **Racionalidad**: Elimina por completo la fricción de desarrollo; los desarrolladores pueden alternar entre `docker-compose up` y ejecución local sin tener que editar o alternar archivos `.env`.
- **Alternativas descartadas**:
  - *Scripts de reemplazo en `.env` (pre-commit/pre-up):* Propenso a errores humanos, requiere comandos previos y altera el estado del workspace git.
  - *Múltiples archivos `.env.docker` y `.env.local`:* Confunde a los desarrolladores y duplica secretos y variables.

---

### Decisión 3: Idempotencia y Manejo del Ciclo de Vida en `AsyncConnectionPool`

- **Decisión**:
  1. Corregir `_is_pool_closed(pool)` para evaluar `getattr(pool, "_opened", False) is True`. En `psycopg_pool`, una vez que `_opened` es `True`, el pool no puede ser reabierto bajo ninguna circunstancia.
  2. Si `_is_pool_closed` es verdadero antes de un intento de conexión, instanciar un pool nuevo limpio mediante `_make_pool(...)`.
  3. Si la apertura del pool administrativo falla tras haber abierto el pool público (fallo asimétrico), cerrar de inmediato el pool público antes de propagar la excepción.
  4. Ante señales de cancelación (`asyncio.CancelledError`), ejecutar `self.close()` de inmediato para detener las tareas trabajadoras (`workers`) de `psycopg_pool` en menos de 2.0s.
- **Racionalidad**: Cumple con la arquitectura interna de `psycopg_pool 3.x` y erradica tanto el error `pool has already been opened/closed and cannot be reused` como las advertencias de trabajadores atascados (`couldn't stop task pool-1-worker-0 within 5.0 seconds`).
- **Alternativas descartadas**:
  - *No cerrar el pool ante fallos:* Deja hilos y sockets abiertos, consumiendo descriptores de archivo en el SO.
  - *Reutilizar pools cerrados:* Prohibido a nivel de diseño por `psycopg_pool`.

---

### Decisión 4: Sincronización de Arranque y Healthchecks de Orquestación

- **Decisión**:
  1. Configurar `depends_on` en el servicio `api` con `condition: service_healthy` respecto al servicio `db`.
  2. Servicio `db`: Sonda `pg_isready -U zaven_owner -d zaven` con `interval: 5s`, `timeout: 5s`, `retries: 5`, `start_period: 10s`.
  3. Servicio `api`: Sonda HTTP sobre `/healthz` con `interval: 10s`, `timeout: 5s`, `retries: 3`, `start_period: 10s`.
  4. Desacoplamiento de sondas en la API: `/healthz` (liveness) responde HTTP 200 de inmediato sin tocar la base de datos; `/readyz` (readiness) verifica que ambos pools ejecuten `SELECT 1` exitosamente.
- **Racionalidad**: Garantiza que el contenedor de la API no intente establecer conexiones TCP hasta que PostgreSQL haya completado sus scripts de inicialización (`00_roles.sh`, extensiones, esquemas) y acepte conexiones activamente.
- **Alternativas descartadas**:
  - *`depends_on` simple (sin condición):* Solo espera a que el contenedor `db` inicie su proceso, no a que el daemon de PostgreSQL acepte tráfico TCP (causa común de fallos en cold start).
  - *Scripts de espera (`wait-for-it.sh` / `dockerize`):* Requieren herramientas adicionales en la imagen de producción y duplican la funcionalidad provista nativamente por Docker Compose.
