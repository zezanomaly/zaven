# Implementation Plan: Recuperación de conexión a PostgreSQL en el arranque de la API y modo degradado

**Branch**: `007-fix-db-pool-startup` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/007-fix-db-pool-startup/spec.md`  

---

## Summary

Esta funcionalidad resuelve la indisponibilidad de la API ante arranques en frío de PostgreSQL y elimina las advertencias de trabajadores bloqueados (`couldn't stop task 'pool-1-worker-0' within 5.0 seconds`) durante el apagado del servicio.

El enfoque técnico comprende:
1. **Reintentos en `Database.open()`**: Mecanismo de conexión con reintentos configurables (`pool_open_retries`, por defecto 2 adicionales) y retroceso exponencial (1.0s, 2.0s) bajo el tiempo límite `pool_open_timeout_s` (10.0s).
2. **Fail-Fast en Producción vs Modo Degradado en Desarrollo**: En entorno `prod`/`production`, un fallo definitivo tras reintentos interrumpe de inmediato el proceso con excepción fatal; en desarrollo (`dev`/`test`), se registra advertencia estructurada censurando secretos y se activa `app.state.degraded = True`.
3. **Cierre Seguro e Idempotente en `Database.close()`**: Aplicación de timeout estricto de máximo 2.0s por pool en `close()`, cancelando activamente tareas asíncronas en vuelo para evitar bloqueos y erradicar advertencias en la detención.
4. **Sondas Operacionales Desacopladas**: `/healthz` opera como sonda de vida pura (retorna 200 sin tocar PostgreSQL), mientras `/readyz` valida el estado activo de los pools y responde HTTP 503 con `Retry-After: 2` y cuerpo tipado `ApiError` ante indisponibilidad o modo degradado.
5. **Resiliencia en Frontend de Inventario**: Diferenciación textual en `#inventory-error` entre falla HTTP 503 y error de red, bloqueo interactivo (`disabled=true`) con feedback visual durante el reintento y preservación del filtro de búsqueda de SKU.

---

## Technical Context

**Language/Version**: Python 3.11+, TypeScript 5.x  
**Primary Dependencies**: FastAPI 0.110+, psycopg 3.1.18+, psycopg_pool 3.2.1+, Astro 4.x, Pydantic v2  
**Storage**: PostgreSQL 16 (roles segregados `zaven_web` y `zaven_admin`, esquemas `zaven` y `audit`)  
**Testing**: pytest 8.x, pytest-asyncio, httpx  
**Target Platform**: Linux (contenedores Docker) / Windows 11 (desarrollo local)  
**Project Type**: Fullstack Web Application (FastAPI REST backend + Astro backoffice client)  
**Performance Goals**:
- Carga de existencias y movimientos en `< 2.0s` con base de datos disponible (SC-001).
- Ciclo de apagado y liberación de recursos completado en `< 3.0s` (SC-003).
**Constraints**:
- Falla inmediata y obligatoria con código distinto de 0 en entornos de producción sin base de datos (SC-002).
- Cero ocurrencias de advertencias de tareas bloqueadas (`pool-1-worker-0`) al detener el proceso (SC-003).
- HTTP 503 estricto con `Retry-After: 2` en `/readyz` y endpoints de datos en modo degradado (SC-004).
- Preservación estricta del libro mayor de inventario append-only (Constitución I y V).  
**Scale/Scope**: Resiliencia del ciclo de vida de los pools duales, configuración validada en Pydantic y sincronización reactiva en la vista de inventario.

---

## Constitution Check

*GATE: Evaluado antes de Phase 0 y ratificado post-diseño.*

| Principio Constitucional | Requisito del Proyecto | Estado | Justificación / Mecanismo de Cumplimiento |
|---|---|---|---|
| **I. Integridad y Autoridad del Motor de BD** | Inventario inmutable append-only | **APROBADO** | No se modifican sentencias SQL de inventario. Toda operación sobre `inventory_levels` permanece gobernada por triggers derivados de `inventory_movements`. |
| **II. TDD y Verificación Empírica** | Pruebas previas de ciclo de vida | **APROBADO** | Se diseñan suites de pruebas automatizadas previas para reintentos, apertura asimétrica, fail-fast en producción y apagado limpio. |
| **III. Simplicidad, Mantenibilidad y SOLID** | Excepciones tipadas y Clean Code | **APROBADO** | Errores de pool y modo degradado se traducen a respuestas tipadas `ApiError` con formato estándar JSON. Validación estricta en `Settings`. |
| **IV. Seguridad y Privacidad** | Cero filtración de credenciales | **APROBADO** | Los mensajes de advertencia de conexión en modo desarrollo censuran obligatoriamente contraseñas y credenciales de las URIs. |
| **V. Estándares PostgreSQL y Conectividad** | Centralización de conexiones en `Database` | **APROBADO** | Todo el ciclo de vida se mantiene confinado en `app.db.Database` respetando los roles de privilegios mínimos `zaven_web` y `zaven_admin`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/007-fix-db-pool-startup/
├── spec.md                          # Especificación funcional aprobada
├── plan.md                          # Este plan de implementación
├── research.md                      # Fase 0: Análisis de causas raíz y decisiones técnicas
├── data-model.md                    # Fase 1: Modelos de configuración y máquina de estados
├── quickstart.md                    # Fase 1: Guía ejecutable de verificación end-to-end
├── contracts/                       # Fase 1: Contratos de interfaz
│   ├── readyz.contract.md           # Contrato de sonda de preparación (HTTP 200 vs 503)
│   ├── healthz.contract.md          # Contrato de sonda de vida (HTTP 200 sin DB)
│   └── inventory-errors.contract.md # Contrato de manejo de errores en cliente de inventario
└── checklists/
    ├── requirements.md              # Validación de calidad de la especificación
    └── resilience.md                # Lista de chequeo de resiliencia (100% verificado)
```

### Source Code (repository root)

```text
backend/
├── api/
│   ├── app/
│   │   ├── config.py                # Adición de pool_open_timeout_s, pool_open_retries y validación cruzada
│   │   ├── db.py                    # Reintentos con backoff en open(), cierre con timeout 2.0s y manejo asimétrico
│   │   ├── main.py                  # Lifespan: fail-fast en prod, app.state.degraded en dev, rutas /healthz y /readyz
│   │   └── errors.py                # Handler tipado de PoolTimeout y pools cerrados con Retry-After: 2
│   └── tests/
│       ├── test_db_lifecycle.py     # Pruebas de reintentos, apagado limpio y modo degradado
│       └── contract.test.py         # Verificación de contratos /healthz y /readyz
frontend/
└── src/
    └── scripts/
        └── inventory.ts             # Diferenciación 503 vs red, botón deshabilitado/spinner y preservación de búsqueda
```

**Structure Decision**: Se mantiene la arquitectura desacoplada existente en el repositorio (`backend/api` para el servicio FastAPI y `frontend/` para la aplicación cliente Astro), interviniendo quirúrgicamente los módulos de ciclo de vida de conexión y la pantalla de administración de inventario.

---

## Complexity Tracking

> **Violaciones a principios constitucionales**: Ninguna. El diseño se adhiere 100% a las directrices de la Constitución de ZAVEN.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| *Ninguna* | N/A | N/A |
