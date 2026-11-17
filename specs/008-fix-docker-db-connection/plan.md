# Implementation Plan: Corrección de la conexión interna entre contenedores API y Base de Datos en Docker Compose

**Branch**: `008-fix-docker-db-connection` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/008-fix-docker-db-connection/spec.md`  

---

## Summary

Esta funcionalidad resuelve el fallo de conexión de la API hacia PostgreSQL dentro del entorno Docker Compose, eliminando los errores de `Connection refused` hacia `127.0.0.1:5432`, erradicando la excepción `pool has already been opened/closed and cannot be reused`, y manteniendo la compatibilidad transparente para la ejecución local en el host fuera de contenedores.

El enfoque técnico comprende:
1. **Resolución de Red Bridge Docker**: Enrutamiento de la cadena de conexión de la API hacia el nombre de servicio canónico `db:5432` en lugar del loopback del contenedor (`localhost`), aprovechando el DNS interno de Docker (`127.0.0.11`) en la red `zaven-network`.
2. **Coexistencia y Precedencia Limpia de Variables**: En `docker-compose.override.yml`, fijar `ZAVEN_DATABASE_URL_WEB` y `ZAVEN_DATABASE_URL_ADMIN` apuntando a `db:5432`, eliminando la interpolación que leía el `localhost` de `.env`. En `config.py`, incorporar normalización de hostname loopback (`localhost`/`127.0.0.1`) a `db` ante detección de entorno Docker (`/.dockerenv` o `ZAVEN_DB_HOST=db`), preservando `localhost:5432` cuando se ejecuta en el host local fuera de Docker.
3. **Idempotencia y Unicidad del Ciclo de Vida del Connection Pool**: Corregir `_is_pool_closed()` en `db.py` para verificar `getattr(pool, "_opened", False) is True`, asegurando que cualquier pool que haya intentado abrirse sea reemplazado por una instancia nueva limpia antes de cualquier reintento. Manejar fallos asimétricos cerrando inmediatamente el pool hermano y garantizando cancelación limpia de reintentos ante `SIGINT`/`SIGTERM` en menos de 2.0s.
4. **Sincronización de Arranque y Salud**: Aplicar `depends_on: db: condition: service_healthy` para garantizar que la API inicie únicamente cuando PostgreSQL complete sus scripts de inicio y responda a `pg_isready`. Exponer sondas diferenciadas en el puerto 8000: `/healthz` (liveness) y `/readyz` (readiness con `SELECT 1` activo en ambos pools).

---

## Technical Context

**Language/Version**: Python 3.12 (backend API), SQL (PostgreSQL 16)  
**Primary Dependencies**: FastAPI 0.110+, psycopg 3.1.18+, psycopg_pool 3.2.1+, Pydantic v2, Docker Compose v2.20+  
**Storage**: PostgreSQL 16 (roles segregados `zaven_web` y `zaven_admin`, red bridge `zaven-network`)  
**Testing**: pytest 9.0+, pytest-asyncio, httpx  
**Target Platform**: Docker Desktop en Windows (desarrollo local) / Linux Containers (producción)  
**Project Type**: Web Service / API REST Backend con arquitectura de contenedores  
**Performance Goals**:
- Arranque limpio en el primer intento y respuesta de `/healthz` en `< 500 ms` (SC-003).
- Respuesta de `/readyz` en `< 500 ms` validando conectividad activa a PostgreSQL (SC-005).
- Cierre ordenado de pools de conexión en `< 2.0 s` ante señales de terminación (FR-008).
**Constraints**:
- Reducción del 100% (cero apariciones) de `Connection refused` hacia `127.0.0.1:5432` en logs de la API (SC-002).
- Cero ocurrencias de `pool has already been opened/closed and cannot be reused` (FR-004).
- Estado permanente `Up (healthy)` para ambos contenedores en `docker-compose ps` (SC-001).
- Cero filtración de credenciales en logs de conexión (FR-006, Constitución §IV).  
**Scale/Scope**: Topología de red Docker Compose, configuración por entorno en Pydantic, ciclo de vida de pools asíncronos y sondas de observabilidad.

---

## Constitution Check

*GATE: Evaluado antes de Phase 0 y ratificado post-diseño.*

| Principio Constitucional | Requisito del Proyecto | Estado | Justificación / Mecanismo de Cumplimiento |
|---|---|---|---|
| **I. Integridad y Autoridad del Motor de BD** | Respeto a roles y restricciones del motor | **APROBADO** | No se tocan esquemas, vistas ni tablas de negocio. Se respetan los privilegios de los roles `zaven_web` (`api_public`) y `zaven_admin` (`api_admin`). |
| **II. TDD y Verificación Empírica** | Pruebas previas de resolución y ciclo de vida | **APROBADO** | Se implementan pruebas unitarias en `test_config_pool.py` y `test_db_lifecycle.py` validando la resolución de host y el ciclo de vida del pool. |
| **III. Simplicidad, Mantenibilidad y SOLID** | Mínimo cambio y sin deuda técnica | **APROBADO** | La solución corrige la fuente de verdad en la configuración de Compose y Pydantic sin alterar la estructura del proyecto ni introducir abstracciones artificiales. |
| **IV. Seguridad y Privacidad** | Censura de contraseñas en logs | **APROBADO** | Las cadenas de conexión se enmascaran en registros de error y trazas (`postgresql://user:***@host:port/dbname`). |
| **V. Estándares PostgreSQL y Conectividad** | Conexiones centralizadas en `Database` | **APROBADO** | El ciclo de vida de los pools asíncronos permanece confinado estrictamente en `app.db.Database` gestionado por el lifespan de FastAPI. |

---

## Project Structure

### Documentation (this feature)

```text
specs/008-fix-docker-db-connection/
├── spec.md                          # Especificación funcional aprobada y auditada
├── plan.md                          # Este plan de implementación
├── research.md                      # Fase 0: Investigación de causa raíz y decisiones técnicas
├── data-model.md                    # Fase 1: Topología de red, jerarquía de variables y estados
├── quickstart.md                    # Fase 1: Guía ejecutable de verificación end-to-end
├── contracts/                       # Fase 1: Contratos de interfaz
│   ├── healthz.contract.md          # Contrato de sonda de vida (HTTP 200)
│   ├── readyz.contract.md           # Contrato de sonda de preparación (HTTP 200 con SELECT 1)
│   └── docker-env.contract.md       # Contrato de variables de entorno y red Docker
└── checklists/
    ├── requirements.md              # Checklist de calidad de requisitos inicial
    └── infrastructure.md            # Checklist de infraestructura (100% verificado)
```

### Source Code (repository root)

```text
.
├── docker-compose.yml               # Definición base endurecida (servicio db, api, zaven-network)
├── docker-compose.override.yml      # Sobreescritura local: inyección explícita de db:5432
├── .env                             # Variables de entorno locales para ejecución en host
├── backend/
│   └── api/
│       ├── app/
│       │   ├── config.py            # Settings: normalización de host Docker en _resolve_secrets
│       │   ├── db.py                # Database: _is_pool_closed con _opened=True y cierre limpio
│       │   └── main.py              # Lifespan: gestión singleton de Database y endpoints healthz/readyz
│       └── tests/
│           ├── test_config_pool.py  # Pruebas de resolución de host Docker vs local
│           └── test_db_lifecycle.py # Pruebas asíncronas de ciclo de vida del pool
```

**Structure Decision**: Se mantiene la estructura canónica del repositorio. No se crean carpetas nuevas en el código fuente. Se intervienen puntualmente los archivos de configuración de Compose (`docker-compose.override.yml`), el modelo de configuración Pydantic (`config.py`) y el módulo de ciclo de vida de base de datos (`db.py`).

---

## Complexity Tracking

> **Sin violaciones constitucionales.** La intervención sigue estrictamente el principio de mínimo cambio y máxima robustez.

| Violación | Por Qué Se Necesita | Alternativa Más Simple Rechazada Porque |
|---|---|---|
| *Ninguna* | N/A | N/A |
