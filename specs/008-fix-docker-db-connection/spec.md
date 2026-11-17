# Feature Specification: Corrección de la conexión interna entre contenedores API y Base de Datos en Docker Compose

**Feature Branch**: `008-fix-docker-db-connection`

**Created**: 2026-10-28

**Status**: Draft

**Input**: User description: "Corregir la conexión entre el contenedor api y el contenedor db en Docker Compose. El contenedor zaven-api-1 debe conectarse correctamente a zaven-db-1 a través de la red interna de Docker, evitando Connection refused hacia 127.0.0.1:5432 y bucles de reintentos del pool de psycopg."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Arranque limpio y comunicación interna de la API con la Base de Datos en Docker (Priority: P1)

Como responsable del despliegue y mantenimiento de ZAVEN en Docker, quiero que al ejecutar `docker-compose up -d`, el contenedor del servicio API resuelva y alcance automáticamente el servicio de base de datos a través de la red virtual de contenedores, para que la API se inicialice sin errores de `Connection refused`, mantenga un pool asíncrono saludable y esté 100% operativa.

**Why this priority**: Es un problema crítico y bloqueante. Si la API no puede alcanzar la base de datos dentro del entorno de contenedores, el servicio queda degradado o inoperativo y no puede procesar solicitudes de backoffice ni de clientes.

**Independent Test**: Se levanta el stack completo con `docker-compose up -d`. Se inspeccionan los logs de la API (`docker-compose logs api`) y se constata la ausencia de errores hacia `127.0.0.1:5432`, confirmando que el estado del contenedor es saludable (`Up (healthy)`) y que el endpoint `/healthz` responde con éxito (HTTP 200). Los registros de arranque no deben exponer credenciales o contraseñas en texto plano <!-- subsanado: CHK028 -->.

**Acceptance Scenarios**:

1. **Given** los contenedores `db` y `api` configurados en la red interna de Docker Compose, **When** se inicia el stack mediante `docker-compose up -d`, **Then** la API resuelve el hostname del servicio de base de datos (`db`), establece la conexión exitosamente en el primer intento tras el arranque del motor (dentro del umbral cuantitativo de apertura de 10.0 segundos <!-- subsanado: CHK007 -->) y completa la inicialización de los pools sin entrar en bucles de reintentos fallidos ni registrar `Connection refused`.
2. **Given** que el servicio de base de datos toma unos segundos en inicializarse por primera vez, **When** la API arranca, **Then** la API aguarda la condición saludable de la base de datos o gestiona la espera sin corromper el estado del pool de conexiones.

---

### User Story 2 - Compatibilidad transparente en desarrollo local fuera de contenedores (Priority: P2)

Como desarrollador que ejecuta la API directamente en el sistema anfitrión (ej. `uvicorn` local en Windows), quiero que la configuración permita conectarse a PostgreSQL en `127.0.0.1:5432` sin requerir modificaciones manuales destructivas en el código ni romper el entorno Docker, para mantener la agilidad del ciclo de desarrollo. La coexistencia se gestiona manteniendo la configuración base productiva en `docker-compose.yml` (versionado) y las anidaciones locales en `docker-compose.override.yml` y `.env` (no versionados) <!-- subsanado: CHK012 -->.

**Why this priority**: Previene regresiones en el flujo de trabajo de desarrollo local, garantizando que el fix de Docker no impida a los desarrolladores correr pruebas o depurar localmente.

**Independent Test**: Ejecutar pruebas locales (`pytest`) o levantar la API directamente en el anfitrión con las variables locales (`DB_HOST=127.0.0.1` o `.env` local) y verificar que la API se conecta correctamente al puerto expuesto de PostgreSQL (`5432`).

**Acceptance Scenarios**:

1. **Given** un entorno local donde PostgreSQL está publicado en el puerto del anfitrión (`localhost:5432`), **When** se inicia la API fuera de Docker con la configuración local por defecto o archivo `.env`, **Then** la conexión a la base de datos se realiza satisfactoriamente sin forzar el nombre de red interna `db`.

---

### User Story 3 - Resiliencia y unicidad del ciclo de vida del Connection Pool (Priority: P3)

Como operador de sistemas, quiero que el pool de conexiones asíncrono (`AsyncConnectionPool`) tenga un ciclo de vida ordenado e idempotente dentro del lifespan de la API, evitando errores de tipo "pool has already been opened/closed and cannot be reused", para que ante fallos transitorios de red no se desestabilice el proceso. Si la conexión inicial experimenta demoras transitorias, el sistema aplica una política de reintentos acotada a máximo 2 reintentos con backoff exponencial progresivo (1.0s y 2.0s) <!-- subsanado: CHK020 -->.

**Why this priority**: Evita excepciones fatales no controladas y degradación permanente de la aplicación si ocurre una desconexión o reintento de conexión.

**Independent Test**: Simular un reintento o reconexión en el arranque de la API y comprobar en los registros que el pool mantiene un único ciclo de vida activo sin intentar reabrir instancias cerradas. Verificar que si ocurre una señal de terminación (`SIGINT`/`SIGTERM`) durante los reintentos, el proceso cancela la espera y libera recursos en menos de 2.0s sin emitir advertencias de trabajadores atascados <!-- subsanado: CHK022 -->.

**Acceptance Scenarios**:

1. **Given** un intento de conexión durante el ciclo de vida de la aplicación, **When** se evalúa el estado del pool, **Then** no se ejecutan reaperturas sobre pools ya cerrados y se preserva el estado singleton gestionado por el lifespan.
2. **Given** un fallo asimétrico donde el pool público (`web_pool`) conecta pero el pool administrativo (`admin_pool`) falla, **When** se captura la excepción, **Then** la API cierra inmediatamente el pool hermano ya abierto antes de abortar o reintentar <!-- subsanado: CHK021 -->.
3. **Given** un proceso en ciclo de reintento de conexión que recibe una señal `SIGINT` o `SIGTERM`, **When** se interrumpe la ejecución, **Then** se cancelan las esperas de forma limpia y se cierran todos los pools sin tareas bloqueadas <!-- subsanado: CHK022 -->.

---

### Edge Cases

- ¿Qué sucede si el contenedor de base de datos tarda más de 10 segundos en responder durante la primera inicialización de volúmenes?
  - La API debe esperar a que el healthcheck de `db` esté activo antes de iniciar el servicio (`depends_on` con `condition: service_healthy`), evitando conexiones prematuras.
- ¿Qué ocurre si la variable de entorno `DATABASE_URL` o `DB_HOST` está explícitamente configurada en el archivo de entorno o en la definición del servicio?
  - La configuración debe priorizar variables explícitas inyectadas por el entorno de Docker Compose sobre los valores locales por defecto de `.env`. Si ambas se definen de manera simultánea con valores conflictivos, `DATABASE_URL` toma precedencia sobre `DB_HOST`, excepto si se detecta contexto Docker donde cualquier host loopback (`localhost`/`127.0.0.1`) es normalizado obligatoriamente hacia `db` <!-- subsanado: CHK004, CHK024 -->.
- ¿Qué ocurre si el contenedor de base de datos es reiniciado mientras la API se encuentra en servicio activo?
  - Los pools asíncronos detectan la desconexión a través del cierre del socket TCP y rechazan transacciones transitorias marcando `/readyz` como ocupado (HTTP 503 con header `Retry-After: 2`) hasta que el contenedor `db` vuelva a estar disponible y restablezca las conexiones en el siguiente ciclo <!-- subsanado: CHK023 -->.
- ¿Qué ocurre cuando la resolución DNS interna de Docker experimenta una demora o fallo temporal durante la resolución de `db`?
  - La API captura el fallo de resolución como una excepción de red transitoria dentro del bucle de reintentos con backoff antes de agotar los intentos permitidos o degradar el servicio <!-- subsanado: CHK025 -->.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El servicio API dentro de Docker MUST utilizar el hostname del servicio de base de datos (`db`) en lugar de `127.0.0.1` o `localhost` para resolver la conexión a PostgreSQL.
- **FR-002**: La definición de Docker Compose MUST garantizar el orden de arranque adecuado mediante dependencias condicionadas al estado saludable de la base de datos (`service_healthy`). El contenedor `db` debe monitorearse con intervalo de 5s, timeout de 5s y 5 reintentos; el contenedor `api` debe contar con healthcheck configurado a 10s de intervalo, 5s de timeout y 3 reintentos antes de declarar unhealthy <!-- subsanado: CHK027, CHK033 -->.
- **FR-003**: La configuración de la aplicación MUST admitir sobreescritura limpia mediante variables de entorno para `DB_HOST` o `DATABASE_URL` con formato URI canónico `postgresql://[user]:[password]@[host]:[port]/[database]`, respetando la jerarquía donde `docker-compose.override.yml` anula el archivo plano `.env` del host anfitrión sin romper la ejecución fuera de Docker <!-- subsanado: CHK004, CHK008, CHK024 -->.
- **FR-004**: El pool de conexiones asíncrono MUST inicializarse de manera limpia sin reintentar abrir pools cerrados ni duplicar instancias en memoria, aplicando un timeout cuantitativo de apertura de 10.0s y un máximo de 2 reintentos con backoff exponencial (1.0s tras primer intento, 2.0s tras segundo intento), cancelando y liberando tareas asíncronas para evitar fugas de memoria o workers huérfanos <!-- subsanado: CHK007, CHK020, CHK029 -->.
- **FR-005**: El servicio API MUST implementar y exponer en el puerto 8000 endpoints diferenciados de observabilidad HTTP: `/healthz` (liveness, respondiendo HTTP 200 sin depender de PostgreSQL) y `/readyz` (readiness, respondiendo HTTP 200 únicamente tras validar un `SELECT 1` exitoso en ambos pools de base de datos, o HTTP 503 con header `Retry-After: 2` si el servicio está degradado o no listo) <!-- subsanado: CHK003, CHK014, CHK030 -->.
- **FR-006**: Los registros emitidos por la aplicación en arranque y durante excepciones de conexión MUST sanitizar toda cadena de conexión, censurando contraseñas y credenciales con máscaras `postgresql://[user]:***@[host]:[port]/[database]` <!-- subsanado: CHK028 -->.
- **FR-007**: Ante un fallo asimétrico en el arranque donde `web_pool` se inicialice pero `admin_pool` falle, el ciclo de vida MUST abortar la secuencia y cerrar inmediatamente el pool hermano para no dejar sockets ni descriptores huérfanos <!-- subsanado: CHK021 -->.
- **FR-008**: Al recibir señales de terminación (`SIGINT`/`SIGTERM`) durante el bucle de reintentos de arranque, el proceso MUST cancelar las esperas de forma limpia y cerrar los pools ordenadamente en menos de 2.0 segundos <!-- subsanado: CHK022 -->.

### Key Entities

- **Configuración de Conexión de Base de Datos**: Estructura de parámetros de red (host `db`, puerto interno `5432`, usuario, contraseña, base de datos `zaven`) que determina el destino de las conexiones del backend, admisible mediante URI `postgresql://user:pass@host:5432/dbname` <!-- subsanado: CHK003, CHK008 -->.
- **Roles de Base de Datos y Pools Duales**: Instancias aisladas gestionadas como singletons en el lifespan: pool público asociado al rol `zaven_web` (`api_public`, con acceso de solo lectura a vistas públicas y funciones de leads) y pool administrativo asociado al rol `zaven_admin` (`api_admin`, con acceso a operaciones de backoffice y auditoría) <!-- subsanado: CHK005 -->.
- **Docker Compose Stack**: Red virtual bridge nombrada `zaven-network` que interconecta el servicio `db` (PostgreSQL 16 en puerto 5432) y el servicio `api` (FastAPI escuchando en puerto interno 8000 mapeado al puerto 8000 del host anfitrión `8000:8000`) <!-- subsanado: CHK002, CHK003 -->.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El contenedor de la API levanta y se mantiene estrictamente en estado `Up (healthy)` en la salida de `docker-compose ps` sin reinicios ni excepciones fatales <!-- subsanado: CHK017 -->.
- **SC-002**: Reducción al 100% (cero apariciones) de errores `Connection refused` (rechazo de conexión a nivel de socket TCP por host inalcanzable) hacia `127.0.0.1:5432` en los logs del contenedor de la API <!-- subsanado: CHK009 -->.
- **SC-003**: El endpoint `/healthz` de la API responde con código HTTP 200 en menos de 500 ms tras el despliegue del stack.
- **SC-004**: Compatibilidad verificada: el backend puede conectarse tanto en modo contenedor (`host: db`, puerto 5432) como en ejecución local (`host: 127.0.0.1` o `localhost`, puerto 5432) según la configuración de variables de entorno suministrada.
- **SC-005**: El endpoint `/readyz` responde con código HTTP 200 en menos de 500 ms tras el arranque exitoso, confirmando la ejecución activa y exitosa de `SELECT 1` en ambos pools de base de datos (`web` y `admin`) <!-- subsanado: CHK014, CHK030 -->.

## Assumptions

- Docker Desktop para Windows está instalado y ejecutándose con soporte de Docker Compose versión 2.20 o superior <!-- subsanado: CHK032 -->.
- La red virtual interna de contenedores se denomina `zaven-network` con driver bridge <!-- subsanado: CHK002 -->.
- El servicio de base de datos en `docker-compose.yml` se denomina `db`, expone el puerto 5432 dentro de la red interna de Docker y define una directiva de salud basada en `pg_isready -U zaven_owner -d zaven` con intervalo de 5s y 5 reintentos <!-- subsanado: CHK031 -->.
- El sistema soporta compatibilidad de autenticación dual: mediante archivos de secretos de Docker (`/run/secrets/`) en producción y contraseñas planas en variables de entorno (`API_PUBLIC_PASSWORD`, `API_ADMIN_PASSWORD`) en desarrollo local <!-- subsanado: CHK013 -->.
- Las restricciones y límites de conexiones concurrentes en la red bridge de Docker Desktop en Windows son suficientes para tolerar los tamaños máximos de los pools duales configurados (`pool_max_web=10`, `pool_max_admin=3`) sin saturación de sockets ni agotamiento de descriptores de archivo <!-- subsanado: CHK026 -->.
