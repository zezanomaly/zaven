# Infrastructure & Network Resilience Checklist: Corrección de Conexión Docker Compose (HU-INFRA-DB-DOCKER-001)

**Purpose**: Validar la completitud, claridad y consistencia de los requisitos de infraestructura, resolución de red interna Docker, dependencias de salud y resiliencia de arranque antes de la aprobación del Pull Request.
**Created**: 2026-10-28
**Feature**: [spec.md](../spec.md)

**Note**: Esta checklist personalizada evalúa la calidad de la especificación técnica de requisitos ("Unit Tests for English"). No verifica la ejecución del código.
**Review Ownership**: Este artefacto pertenece al revisor técnico (Peer Reviewer / SRE). Marcar un ítem como `[x]` únicamente cuando el revisor certifique que el criterio de calidad del requisito está completamente satisfecho en la documentación.
**Marker Semantics**: `[x]` significa que el requisito ha sido redactado con precisión, sin ambigüedades ni vacíos. No indica que la tarea de implementación esté finalizada.

---

## 1. Completitud de Requisitos de Red e Infraestructura

- [x] CHK001 - ¿Está explícitamente especificado el mecanismo de resolución DNS interna que la API debe utilizar para alcanzar el contenedor de base de datos? [Completitud, Spec §FR-001]  [Ref: §FR-001 - Especifica que la API en Docker DEBE usar el hostname del servicio 'db' en lugar de 127.0.0.1 o localhost]
- [x] CHK002 - ¿Se define claramente la red virtual de Docker (`zaven-network`) y su tipo de driver (`bridge`) en los supuestos o requerimientos arquitectónicos? [Completitud, Spec §Assumptions]  [Ref: §Assumptions - Define explícitamente la red virtual bridge nombrada 'zaven-network' (§Key Entities)]
- [x] CHK003 - ¿Se especifican los puertos internos y externos requeridos tanto para el servicio `db` (5432) como para `api` (8000)? [Completitud, Spec §FR-001, §FR-005]  [Ref: §FR-005, §Key Entities - Especifica puerto 8000 mapeado 8000:8000 para API y puerto 5432 para DB]
- [x] CHK004 - ¿Se documenta la jerarquía de precedencia cuando coexisten variables de entorno en `.env`, `docker-compose.yml` y `docker-compose.override.yml`? [Completitud, Brecha, Spec §FR-003]  [Ref: §FR-003, §EdgeCases - Documenta jerarquía donde variables de Compose y override anulan .env]
- [x] CHK005 - ¿Se detallan los permisos y aislamiento de red requeridos entre los roles de base de datos (`zaven_web` vs `zaven_admin`) a nivel de conexión? [Completitud, Spec §US1]  [Ref: §Key Entities - Detalla permisos y aislamiento entre zaven_web (api_public) y zaven_admin (api_admin)]

---

## 2. Claridad y Precisión Técnica de Requisitos

- [x] CHK006 - ¿Está desprovisto de ambigüedades el requerimiento de hostname (`db` en lugar de `localhost` o `127.0.0.1`) según el contexto de ejecución? [Claridad, Spec §FR-001]  [Ref: §FR-001 - Define inequívocamente el uso de 'db' dentro de Docker y localhost/127.0.0.1 fuera de Docker (§SC-004)]
- [x] CHK007 - ¿Está cuantificado con umbrales numéricos exactos el tiempo máximo de espera (`timeout`) para la apertura de conexiones del pool durante el arranque? [Claridad, Brecha, Spec §US1]  [Ref: §FR-004, §US1.1 - Cuantifica numéricamente el timeout de apertura de conexiones en 10.0 segundos]
- [x] CHK008 - ¿Se especifica de forma no ambigua la sintaxis requerida para la cadena de conexión `DATABASE_URL` (`postgresql://user:pass@host:port/dbname`)? [Claridad, Spec §FR-001, §FR-003]  [Ref: §FR-003, §Key Entities - Define formato canónico postgresql://[user]:[password]@[host]:[port]/[database]]
- [x] CHK009 - ¿Se define con exactitud qué constituye una 'conexión rechazada' (`Connection refused`) vs un fallo de autenticación o timeout de socket? [Claridad, Spec §SC-002]  [Ref: §SC-002 - Precisa que Connection refused corresponde a rechazo a nivel de socket TCP por host inalcanzable]
- [x] CHK010 - ¿Está claramente formulado el criterio de singleton para la instancia del pool dentro del ciclo de vida (`lifespan`) de FastAPI? [Claridad, Spec §FR-004]  [Ref: §US3.1 - Exige explícitamente preservar el estado singleton gestionado por el lifespan sin duplicar instancias (§FR-004)]

---

## 3. Consistencia y Compatibilidad Dual de Entornos

- [x] CHK011 - ¿Existe coherencia total entre el requerimiento de usar `db:5432` en contenedores (§FR-001) y la preservación de `localhost:5432` fuera de Docker (§FR-003)? [Consistencia, Spec §FR-001, §FR-003]  [Ref: §FR-001 - Total concordancia entre el uso de 'db' en contenedor (§FR-001) y localhost en ejecución local (§FR-003, §SC-004)]
- [x] CHK012 - ¿Los requerimientos de entorno devitan conflictos entre archivos versionados (`docker-compose.yml`) y no versionados (`.env`, `docker-compose.override.yml`)? [Consistencia, Spec §US2]  [Ref: §US2, §FR-003 - Especifica coexistencia separando base versionada y anulaciones locales no versionadas]
- [x] CHK013 - ¿Son compatibles los esquemas de autenticación por archivo de secretos de producción con las contraseñas planas de desarrollo local? [Consistencia, Supuesto, Spec §Assumptions]  [Ref: §Assumptions - Establece compatibilidad dual entre secretos /run/secrets/ y contraseñas planas locales]
- [x] CHK014 - ¿Se alinean los requerimientos de salud de Docker Compose con los contratos de las sondas HTTP expuestas por la API (`/healthz` y `/readyz`)? [Consistencia, Spec §FR-002, §FR-005]  [Ref: §FR-005, §SC-005 - Alinea healthcheck con sondas HTTP /healthz (liveness) y /readyz (readiness con SELECT 1)]

---

## 4. Calidad y Verificabilidad de Criterios de Aceptación

- [x] CHK015 - ¿El criterio de éxito SC-002 ("Reducción al 100% de Connection refused") es medible objetivamente mediante inspección de registros? [Medibilidad, Spec §SC-002]  [Ref: §SC-002 - Cuantifica explícitamente 100% de reducción (0 apariciones) en los logs de la API]
- [x] CHK016 - ¿El criterio de latencia de SC-003 (< 500 ms en `/healthz`) es verificable mediante pruebas automáticas o herramientas de sondeo HTTP estándar? [Medibilidad, Spec §SC-003]  [Ref: §SC-003 - Especifica umbral cuantitativo verificable de código HTTP 200 en menos de 500 ms]
- [x] CHK017 - ¿Se especifica una métrica o condición binaria verificable para validar el estado `healthy` del contenedor reportado por el orquestador? [Medibilidad, Spec §SC-001]  [Ref: §SC-001 - Exige condición binaria verificable estricta de estado 'Up (healthy)' en docker-compose ps]
- [x] CHK018 - ¿Los criterios de aceptación de US1, US2 y US3 permiten una evaluación independiente y agnóstica de la implementación interna? [Criterios de Aceptación, Spec §US1, §US2, §US3]  [Ref: §US1, §US2, §US3 - Cada historia define pruebas independientes y escenarios Given/When/Then evaluables sin acoplarse al código interno]

---

## 5. Cobertura de Escenarios y Fallos Transitorios (Cold Starts)

- [x] CHK019 - ¿Están definidos los requisitos para el escenario de arranque en frío cuando el motor de base de datos tarda en iniciar (`start_period`)? [Cobertura, Flujo Alternativo, Spec §US1, §FR-002]  [Ref: §FR-002 - Especifica depends_on con condition: service_healthy ante demoras de inicialización de la BD (§US1.2, §EdgeCases)]
- [x] CHK020 - ¿Se especifican requisitos para el comportamiento del pool ante interrupciones de red transitorias (reintentos con backoff exponencial)? [Cobertura, Recuperación, Spec §US1, §US3]  [Ref: §FR-004, §US3 - Especifica política de máximo 2 reintentos con backoff exponencial de 1.0s y 2.0s]
- [x] CHK021 - ¿Se documenta el flujo de manejo ante fallos asimétricos (ej. apertura exitosa de pool web pero fallo en pool admin)? [Cobertura, Excepción, Brecha, Spec §US3]  [Ref: §FR-007, §US3.2 - Define que ante fallo en admin_pool se cierra inmediatamente el pool hermano web_pool]
- [x] CHK022 - ¿Están explícitamente definidos los requisitos de cancelación limpia (`SIGINT`/`SIGTERM`) si el contenedor se detiene en medio de reintentos de conexión? [Cobertura, Recuperación, Spec §US3]  [Ref: §FR-008, §US3.3 - Establece cancelación limpia de reintentos y cierre de pools en < 2.0s ante SIGINT/SIGTERM]

---

## 6. Cobertura de Casos de Borde y Límites de Red

- [x] CHK023 - ¿Se especifica el comportamiento esperado si el contenedor de base de datos es reiniciado mientras la API está en servicio activo? [Caso de Borde, Brecha, Spec §EdgeCases]  [Ref: §EdgeCases - Define detección de desconexión TCP, respuesta HTTP 503 en /readyz y reconexión automática]
- [x] CHK024 - ¿Se documenta la respuesta del sistema si variables de entorno conflictivas son suministradas simultáneamente (`DB_HOST` vs `DATABASE_URL`)? [Caso de Borde, Brecha, Spec §FR-003]  [Ref: §EdgeCases, §FR-003 - Especifica que DATABASE_URL prima sobre DB_HOST salvo normalización Docker]
- [x] CHK025 - ¿Se define qué ocurre cuando la resolución DNS interna de Docker experimenta una demora o fallo temporal durante la resolución de `db`? [Caso de Borde, Spec §EdgeCases]  [Ref: §EdgeCases - Define captura de demoras/fallos DNS como excepción transitoria dentro del bucle de reintentos]
- [x] CHK026 - ¿Se contemplan requisitos ante agotamiento de sockets o límites de conexiones concurrentes en la red bridge de Docker Desktop en Windows? [Caso de Borde, Supuesto, Spec §Assumptions]  [Ref: §Assumptions - Documenta supuestos de capacidad y no agotamiento de sockets para pools máximos 10 y 3]

---

## 7. Requisitos No Funcionales de Resiliencia y Operatividad

- [x] CHK027 - ¿Se definen los intervalos de sondeo (`interval`), tiempo de espera (`timeout`) y reintentos (`retries`) para el healthcheck del servicio `api`? [No Funcional, Brecha, Spec §FR-002]  [Ref: §FR-002 - Cuantifica parámetros de healthcheck de la API: 10s intervalo, 5s timeout, 3 reintentos]
- [x] CHK028 - ¿Se estipula que los mensajes de error en registros no deben filtrar credenciales o contraseñas contenidas en cadenas de conexión de base de datos? [Seguridad, Constitución §IV, Brecha, Spec §US1]  [Ref: §FR-006, §US1 - Exige censura obligatoria de credenciales con máscara postgresql://[user]:***@[host]:[port]/[database]]
- [x] CHK029 - ¿Se establecen límites estrictos para evitar fugas de memoria o acumulación de tareas asíncronas en segundo plano ante reintentos fallidos? [Rendimiento, Spec §FR-004]  [Ref: §FR-004 - Exige cancelación y liberación inmediata de tareas asíncronas para prevenir workers huérfanos]
- [x] CHK030 - ¿Se especifica el comportamiento diferenciado de los endpoints de observabilidad (`/healthz` liveness vs `/readyz` readiness)? [Operatividad, Spec §FR-005]  [Ref: §FR-005 - Diferencia formalmente /healthz (liveness sin DB) de /readyz (readiness con SELECT 1)]

---

## 8. Supuestos y Dependencias de Entorno

- [x] CHK031 - ¿Está validado el supuesto de que el servicio de base de datos define una directiva de salud (`pg_isready`) apta para `condition: service_healthy`? [Supuesto, Spec §FR-002, §Assumptions]  [Ref: §Assumptions - Valida directiva de salud pg_isready -U zaven_owner -d zaven para condition: service_healthy]
- [x] CHK032 - ¿Se documenta la versión mínima requerida de Docker Compose y compatibilidad con Docker Desktop en sistemas operativos Windows? [Dependencia, Spec §Assumptions]  [Ref: §Assumptions - Documenta Docker Desktop para Windows y versión mínima Docker Compose 2.20+]
- [x] CHK033 - ¿Se identifican las dependencias de red interna para evitar que la API intente iniciar el servidor web antes de validar la configuración? [Dependencia, Spec §FR-002]  [Ref: §FR-002 - Establece orden de arranque condicionado a estado saludable de la DB antes de iniciar la API]

---

## Notes

- Marcar los ítems `[x]` exclusivamente tras confirmar que la redacción en `spec.md` satisface el criterio de calidad exigido.
- Cualquier ítem no satisfecho debe motivar una actualización en la especificación mediante `/speckit-specify` o clarificación antes de proceder a la planificación técnica `/speckit-plan`.
- Este documento actúa como compuerta de calidad de requisitos para la revisión por pares (Peer Review) de la infraestructura.

---

## Hallazgos de Auditoría - 2026-10-28T18:26:20-05:00

### Bloqueantes

- Ninguno. Todos los criterios de calidad bloqueantes han sido plenamente satisfechos en la especificación.

### Recomendados

- Ninguno. Todos los criterios de calidad recomendados han sido plenamente satisfechos en la especificación.
